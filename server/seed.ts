import type { DB } from './db.ts'
import { hashPassword } from './auth.ts'
import { YEAR, mealById, type MealId } from '../shared/config.ts'
import { addDays, isEditable, isServed, parisNow, patternFor, weekday, type WeekPattern } from '../shared/rules.ts'

/** Famille fictive. L'historique est calculé par rapport à la date du jour. */
export const DEMO = { login: 'demo', password: 'cantine', child: 'Noé', month: 5 }

export function seed(db: DB, now = parisNow()) {
  if (db.prepare('SELECT 1 FROM parents LIMIT 1').get()) return
  const parent = Number(db.prepare('INSERT INTO parents (login, password, name) VALUES (?, ?, ?)').run(DEMO.login, hashPassword(DEMO.password), 'Claire').lastInsertRowid)

  const addChild = (name: string, grade: string, month: number, allergens: string[], pattern: WeekPattern) =>
    Number(db.prepare('INSERT INTO children (parent_id, name, grade, birth_month, allergens, pattern) VALUES (?, ?, ?, ?, ?, ?)')
      .run(parent, name, grade, month, JSON.stringify(allergens), JSON.stringify(pattern)).lastInsertRowid)

  const noePattern: WeekPattern = { 1: 'self', 2: 'self', 4: 'panier', 5: 'fastfood' }
  const leaPattern: WeekPattern = { 1: 'self', 4: 'self' }
  const noe = addChild('Noé', 'Collège, 4e A', DEMO.month, [], noePattern)
  const lea = addChild('Léa', 'École, CM1 B', 9, ['fruits à coque'], leaPattern)

  const book = db.prepare('INSERT INTO bookings (child_id, date, meal, price, settled) VALUES (?, ?, ?, ?, ?)')
  const tx = db.prepare('INSERT INTO transactions (child_id, date, kind, label, amount) VALUES (?, ?, ?, ?, ?)')

  const fill = (child: number, pattern: WeekPattern, upcoming: (date: string, n: number) => MealId | undefined, target: number) => {
    let wallet = 0, reserved = 0, n = 0
    const past: { date: string; meal: MealId; price: number }[] = []
    for (let d = YEAR.from; d <= YEAR.to; d = addDays(d, 1)) {
      if (!isServed(d)) continue
      if (d < now.date) {
        const meal = patternFor(pattern, d)
        if (meal) past.push({ date: d, meal, price: mealById(meal)!.price })
      } else if (isEditable(d, now)) {
        const meal = upcoming(d, n++)
        if (meal) { book.run(child, d, meal, mealById(meal)!.price, 0); reserved += mealById(meal)!.price }
      }
    }
    // Un rechargement de 60 € dès que le solde ne couvre plus le repas suivant ;
    // le dernier est ajusté pour arriver au solde voulu.
    const topups: { date: string; amount: number }[] = []
    for (const b of past) {
      if (wallet < b.price) { topups.push({ date: addDays(b.date, -1), amount: 6000 }); wallet += 6000 }
      wallet -= b.price
    }
    const delta = reserved + target - wallet
    if (topups.length) topups.at(-1)!.amount += delta
    else topups.push({ date: now.date < YEAR.from ? now.date : YEAR.from, amount: delta })
    for (const t of topups) tx.run(child, t.date, 'topup', 'Rechargement', t.amount)
    for (const b of past) {
      const m = mealById(b.meal)!
      book.run(child, b.date, b.meal, b.price, 1)
      tx.run(child, b.date, 'meal', `${m.name}, ${m.place}`, -b.price)
    }
  }
  // Noé a sa première semaine réservée ; rien pour Léa, pour montrer le rappel de l'accueil.
  fill(noe, noePattern, (d, n) => (n < 4 && weekday(d) !== 2 ? noePattern[String(weekday(d)) as keyof WeekPattern] : undefined), 4260)
  fill(lea, leaPattern, () => undefined, 1420)
}
