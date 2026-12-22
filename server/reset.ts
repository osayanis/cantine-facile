import { rmSync } from 'node:fs'
import { join } from 'node:path'
for (const s of ['', '-wal', '-shm']) rmSync(join(import.meta.dirname, '../data/cantine.db') + s, { force: true })
console.log('Données de démonstration effacées. Elles seront recréées au prochain lancement.')
