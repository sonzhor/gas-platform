// Географические расчёты без зависимости от представления и от часового пояса браузера.
export function localClock(utcHour, offset) {
  const hour = utcHour + offset
  return {
    time: String(((hour % 24) + 24) % 24).padStart(2, '0') + ':00',
    day: Math.floor(hour / 24),
  }
}

export const groundKm = (cm, denominator) => cm * denominator / 100000

export const bearingName = (angle) => [
  'Север', 'Северо-восток', 'Восток', 'Юго-восток', 'Юг', 'Юго-запад', 'Запад', 'Северо-запад',
][Math.round(angle / 45) % 8]

// Сетка с шагом 30°. Долгота растёт вправо, широта — вверх.
export function gridPoint(lat, lon) {
  return { x: 160 + lon * 1.8, y: 80 - lat }
}
