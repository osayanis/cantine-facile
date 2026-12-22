import { YEAR, type Allergen } from '../shared/config.ts'
import { servedBetween } from '../shared/rules.ts'
import type { Dish, Menu } from '../shared/types.ts'

// Menus d'exemple, chargés une seule fois : ensuite, c'est la cuisine qui les modifie.
// Format : nom | allergènes | étiquettes. Un cycle de 16 repas.
const CYCLE = `
Carottes râpées au citron||bio ; Sauté de dinde à la moutarde|moutarde,lait| ; Riz pilaf|| ; Yaourt nature|lait|local ; Pomme||bio,local
Velouté de potiron|lait|local ; Lasagnes aux légumes|gluten,lait,œufs|végé ; Salade verte|moutarde| ; Saint-nectaire|lait|local ; Clémentine||bio
Betteraves vinaigrette|moutarde|bio ; Filet de colin sauce citron|poisson,lait| ; Purée de pommes de terre|lait| ; Petit-suisse|lait| ; Compote pomme-poire||local
Taboulé|gluten| ; Poulet rôti||local ; Haricots verts||bio ; Emmental|lait| ; Crème au chocolat|lait|
Salade de lentilles|moutarde|local ; Omelette au fromage|œufs,lait|végé ; Ratatouille||bio ; Yaourt aux fruits|lait| ; Banane||bio
Chou rouge aux pommes|moutarde| ; Bœuf bourguignon|sulfites,céleri|local ; Coquillettes|gluten|bio ; Cantal|lait|local ; Poire||
Concombre à la crème|lait| ; Dahl de lentilles corail||végé,bio ; Riz basmati||bio ; Fromage blanc|lait| ; Ananas frais||
Soupe de légumes|céleri|bio ; Saucisse de Toulouse||local,porc ; Lentilles vertes||local ; Bleu d'Auvergne|lait|local ; Tarte aux pommes|gluten,œufs,lait|
Macédoine mayonnaise|œufs,moutarde| ; Brandade de morue|poisson,lait| ; Salade verte|moutarde| ; Yaourt vanille|lait|bio ; Orange||bio
Céleri rémoulade|céleri,œufs,moutarde| ; Couscous aux légumes et pois chiches|gluten,céleri|végé ; Semoule|gluten|bio ; Tomme|lait|local ; Kiwi||
Salade de pâtes|gluten,moutarde| ; Rôti de porc au miel||local,porc ; Gratin de chou-fleur|lait,gluten| ; Petit-suisse|lait| ; Compote de pommes||bio
Radis et beurre|lait|local ; Parmentier de canard|lait| ; Salade verte|moutarde| ; Camembert|lait| ; Mousse au chocolat|œufs,lait|
Endives aux noix|fruits à coque,moutarde| ; Blanquette de veau|lait,céleri,gluten| ; Riz pilaf|| ; Yaourt nature|lait|local ; Raisin||
Velouté de tomate||bio ; Pizza aux légumes grillés|gluten,lait|végé ; Salade verte|moutarde| ; Comté|lait| ; Salade de fruits||
Pâté de campagne||porc ; Saumon rôti à l'aneth|poisson| ; Épinards à la crème|lait|bio ; Fromage blanc|lait| ; Madeleine|gluten,œufs,lait|
Salade de haricots blancs|moutarde|local ; Chili végétarien||végé ; Riz complet||bio ; Yaourt au citron|lait| ; Pomme au four||local
`

/** L'autre plat du même jour, toujours végétarien. */
const ALTS = `
Quiche aux poireaux|gluten,œufs,lait|local
Omelette aux herbes|œufs,lait|local
Chili végétarien||bio
Falafels sauce yaourt|gluten,lait|
Dahl de lentilles corail||bio
Lasagnes aux légumes|gluten,lait,œufs|
Pizza aux légumes grillés|gluten,lait|
Falafels sauce yaourt|gluten,lait|
Dahl de lentilles corail||bio
Omelette aux herbes|œufs,lait|local
Chili végétarien||bio
Pizza aux légumes grillés|gluten,lait|
Couscous aux légumes et pois chiches|gluten,céleri|
Falafels sauce yaourt|gluten,lait|
Lasagnes aux légumes|gluten,lait,œufs|
Quiche aux poireaux|gluten,œufs,lait|local
`

const COURSES: Dish['course'][] = ['Entrée', 'Plat', 'Accompagnement', 'Laitage', 'Dessert']
function parse(raw: string, course: Dish['course']): Dish {
  const [name, allergens, tags] = raw.trim().split('|')
  return { course, name: name.trim(), allergens: (allergens ? allergens.split(',') : []) as Allergen[], tags: (tags ? tags.trim().split(',') : []) as Dish['tags'] }
}
const days = CYCLE.trim().split('\n').map((line) => line.split(' ; ').map((raw, i) => parse(raw, COURSES[i])))
const alts = ALTS.trim().split('\n').map((raw) => {
  const dish = parse(raw, 'Plat')
  return { ...dish, tags: ['végé', ...dish.tags] as Dish['tags'] }
})

export const sampleMenus = (): Menu[] =>
  servedBetween(YEAR.from, YEAR.to).map((date, i) => ({ date, dishes: days[i % days.length], alt: alts[i % alts.length], closed: null, note: null }))
