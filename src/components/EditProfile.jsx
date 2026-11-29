import { useState } from 'react'
import CountryPicker from './CountryPicker'
import { Avatar, GoalPicker, Portal, Sheet } from './ui'
import { Icon } from './Icon'
import { tr } from '../lib/i18n'
import AvatarBuilder from './AvatarBuilder'
import { avBg } from './AvatarArt'

function AvatarSheet({ value, onDone, onClose }) {
  const [draft, setDraft] = useState(value)
  return (
    <Sheet onClose={onClose}>
      {(close) => (
        <div className="av-sheet">
          <div className="av-top"><h2>{tr('Аватар')}</h2></div>
          <div className="av-body"><AvatarBuilder value={draft} onChange={setDraft} /></div>
          <div className="av-foot">
            <button type="button" className="btn" onClick={() => { onDone(draft); close() }}>{tr('Готово')}</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

export default function EditProfile({ profile, onSave, onClose }) {
  const [f, setF] = useState({ ...profile })
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const [avOpen, setAvOpen] = useState(false)
  const ok = f.name.trim().length >= 2
  return (
    <Portal><div className="subpage" role="dialog" aria-label="Редактор профиля">
      <header className="subpage-bar">
        <button type="button" className="icon" onClick={onClose} aria-label="Назад"><Icon name="back" size={20} /></button>
        <h1>{tr('Редактор профиля')}</h1>
      </header>
        <form className="form edit-profile" onSubmit={(e) => {
          e.preventDefault()
          if (!ok) return
          onSave({
            ...f,
            name: f.name.trim(),
            bio: (f.bio || '').trim(),
            wish: (f.wish || '').trim(),
          })
          onClose()
        }}>
          <div className="ep-avatar">
            <button type="button" className="ep-av" onClick={() => setAvOpen(true)} aria-label={tr('Изменить аватар')}>
              <Avatar emoji={f.avatar} name={f.name} color={f.color} size={104} />
              <span className="ep-pen"><Icon name="edit" size={16} /></span>
            </button>
            <button type="button" className="ep-av-btn" onClick={() => setAvOpen(true)}>{tr('Изменить аватар')}</button>
          </div>

          <label>Имя
            <input
              value={f.name}
              maxLength={30}
              onChange={(e) => set('name')(e.target.value)}
              placeholder="Как вас зовут"
              autoComplete="name"
            />
          </label>
          <label>О себе
            <textarea rows={2} maxLength={160} value={f.bio || ''} onChange={(e) => set('bio')(e.target.value)} placeholder="Например: люблю карты и столицы" />
          </label>

          <CountryPicker label="Страна" value={f.country || ''} onChange={set('country')} empty="Не указана" />
          <CountryPicker label="Любимая страна" value={f.favorite || ''} onChange={set('favorite')} empty="Не выбрана" />
          <label>Мечтаю посетить<input value={f.wish || ''} maxLength="40" onChange={(e) => set('wish')(e.target.value)} placeholder="Например: Исландия и Норвегия" /></label>
          <label>Дневная цель XP</label>
          <GoalPicker value={f.goal} onChange={set('goal')} />
          <div className="sticky-save">
            <button className="btn" type="submit" disabled={!ok}>{tr('Сохранить изменения')}</button>
            <button className="btn ghost" type="button" onClick={onClose}>{tr('Отмена')}</button>
          </div>
        </form>
      {avOpen && <AvatarSheet value={f.avatar} onClose={() => setAvOpen(false)} onDone={(v) => setF((x) => ({ ...x, avatar: v, color: avBg(v) ?? x.color }))} />}
    </div></Portal>
  )
}
