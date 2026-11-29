import { useEffect, useState } from 'react'
import { accountAuthInfo, changePassword, deleteAccount, exportData, listSessions, logoutAll, newRecoveryCode, revokeOthers, revokeSession } from '../lib/auth'
import GoogleButton from './GoogleButton'
import { Icon } from './Icon'
import { Sheet } from './ui'

const Pass = ({ label, value, onChange, auto = 'current-password' }) => (
  <label>{label}<input type="password" required value={value} onChange={(e) => onChange(e.target.value)} autoComplete={auto} /></label>
)

// Окна безопасности аккаунта: kind = password | code | devices | delete
export default function SecuritySheet({ kind, uid, onClose, onDeleted, onLoggedOut, notify }) {
  const [sure, setSure] = useState(false) // второе нажатие подтверждает «выйти везде»
  const [a, setA] = useState(''), [b, setB] = useState('')
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const [code, setCode] = useState(null), [sessions, setSessions] = useState(null)
  const [info, setInfo] = useState(null) // { hasPassword, googleEnabled } — у аккаунта из Google пароля нет
  useEffect(() => {
    if (kind === 'devices') listSessions().then(setSessions).catch((e) => setErr(e.message))
    else accountAuthInfo().then(setInfo).catch(() => setInfo({ hasPassword: true, googleEnabled: false })) // без сервера (демо) — обычный аккаунт с паролем
  }, [])
  const noPw = info && !info.hasPassword

  const run = (fn, close) => async (e) => {
    e?.preventDefault(); setErr(''); setBusy(true)
    try { await fn(close) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const copy = async () => { try { await navigator.clipboard.writeText(code); notify('Код скопирован', 'check') } catch {} }
  // Аккаунт без пароля подтверждает действие свежим входом через Google (вместо пароля)
  const viaGoogle = (fn) => (credential) => run(() => fn(credential))()
  const gOnly = (note) => (info.googleEnabled
    ? <><p className="text">{note}</p>{err && <p className="error" role="alert">{err}</p>}</>
    : <p className="text">Вход через Google сейчас недоступен на сервере. Обратитесь к администратору.</p>)
  const codeView = (title, text, close) => (
    <div className="form">
      <h1>{title}</h1>
      <p className="text">{text}</p>
      <div className="code">{code}</div>
      <button className="btn ghost" onClick={copy}><Icon name="copy" size={16} /> Копировать</button>
      <button className="btn" onClick={close}>Готово</button>
    </div>
  )

  return (
    <Sheet onClose={onClose}>
      {(close) => (
        <>
          {kind !== 'devices' && !info && <div className="card skeleton" style={{ height: 140 }} />}

          {kind === 'password' && info && (noPw ? (code ? codeView('Пароль задан', 'Теперь можно входить и по паролю. Сохраните код восстановления — он показывается один раз и нужен, если пароль забудется.', close) : (
            <div className="form">
              <h1>Задать пароль</h1>
              <p className="text">Сейчас вы входите через Google. Пароль — запасной способ входа: он пригодится, если Google будет недоступен.</p>
              <Pass label="Новый пароль (от 8 символов)" value={b} onChange={setB} auto="new-password" />
              {gOnly('Введите пароль и подтвердите, что это вы, кнопкой Google.')}
              {info.googleEnabled && <GoogleButton disabled={busy || !b} onCredential={viaGoogle(async (credential) => {
                if (!b) throw new Error('Сначала введите новый пароль.')
                const r = await changePassword(undefined, b, credential); setCode(r.recoveryCode); notify('Пароль задан. Другие устройства вышли из аккаунта.', 'check')
              })} />}
            </div>
          )) : (
            <form className="form" onSubmit={run(async () => { await changePassword(a, b); notify('Пароль изменён. Другие устройства вышли из аккаунта.', 'check'); close() })}>
              <h1>Смена пароля</h1>
              <Pass label="Текущий пароль" value={a} onChange={setA} />
              <Pass label="Новый пароль (от 8 символов)" value={b} onChange={setB} auto="new-password" />
              {err && <p className="error" role="alert">{err}</p>}
              <button className="btn" disabled={busy}>Сменить пароль</button>
            </form>
          ))}

          {kind === 'code' && info && (noPw ? (
            <div className="form">
              <h1>Код восстановления</h1>
              <p className="text">Код нужен, чтобы сбросить пароль. Вы входите через Google и пароля у аккаунта нет — код не требуется. Задайте пароль в «Безопасности», и здесь появится возможность выпустить код.</p>
              <button className="btn ghost" onClick={close}>Понятно</button>
            </div>
          ) : code ? codeView('Новый код', 'Старый код больше не действует. Сохраните новый — он показывается один раз.', close) : (
            <form className="form" onSubmit={run(async () => setCode(await newRecoveryCode(a)))}>
              <h1>Код восстановления</h1>
              <p className="text">С его помощью можно сбросить пароль, если вы его забудете. Выпуск нового кода отключает старый.</p>
              <Pass label="Ваш пароль" value={a} onChange={setA} />
              {err && <p className="error" role="alert">{err}</p>}
              <button className="btn ghost danger" disabled={busy}>Выпустить новый код</button>
            </form>
          ))}

          {kind === 'devices' && (
            <div className="form">
              <h1>Ваши устройства</h1>
              {err && <p className="error" role="alert">{err}</p>}
              {!sessions ? <div className="card skeleton" style={{ height: 90 }} /> : sessions.map((s) => (
                <div key={s.id} className="srow sess-row">
                  <div><b><Icon name="monitor" size={15} /> {s.device}</b><small>Вход: {new Date(s.createdAt).toLocaleDateString()}{s.current ? ' · это устройство' : ''}</small></div>
                  {!s.current && <button type="button" className="btn ghost small" disabled={busy} onClick={run(async () => { await revokeSession(s.id); setSessions((l) => l.filter((x) => x.id !== s.id)); notify('Сеанс завершён', 'check') })}>Завершить</button>}
                </div>
              ))}
              {sessions?.length > 1 && <button className="btn ghost danger" disabled={busy} onClick={run(async () => { await revokeOthers(); setSessions((l) => l.filter((s) => s.current)); notify('Вы вышли на всех других устройствах', 'check') })}>Выйти на всех других устройствах</button>}
              {sessions && onLoggedOut && (
                <button className="btn danger" disabled={busy} onClick={run(async () => {
                  if (!sure) { setSure(true); return }
                  await logoutAll(); onLoggedOut()
                })}>{sure ? 'Нажмите ещё раз — выйти везде, включая это устройство' : 'Выйти на всех устройствах'}</button>
              )}
            </div>
          )}

          {kind === 'delete' && info && (
            <form className="form" onSubmit={run(async () => { await deleteAccount(uid, a); onDeleted() })}>
              <h1>Удалить аккаунт?</h1>
              <p className="text">Аккаунт, прогресс, друзья и рейтинг будут удалены без возможности восстановления. Сначала можно скачать свои данные в настройках.</p>
              {noPw ? gOnly('Чтобы подтвердить удаление, нажмите кнопку Google ниже.') : (
                <>
                  <Pass label="Введите пароль для подтверждения" value={a} onChange={setA} />
                  {err && <p className="error" role="alert">{err}</p>}
                  <button className="btn danger" disabled={busy}>Удалить навсегда</button>
                </>
              )}
              {noPw && info.googleEnabled && <GoogleButton disabled={busy} onCredential={viaGoogle(async (credential) => { await deleteAccount(uid, undefined, credential); onDeleted() })} />}
              <button type="button" className="btn ghost" onClick={close}>Отмена</button>
            </form>
          )}
        </>
      )}
    </Sheet>
  )
}
