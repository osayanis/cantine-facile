import { mondayOf, addDays } from '../shared/rules.ts'

const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('fr-FR', { ...o, timeZone: 'UTC' })
  return (iso: string) => f.format(new Date(iso.slice(0, 10).padEnd(10, '-01') + 'T00:00:00Z'))
}
export const euro = (cents: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100)
export const dayLong = fmt({ weekday: 'long', day: 'numeric', month: 'long' })
export const dayShort = fmt({ weekday: 'short', day: 'numeric', month: 'short' })
export const dayMonth = fmt({ day: 'numeric', month: 'long' })
export const weekdayName = fmt({ weekday: 'long' })
export const weekdayShort = fmt({ weekday: 'short' })
export const monthName = fmt({ month: 'long' })
export const monthYear = fmt({ month: 'long', year: 'numeric' })
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Minuscule au début seulement : « saucisse de Toulouse ». */
export const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n < 2 ? one : many}`
export const weekLabel = (iso: string) => {
  const a = mondayOf(iso), b = addDays(a, 4)
  return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} au ${dayMonth(b)}` : `${dayMonth(a)} au ${dayMonth(b)}`
}
/** « de Noé », « d'Inès » */
export const of = (name: string) => (/^[aeiouyhàâéèêëîïôœ]/i.test(name) ? `d'${name}` : `de ${name}`)
