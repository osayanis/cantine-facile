import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { DB } from './db.ts'

const DAY = 86400000
const digest = (t: string) => createHash('sha256').update(t).digest('hex')

export function hashPassword(password: string): string {
  const salt = randomBytes(16)
  return salt.toString('hex') + ':' + scryptSync(password, salt, 32).toString('hex')
}
const DUMMY = hashPassword(randomBytes(12).toString('hex'))

function verify(password: string, stored: string) {
  const [salt, hash] = stored.split(':')
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, 'hex'), 32), Buffer.from(hash, 'hex'))
}

/**
 * Point de branchement de l'authentification. Aujourd'hui : comptes locaux.
 * Pour EcoleDirecte, remplacer cette fonction par le connecteur fourni à l'école.
 */
export function checkCredentials(db: DB, login: string, password: string): number | null {
  const row = db.prepare('SELECT id, password FROM parents WHERE login = ?').get(login.trim())
  // On calcule toujours un hachage : le temps de réponse ne révèle pas si le compte existe.
  const ok = verify(password, row ? String(row.password) : DUMMY)
  return row && ok ? Number(row.id) : null
}

type Table = 'sessions' | 'devices'
export const SESSION_DAYS = 30
export const DEVICE_DAYS = 180

export function issue(db: DB, table: Table, parentId: number, days: number): string {
  const token = randomBytes(32).toString('base64url')
  db.prepare(`DELETE FROM ${table} WHERE expires < ?`).run(Date.now())
  db.prepare(`INSERT INTO ${table} (token, parent_id, expires) VALUES (?, ?, ?)`).run(digest(token), parentId, Date.now() + days * DAY)
  return token
}
export function lookup(db: DB, table: Table, token?: string): number | null {
  if (!token) return null
  const row = db.prepare(`SELECT parent_id FROM ${table} WHERE token = ? AND expires > ?`).get(digest(token), Date.now())
  return row ? Number(row.parent_id) : null
}
export function revoke(db: DB, table: Table, token?: string) {
  if (token) db.prepare(`DELETE FROM ${table} WHERE token = ?`).run(digest(token))
}
