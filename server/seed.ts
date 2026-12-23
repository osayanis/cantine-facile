import type { DB } from './db.ts'
import { transaction } from './db.ts'
import { hashPassword } from './auth.ts'
import { GRADES, SERVED_WEEKDAYS, YEAR, type Allergen, type Diet, type DishId, type Hunger } from '../shared/config.ts'
import { addDays, addMonths, mainOf, parisNow, servedBetween } from '../shared/rules.ts'
import { sampleMenus } from './menus.ts'
import { openPoll, settle } from './service.ts'

/** Les élèves, les menus et les avis sont fictifs. L'historique est calculé par rapport à la date du jour. */
const NAMES = `Adam Alice Ambre Anna Arthur Axel Basile Camille Chloé Clara Côme Diego Elena Eliott Élise Emma Enzo Eva Gabin Gabriel Hugo Inaya Inès Iris Ismaël Jade Jeanne Jules Kenza Léon Lina Lou Louis Louise Lucas Maël Malo Manon Marius Mila Milo Mina Naël Nina Nino Noor Olivia Oscar Paul Rose Sacha Salomé Samuel Sofia Théo Tom Valentin Victor Yasmine Zoé`.split(' ')
/** Ce que les enfants pensent des plats, pour que le classement ait du sens. */
const LIKED: [RegExp, number][] = [[/pizza/i, 0.93], [/lasagne/i, 0.86], [/poulet/i, 0.84], [/couscous/i, 0.74], [/saucisse/i, 0.72], [/parmentier/i, 0.7], [/quiche/i, 0.6], [/omelette/i, 0.55], [/falafel/i, 0.5], [/chili/i, 0.48], [/rôti/i, 0.46], [/colin|saumon/i, 0.36], [/brandade/i, 0.26], [/blanquette/i, 0.3], [/dahl/i, 0.34]]

export function seed(db: DB, now = parisNow()) {
  if (db.prepare('SELECT 1 FROM users LIMIT 1').get()) return
  // Hasard reproductible : la démonstration est la même à chaque remise à zéro.
  let s = 20261
  const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647
  const menus = sampleMenus()
  const upcoming = menus.filter((m) => m.date > addDays(now.date, 1))

  transaction(db, () => {
    const addUser = db.prepare('INSERT INTO users (login, password, name, role) VALUES (?, ?, ?, ?)')
    const addChild = db.prepare('INSERT INTO children (parent_id, name, grade, allergens, diet, days, hunger) VALUES (?, ?, ?, ?, ?, ?, ?)')
    const child = (parent: number, name: string, grade: string, allergens: Allergen[], diet: Diet, days: number[], hunger: Hunger) =>
      Number(addChild.run(parent, name, grade, JSON.stringify(allergens), diet, JSON.stringify(days), hunger).lastInsertRowid)

    const claire = Number(addUser.run('demo', hashPassword('cantine'), 'Claire', 'famille').lastInsertRowid)
    addUser.run('cuisine', hashPassword('cantine'), 'La cuisine', 'cuisine')
    child(claire, 'Noé', '4e', [], 'tout', [1, 2, 4, 5], 3)
    child(claire, 'Léa', 'CM1', ['fruits à coque'], 'sans-porc', [1, 4], 1)

    // Les autres familles n'ont pas de mot de passe utilisable.
    const locked = hashPassword(crypto.randomUUID())
    NAMES.forEach((name, i) => {
      const parent = Number(addUser.run(`famille-${i + 1}`, locked, `Famille ${i + 1}`, 'famille').lastInsertRowid)
      const r = rnd()
      const allergens: Allergen[] = r < 0.04 ? ['gluten'] : r < 0.09 ? ['lait'] : r < 0.13 ? ['œufs'] : r < 0.16 ? ['arachides', 'fruits à coque'] : r < 0.18 ? ['poisson'] : []
      const d = rnd(), h = rnd()
      const days = SERVED_WEEKDAYS.filter(() => rnd() < 0.86)
      child(parent, name, GRADES[i % GRADES.length], allergens, d < 0.08 ? 'vege' : d < 0.24 ? 'sans-porc' : 'tout', days, h < 0.26 ? 1 : h < 0.8 ? 2 : 3)
    })

    const addMenu = db.prepare('INSERT INTO menus VALUES (?, ?, ?, ?, ?)')
    for (const m of menus) addMenu.run(m.date, JSON.stringify(m.dishes), JSON.stringify(m.alt), null, m === upcoming[2] ? 'Les 6e cuisinent avec nous ce jour-là.' : null)

    // Quelques exceptions, passées et à venir.
    const except = db.prepare('INSERT OR IGNORE INTO choices VALUES (?, ?, ?, ?, ?)')
    const allergic = new Set(db.prepare("SELECT id FROM children WHERE allergens <> '[]'").all().map((c) => Number(c.id)))
    for (const m of menus) for (let id = 3; id < NAMES.length + 3; id++) {
      const r = rnd()
      if (r < 0.05) except.run(id, m.date, 0, null, null)
      else if (r < 0.15 && !allergic.has(id)) except.run(id, m.date, null, 'vege', null)
    }
    if (upcoming[1]) except.run(1, upcoming[1].date, 0, null, null)
  })

  settle(db, now)
  transaction(db, () => {
    const byDate = new Map(menus.map((m) => [m.date, m]))
    const rate = db.prepare('INSERT INTO ratings VALUES (?, ?, ?, ?)')
    const lastDay = servedBetween(YEAR.from, addDays(now.date, -1)).at(-1)
    for (const m of db.prepare('SELECT child_id, date, dish FROM meals WHERE date < ? ORDER BY date, child_id').all(now.date)) {
      if (Number(m.child_id) < 3 ? m.date === lastDay : rnd() > 0.45) continue
      const { name } = mainOf(byDate.get(String(m.date))!, m.dish as DishId)
      const liked = LIKED.find(([re]) => re.test(name))?.[1] ?? 0.45, r = rnd()
      rate.run(m.child_id, m.date, name, r < liked ? 3 : r < liked + (1 - liked) * 0.6 ? 2 : 1)
    }
    // Tout est réglé sauf le mois dernier.
    const month = now.date.slice(0, 7)
    for (const b of db.prepare('SELECT substr(date, 1, 7) AS month, SUM(price) AS total FROM meals WHERE child_id < 3 AND absent = 0 GROUP BY 1').all()) {
      if (String(b.month) < addMonths(month, -1)) db.prepare('INSERT INTO payments VALUES (1, ?, ?, ?)').run(b.month, b.total, addMonths(String(b.month), 1) + '-04')
    }
  })
  const day = upcoming.find((m) => m.date >= addDays(now.date, 10) && m !== upcoming[0] && m.date > (upcoming[4]?.date ?? ''))
  if (day) {
    openPoll(db, day.date, ['Pizza aux légumes grillés', 'Poulet rôti', 'Couscous aux légumes et pois chiches'], now)
    const add = db.prepare('INSERT INTO votes VALUES (1, ?, ?)')
    for (let id = 3; id < 45; id++) { const r = rnd(); add.run(id, r < 0.44 ? 0 : r < 0.79 ? 1 : 2) }
  }
}
