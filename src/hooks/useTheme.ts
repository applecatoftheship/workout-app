import { useEffect, useState } from 'react'
import { setChartSkin } from '../utils/chartHelpers'

// 2026年12月15日：着せ替えを足した。'light'・'dark' は今までの見た目のまま。
// 'liveru'（画面の名前は「ポップ」）と 'clean'（画面の名前は「クリーン」）は、明るいテーマの上に
// それぞれの見た目と、Inspicado の実例に合わせた並びを重ねる。
export type Theme = 'light' | 'dark' | 'liveru' | 'clean'
export type Skin = 'liveru' | 'clean'

function skinOf(theme: Theme): Skin | null {
  return theme === 'liveru' || theme === 'clean' ? theme : null
}

const THEME_STORAGE_KEY = 'workout-app:theme'

// 既定値はダーク固定（2026年8月28日、デフォルトテーマ変更）。旧実装は
// OS設定（prefers-color-scheme）に追従していたが、今回の変更で既定値を
// ダークに統一したためOS設定の参照は廃止した。localStorageに保存済みの値が
// あればそれを優先する（手動で選んだテーマはリロード後も維持する）。
function getInitialTheme(): Theme {
  let stored: string | null = null
  try {
    stored = localStorage.getItem(THEME_STORAGE_KEY)
  } catch {
    stored = null
  }
  return stored === 'light' || stored === 'liveru' || stored === 'clean' ? stored : 'dark'
}

const LIVERU_FONT_ID = 'liveru-font'
const THEME_BEFORE_LIVERU_KEY = 'workout-app:theme-before-liveru'

/** 着せ替えをオンにする直前のテーマ（ダークかライト）を覚えておく。オフにしたとき、そこへ戻すため。 */
export function rememberThemeBeforeLiveru(theme: Theme) {
  if (skinOf(theme)) return
  try {
    localStorage.setItem(THEME_BEFORE_LIVERU_KEY, theme)
  } catch {
    // 保存できない環境では、オフにしたとき既定のダークに戻る
  }
}

/** 着せ替えをオフにしたときに戻すテーマ。覚えていなければ既定のダーク。 */
export function readThemeBeforeLiveru(): Theme {
  try {
    return localStorage.getItem(THEME_BEFORE_LIVERU_KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

/** 画面全体（<html>）にテーマと着せ替えを当てる。index.html の描き始める前の処理と同じ決め方。 */
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  const skin = skinOf(theme)
  root.dataset.theme = skin ? 'light' : theme
  if (skin) {
    root.dataset.skin = skin
  } else {
    delete root.dataset.skin
  }
  if (skin === 'liveru') {
    // ライブルの書体は、ライブルを選んだときだけ読み込む（今までの見た目では読み込まない）
    if (!document.getElementById(LIVERU_FONT_ID)) {
      const link = document.createElement('link')
      link.id = LIVERU_FONT_ID
      link.rel = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@700;800;900&display=swap'
      document.head.appendChild(link)
    }
  }
  // 着せ替えでは目盛りの文字が 12px と大きいため、グラフの左の余白を広げる
  setChartSkin(skin !== null)
}

/** 着せ替え（ポップ・クリーン）を選んでいるか。Inspicado の実例に合わせた並び（ホームのカロリー・休憩タイマー・連続記録）を使うかを決める。 */
export function isSkinLayout(): boolean {
  return typeof document !== 'undefined' && Boolean(document.documentElement.dataset.skin)
}

export function useIsSkinLayout(): boolean {
  const [value] = useState(isSkinLayout)
  return value
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const initial = getInitialTheme()
    applyTheme(initial)
    return initial
  })

  useEffect(() => {
    applyTheme(theme)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // 保存できない環境（プライベートブラウズ等）では、この画面を開いている間だけ有効
    }
    // ブラウザの枠の色（theme-color）：着せ替えは地の色に合わせ、ほかは今までの値に戻す
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'liveru' ? '#f3edff' : theme === 'clean' ? '#f5f5f7' : '#111827')
  }, [theme])

  return { theme, setTheme }
}
