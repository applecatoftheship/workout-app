// 画面の切り替えの動き（View Transitions、2026年12月13日）。調査：project docs
// app-capabilities-research_2026-12-13.md（Safari 18.0 から対応）。
// 切り替えの前後の画面をブラウザが撮り、なめらかにつなぐ。対応していない環境と、
// OS の「視差効果を減らす」設定のときは、そのまま切り替える。
//
// このアプリのルーター（BrowserRouter）は、画面の移動を React の startTransition の中で反映する。
// そのため flushSync で囲んでも、その場では次の画面に変わらない（2026年12月13日に実測）。
// 「次の画面になった」ことを isDone で確かめてから、ブラウザに次の画面を撮らせる。

type DocumentWithViewTransition = Document & { startViewTransition?: (update: () => Promise<void> | void) => unknown }

/** 次の画面になるのを待つ上限（ミリ秒）。超えたら、そのまま進める。 */
export const VIEW_TRANSITION_WAIT_LIMIT_MS = 400

export function supportsViewTransition(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false
  }
  if (typeof (document as DocumentWithViewTransition).startViewTransition !== 'function') {
    return false
  }
  return !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}

// 切り替えの関数が動いている間、ブラウザは描画を止める。その間は requestAnimationFrame が
// 呼ばれない（実測：rAF で待つと、ブラウザの上限の約4秒まで画面が止まった）。
// そのため、タイマー（setTimeout）で短い間隔で確かめる。
const VIEW_TRANSITION_POLL_MS = 8

function waitUntil(isDone: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    const startedAt = Date.now()
    const check = () => {
      if (isDone() || Date.now() - startedAt >= VIEW_TRANSITION_WAIT_LIMIT_MS) {
        resolve()
        return
      }
      window.setTimeout(check, VIEW_TRANSITION_POLL_MS)
    }
    window.setTimeout(check, 0)
  })
}

/** update で画面を切り替え、isDone が true になったら（次の画面が描かれたら）動きを始める。 */
export function runWithViewTransition(update: () => void, isDone: () => boolean): void {
  if (!supportsViewTransition()) {
    update()
    return
  }
  let updated = false
  try {
    ;(document as DocumentWithViewTransition).startViewTransition?.(() => {
      updated = true
      update()
      return waitUntil(isDone)
    })
  } catch {
    if (!updated) {
      update()
    }
  }
}
