import { describe, expect, it } from 'vitest'
import { calculatePlates, formatPlates } from '../plateHelpers'

describe('calculatePlates', () => {
  it('片側のプレートを重い順に決める', () => {
    expect(calculatePlates(60)).toEqual({ perSide: [20], remainder: 0 })
    expect(calculatePlates(85)).toEqual({ perSide: [25, 5, 2.5], remainder: 0 })
    expect(calculatePlates(102.5)).toEqual({ perSide: [25, 15, 1.25], remainder: 0 })
  })

  it('バーだけのときは空、バーより軽い・数でないときは null', () => {
    expect(calculatePlates(20)).toEqual({ perSide: [], remainder: 0 })
    expect(calculatePlates(15)).toBeNull()
    expect(calculatePlates(Number.NaN)).toBeNull()
  })

  it('組めない端数は remainder に残す（小数の誤差を出さない）', () => {
    expect(calculatePlates(61)).toEqual({ perSide: [20], remainder: 0.5 })
    expect(calculatePlates(52.6)).toEqual({ perSide: [15, 1.25], remainder: 0.05 })
  })
})

describe('formatPlates', () => {
  it('画面に出す文字にする', () => {
    expect(formatPlates({ perSide: [20, 10, 2.5], remainder: 0 })).toBe('20kg・10kg・2.5kg')
    expect(formatPlates({ perSide: [], remainder: 0 })).toBe('バーのみ')
    expect(formatPlates({ perSide: [20], remainder: 0.5 })).toBe('20kg（片側 0.5kg は組めません）')
  })
})
