import { useEffect, useRef, useState } from 'react'
import { createDuel, declineDuel, fetchDuels, playDuel } from '../lib/duels'
import { tr } from '../lib/i18n'
import { Icon } from './Icon'
import { Avatar, Confirm } from './ui'

const ago = (ms) => {
  const d = Math.floor((Date.now() - ms) / 864e5)
  return d <= 0 ? tr('сегодня') : d === 1 ? tr('вчера') : `${d} ${tr('дн. назад')}`
}
const open = (v) => playDuel({ id: v.id, name: v.other.name, rival: v.theirs ? { name: v.other.name, score: v.theirs.score } : null })

// Вкладка «Дуэли»: счёт побед, чей ход, новый вызов, история. Правила — в тексте над списком.
export default function Duels({ friends, onOpenUser }) {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const busy = useRef(new Set())
  const [ask, setAsk] = useState(null)
  const load = () => fetchDuels().then((r) => { setD(r); setErr('') }).catch((e) => setErr(e.message))
  // список обновляется сам: видно, когда соперник начал или закончил. Во вкладке в фоне — не дёргаем сервер
  useEffect(() => {
    load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 15000)
    return () => clearInterval(t)
  }, [])

  const guard = (key, fn) => async () => {
    if (busy.current.has(key)) return
    busy.current.add(key); setErr('')
    try { await fn() } catch (e) { setErr(e.message || 'Не удалось выполнить действие'); load() } finally { busy.current.delete(key) }
  }
  const challenge = (u) => guard(`c${u.id}`, async () => { const v = await createDuel(u.id); open({ ...v, other: u, theirs: null }) })
  const doDecline = (v) => guard(`d${v.id}`, async () => { await declineDuel(v.id); await load() })
  // отказ после начатой попытки — это поражение, поэтому спрашиваем в окне приложения, а не системным confirm()
  const decline = (v) => () => (v.started
    ? setAsk(v.theirs
      ? { title: tr('Сдаться в дуэли?'), text: tr('Попытка уже начата. Отказ засчитается как поражение.'), ok: tr('Сдаться'), danger: true, mood: 'oops', onOk: doDecline(v) }
      : { title: tr('Отменить вызов?'), text: tr('Соперник ещё не играл, поэтому дуэль просто отменится и не попадёт в счёт.'), ok: tr('Отменить вызов'), danger: true, mood: 'think', onOk: doDecline(v) })
    : doDecline(v)())

  if (!d) return err ? <p className="info" role="alert" style={{ color: 'var(--red)' }}>{err}</p> : <div className="fr-skel" aria-busy="true">{[0, 1].map((i) => <div key={i} className="card skeleton" style={{ height: 96 }} />)}</div>

  const mine = d.active.filter((v) => v.turn === 'me'), wait = d.active.filter((v) => v.turn === 'them')
  const busyIds = new Set(d.active.map((v) => v.other.id))
  const free = (friends || []).filter((u) => !busyIds.has(u.id))
  const { w, l, d: dr } = d.record, total = w + l + dr, rate = total ? Math.round((w / total) * 100) : null

  return (
    <div className="dl">
      <section className="dl-rec">
        <div className="dl-rec-top">
          <div><b>{tr('Ваши дуэли')}</b><small>{total ? `${tr('Побед')}: ${rate}%` : tr('Пока без боёв')}</small></div>
          <Icon name="zap" size={22} />
        </div>
        <div className="dl-rec-nums">
          <span className="win"><b>{w}</b>{tr('побед')}</span>
          <span><b>{dr}</b>{tr('ничьих')}</span>
          <span className="loss"><b>{l}</b>{tr('поражений')}</span>
        </div>
        {!total && !d.active.length && <p>{tr('Дуэль — блиц на 60 секунд на одних и тех же странах. Один заход, побеждает тот, кто найдёт больше.')}</p>}
      </section>

      {err && <p className="info" role="alert" style={{ color: 'var(--red)' }}>{err}</p>}

      {mine.length > 0 && (
        <section>
          <h2 className="section-title">{tr('Ваш ход')} · {mine.length}</h2>
          {mine.map((v) => (
            <div key={v.id} className="dl-card hot">
              <button type="button" className="who" onClick={() => onOpenUser(v.other)}>
                <Avatar emoji={v.other.avatar} name={v.other.name} color={v.other.color} size={44} />
                <span><b>{v.other.name}</b><small>{v.started ? (v.leftMs > 0 ? `${tr('попытка прервана · осталось')} ${Math.ceil(v.leftMs / 1000)} ${tr('с')}` : tr('время попытки вышло — засчитается 0')) : v.theirs ? `${tr('вызывает вас')} · ${tr('счёт')} ${v.theirs.score}` : tr('вы вызвали — сыграйте первым')}</small></span>
              </button>
              <div className="acts">
                {(!v.started || v.leftMs > 0) && <button type="button" className="btn" onClick={() => open(v)}>{v.started ? tr('Продолжить') : v.theirs ? tr('Принять') : tr('Играть')}</button>}
                <button type="button" className="btn ghost" onClick={decline(v)}>{v.started ? tr(v.theirs ? 'Сдаться' : 'Отменить') : v.theirs ? tr('Отклонить') : tr('Отозвать')}</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {wait.length > 0 && (
        <section>
          <h2 className="section-title">{tr('Ждём соперника')}</h2>
          {wait.map((v) => (
            <div key={v.id} className="dl-card">
              <button type="button" className="who" onClick={() => onOpenUser(v.other)}>
                <Avatar emoji={v.other.avatar} name={v.other.name} color={v.other.color} size={44} />
                <span><b>{v.other.name}</b><small>{tr('ваш счёт')} {v.mine.score} · {ago(v.createdAt)}</small></span>
              </button>
              <div className="acts">
                {v.rivalStarted
                  ? <span className="dl-wait"><Icon name="timer" size={14} />{tr('соперник играет')}</span>
                  : <><span className="dl-wait"><Icon name="timer" size={14} />{tr('ждём')}</span><button type="button" className="btn ghost sm" onClick={decline(v)}>{tr('Отозвать')}</button></>}
              </div>
            </div>
          ))}
        </section>
      )}

      <section>
        <h2 className="section-title">{tr('Бросить вызов')}</h2>
        {free.length ? free.map((u) => {
          const h = d.h2h[u.id]
          return (
            <div key={u.id} className="dl-card">
              <button type="button" className="who" onClick={() => onOpenUser(u)}>
                <Avatar emoji={u.avatar} name={u.name} color={u.color} size={44} />
                <span><b>{u.name}</b><small>{h ? `${tr('счёт дуэлей')} ${h.w} : ${h.l}` : `@${u.username} · ${tr('ур.')} ${u.level}`}</small></span>
              </button>
              <button type="button" className="chip add" onClick={challenge(u)}><Icon name="zap" size={14} />{tr('Вызвать')}</button>
            </div>
          )
        }) : <p className="ps-empty">{friends?.length ? tr('Со всеми друзьями уже идут дуэли.') : tr('Сначала добавьте друзей — вкладка «Поиск».')}</p>}
      </section>

      {ask && <Confirm {...ask} onClose={() => setAsk(null)} />}

      {d.recent.length > 0 && (
        <section>
          <h2 className="section-title">{tr('История')}</h2>
          {d.recent.map((v) => (
            <div key={v.id} className={`dl-card hist ${v.result ?? v.status}`}>
              <button type="button" className="who" onClick={() => onOpenUser(v.other)}>
                <Avatar emoji={v.other.avatar} name={v.other.name} color={v.other.color} size={44} />
                <span><b>{v.other.name}</b><small>{v.doneAt ? ago(v.doneAt) : ago(v.createdAt)}</small></span>
              </button>
              {v.result
                ? <span className={`dl-badge ${v.result}`}><b>{v.mine.score} : {v.theirs.score}</b>{tr(v.result === 'win' ? 'победа' : v.result === 'loss' ? 'поражение' : 'ничья')}</span>
                : <span className="dl-badge muted">{tr(v.status === 'declined' ? 'отказ' : 'не сыграна')}</span>}
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
