import { CLOSURES, DEADLINE_HOUR, SERVED_WEEKDAYS, YEAR, type Closure, type MealId } from './config.ts'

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

/** Peut-on encore réserver, changer ou annuler ce jour ? */
export function isEditable(iso: string, now = parisNow()): boolean {
  if (!isServed(iso)) return false
  const eve = addDays(iso, -1)
  return now.date < eve || (now.date === eve && now.hour < DEADLINE_HOUR)
}

export function nextServed(from: string): string | undefined {
  for (let d = from; d <= YEAR.to; d = addDays(d, 1)) if (isServed(d)) return d
}

export type WeekPattern = Partial<Record<'1' | '2' | '4' | '5', MealId>>
export const patternFor = (p: WeekPattern, iso: string) => p[String(weekday(iso)) as keyof WeekPattern]
