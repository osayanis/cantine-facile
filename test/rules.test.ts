import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMonths, isDate, isEditable, isServed, mondayOf, monthDays, nextServed, parisNow } from '../shared/rules.ts'

test('jours servis : ni mercredi, ni week-end, ni vacances, ni férié', () => {
  assert.ok(isServed('2026-12-18'))
  assert.ok(!isServed('2026-12-16'))
  assert.ok(!isServed('2026-12-19'))
  assert.ok(!isServed('2026-12-21'))
  assert.ok(!isServed('2027-03-29'))
  assert.ok(isServed('2027-01-04'))
  assert.equal(nextServed('2026-12-19'), '2027-01-04')
})
test('limite : la veille à 18 h', () => {
  assert.ok(isEditable('2027-01-04', { date: '2027-01-03', hour: 17 }))
  assert.ok(!isEditable('2027-01-04', { date: '2027-01-03', hour: 18 }))
  assert.ok(!isEditable('2027-01-04', { date: '2027-01-04', hour: 7 }))
})
test("l'heure de Paris suit l'été et l'hiver", () => {
  assert.deepEqual(parisNow(new Date('2027-01-03T23:30:00Z')), { date: '2027-01-04', hour: 0 })
  assert.deepEqual(parisNow(new Date('2027-06-03T16:00:00Z')), { date: '2027-06-03', hour: 18 })
})
test('calendrier', () => {
  assert.equal(monthDays('2027-02').length, 28)
  assert.equal(addMonths('2026-12', 1), '2027-01')
  assert.equal(mondayOf('2027-01-03'), '2026-12-28')
  assert.ok(!isDate('2027-02-30'))
})
