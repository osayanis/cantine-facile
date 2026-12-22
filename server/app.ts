import express, { type NextFunction, type Request, type Response } from 'express'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { DB } from './db.ts'
import { SESSION_DAYS, checkCredentials, issue, lookup, revoke } from './auth.ts'
import { UserError, applyChoices, closePoll, getState, openPoll, pay, rate, saveMenu, toCsv, toIcs, updateChild, vote } from './service.ts'
import type { FamilyState } from '../shared/types.ts'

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
    const user = checkCredentials(db, login, password)
    if (!user) { failed(key); throw new UserError('Identifiant ou mot de passe incorrect.', 401) }
    fails.delete(key)
    res.cookie('cf_session', issue(db, user), { httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/', maxAge: SESSION_DAYS * 86400000 })
    res.json({ ok: true })
  })

  api.post('/logout', (req, res) => {
    revoke(db, cookies(req).cf_session)
    res.clearCookie('cf_session', { path: '/' })
    res.json({ ok: true })
  })

  const me = (req: Request, role?: 'famille' | 'cuisine') => {
    const user = lookup(db, cookies(req).cf_session)
    if (!user) throw new UserError('Votre session a expiré. Reconnectez-vous.', 401)
    if (role && user.role !== role) throw new UserError("Votre compte n'a pas accès à cette page.", 403)
    return user.id
  }
  api.get('/state', (req, res) => void res.json(getState(db, me(req))))

  /** Vérifie le rôle, agit, puis renvoie l'état à jour. */
  const act = (role: 'famille' | 'cuisine', fn: (id: number, req: Request) => void) => (req: Request, res: Response) => {
    const id = me(req, role)
    fn(id, req)
    res.json(getState(db, id))
  }

  // ---------- Famille ----------
  api.post('/choices', act('famille', (id, { body }) => applyChoices(db, id, body?.choices)))
  api.patch('/children/:id', act('famille', (id, req) => updateChild(db, id, Number(req.params.id), req.body)))
  api.post('/ratings', act('famille', (id, { body }) => rate(db, id, body?.childId, body?.date, body?.score)))
  api.post('/votes', act('famille', (id, { body }) => vote(db, id, body?.pollId, body?.childId, body?.choice)))
  api.post('/payments', act('famille', (id, { body }) => pay(db, id, body?.month)))
  api.get('/repas.ics', (req, res) => void res.type('text/calendar; charset=utf-8').attachment('repas-cantine.ics').send(toIcs(getState(db, me(req, 'famille')) as FamilyState)))
  api.get('/repas.csv', (req, res) => void res.type('text/csv; charset=utf-8').attachment('repas-cantine.csv').send(toCsv(db, me(req, 'famille'))))

  // ---------- Cuisine ----------
  api.put('/kitchen/menus/:date', act('cuisine', (_id, req) => saveMenu(db, req.params.date, req.body)))
  api.post('/kitchen/polls', act('cuisine', (_id, { body }) => openPoll(db, body?.date, body?.options)))
  api.post('/kitchen/polls/close', act('cuisine', (_id, { body }) => closePoll(db, body?.id)))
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
