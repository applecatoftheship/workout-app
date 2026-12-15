import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

// 2026年12月13日：見た目をライブルに変えたのに合わせ、保存先の名前を変えた。
// 今までの名前（workout-app:theme）には、選んでいなくても 'dark' が自動で入っていたため、
// そのまま読むと全員が暗いテーマのままになる。新しい名前に保存が無ければ、明るいテーマ（ライブル）で始める。
const THEME_STORAGE_KEY = 'workout-app:theme-v2'

// 2026年12月13日：既定値を明るいテーマ（ライブル）に変えた。下は、それより前（既定値がダークだった頃）の説明。
// 既定値はダーク固定（2026年8月28日、デフォルトテーマ変更）。旧実装は
// OS設定（prefers-color-scheme）に追従していたが、今回の変更で既定値を
// ダークに統一したためOS設定の参照は廃止した。localStorageに保存済みの値が
// あればそれを優先する（手動で選んだテーマはリロード後も維持する）。
function getInitialTheme(): Theme {
  const stored = localStorage.getItem(THEME_STORAGE_KEY)
  return stored === 'dark' ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    // ブラウザの枠の色（theme-color）を、テーマの地の色に合わせる
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111113' : '#f3edff')
  }, [theme])

  return { theme, setTheme }
}
