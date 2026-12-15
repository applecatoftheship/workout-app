import { useEffect, useRef, useState } from 'react'
import {
  REST_MAX_SECONDS,
  REST_MIN_SECONDS,
  REST_STEP_SECONDS,
  calculateRestRemainingMs,
  clampRestSeconds,
  formatRestCountdown,
  readRestSeconds,
  writeRestSeconds,
} from '../../utils/restTimerHelpers'
import { signalRestFinished } from './restSignals'
import { isLiveruSkin } from '../../hooks/useTheme'
import './InlineRestTimer.css'

// 記録画面の自動休憩タイマー（2026年12月10日）。セットを完了にした時刻（startedAt）を受け取り、
// そこから休憩の長さぶんを数える。長さは −10秒／＋10秒で変えられ、次回も同じ長さで始まる。
// 終わったら音と振動で知らせる。DB には保存しない。

type InlineRestTimerProps = {
  /** セットを完了にした時刻（Date.now()）。まだ1つも完了にしていなければ null */
  startedAt: number | null
}

const REST_SECONDS_EVENT = 'workout-app:rest-seconds'

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

export function InlineRestTimer({ startedAt }: InlineRestTimerProps) {
  const [durationSeconds, setDurationSeconds] = useState(() => readRestSeconds(getStorage()))
  const [now, setNow] = useState(() => Date.now())
  const [dismissedAt, setDismissedAt] = useState<number | null>(null)
  const firedForRef = useRef<number | null>(null)

  const isActive = startedAt !== null && dismissedAt !== startedAt

  useEffect(() => {
    if (startedAt === null || !isActive) {
      return
    }
    const intervalId = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (calculateRestRemainingMs(startedAt, durationSeconds, current) <= 0 && firedForRef.current !== startedAt) {
        firedForRef.current = startedAt
        signalRestFinished()
      }
    }, 250)
    return () => window.clearInterval(intervalId)
  }, [startedAt, isActive, durationSeconds])

  if (startedAt === null || !isActive) {
    return null
  }

  const totalMs = durationSeconds * 1000
  const remainingMs = calculateRestRemainingMs(startedAt, durationSeconds, now)
  const isFinished = remainingMs <= 0

  const adjust = (delta: number) => {
    const next = clampRestSeconds(durationSeconds + delta)
    setDurationSeconds(next)
    writeRestSeconds(getStorage(), next)
    window.dispatchEvent(new CustomEvent(REST_SECONDS_EVENT, { detail: next }))
  }

  // 着せ替え「ライブル」（2026年12月15日）のときだけ、Hevy に合わせた並びにする。ほかは今までの並び。
  if (!isLiveruSkin()) {
    return (
      <div className={`inline-rest-timer${isFinished ? ' inline-rest-timer--finished' : ''}`} role="timer" aria-label="休憩タイマー">
        <div className="inline-rest-timer__main">
          <span className="inline-rest-timer__label">{isFinished ? '休憩おわり' : '休憩'}</span>
          <strong className="inline-rest-timer__time metric-value">{formatRestCountdown(remainingMs)}</strong>
          <div className="inline-rest-timer__actions">
            {isFinished ? null : (
              <>
                <button
                  type="button"
                  className="inline-rest-timer__button"
                  onClick={() => adjust(-REST_STEP_SECONDS)}
                  disabled={durationSeconds <= REST_MIN_SECONDS}
                  aria-label={`休憩を${REST_STEP_SECONDS}秒短くする`}
                >
                  −{REST_STEP_SECONDS}秒
                </button>
                <button
                  type="button"
                  className="inline-rest-timer__button"
                  onClick={() => adjust(REST_STEP_SECONDS)}
                  disabled={durationSeconds >= REST_MAX_SECONDS}
                  aria-label={`休憩を${REST_STEP_SECONDS}秒長くする`}
                >
                  ＋{REST_STEP_SECONDS}秒
                </button>
              </>
            )}
            <button type="button" className="inline-rest-timer__button" onClick={() => setDismissedAt(startedAt)}>
              {isFinished ? '閉じる' : 'スキップ'}
            </button>
          </div>
        </div>
        <div className="inline-rest-timer__track" aria-hidden="true">
          <div className="inline-rest-timer__fill" style={{ width: `${totalMs > 0 ? (remainingMs / totalMs) * 100 : 0}%` }} />
        </div>
      </div>
    )
  }

  // Inspicado の実例（Hevy の休憩タイマー）に合わせる（2026年12月15日）：
  // 上端に残り時間の線、大きな数字、同じ幅のボタン。表の行を隠しすぎないよう、
  // 幅があるときは数字とボタンを1行に並べ、狭いときだけ2行にする。
  return (
    <div className={`inline-rest-timer${isFinished ? ' inline-rest-timer--finished' : ''}`} role="timer" aria-label="休憩タイマー">
      <div className="inline-rest-timer__track" aria-hidden="true">
        <div className="inline-rest-timer__fill" style={{ width: `${totalMs > 0 ? (remainingMs / totalMs) * 100 : 0}%` }} />
      </div>
      <div className="inline-rest-timer__head">
        <span className="inline-rest-timer__label">{isFinished ? '休憩おわり' : '休憩'}</span>
        <strong className="inline-rest-timer__time metric-value">{formatRestCountdown(remainingMs)}</strong>
      </div>
      <div className={`inline-rest-timer__actions${isFinished ? ' inline-rest-timer__actions--single' : ''}`}>
        {isFinished ? null : (
          <>
            <button
              type="button"
              className="inline-rest-timer__button"
              onClick={() => adjust(-REST_STEP_SECONDS)}
              disabled={durationSeconds <= REST_MIN_SECONDS}
              aria-label={`休憩を${REST_STEP_SECONDS}秒短くする`}
            >
              −{REST_STEP_SECONDS}秒
            </button>
            <button
              type="button"
              className="inline-rest-timer__button"
              onClick={() => adjust(REST_STEP_SECONDS)}
              disabled={durationSeconds >= REST_MAX_SECONDS}
              aria-label={`休憩を${REST_STEP_SECONDS}秒長くする`}
            >
              ＋{REST_STEP_SECONDS}秒
            </button>
          </>
        )}
        <button type="button" className="inline-rest-timer__button" onClick={() => setDismissedAt(startedAt)}>
          {isFinished ? '閉じる' : 'スキップ'}
        </button>
      </div>
    </div>
  )
}

function formatRestLength(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (minutes === 0) return `${rest}秒`
  return rest === 0 ? `${minutes}分` : `${minutes}分${rest}秒`
}

// Inspicado の実例（Hevy の記録中の画面）では、種目の下に「Rest Timer: 2min 30s」と休憩の長さが書いてある。
// 使う前でも、✓を押すと休憩が始まることと、その長さが分かるようにする（2026年12月15日）。
export function RestTimerHint() {
  const [isLiveru] = useState(isLiveruSkin)
  const [seconds, setSeconds] = useState(() => readRestSeconds(getStorage()))
  useEffect(() => {
    const handle = (event: Event) => {
      const next = (event as CustomEvent<number>).detail
      if (typeof next === 'number') setSeconds(next)
    }
    window.addEventListener(REST_SECONDS_EVENT, handle)
    return () => window.removeEventListener(REST_SECONDS_EVENT, handle)
  }, [])
  // 着せ替え「ライブル」のときだけ出す（今までの見た目には無い）
  if (!isLiveru) return null
  return <p className="inline-rest-timer-hint">休憩 {formatRestLength(seconds)}（✓で始まります）</p>
}
