import { test } from 'node:test'
import assert from 'node:assert/strict'
import { openDb } from '../server/db.ts'
import { seed } from '../server/seed.ts'
import { applyChanges, getState, toCsv, toIcs, topUp, transfer, updateChild } from '../server/service.ts'

const now = { date: '2026-12-22', hour: 12 }
function setup() {
  const db = openDb(':memory:')
  seed(db, now)
  const [noe, lea] = getState(db, 1, now).children
  return { db, noe: noe.id, lea: lea.id, child: (id: number) => getState(db, 1, now).children.find((c) => c.id === id)! }
}

test('réserver bloque le montant sans débiter le porte-monnaie', () => {
  const { db, lea, child } = setup()
  const before = child(lea)
  applyChanges(db, 1, [{ childId: lea, date: '2027-01-04', meal: 'self' }], now)
  assert.equal(child(lea).wallet, before.wallet)
  assert.equal(child(lea).reserved, before.reserved + 710)
})
test('le repas est débité une seule fois après la date', () => {
  const { db, lea, child } = setup()
  const { wallet } = child(lea)
  applyChanges(db, 1, [{ childId: lea, date: '2027-01-04', meal: 'panier' }], now)
  const later = { date: '2027-01-05', hour: 9 }
  getState(db, 1, later)
  const after = getState(db, 1, later).children.find((c) => c.id === lea)!
  assert.equal(after.wallet, wallet - 590)
  assert.equal(after.reserved, 0)
})
test('solde insuffisant : rien n\'est enregistré', () => {
  const { db, lea, child } = setup()
  const dates = ['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08']
  assert.throws(() => applyChanges(db, 1, dates.map((date) => ({ childId: lea, date, meal: 'self' })), now), /Il manque/)
  assert.equal(child(lea).reserved, 0)
})
test('un lot contenant un jour fermé est refusé en entier', () => {
  const { db, lea, child } = setup()
  assert.throws(() => applyChanges(db, 1, [{ childId: lea, date: '2027-01-04', meal: 'self' }, { childId: lea, date: '2027-01-06', meal: 'self' }], now), /plus modifiable/)
  assert.equal(child(lea).reserved, 0)
})
test('annuler libère le montant, changer de type corrige le prix', () => {
  const { db, noe, child } = setup()
  const r = child(noe).reserved
  applyChanges(db, 1, [{ childId: noe, date: '2027-01-04', meal: 'panier' }], now)
  assert.equal(child(noe).reserved, r - 120)
  applyChanges(db, 1, [{ childId: noe, date: '2027-01-04', meal: null }], now)
  assert.equal(child(noe).reserved, r - 710)
})
test("impossible de toucher à l'enfant d'un autre parent", () => {
  const { db, noe } = setup()
  assert.throws(() => applyChanges(db, 2, [{ childId: noe, date: '2027-01-04', meal: null }], now), /introuvable/)
  assert.throws(() => topUp(db, 2, noe, 2000, now), /introuvable/)
  assert.throws(() => updateChild(db, 2, noe, { alertAt: 0 }), /introuvable/)
})
test("transfert : total conservé, jamais plus que le disponible", () => {
  const { db, noe, lea, child } = setup()
  const total = child(noe).wallet + child(lea).wallet
  transfer(db, 1, noe, lea, 1000, now)
  assert.equal(child(noe).wallet + child(lea).wallet, total)
  assert.throws(() => transfer(db, 1, noe, lea, 999999, now), /disponibles/)
  assert.throws(() => transfer(db, 1, noe, lea, -500, now), /invalide/)
})
test('rechargement : bornes et entiers', () => {
  const { db, noe } = setup()
  for (const bad of [0, -100, 499, 30001, 12.5, '2000', null]) assert.throws(() => topUp(db, 1, noe, bad, now))
})
test('exports', () => {
  const { db } = setup()
  const s = getState(db, 1, now)
  const ics = toIcs(s)
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 3)
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  assert.equal(toCsv(s).trim().split('\r\n').length, s.transactions.length + 1)
})
