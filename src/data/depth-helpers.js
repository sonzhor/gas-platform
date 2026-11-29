// Помощники для углублённых уроков (learn-depth*.js).
// Каждая строка задаётся тройкой [ru, en, kk]: русский текст идёт в урок, а переводы собираются в DEPTH_I18N
// и подключаются в lib/dict-extra.js. Формат вопросов — тот же, что в learn-kz.js (choice / tf / multi / order / match).
export const DEPTH_I18N = []
export const S = (x) => { if (Array.isArray(x)) { DEPTH_I18N.push(x); return x[0] } return x }

// Верный вариант ставим первым: lib/vary.js перемешивает порядок при показе
export const Q = (q, o, why, extra) => ({ q: S(q), options: o.map(S), answer: 0, why: S(why), ...extra })
export const TF = (q, yes, why) => ({ type: 'tf', q: S(q), options: ['Верно', 'Неверно'], answer: yes ? 0 : 1, why: S(why) })
export const MULTI = (q, o, answer, why) => ({ type: 'multi', q: S(q), options: o.map(S), answer, why: S(why) })
export const ORDER = (q, items, why, ends) => ({ type: 'order', q: S(q), items: items.map(S), why: S(why), ...(ends ? { ends: ends.map(S) } : {}) })
export const MATCH = (q, pairs, why) => ({ type: 'match', q: S(q), pairs: pairs.map((p) => p.map(S)), why: S(why) })
// level: 1 Beginner · 2 Elementary · 3 Intermediate · 4 Advanced · 5 Olympiad (см. data/levels.js)
export const L = (id, title, text, level, questions) => ({ id, title: S(title), text: S(text), level, questions })
