import { useEffect, useState } from 'react'
import { isOnline } from '../lib/api'
import { checkUsername, googleLink, googleRegister, googleSignIn, hasGuestProgress, hasLocalAccounts, login, recover, register } from '../lib/auth'
import { getTheme, setTheme } from '../lib/theme'
import { tr, useLang } from '../lib/i18n'
import { randomAv } from './AvatarArt'
import { Mascot } from './Mascot'
import { Wordmark } from './Wordmark'
import { LangPick } from './LangPick'
import { Icon, Tile } from './Icon'
import GoogleButton from './GoogleButton'

const NEXT = { auto: 'light', light: 'dark', dark: 'auto' }, ICON = { auto: 'sparkles', light: 'sun', dark: 'moon' }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, NAME = /^[a-zA-Z0-9_]{3,20}$/
const LABELS = ['Слишком короткий', 'Слабый', 'Средний', 'Хороший', 'Отличный']
// Черновик формы переживает перезагрузку вкладки. Пароль и код восстановления не сохраняются никогда.
const DRAFT = 'gas-auth-draft'
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT) || 'null') } catch { return null } }
const saveDraft = (d) => { try { sessionStorage.setItem(DRAFT, JSON.stringify(d)) } catch { /* приватный режим */ } }
export const clearDraft = () => { try { sessionStorage.removeItem(DRAFT) } catch { /* ок */ } }
// XXXX-XXXX-XXXX: заглавные латинские буквы и цифры, дефисы ставятся сами
const fmtCode = (v) => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12).replace(/(.{4})(?=.)/g, '$1-')
const strength = (p) => (p.length < 8 ? 0 : Math.min(4, 1 + (p.length >= 12) + (/[a-zа-я]/.test(p) && /[A-ZА-Я]/.test(p)) + (/\d/.test(p) && /[^\wа-яА-Я\s]|_/.test(p))))

const Field = ({ label, icon = 'mail', status, hint, children }) => (
  <label className="au-field">{label}
    <span className="au-in">
      <span className="au-ico"><Icon name={icon} /></span>
      {children}
      {status && <span className={`au-st ${status}`} aria-hidden="true">{status === 'ok' ? <Icon name="check" size={16} /> : status === 'bad' ? <Icon name="x" size={16} /> : <span className="au-spin" />}</span>}
    </span>
    {hint && <small className={`hintline ${hint.ok === true ? 'ok' : hint.ok === false ? 'bad' : ''}`}>{hint.text}</small>}
  </label>
)

const Password = ({ label, value, onChange, autoComplete, meter, placeholder = 'Минимум 8 символов' }) => {
  const [show, setShow] = useState(false), s = strength(value)
  return (
    <label className="au-field">{label}
      <span className="au-in pass">
        <span className="au-ico"><Icon name="lock" /></span>
        <input type={show ? 'text' : 'password'} required value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} enterKeyHint="go" placeholder={placeholder} />
        <button type="button" className="eye" onClick={() => setShow(!show)} aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}><Icon name={show ? 'eyeoff' : 'eye'} size={18} /></button>
      </span>
      {meter && value && (
        <span className={`meter s${s}`} aria-label={LABELS[s]}>
          <span>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= s ? 'on' : ''} />)}</span>
          {value.length < 8 && <small>{LABELS[0]}</small>}
        </span>
      )}
    </label>
  )
}

// Код восстановления: показывается один раз; без него пароль не вернуть (почты в проекте нет)
function RecoveryCode({ code, onDone }) {
  const [saved, setSaved] = useState(false), [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch {} }
  const download = () => {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([`GAS — код восстановления доступа\n\n${code}\n\nХраните в надёжном месте. Код одноразовый: после использования выдаётся новый.\n`], { type: 'text/plain' })), download: 'gas-recovery-code.txt' })
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="app auth">
      <div className="logo"><Tile name="key" color="#f59e0b" size={80} /></div>
      <h1>Сохраните код восстановления</h1>
      <p className="text">Если забудете пароль, только этот код вернёт доступ к аккаунту. Мы не храним его в открытом виде и больше не покажем.</p>
      <div className="code" aria-label="Код восстановления">{code}</div>
      <div className="duo">
        <button className="btn ghost" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={16} /> {copied ? 'Скопировано' : 'Копировать'}</button>
        <button className="btn ghost" onClick={download}><Icon name="download" size={16} /> Скачать</button>
      </div>
      <label className="check"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> Я сохранил(а) код в надёжном месте</label>
      <button className="btn" disabled={!saved} onClick={onDone}>Продолжить</button>
    </div>
  )
}

// Email из Google уже зарегистрирован с паролем. Почту мы не подтверждаем, поэтому привязать Google можно только по паролю этого аккаунта
function GoogleLink({ g, onAuth, onBack }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const send = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { onAuth(await googleLink(g.ticket, pw)) } catch (x) { setErr(x.message); if (/истекло/.test(x.message)) onBack() }
    setBusy(false)
  }
  return (
    <div className="app auth au">
      <LangPick className="corner-l" />
      <div className="au-brand">
        <div className="logo"><Mascot mood="think" size={72} /></div>
        <h1 className="wordmark"><Wordmark height={34} /></h1>
      </div>
      <div className="au-head">
        <h2>Аккаунт уже есть</h2>
        <p className="text">Адрес <b>{g.email}</b> уже зарегистрирован. Введите пароль от этого аккаунта, чтобы привязать к нему вход через Google.</p>
      </div>
      <form onSubmit={send} className="form au-form">
        <Password label="Пароль" value={pw} onChange={setPw} autoComplete="current-password" placeholder="Ваш пароль" />
        {err && <p className="error au-err" role="alert" key={err}><Icon name="x" size={14} />{err}</p>}
        <button className="btn" disabled={busy}>{busy ? <><span className="au-spin on-btn" />Подождите…</> : 'Привязать и войти'}</button>
        <button type="button" className="link" onClick={onBack}>← Назад</button>
      </form>
    </div>
  )
}

function Steps({ step }) {
  return (
    <div className="au-steps" aria-label={`${tr('Шаг')} ${step} / 2`}>
      {[['Аккаунт', 1], ['Профиль', 2]].map(([t, i]) => (
        <span key={i} className={i < step ? 'done' : i === step ? 'on' : ''}>
          <i>{i < step ? <Icon name="check" size={12} /> : i}</i>{tr(t)}
        </span>
      ))}
    </div>
  )
}

export default function Auth({ onAuth: done0, onTry }) {
  useLang()
  const server = isOnline()
  const [played] = useState(hasGuestProgress)
  const [carry, setCarry] = useState(false)
  const draft = readDraft()
  const [mode, setMode] = useState(draft?.mode ?? 'register') // register | login | recover
  const [step, setStep] = useState(1) // пароль не сохраняется, поэтому после перезагрузки начинаем с шага 1 (имя и логин уже заполнены)
  const [f, setF] = useState({ name: '', username: '', email: '', password: '', code: '', avatar: randomAv(), goal: 30, ...(draft?.f ?? {}) })
  const [touched, setTouched] = useState(false) // email проверяем после ухода из поля, а не на каждой букве
  const onAuth = (id) => { clearDraft(); done0(id) }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [theme, setT] = useState(getTheme)
  const [avail, setAvail] = useState(null) // { ok, text }
  const [done, setDone] = useState(null) // { id, code } — показать код восстановления
  const [g, setG] = useState(null) // ответ сервера после входа через Google: { status: 'new' | 'link', ticket, email, name, username }
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const field = (k) => ({ value: f[k], onChange: (e) => set(k)(e.target.value) })
  const signup = mode === 'register'
  const cycle = () => { const t = NEXT[theme]; setTheme(t); setT(t) }
  const go = (m) => { setMode(m); setCarry(false); setStep(1); setError(''); setG(null); setTouched(false) }

  useEffect(() => {
    const { name, username, email, avatar, goal } = f
    saveDraft({ mode, f: { name, username, email, avatar, goal } })
  }, [mode, step, f.name, f.username, f.email, f.avatar, f.goal])

  // проверка логина «на лету»
  useEffect(() => {
    const u = f.username.trim()
    if (!server || !signup || !u) return setAvail(null)
    if (!NAME.test(u)) return setAvail({ ok: false, text: '3–20 символов: латиница, цифры, «_»' })
    setAvail({ ok: null, text: 'Проверяем…' })
    let active = true
    const t = setTimeout(async () => {
      try {
        const r = await checkUsername(u.toLowerCase())
        if (active) setAvail({ ok: r.available, text: r.available ? 'Логин свободен' : r.reason })
      } catch { if (active) setAvail(null) }
    }, 400)
    return () => { active = false; clearTimeout(t) }
  }, [f.username, mode])

  const onGoogle = async (credential) => {
    setError(''); setBusy(true)
    try {
      const r = await googleSignIn(credential)
      if (r.status === 'ok') return onAuth(r.id)
      if (r.status === 'new') { setG(r); setF((x) => ({ ...x, name: (r.name || '').slice(0, 30), username: r.username || '' })); setMode('register'); setStep(2) } // осталось выбрать логин
      else setG(r) // link: нужен пароль
    } catch (err) { setError(err.message) }
    setBusy(false)
  }

  const submit = async (e) => {
    e.preventDefault(); setError('')
    if (signup && step === 1) { // шаг 1: аккаунт (почта и пароль) → шаг 2: профиль
      if (!EMAIL.test(f.email.trim())) return setError('Введите корректный email.')
      if (strength(f.password) === 0) return setError('Пароль должен быть не короче 8 символов.')
      return setStep(2)
    }
    if (signup) {
      if (f.name.trim().length < 2) return setError('Введите имя — минимум 2 символа.')
      if (server && !avail?.ok) return setError(avail?.text || 'Придумайте логин.')
    }
    setBusy(true)
    try {
      if (signup) {
        const r = g ? await googleRegister({ ticket: g.ticket, username: f.username.trim().toLowerCase(), name: f.name, avatar: f.avatar, goal: f.goal, theme, carry }) : await register({ ...f, theme, carry })
        if (r.recoveryCode) setDone({ id: r.id, code: r.recoveryCode })
        else onAuth(r.id)
      } else if (mode === 'recover') {
        if (f.code.length !== 14) throw new Error('Код состоит из 12 знаков: XXXX-XXXX-XXXX.')
        const r = await recover(f.email.trim(), f.code, f.password)
        setDone({ id: r.id, code: r.recoveryCode })
      } else onAuth(await login(f.email, f.password))
    } catch (err) {
      setError(err.message)
      if (g && /истекло/.test(err.message)) { setG(null); setStep(1) } // билет Google сгорел — начать заново
    }
    setBusy(false)
  }

  if (done) return <RecoveryCode code={done.code} onDone={() => onAuth(done.id)} />
  if (g?.status === 'link') return <GoogleLink g={g} onAuth={onAuth} onBack={() => { setG(null); setError('') }} />
  const idLabel = signup || !server ? 'Email' : 'Email или логин'

  const step2 = signup && step === 2
  const title = mode === 'recover' ? 'Восстановление доступа' : step2 ? 'Почти готово' : signup ? 'Создайте аккаунт' : 'С возвращением!'
  const lead = mode === 'recover' ? 'Введите код восстановления. Его можно создать в профиле: Безопасность → Код восстановления.'
    : step2 ? 'Как вас зовут и как вас найдут друзья.' : signup ? 'География за 5 минут в день: уроки, игры на глобусе и друзья.' : 'Войдите, чтобы продолжить с того места, где остановились.'

  return (
    <div className="au-view">
      <div className="app auth au">
        <LangPick className="corner-l" />
        <button type="button" title={tr('Тема оформления')} className="icon corner" onClick={cycle} aria-label={`Тема: ${theme}`}><Icon name={ICON[theme]} size={18} /></button>
        <div className="au-brand">
          <div className="logo"><Mascot mood={mode === 'recover' ? 'think' : step2 ? 'cheer' : 'wave'} className="au-gas" coverEyes size={72} /></div>
          <h1 className="wordmark"><Wordmark height={34} /></h1>
          {mode !== 'recover' && !step2 && (
            <p className="au-tagline">
              {tr('География за 5 минут в день')}
            </p>
          )}
        </div>

        {mode !== 'recover' && !step2 && (
          <div className={`tabs au-tabs ${signup ? '' : 'second'}`} role="tablist">
            <button role="tab" aria-selected={signup} className={signup ? 'on' : ''} onClick={() => go('register')}>Регистрация</button>
            <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => go('login')}>Вход</button>
          </div>
        )}

        {(step2 || mode === 'recover') && (
          <div className="au-head" key={`${mode}${step}`}>
            <h2>{title}</h2>
            {mode === 'recover' && <p className="text">{lead}</p>}
            {g && step2 && <p className="text">{g.email}</p>}
          </div>
        )}

        {signup && <Steps step={step} />}
        <form onSubmit={submit} className="form au-form" key={`f${mode}${step}`}>
          {step2 && (
            <button type="button" className="au-back" onClick={() => { setStep(1); setError(''); setG(null) }}>
              <Icon name="back" size={16} />Назад
            </button>
          )}

          {mode !== 'recover' && !step2 && (
            <Field label={idLabel} hint={signup && touched && f.email.trim() && !EMAIL.test(f.email.trim()) ? { ok: false, text: 'Похоже, в адресе ошибка: проверьте «@» и домен' } : null}>
              <input type={signup || !server ? 'email' : 'text'} required {...field('email')} onBlur={() => setTouched(true)} autoComplete={signup ? 'email' : 'username'} inputMode="email" autoCapitalize="none" enterKeyHint="next" placeholder={signup ? 'name@mail.com' : server ? 'name@mail.com или логин' : 'name@mail.com'} />
            </Field>
          )}
          {mode === 'recover' && (
            <>
              <Field label={server ? 'Email или логин' : 'Email'}>
                <input type="text" required {...field('email')} autoComplete="username" autoCapitalize="none" autoFocus placeholder="name@mail.com" />
              </Field>
              <Field label="Код восстановления" icon="key" hint={{ ok: f.code.length === 14 ? true : null, text: f.code.length === 14 ? 'Формат верный' : '12 знаков, например AB3D-7KQ2-M9XZ' }}>
                <input required value={f.code} onChange={(e) => set('code')(fmtCode(e.target.value))} autoCapitalize="characters" autoComplete="one-time-code" spellCheck="false" inputMode="text" maxLength="14" placeholder="XXXX-XXXX-XXXX" className="au-code" />
              </Field>
            </>
          )}

          {step2 && (
            <>
              <Field label="Имя" icon="user">
                <input {...field('name')} autoComplete="name" maxLength="30" autoFocus enterKeyHint="next" placeholder="Как вас зовут?" />
              </Field>
              {server && (
                <Field label="Логин" icon="user" status={avail ? (avail.ok === true ? 'ok' : avail.ok === false ? 'bad' : 'wait') : null} hint={avail && avail.ok !== true ? { ok: avail.ok, text: avail.text } : null}>
                  <input {...field('username')} autoComplete="username" autoCapitalize="none" maxLength="20" placeholder="geo_fan" />
                </Field>
              )}
            </>
          )}

          {!step2 && <Password label={mode === 'recover' ? 'Новый пароль' : 'Пароль'} value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} meter={mode !== 'login'} placeholder={mode === 'login' ? 'Ваш пароль' : undefined} />}

          {mode === 'login' && server && <div className="au-forgot"><button type="button" className="link" onClick={() => go('recover')}>Забыли пароль?</button></div>}

          {played && step2 && <label className="au-carry"><input type="checkbox" checked={carry} onChange={(e) => setCarry(e.target.checked)} />Перенести гостевой прогресс с этого устройства</label>}
          {error && <p className="error au-err" role="alert" key={error}><Icon name="x" size={14} />{error}</p>}
          <button className="btn" disabled={busy}>{busy ? <><span className="au-spin on-btn" />Подождите…</> : <>{signup ? (step2 ? 'Создать аккаунт' : 'Продолжить') : mode === 'recover' ? 'Сменить пароль и войти' : 'Войти'}<Icon name="forward" /></>}</button>
          {mode === 'recover' && <button type="button" className="link" onClick={() => go('login')}>← Назад ко входу</button>}
        </form>

        {server && mode !== 'recover' && !step2 && <GoogleButton onCredential={onGoogle} divider disabled={busy} />}

        {!step2 && mode !== 'recover' && (
          <button type="button" className="au-trial" disabled={busy} onClick={onTry}>
            <Icon name="compass" size={24} />
            <span>{tr(played ? 'Продолжить как гость' : 'Попробовать урок')}<small>{tr(played ? 'Прогресс сохранён в этом браузере' : 'Без регистрации')}</small></span>
            <Icon name="chevron" />
          </button>
        )}
        {server && hasLocalAccounts() && signup && !step2 && <p className="info">Раньше пользовались без сервера? Зарегистрируйтесь с тем же email — прогресс перенесётся.</p>}
        {!server && <small className="note">Локальный режим. Аккаунт хранится в этом браузере.</small>}
      </div>
    </div>
  )
}
