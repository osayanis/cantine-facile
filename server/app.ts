import express, { type NextFunction, type Request, type Response } from 'express'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { DB } from './db.ts'
import { DEVICE_DAYS, SESSION_DAYS, checkCredentials, issue, lookup, revoke } from './auth.ts'
import { UserError, applyChanges, getState, toCsv, toIcs, topUp, transfer, updateChild } from './service.ts'

const cookies = (req: Request): Record<string, string> =>
  Object.fromEntries((req.headers.cookie ?? '').split(';').map((c) => c.trim().split('=')).filter((p) => p.length === 2))

export function createApp(db: DB) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 'loopback')

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    })
    next()
  })

  const setCookie = (req: Request, res: Response, name: string, value: string, days: number) =>
    res.cookie(name, value, { httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/', maxAge: days * 86400000 })

  // ---------- Connexion ----------
  const fails = new Map<string, { n: number; until: number }>()
  const guard = (key: string) => {
    const f = fails.get(key)
    if (f && f.until < Date.now()) fails.delete(key)
    else if (f && f.n >= 8) throw new UserError('Trop de tentatives. Réessayez dans 10 minutes.', 429)
  }
  const failed = (key: string) => {
    if (fails.size > 5000) fails.clear()
    fails.set(key, { n: (fails.get(key)?.n ?? 0) + 1, until: Date.now() + 600000 })
  }
  // Mot de passe validé, question de sécurité en attente. Gardé 10 minutes en mémoire.
  const pending = new Map<string, { parent: number; until: number }>()

  const api = express.Router()
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next() })
  // Un autre site ne peut pas envoyer de JSON ici sans accord CORS, et les cookies sont SameSite=Strict.
  api.use((req, _res, next) => {
    if (req.method !== 'GET' && !req.is('application/json')) throw new UserError('Requête refusée.', 415)
    next()
  })
  api.use(express.json({ limit: '100kb' }))

  api.post('/login', (req, res) => {
    const { login, password } = req.body ?? {}
    if (typeof login !== 'string' || typeof password !== 'string' || !login.trim() || !password || password.length > 200) throw new UserError('Saisissez votre identifiant et votre mot de passe.')
    const key = `${req.ip}|${login.trim().toLowerCase()}`
    guard(key)
    const parent = checkCredentials(db, login, password)
    if (!parent) { failed(key); throw new UserError('Identifiant ou mot de passe incorrect.', 401) }
    fails.delete(key)
    if (lookup(db, 'devices', cookies(req).cf_device) === parent) {
      setCookie(req, res, 'cf_session', issue(db, 'sessions', parent, SESSION_DAYS), SESSION_DAYS)
      return void res.json({ step: 'done' })
    }
    for (const [k, p] of pending) if (p.until < Date.now()) pending.delete(k)
    const ticket = crypto.randomUUID()
    pending.set(ticket, { parent, until: Date.now() + 600000 })
    res.json({ step: 'question', ticket, child: db.prepare('SELECT name FROM children WHERE parent_id = ? ORDER BY id LIMIT 1').get(parent)?.name })
  })

  api.post('/login/answer', (req, res) => {
    const { ticket, month, remember } = req.body ?? {}
    const p = pending.get(ticket)
    if (!p || p.until < Date.now()) throw new UserError('La vérification a expiré. Reconnectez-vous.', 410)
    const key = `answer|${p.parent}`
    guard(key)
    const child = db.prepare('SELECT birth_month FROM children WHERE parent_id = ? ORDER BY id LIMIT 1').get(p.parent)
    if (Number(child?.birth_month) !== month) { failed(key); throw new UserError("Ce n'est pas le bon mois. Essayez encore.", 401) }
    fails.delete(key)
    pending.delete(ticket)
    if (remember === true) setCookie(req, res, 'cf_device', issue(db, 'devices', p.parent, DEVICE_DAYS), DEVICE_DAYS)
    setCookie(req, res, 'cf_session', issue(db, 'sessions', p.parent, SESSION_DAYS), SESSION_DAYS)
    res.json({ step: 'done' })
  })

  api.post('/logout', (req, res) => {
    revoke(db, 'sessions', cookies(req).cf_session)
    res.clearCookie('cf_session', { path: '/' })
    res.json({ ok: true })
  })

  // ---------- Espace parent ----------
  const me = (req: Request) => {
    const id = lookup(db, 'sessions', cookies(req).cf_session)
    if (!id) throw new UserError('Votre session a expiré. Reconnectez-vous.', 401)
    return id
  }
  api.get('/state', (req, res) => void res.json(getState(db, me(req))))
  api.post('/bookings', (req, res) => { const id = me(req); applyChanges(db, id, req.body?.changes); res.json(getState(db, id)) })
  api.post('/topups', (req, res) => { const id = me(req); topUp(db, id, req.body?.childId, req.body?.amount); res.json(getState(db, id)) })
  api.post('/transfers', (req, res) => { const id = me(req); transfer(db, id, req.body?.from, req.body?.to, req.body?.amount); res.json(getState(db, id)) })
  api.patch('/children/:id', (req, res) => { const id = me(req); updateChild(db, id, Number(req.params.id), req.body); res.json(getState(db, id)) })
  api.get('/repas.ics', (req, res) => void res.type('text/calendar; charset=utf-8').attachment('repas-cantine.ics').send(toIcs(getState(db, me(req)))))
  api.get('/operations.csv', (req, res) => void res.type('text/csv; charset=utf-8').attachment('operations-cantine.csv').send(toCsv(getState(db, me(req)))))
  api.use((_req, _res) => { throw new UserError('Adresse inconnue.', 404) })
  app.use('/api', api)

  // ---------- Interface ----------
  const dist = join(import.meta.dirname, '../dist')
  app.use('/assets', express.static(join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }))
  app.use(express.static(dist, { setHeaders: (res) => void res.set('Cache-Control', 'no-cache') }))
  app.use((_req, res) => {
    const page = join(dist, 'index.html')
    if (existsSync(page)) res.set('Cache-Control', 'no-cache').sendFile(page)
    else res.status(503).type('text').send("L'interface n'est pas construite : lancez « npm start ».")
  })

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof UserError) return void res.status(err.status).json({ error: err.message })
    const status = Number(err?.status) || 500
    if (status >= 500) console.error(err)
    res.status(status).json({ error: status >= 500 ? 'Le serveur a rencontré un problème. Réessayez dans un instant.' : 'Requête invalide.' })
  })
  return app
}
