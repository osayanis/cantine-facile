// Tout ce qui dépend de l'établissement est ici. À relire chaque année.

export const SCHOOL = { name: 'Pic La Salle', full: 'École et collège Pic La Salle', city: 'Béziers', address: '5 place Saint-Aphrodise, Béziers' }

/** Prix d'un repas, en centimes. Exemple : à remplacer par le tarif de l'école. */
export const PRICE = 420

/** Chaque jour, deux plats au choix. Le second est toujours végétarien. */
export type DishId = 'plat' | 'vege'

export type Hunger = 1 | 2 | 3
export const HUNGERS: { id: Hunger; label: string; short: string; share: number }[] = [
  { id: 1, label: 'Petite faim', short: 'Petite', share: 0.7 },
  { id: 2, label: 'Faim normale', short: 'Normale', share: 1 },
  { id: 3, label: 'Grande faim', short: 'Grande', share: 1.3 },
]

export type Diet = 'tout' | 'sans-porc' | 'vege'
export const DIETS: { id: Diet; label: string }[] = [
  { id: 'tout', label: 'Mange de tout' },
  { id: 'sans-porc', label: 'Sans porc' },
  { id: 'vege', label: 'Végétarien' },
]

export const GRADES = ['PS', 'MS', 'GS', 'CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e']

/** Jours servis, 1 = lundi. Pas de cantine le mercredi. */
export const SERVED_WEEKDAYS = [1, 2, 4, 5]

/** Ajouter un repas ou changer de plat : jusqu'à la veille à cette heure (Paris). Règle supposée. */
export const DEADLINE_HOUR = 18
/** Annuler un repas (enfant malade) : jusqu'au matin même à cette heure. Règle supposée. */
export const CANCEL_HOUR = 9
/** Un vote se ferme ce nombre de jours avant le repas, le temps de commander. */
export const VOTE_DAYS = 3

export interface Closure { from: string; to: string; label: string }

export const YEAR = { from: '2026-09-01', to: '2027-07-02', label: '2026-2027' }

/** Vacances de l'académie de Montpellier, zone C (data.education.gouv.fr) et jours fériés, bornes incluses. */
export const CLOSURES: Closure[] = [
  { from: '2026-10-17', to: '2026-11-01', label: 'Vacances de la Toussaint' },
  { from: '2026-11-11', to: '2026-11-11', label: 'Armistice' },
  { from: '2026-12-19', to: '2027-01-03', label: 'Vacances de Noël' },
  { from: '2027-02-06', to: '2027-02-21', label: "Vacances d'hiver" },
  { from: '2027-03-29', to: '2027-03-29', label: 'Lundi de Pâques' },
  { from: '2027-04-03', to: '2027-04-18', label: 'Vacances de printemps' },
  { from: '2027-05-06', to: '2027-05-07', label: "Pont de l'Ascension" },
  { from: '2027-05-17', to: '2027-05-17', label: 'Lundi de Pentecôte' },
]

export const ALLERGENS = [
  'gluten', 'lait', 'œufs', 'poisson', 'crustacés', 'mollusques', 'arachides',
  'fruits à coque', 'soja', 'céleri', 'moutarde', 'sésame', 'lupin', 'sulfites',
] as const
export type Allergen = (typeof ALLERGENS)[number]
