import { describe, expect, it } from 'vitest'
import {
  areaPathFor,
  buildAxisTicks,
  buildDateList,
  buildDisplayFatigueSeries,
  buildDisplaySleepHoursSeries,
  buildDisplayWeightSeries,
  calculateDenseMovingAverage,
  calculateMovingAverage,
  computeScale,
  DISPLAY_HEIGHT,
  DISPLAY_WIDTH,
  formatShortDate,
  getPeriodGoalMultiplier,
  getPeriodRange,
  getTrendTone,
  MARGIN_LEFT,
  MARGIN_TOP,
  pointsFor,
  resolveFatigueOnOrBefore,
  resolveSleepHoursOnOrBefore,
  resolveWeightOnOrBefore,
  shouldShowLabel,
  bucketDailyVolume,
  computeNiceScale,
  formatAxisAmount,
  toDateKey,
  TREND_DIRECTION,
  valueToX,
  valueToY,
} from '../chartHelpers'

const TODAY = new Date(2026, 7, 23) // 2026-08-23

describe('formatShortDate', () => {
  it('YYYY-MM-DDをMM/DDに短縮する', () => {
    expect(formatShortDate('2026-08-23')).toBe('08/23')
  })
})

describe('toDateKey', () => {
  it('ゼロ埋めしたYYYY-MM-DD文字列を返す', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('getPeriodRange', () => {
  it('week: 日〜土の7日間でtodayを含む', () => {
    const { start, end } = getPeriodRange('week', TODAY)
    expect(start.getDay()).toBe(0)
    expect(end.getDay()).toBe(6)
    expect(Math.round((end.getTime() - start.getTime()) / 86_400_000)).toBe(6)
    expect(start.getTime()).toBeLessThanOrEqual(TODAY.getTime())
    expect(end.getTime()).toBeGreaterThanOrEqual(TODAY.getTime())
  })

  it('month: 月初〜月末', () => {
    const { start, end } = getPeriodRange('month', TODAY)
    expect(start.getDate()).toBe(1)
    expect(start.getMonth()).toBe(7)
    expect(end.getMonth()).toBe(7)
    expect(end.getDate()).toBe(31) // 8月は31日まで
  })

  it('quarter: today基準で3ヶ月前+1日〜today', () => {
    const { start, end } = getPeriodRange('quarter', TODAY)
    expect(start).toEqual(new Date(2026, 4, 24))
    expect(end).toEqual(TODAY)
  })

  it('all: earliestDateが無ければtodayを開始日とする', () => {
    const { start, end } = getPeriodRange('all', TODAY)
    expect(start).toEqual(TODAY)
    expect(end).toEqual(TODAY)
  })

  it('all: earliestDateがあればそれを開始日とする', () => {
    const earliest = new Date(2026, 0, 1)
    const { start } = getPeriodRange('all', TODAY, earliest)
    expect(start).toEqual(earliest)
  })
})

describe('getPeriodGoalMultiplier', () => {
  it('week=0.25 / month=1 / quarter=3', () => {
    expect(getPeriodGoalMultiplier('week', TODAY)).toBe(0.25)
    expect(getPeriodGoalMultiplier('month', TODAY)).toBe(1)
    expect(getPeriodGoalMultiplier('quarter', TODAY)).toBe(3)
  })

  it('all: earliestDateからtodayまでの月数（両端含む）', () => {
    const earliest = new Date(2026, 5, 1) // 6月
    expect(getPeriodGoalMultiplier('all', TODAY, earliest)).toBe(3) // 6,7,8月の3ヶ月
  })

  it('all: earliestDateが無ければ1', () => {
    expect(getPeriodGoalMultiplier('all', TODAY)).toBe(1)
  })
})

describe('buildDateList', () => {
  it('start〜endの全日付をYYYY-MM-DDで列挙する', () => {
    const dates = buildDateList(new Date(2026, 7, 1), new Date(2026, 7, 3))
    expect(dates).toEqual(['2026-08-01', '2026-08-02', '2026-08-03'])
  })
})

describe('computeScale', () => {
  it('値にばらつきがある場合はpadRatio分の余白を持たせる', () => {
    const { min, range } = computeScale([10, 20], 0.1)
    expect(min).toBeCloseTo(10 - 1) // rawRange=10, pad=10*0.1=1
    expect(range).toBeCloseTo(10 + 2)
  })

  it('全て同じ値の場合はabs(min)*0.1（最小1）を余白にする', () => {
    const { min, range } = computeScale([50, 50])
    expect(min).toBeCloseTo(50 - 5) // pad = max(1, 50*0.1) = 5
    expect(range).toBeCloseTo(10)
  })

  it('値が0のみの場合はpad=1になる', () => {
    const { min, range } = computeScale([0])
    expect(min).toBe(-1)
    expect(range).toBe(2)
  })
})

describe('valueToY / valueToX', () => {
  it('valueToY: minの値はグラフ下端に配置される', () => {
    expect(valueToY(0, 0, 100)).toBeCloseTo(MARGIN_TOP + DISPLAY_HEIGHT)
  })

  it('valueToY: min+rangeの値はグラフ上端に配置される', () => {
    expect(valueToY(100, 0, 100)).toBeCloseTo(MARGIN_TOP)
  })

  it('valueToX: 要素が1件のみなら中央に配置される', () => {
    expect(valueToX(0, 1)).toBeCloseTo(MARGIN_LEFT + DISPLAY_WIDTH / 2)
  })

  it('valueToX: 先頭は左端、末尾は右端', () => {
    const count = 5
    const first = valueToX(0, count)
    const last = valueToX(count - 1, count)
    expect(first).toBeLessThan(last)
  })
})

describe('pointsFor / areaPathFor', () => {
  it('pointsForは値の数だけ座標文字列を返す', () => {
    const points = pointsFor([10, 20, 30], 0, 100)
    expect(points).toHaveLength(3)
    points.forEach((p) => expect(p).toMatch(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/))
  })

  it('areaPathForは空配列で空文字を返す', () => {
    expect(areaPathFor([], 0, 100)).toBe('')
  })

  it('areaPathForはM...Zで閉じたパスを返す', () => {
    const path = areaPathFor([10, 20], 0, 100)
    expect(path.startsWith('M ')).toBe(true)
    expect(path.endsWith('Z')).toBe(true)
  })
})

describe('shouldShowLabel', () => {
  it('総数がmaxLabels以下なら常にtrue', () => {
    expect(shouldShowLabel(3, 5, 8)).toBe(true)
  })

  it('末尾のインデックスは常にtrue', () => {
    expect(shouldShowLabel(29, 30, 8)).toBe(true)
  })

  it('間引き間隔に応じてfalseを返す', () => {
    // total=30, maxLabels=8 -> step=ceil(30/8)=4
    expect(shouldShowLabel(1, 30, 8)).toBe(false)
    expect(shouldShowLabel(4, 30, 8)).toBe(true)
  })
})

describe('calculateMovingAverage', () => {
  it('0以下の値は平均対象から除外する', () => {
    const records = [
      { date: '2026-08-20', value: 10 },
      { date: '2026-08-21', value: 0 },
      { date: '2026-08-22', value: 20 },
    ]
    const result = calculateMovingAverage(records, 'date', 'value')
    expect(result).toHaveLength(2)
    expect(result.map((r) => r.date)).toEqual(['2026-08-20', '2026-08-22'])
  })

  it('除外条件は「0より大きい」ため、0や負の値は除外し僅かな正の値は含める（境界値）', () => {
    const records = [
      { date: '2026-08-20', value: -0.001 },
      { date: '2026-08-21', value: 0 },
      { date: '2026-08-22', value: 0.001 },
    ]
    const result = calculateMovingAverage(records, 'date', 'value')
    expect(result.map((r) => r.date)).toEqual(['2026-08-22'])
  })

  it('除外されたレコードは自分の日だけでなく後続レコードの窓平均からも消える', () => {
    // 08-21(0、除外対象)を挟んでも、08-22の7日窓平均は08-20と08-22の2件のみで計算される
    const records = [
      { date: '2026-08-20', value: 10 },
      { date: '2026-08-21', value: 0 },
      { date: '2026-08-22', value: 20 },
    ]
    const result = calculateMovingAverage(records, 'date', 'value', 7)
    const aug22 = result.find((r) => r.date === '2026-08-22')!
    expect(aug22.movingAvg).toBe(15) // (10+20)/2、08-21は分母にも含まれない
  })

  it('直近7日以内の記録のみで平均する', () => {
    const records = [
      { date: '2026-08-01', value: 100 }, // window外
      { date: '2026-08-20', value: 10 },
      { date: '2026-08-22', value: 20 },
    ]
    const result = calculateMovingAverage(records, 'date', 'value', 7)
    const last = result[result.length - 1]
    expect(last.date).toBe('2026-08-22')
    expect(last.actual).toBe(20)
    expect(last.movingAvg).toBe(15) // (10+20)/2、08-01は7日窓外
  })
})

describe('resolveWeightOnOrBefore', () => {
  const conditions = [
    { date: '2026-08-01', weight: 70 },
    { date: '2026-08-03', weight: 0 }, // 体重未入力の日
    { date: '2026-08-05', weight: 69.5 },
    { date: '2026-08-07', weight: 0 },
  ]

  it('対象日に実測があればその値を返す', () => {
    expect(resolveWeightOnOrBefore(conditions, '2026-08-05')).toBe(69.5)
  })

  it('対象日に実測がなければ直近過去の実測値を引き継ぐ', () => {
    expect(resolveWeightOnOrBefore(conditions, '2026-08-07')).toBe(69.5)
    expect(resolveWeightOnOrBefore(conditions, '2026-08-03')).toBe(70)
  })

  it('対象日以降の実測は参照しない', () => {
    expect(resolveWeightOnOrBefore(conditions, '2026-07-31')).toBeNull()
  })

  it('実測が1件もなければnull', () => {
    expect(resolveWeightOnOrBefore([{ date: '2026-08-01', weight: 0 }], '2026-08-10')).toBeNull()
  })
})

describe('buildDisplayWeightSeries', () => {
  const conditions = [
    { date: '2026-08-01', weight: 70 },
    { date: '2026-08-02', weight: 0 }, // 体重未入力 → 08-01を引き継ぐ
    { date: '2026-08-04', weight: 69 },
    { date: '2026-08-06', weight: 0 }, // → 08-04を引き継ぐ
  ]

  it('期間内の各記録日を実測または直近引き継ぎで解決する', () => {
    const result = buildDisplayWeightSeries(conditions, '2026-08-01', '2026-08-06')
    expect(result).toEqual([
      { date: '2026-08-01', weight: 70, isActual: true },
      { date: '2026-08-02', weight: 70, isActual: false },
      { date: '2026-08-04', weight: 69, isActual: true },
      { date: '2026-08-06', weight: 69, isActual: false },
    ])
  })

  it('引き継ぐ実測がまだ無い先頭の日は系列から除外する', () => {
    const withLeadingGap = [
      { date: '2026-08-01', weight: 0 },
      { date: '2026-08-02', weight: 68 },
    ]
    const result = buildDisplayWeightSeries(withLeadingGap, '2026-08-01', '2026-08-02')
    expect(result).toEqual([{ date: '2026-08-02', weight: 68, isActual: true }])
  })

  it('期間外の記録は引き継ぎ元として使うが系列には含めない', () => {
    const result = buildDisplayWeightSeries(conditions, '2026-08-05', '2026-08-06')
    expect(result).toEqual([{ date: '2026-08-06', weight: 69, isActual: false }])
  })
})

// 睡眠時間0時間表示バグ対応（Phase 1-2、2026年9月14日）：resolveWeightOnOrBefore・
// buildDisplayWeightSeriesと同型のテスト構成を横展開。
describe('resolveSleepHoursOnOrBefore', () => {
  const conditions = [
    { date: '2026-08-01', sleepHours: 7 },
    { date: '2026-08-03', sleepHours: 0 }, // 睡眠時間未入力の日
    { date: '2026-08-05', sleepHours: 6.5 },
    { date: '2026-08-07', sleepHours: 0 },
  ]

  it('対象日に実測があればその値を返す', () => {
    expect(resolveSleepHoursOnOrBefore(conditions, '2026-08-05')).toBe(6.5)
  })

  it('対象日に実測がなければ直近過去の実測値を引き継ぐ', () => {
    expect(resolveSleepHoursOnOrBefore(conditions, '2026-08-07')).toBe(6.5)
    expect(resolveSleepHoursOnOrBefore(conditions, '2026-08-03')).toBe(7)
  })

  it('対象日以降の実測は参照しない', () => {
    expect(resolveSleepHoursOnOrBefore(conditions, '2026-07-31')).toBeNull()
  })

  it('実測が1件もなければnull', () => {
    expect(resolveSleepHoursOnOrBefore([{ date: '2026-08-01', sleepHours: 0 }], '2026-08-10')).toBeNull()
  })
})

describe('buildDisplaySleepHoursSeries', () => {
  const conditions = [
    { date: '2026-08-01', sleepHours: 7 },
    { date: '2026-08-02', sleepHours: 0 }, // 睡眠時間未入力 → 08-01を引き継ぐ
    { date: '2026-08-04', sleepHours: 6 },
    { date: '2026-08-06', sleepHours: 0 }, // → 08-04を引き継ぐ
  ]

  it('期間内の各記録日を実測または直近引き継ぎで解決する', () => {
    const result = buildDisplaySleepHoursSeries(conditions, '2026-08-01', '2026-08-06')
    expect(result).toEqual([
      { date: '2026-08-01', sleepHours: 7, isActual: true },
      { date: '2026-08-02', sleepHours: 7, isActual: false },
      { date: '2026-08-04', sleepHours: 6, isActual: true },
      { date: '2026-08-06', sleepHours: 6, isActual: false },
    ])
  })

  it('引き継ぐ実測がまだ無い先頭の日は系列から除外する', () => {
    const withLeadingGap = [
      { date: '2026-08-01', sleepHours: 0 },
      { date: '2026-08-02', sleepHours: 8 },
    ]
    const result = buildDisplaySleepHoursSeries(withLeadingGap, '2026-08-01', '2026-08-02')
    expect(result).toEqual([{ date: '2026-08-02', sleepHours: 8, isActual: true }])
  })

  it('期間外の記録は引き継ぎ元として使うが系列には含めない', () => {
    const result = buildDisplaySleepHoursSeries(conditions, '2026-08-05', '2026-08-06')
    expect(result).toEqual([{ date: '2026-08-06', sleepHours: 6, isActual: false }])
  })
})

// 疲労度0値表示バグ対応（Phase 1-2、2026年9月14日）：FatigueLevelの真ん中の値(3)は
// 実測でも起こり得るため、数値センチネルではなくundefinedを「未記録」の判定基準にする
// （weight/sleepHoursの>0判定とは異なる点に注意）。
describe('resolveFatigueOnOrBefore', () => {
  const conditions: { date: string; fatigue: 1 | 2 | 3 | 4 | 5 | undefined }[] = [
    { date: '2026-08-01', fatigue: 2 },
    { date: '2026-08-03', fatigue: undefined }, // 疲労度未記録の日
    { date: '2026-08-05', fatigue: 3 }, // 実測3（デフォルト値と同じ値だが実測扱い）
    { date: '2026-08-07', fatigue: undefined },
  ]

  it('対象日に実測があればその値を返す（実測3も正しく実測として扱う）', () => {
    expect(resolveFatigueOnOrBefore(conditions, '2026-08-05')).toBe(3)
  })

  it('対象日に実測がなければ直近過去の実測値を引き継ぐ', () => {
    expect(resolveFatigueOnOrBefore(conditions, '2026-08-07')).toBe(3)
    expect(resolveFatigueOnOrBefore(conditions, '2026-08-03')).toBe(2)
  })

  it('対象日以降の実測は参照しない', () => {
    expect(resolveFatigueOnOrBefore(conditions, '2026-07-31')).toBeNull()
  })

  it('実測が1件もなければnull', () => {
    expect(resolveFatigueOnOrBefore([{ date: '2026-08-01', fatigue: undefined }], '2026-08-10')).toBeNull()
  })
})

describe('buildDisplayFatigueSeries', () => {
  const conditions: { date: string; fatigue: 1 | 2 | 3 | 4 | 5 | undefined }[] = [
    { date: '2026-08-01', fatigue: 2 },
    { date: '2026-08-02', fatigue: undefined }, // 疲労度未記録 → 08-01を引き継ぐ
    { date: '2026-08-04', fatigue: 3 },
    { date: '2026-08-06', fatigue: undefined }, // → 08-04を引き継ぐ
  ]

  it('期間内の各記録日を実測または直近引き継ぎで解決する', () => {
    const result = buildDisplayFatigueSeries(conditions, '2026-08-01', '2026-08-06')
    expect(result).toEqual([
      { date: '2026-08-01', fatigue: 2, isActual: true },
      { date: '2026-08-02', fatigue: 2, isActual: false },
      { date: '2026-08-04', fatigue: 3, isActual: true },
      { date: '2026-08-06', fatigue: 3, isActual: false },
    ])
  })

  it('引き継ぐ実測がまだ無い先頭の日は系列から除外する', () => {
    const withLeadingGap: { date: string; fatigue: 1 | 2 | 3 | 4 | 5 | undefined }[] = [
      { date: '2026-08-01', fatigue: undefined },
      { date: '2026-08-02', fatigue: 4 },
    ]
    const result = buildDisplayFatigueSeries(withLeadingGap, '2026-08-01', '2026-08-02')
    expect(result).toEqual([{ date: '2026-08-02', fatigue: 4, isActual: true }])
  })

  it('期間外の記録は引き継ぎ元として使うが系列には含めない', () => {
    const result = buildDisplayFatigueSeries(conditions, '2026-08-05', '2026-08-06')
    expect(result).toEqual([{ date: '2026-08-06', fatigue: 3, isActual: false }])
  })
})

describe('TREND_DIRECTION / getTrendTone', () => {
  it('体重・疲労度は減少が良い方向', () => {
    expect(TREND_DIRECTION.weight).toBe('lower_is_better')
    expect(TREND_DIRECTION.fatigue_level).toBe('lower_is_better')
  })

  it('睡眠時間は増加が良い方向', () => {
    expect(TREND_DIRECTION.sleep_hours).toBe('higher_is_better')
  })

  it('差分が閾値未満ならneutral', () => {
    expect(getTrendTone('weight', 0.01)).toBe('neutral')
  })

  it('体重が増えたらalert、減ったらgood', () => {
    expect(getTrendTone('weight', 1)).toBe('alert')
    expect(getTrendTone('weight', -1)).toBe('good')
  })

  it('睡眠時間が増えたらgood、減ったらalert', () => {
    expect(getTrendTone('sleep_hours', 1)).toBe('good')
    expect(getTrendTone('sleep_hours', -1)).toBe('alert')
  })
})

describe('calculateDenseMovingAverage', () => {
  it('休養日の0も平均に含める', () => {
    const series = [
      { date: '2026-08-01', volume: 100 },
      { date: '2026-08-02', volume: 0 },
    ]
    const result = calculateDenseMovingAverage(series, 7)
    expect(result[1].movingAvg).toBe(50) // (100+0)/2
  })

  it('windowSizeを超えるデータは古い分を含めない', () => {
    const series = Array.from({ length: 10 }, (_, i) => ({ date: `day${i}`, volume: 10 }))
    series[9].volume = 100 // 直近1件だけ大きい
    const result = calculateDenseMovingAverage(series, 7)
    // 直近7件(index3-9)のうち6件は10、1件は100 -> (6*10+100)/7
    expect(result[9].movingAvg).toBeCloseTo((6 * 10 + 100) / 7, 1)
  })
})

describe('buildAxisTicks', () => {
  it('4つの目盛りを返し、両端がmin/min+rangeに一致する', () => {
    const ticks = buildAxisTicks(10, 20, 1)
    expect(ticks).toHaveLength(4)
    expect(Number(ticks[ticks.length - 1].label)).toBeCloseTo(10)
    expect(Number(ticks[0].label)).toBeCloseTo(30)
  })
})

describe('computeNiceScale（切りのよい目盛り）', () => {
  it('範囲を3等分した目盛りが切りのよい数字になり、データ全体を含む', () => {
    expect(computeNiceScale([69.8, 71.9])).toEqual({ min: 69, range: 3 })
    expect(computeNiceScale([0, 100, 115])).toEqual({ min: 0, range: 150 })
    expect(computeNiceScale([1, 5, 2.6])).toEqual({ min: 0, range: 6 })
  })

  it('floorZero は下限を 0 にする', () => {
    expect(computeNiceScale([2100, 5386], { floorZero: true })).toEqual({ min: 0, range: 6000 })
    expect(computeNiceScale([0, 0], { floorZero: true })).toEqual({ min: 0, range: 1.5 })
  })

  it('decimals を渡すと、その桁で表せない刻み（1桁表示で 0.25 など）を選ばない', () => {
    // 幅 0.7：decimals なしなら刻み 0.25、1桁なら 0.5
    expect(computeNiceScale([71.0, 71.7])).toEqual({ min: 71, range: 0.75 })
    expect(computeNiceScale([71.0, 71.7], { decimals: 1 })).toEqual({ min: 71, range: 1.5 })
    // 幅がとても小さくても、刻みは 0.1 より細かくしない
    expect(computeNiceScale([70.0, 70.05], { decimals: 1 })).toEqual({ min: 70, range: 0.3 })
    // 0桁なら刻みは整数
    expect(computeNiceScale([500, 507], { decimals: 0 })).toEqual({ min: 500, range: 15 })
  })

  it('値が1つでも幅が 0 にならない', () => {
    const scale = computeNiceScale([70])
    expect(scale.range).toBeGreaterThan(0)
    expect(scale.min).toBeLessThanOrEqual(70)
    expect(scale.min + scale.range).toBeGreaterThanOrEqual(70)
  })

  it('さまざまな範囲で、下限以上・上限以下にデータが収まる', () => {
    for (const [low, high] of [[0.31, 0.94], [57, 103.5], [980, 21222], [6.3, 6.31], [-15, 115]]) {
      const { min, range } = computeNiceScale([low, high])
      expect(min).toBeLessThanOrEqual(low)
      expect(min + range).toBeGreaterThanOrEqual(high)
    }
  })
})

describe('formatAxisAmount', () => {
  it('1万未満は3桁区切り、1万以上は万で表す', () => {
    expect(formatAxisAmount(2000)).toBe('2,000')
    expect(formatAxisAmount(15000)).toBe('1.5万')
    expect(formatAxisAmount(0)).toBe('0')
    // 軸の最大値が1万以上なら、1万未満の目盛りも万で表す
    expect(formatAxisAmount(5000, 15000)).toBe('0.5万')
    expect(formatAxisAmount(0, 15000)).toBe('0')
  })
})

describe('bucketDailyVolume（棒グラフ用のまとまり）', () => {
  const days = (start: string, count: number, volume = 100) =>
    Array.from({ length: count }, (_, index) => {
      const date = new Date(`${start}T00:00:00Z`)
      date.setUTCDate(date.getUTCDate() + index)
      return { date: date.toISOString().slice(0, 10), volume }
    })

  it('14日以下は1日ごと。今日より先の日は合計に入れず、途中にする', () => {
    const buckets = bucketDailyVolume(days('2026-12-06', 7), '2026-12-08')
    expect(buckets).toHaveLength(7)
    expect(buckets[2]).toEqual({ start: '2026-12-08', end: '2026-12-08', volume: 100, inProgress: false })
    expect(buckets[3]).toEqual({ start: '2026-12-09', end: '2026-12-09', volume: 0, inProgress: true })
  })

  it('15〜120日は先頭から7日ごと。今日を含むまとまりは今日までの合計で、途中にする', () => {
    const buckets = bucketDailyVolume(days('2026-12-01', 31), '2026-12-10')
    expect(buckets.map((bucket) => bucket.start)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'])
    expect(buckets[0]).toEqual({ start: '2026-12-01', end: '2026-12-07', volume: 700, inProgress: false })
    expect(buckets[1]).toEqual({ start: '2026-12-08', end: '2026-12-14', volume: 300, inProgress: true })
    expect(buckets[2].volume).toBe(0)
  })

  it('7日に満たない最後のまとまりは途中にする', () => {
    const buckets = bucketDailyVolume(days('2026-09-10', 90), '2026-12-08')
    expect(buckets).toHaveLength(13)
    expect(buckets[11].inProgress).toBe(false)
    expect(buckets[12]).toMatchObject({ start: '2026-12-03', end: '2026-12-08', volume: 600, inProgress: true })
  })

  it('121日以上は暦の月ごと。月末まで無い最後の月は途中にする', () => {
    const buckets = bucketDailyVolume(days('2026-07-15', 147), '2026-12-08')
    expect(buckets.map((bucket) => bucket.start)).toEqual(['2026-07-15', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'])
    expect(buckets[1]).toEqual({ start: '2026-08-01', end: '2026-08-31', volume: 3100, inProgress: false })
    expect(buckets[5]).toMatchObject({ end: '2026-12-08', volume: 800, inProgress: true })
  })
})
