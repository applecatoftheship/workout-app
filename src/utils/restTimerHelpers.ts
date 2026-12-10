// 記録画面の自動休憩タイマー（2026年12月10日）：セットを完了にしたら休憩のカウントダウンを始める。
// 人気の記録アプリ（Hevy・Strong）で評価されている動きを取り入れたもの。ここは時間の計算だけを置く。

export const REST_DEFAULT_SECONDS = 90
export const REST_MIN_SECONDS = 10
export const REST_MAX_SECONDS = 600
export const REST_STEP_SECONDS = 10
export const REST_STORAGE_KEY = 'workout-app:rest-seconds'

/** 休憩の長さを、整数の秒・10〜600秒の範囲にそろえる。数でなければ既定値（90秒）。 */
export function clampRestSeconds(value: number): number {
  if (!Number.isFinite(value)) {
    return REST_DEFAULT_SECONDS
  }
  return Math.min(REST_MAX_SECONDS, Math.max(REST_MIN_SECONDS, Math.round(value)))
}

/** 残り時間（ミリ秒）を「01:30」の形にする。端数は切り上げ、負の値は 00:00。 */
export function formatRestCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/** 前回使った休憩の長さを読む。保存が無い・読めない・数でないときは既定値。 */
export function readRestSeconds(storage: Pick<Storage, 'getItem'> | null): number {
  try {
    const raw = storage?.getItem(REST_STORAGE_KEY)
    if (raw == null || raw === '') {
      return REST_DEFAULT_SECONDS
    }
    return clampRestSeconds(Number(raw))
  } catch {
    return REST_DEFAULT_SECONDS
  }
}

export function writeRestSeconds(storage: Pick<Storage, 'setItem'> | null, seconds: number): void {
  try {
    storage?.setItem(REST_STORAGE_KEY, String(clampRestSeconds(seconds)))
  } catch {
    // 保存できなくても、タイマー自体は動かす
  }
}

/** 休憩の残り時間（ミリ秒）。今の時刻が開始より前にずれていても、休憩の長さを超えない。 */
export function calculateRestRemainingMs(startedAt: number, durationSeconds: number, now: number): number {
  const totalMs = durationSeconds * 1000
  return Math.min(totalMs, Math.max(0, startedAt + totalMs - now))
}
