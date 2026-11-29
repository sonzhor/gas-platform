// Прогрессия сложности: пять уровней от первого знакомства до олимпиады.
// UI уровни не показывает — они нужны для проверки программы (npm run audit) и для порядка внутри глав.
// Уровень урока: свой (lesson.level), иначе уровень главы, в которую он входит.
export const LEVELS = [
  { id: 1, key: 'beginner', title: 'Beginner', ru: 'Начальный', desc: 'Узнать и назвать: что это и где находится' },
  { id: 2, key: 'elementary', title: 'Elementary', ru: 'Базовый', desc: 'Описать и сравнить: чем отличается, что больше' },
  { id: 3, key: 'intermediate', title: 'Intermediate', ru: 'Средний', desc: 'Объяснить причину и посчитать по данным' },
  { id: 4, key: 'advanced', title: 'Advanced', ru: 'Продвинутый', desc: 'Связать несколько факторов и оценить последствия' },
  { id: 5, key: 'olympiad', title: 'Olympiad', ru: 'Олимпиадный', desc: 'Комплексная задача: данные, расчёт, вывод' },
]

export const CHAPTER_LEVEL = {
  'globe-planet': 1, 'globe-coords': 2, 'globe-time': 3,
  'cart-scale': 2, 'cart-orient': 2, 'cart-relief': 3,
  'relief-earth': 2, 'relief-forms': 2, 'relief-ore': 3,
  'water-ocean': 1, 'water-land': 2,
  'climate-air': 2, 'climate-wind': 3, 'climate-zones': 2, 'climate-factors': 3,
  'biomes-zones': 2, 'biomes-human': 3,
  'hazards-earth': 3, 'hazards-sky': 3,
  'regions-continents': 1, 'regions-world': 2,
  'world-countries': 1, 'world-cap-1': 1, 'world-cap-2': 2, 'world-cap-3': 2, 'world-cap-4': 3, 'world-flags': 2, 'world-capitals-extra': 3, 'world-exam': 3,
  'people-pop': 2, 'people-eco': 3,
  'cont-north': 2, 'cont-south': 2, 'cont-far': 3,
  'eco-air': 3, 'eco-water': 3, 'eco-protect': 3,
  'kazakhstan-land': 2, 'kazakhstan-cities': 2, 'kazakhstan-nature': 2, 'kazakhstan-culture': 2,
  'atlas-1': 1, 'atlas-2': 2, 'atlas-3': 2, 'atlas-4': 3, 'atlas-5': 3,
  'oly-warm': 4, 'oly-nature': 5, 'oly-calc': 5, 'oly-econ': 5, 'oly-practice': 5, 'oly-practice-2': 5,
}
export const levelOfChapter = (id) => CHAPTER_LEVEL[id] ?? 2
