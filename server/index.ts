import { join } from 'node:path'
import { openDb } from './db.ts'
import { seed } from './seed.ts'
import { createApp } from './app.ts'

const db = openDb(process.env.DB_PATH ?? join(import.meta.dirname, '../data/cantine.db'))
seed(db)
const port = Number(process.env.PORT ?? 3010)
// Local par défaut : rien n'est exposé sur le réseau sans le demander.
const host = process.env.HOST ?? '127.0.0.1'
createApp(db).listen(port, host, (err) => {
  if (err) throw err
  console.log(`CantineFacile : http://localhost:${port}`)
})
