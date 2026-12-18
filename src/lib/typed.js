export const normAnswer = (s) => String(s ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[−–-]\s*(?=\d)/g, ' минус ').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim()
// tx — необязательный переводчик: в английском и казахском интерфейсе вопрос показан переведённым («Столица России?»),
// поэтому верным считается и русский ответ из данных, и его перевод («Москва» и «Moscow»).
export function checkTyped(q, typed, tx) {
  const t = normAnswer(typed)
  if (!t) return false
  const list = tx ? (q.answers ?? []).flatMap((a) => [a, tx(a)]) : (q.answers ?? [])
  return list.some((a) => {
    const n = normAnswer(a)
    if (n === t) return true
    if (n.length < 6 || /\d/.test(n + t)) return false // короткие слова только точно
    // допускаем одну опечатку в длинных словах
    if (Math.abs(n.length - t.length) > 1) return false
    let i = 0, j = 0, d = 0
    while (i < n.length && j < t.length) { if (n[i] === t[j]) { i++; j++ } else { if (++d > 1) return false; if (n.length > t.length) i++; else if (n.length < t.length) j++; else { i++; j++ } } }
    return d + (n.length - i) + (t.length - j) <= 1
  })
}
