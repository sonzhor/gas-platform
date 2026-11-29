// «План от Гаса»: до трёх шагов на сегодня, и у каждого — понятная причина «почему именно он».
// Решение принимает этот код по данным ученика (повторения, ошибки, результаты, объяснения, навыки),
// а ИИ только пересказывает план тёплыми словами. Так план всегда объясним и проверяем.
import { reviewDue, srsLesson, skillsReport } from '../data/program'
import { SKILLS } from '../data/placement'

const W = {
  ru: {
    srs: (n) => `Пора повторить вопросы (${n}): если повторить вовремя, знание уходит в долгую память.`,
    miss: (n, q) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'ошибка' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'ошибки' : 'ошибок'} в этом уроке, например: «${q}».`,
    low: (s, t) => `Результат ${s} из ${t} — ниже 60%. Второй заход обычно даётся легче.`,
    expl: () => 'Когда ты объяснял эту тему Гасу, в ней остались пробелы.',
    skill: (t, p) => `Навык «${t}» пока слабый: ${p}% ответов с ошибкой.`,
    next: (m) => `Следующий новый шаг твоей программы в модуле «${m}».`,
    srsTitle: 'Повторение',
  },
  kk: {
    srs: (n) => `${n} сұрақты қайталайтын уақыт келді: уақытында қайталасаң, білім ұзақ есте қалады.`,
    miss: (n, q) => `Бұл сабақта ${n} қате, мысалы: «${q}».`,
    low: (s, t) => `Нәтиже ${t}-тен ${s} — 60%-дан төмен. Екінші рет әдетте оңайырақ.`,
    expl: () => 'Бұл тақырыпты Гасқа түсіндіргенде, кемшіліктер қалды.',
    skill: (t, p) => `«${t}» дағдысы әзірге әлсіз: жауаптардың ${p}%-ы қате.`,
    next: (m) => `«${m}» модуліндегі бағдарламаңның келесі жаңа қадамы.`,
    srsTitle: 'Қайталау',
  },
  en: {
    srs: (n) => `${n} questions are due: reviewing on time moves knowledge into long-term memory.`,
    miss: (n, q) => `${n} mistakes in this lesson, for example: “${q}”.`,
    low: (s, t) => `Score ${s} of ${t} — below 60%. The second try is usually easier.`,
    expl: () => 'When you explained this topic to Gas, some gaps remained.',
    skill: (t, p) => `The “${t}” skill is still weak: ${p}% of answers are wrong.`,
    next: (m) => `The next new step of your programme in “${m}”.`,
    srsTitle: 'Review',
  },
}
const short = (s, n = 60) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s))

/**
 * state — состояние ученика, program — buildProgram(state), explained — итоги «Объясни Гасу»,
 * t — перевод названий (translateText), lang — язык причин.
 * Возвращает [{ key, kind, icon, color, title, why, lesson }] (до 3 шагов).
 */
export function coachPlan(state, program, explained = {}, { lang = 'ru', t = (x) => x } = {}) {
  const L = W[lang] ?? W.ru
  const steps = [], used = new Set()
  const push = (s) => { if (s.lesson && !used.has(s.lesson.id) && steps.length < 3) { used.add(s.lesson.id); steps.push(s) } }

  // открытые уроки по названию и по id
  const open = []
  for (const m of program.modules) {
    if (m.locked || m.proLock) continue
    for (const c of m.chapters) for (const n of c.nodes) if (!n.locked && n.kind === 'lesson') open.push({ n, m })
  }
  const byTitle = new Map(open.map((x) => [x.n.lesson.title, x]))
  const byId = new Map(open.map((x) => [x.n.id, x]))

  // 1. интервальное повторение
  const due = reviewDue(state)
  if (due > 0) push({ key: 'srs', kind: 'srs', icon: 'repeat', color: '#16a34a', title: `${L.srsTitle} · ${due}`, why: L.srs(due), lesson: srsLesson(state) })

  // 2. урок с наибольшим числом свежих ошибок
  const count = new Map()
  for (const w of state.mistakes ?? []) if (byTitle.has(w.lesson)) count.set(w.lesson, [...(count.get(w.lesson) ?? []), w])
  const worst = [...count.entries()].filter(([, ws]) => ws.length >= 2).sort((a, b) => b[1].length - a[1].length)[0]
  if (worst) { const { n, m } = byTitle.get(worst[0]); push({ key: 'miss', kind: 'fix', icon: 'target', color: m.color, title: t(n.lesson.title), why: L.miss(worst[1].length, short(t(worst[1][0].q))), lesson: n.lesson }) }

  // 3. пробелы, найденные в «Объясни Гасу»
  const gap = Object.entries(explained).filter(([id, e]) => e.level <= 1 && byId.has(id)).sort((a, b) => String(b[1].date).localeCompare(String(a[1].date)))[0]
  if (gap) { const { n, m } = byId.get(gap[0]); push({ key: 'expl', kind: 'explain', icon: 'bulb', color: m.color, title: t(n.lesson.title), why: L.expl(), lesson: n.lesson }) }

  // 4. свежий урок с низким результатом
  const low = Object.entries(state.completed ?? {})
    .filter(([id, c]) => c?.total > 0 && c.score / c.total < 0.6 && byId.has(id))
    .sort((a, b) => String(b[1].date).localeCompare(String(a[1].date)))[0]
  if (low) { const { n, m } = byId.get(low[0]); push({ key: 'low', kind: 'fix', icon: 'redo', color: m.color, title: t(n.lesson.title), why: L.low(low[1].score, low[1].total), lesson: n.lesson }) }

  // 5. слабый навык: первый непройденный урок модуля этого навыка
  const health = skillsReport(state)
  const weak = SKILLS.map((s) => ({ s, h: health[s.id] })).filter((x) => x.h?.status === 'weak').sort((a, b) => b.h.misses / b.h.answers - a.h.misses / a.h.answers)[0]
  if (weak) {
    const hit = open.find((x) => x.m.skill === weak.s.id && !x.n.done) ?? open.find((x) => x.m.skill === weak.s.id)
    if (hit) push({ key: 'skill', kind: 'skill', icon: 'chart', color: hit.m.color, title: t(hit.n.lesson.title), why: L.skill(t(weak.s.title), Math.round((weak.h.misses / Math.max(1, weak.h.answers)) * 100)), lesson: hit.n.lesson })
  }

  // 6. следующий новый шаг программы
  const nx = program.next
  if (nx && !nx.module.proLock) push({ key: 'next', kind: 'next', icon: nx.module.icon, color: nx.module.color, title: t(nx.node.kind === 'read' ? 'Конспект' : nx.node.lesson.title), why: L.next(t(nx.module.title)), lesson: nx.node.lesson })
  return steps
}
