// Дуэли друзей: одинаковый блиц (60 с, общий seed), результаты сравниваются. Первым играет тот, кто вызвал.
import crypto from 'node:crypto'
import { scorePicks, TIME_MS } from '../src/data/blitzDeck.js'

const DAY = 864e5
const TTL = 7 * DAY          // дуэль без ответа сгорает через неделю
const FORFEIT = 5 * 60_000   // начал, но не закончил за 5 минут — засчитываем 0
const MAX_SCORE = 120

const side = (d, uid) => (d.a === uid ? 'a' : d.b === uid ? 'b' : null)
const other = (s) => (s === 'a' ? 'b' : 'a')
const turnOf = (d) => (d.aScore == null ? 'a' : d.bScore == null ? 'b' : null)

/** Победитель: больше очков, при равенстве — меньше ошибок, иначе ничья. */
export function outcome(d) {
  if (d.aScore !== d.bScore) return d.aScore > d.bScore ? 'a' : 'b'
  if ((d.aMiss ?? 0) !== (d.bMiss ?? 0)) return d.aMiss < d.bMiss ? 'a' : 'b'
  return 'draw'
}

/** Ленивое обновление статуса: штраф за брошенную попытку, окончание срока, завершение. */
export function settle(store, d, now = Date.now()) {
  if (d.status !== 'active') return d
  const f = {}
  for (const s of ['a', 'b']) if (d[`${s}Start`] && d[`${s}Score`] == null && now - d[`${s}Start`] > FORFEIT) Object.assign(f, { [`${s}Score`]: 0, [`${s}Miss`]: 0, [`${s}At`]: now })
  const x = { ...d, ...f }
  if (x.aScore != null && x.bScore != null) f.status = 'done'
  else if (now - x.createdAt > TTL) f.status = 'expired'
  if (!Object.keys(f).length) return d
  store.duel.patch(d.id, f)
  return { ...d, ...f }
}

export const myTurnCount = (store, uid) =>
  store.duel.forUser(uid).map((d) => settle(store, d)).filter((d) => d.status === 'active' && side(d, uid) === 'b' && d.aScore != null && d.bScore == null).length
  + store.duel.forUser(uid).filter((d) => d.status === 'active' && d.a === uid && d.aScore == null).length

export function mountDuels({ on, fail, store, limiter, relMap, pub, byId }) {
  const view = (d, me, rels) => {
    const s = side(d, me), o = other(s), u = byId(d[o])
    const done = d.status === 'done'
    const res = done ? outcome(d) : null
    return {
      id: d.id, status: d.status, createdAt: d.createdAt,
      turn: d.status === 'active' ? (turnOf(d) === s ? 'me' : 'them') : null,
      other: u ? pub(u, me, rels) : null,
      mine: { score: d[`${s}Score`], miss: d[`${s}Miss`] },
      // счёт соперника виден, когда я отвечаю на уже сыгранный вызов или дуэль закончена
      theirs: done || (s === 'b' && d.aScore != null) ? { score: d[`${o}Score`], miss: d[`${o}Miss`] } : null,
      result: done ? (res === 'draw' ? 'draw' : res === s ? 'win' : 'loss') : null,
      doneAt: done ? Math.max(d.aAt ?? 0, d.bAt ?? 0) : null,
      // моя попытка начата, но не закончена / соперник уже играет — интерфейс по ним решает, что можно предложить
      started: d.status === 'active' && d[`${s}Start`] != null && d[`${s}Score`] == null,
      leftMs: d.status === 'active' && d[`${s}Start`] != null && d[`${s}Score`] == null ? Math.max(0, TIME_MS - (Date.now() - d[`${s}Start`])) : 0,
      rivalStarted: d.status === 'active' && d[`${o}Start`] != null && d[`${o}Score`] == null,
    }
  }
  const mine = (id, me) => {
    const d = store.duel.get(String(id))
    if (!d || !side(d, me)) fail(404, 'Дуэль не найдена.')
    return settle(store, d)
  }

  on('GET', '/api/duels', ({ auth: { user } }) => {
    const me = user.id, rels = relMap(me), blocked = store.block.of(me)
    const all = store.duel.forUser(me).map((d) => settle(store, d)).filter((d) => !blocked.has(d[other(side(d, me))]))
    const visible = all.filter((d) => !(d.b === me && d.aScore == null)) // соперник ещё не сыграл — скрыто
    const h2h = {}, record = { w: 0, l: 0, d: 0 }
    for (const d of all) {
      if (d.status !== 'done') continue
      const v = outcome(d), s = side(d, me), oid = d[other(s)]
      const k = v === 'draw' ? 'd' : v === s ? 'w' : 'l'
      record[k]++; (h2h[oid] ??= { w: 0, l: 0, d: 0 })[k]++
    }
    const views = visible.map((d) => view(d, me, rels)).filter((v) => v.other)
    return [200, {
      active: views.filter((v) => v.status === 'active'),
      recent: views.filter((v) => v.status !== 'active' && !(v.status === 'declined' && v.mine.score == null)).slice(0, 12),
      record, h2h, mine: views.filter((v) => v.turn === 'me').length,
    }]
  })

  on('POST', '/api/duels', ({ auth: { user }, body }) => {
    const to = byId(String(body.to ?? ''))
    if (!to || to.id === user.id || store.block.has(user.id, to.id)) fail(404, 'Пользователь не найден.')
    const rels = relMap(user.id)
    if (rels.get(to.id) !== 'friend') fail(403, 'Дуэли доступны только между друзьями.')
    if (limiter.hit(`duel:${user.id}`, 20, 3_600_000)) fail(429, 'Слишком много вызовов. Попробуйте позже.')
    const live = store.duel.forUser(user.id).map((d) => settle(store, d)).filter((d) => d.status === 'active')
    if (live.some((d) => d.a === to.id || d.b === to.id)) fail(409, 'Дуэль с этим другом уже идёт.')
    if (live.filter((d) => d.a === user.id).length >= 10) fail(429, 'Слишком много незавершённых дуэлей.')
    const d = { id: `dl${crypto.randomBytes(8).toString('hex')}`, a: user.id, b: to.id, seed: crypto.randomInt(1, 2 ** 31 - 1), status: 'active', createdAt: Date.now() }
    store.duel.create(d)
    return [200, { duel: view(store.duel.get(d.id), user.id, rels) }]
  })

  on('POST', '/api/duels/([\\w-]+)/start', ({ auth: { user }, params }) => {
    const d = mine(params[0], user.id), s = side(d, user.id)
    if (d.status !== 'active') fail(409, 'Дуэль уже закончена.')
    if (turnOf(d) !== s) fail(409, 'Сейчас ход соперника.')
    const now = Date.now()
    if (d[`${s}Start`]) {
      // Попытка одна. Но если страницу обновили или пропала сеть, её можно продолжить, пока не вышли 60 секунд:
      // время идёт по серверу, поэтому «перезапустить заново» нельзя.
      const elapsed = now - d[`${s}Start`]
      if (d[`${s}Score`] == null && elapsed < TIME_MS - 1000) return [200, { seed: d.seed, startedAt: d[`${s}Start`], elapsed, resume: true }]
      fail(409, 'Время попытки вышло. Результат засчитается как 0.')
    }
    store.duel.patch(d.id, { [`${s}Start`]: now })
    return [200, { seed: d.seed, startedAt: now, elapsed: 0 }]
  })

  on('POST', '/api/duels/([\\w-]+)/result', ({ auth: { user }, params, body }) => {
    const d = mine(params[0], user.id), s = side(d, user.id), now = Date.now()
    if (d.status !== 'active' || turnOf(d) !== s) fail(409, 'Результат уже записан.')
    // Сервер — источник истины: очки не принимаются от клиента, а пересчитываются по нажатиям и общему seed
    if (!Array.isArray(body.picks)) fail(400, 'Обновите страницу: приложение устарело.')
    const r = scorePicks(d.seed, body.picks)
    if (r.error) fail(400, r.error)
    const { score, miss } = r
    if (!(score <= MAX_SCORE && miss <= 60)) fail(400, 'Некорректный результат.')
    if (!d[`${s}Start`]) fail(409, 'Сначала начните игру.')
    // блиц идёт 60 с минус 3 с за ошибку; быстрее этого результат прийти не может, а последнее нажатие не может быть «из будущего»
    const minMs = process.env.DUEL_MIN_MS != null ? Number(process.env.DUEL_MIN_MS) : Math.max(8_000, (60 - 3 * miss - 8) * 1000)
    if (now - d[`${s}Start`] < minMs) fail(400, 'Результат пришёл слишком быстро.')
    const lastT = body.picks.length ? Number(body.picks[body.picks.length - 1].t) : 0
    if (process.env.DUEL_MIN_MS == null && lastT > now - d[`${s}Start`] + 2000) fail(400, 'Время нажатий не совпадает с временем попытки.')
    store.duel.patch(d.id, { [`${s}Score`]: score, [`${s}Miss`]: miss, [`${s}At`]: now })
    return [200, { duel: view(settle(store, store.duel.get(d.id)), user.id, relMap(user.id)) }]
  })

  on('POST', '/api/duels/([\\w-]+)/decline', ({ auth: { user }, params }) => {
    const d = mine(params[0], user.id), s = side(d, user.id), now = Date.now()
    if (d.status !== 'active') return [200, { ok: true }]
    const canB = s === 'b' && d.aScore != null && d.bStart == null // отказаться можно до начала своей попытки
    const canA = s === 'a' && d.bStart == null // отозвать свой вызов, пока соперник не начал
    if (canB || canA) { store.duel.patch(d.id, { status: 'declined' }); return [200, { ok: true }] }
    // Попытка уже начата и брошена: раньше отказ был невозможен — приглашение висело, пока не сгорит таймер (5 минут),
    // и ни принять, ни отклонить его было нельзя. Теперь отказ засчитывается как сдача: 0 очков, дуэль закрывается сразу.
    // «Отменить без последствий» нельзя — иначе можно было бы подсмотреть страны и отказаться.
    if (s === 'b' && d.aScore != null && d.bStart != null && d.bScore == null) {
      store.duel.patch(d.id, { bScore: 0, bMiss: 0, bAt: now, status: 'done' })
      return [200, { ok: true, forfeit: true }]
    }
    fail(409, 'Отказаться уже нельзя.')
  })
}
