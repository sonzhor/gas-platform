import { useMemo } from 'react'
import { ACH_CATS, achMeta, achProgress, achievements } from '../data/achievements'
import { Icon } from './Icon'
import { Mascot } from './Mascot'
import { tr, useLang } from '../lib/i18n'
import '../styles/ach.css'

// Значок награды: цветная медаль у полученной, серая с замком у закрытой
export function Badge({ a, on, size = 56 }) {
  const { color } = achMeta(a)
  return (
    <span className={`badge3 ${on ? 'on' : ''}`} style={{ '--c': color, '--s': `${size}px` }} aria-hidden="true">
      <Icon name={a.icon} size={Math.round(size * 0.44)} />
      {!on && <i className="badge3-lock"><Icon name="lock" size={12} /></i>}
    </span>
  )
}

const pct = ([cur, goal]) => Math.round((cur / goal) * 100)

/** Экран наград: сводка, ближайшая цель, категории, карточки с прогрессом. Условия получения не меняются. */
export default function Achievements({ state, onOpen }) {
  useLang()
  const list = useMemo(() => achievements.map((a) => ({ a, on: a.test(state), pr: achProgress(a, state) })), [state])
  const got = list.filter((x) => x.on).length
  // ближе всего к получению — закрытая награда с наибольшим прогрессом
  const next = list.filter((x) => !x.on).sort((x, y) => pct(y.pr) - pct(x.pr))[0]
  const ring = Math.round((got / achievements.length) * 100)

  return (
    <div className="ach3">
      <section className="ach3-head">
        <div className="ach3-ring" style={{ '--p': ring }}>
          <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" />{ring > 0 && <circle cx="32" cy="32" r="27" className="v" pathLength="100" />}</svg>
          <span><b>{got}</b><small>/ {achievements.length}</small></span>
        </div>
        <div className="ach3-sum">
          <b>{tr(got === achievements.length ? 'Все награды собраны!' : got ? 'Коллекция растёт' : 'Первая награда ждёт')}</b>
          <small>{tr('достижений получено')}</small>
        </div>
        <Mascot mood={got ? 'proud' : 'happy'} size={56} />
      </section>

      {next && (
        <button type="button" className="ach3-next" style={{ '--c': achMeta(next.a).color }} onClick={() => onOpen(next.a)}>
          <Badge a={next.a} on={false} size={46} />
          <span className="ach3-next-t">
            <small>{tr('Ближе всего')}</small>
            <b>{tr(next.a.title)}</b>
            <span className="ach3-bar"><i style={{ width: `${pct(next.pr)}%` }} /></span>
          </span>
          <em>{pct(next.pr)}%</em>
        </button>
      )}

      {ACH_CATS.map(([cat, title, icon]) => {
        const items = list.filter((x) => achMeta(x.a).cat === cat).sort((x, y) => y.on - x.on || pct(y.pr) - pct(x.pr))
        if (!items.length) return null
        return (
          <section key={cat} className="ach3-cat">
            <h3><Icon name={icon} size={16} />{tr(title)}<small>{`${items.filter((x) => x.on).length}/${items.length}`}</small></h3>
            <div className="ach3-grid">
              {items.map(({ a, on, pr }, i) => (
                <button type="button" key={a.id} className={`ach3-card ${on ? 'on' : ''}`} style={{ '--c': achMeta(a).color, '--d': `${i * 40}ms` }} onClick={() => onOpen(a)}>
                  <Badge a={a} on={on} size={50} />
                  <b>{tr(a.title)}</b>
                  {on ? <small className="ach3-ok"><Icon name="check" size={12} />{tr('Получено')}</small>
                    : <><span className="ach3-bar"><i style={{ width: `${pct(pr)}%` }} /></span><small>{pr[1] > 1 ? `${pr[0]} / ${pr[1]}` : tr('Не получено')}</small></>}
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** Окно получения новой награды: медаль «выпрыгивает», вокруг искры. Закрывается само или по нажатию. */
export function AchUnlock({ a, onClose }) {
  useLang()
  return (
    <div className="ach-unlock" role="alertdialog" aria-label={`${tr('Новое достижение')}: ${tr(a.title)}`} onClick={onClose}>
      <div className="ach-unlock-card" style={{ '--c': achMeta(a).color }} onClick={(e) => e.stopPropagation()}>
        <span className="ach-unlock-rays" aria-hidden="true" />
        {Array.from({ length: 10 }, (_, i) => <i key={i} className="ach-unlock-spark" style={{ '--a': `${i * 36}deg` }} aria-hidden="true" />)}
        <Badge a={a} on size={92} />
        <small>{tr('Новое достижение')}</small>
        <h2>{tr(a.title)}</h2>
        <p>{tr(a.text)}</p>
        <button type="button" className="btn" onClick={onClose} autoFocus>{tr('Отлично!')}</button>
      </div>
    </div>
  )
}
