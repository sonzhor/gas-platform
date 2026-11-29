import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { Mascot } from './Mascot'
import SpeakButton from './SpeakButton'
import VoiceButton from './VoiceButton'
import { askAI, MAX_LEN } from '../lib/ai'
import { getToken } from '../lib/api'
import { tr, useLang } from '../lib/i18n'

const HINTS = [
  ['repeat', 'Какие темы мне повторить?'],
  ['map', 'Что изучить дальше?'],
  ['target', 'Составь задание по моим слабым темам'],
  ['bulb', 'Объясни, как работает климат'],
]
const TIP_KEY = 'gas-tip-shown'
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Подсказка Гаса у кнопки: одна за сессию, по данным ученика. Без давления и «не уходи».
const tipFor = (s) =>
  s.mistakes?.length ? { text: 'Разберём твои последние ошибки?', ask: 'Помоги разобрать мои последние ошибки' }
    : s.streak > 1 ? { text: 'Ты возвращаешься не первый день. Что изучим сегодня?', ask: 'Что изучить дальше?' }
      : { text: 'Привет! Спроси меня о любой теме по географии.', ask: null }

// Ответ появляется постепенно, как в живом разговоре. Нажатие показывает всё сразу.
function Typed({ text, onTick, onDone }) {
  const [n, setN] = useState(() => (calm() ? text.length : 0))
  useEffect(() => {
    if (n >= text.length) { onDone(); return }
    const step = Math.max(2, Math.ceil(text.length / 220))
    const t = setTimeout(() => setN((v) => v + step), 22)
    onTick()
    return () => clearTimeout(t)
  }, [n])
  return <span onClick={() => setN(text.length)}>{text.slice(0, n)}{n < text.length && <i className="ai-caret" />}</span>
}

export default function GASAI({ state }) {
  useLang()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState([]) // только текущий диалог, в памяти
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [typing, setTyping] = useState(-1) // номер сообщения, которое сейчас «печатается»
  const [err, setErr] = useState(null)
  const [tip, setTip] = useState(null)
  const end = useRef(null), box = useRef(null), ctl = useRef(null)
  const guest = !getToken()
  const mood = busy ? 'think' : typing >= 0 ? 'talk' : err ? 'oops' : 'happy'
  // Прокручиваем только ленту чата. scrollIntoView двигал бы и саму страницу под окном.
  const log = useRef(null)
  const scroll = (behavior = 'smooth') => { const l = log.current; if (l) l.scrollTo({ top: l.scrollHeight, behavior }) }

  useEffect(() => { if (open) scroll() }, [msgs, busy, err, open])
  useEffect(() => { if (open) { setTip(null); !matchMedia('(max-width: 520px)').matches && setTimeout(() => box.current?.focus({ preventScroll: true }), 250) } }, [open])
  useEffect(() => { const k = (e) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  useEffect(() => () => ctl.current?.abort(), [])
  useEffect(() => {
    if (guest || sessionStorage.getItem(TIP_KEY)) return
    let hide
    const show = setTimeout(() => {
      sessionStorage.setItem(TIP_KEY, '1')
      setTip(tipFor(state))
      hide = setTimeout(() => setTip(null), 9000)
    }, 3500)
    return () => { clearTimeout(show); clearTimeout(hide) }
  }, [])

  const send = async (raw) => {
    const content = (raw ?? text).trim().slice(0, MAX_LEN)
    if (!content || busy) return
    const next = [...msgs, { role: 'user', content }]
    setMsgs(next); setText(''); setErr(null); setBusy(true); setTyping(-1)
    ctl.current = new AbortController()
    try {
      const reply = await askAI(next, state, ctl.current.signal)
      setTyping(next.length)
      setMsgs([...next, { role: 'assistant', content: reply }])
    } catch (e) {
      if (e?.name !== 'AbortError') setErr({ text: e.message || 'Не удалось получить ответ.', content })
    } finally { setBusy(false) }
  }
  // Другие экраны («Планета знаний») открывают чат с готовым вопросом: событие gas:ask
  const external = useRef(null)
  external.current = (question) => { setOpen(true); send(question) }
  useEffect(() => {
    const on = (e) => external.current(e.detail)
    addEventListener('gas:ask', on)
    return () => removeEventListener('gas:ask', on)
  }, [])
  const retry = () =>{ const c = err?.content; setMsgs((m) => m.slice(0, -1)); setErr(null); setTimeout(() => send(c), 0) }
  const clear = () => { ctl.current?.abort(); setMsgs([]); setErr(null); setBusy(false); setTyping(-1) }
  const openTip = () => { const ask = tip?.ask; setTip(null); setOpen(true); if (ask) send(tr(ask)) }

  return (
    <>
      {tip && !open && (
        <div className="ai-tip">
          <button type="button" className="ai-tip-go" onClick={openTip}>{tr(tip.text)}</button>
          <button type="button" className="ai-tip-x" onClick={() => setTip(null)} aria-label="Закрыть"><Icon name="x" size={14} /></button>
        </div>
      )}
      <button className={`ai-fab ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-label={open ? 'Свернуть GAS AI' : 'Открыть GAS AI'} aria-expanded={open}>
        <span className="ai-fab-face"><Mascot mood={tip ? 'wave' : 'happy'} size={40} anim={false} /></span>
        <span className="ai-fab-x"><Icon name="x" size={22} /></span>
        <span className="ai-fab-badge">AI</span>
      </button>
      <div className={`ai-back ${open ? 'open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <section className={`ai-win ${open ? 'open' : ''}`} role="dialog" aria-label="GAS AI" aria-hidden={!open}>
        <header className="ai-head">
          <span className="ai-grab" aria-hidden="true" />
          <span className="ai-face">{open && <Mascot mood={mood} size={44} />}</span>
          <div><b>Гас</b><small className={busy || typing >= 0 ? 'live' : ''}>{busy ? tr('думает…') : typing >= 0 ? tr('отвечает…') : tr('ИИ-помощник по географии · DEMO')}</small></div>
          {msgs.length > 0 && <button className="ai-ic" onClick={clear} aria-label="Новый диалог"><Icon name="redo" size={18} /></button>}
          <button className="ai-ic" onClick={() => setOpen(false)} aria-label="Свернуть"><Icon name="chevron" size={18} style={{ transform: 'rotate(90deg)' }} /></button>
        </header>
        <div className="ai-log" aria-live="polite" ref={log}>
          {!msgs.length && (
            <div className="ai-hello">
              {open && <Mascot mood="wave" size={104} />}
              <h3>{tr('Привет! Я Гас')}</h3>
              <p>{tr('Объясню тему, проверю твой ответ или придумаю задание. С чего начнём?')}</p>
              {guest && <small>Войдите в аккаунт, чтобы пользоваться чатом.</small>}
              <div className="ai-hints">{HINTS.map(([icon, h]) => <button key={h} onClick={() => send(tr(h))} disabled={guest}><Icon name={icon} size={18} /><span>{tr(h)}</span></button>)}</div>
            </div>
          )}
          {msgs.map((m, i) => (m.role === 'user'
            ? <div key={i} className="ai-msg me" translate="no">{m.content}</div>
            : (
              <div key={i} className="ai-row">
                <Mascot mood="happy" size={28} anim={false} />
                <div className="ai-msg bot" translate="no">{i === typing ? <Typed text={m.content} onTick={() => scroll('auto')} onDone={() => setTyping(-1)} /> : m.content}
                  {open && i !== typing && <SpeakButton text={m.content} />}</div>
              </div>
            )))}
          {busy && <div className="ai-row"><Mascot mood="think" size={28} anim={false} /><div className="ai-msg bot ai-typing" aria-label="Гас печатает"><i /><i /><i /></div></div>}
          {err && (
            <div className="ai-err" role="alert">
              <span>{err.text}</span>
              {err.content && <button onClick={retry}>Повторить</button>}
            </div>
          )}
          <div ref={end} />
        </div>
        <form className="ai-in" onSubmit={(e) => { e.preventDefault(); send() }}>
          <textarea ref={box} rows={1} value={text} maxLength={MAX_LEN} placeholder="Спросите про географию…" disabled={guest}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
          {!text.trim() && !guest && <VoiceButton disabled={busy} onText={(t) => send(t)} onError={(m) => setErr({ text: m })} />}
          <button type="submit" disabled={busy || guest || !text.trim()} aria-label="Отправить">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          </button>
        </form>
        <p className="ai-note">{tr('Гас — это ИИ и может ошибаться. Имя и почту из профиля мы не передаём.')} {tr('Озвучка и голосовые сообщения обрабатываются сервисом голоса.')}</p>
      </section>
    </>
  )
}
