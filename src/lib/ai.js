// Клиент GAS AI. Ключ DeepSeek в браузер не попадает: все запросы идут на наш backend (/api/ai/chat).
// Учебный контекст собирается из уже существующей логики GAS (buildProgram, skillsReport), своих расчётов тут нет.
import { getToken } from './api'
import { buildProgram, skillsReport, dueCount, moduleById, lessonById } from '../data/program'
import { SKILLS } from '../data/placement'
import { goalName } from './plan'
import { today } from './dates'

export const MAX_LEN = 1000
const BASE = import.meta.env.VITE_API_URL ?? ''
const STATUS = { weak: 'weak', learning: 'learning', solid: 'solid', nodata: 'nodata' }
const txt = (v, n) => String(v ?? '').slice(0, n)

/** Короткий и безличный слепок обучения: без имени, почты, школы и прочих персональных данных. */
export function buildContext(state) {
  try {
    const prog = buildProgram(state), health = skillsReport(state)
    const open = prog.modules.filter((m) => !m.proLock)
    const answeredAll = state.stats?.answered ?? 0
    const mistakes = (state.mistakes ?? []).slice(0, 8).map((m) => ({
      q: txt(m.q, 160), lesson: txt(m.lesson, 60), picked: txt(m.picked, 80), why: txt(m.why, 140),
      correct: txt(typeof m.answer === 'number' && Array.isArray(m.options) ? m.options[m.answer] : m.answer, 80),
    }))
    const tests = Object.entries(state.completed ?? {})
      .filter(([, v]) => v && v.total > 0 && v.date)
      .sort((a, b) => String(b[1].date).localeCompare(String(a[1].date)))
      .slice(0, 6)
      .map(([id, v]) => ({
        title: id.startsWith('mtest-') ? `Проверка: ${moduleById(id.slice(6))?.title ?? id}` : id.startsWith('ctest-') ? `Тест главы (${id.slice(6)})` : lessonById(id)?.title ?? 'Урок',
        score: v.score, total: v.total, date: v.date,
      }))
    return {
      grade: state.profile?.grade || null,
      goal: goalName(prog.plan),
      placementDone: !!state.placement,
      progress: { done: prog.totals.done, total: prog.totals.nodes },
      next: prog.next ? `${prog.next.module.title}: ${prog.next.node.lesson?.title ?? prog.next.chapter.title}` : null,
      reviewDue: dueCount(state.srs, today()),
      answered: answeredAll, correct: state.stats?.correct ?? 0,
      modules: open.map((m) => ({
        title: m.title, mode: m.mode, done: m.done, answers: m.acc?.a ?? 0,
        accuracy: m.acc && m.acc.a >= 10 ? Math.round((m.acc.c / m.acc.a) * 100) : null, // null — данных мало
      })),
      skills: SKILLS.filter((s) => health[s.id]).map((s) => ({ title: s.title, status: STATUS[health[s.id].status] ?? 'nodata' })),
      tests, mistakes,
    }
  } catch {
    return null // контекст не собрался, чат работает как обычный помощник по географии
  }
}

// Запасная подсказка, если сервер недоступен: урок не должен зависеть от сети
const LOCAL = {
  ru: ['Что именно нужно определить по условию?', 'Исключите вариант, который противоречит условию. Что осталось?', 'Вернитесь к ключевому факту в конспекте и проверьте каждый вариант по нему.'],
  en: ['What is the question asking you to find?', 'Rule out an answer that contradicts the question. What remains?', 'Check each choice against the key fact in the notes.'],
  kk: ['Сұрақта нені анықтау керек?', 'Шартқа қайшы нұсқаны алып тастаңыз. Не қалды?', 'Әр нұсқаны конспектідегі негізгі дерекпен салыстырыңыз.'],
}

/** Подсказка Гаса к вопросу урока (ступень 1–3). Никогда не бросает ошибку. */
export async function askHint(payload, signal, { guest, fallback } = {}) {
  const text = fallback || (LOCAL[payload.lang] ?? LOCAL.ru)[payload.rung - 1]
  if (guest || !getToken()) return { text, source: 'offline' }
  try {
    const res = await fetch(`${BASE}/api/ai/hint`, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    if (res.ok && data.hint) return { text: data.hint, source: data.source }
  } catch { /* ниже запасной вариант */ }
  return { text, source: 'offline' }
}

/** Отправляет диалог и возвращает текст ответа. Бросает Error с понятным русским сообщением. */
export async function askAI(messages, state, signal) {
  const token = getToken()
  if (!token) throw Object.assign(new Error('Войдите в аккаунт, чтобы говорить с GAS AI.'), { status: 401 })
  let res
  try {
    res = await fetch(`${BASE}/api/ai/chat`, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages: messages.slice(-10).map(({ role, content }) => ({ role, content })), context: buildContext(state) }),
    })
  } catch (e) {
    if (e?.name === 'AbortError') throw e
    throw Object.assign(new Error('Нет связи с сервером. Проверьте интернет и попробуйте снова.'), { offline: true })
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `Ошибка сервера (${res.status})`), { status: res.status })
  return String(data.reply ?? '')
}
