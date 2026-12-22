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
  const row = db.prepare('SELECT id, password FROM users WHERE login = ?').get(login.trim())
  // On calcule toujours un hachage : le temps de réponse ne révèle pas si le compte existe.
  const ok = verify(password, row ? String(row.password) : DUMMY)
  return row && ok ? Number(row.id) : null
}

export const SESSION_DAYS = 30

export function issue(db: DB, userId: number): string {
  const token = randomBytes(32).toString('base64url')
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now())
  db.prepare('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)').run(digest(token), userId, Date.now() + SESSION_DAYS * DAY)
  return token
}
export function lookup(db: DB, token?: string): { id: number; role: 'famille' | 'cuisine' } | null {
  if (!token) return null
  const row = db.prepare('SELECT u.id, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?').get(digest(token), Date.now())
  return row ? { id: Number(row.id), role: row.role as 'famille' | 'cuisine' } : null
}
export function revoke(db: DB, token?: string) {
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(digest(token))
}
