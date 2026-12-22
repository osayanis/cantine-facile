import type { Allergen, Diet, DishId, Hunger } from './config.ts'

export type Course = 'Entrée' | 'Plat' | 'Accompagnement' | 'Laitage' | 'Dessert'
export type Tag = 'bio' | 'local' | 'végé' | 'porc'
export interface Dish { course: Course; name: string; allergens: Allergen[]; tags: Tag[] }
export interface Menu {
  date: string
  dishes: Dish[]
  /** L'autre plat, végétarien. */
  alt: Dish
  /** Raison de la fermeture, si la cuisine ne sert pas ce jour-là. */
  closed: string | null
  note: string | null
}

export interface Child {
  id: number
  name: string
  grade: string
  allergens: Allergen[]
  diet: Diet
  /** Jours où l'enfant mange d'habitude, 1 = lundi. */
  days: number[]
  hunger: Hunger
}
/** Ce qui est prévu pour un enfant un jour donné. */
export interface Plan { childId: number; date: string; eats: boolean; dish: DishId; hunger: Hunger }
/** Une demande de la famille : seuls les champs présents changent. */
export interface Choice { childId: number; date: string; eats?: boolean; dish?: DishId; hunger?: Hunger }

export type Score = 1 | 2 | 3
export interface Rating { childId: number; date: string; score: Score }
/** Avis de toute l'école sur un plat. `loved` : part de « Adoré », de 0 à 1. */
export interface Taste { name: string; votes: number; average: number; loved: number }
export interface Poll { id: number; date: string; closes: string; options: Dish[]; counts: number[]; winner: number | null; mine: Record<number, number> }

export interface Bill { month: string; lines: { childId: number; meals: number; total: number }[]; total: number; paid: string | null; current: boolean }

interface Base { now: { date: string; hour: number }; name: string; menus: Menu[]; tastes: Taste[]; polls: Poll[] }
export interface FamilyState extends Base { role: 'famille'; children: Child[]; plan: Plan[]; ratings: Rating[]; bills: Bill[] }
export interface KitchenState extends Base { role: 'cuisine'; children: Child[]; plan: Plan[] }
export type State = FamilyState | KitchenState
