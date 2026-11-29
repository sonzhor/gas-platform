// Визуальные эффекты v2: волна от нажатия, всплеск частиц при верном ответе, летящий XP.
// Всё создаётся на лету и удаляет себя само; при prefers-reduced-motion ничего не рисуется.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const RIPPLE = '.btn,.option,.chip,.action-row,.hero2-go,.ai-hints button,.mode,.jp-mc,.lv-opt,.orbit-card .btn'
const COLORS = ['#22c55e', '#facc15', '#38bdf8', '#f472b6', '#a78bfa', '#fb923c']

export function initRipple() {
  document.addEventListener('pointerdown', (e) => {
    if (calm() || e.button > 0) return
    const el = e.target instanceof Element ? e.target.closest(RIPPLE) : null
    if (!el || el.disabled) return
    const r = el.getBoundingClientRect()
    const size = Math.max(r.width, r.height) * 2.2
    const dot = document.createElement('span')
    dot.className = 'fx-ripple'
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
    el.style.overflow = 'hidden'
    el.appendChild(dot)
    dot.addEventListener('animationend', () => dot.remove())
  }, { passive: true })
}

/** Всплеск частиц из центра элемента. */
export function burst(el, { count = 16, colors = COLORS } = {}) {
  if (!el || calm()) return
  const r = el.getBoundingClientRect()
  const layer = document.createElement('div')
  layer.className = 'fx-burst'
  layer.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i')
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5
    const d = 60 + Math.random() * 70
    p.className = i % 3 === 0 ? 'star' : ''
    p.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 20}px;--c:${colors[i % colors.length]};--s:${0.6 + Math.random() * 0.8};animation-delay:${Math.random() * 60}ms`
    layer.appendChild(p)
  }
  document.body.appendChild(layer)
  setTimeout(() => layer.remove(), 1100)
}

/** Летящая надпись («+10 XP») над элементом. */
export function floatText(el, text) {
  if (!el || calm()) return
  const r = el.getBoundingClientRect()
  const t = document.createElement('b')
  t.className = 'fx-float'
  t.textContent = text
  t.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top}px`
  document.body.appendChild(t)
  setTimeout(() => t.remove(), 1300)
}

/** Верный ответ: находит отмеченный элемент после отрисовки и празднует. */
export function celebrate(xp) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const el = document.querySelector('.options .option.right, .typed input.right, .lesson .feedback.right')
    burst(el)
    if (xp) floatText(el, `+${xp} XP`)
  }))
}
