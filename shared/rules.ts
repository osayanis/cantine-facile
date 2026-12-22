import { CANCEL_HOUR, CLOSURES, DEADLINE_HOUR, SERVED_WEEKDAYS, YEAR, type Closure, type DishId } from './config.ts'
import type { Child, Dish, Menu } from './types.ts'

// Les dates sont des chaînes « AAAA-MM-JJ » : elles se comparent telles quelles
// et ne changent jamais de jour selon le fuseau du téléphone.

const utc = (iso: string) => new Date(iso + 'T00:00:00Z')

export const isDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(+utc(v)) && utc(v).toISOString().startsWith(v)

export function addDays(iso: string, n: number): string {
  const d = utc(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 1 = lundi … 7 = dimanche */
export const weekday = (iso: string) => utc(iso).getUTCDay() || 7
export const mondayOf = (iso: string) => addDays(iso, 1 - weekday(iso))
export const daysBetween = (a: string, b: string) => Math.round((+utc(b) - +utc(a)) / 86400000)

export function addMonths(month: string, n: number): string {
  const d = utc(month + '-01')
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 7)
}

export function monthDays(month: string): string[] {
  const days: string[] = []
  for (let d = month + '-01'; d.startsWith(month); d = addDays(d, 1)) days.push(d)
  return days
}

/** Date et heure à Paris, quel que soit le fuseau de la machine. */
export function parisNow(now = new Date()): { date: string; hour: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((p) => [p.type, p.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) }
}

export const closureOn = (iso: string): Closure | undefined => CLOSURES.find((c) => iso >= c.from && iso <= c.to)

/** La cantine sert-elle ce jour-là ? */
export const isServed = (iso: string) =>
  iso >= YEAR.from && iso <= YEAR.to && SERVED_WEEKDAYS.includes(weekday(iso)) && !closureOn(iso)

/** Peut-on encore ajouter un repas ou changer de plat ce jour-là ? */
export function isEditable(iso: string, now = parisNow()): boolean {
  if (!isServed(iso)) return false
  const eve = addDays(iso, -1)
  return now.date < eve || (now.date === eve && now.hour < DEADLINE_HOUR)
}

/** Peut-on encore dire que l'enfant ne mangera pas ? */
export const isCancellable = (iso: string, now = parisNow()) =>
  isServed(iso) && (now.date < iso || (now.date === iso && now.hour < CANCEL_HOUR))

export function servedBetween(from: string, to: string): string[] {
  const days: string[] = []
  for (let d = from < YEAR.from ? YEAR.from : from; d <= to && d <= YEAR.to; d = addDays(d, 1)) if (isServed(d)) days.push(d)
  return days
}

export const mainOf = (menu: Menu, dish: DishId): Dish => (dish === 'vege' ? menu.alt : menu.dishes.find((d) => d.course === 'Plat')!)
/** Les plats réellement servis à un enfant, selon son choix. */
export const servedDishes = (menu: Menu, dish: DishId): Dish[] => menu.dishes.map((d) => (d.course === 'Plat' ? mainOf(menu, dish) : d))

type Eater = Pick<Child, 'allergens' | 'diet'>
const clashes = (c: Eater, d: Dish) =>
  d.allergens.some((a) => c.allergens.includes(a)) || (c.diet !== 'tout' && d.tags.includes('porc'))

/** Plats à ne pas servir à cet enfant, parmi ceux de son plateau. */
export const toAvoid = (c: Eater, menu: Menu, dish: DishId) => servedDishes(menu, dish).filter((d) => clashes(c, d))

/** Le plat retenu quand la famille n'a rien choisi, et pourquoi. */
export function autoDish(c: Eater, menu: Menu): { dish: DishId; why?: string } {
  if (c.diet === 'vege') return { dish: 'vege' }
  const main = mainOf(menu, 'plat')
  if (!clashes(c, main) || clashes(c, menu.alt)) return { dish: 'plat' }
  const hits = main.allergens.filter((a) => c.allergens.includes(a))
  return { dish: 'vege', why: hits.length ? `le plat du jour contient : ${hits.join(', ')}` : 'le plat du jour contient du porc' }
}
