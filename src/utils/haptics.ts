// 押した手応え（2026年12月13日）。調査：project docs app-capabilities-research_2026-12-13.md。
// - Android などは navigator.vibrate() を使う。
// - iPhone の Safari は振動に対応していない。iOS 18 から `<input type=checkbox switch>` に
//   触覚の手応えが付いたので、見えないスイッチを1回押して手応えを出す。
//   正式な機能ではないため、動かなくても何も起きないように作る（失敗は無視する）。
// ユーザーの操作（タップ）の処理の中から呼ぶこと。

export function tapHaptic(): void {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') {
    return
  }
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(10)
      return
    }
    const label = document.createElement('label')
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    label.appendChild(input)
    document.body.appendChild(label)
    try {
      label.click()
    } finally {
      label.remove()
    }
  } catch {
    // 手応えは飾りなので、失敗しても何もしない
  }
}
