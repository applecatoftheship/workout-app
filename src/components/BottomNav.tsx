import { useLocation, useNavigate } from 'react-router-dom'
import './BottomNav.css'
import { CalendarIcon, ChartIcon, HomeIcon, PlusIcon, SettingsIcon } from './icons'
import { APP_VIEW_PATHS } from '../utils/appViewPaths'
import type { AppView } from '../utils/appViewPaths'
import { runWithViewTransition } from '../utils/viewTransition'

// 一度開いた画面（読み込み済みの画面）へ移るときだけ、切り替えの動きを付ける。
// 初めて開く画面は読み込みを待つ間が空になるので、動きを付けずに切り替える。
const visitedPaths = new Set<string>()

type BottomNavProps = {
  onOpenRecordSheet: () => void
}

export function BottomNav({ onOpenRecordSheet }: BottomNavProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const isActive = (view: AppView) => location.pathname === APP_VIEW_PATHS[view]
  visitedPaths.add(location.pathname)

  const goTo = (view: AppView) => {
    const path = APP_VIEW_PATHS[view]
    if (location.pathname === path) {
      return
    }
    if (visitedPaths.has(path)) {
      // 下のメニューの data-path が移動先になったら、次の画面が描かれた合図
      runWithViewTransition(
        () => navigate(path),
        () => document.querySelector('.bottom-nav')?.getAttribute('data-path') === path,
      )
    } else {
      navigate(path)
    }
  }

  return (
    <nav className="bottom-nav" aria-label="メインナビゲーション" data-path={location.pathname}>
      <button
        type="button"
        className={`bottom-nav__item${isActive('dashboard') ? ' bottom-nav__item--active' : ''}`}
        onClick={() => goTo('dashboard')}
      >
        <HomeIcon className="bottom-nav__icon" strokeWidth={isActive('dashboard') ? 2.4 : 2} />
        <span>ホーム</span>
      </button>

      <button
        type="button"
        className={`bottom-nav__item${isActive('calendar') ? ' bottom-nav__item--active' : ''}`}
        onClick={() => goTo('calendar')}
      >
        <CalendarIcon className="bottom-nav__icon" strokeWidth={isActive('calendar') ? 2.4 : 2} />
        <span>カレンダー</span>
      </button>

      <div className="bottom-nav__center">
        <button type="button" className="bottom-nav__record-button" onClick={onOpenRecordSheet} aria-label="記録を追加">
          <PlusIcon className="bottom-nav__record-icon" />
        </button>
      </div>

      <button
        type="button"
        className={`bottom-nav__item${isActive('progress') ? ' bottom-nav__item--active' : ''}`}
        onClick={() => goTo('progress')}
      >
        <ChartIcon className="bottom-nav__icon" strokeWidth={isActive('progress') ? 2.4 : 2} />
        <span>グラフ</span>
      </button>

      <button
        type="button"
        className={`bottom-nav__item${isActive('settings') ? ' bottom-nav__item--active' : ''}`}
        onClick={() => goTo('settings')}
      >
        <SettingsIcon className="bottom-nav__icon" strokeWidth={isActive('settings') ? 2.4 : 2} />
        <span>設定</span>
      </button>
    </nav>
  )
}
