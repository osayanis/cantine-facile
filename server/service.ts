import { ALLERGENS, DEADLINE_HOUR, DIETS, HUNGERS, PRICE, SCHOOL, SERVED_WEEKDAYS, VOTE_DAYS, YEAR, type DishId, type Hunger } from '../shared/config.ts'
import { addDays, autoDish, isCancellable, isDate, isEditable, isServed, mainOf, parisNow, servedBetween, servedDishes, weekday } from '../shared/rules.ts'
import type { Bill, Child, Choice, Dish, FamilyState, KitchenState, Menu, Plan, Poll, Rating, State, Tag, Taste } from '../shared/types.ts'
import { transaction, type DB } from './db.ts'

/** Erreur dont le message peut être montré tel quel. */
export class UserError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
type Now = { date: string; hour: number }
type Row = Record<string, unknown>
const fr = (iso: string) => iso.split('-').reverse().join('/')

// ---------- Lecture ----------
const toMenu = (r: Row): Menu => ({
  date: String(r.date), dishes: JSON.parse(String(r.dishes)), alt: JSON.parse(String(r.alt)),
  closed: r.closed === null ? null : String(r.closed), note: r.note === null ? null : String(r.note),
})
const allMenus = (db: DB) => db.prepare('SELECT * FROM menus ORDER BY date').all().map(toMenu)
function menuOn(db: DB, date: string): Menu {
  const r = db.prepare('SELECT * FROM menus WHERE date = ?').get(date)
  if (!r) throw new UserError(`Pas de menu le ${fr(date)}.`, 404)
  return toMenu(r)
}
const toChild = (c: Row): Child => ({
  id: Number(c.id), name: String(c.name), grade: String(c.grade), diet: c.diet as Child['diet'], hunger: Number(c.hunger) as Hunger,
  allergens: JSON.parse(String(c.allergens)), days: JSON.parse(String(c.days)),
})
const childrenOf = (db: DB, parentId?: number) =>
  (parentId === undefined ? db.prepare('SELECT * FROM children ORDER BY id').all() : db.prepare('SELECT * FROM children WHERE parent_id = ? ORDER BY id').all(parentId)).map(toChild)

/** Habitudes de l'enfant + exceptions = ce qui est prévu ce jour-là. */
function resolve(child: Child, menu: Menu, x?: Row): Plan {
  return {
    childId: child.id, date: menu.date,
    eats: !menu.closed && (x?.eats == null ? child.days.includes(weekday(menu.date)) : x.eats === 1),
    dish: (x?.dish as DishId | null) ?? autoDish(child, menu).dish,
    hunger: (x?.hunger as Hunger | null) ?? child.hunger,
  }
}
const keyOf = (id: unknown, date: unknown) => `${id}|${date}`
const frozenUntil = (db: DB) => String(db.prepare("SELECT value FROM meta WHERE key = 'frozen'").get()?.value ?? addDays(YEAR.from, -1))

function planFor(db: DB, children: Child[], menus: Menu[]): Plan[] {
  const choices = new Map(db.prepare('SELECT * FROM choices').all().map((c) => [keyOf(c.child_id, c.date), c]))
  const meals = new Map(db.prepare('SELECT * FROM meals').all().map((m) => [keyOf(m.child_id, m.date), m]))
  const frozen = frozenUntil(db)
  return children.flatMap((child) => menus.map((menu): Plan => {
    const key = keyOf(child.id, menu.date)
    if (menu.date > frozen) return resolve(child, menu, choices.get(key))
    const m = meals.get(key)
    if (!m) return { ...resolve(child, menu), eats: false }
    return { childId: child.id, date: menu.date, eats: !m.absent && !menu.closed, dish: m.dish as DishId, hunger: Number(m.hunger) as Hunger }
  }))
}

// ---------- Le temps qui passe ----------
/** Fige les repas dont l'heure limite est passée et ferme les votes échus. Sans effet s'il n'y a rien à faire. */
export function settle(db: DB, now: Now) {
  const last = now.hour < DEADLINE_HOUR ? now.date : addDays(now.date, 1)
  const from = addDays(frozenUntil(db), 1)
  if (from <= last) transaction(db, () => {
    const children = childrenOf(db)
    const add = db.prepare('INSERT OR IGNORE INTO meals (child_id, date, dish, hunger, price) VALUES (?, ?, ?, ?, ?)')
    const find = db.prepare('SELECT * FROM choices WHERE child_id = ? AND date = ?')
    for (const date of servedBetween(from, last)) {
      const menu = menuOn(db, date)
      for (const c of children) {
        const p = resolve(c, menu, find.get(c.id, date))
        if (p.eats) add.run(c.id, date, p.dish, p.hunger, PRICE)
      }
    }
    db.prepare("INSERT INTO meta VALUES ('frozen', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(last)
  })
  for (const p of db.prepare('SELECT id FROM polls WHERE winner IS NULL AND closes < ?').all(now.date)) closePoll(db, Number(p.id))
}

const SERVED = 'absent = 0 AND date NOT IN (SELECT date FROM menus WHERE closed IS NOT NULL)'

// ---------- État envoyé à l'interface ----------
function tastes(db: DB): Taste[] {
  return db.prepare('SELECT name, COUNT(*) AS votes, AVG(score) AS average, AVG(score = 3) AS loved FROM ratings GROUP BY name ORDER BY loved DESC, average DESC').all() as unknown as Taste[]
}
function polls(db: DB, mine: Child[]): Poll[] {
  const ids = new Set(mine.map((c) => c.id))
  return db.prepare('SELECT * FROM polls ORDER BY date DESC LIMIT 6').all().map((p) => {
    const options: Dish[] = JSON.parse(String(p.options))
    const votes = db.prepare('SELECT child_id, choice FROM votes WHERE poll_id = ?').all(p.id)
    return {
      id: Number(p.id), date: String(p.date), closes: String(p.closes), options, winner: p.winner === null ? null : Number(p.winner),
      counts: options.map((_, i) => votes.filter((v) => v.choice === i).length),
      mine: Object.fromEntries(votes.filter((v) => ids.has(Number(v.child_id))).map((v) => [Number(v.child_id), Number(v.choice)])),
    }
  })
}
function bills(db: DB, parentId: number, now: Now): Bill[] {
  const rows = db.prepare(`SELECT substr(date, 1, 7) AS month, child_id, COUNT(*) AS meals, SUM(price) AS total FROM meals
    WHERE ${SERVED} AND date <= ? AND child_id IN (SELECT id FROM children WHERE parent_id = ?) GROUP BY 1, 2 ORDER BY 1 DESC, 2`).all(now.date, parentId)
  const paid = new Map(db.prepare('SELECT month, date FROM payments WHERE parent_id = ?').all(parentId).map((p) => [String(p.month), String(p.date)]))
  return [...new Set(rows.map((r) => String(r.month)))].map((month) => {
    const lines = rows.filter((r) => r.month === month).map((r) => ({ childId: Number(r.child_id), meals: Number(r.meals), total: Number(r.total) }))
    return { month, lines, total: lines.reduce((s, l) => s + l.total, 0), paid: paid.get(month) ?? null, current: month === now.date.slice(0, 7) }
  })
}

export function getState(db: DB, userId: number, now: Now = parisNow()): State {
  settle(db, now)
  const user = db.prepare('SELECT name, role FROM users WHERE id = ?').get(userId)!
  const menus = allMenus(db)
  const base = { now, name: String(user.name), menus, tastes: tastes(db) }
  if (user.role === 'cuisine') {
    const children = childrenOf(db)
    const past = menus.filter((m) => m.date < now.date).slice(-8), next = menus.filter((m) => m.date >= now.date).slice(0, 24)
    return { ...base, role: 'cuisine', children, polls: polls(db, []), plan: planFor(db, children, [...past, ...next]).filter((p) => p.eats) } satisfies KitchenState
  }
  const children = childrenOf(db, userId)
  const ratings = db.prepare('SELECT child_id AS childId, date, score FROM ratings WHERE child_id IN (SELECT id FROM children WHERE parent_id = ?)').all(userId) as unknown as Rating[]
  return { ...base, role: 'famille', children, plan: planFor(db, children, menus), polls: polls(db, children), ratings, bills: bills(db, userId, now) } satisfies FamilyState
}

// ---------- Famille ----------
function ownChild(db: DB, parentId: number, childId: unknown): Child {
  const row = Number.isInteger(childId) && db.prepare('SELECT * FROM children WHERE id = ? AND parent_id = ?').get(childId as number, parentId)
  if (!row) throw new UserError('Enfant introuvable.', 404)
  return toChild(row)
}

/** Applique toutes les demandes, ou aucune. */
export function applyChoices(db: DB, parentId: number, list: unknown, now: Now = parisNow()) {
  if (!Array.isArray(list) || !list.length || list.length > 800) throw new UserError('Rien à enregistrer.')
  settle(db, now)
  transaction(db, () => {
    for (const c of list as Choice[]) {
      const child = ownChild(db, parentId, c?.childId)
      if (!isDate(c.date) || !isServed(c.date)) throw new UserError("La cantine n'est pas ouverte ce jour-là.")
      if (c.eats !== undefined && typeof c.eats !== 'boolean') throw new UserError('Demande invalide.')
      if (c.dish !== undefined && c.dish !== 'plat' && c.dish !== 'vege') throw new UserError('Plat inconnu.')
      if (c.hunger !== undefined && !HUNGERS.some((h) => h.id === c.hunger)) throw new UserError('Appétit inconnu.')
      const menu = menuOn(db, c.date)
      if (menu.closed) throw new UserError(`La cantine est fermée le ${fr(c.date)} : ${menu.closed}.`, 409)

      if (!isEditable(c.date, now)) {
        // Trop tard pour changer, mais un repas prévu peut encore être annulé le matin même.
        if (c.eats === undefined || c.dish || c.hunger || !isCancellable(c.date, now)) throw new UserError(`Le ${fr(c.date)} n'est plus modifiable.`, 409)
        const { changes } = db.prepare('UPDATE meals SET absent = ? WHERE child_id = ? AND date = ?').run(c.eats ? 0 : 1, child.id, c.date)
        if (!changes && c.eats) throw new UserError(`Il est trop tard pour ajouter un repas le ${fr(c.date)}.`, 409)
        continue
      }
      const was = db.prepare('SELECT * FROM choices WHERE child_id = ? AND date = ?').get(child.id, c.date)
      const want = resolve(child, menu, { ...was, ...(c.eats !== undefined && { eats: c.eats ? 1 : 0 }), ...(c.dish && { dish: c.dish }), ...(c.hunger && { hunger: c.hunger }) })
      const usual = resolve(child, menu)
      // On ne garde que ce qui sort des habitudes : si elles changent, le reste suit.
      const eats = want.eats === usual.eats ? null : want.eats ? 1 : 0
      const dish = want.dish === usual.dish ? null : want.dish
      const hunger = want.hunger === usual.hunger ? null : want.hunger
      db.prepare('DELETE FROM choices WHERE child_id = ? AND date = ?').run(child.id, c.date)
      if (eats !== null || dish || hunger) db.prepare('INSERT INTO choices VALUES (?, ?, ?, ?, ?)').run(child.id, c.date, eats, dish, hunger)
    }
  })
}

export function updateChild(db: DB, parentId: number, childId: unknown, patch: any, now: Now = parisNow()) {
  const child = ownChild(db, parentId, childId)
  settle(db, now) // les repas passés gardent les anciennes habitudes
  const set = (col: 'allergens' | 'diet' | 'days' | 'hunger', v: string | number) => db.prepare(`UPDATE children SET ${col} = ? WHERE id = ?`).run(v, child.id)
  const subset = (v: unknown, of: readonly unknown[]) => Array.isArray(v) && v.every((x) => of.includes(x))
  if (patch?.allergens !== undefined) {
    if (!subset(patch.allergens, ALLERGENS)) throw new UserError('Allergène inconnu.')
    set('allergens', JSON.stringify([...new Set(patch.allergens)]))
  }
  if (patch?.days !== undefined) {
    if (!subset(patch.days, SERVED_WEEKDAYS)) throw new UserError('Jour inconnu.')
    set('days', JSON.stringify([...new Set<number>(patch.days)].sort()))
  }
  if (patch?.diet !== undefined) {
    if (!DIETS.some((d) => d.id === patch.diet)) throw new UserError('Régime inconnu.')
    set('diet', patch.diet)
  }
  if (patch?.hunger !== undefined) {
    if (!HUNGERS.some((h) => h.id === patch.hunger)) throw new UserError('Appétit inconnu.')
    set('hunger', patch.hunger)
  }
}

export function rate(db: DB, parentId: number, childId: unknown, date: unknown, score: unknown, now: Now = parisNow()) {
  const child = ownChild(db, parentId, childId)
  settle(db, now)
  if (score !== 1 && score !== 2 && score !== 3) throw new UserError('Avis invalide.')
  const meal = isDate(date) && date <= now.date && db.prepare(`SELECT dish FROM meals WHERE child_id = ? AND date = ? AND ${SERVED}`).get(child.id, date)
  if (!meal) throw new UserError("On ne peut noter qu'un repas déjà mangé.")
  db.prepare('INSERT INTO ratings VALUES (?, ?, ?, ?) ON CONFLICT (child_id, date) DO UPDATE SET score = excluded.score')
    .run(child.id, date as string, mainOf(menuOn(db, date as string), meal.dish as DishId).name, score)
}

export function vote(db: DB, parentId: number, pollId: unknown, childId: unknown, choice: unknown, now: Now = parisNow()) {
  const child = ownChild(db, parentId, childId)
  settle(db, now)
  const poll = Number.isInteger(pollId) && db.prepare('SELECT * FROM polls WHERE id = ?').get(pollId as number)
  if (!poll || poll.winner !== null) throw new UserError('Ce vote est terminé.', 409)
  if (!Number.isInteger(choice) || !JSON.parse(String(poll.options))[choice as number]) throw new UserError('Plat inconnu.')
  db.prepare('INSERT INTO votes VALUES (?, ?, ?) ON CONFLICT (poll_id, child_id) DO UPDATE SET choice = excluded.choice').run(pollId as number, child.id, choice as number)
}

/** Simulation : aucun prestataire de paiement n'est branché. */
export function pay(db: DB, parentId: number, month: unknown, now: Now = parisNow()) {
  settle(db, now)
  const bill = bills(db, parentId, now).find((b) => b.month === month)
  if (!bill) throw new UserError('Facture introuvable.', 404)
  if (bill.current) throw new UserError("Cette facture n'est pas encore arrêtée.")
  if (bill.paid) throw new UserError('Cette facture est déjà réglée.', 409)
  db.prepare('INSERT INTO payments VALUES (?, ?, ?, ?)').run(parentId, bill.month, bill.total, now.date)
}

// ---------- Cuisine ----------
const TAGS: Tag[] = ['bio', 'local', 'végé', 'porc']
function cleanDish(d: any, course: Dish['course']): Dish {
  const name = typeof d?.name === 'string' ? d.name.trim().replace(/\s+/g, ' ') : ''
  if (!name || name.length > 70) throw new UserError(`Indiquez un nom de 70 caractères au plus (${course.toLowerCase()}).`)
  if (!Array.isArray(d.allergens) || !d.allergens.every((a: any) => ALLERGENS.includes(a))) throw new UserError('Allergène inconnu.')
  if (!Array.isArray(d.tags) || !d.tags.every((t: any) => TAGS.includes(t))) throw new UserError('Étiquette inconnue.')
  return { course, name, allergens: [...new Set<any>(d.allergens)], tags: [...new Set<any>(d.tags)] }
}
const cleanText = (v: unknown, what: string) => {
  if (v === null || v === undefined || v === '') return null
  if (typeof v !== 'string' || v.trim().length > 140) throw new UserError(`${what} : 140 caractères au plus.`)
  return v.trim() || null
}

export function saveMenu(db: DB, date: unknown, body: any, now: Now = parisNow()) {
  settle(db, now)
  if (!isDate(date)) throw new UserError('Date invalide.')
  const old = menuOn(db, date)
  if (date < now.date) throw new UserError('Ce repas est passé : son menu ne change plus.', 409)
  const dishes = old.dishes.map((d) => cleanDish(body?.dishes?.find?.((x: any) => x?.course === d.course), d.course))
  const alt = cleanDish(body?.alt, 'Plat')
  if (!alt.tags.includes('végé')) alt.tags.unshift('végé')
  if (alt.tags.includes('porc')) throw new UserError("L'autre plat doit rester végétarien.")
  const closed = cleanText(body.closed, 'Raison'), note = cleanText(body.note, 'Mot de la cuisine')
  // Un jour fermé n'est jamais facturé (voir SERVED). S'il est rouvert, les repas prévus reviennent.
  db.prepare('UPDATE menus SET dishes = ?, alt = ?, closed = ?, note = ? WHERE date = ?').run(JSON.stringify(dishes), JSON.stringify(alt), closed, note, date)
}

export function openPoll(db: DB, date: unknown, names: unknown, now: Now = parisNow()) {
  settle(db, now)
  if (!isDate(date) || !isServed(date) || addDays(date, -VOTE_DAYS) < now.date) throw new UserError(`Choisissez un jour de service dans au moins ${VOTE_DAYS} jours.`)
  if (menuOn(db, date).closed) throw new UserError('La cantine est fermée ce jour-là.')
  if (!Array.isArray(names) || names.length < 2 || names.length > 3 || new Set(names).size !== names.length) throw new UserError('Proposez deux ou trois plats différents.')
  const known = new Map(allMenus(db).flatMap((m) => [mainOf(m, 'plat'), m.alt]).map((d) => [d.name, d]))
  const options = names.map((n) => known.get(n) ?? (() => { throw new UserError('Plat inconnu.') })())
  if (db.prepare('SELECT 1 FROM polls WHERE date = ?').get(date)) throw new UserError('Il y a déjà un vote pour ce jour.', 409)
  db.prepare('INSERT INTO polls (date, closes, options) VALUES (?, ?, ?)').run(date, addDays(date, -VOTE_DAYS), JSON.stringify(options))
}

/** Ferme le vote et met le plat gagnant au menu. À égalité, le premier proposé l'emporte. */
export function closePoll(db: DB, id: unknown) {
  const poll = Number.isInteger(id) && db.prepare('SELECT * FROM polls WHERE id = ? AND winner IS NULL').get(id as number)
  if (!poll) throw new UserError('Ce vote est terminé.', 409)
  const options: Dish[] = JSON.parse(String(poll.options))
  const counts = options.map((_, i) => Number(db.prepare('SELECT COUNT(*) AS n FROM votes WHERE poll_id = ? AND choice = ?').get(poll.id, i)!.n))
  const winner = counts.indexOf(Math.max(...counts))
  transaction(db, () => {
    db.prepare('UPDATE polls SET winner = ? WHERE id = ?').run(winner, poll.id)
    const menu = menuOn(db, String(poll.date))
    db.prepare('UPDATE menus SET dishes = ? WHERE date = ?').run(JSON.stringify(menu.dishes.map((d) => (d.course === 'Plat' ? options[winner] : d))), poll.date)
  })
}

// ---------- Exports ----------
export function toIcs(state: FamilyState): string {
  const esc = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n')
  const name = new Map(state.children.map((c) => [c.id, c.name]))
  const menus = new Map(state.menus.map((m) => [m.date, m]))
  const stamp = state.now.date.replaceAll('-', '') + 'T000000Z'
  const events = state.plan.filter((p) => p.eats && p.date >= state.now.date).map((p) => {
    const day = p.date.replaceAll('-', '')
    return ['BEGIN:VEVENT', `UID:${p.childId}-${p.date}@cantine-facile`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Europe/Paris:${day}T120000`, `DTEND;TZID=Europe/Paris:${day}T130000`,
      `SUMMARY:${esc(`Cantine ${name.get(p.childId)}`)}`, `LOCATION:${esc(`${SCHOOL.name}, ${SCHOOL.address}`)}`, `DESCRIPTION:${esc(servedDishes(menus.get(p.date)!, p.dish).map((d) => d.name).join('\n'))}`, 'END:VEVENT']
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

export function toCsv(db: DB, parentId: number, now: Now = parisNow()): string {
  settle(db, now)
  const menus = new Map(allMenus(db).map((m) => [m.date, m]))
  const rows = db.prepare(`SELECT m.date, c.name, m.dish, m.price FROM meals m JOIN children c ON c.id = m.child_id
    WHERE c.parent_id = ? AND ${SERVED} AND m.date <= ? ORDER BY m.date DESC, c.id`).all(parentId, now.date)
    .map((r) => [fr(String(r.date)), r.name, mainOf(menus.get(String(r.date))!, r.dish as DishId).name, (Number(r.price) / 100).toFixed(2).replace('.', ',')])
  // Une cellule qui commence par = + - @ serait lue comme une formule par Excel.
  const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`
  // Point-virgule et BOM : Excel en français ouvre le fichier correctement.
  return '\ufeff' + [['Date', 'Enfant', 'Plat', 'Montant (€)'], ...rows].map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n'
}
