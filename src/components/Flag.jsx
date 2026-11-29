import { useState } from 'react'
import { flagUrl } from '../data/flags'

// Флаг страны (по числовому коду ISO). Нет файла или он не загрузился — показываем fallback, если он задан.
export default function Flag({ id, width = 22, fallback = null, className = '' }) {
  const url = id ? flagUrl(id) : ''
  const [bad, setBad] = useState(false)
  if (!url || bad) return fallback
  return <img className={`flag ${className}`} src={url} alt="" width={width} height={Math.round(width * 0.722)} loading="lazy" decoding="async" draggable="false" onError={() => setBad(true)} />
}
