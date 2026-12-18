import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { initPress } from './lib/press'
import { detectBackend } from './lib/api'
import { initTheme } from './lib/theme'
import { initA11y } from './lib/a11y'
import '@fontsource-variable/manrope'
import './styles/tw.css'
import './styles/base.css'
import './styles/polish.css'
import './styles/gas.css'
import './styles/ui2.css'
import './styles/profile.css'
import './styles/minimal.css'
import './styles/profile2.css'
import './styles/refine.css'
import './styles/clean.css'
import './styles/final.css'
import './styles/upgrade.css'
import './styles/v2.css'
import './styles/ai.css'
import './styles/motion.css'
import './styles/mascot.css'
import './styles/fx.css'
import './styles/lesson3.css'
import './styles/world.css'
import './styles/a11y.css'
import './styles/auth3.css'
import './styles/splash3.css'
import './styles/soft.css'
import './styles/ai2.css'
import './styles/study.css'
import { initGaze } from './lib/gaze'
import { initRipple } from './lib/fx'
import { Ambient } from './components/Fx'

initTheme()
initA11y()
// Узнаём, запущен ли backend (/api/health), и только потом рисуем приложение
initPress()
initGaze()
initRipple()
const root = createRoot(document.getElementById('root'))
// Заставка уже на экране (index.html, #boot) — с Гасом, ещё до загрузки скриптов.
// Когда backend проверен и приложение отрисовано, она плавно исчезает. Искусственных задержек нет.
const hideBoot = () => {
  clearTimeout(window.__bootSlow)
  const b = document.getElementById('boot')
  if (!b) return
  b.classList.add('out')
  setTimeout(() => b.remove(), 520)
}
// Убирает её само приложение, когда показывает готовый экран (App.jsx), — после первого кадра, без мигания.
window.__gasHideBoot = () => requestAnimationFrame(() => requestAnimationFrame(hideBoot))
detectBackend().finally(() => {
  root.render(<><Ambient /><App /></>)
  setTimeout(hideBoot, 6000) // страховка: дальше ту же заставку показывает <Splash /> внутри приложения
})
