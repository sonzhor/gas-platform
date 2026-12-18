import { useEffect, useRef, useState } from 'react'
import { api, setToken, viaServer } from './api'
import { moduleOfNode, skillOfNode } from '../data/program'
import { qKey, record as srsRecord } from './srs'
import { today } from './dates'

// У пробного режима нет токена, синхронизации и доступа к чужой сессии.
export const GUEST = 'guest'
const SCHEMA_VERSION = 4
const read = (k, d) => {
  try {
    const raw = localStorage.getItem(k)
    if (raw == null) return d
    return JSON.parse(raw) ?? d
  } catch {
    return d
  }
}
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
    return true
  } catch {
    return false
  }
}
const key = (id) => `gas-state-${id}`
const tsKey = (id) => `gas-ts-${id}`

export const initial = {
  _v: SCHEMA_VERSION,
  profile: {
    name: '',
    avatar: 'letter',
    color: null,
    bio: '',
    country: '',
    favorite: '',
    wish: '',
    school: '',
    grade: '',
    goal: 30,
    theme: 'auto',
    sound: true,
    hidden: false,
  },
  joined: null,
  xp: 0,
  streak: 0,
  lastDay: null,
  pro: false,
  unlocked: {},
  completed: {},
  bookmarks: [],
  mistakes: [],
  activity: {},
  seen: [],
  placement: null,
  acc: {},
  srs: {},
  records: { blitz: 0, games: 0 },
  hearts: { n: 10, at: null },
  stats: { answered: 0, correct: 0 },
  bestStreak: 0,
  proPlan: null,
  proUntil: null,
}

/** Migrate any saved blob to current schema. Never throws. */
export const normalize = (raw = {}) => {
  try {
    const s = typeof raw === 'object' && raw ? raw : {}
    // Drop obsolete map-pin mistakes (old format)
    const mistakes = (Array.isArray(s.mistakes) ? s.mistakes : [])
      .filter((m) => m && typeof m === 'object' && (m.type !== 'map' || /^\d{3}$/.test(String(m.answer ?? ''))))
      .slice(0, 40)

    const profile = {
      ...initial.profile,
      ...(s.profile && typeof s.profile === 'object' ? s.profile : {}),
    }
    // Clamp goal
    if (![10, 20, 30, 50].includes(profile.goal)) profile.goal = 30
    if (!['auto', 'light', 'dark'].includes(profile.theme)) profile.theme = 'auto'

    const records = {
      blitz: Math.max(0, Number(s.records?.blitz) || 0),
      games: Math.max(0, Number(s.records?.games) || 0),
    }

    // старый формат {n, day} (5 сердец на день) считаем полным запасом
    const legacy = s.hearts && !('at' in s.hearts)
    const hn = Number(s.hearts?.n)
    const hearts = {
      n: legacy || !Number.isFinite(hn) ? 10 : Math.min(10, Math.max(0, hn)),
      at: !legacy && Number(s.hearts?.at) > 0 ? Number(s.hearts.at) : null,
    }

    // Placement must be object or null
    let placement = s.placement
    if (placement != null && typeof placement !== 'object') placement = null

    return {
      ...initial,
      ...s,
      _v: SCHEMA_VERSION,
      mistakes,
      bookmarks: Array.isArray(s.bookmarks) ? [...new Set(s.bookmarks.filter(id => typeof id === 'string'))] : [],
      profile,
      records,
      hearts,
      placement,
      completed: s.completed && typeof s.completed === 'object' ? s.completed : {},
      activity: s.activity && typeof s.activity === 'object' ? s.activity : {},
      seen: Array.isArray(s.seen) ? s.seen : [],
      acc: s.acc && typeof s.acc === 'object' ? s.acc : {},
      srs: s.srs && typeof s.srs === 'object' && !Array.isArray(s.srs) ? s.srs : {},
      stats: {
        answered: Math.max(0, Number(s.stats?.answered) || 0),
        correct: Math.max(0, Number(s.stats?.correct) || 0),
      },
      xp: Math.max(0, Number(s.xp) || 0),
      streak: Math.max(0, Number(s.streak) || 0),
      bestStreak: Math.max(0, Number(s.bestStreak) || 0),
      pro: !!s.pro,
      proPlan: s.pro ? (s.proPlan ?? null) : null,
      proUntil: s.pro && Number(s.proUntil) > 0 ? Number(s.proUntil) : null,
      unlocked: s.unlocked && typeof s.unlocked === 'object' ? s.unlocked : {},
    }
  } catch {
    return { ...initial }
  }
}

export const loadState = (id) => normalize(read(key(id), {}))
export const saveState = (id, s) => write(key(id), s)
export const dropState = (id) => {
  try {
    localStorage.removeItem(key(id))
    localStorage.removeItem(tsKey(id))
  } catch {}
}

export const newState = (profile) => ({
  ...initial,
  joined: today(),
  profile: { ...initial.profile, ...profile },
})

export { today }

const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
export const lastDays = (n) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (n - 1 - i))
    return { date: today(d), label: WD[d.getDay()] }
  })

export const level = (xp) => Math.floor(Math.max(0, xp) / 100) + 1
export const levelProgress = (xp) => Math.max(0, xp) % 100
export const levelTitle = (xp) =>
  ['Новичок', 'Путешественник', 'Навигатор', 'Картограф', 'Географ'][Math.min(4, level(xp) - 1)]

export const MAX_HEARTS = 10
export const HEART_COST = 0.5
export const HEART_FULL_MS = 2 * 60 * 60 * 1000 // все 10 сердец восстанавливаются за 2 часа
const HEART_MS = HEART_FULL_MS / MAX_HEARTS // одно сердце — 12 минут
const rawHearts = (s, now = Date.now()) => {
  const h = s.hearts
  if (!h || !h.at) return MAX_HEARTS
  return Math.min(MAX_HEARTS, h.n + Math.max(0, now - h.at) / HEART_MS)
}
// для показа округляем вниз до половинки
export const heartsOf = (s, now = Date.now()) =>
  s.pro ? Infinity : Math.floor(rawHearts(s, now) * 2 + 1e-9) / 2
/** Миллисекунды до полного запаса (0 — уже полный или Pro) */
export const heartsFullIn = (s, now = Date.now()) =>
  s.pro ? 0 : Math.max(0, Math.ceil((MAX_HEARTS - rawHearts(s, now)) * HEART_MS))
export const formatWait = (ms) => {
  const m = Math.ceil(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m} мин`
}
export const formatHearts = (n) =>
  n === Infinity ? '∞' : Number.isInteger(n) ? String(n) : n.toFixed(1)

export const XP_PER_ANSWER = 10
export const xpFor = (score, total) => score * XP_PER_ANSWER + (score === total ? 20 : 0)
export const isRepeat = (s, lesson) =>
  !!s.completed?.[lesson.id] && !lesson.review && !lesson.practice
export const gainXp = (s, lesson, score) => {
  const base = xpFor(score, lesson.questions?.length ?? 0)
  return isRepeat(s, lesson) ? Math.floor(base / 2) : base
}

export function useStore(id) {
  const [state, setState] = useState(() => loadState(id))
  const online = () => id !== GUEST && viaServer() && read('gas-session', null) === id
  const [ready, setReady] = useState(!online())
  const stamp = useRef(Number(localStorage.getItem(tsKey(id))) || 0)
  const skip = useRef(true)
  const timer = useRef(0)
  const pending = useRef(false)
  const latest = useRef(state)
  latest.current = state
  const [sync, setSync] = useState({ at: null, error: false })

  const adopt = (server, at) => {
    skip.current = true
    stamp.current = at
    try { localStorage.setItem(tsKey(id), String(at)) } catch {}
    setState(
      normalize({
        ...server,
        joined: server.joined ?? latest.current.joined,
      })
    )
  }

  const push = (keepalive) => {
    clearTimeout(timer.current)
    pending.current = false
    if (!online()) return
    return api('/state', {
      method: 'PUT',
      body: { state: latest.current, updatedAt: stamp.current },
      keepalive,
    })
      .then(() => setSync({ at: Date.now(), error: false }))
      .catch((e) => {
        if (e.status === 409 && e.data?.state) {
          adopt(e.data.state, e.data.updatedAt)
        } else {
          setSync((x) => ({ ...x, error: true }))
        }
      })
  }

  // Local persist immediately; server debounce
  useEffect(() => {
    saveState(id, state)
    if (skip.current) {
      skip.current = false
      return
    }
    stamp.current = Date.now()
    try { localStorage.setItem(tsKey(id), String(stamp.current)) } catch {}
    if (online()) {
      pending.current = true
      clearTimeout(timer.current)
      timer.current = setTimeout(() => push(), 700)
    }
  }, [id, state])

  useEffect(() => {
    const flush = () => {
      if (pending.current) push(true)
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush() }
    addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      clearTimeout(timer.current)
    }
  }, [])

  // Initial server sync
  useEffect(() => {
    if (!online()) return
    let alive = true
    api('/me')
      .then((r) => {
        if (!alive || !online() || r.user?.id !== id) return
        const at = r.updatedAt ?? 0
        if (r.state && at > stamp.current) {
          adopt(
            {
              ...r.state,
              joined: r.state.joined ?? new Date(r.createdAt).toISOString().slice(0, 10),
            },
            at
          )
          setSync({ at: Date.now(), error: false })
        } else {
          stamp.current ||= Date.now()
          push()
        }
      })
      .catch((e) => {
        if (alive && online() && e.status === 401) {
          setToken(null)
          try { localStorage.removeItem('gas-session') } catch {}
          location.reload()
        }
        // Offline / 5xx → stay on local, mark ready
      })
      .finally(() => {
        if (alive) setReady(true)
      })
    return () => {
      alive = false
    }
  }, [id])

  const finishLesson = (lesson, score, wrong) =>
    setState((s) => {
      const t = today()
      const y = today(new Date(Date.now() - 864e5))
      const streak = s.lastDay === t ? s.streak : s.lastDay === y ? s.streak + 1 : 1
      const gained = gainXp(s, lesson, score)
      const prev = s.completed[lesson.id]
      const asked = new Set((lesson.questions || []).map(qKey))
      const mid = moduleOfNode(lesson.id)
      // Интервальное повторение: каждый заданный вопрос (кроме заданий на карте) получает отметку верно/неверно
      const wrongKeys = new Set((Array.isArray(wrong) ? wrong : []).map(qKey))
      const sk = skillOfNode(lesson.id)
      const srs = srsRecord(
        s.srs,
        (lesson.questions || []).filter((q) => q.type !== 'map' && q.type !== 'mapid')
          .map((q) => ({ key: qKey(q), ok: !wrongKeys.has(qKey(q)), skill: sk ?? s.srs?.[qKey(q)]?.s ?? null })),
        t,
      )
      const acc = mid
        ? {
            ...s.acc,
            [mid]: {
              a: (s.acc?.[mid]?.a ?? 0) + (lesson.questions?.length ?? 0),
              c: (s.acc?.[mid]?.c ?? 0) + score,
            },
          }
        : s.acc
      return {
        ...s,
        acc,
        srs,
        streak,
        lastDay: t,
        xp: s.xp + gained,
        bestStreak: Math.max(s.bestStreak, streak),
        stats: {
          answered: s.stats.answered + (lesson.questions?.length ?? 0),
          correct: s.stats.correct + score,
        },
        activity: { ...s.activity, [t]: (s.activity[t] ?? 0) + gained },
        completed: lesson.srsReview ? s.completed : {
          ...s.completed,
          [lesson.id]: {
            score: prev?.total === lesson.questions.length ? Math.max(score, prev.score) : score,
            total: lesson.questions?.length ?? 0,
            attempts: (prev?.attempts ?? 0) + 1,
            date: t,
          },
        },
        mistakes: [
          ...(Array.isArray(wrong) ? wrong : []).map((w) => ({ ...w, lesson: lesson.title })),
          ...s.mistakes.filter((m) => !asked.has(qKey(m))),
        ].slice(0, 30),
      }
    })

  const finishBlitz = (score) =>
    setState((s) => {
      const t = today()
      const y = today(new Date(Date.now() - 864e5))
      const gained = score * 5
      const streak = s.lastDay === t ? s.streak : s.lastDay === y ? s.streak + 1 : 1
      return {
        ...s,
        streak,
        lastDay: t,
        xp: s.xp + gained,
        bestStreak: Math.max(s.bestStreak, streak),
        activity: { ...s.activity, [t]: (s.activity[t] ?? 0) + gained },
        records: {
          ...s.records,
          blitz: Math.max(s.records.blitz, score),
          games: s.records.games + 1,
        },
      }
    })

  const toggleBookmark = id => setState(s => ({
    ...s,
    bookmarks: s.bookmarks.includes(id) ? s.bookmarks.filter(x => x !== id) : [id, ...s.bookmarks],
  }))
  const updateProfile = (patch) =>
    setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }))
  const markSeen = (ids) => setState((s) => ({ ...s, seen: [...s.seen, ...ids] }))
  const setPlacement = (placement) => setState((s) => ({ ...s, placement }))
  const loseHeart = () =>
    setState((s) =>
      s.pro
        ? s
        : {
            ...s,
            hearts: {
              n: Math.max(0, +(rawHearts(s) - HEART_COST).toFixed(3)),
              at: Date.now(),
            },
          }
    )
  const unlockModule = (id) => setState((s) => ({ ...s, unlocked: { ...s.unlocked, [id]: true } }))
  const setPro = (pro, plan = null, until = null) =>
    setState((s) => ({ ...s, pro: !!pro, proPlan: pro ? plan : null, proUntil: pro && until ? until : null }))
  const reset = () =>
    setState((s) => ({
      ...initial,
      profile: s.profile,
      pro: s.pro,
      proPlan: s.proPlan,
      proUntil: s.proUntil,
    }))

  return {
    unlockModule,
    state,
    ready,
    sync,
    finishLesson,
    finishBlitz,
    updateProfile,
    toggleBookmark,
    markSeen,
    setPlacement,
    loseHeart,
    setPro,
    reset,
  }
}


// Серия «жива», только если занимались сегодня или вчера; иначе она уже прервалась (в состоянии число обновится при следующем занятии)
export function liveStreak(s) {
  const [y, t] = lastDays(2).map((d) => d.date)
  return s.lastDay === t || s.lastDay === y ? s.streak : 0
}
