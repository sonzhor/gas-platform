import { useEffect, useState } from 'react'
import { viaServer } from '../lib/api'
import { accountAuthInfo, changeEmail, changeUsername, checkUsername, emailOf, exportData, linkGoogle, unlinkGoogle, usernameOf } from '../lib/auth'
import SecuritySheet from './Security'
import GoogleButton from './GoogleButton'
import { Icon } from './Icon'
import { Confirm, Sheet } from './ui'
import { tr, useLang } from '../lib/i18n'
import '../styles/account.css'

const NAME = /^[a-z0-9_]{3,20}$/, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const fmtDate = (t) => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '')

// Подтверждение действия: паролем, а у аккаунта без пароля (создан через Google) — свежим входом через Google
function Confirmer({ info, busy, password, setPassword, onGoogle }) {
  if (info.hasPassword) return (
    <label className="acc-field">{tr('Пароль для подтверждения')}
      <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
    </label>
  )
  return info.googleEnabled
    ? <><p className="text">{tr('Подтвердите, что это вы, кнопкой Google.')}</p><GoogleButton disabled={busy} onCredential={onGoogle} /></>
    : <p className="text">{tr('Вход через Google сейчас недоступен на сервере.')}</p>
}

// Окно изменения логина или email
function EditSheet({ kind, info, onDone, onClose, notify }) {
  useLang()
  const [value, setValue] = useState(kind === 'username' ? info.username : info.email)
  const [password, setPassword] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const [avail, setAvail] = useState(null)
  const v = value.trim().toLowerCase()
  useEffect(() => { // логин проверяем на лету
    if (kind !== 'username' || v === info.username) return setAvail(null)
    if (!NAME.test(v)) return setAvail({ ok: false, text: tr('3–20 символов: латиница, цифры, «_»') })
    setAvail({ ok: null, text: tr('Проверяем…') })
    const t = setTimeout(() => checkUsername(v).then((r) => setAvail({ ok: r.available, text: r.available ? tr('Логин свободен') : r.reason })).catch(() => setAvail(null)), 400)
    return () => clearTimeout(t)
  }, [v])
  const save = async (credential) => {
    setErr('')
    if (kind === 'username' && avail?.ok !== true) return setErr(avail?.text || tr('Придумайте новый логин.'))
    if (kind === 'email' && !EMAIL.test(v)) return setErr(tr('Введите корректный email.'))
    setBusy(true)
    try {
      const u = kind === 'username' ? await changeUsername(v, password, credential) : await changeEmail(v, password, credential)
      notify(tr(kind === 'username' ? 'Логин изменён' : 'Email изменён'), 'check'); onDone(u)
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <Sheet onClose={onClose}>
      {(close) => (
        <form className="form acc-sheet" onSubmit={(e) => { e.preventDefault(); save() }}>
          <h1>{tr(kind === 'username' ? 'Изменить логин' : 'Изменить email')}</h1>
          <p className="text">{tr(kind === 'username' ? 'По логину вас находят друзья. Старый логин освободится.' : 'Email используется для входа. Код восстановления остаётся прежним.')}</p>
          <label className="acc-field">{tr(kind === 'username' ? 'Новый логин' : 'Новый email')}
            <input value={value} onChange={(e) => setValue(e.target.value)} autoCapitalize="none" spellCheck="false" autoFocus
              type={kind === 'email' ? 'email' : 'text'} maxLength={kind === 'username' ? 20 : 255} autoComplete={kind === 'email' ? 'email' : 'username'} />
            {avail && <small className={`hintline ${avail.ok === true ? 'ok' : avail.ok === false ? 'bad' : ''}`}>{avail.text}</small>}
          </label>
          <Confirmer info={info} busy={busy} password={password} setPassword={setPassword} onGoogle={(c) => save(c)} />
          {err && <p className="error" role="alert">{err}</p>}
          {info.hasPassword && <button className="btn" disabled={busy || !password}>{busy ? tr('Сохраняем…') : tr('Сохранить')}</button>}
          <button type="button" className="btn ghost" onClick={close}>{tr('Отмена')}</button>
        </form>
      )}
    </Sheet>
  )
}

// Привязка или отвязка Google
function GoogleSheet({ info, onDone, onClose, notify }) {
  useLang()
  const linked = !!info.google
  const [password, setPassword] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const run = async (fn) => { setErr(''); setBusy(true); try { await fn() } catch (e) { setErr(e.message) } setBusy(false) }
  return (
    <Sheet onClose={onClose}>
      {(close) => (
        <div className="form acc-sheet">
          <h1>{tr(linked ? 'Отвязать Google' : 'Привязать Google')}</h1>
          {linked && !info.hasPassword ? (
            <p className="text">{tr('Это единственный способ входа. Сначала задайте пароль в разделе «Пароль», потом Google можно будет отвязать.')}</p>
          ) : (
            <>
              <p className="text">{tr(linked ? 'Входить через Google станет нельзя — только по email или логину и паролю.' : 'Можно будет входить одной кнопкой Google. Введите пароль и выберите Google-аккаунт.')}</p>
              {linked && <p className="acc-chip"><Icon name="globe" size={14} />{info.google}</p>}
              <label className="acc-field">{tr('Ваш пароль')}
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              </label>
              {err && <p className="error" role="alert">{err}</p>}
              {linked
                ? <button className="btn danger" disabled={busy || !password} onClick={() => run(async () => { await unlinkGoogle(password); notify(tr('Google отвязан'), 'check'); onDone({ google: null }) })}>{tr('Отвязать')}</button>
                : info.googleEnabled
                  ? <GoogleButton disabled={busy || !password} onCredential={(c) => run(async () => { if (!password) throw new Error(tr('Сначала введите пароль.')); const r = await linkGoogle(c, password); notify(tr('Google привязан'), 'check'); onDone({ google: r.google }) })} />
                  : <p className="text">{tr('Вход через Google сейчас недоступен на сервере.')}</p>}
            </>
          )}
          <button type="button" className="btn ghost" onClick={close}>{tr('Закрыть')}</button>
        </div>
      )}
    </Sheet>
  )
}

const Row = ({ icon, title, sub, onClick, danger, right }) => (
  <button type="button" className={`acc-row ${danger ? 'danger' : ''}`} onClick={onClick}>
    <span className="acc-ico"><Icon name={icon} size={18} /></span>
    <span className="acc-txt"><b>{title}</b>{sub && <small>{sub}</small>}</span>
    {right ?? <Icon name="chevron" size={18} />}
  </button>
)

/** Центр управления аккаунтом в настройках. Каждое действие работает через сервер и подтверждается. */
export default function AccountCenter({ uid, state, openPro, onLogout, onDelete, notify }) {
  useLang()
  const server = viaServer()
  const [info, setInfo] = useState(null), [err, setErr] = useState('')
  const [sheet, setSheet] = useState(null) // username | email | google | password | code | devices | delete
  const [ask, setAsk] = useState(null)
  useEffect(() => { if (server) accountAuthInfo().then(setInfo).catch((e) => setErr(e.message)) }, [])
  const patch = (u) => { setInfo((x) => ({ ...x, ...u })); setSheet(null) }
  const { profile } = state
  const username = info?.username ?? usernameOf(uid), email = info?.email ?? emailOf(uid)
  const proUntil = state.proUntil ? fmtDate(state.proUntil) : null
  const logoutAsk = () => setAsk({ title: tr('Выйти из аккаунта?'), text: tr(server ? 'Прогресс сохранён на сервере. Войти снова можно по email или логину.' : 'Прогресс остаётся в этом браузере.'), ok: tr('Выйти'), danger: true, mood: 'wave', onOk: onLogout })

  return (
    <div className="acc">
      <section className="acc-hero">
        <span className="acc-av">{(profile.name || username || '?').trim()[0]?.toUpperCase()}</span>
        <div className="acc-who">
          <b>{profile.name || tr('Без имени')}</b>
          <small>{username ? `@${username}` : tr('локальный аккаунт')}</small>
          {email && <small>{email}</small>}
        </div>
        {info && (
          <div className="acc-meta">
            {info.createdAt && <span><Icon name="calendar" size={14} />{`${tr('С нами с')} ${fmtDate(info.createdAt)}`}</span>}
            <span><Icon name="key" size={14} />{[info.hasPassword && tr('Пароль'), info.google && 'Google'].filter(Boolean).join(' · ')}</span>
          </div>
        )}
      </section>

      <section className={`acc-pro ${state.pro ? 'on' : ''}`}>
        <span className="acc-ico"><Icon name="crown" size={18} /></span>
        <span className="acc-txt">
          <b>{state.pro ? 'GAS Pro' : tr('Бесплатный тариф')}</b>
          <small>{state.pro ? (proUntil ? `${tr('Активен до')} ${proUntil}` : tr('Активен')) : tr('Безлимитные сердца и углублённый модуль — в GAS Pro')}</small>
        </span>
        <button type="button" className="btn small" onClick={openPro}>{tr(state.pro ? 'Подробнее' : 'Посмотреть')}</button>
      </section>

      {!server && <p className="settings-hint">{tr('Аккаунт хранится только в этом браузере. Управление входом доступно при работе с сервером.')}</p>}
      {server && err && <p className="error" role="alert">{err}</p>}
      {server && !info && !err && <div className="card skeleton" style={{ height: 180 }} />}

      {server && info && (
        <>
          <h3 className="settings-section">{tr('Вход')}</h3>
          <div className="card group acc-group">
            <Row icon="user" title={tr('Логин')} sub={`@${info.username}`} onClick={() => setSheet('username')} />
            <Row icon="edit" title="Email" sub={info.email} onClick={() => setSheet('email')} />
            <Row icon="lock" title={tr(info.hasPassword ? 'Пароль' : 'Задать пароль')} sub={tr(info.hasPassword ? 'Сменить пароль' : 'Запасной способ входа')} onClick={() => setSheet('password')} />
            <Row icon="globe" title="Google" sub={info.google ? `${tr('Привязан')}: ${info.google}` : tr('Не привязан')} onClick={() => setSheet('google')} />
          </div>
          <h3 className="settings-section">{tr('Безопасность')}</h3>
          <div className="card group acc-group">
            <Row icon="key" title={tr('Код восстановления')} sub={tr(info.hasPassword ? 'Выпустить новый, если старый потерян' : 'Нужен после того, как зададите пароль')} onClick={() => setSheet('code')} />
            <Row icon="monitor" title={tr('Устройства и сессии')} sub={tr('Где выполнен вход, выйти на других')} onClick={() => setSheet('devices')} />
          </div>
          <h3 className="settings-section">{tr('Данные')}</h3>
          <div className="card group acc-group">
            <Row icon="download" title={tr('Скачать мои данные')} sub={tr('Файл JSON: профиль, прогресс, друзья')} onClick={() => exportData().catch((e) => notify(e.message, 'alert'))} />
            <Row icon="trash" title={tr('Удалить аккаунт')} sub={tr('Навсегда, с подтверждением')} danger onClick={() => setSheet('delete')} />
          </div>
        </>
      )}

      <button type="button" className="btn ghost acc-out" onClick={logoutAsk}><Icon name="out" size={18} />{tr('Выйти из аккаунта')}</button>

      {(sheet === 'username' || sheet === 'email') && <EditSheet kind={sheet} info={info} onDone={patch} onClose={() => setSheet(null)} notify={notify} />}
      {sheet === 'google' && <GoogleSheet info={info} onDone={patch} onClose={() => setSheet(null)} notify={notify} />}
      {['password', 'code', 'devices', 'delete'].includes(sheet) && (
        <SecuritySheet kind={sheet} uid={uid} notify={notify} onLoggedOut={onLogout}
          onClose={() => { setSheet(null); accountAuthInfo().then(setInfo).catch(() => {}) }}
          onDeleted={() => { setSheet(null); onDelete() }} />
      )}
      {ask && <Confirm {...ask} onClose={() => setAsk(null)} />}
    </div>
  )
}
