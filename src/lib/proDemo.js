// Демо GAS Pro: познакомиться с Pro без покупки. Это НЕ подписка: state.pro не меняется, сервер Pro не выдаёт,
// сердца и подсказки остаются как в бесплатном тарифе. В день доступно по одной попытке: тренажёр и олимпиадный урок.
import { today } from './dates'

const KEY = 'gas-pro-demo'
const read = () => {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d?.day === today() ? d : { day: today(), challenge: false, lesson: false } } catch { return { day: today(), challenge: false, lesson: false } }
}
export const demoLeft = () => { const d = read(); return { challenge: !d.challenge, lesson: !d.lesson } }
/** Списывает попытку. false — на сегодня попытка уже использована. */
export function takeDemo(kind) {
  const d = read()
  if (d[kind]) return false
  d[kind] = true
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* приватный режим: попытка всё равно одна за открытие */ }
  return true
}
