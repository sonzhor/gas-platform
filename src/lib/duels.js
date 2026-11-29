// Дуэли друзей: одинаковый блиц (общий seed), счёт сравнивается. Все права и результаты — на сервере.
import { api } from './api'

export const fetchDuels = () => api('/duels')
export const createDuel = (to) => api('/duels', { method: 'POST', body: { to } }).then((r) => r.duel)
export const beginDuel = (id) => api(`/duels/${id}/start`, { method: 'POST' })
// score и miss — только для показа; сервер пересчитывает их сам по нажатиям picks = [{ id, t }]
export const submitDuel = (id, score, miss, picks) => api(`/duels/${id}/result`, { method: 'POST', body: { score, miss, picks } }).then((r) => r.duel)
export const declineDuel = (id) => api(`/duels/${id}/decline`, { method: 'POST' })

// Открыть игру: интерфейс шлёт событие, App запускает блиц с нужным seed
export const DUEL = 'gas:duel'
export const playDuel = (duel) => dispatchEvent(new CustomEvent(DUEL, { detail: duel }))

// Куда вернуться после дуэли (вкладка «Друзья» → «Дуэли»)
export const nav = { friendsTab: null }
