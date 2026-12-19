import { describe, expect, it } from 'vitest'
import { buildPeriodSummary, orderSummaryForTab } from '../periodSummaryHelpers'
import type { PeriodSummaryInput } from '../periodSummaryHelpers'

const base: PeriodSummaryInput = {
  trainingCount: 4,
  totalVolume: 13905,
  volumeDiff: -126,
  bodyParts: [
    { bodyPart: '背', volume: 3834, diff: 2430 },
    { bodyPart: '肩', volume: 3537, diff: 1863 },
    { bodyPart: '胸', volume: 3294, diff: -100 },
    { bodyPart: '腕', volume: 3240, diff: null },
  ],
  periodBests: [
    { exerciseName: 'ショルダープレス', best1RM: 102.5 },
    { exerciseName: 'ラットプルダウン', best1RM: 100 },
  ],
  weights: [71.7, 71.5, 71.4],
  sleepHours: [6.5, 7, 7.5],
  targetSleepHours: 7,
}

const textOf = (input: PeriodSummaryInput, id: string) => buildPeriodSummary(input).find((item) => item.id === id)?.text

describe('buildPeriodSummary', () => {
  it('トレーニングの回数・合計と、前の同じ日数との差を文にする', () => {
    expect(textOf(base, 'training')).toBe('トレーニングは4回、合計 13,905kg。前の同じ日数より 126kg 少ない')
    expect(textOf({ ...base, volumeDiff: 500 }, 'training')).toBe('トレーニングは4回、合計 13,905kg。前の同じ日数より 500kg 多い')
    expect(textOf({ ...base, volumeDiff: 0 }, 'training')).toBe('トレーニングは4回、合計 13,905kg。前の同じ日数と同じ')
  })

  it('比べる期間が無いとき（全期間）は、差を書かない', () => {
    expect(textOf({ ...base, volumeDiff: null }, 'training')).toBe('トレーニングは4回、合計 13,905kg')
  })

  it('記録が無い期間は、部位・記録の無い部位の文を出さない', () => {
    const items = buildPeriodSummary({ ...base, trainingCount: 0, totalVolume: 0, bodyParts: [], periodBests: [] })
    expect(items.find((item) => item.id === 'training')?.text).toBe('この期間のトレーニングの記録はまだありません')
    expect(items.some((item) => item.id === 'bodyPart' || item.id === 'missingParts' || item.id === 'best')).toBe(false)
  })

  it('いちばん増えた部位を出す。増えた部位が無ければ、いちばん多い部位と割合を出す', () => {
    expect(textOf(base, 'bodyPart')).toBe('いちばん増えた部位は背（前の期間より +2,430kg）')
    const noGrowth = base.bodyParts.map((part) => ({ ...part, diff: null }))
    expect(textOf({ ...base, bodyParts: noGrowth }, 'bodyPart')).toBe('いちばん多い部位は背（全体の28%）')
  })

  it('主な6部位のうち記録の無い部位を知らせる（有酸素・その他は対象外）', () => {
    expect(textOf(base, 'missingParts')).toBe('脚・腹の記録はありません')
    const all = ['胸', '背', '脚', '肩', '腕', '腹'].map((bodyPart) => ({ bodyPart, volume: 100, diff: null }))
    expect(textOf({ ...base, bodyParts: all }, 'missingParts')).toBeUndefined()
  })

  it('この期間に更新した自己ベストの数と、いちばん新しい1件を出す', () => {
    expect(textOf(base, 'best')).toBe('自己ベストを2種目で更新（ショルダープレス 102.5kg ほか）')
    expect(textOf({ ...base, periodBests: [base.periodBests[0]] }, 'best')).toBe('自己ベストを1種目で更新（ショルダープレス 102.5kg）')
    expect(textOf({ ...base, periodBests: [] }, 'best')).toBeUndefined()
  })

  it('体重は、期間の最初の記録からの変化を出す（小数の誤差を出さない）', () => {
    expect(textOf(base, 'weight')).toBe('体重は 71.4kg。期間の最初の記録（71.7kg）から -0.3kg')
    expect(textOf({ ...base, weights: [70, 70.6] }, 'weight')).toBe('体重は 70.6kg。期間の最初の記録（70.0kg）から +0.6kg')
    expect(textOf({ ...base, weights: [70, 70] }, 'weight')).toBe('体重は 70.0kg。期間の最初の記録（70.0kg）から変わらず')
    expect(textOf({ ...base, weights: [70.04, 70.46] }, 'weight')).toBe('体重は 70.5kg。期間の最初の記録（70.0kg）から +0.5kg')
    expect(textOf({ ...base, weights: [70] }, 'weight')).toBe('体重は 70.0kg（この期間の記録は1回）')
    expect(textOf({ ...base, weights: [] }, 'weight')).toBeUndefined()
  })

  it('睡眠は、記録した日の平均と日数を出す', () => {
    expect(textOf(base, 'sleep')).toBe('睡眠は平均 7.0時間（目標 7時間・記録 3日）')
    expect(textOf({ ...base, targetSleepHours: 0 }, 'sleep')).toBe('睡眠は平均 7.0時間（記録 3日）')
    expect(textOf({ ...base, sleepHours: [] }, 'sleep')).toBeUndefined()
  })

  it('並びは、トレーニング → 部位 → 自己ベスト → 体重 → 睡眠 → 記録の無い部位', () => {
    expect(buildPeriodSummary(base).map((item) => item.id)).toEqual(['training', 'bodyPart', 'best', 'weight', 'sleep', 'missingParts'])
  })

  it('文は、折り返してよい切れ目で分けた parts をつないだ物と同じ', () => {
    buildPeriodSummary(base).forEach((entry) => {
      expect(entry.parts.join('')).toBe(entry.text)
      expect(entry.parts.every((part) => part.length > 0)).toBe(true)
    })
  })
})

describe('orderSummaryForTab', () => {
  const ids = (tab: string) => orderSummaryForTab(buildPeriodSummary(base), tab).map((entry) => entry.id)

  it('今見ているグラフの話を先頭に出す', () => {
    expect(ids('weight')).toEqual(['weight', 'training', 'bodyPart', 'best', 'sleep', 'missingParts'])
    expect(ids('sleep')[0]).toBe('sleep')
  })

  it('トレ×栄養はトレーニングの話が先頭。該当の無いグラフは元の並びのまま', () => {
    expect(ids('trainingNutrition')).toEqual(['training', 'bodyPart', 'best', 'missingParts', 'weight', 'sleep'])
    expect(ids('fatigue')).toEqual(['training', 'bodyPart', 'best', 'weight', 'sleep', 'missingParts'])
  })
})
