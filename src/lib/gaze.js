// Гас следит глазами за пальцем и курсором. Один обработчик на всю страницу:
// пишем две CSS-переменные, а смещает зрачки сам CSS (gas.css), без перерисовок React.
const MAX_X = 3.2, MAX_Y = 2.4

export function initGaze() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const root = document.documentElement.style
  let frame = 0, back = 0, x = 0, y = 0
  const look = (dx, dy) => {
    root.setProperty('--gas-lx', `${dx.toFixed(2)}px`)
    root.setProperty('--gas-ly', `${dy.toFixed(2)}px`)
  }
  const move = (e) => {
    x = e.clientX; y = e.clientY
    clearTimeout(back)
    back = setTimeout(() => look(0, 0), 2400) // перестал двигаться — смотрит прямо
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      look(((x / innerWidth) * 2 - 1) * MAX_X, ((y / innerHeight) * 2 - 1) * MAX_Y)
    })
  }
  addEventListener('pointermove', move, { passive: true })
  addEventListener('pointerdown', move, { passive: true })
}
