import { ALLERGENS, MEALS, SERVED_WEEKDAYS, TOPUP_MAX, TOPUP_MIN, mealById, type Allergen, type MealId } from '../shared/config.ts'
import { isDate, isEditable, parisNow, type WeekPattern } from '../shared/rules.ts'
import type { Booking, Change, Child, State, Tx } from '../shared/types.ts'
import { transaction, type DB } from './db.ts'
import { ALL_MENUS } from './menus.ts'

/** Erreur dont le message peut être montré tel quel au parent. */
export class UserError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

type Now = { date: string; hour: number }

const euros = (c: number) => (c / 100).toFixed(2).replace('.', ',') + ' €'

/** Débite les repas des jours passés. Appelé à chaque lecture, sans effet s'il n'y a rien à faire. */
export function settle(db: DB, today: string) {
  const due = db.prepare('SELECT child_id, date, meal, price FROM bookings WHERE settled = 0 AND date < ? ORDER BY date').all(today)
  if (!due.length) return
  transaction(db, () => {
    const mark = db.prepare('UPDATE bookings SET settled = 1 WHERE child_id = ? AND date = ? AND settled = 0')
    const add = db.prepare("INSERT INTO transactions (child_id, date, kind, label, amount) VALUES (?, ?, 'meal', ?, ?)")
    for (const b of due) {
      const meal = mealById(String(b.meal))
      if (mark.run(b.child_id, b.date).changes) add.run(b.child_id, b.date, meal ? `${meal.name}, ${meal.place}` : 'Repas', -Number(b.price))
    }
  })
}

function balances(db: DB, childId: number) {
  const wallet = Number(db.prepare('SELECT COALESCE(SUM(amount), 0) AS s FROM transactions WHERE child_id = ?').get(childId)!.s)
  const reserved = Number(db.prepare('SELECT COALESCE(SUM(price), 0) AS s FROM bookings WHERE child_id = ? AND settled = 0').get(childId)!.s)
  return { wallet, reserved, available: wallet - reserved }
}

function ownChild(db: DB, parentId: number, childId: unknown) {
  const row = Number.isInteger(childId) && db.prepare('SELECT id, name FROM children WHERE id = ? AND parent_id = ?').get(childId as number, parentId)
  if (!row) throw new UserError('Enfant introuvable.', 404)
  return { id: Number(row.id), name: String(row.name) }
}

export function getState(db: DB, parentId: number, now: Now = parisNow()): State {
  settle(db, now.date)
  const children = db.prepare('SELECT * FROM children WHERE parent_id = ? ORDER BY id').all(parentId).map((c): Child => {
    const { wallet, reserved } = balances(db, Number(c.id))
    return {
      id: Number(c.id), name: String(c.name), grade: String(c.grade), alertAt: Number(c.alert_at),
      allergens: JSON.parse(String(c.allergens)), pattern: JSON.parse(String(c.pattern)), wallet, reserved,
    }
  })
  const mine = 'child_id IN (SELECT id FROM children WHERE parent_id = ?)'
  const bookings = db.prepare(`SELECT child_id AS childId, date, meal, price FROM bookings WHERE ${mine} ORDER BY date`).all(parentId)
  const transactions = db.prepare(`SELECT id, child_id AS childId, date, kind, label, amount FROM transactions WHERE ${mine} ORDER BY date DESC, id DESC`).all(parentId)
  return {
    now,
    parent: String(db.prepare('SELECT name FROM parents WHERE id = ?').get(parentId)!.name),
    children,
    bookings: bookings as unknown as Booking[],
    transactions: transactions as unknown as Tx[],
    menus: ALL_MENUS,
  }
}

/** Applique toutes les modifications, ou aucune. */
export function applyChanges(db: DB, parentId: number, changes: unknown, now: Now = parisNow()) {
  if (!Array.isArray(changes) || !changes.length || changes.length > 800) throw new UserError('Aucune modification à enregistrer.')
  settle(db, now.date)
  transaction(db, () => {
    const before = new Map<number, { name: string; available: number }>()
    for (const c of changes as Change[]) {
      const child = ownChild(db, parentId, c?.childId)
      if (!before.has(child.id)) before.set(child.id, { name: child.name, available: balances(db, child.id).available })
      if (!isDate(c.date)) throw new UserError('Date invalide.')
      const [y, m, d] = c.date.split('-')
      if (!isEditable(c.date, now)) throw new UserError(`Le ${d}/${m}/${y} n'est plus modifiable. Retirez ce jour puis validez à nouveau.`, 409)
      if (c.meal === null) {
        db.prepare('DELETE FROM bookings WHERE child_id = ? AND date = ? AND settled = 0').run(child.id, c.date)
      } else {
        const meal = mealById(c.meal)
        if (!meal) throw new UserError('Type de repas inconnu.')
        db.prepare(`INSERT INTO bookings (child_id, date, meal, price) VALUES (?, ?, ?, ?)
          ON CONFLICT (child_id, date) DO UPDATE SET meal = excluded.meal, price = excluded.price`).run(child.id, c.date, meal.id, meal.price)
      }
    }
    for (const [id, was] of before) {
      const { available } = balances(db, id)
      // Un solde déjà négatif ne doit pas empêcher d'annuler des repas.
      if (available < 0 && available < was.available) throw new UserError(`Il manque ${euros(-available)} dans le porte-monnaie de ${was.name}.`, 402)
    }
  })
}

const isAmount = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0

/** Simulation : aucun prestataire de paiement n'est branché. */
export function topUp(db: DB, parentId: number, childId: unknown, amount: unknown, now: Now = parisNow()) {
  const child = ownChild(db, parentId, childId)
  if (!isAmount(amount) || amount < TOPUP_MIN || amount > TOPUP_MAX) throw new UserError(`Le montant doit être compris entre ${euros(TOPUP_MIN)} et ${euros(TOPUP_MAX)}.`)
  db.prepare("INSERT INTO transactions (child_id, date, kind, label, amount) VALUES (?, ?, 'topup', 'Rechargement', ?)").run(child.id, now.date, amount)
}

export function transfer(db: DB, parentId: number, from: unknown, to: unknown, amount: unknown, now: Now = parisNow()) {
  const a = ownChild(db, parentId, from)
  const b = ownChild(db, parentId, to)
  if (a.id === b.id) throw new UserError('Choisissez deux enfants différents.')
  if (!isAmount(amount)) throw new UserError('Montant invalide.')
  transaction(db, () => {
    const { available } = balances(db, a.id)
    if (amount > available) throw new UserError(`${a.name} n'a que ${euros(Math.max(0, available))} disponibles.`, 402)
    const add = db.prepare("INSERT INTO transactions (child_id, date, kind, label, amount) VALUES (?, ?, 'transfer', ?, ?)")
    add.run(a.id, now.date, `Transfert vers ${b.name}`, -amount)
    add.run(b.id, now.date, `Transfert de ${a.name}`, amount)
  })
}

export function updateChild(db: DB, parentId: number, childId: unknown, patch: any) {
  const child = ownChild(db, parentId, childId)
  if (patch?.allergens !== undefined) {
    if (!Array.isArray(patch.allergens) || !patch.allergens.every((a: Allergen) => ALLERGENS.includes(a))) throw new UserError('Allergène inconnu.')
    db.prepare('UPDATE children SET allergens = ? WHERE id = ?').run(JSON.stringify([...new Set(patch.allergens)]), child.id)
  }
  if (patch?.pattern !== undefined) {
    const clean: WeekPattern = {}
    for (const d of SERVED_WEEKDAYS) {
      const meal = patch.pattern?.[d]
      if (meal === undefined || meal === null) continue
      if (!MEALS.some((m) => m.id === meal)) throw new UserError('Type de repas inconnu.')
      clean[String(d) as keyof WeekPattern] = meal as MealId
    }
    db.prepare('UPDATE children SET pattern = ? WHERE id = ?').run(JSON.stringify(clean), child.id)
  }
  if (patch?.alertAt !== undefined) {
    if (!Number.isInteger(patch.alertAt) || patch.alertAt < 0 || patch.alertAt > TOPUP_MAX) throw new UserError("Seuil d'alerte invalide.")
    db.prepare('UPDATE children SET alert_at = ? WHERE id = ?').run(patch.alertAt, child.id)
  }
}

export function toIcs(state: State): string {
  const esc = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n')
  const name = new Map(state.children.map((c) => [c.id, c.name]))
  const stamp = state.now.date.replaceAll('-', '') + 'T000000Z'
  const events = state.bookings.filter((b) => b.date >= state.now.date).map((b) => {
    const meal = mealById(b.meal)!
    const day = b.date.replaceAll('-', '')
    const menu = b.meal === 'self' ? state.menus.find((m) => m.date === b.date)?.dishes.map((d) => d.name).join('\n') : meal.about
    return ['BEGIN:VEVENT', `UID:${b.childId}-${b.date}@cantine-facile`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Europe/Paris:${day}T120000`, `DTEND;TZID=Europe/Paris:${day}T130000`,
      `SUMMARY:${esc(`Cantine ${name.get(b.childId)} (${meal.short})`)}`, `DESCRIPTION:${esc(menu ?? '')}`, 'END:VEVENT']
  })
  // La norme limite une ligne à 75 octets : on replie les longues.
  const fold = (line: string) => {
    let out = '', size = 0
    for (const ch of line) {
      const n = Buffer.byteLength(ch)
      if (size + n > 73) { out += '\r\n '; size = 1 }
      out += ch
      size += n
    }
    return out
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CantineFacile//FR', ...events.flat(), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}

export function toCsv(state: State): string {
  const name = new Map(state.children.map((c) => [c.id, c.name]))
  const rows = state.transactions.map((t) => [t.date.split('-').reverse().join('/'), name.get(t.childId), t.label, (t.amount / 100).toFixed(2).replace('.', ',')])
  // Point-virgule et BOM : Excel en français ouvre le fichier correctement.
  return '\ufeff' + [['Date', 'Enfant', 'Opération', 'Montant (€)'], ...rows].map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(';')).join('\r\n') + '\r\n'
}
