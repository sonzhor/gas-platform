import { Mascot } from './Mascot'
import { tr, useLang } from '../lib/i18n'

// Заставка внутри приложения (пока грузятся данные аккаунта). Выглядит так же, как стартовая в index.html,
// поэтому переход между ними незаметен. Только CSS-анимации, без таймеров.
export default function Splash() {
  useLang()
  return (
    <div className="app splash bt-wrap" role="status" aria-live="polite" aria-label={tr('Загрузка')}>
      <div className="bt">
        <div className="bt-m" aria-hidden="true"><Mascot mood="wave" size={136} /></div>
        <div className="bt-name">GAS<i /></div>
        <p className="bt-sub">{tr('География за 5 минут в день')}</p>
        <div className="bt-track" aria-hidden="true"><i /></div>
      </div>
    </div>
  )
}
