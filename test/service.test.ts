import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PRICE } from '../shared/config.ts'
import type { FamilyState, KitchenState } from '../shared/types.ts'
import { openDb } from '../server/db.ts'
import { seed } from '../server/seed.ts'
import { applyChoices, closePoll, getState, openPoll, pay, rate, saveMenu, toCsv, toIcs, updateChild, vote } from '../server/service.ts'

const now = { date: '2026-12-22', hour: 12 }
const NOE = 1, LEA = 2
function setup() {
  const db = openDb(':memory:')
  seed(db, now)
  const family = (at = now) => getState(db, 1, at) as FamilyState
  const kitchen = (at = now) => getState(db, 2, at) as KitchenState
  const plan = (child: number, date: string, at = now) => family(at).plan.find((p) => p.childId === child && p.date === date)!
  return { db, family, kitchen, plan }
}

test('un enfant mange selon ses habitudes, sans rien réserver', () => {
  const { plan } = setup()
  assert.equal(plan(NOE, '2027-01-04').eats, true)
  assert.equal(plan(LEA, '2027-01-04').eats, true)
  assert.equal(plan(LEA, '2027-01-05').eats, false)
})
test('le régime choisit le bon plat, la famille peut changer', () => {
  const { db, plan } = setup()
  assert.equal(plan(NOE, '2027-01-04').dish, 'plat')
  assert.equal(plan(LEA, '2027-01-04').dish, 'vege') // saucisse, et Léa ne mange pas de porc
  applyChoices(db, 1, [{ childId: NOE, date: '2027-01-04', dish: 'vege', hunger: 1 }], now)
  assert.deepEqual([plan(NOE, '2027-01-04').dish, plan(NOE, '2027-01-04').hunger], ['vege', 1])
})
test("changer les habitudes suit partout, sauf sur les exceptions et le passé", () => {
  const { db, family, plan } = setup()
  const bills = family().bills
  applyChoices(db, 1, [{ childId: LEA, date: '2027-01-05', eats: true }], now)
  updateChild(db, 1, LEA, { days: [] }, now)
  assert.equal(plan(LEA, '2027-01-05').eats, true)
  assert.equal(plan(LEA, '2027-01-07').eats, false)
  assert.deepEqual(family().bills, bills)
})
test("revenir à l'habitude efface l'exception", () => {
  const { db } = setup()
  applyChoices(db, 1, [{ childId: LEA, date: '2027-01-04', eats: false }], now)
  applyChoices(db, 1, [{ childId: LEA, date: '2027-01-04', eats: true }], now)
  assert.equal(db.prepare('SELECT 1 FROM choices WHERE child_id = 2').get(), undefined)
})
test('un lot contenant un jour fermé est refusé en entier', () => {
  const { db, plan } = setup()
  assert.throws(() => applyChoices(db, 1, [{ childId: NOE, date: '2027-01-04', eats: false }, { childId: NOE, date: '2027-01-06', eats: true }], now), /pas ouverte/)
  assert.equal(plan(NOE, '2027-01-04').eats, true)
})
test("malade : annulable jusqu'à 9 h, sans changer de plat", () => {
  const { db, plan, family } = setup()
  const eve = { date: '2027-01-03', hour: 19 }, morning = { date: '2027-01-04', hour: 8 }, late = { date: '2027-01-04', hour: 9 }
  assert.throws(() => applyChoices(db, 1, [{ childId: NOE, date: '2027-01-04', dish: 'vege' }], eve), /plus modifiable/)
  applyChoices(db, 1, [{ childId: NOE, date: '2027-01-04', eats: false }], morning)
  assert.equal(plan(NOE, '2027-01-04', morning).eats, false)
  assert.throws(() => applyChoices(db, 1, [{ childId: NOE, date: '2027-01-04', eats: true }], late), /plus modifiable/)
  const january = family({ date: '2027-01-04', hour: 15 }).bills.find((b) => b.month === '2027-01')!
  assert.deepEqual(january.lines, [{ childId: LEA, meals: 1, total: PRICE }])
})
test('facture : une seule fois, pas pendant le mois en cours', () => {
  const { db, family } = setup()
  assert.throws(() => pay(db, 1, '2026-12', now), /arrêtée/)
  pay(db, 1, '2026-11', now)
  assert.throws(() => pay(db, 1, '2026-11', now), /déjà réglée/)
  assert.ok(family().bills.every((b) => b.paid || b.current))
  assert.ok(family().bills.every((b) => b.total === b.lines.reduce((s, l) => s + l.meals * PRICE, 0)))
})
test("impossible de toucher à l'enfant d'une autre famille", () => {
  const { db } = setup()
  assert.throws(() => applyChoices(db, 3, [{ childId: NOE, date: '2027-01-04', eats: false }], now), /introuvable/)
  assert.throws(() => updateChild(db, 3, NOE, { days: [] }, now), /introuvable/)
  assert.throws(() => rate(db, 3, NOE, '2026-12-18', 3, now), /introuvable/)
  assert.throws(() => vote(db, 3, 1, NOE, 0, now), /introuvable/)
})
test('on ne note que ce qui a été mangé', () => {
  const { db, family } = setup()
  rate(db, 1, NOE, '2026-12-18', 3, now)
  assert.equal(family().ratings.find((r) => r.childId === NOE && r.date === '2026-12-18')!.score, 3)
  assert.throws(() => rate(db, 1, LEA, '2026-12-18', 3, now), /déjà mangé/)
  assert.throws(() => rate(db, 1, NOE, '2027-01-04', 3, now), /déjà mangé/)
})
test('le plat gagnant arrive au menu, tout seul à la date de clôture', () => {
  const { db, family } = setup()
  const poll = family().polls[0]
  vote(db, 1, poll.id, NOE, 1, now)
  vote(db, 1, poll.id, NOE, 2, now)
  assert.equal(family().polls[0].mine[NOE], 2)
  const after = family({ date: poll.closes, hour: 12 })
  assert.equal(after.polls[0].winner, null)
  const closed = getState(db, 1, { date: '2027-01-15', hour: 12 }) as FamilyState
  const winner = closed.polls[0].winner!
  assert.equal(closed.menus.find((m) => m.date === poll.date)!.dishes[1].name, poll.options[winner].name)
  assert.throws(() => vote(db, 1, poll.id, NOE, 0, { date: '2027-01-15', hour: 12 }), /terminé/)
  assert.throws(() => closePoll(db, poll.id), /terminé/)
  assert.throws(() => openPoll(db, '2026-12-23', ['a', 'b'], now), /jour de service/)
})
test('la cuisine compte les mêmes repas que les familles', () => {
  const { db, kitchen } = setup()
  const count = () => kitchen().plan.filter((p) => p.date === '2027-01-04').length
  const before = count()
  applyChoices(db, 1, [{ childId: NOE, date: '2027-01-04', eats: false }], now)
  assert.equal(count(), before - 1)
})
test('fermer un jour : personne ne mange, personne ne paie', () => {
  const { db, kitchen, family } = setup()
  const menu = kitchen().menus.find((m) => m.date === '2027-01-04')!
  const morning = { date: '2027-01-04', hour: 7 }
  family(morning)
  saveMenu(db, menu.date, { ...menu, closed: 'Grève' }, morning)
  assert.equal(kitchen(morning).plan.filter((p) => p.date === menu.date).length, 0)
  assert.equal(family({ date: '2027-01-05', hour: 12 }).bills.find((b) => b.month === '2027-01')?.lines.find((l) => l.childId === LEA), undefined)
  assert.throws(() => applyChoices(db, 1, [{ childId: NOE, date: menu.date, eats: true }], morning), /fermée/)
  saveMenu(db, menu.date, { ...menu, closed: null }, morning)
  assert.ok(kitchen(morning).plan.filter((p) => p.date === menu.date).length > 30)
})
test('menu : le second plat reste végétarien, les saisies sont contrôlées', () => {
  const { db, kitchen } = setup()
  const menu = kitchen().menus.find((m) => m.date === '2027-01-04')!
  assert.throws(() => saveMenu(db, menu.date, { ...menu, alt: { ...menu.alt, tags: ['porc'] } }, now), /végétarien/)
  assert.throws(() => saveMenu(db, menu.date, { ...menu, alt: { ...menu.alt, name: ' ' } }, now), /nom/)
  assert.throws(() => saveMenu(db, '2026-12-18', menu, now), /passé/)
})
test('exports', () => {
  const { db, family } = setup()
  const s = family()
  const ics = toIcs(s)
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, s.plan.filter((p) => p.eats && p.date >= now.date).length)
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  assert.equal(toCsv(db, 1, now).trim().split('\r\n').length - 1, s.bills.flatMap((b) => b.lines).reduce((n, l) => n + l.meals, 0))
})
