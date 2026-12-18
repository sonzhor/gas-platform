import { qKey } from './srs'
// Память о недавно пройденных вопросах: помогает не показывать одно и то же слишком часто.
const KEY = 'gas-seen'
const MAX = 400
let seen = new Set()
try { seen = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { /* пусто */ }

const key = q => q.target || q.type === 'map' || q.img?.startsWith('flag:') ? qKey(q) : q.q
export const isSeen = q => seen.has(key(q))
// Новые вопросы вперёд, уже виденные — в конец (порядок внутри групп сохраняется)
export const freshFirst = (qs) => [...qs.filter((q) => !isSeen(q)), ...qs.filter(isSeen)]
export const rememberSeen = (qs) => {
  const arr = [...seen]
  for (const q of qs) if (!isSeen(q)) arr.push(key(q))
  const tail = arr.slice(-MAX)
  seen = new Set(tail)
  try { localStorage.setItem(KEY, JSON.stringify(tail)) } catch { /* приватный режим */ }
}
