// Tout ce qui dépend de l'établissement est ici. À relire chaque année.

export type MealId = 'self' | 'panier' | 'fastfood'

export interface MealType {
  id: MealId
  short: string
  name: string
  place: string
  /** Prix en centimes. */
  price: number
  about: string
}

export const MEALS: MealType[] = [
  // 7,10 € est le prix relevé dans l'ancienne application.
  { id: 'self', short: 'Self', name: 'Plateau repas', place: 'Self', price: 710, about: 'Entrée, plat, laitage et dessert' },
  // Les deux prix suivants sont des exemples : l'ancienne application ne les montrait pas.
  { id: 'panier', short: 'Panier', name: 'Panier repas', place: 'Cantine', price: 590, about: 'Sandwich, crudités et fruit à emporter' },
  { id: 'fastfood', short: 'Fast-food', name: 'Plateau repas', place: 'Fast-food', price: 710, about: 'Burger ou wrap, accompagnement et dessert' },
]

export const mealById = (id: string) => MEALS.find((m) => m.id === id)

/** Jours servis, 1 = lundi. Pas de cantine le mercredi. */
export const SERVED_WEEKDAYS = [1, 2, 4, 5]

/** Un repas se réserve ou s'annule jusqu'à la veille à cette heure (Paris). Règle supposée. */
export const DEADLINE_HOUR = 18

export interface Closure { from: string; to: string; label: string }

export const YEAR = { from: '2026-09-01', to: '2027-07-02', label: '2026-2027' }

/** Vacances zone A (data.education.gouv.fr) et jours fériés, bornes incluses. */
export const CLOSURES: Closure[] = [
  { from: '2026-10-17', to: '2026-11-01', label: 'Vacances de la Toussaint' },
  { from: '2026-11-11', to: '2026-11-11', label: 'Armistice' },
  { from: '2026-12-19', to: '2027-01-03', label: 'Vacances de Noël' },
  { from: '2027-02-13', to: '2027-02-28', label: "Vacances d'hiver" },
  { from: '2027-03-29', to: '2027-03-29', label: 'Lundi de Pâques' },
  { from: '2027-04-10', to: '2027-04-25', label: 'Vacances de printemps' },
  { from: '2027-05-06', to: '2027-05-07', label: "Pont de l'Ascension" },
  { from: '2027-05-17', to: '2027-05-17', label: 'Lundi de Pentecôte' },
]

export const ALLERGENS = [
  'gluten', 'lait', 'œufs', 'poisson', 'crustacés', 'mollusques', 'arachides',
  'fruits à coque', 'soja', 'céleri', 'moutarde', 'sésame', 'lupin', 'sulfites',
] as const
export type Allergen = (typeof ALLERGENS)[number]

export const TOPUP_MIN = 500
export const TOPUP_MAX = 30000
