import { rmSync } from 'node:fs'
import { DB_FILE } from './db.ts'
for (const s of ['', '-wal', '-shm']) rmSync(DB_FILE + s, { force: true })
console.log('Données de démonstration effacées. Elles seront recréées au prochain lancement.')
