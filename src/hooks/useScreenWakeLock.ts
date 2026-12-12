import { useEffect } from 'react'

// 画面を消さない（Screen Wake Lock、2026年12月13日）。調査：project docs
// app-capabilities-research_2026-12-13.md（iPhone は iOS 16.4 から、ホーム画面アプリは 18.4 から）。
// active が true の間だけ画面を点けたままにする。別のアプリに切り替えると OS が解除するので、
// 画面に戻ったときに取り直す。対応していない環境・失敗（省電力モードなど）では何もしない。

type WakeLockSentinelLike = { release: () => Promise<void>; released?: boolean }
type WakeLockLike = { request: (type: 'screen') => Promise<WakeLockSentinelLike> }

export function useScreenWakeLock(active: boolean): void {
  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock
    if (!active || !wakeLock) {
      return
    }
    let sentinel: WakeLockSentinelLike | null = null
    let cancelled = false
    // 取得の途中に、もう一度取得を始めない（2つ取って、先の1つを解除できなくなるのを防ぐ）
    let pending = false

    const acquire = async () => {
      if (cancelled || pending || document.visibilityState !== 'visible' || (sentinel && !sentinel.released)) {
        return
      }
      pending = true
      try {
        const next = await wakeLock.request('screen')
        if (cancelled) {
          void next.release().catch(() => {})
          return
        }
        sentinel = next
      } catch {
        // 取れなくても、記録の操作には影響しない
      } finally {
        pending = false
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquire()
      }
    }

    void acquire()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      if (sentinel) {
        void sentinel.release().catch(() => {})
      }
    }
  }, [active])
}
