import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

export type DB = DatabaseSync
export const DB_FILE = process.env.DB_PATH ?? join(import.meta.dirname, '../data/ecole.db')

export function openDb(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE COLLATE NOCASE, password TEXT NOT NULL, name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('famille', 'cuisine')));
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS children (
      id INTEGER PRIMARY KEY, parent_id INTEGER NOT NULL REFERENCES users(id), name TEXT NOT NULL, grade TEXT NOT NULL,
      allergens TEXT NOT NULL DEFAULT '[]', diet TEXT NOT NULL DEFAULT 'tout', days TEXT NOT NULL DEFAULT '[]', hunger INTEGER NOT NULL DEFAULT 2);
    -- Exceptions aux habitudes. NULL = comme d'habitude.
    CREATE TABLE IF NOT EXISTS choices (
      child_id INTEGER NOT NULL REFERENCES children(id), date TEXT NOT NULL,
      eats INTEGER, dish TEXT, hunger INTEGER, PRIMARY KEY (child_id, date));
    -- Repas figés une fois l'heure limite passée : ils font foi pour la facture.
    CREATE TABLE IF NOT EXISTS meals (
      child_id INTEGER NOT NULL REFERENCES children(id), date TEXT NOT NULL, dish TEXT NOT NULL, hunger INTEGER NOT NULL,
      price INTEGER NOT NULL, absent INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (child_id, date));
    CREATE INDEX IF NOT EXISTS meals_date ON meals (date);
    CREATE TABLE IF NOT EXISTS menus (date TEXT PRIMARY KEY, dishes TEXT NOT NULL, alt TEXT NOT NULL, closed TEXT, note TEXT);
    -- Le nom du plat est gardé avec l'avis : il reste juste même si le menu est corrigé après.
    CREATE TABLE IF NOT EXISTS ratings (
      child_id INTEGER NOT NULL REFERENCES children(id), date TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, PRIMARY KEY (child_id, date));
    CREATE TABLE IF NOT EXISTS polls (id INTEGER PRIMARY KEY, date TEXT NOT NULL UNIQUE, closes TEXT NOT NULL, options TEXT NOT NULL, winner INTEGER);
    CREATE TABLE IF NOT EXISTS votes (
      poll_id INTEGER NOT NULL REFERENCES polls(id) ON DELETE CASCADE, child_id INTEGER NOT NULL REFERENCES children(id),
      choice INTEGER NOT NULL, PRIMARY KEY (poll_id, child_id));
    CREATE TABLE IF NOT EXISTS payments (
      parent_id INTEGER NOT NULL REFERENCES users(id), month TEXT NOT NULL, amount INTEGER NOT NULL, date TEXT NOT NULL, PRIMARY KEY (parent_id, month));
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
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
