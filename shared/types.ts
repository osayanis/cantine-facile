import type { Allergen, MealId } from './config.ts'
import type { WeekPattern } from './rules.ts'

export interface Child {
  id: number
  name: string
  grade: string
  allergens: Allergen[]
  pattern: WeekPattern
  /** Seuil d'alerte du solde, en centimes. */
  alertAt: number
  /** Argent réellement versé et pas encore consommé. */
  wallet: number
  /** Total des repas réservés à venir. */
  reserved: number
}
export interface Booking { childId: number; date: string; meal: MealId; price: number }
export type TxKind = 'topup' | 'meal' | 'transfer'
export interface Tx { id: number; childId: number; date: string; kind: TxKind; label: string; amount: number }
export interface Dish { course: 'Entrée' | 'Plat' | 'Accompagnement' | 'Laitage' | 'Dessert'; name: string; allergens: Allergen[]; tags?: ('bio' | 'local' | 'végé')[] }
export interface Menu { date: string; dishes: Dish[] }
export interface State {
  now: { date: string; hour: number }
  parent: string
  children: Child[]
  bookings: Booking[]
  transactions: Tx[]
  menus: Menu[]
}
export interface Change { childId: number; date: string; meal: MealId | null }
