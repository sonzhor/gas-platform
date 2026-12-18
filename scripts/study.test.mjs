import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bearingName, gridPoint, groundKm, localClock } from '../src/lib/study.js'
import { qKey, dueKeys, record } from '../src/lib/srs.js'
import { checkTyped } from '../src/lib/typed.js'
import { varyQuestion } from '../src/lib/vary.js'

test('UTC offsets move across midnight in either direction', () => {
  assert.deepEqual(localClock(19, 5), { time: '00:00', day: 1 })
  assert.deepEqual(localClock(2, -5), { time: '21:00', day: -1 })
  assert.deepEqual(localClock(0, 0), { time: '00:00', day: 0 })
})

test('map scale in centimetres converts to kilometres', () => {
  assert.equal(groundKm(1, 50000), 0.5)
  assert.equal(groundKm(4, 200000), 8)
})

test('north at 360°, bearings clockwise, grid A at 30°N 30°E', () => {
  assert.equal(bearingName(360), bearingName(0))
  assert.equal(bearingName(90), 'Восток')
  assert.equal(bearingName(225), 'Юго-запад')
  assert.deepEqual(gridPoint(30, 30), { x: 214, y: 50 })
  assert.deepEqual(gridPoint(-30, -30), { x: 106, y: 110 })
})

test('typed answers accept translated names and a typo, preserve signs and numbers', () => {
  const accept = (a, t) => checkTyped({ answers: [a] }, t)
  assert.ok(accept('Қазақстан', ' қазақстан '))
  assert.ok(!accept('Теңіз', 'Теіз'))
  assert.ok(accept('Волгоград', 'Волгград'))
  assert.ok(checkTyped({ answers: ['Москва'] }, 'Moscow', () => 'Moscow'))
  assert.ok(accept('−5 °C', '-5 °C'))
  assert.ok(!accept('5', '−5'))
  assert.ok(!accept('100000', '100001'))
})

test('a flag has its own review date even with the same question text', () => {
  const key = img => qKey({ q: 'Чей это флаг?', img })
  const a = key('flag:fr'), b = key('flag:it')
  assert.notEqual(a, b)
  const s = record({}, [{ key: a, ok: false }, { key: b, ok: true }], '2026-12-31')
  assert.deepEqual(dueKeys(s, '2027-01-01'), [a])
  assert.deepEqual(dueKeys(s, '2027-01-02'), [a, b])
  assert.equal(record(s, [{ key: b, ok: true }], '2027-01-01')[b].b, 1)
})

test('option order preserves the right answer and does not mutate course data', () => {
  const q = { q: 'А?', options: ['А', 'Б', 'В'], answer: 0 }
  const shuffled = varyQuestion(q)
  assert.equal(shuffled.options[shuffled.answer], 'А')
  assert.deepEqual(q.options, ['А', 'Б', 'В'])
  assert.equal(qKey(q), qKey(shuffled))
})
