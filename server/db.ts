import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export type DB = DatabaseSync

export function openDb(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS parents (
      id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE COLLATE NOCASE, password TEXT NOT NULL, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS children (
      id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parents(id), name TEXT NOT NULL, grade TEXT NOT NULL,
      birth_month INTEGER NOT NULL, allergens TEXT NOT NULL DEFAULT '[]', pattern TEXT NOT NULL DEFAULT '{}',
      alert_at INTEGER NOT NULL DEFAULT 1500);
    CREATE TABLE IF NOT EXISTS bookings (
      child_id INTEGER NOT NULL REFERENCES children(id), date TEXT NOT NULL, meal TEXT NOT NULL,
      price INTEGER NOT NULL, settled INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (child_id, date));
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY, child_id INTEGER NOT NULL REFERENCES children(id), date TEXT NOT NULL,
      kind TEXT NOT NULL, label TEXT NOT NULL, amount INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parents(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS devices (
      token TEXT PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES parents(id), expires INTEGER NOT NULL);
  `)
  return db
}

export function transaction<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const out = fn()
    db.exec('COMMIT')
    return out
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
