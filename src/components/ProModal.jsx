import { useEffect, useState } from 'react'
import { Mascot } from './Mascot'
import { Beam } from './Fx'
import { olympiadLessons } from '../data/courses'
import { buildProgram, lessonById } from '../data/program'
import { ProStats } from './Profile'
import { demoLeft, takeDemo } from '../lib/proDemo'
import { PRO_CHALLENGES } from '../data/pro-content'
import { PRO_PRICE, loadPrices, getPrices } from '../lib/pro'
import { Icon, Tile } from './Icon'
import { Inf, Sheet } from './ui'
import { tr } from '../lib/i18n'
import { billingMode, startCheckout } from '../lib/billing'
import { ProChallengeList, challengeToLesson } from './ProMedia'

const nq = olympiadLessons.reduce((a, l) => a + l.questions.length, 0)
const SAMPLE = olympiadLessons[0]?.questions?.[0]
const nCh = PRO_CHALLENGES.reduce((a, c) => a + c.questions.length, 0)

// Годовой план: цена в месяц и выгода к помесячной оплате (если цены удаётся разобрать)
const num = (s) => Number(String(s ?? '').split('/')[0].replace(/[^\d]/g, '')) || 0
function yearDeal(price) {
  const m = num(price.month), y = num(price.year)
  if (!m || !y || y >= m * 12) return null
  const cur = String(price.year).match(/[₸$€₽]/)?.[0] ?? ''
  return { perMonth: `${Math.round(y / 12).toLocaleString('ru-RU')} ${cur}`.trim(), save: Math.round((1 - y / (m * 12)) * 100) }
}

const cell = (v) => v === '✓' ? <Icon name="check" size={18} /> : v === '—' ? <span className="dash">—</span> : v

const fmtDate = (ms) => new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

// Пробная задача: выберите ответ — сразу видно, верно ли, и разбор
function TrySample({ q }) {
  const [pick, setPick] = useState(null)
  const done = pick !== null
  return (
    <div className="pro-try">
      <b>{tr(q.q)}</b>
      <ul>
        {q.options.map((o, i) => {
          const state = !done ? '' : i === q.answer ? 'ok' : i === pick ? 'bad' : ''
          return (
            <li key={o} className={state}>
              <button type="button" disabled={done} onClick={() => setPick(i)}>
                <span>{tr(o)}</span>
                {state === 'ok' && <Icon name="check" size={16} />}
                {state === 'bad' && <Icon name="x" size={16} />}
              </button>
            </li>
          )
        })}
      </ul>
      {!done && <small className="hint">{tr('Выберите ответ — сразу покажем разбор.')}</small>}
      {done && <p><Icon name={pick === q.answer ? 'check' : 'bulb'} size={15} /><span><b>{pick === q.answer ? tr('Верно!') : tr('Не совсем — правильный ответ выделен.')}</b>{q.why ? ` ${tr(q.why)}` : ''}</span></p>}
    </div>
  )
}

export default function ProModal({ state, pro, plan: current, until, setPro, onClose, openLesson }) {
  const [plan, setPlan] = useState(current ?? 'year')
  const [mode, setMode] = useState(null) // live | demo | off | local — см. lib/billing.js
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { billingMode().then(setMode) }, [])

  const buy = async (close) => {
    if (mode === 'local') { setPro(true, plan); close(); return } // нет сервера: демо без оплаты, как раньше
    setBusy(true); setErr('')
    try {
      const r = await startCheckout(plan)
      if (r.demo) { setPro(true, r.plan ?? plan, r.until); close() }
      else if (r.url) location.assign(r.url) // платёжная страница Freedom Pay; назад вернёмся на /?pay=success|fail
      else throw new Error('Не удалось начать оплату.')
    } catch (e) {
      setErr(e.message || 'Не удалось начать оплату.')
      setBusy(false)
    }
  }
  const [tab, setTab] = useState(pro ? 'tests' : 'about') // about | tests
  const [price, setPrice] = useState(() => getPrices())
  useEffect(() => { loadPrices().then(setPrice) }, [])
  const deal = yearDeal(price)

  const startChallenge = (c) => {
    if (!pro) return
    onClose()
    openLesson?.(challengeToLesson(c))
  }
  // Демо: одна попытка в день на тренажёр и на олимпиадный урок. Pro не выдаётся, ограничения бесплатного тарифа остаются
  const [left, setLeft] = useState(demoLeft)
  const [demoNote, setDemoNote] = useState('')
  const tryChallenge = (c) => {
    if (!takeDemo('challenge')) { setLeft(demoLeft()); return setDemoNote(tr('Демо-тренажёр на сегодня уже пройден. Завтра будет новая попытка.')) }
    onClose(); openLesson?.({ ...challengeToLesson(c), demoPro: true })
  }
  const tryLesson = () => {
    const raw = olympiadLessons[0]
    if (!raw) return
    if (!takeDemo('lesson')) { setLeft(demoLeft()); return setDemoNote(tr('Демо-урок на сегодня уже пройден. Завтра будет новая попытка.')) }
    onClose(); openLesson?.({ ...(lessonById(raw.id) ?? raw), icon: 'grad', color: '#f59e0b', demoPro: true })
  }

  return (
    <Sheet onClose={onClose} tall>
      {(close) => (
        <div className="pro-modal">
          <Beam color="#f59e0b" color2="#facc15" duration={4} />
          <div className="pro-scroll">
            <div className="pro-hero">
              <span className="pro-mascot"><Mascot mood="cheer" size={84} /></span>
              <h1>GAS <em>Pro</em></h1>
              <p>{pro ? <span className="pro-on"><Icon name="check" size={14} />{tr('Активен')}{current ? ` · ${current === 'year' ? tr('Год') : tr('Месяц')}` : ''}{until ? ` · ${tr('до')} ${fmtDate(until)}` : ''}</span> : tr('Подготовка к олимпиадам по географии')}</p>
            </div>

            <div className="pro-stats">
              <span><Icon name="book" size={18} /><b>{olympiadLessons.length}</b>уроков олимпиады</span>
              <span><Icon name="target" size={18} /><b>{nq + nCh}</b>олимпиадных вопросов</span>
              <span><Icon name="timer" size={18} /><b>{PRO_CHALLENGES.length}</b>тренажёра и тура</span>
            </div>

            <div className="pro-tabs" role="tablist">
              {(pro ? [['tests', 'Тренажёры'], ['about', 'О Pro']] : [['about', 'Что внутри'], ['demo', 'Демо'], ['cmp', 'Сравнение']]).map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{tr(label)}</button>
              ))}
            </div>

            {tab === 'about' && (
              <>
                {!pro && (
                  <div className="pro-pitch">
                    <h2>{tr('Готовьтесь к олимпиаде по-настоящему')}</h2>
                    <p>{tr('Задачи на рассуждение: читать климатограммы, считать по карте, объяснять причины. Основной курс остаётся бесплатным.')}</p>
                  </div>
                )}

                <ul className="pro-steps">
                  {[['Метод', 'теория и пример'], ['Задачи', 'с разбором'], ['Пробный тур', 'с таймером']].map(([title, sub], n) => (
                    <li key={title}><i>{n + 1}</i><b>{tr(title)}</b><small>{tr(sub)}</small></li>
                  ))}
                </ul>

                <h3 className="pro-sub">{tr('Что вы получаете')}</h3>
                <ul className="features">
                  {[
                    { icon: 'trophy', title: 'Олимпиадные задачи', text: 'Климатограммы, карты и расчёты с пошаговым разбором.' },
                    { icon: 'timer', title: 'Пробные туры', text: 'Школьный этап — 20 вопросов за 25 минут, региональный — 30 за 40.' },
                    { icon: 'target', title: 'Тренажёры по темам', text: 'Климат, карта, мир и микс — на причинно-следственные связи.' },
                    { icon: 'heart', title: 'Без страха ошибиться', text: 'Безлимит сердец, три подсказки и второй шанс после ошибки.' },
                    { icon: 'chart', title: 'Статистика и прогноз', text: 'Подробная статистика по темам и прогноз прогресса.' },
                  ].map((f) => (
                    <li key={f.title}><Tile name={f.icon} color="#f59e0b" size={40} /><b>{tr(f.title)}</b><small>{tr(f.text)}</small></li>
                  ))}
                </ul>

                {SAMPLE && (
                  <>
                    <h3 className="pro-sub">{tr('Попробуйте задачу')}</h3>
                    <TrySample q={SAMPLE} />
                  </>
                )}

                {!pro && (
                  <>
                    <h3 className="pro-sub">{tr('Тренажёры и туры')}</h3>
                    <ul className="pro-prev">
                      {PRO_CHALLENGES.map((c) => (
                        <li key={c.id}>
                          <Tile name={c.icon} color={c.color} size={36} />
                          <span className="pp-txt"><b>{tr(c.title)}</b><small>{tr(`${c.questions.length} вопр.`)} · {tr(`~${Math.round(c.timeLimit / 60)} мин`)}</small></span>
                          <Icon name="lock" size={16} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                <details className="pro-topics">
                  <summary>{tr('Темы углублённого модуля')}<small>{olympiadLessons.length}</small></summary>
                  <ul className="pro-lessons">
                    {olympiadLessons.map((l) => (
                      <li key={l.id}><Icon name="trophy" size={14} />{l.title.replace(/^Олимпиада:\s*/, '')}<small>{l.questions.length}</small></li>
                    ))}
                  </ul>
                </details>
              </>
            )}

            {!pro && tab === 'cmp' && (
              <>
                <h3 className="pro-sub">{tr('Бесплатно и Pro')}</h3>
                <div className="pro-cmp" role="table">
                  <div className="head"><span /><b>{tr('Бесплатно')}</b><b className="gold">Pro</b></div>
                  {[
                    ['Основной путь и темы', '✓', '✓'],
                    ['Блиц и тренировки', '✓', '✓'],
                    [`Олимпиадный модуль · ${olympiadLessons.length} уроков`, '—', '✓'],
                    ['Пробные туры олимпиады', '—', '✓'],
                    [`Челленджи на время · ${PRO_CHALLENGES.length}`, '—', '✓'],
                    ['Подробная статистика и прогноз', '—', '✓'],
                    ['Сердца', '5', <Inf key="inf" size={16} />],
                    ['Подсказки в уроке', '1', '3'],
                    ['Второй шанс после ошибки', '—', '✓'],
                  ].map(([t, a, b]) => (
                    <div key={t} className="row"><span>{tr(t)}</span><b>{cell(a)}</b><b className="gold">{cell(b)}</b></div>
                  ))}
                </div>

                <h3 className="pro-sub">{tr('Частые вопросы')}</h3>
                <div className="pro-faq">
                  <details><summary>{tr('Подойдёт, если я только начинаю?')}</summary><p>{tr('Да. Сначала пройдите бесплатный путь, а углублённый модуль откроет задачи, к которым уже можно готовиться.')}</p></details>
                  <details><summary>{tr('Для каких классов?')}</summary><p>{tr('Для школьников и взрослых, кто готовится к олимпиадам или хочет разобраться в географии глубже школьной программы.')}</p></details>
                  <details><summary>{tr('Что останется бесплатным?')}</summary><p>{tr('Основной путь, темы, блиц и тренировки. Pro добавляет олимпиадный уровень и снимает ограничения в уроках.')}</p></details>
                  <details><summary>{tr('Чем отличаются месяц и год?')}</summary><p>{tr('Набор один и тот же. Годовой план выгоднее — он дешевле, чем 12 месяцев подряд.')}</p></details>
                  <details><summary>{tr('Будет ли автопродление?')}</summary><p>{tr('Нет. Подписка не продлевается сама: по окончании срока Pro отключится, а прогресс и награды сохранятся.')}</p></details>
                  <details><summary>{tr('Как проходит оплата?')}</summary><p>{mode === 'live' ? tr('Банковской картой на странице Freedom Pay: данные карты мы не видим. Подписка не продлевается сама — по окончании срока Pro отключится, а прогресс сохранится.') : mode === 'off' ? tr('Оплата ещё не подключена.') : tr('Сейчас это демо-режим: деньги не списываются. Pro можно в любой момент отключить.')}</p></details>
                </div>
              </>
            )}

            {pro && tab === 'tests' && (
              <ProChallengeList onStart={startChallenge} />
            )}

            {!pro && tab === 'demo' && (
              <div className="pro-demo">
                <div className="pro-demo-note">
                  <Icon name="sparkles" size={18} />
                  <p><b>{tr('Демо — бесплатно и без карты.')}</b> {tr('Подписка не оформляется. Каждый день: один тренажёр на время и один олимпиадный урок. Сердца и подсказки — как в бесплатном тарифе.')}</p>
                </div>
                {demoNote && <p className="note err" role="status">{demoNote}</p>}
                <h3 className="pro-sub">{tr('Олимпиадный урок')} <small className={left.lesson ? 'ok' : ''}>{tr(left.lesson ? '1 попытка' : 'завтра')}</small></h3>
                <button type="button" className="pro-demo-lesson" disabled={!left.lesson} onClick={tryLesson}>
                  <Tile name="grad" color="#f59e0b" size={44} />
                  <span><b>{olympiadLessons[0]?.title}</b><small>{`${olympiadLessons[0]?.questions?.length ?? 0} ${tr('вопр.')} · ${tr('задачи на рассуждение')}`}</small></span>
                  <Icon name="chevron" size={18} />
                </button>
                <h3 className="pro-sub">{tr('Тренажёр на время')} <small className={left.challenge ? 'ok' : ''}>{tr(left.challenge ? '1 попытка' : 'завтра')}</small></h3>
                <div className={left.challenge ? '' : 'pro-demo-off'}><ProChallengeList onStart={tryChallenge} /></div>
                {state && (
                  <>
                    <h3 className="pro-sub">{tr('Подробная статистика — на ваших данных')}</h3>
                    <div className="pro-demo-stats"><ProStats state={state} program={buildProgram(state)} goal={state.profile?.goal || 20} /></div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="pro-foot">
            {!pro && (
              <div className="plans">
                {['month', 'year'].map((p) => (
                  <button key={p} type="button" className={plan === p ? 'on' : ''} data-badge={p === 'year' ? tr('Выгодно') : undefined} onClick={() => setPlan(p)}>
                    <small>{p === 'year' ? tr('Год') : tr('Месяц')}</small>
                    <b>{price[p]}</b>
                    {p === 'year' && deal && <em>≈ {deal.perMonth} / {tr('мес')} · −{deal.save}%</em>}
                    {plan === p && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                  </button>
                ))}
              </div>
            )}
            {pro
              ? <>
                  {tab !== 'tests' && <button type="button" className="btn gold" onClick={() => setTab('tests')}>{tr('К тренажёрам')}</button>}
                  {(mode === 'demo' || mode === 'local') && <button type="button" className="pro-off" onClick={() => { setPro(false); close() }}>{tr('Отключить демо-Pro')}</button>}
                </>
              : <>
                  <button type="button" className="btn gold" disabled={busy || mode === null || (mode === 'off' && tab === 'demo')} onClick={() => (mode === 'off' ? setTab('demo') : buy(close))}>
                    {busy ? tr('Переходим к оплате…') : mode === 'off' ? tr(tab === 'demo' ? 'Оплата скоро' : 'Попробовать демо') : mode === 'demo' || mode === 'local' ? tr('Включить Pro для проверки') : tr('Начать готовиться')}
                  </button>
                  {err
                    ? <small className="note err" role="alert">{err}</small>
                    : <small className="note">{mode === 'live' ? tr('Оплата банковской картой через Freedom Pay. Данные карты мы не видим.') : mode === 'off' ? tr('Оплата ещё не подключена.') : tr('Демо: оплата не списывается. Pro можно отключить в любой момент.')}</small>}
                </>}
          </div>
        </div>
      )}
    </Sheet>
  )
}
