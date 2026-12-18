// The course uses Vite's extensionless JSX imports. Load the same modules without opening a port.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
})

try {
  const load = name => vite.ssrLoadModule('/src/' + name)
  const { buildProgram, lessonById, moduleChallenge, MODULES, srsLesson, DEFAULT_PLAN } = await load('data/program.js')
  const { flagQuestions } = await load('data/flags.js')
  const { flagLesson } = await load('data/practice.js')
  const { qKey } = await load('lib/srs.js')
  const { normalize } = await load('lib/store.js')
  const { FIGS, LESSON_IMG } = await load('components/figures.jsx')
  const { LABS } = await load('components/StudyFigures.jsx')
  const { COUNTRIES } = await load('data/world.js')
  const countries = new Set(COUNTRIES.map(c => c.id))
  const errors = new Set()
  const check = (ok, id, issue) => { if (!ok) errors.add(id + ' — ' + issue) }

  function image(id, img, theory = false) {
    if (!img) return
    const key = img.replace(/^fig:/, '')
    const found = key.startsWith('flag:') ? existsSync('public/flags/' + key.slice(5) + '.svg')
      : key === 'grid' || FIGS[key] || (theory && LABS[key])
    check(found, id, 'missing image ' + img)
  }

  function question(id, q) {
    check(q.q?.trim() && q.why?.trim(), id, 'missing prompt or explanation')
    image(id, q.img)
    if (q.type === 'input') return check(q.answers?.length, id, 'no accepted answers')
    if (q.type === 'match') return check(q.pairs?.length >= 2 && q.pairs.every(p => p.length === 2), id, 'invalid pairs')
    if (q.type === 'order') return check(q.items?.length >= 2, id, 'invalid order')
    if (['map', 'mapid'].includes(q.type)) {
      const target = String(q.target ?? q.answer).padStart(3, '0')
      check(countries.has(target), id, 'missing map target ' + target)
      if (q.type === 'map') return
    }
    const answers = q.type === 'multi' ? q.answer : [q.answer]
    check(answers?.length && answers.every(i => Number.isInteger(i) && q.options?.[i] != null), id, 'invalid answer index')
    check(new Set(q.options).size === q.options?.length && q.options?.length >= 2, id, 'duplicate or missing options')
  }

  function quiz(lesson, count) {
    const { id, questions } = lesson
    if (count) check(questions.length === count, id, 'expected ' + count + ' questions, got ' + questions.length)
    check(new Set(questions.map(qKey)).size === questions.length, id, 'repeated question')
  }

  const p = buildProgram({ pro: true })
  const nodes = p.modules.flatMap(m => m.nodes)
  const seen = new Set()
  for (const m of MODULES) {
    for (const chapter of m.chapters) {
      for (const id of chapter.lessons) check(lessonById(id), chapter.id, 'missing lesson ' + id)
    }
    quiz(moduleChallenge(m), 10)
  }
  for (const { id, lesson } of nodes) {
    check(!seen.has(id), id, 'duplicate node')
    seen.add(id)
    check(lesson.questions.length, id, 'empty lesson')
    image(id, lesson.img || LESSON_IMG[id] || lesson.fig, true)
    for (const card of lesson.cards ?? []) image(id, card.fig, true)
    for (const [i, q] of lesson.questions.entries()) question(id + '/' + (i + 1), q)
    if (lesson.test) quiz(lesson, id.startsWith('ctest-') ? 6 : null)
  }

  for (const mode of ['fast', 'mastered']) {
    const modes = Object.fromEntries(MODULES.map(m => [m.id, mode]))
    const plan = { ...DEFAULT_PLAN, modes }
    for (const m of buildProgram({ pro: true, placement: { plan } }).modules) {
      for (const n of m.nodes) {
        check(n.lesson.questions.length, n.id, 'empty ' + mode + ' lesson')
        if (n.lesson.test) quiz(n.lesson, mode === 'mastered' ? 8 : null)
      }
    }
  }

  const first = buildProgram({}).next.node
  assert.equal(first.id, 'read-globe-planet')
  const state = { completed: { [first.id]: { score: 5, total: 5 } } }
  assert.notEqual(buildProgram(state).next.node.id, first.id)
  assert.deepEqual(normalize({ bookmarks: [first.id, first.id, 2] }).bookmarks, [first.id])
  assert.deepEqual(normalize({}).bookmarks, [])
  const flags = flagQuestions()
  for (const q of flags) question(q.img, q)
  quiz(flagLesson(), 8)
  const due = [flags[0], first.lesson.questions[0]]
  const srs = Object.fromEntries(due.map(q => [qKey(q), { d: '2020-01-01', b: 0 }]))
  assert.deepEqual(new Set(srsLesson({ srs }).questions.map(qKey)), new Set(due.map(qKey)))

  if (process.argv.includes('--report')) {
    const { GOALS, GRADE_OPTIONS, TIME, INTERESTS, SELF } = await load('lib/plan.js')
    const { SKILLS } = await load('data/placement.js')
    // Count complete surveys. Skip the empty set of interests and ignore selection order.
    const counts = [GOALS.length, GRADE_OPTIONS.length, TIME.length, 2 ** INTERESTS.length - 1, SELF.length]
    console.log('Survey combinations (goal × grade/status × time × interests × self-assessment)')
    console.log(counts.join(' × '), '=', counts.reduce((a, b) => a * b), 'possible response sets')
    console.log('Diagnostic skills', SKILLS.length)
    console.table(p.modules.map(m => ({
      module: m.id, lessons: m.nodes.filter(n => n.kind === 'lesson').length,
      readings: m.nodes.filter(n => n.kind === 'read').length,
      tests: m.nodes.filter(n => n.kind === 'test').length,
    })))
  }
  if (errors.size) throw new Error([...errors].join('\n'))
  console.log('Verified', p.modules.length, 'modules,', nodes.length, 'steps,', flags.length, 'flags and', Object.keys(LABS).length, 'interactive diagrams.')
} finally {
  await vite.close()
}
