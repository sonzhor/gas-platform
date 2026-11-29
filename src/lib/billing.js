// Оплата Pro. Права на Pro выдаёт только сервер; клиент лишь открывает платёжную страницу и спрашивает статус.
import { api, viaServer } from './api'

/** 'live' — настоящая оплата, 'demo' — Pro без оплаты (разработка), 'off' — оплата не подключена,
 *  'local' — сервера нет (офлайн-режим на localStorage): старое демо без оплаты. */
export async function billingMode() {
  if (!viaServer()) return 'local'
  try { return (await api('/billing/config')).mode } catch { return 'local' }
}
export const startCheckout = (plan) => api('/billing/checkout', { method: 'POST', body: { plan } })
export const fetchProStatus = () => api('/billing/status')

/** Ждёт, пока колбэк Freedom Pay включит Pro (до ~90 с). Возвращает последний статус. */
export async function waitForPro(onTick, { every = 3000, max = 30 } = {}) {
  let last = null
  for (let i = 0; i < max; i++) {
    try { last = await fetchProStatus() } catch { /* сеть моргнула — пробуем ещё */ }
    if (last?.pro || last?.order?.status === 'failed') break
    onTick?.(i)
    await new Promise((r) => setTimeout(r, every))
  }
  return last
}
