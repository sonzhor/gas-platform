// Настройки доступности: размер текста, контраст, цвета для дальтонизма, спокойный режим.
// Хранятся на устройстве и применяются к <html> до первого кадра, чтобы не было «прыжка».
import { useSyncExternalStore } from 'react'

const KEY = 'gas-a11y'
export const SCALES = [0.9, 1, 1.12, 1.25, 1.4]
export const DEFAULTS = { scale: 1, contrast: false, cvd: false, calm: false, spacing: false }
const read = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { ...DEFAULTS } } }
let prefs = read()
const subs = new Set()

function apply() {
  if (typeof document === 'undefined') return
  const r = document.documentElement
  r.style.setProperty('--fs', String(prefs.scale))
  r.dataset.contrast = prefs.contrast ? 'high' : 'normal'
  r.dataset.cvd = prefs.cvd ? 'on' : 'off'
  r.dataset.calm = prefs.calm ? 'on' : 'off'
  r.dataset.spacing = prefs.spacing ? 'on' : 'off'
}
export const initA11y = apply
export const getA11y = () => prefs
export function setA11y(patch) {
  prefs = { ...prefs, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* приватный режим */ }
  apply()
  subs.forEach((f) => f())
}
export const resetA11y = () => setA11y(DEFAULTS)
export const useA11y = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => prefs)
// панель открывается и из настроек, и с плавающей кнопки
export const openA11y = () => dispatchEvent(new Event('gas:a11y'))
