import { useEffect, useRef, useState } from 'react'
import { googleClientId, mountGoogleButton, releaseGoogleButton } from '../lib/google'
import { tr, useLang } from '../lib/i18n'

// Официальная кнопка Google. Пока Google не настроен на сервере — не рисует ничего.
// divider — показать «или» над кнопкой (на экране входа). Тему и язык подхватывает сама.
export default function GoogleButton({ onCredential, divider = false, disabled = false }) {
  const box = useRef(null), cb = useRef(onCredential), [id, setId] = useState(null), [bad, setBad] = useState(false)
  const lang = useLang()
  cb.current = onCredential
  useEffect(() => { let off = false; googleClientId().then((v) => !off && setId(v)); return () => { off = true } }, [])
  useEffect(() => {
    if (!id || !box.current) return undefined
    const handler = (c) => cb.current?.(c)
    setBad(false)
    mountGoogleButton(box.current, id, handler, lang).catch(() => setBad(true))
    return () => releaseGoogleButton(handler)
  }, [id, lang])
  if (!id) return null
  return (
    <div className={`g-wrap ${disabled ? 'off' : ''}`}>
      {divider && <div className="au-or"><span>{tr('или')}</span></div>}
      <div ref={box} className="g-btn" aria-label="Google" />
      {bad && <small className="note">{tr('Не удалось загрузить кнопку Google. Проверьте соединение.')}</small>}
    </div>
  )
}
