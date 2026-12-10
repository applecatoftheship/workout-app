import { describe, expect, it } from 'vitest'
import {
  REST_DEFAULT_SECONDS,
  REST_STORAGE_KEY,
  calculateRestRemainingMs,
  clampRestSeconds,
  formatRestCountdown,
  readRestSeconds,
  writeRestSeconds,
} from '../restTimerHelpers'

describe('clampRestSeconds', () => {
  it('10〜600秒の整数にそろえ、数でなければ既定値にする', () => {
    expect(clampRestSeconds(5)).toBe(10)
    expect(clampRestSeconds(90.4)).toBe(90)
    expect(clampRestSeconds(9999)).toBe(600)
    expect(clampRestSeconds(Number.NaN)).toBe(REST_DEFAULT_SECONDS)
  })
})

describe('formatRestCountdown', () => {
  it('端数は切り上げ、負の値は 00:00', () => {
    expect(formatRestCountdown(90_000)).toBe('01:30')
    expect(formatRestCountdown(89_001)).toBe('01:30')
    expect(formatRestCountdown(0)).toBe('00:00')
    expect(formatRestCountdown(-500)).toBe('00:00')
  })
})

describe('readRestSeconds / writeRestSeconds', () => {
  it('保存が無い・数でない・読めないときは既定値', () => {
    expect(readRestSeconds(null)).toBe(REST_DEFAULT_SECONDS)
    expect(readRestSeconds({ getItem: () => null })).toBe(REST_DEFAULT_SECONDS)
    expect(readRestSeconds({ getItem: () => 'abc' })).toBe(REST_DEFAULT_SECONDS)
    expect(
      readRestSeconds({
        getItem: () => {
          throw new Error('blocked')
        },
      }),
    ).toBe(REST_DEFAULT_SECONDS)
  })

  it('保存した値を、範囲にそろえて読み書きする', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) }
    writeRestSeconds(storage, 120)
    expect(store.get(REST_STORAGE_KEY)).toBe('120')
    expect(readRestSeconds(storage)).toBe(120)
    writeRestSeconds(storage, 3)
    expect(readRestSeconds(storage)).toBe(10)
  })
})

describe('calculateRestRemainingMs', () => {
  it('残り時間を返し、終わった後は 0、時刻がずれても休憩の長さを超えない', () => {
    expect(calculateRestRemainingMs(1_000, 90, 31_000)).toBe(60_000)
    expect(calculateRestRemainingMs(1_000, 90, 200_000)).toBe(0)
    expect(calculateRestRemainingMs(1_000, 90, 0)).toBe(90_000)
  })
})
