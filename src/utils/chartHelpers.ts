import type { FatigueLevel } from '../types'

export type Period = 'week' | 'month' | 'quarter' | 'all'

export const CHART_WIDTH = 300
export const CHART_HEIGHT = 180
export const MARGIN_TOP = 16
export const MARGIN_BOTTOM = 16
export const MARGIN_RIGHT = 12
// 2026年12月15日：着せ替え「ライブル」では目盛りの文字が 12px と大きいため、左の余白を 34 から 42 に広げる。
// 今までの見た目では 34 のまま。setChartSkin で切り替える（ES モジュールの let は、読み込んだ側にも反映される）。
export let MARGIN_LEFT = 34
export let DISPLAY_WIDTH = CHART_WIDTH - MARGIN_LEFT - MARGIN_RIGHT
export function setChartSkin(isLiveru: boolean) {
  MARGIN_LEFT = isLiveru ? 42 : 34
  DISPLAY_WIDTH = CHART_WIDTH - MARGIN_LEFT - MARGIN_RIGHT
}
export const DISPLAY_HEIGHT = CHART_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM

export function formatShortDate(date: string) {
  return date.slice(5).replace('-', '/')
}

export function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function getPeriodRange(period: Period, today: Date, earliestDate?: Date) {
  if (period === 'week') {
    const start = new Date(today)
    start.setDate(today.getDate() - today.getDay())
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    return { start, end }
  }

  if (period === 'month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1)
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    return { start, end }
  }

  if (period === 'quarter') {
    const start = new Date(today)
    start.setMonth(today.getMonth() - 3)
    start.setDate(start.getDate() + 1)
    return { start, end: today }
  }

  // all
  return { start: earliestDate ?? today, end: today }
}

/**
 * 月間目標（monthlyTrainingGoal）を選択期間に応じて比例スケールするための倍率。
 * 1週間=1/4, 1ヶ月=1, 3ヶ月=3, 全期間=開始月から現在月までの月数。
 */
export function getPeriodGoalMultiplier(period: Period, today: Date, earliestDate?: Date) {
  if (period === 'week') return 0.25
  if (period === 'month') return 1
  if (period === 'quarter') return 3

  // all
  if (!earliestDate) return 1
  const monthsCount =
    (today.getFullYear() - earliestDate.getFullYear()) * 12 + (today.getMonth() - earliestDate.getMonth()) + 1
  return Math.max(1, monthsCount)
}

export function buildDateList(start: Date, end: Date) {
  const dates: string[] = []
  const cursor = new Date(start)
  while (cursor <= end) {
    dates.push(toDateKey(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return dates
}

export function computeScale(values: number[], padRatio = 0.15) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const rawRange = max - min
  const pad = rawRange === 0 ? Math.max(1, Math.abs(min) * 0.1) : rawRange * padRatio
  const scaleMin = min - pad
  const scaleRange = rawRange === 0 ? pad * 2 : rawRange + pad * 2
  return { min: scaleMin, range: scaleRange }
}

/**
 * 縦軸の目盛りが切りのよい数字になる範囲を返す（2026年12月9日、グラフの見直し）。
 * buildAxisTicks は範囲を 3 等分して 4 本の目盛りを引くので、刻み（1・2・2.5・5 ×10のn乗）の
 * 3 倍がデータ全体を含むように下限と幅を決める。floorZero は下限を 0 に固定する（量を表す棒グラフ用）。
 * decimals は目盛りに出す小数の桁数。刻みがその桁で表せない場合（1桁表示で 0.25 刻みなど）は選ばない。
 */
export function computeNiceScale(values: number[], options: { floorZero?: boolean; decimals?: number } = {}) {
  const intervals = 3
  const finite = values.filter((value) => Number.isFinite(value))
  let low = finite.length > 0 ? Math.min(...finite) : 0
  let high = finite.length > 0 ? Math.max(...finite) : 1
  if (options.floorZero) low = Math.min(0, low)
  if (high === low) {
    const pad = Math.max(1, Math.abs(high) * 0.1)
    high += pad
    if (!options.floorZero) low -= pad
  }
  const rawStep = (high - low) / intervals
  let magnitude = 10 ** Math.floor(Math.log10(rawStep))
  for (let attempt = 0; attempt < 8; attempt += 1) {
    for (const base of [1, 2, 2.5, 5, 10]) {
      const step = base * magnitude
      if (options.decimals !== undefined) {
        const scaled = step * 10 ** options.decimals
        if (scaled < 1 - 1e-9 || Math.abs(scaled - Math.round(scaled)) > 1e-9) continue
      }
      const min = Math.floor(low / step + 1e-9) * step
      if (min + step * intervals >= high - step * 1e-9) {
        const round = (value: number) => Math.round(value * 1e6) / 1e6
        return { min: round(min), range: round(step * intervals) }
      }
    }
    magnitude *= 10
  }
  return { min: low, range: high - low }
}

/**
 * 縦軸の数字。軸の最大値（axisMax）が1万以上なら軸全体を「万」で表し（0・0.5万・1万）、
 * それ未満なら 3 桁区切りにする（1 本の軸で書き方を混ぜない）。
 */
export function formatAxisAmount(value: number, axisMax: number = value) {
  if (Math.abs(axisMax) >= 10000) {
    return value === 0 ? '0' : `${Math.round(value / 1000) / 10}万`
  }
  return Math.round(value).toLocaleString('ja-JP')
}

export type VolumeBucket = {
  /** 先頭の日 */
  start: string
  /** 最後の日 */
  end: string
  volume: number
  /** 期間がまだ終わっていない（今日より先の日を含む）まとまり */
  inProgress: boolean
}

/**
 * 日ごとのボリュームを、棒グラフ用のまとまりにする（2026年12月9日）。
 * 14 日以下は 1 日ごと、120 日以下は先頭から 7 日ごと、それより長い期間は暦の月ごと。
 * today より先の日は合計に入れず、そのまとまりを inProgress にする（全部が先の日なら volume は 0）。
 * days は昇順で渡すこと。
 */
export function bucketDailyVolume(days: { date: string; volume: number }[], today: string): VolumeBucket[] {
  const keyOf = (index: number, date: string) =>
    days.length <= 14 ? date : days.length <= 120 ? `w${Math.floor(index / 7)}` : date.slice(0, 7)
  const buckets: VolumeBucket[] = []
  let currentKey = ''
  days.forEach((day, index) => {
    const key = keyOf(index, day.date)
    if (key !== currentKey) {
      buckets.push({ start: day.date, end: day.date, volume: 0, inProgress: false })
      currentKey = key
    }
    const bucket = buckets[buckets.length - 1]
    bucket.end = day.date
    if (day.date > today) {
      bucket.inProgress = true
    } else {
      bucket.volume += day.volume
    }
  })
  // 月ごとのとき、最後の月は月末まで日が無くても途中として扱う（今日が月末でない場合）
  if (days.length > 120 && buckets.length > 0) {
    const last = buckets[buckets.length - 1]
    const [year, month] = last.end.split('-').map(Number)
    const monthEnd = new Date(year, month, 0).getDate()
    if (Number(last.end.slice(8, 10)) < monthEnd) last.inProgress = true
  }
  // 7 日ごとのとき、最後のまとまりが 7 日に満たなければ途中として扱う
  if (days.length > 14 && days.length <= 120 && days.length % 7 !== 0 && buckets.length > 0) {
    buckets[buckets.length - 1].inProgress = true
  }
  return buckets
}

export function valueToY(value: number, min: number, range: number) {
  return MARGIN_TOP + DISPLAY_HEIGHT - ((value - min) / range) * DISPLAY_HEIGHT
}

export function valueToX(index: number, count: number) {
  if (count <= 1) {
    return MARGIN_LEFT + DISPLAY_WIDTH / 2
  }
  return MARGIN_LEFT + (DISPLAY_WIDTH * index) / (count - 1)
}

export function pointsFor(values: number[], min: number, range: number) {
  return values.map((value, index) => `${valueToX(index, values.length)},${valueToY(value, min, range)}`)
}

export function areaPathFor(values: number[], min: number, range: number) {
  if (values.length === 0) {
    return ''
  }
  const bottomY = MARGIN_TOP + DISPLAY_HEIGHT
  const points = pointsFor(values, min, range)
  const firstX = valueToX(0, values.length)
  const lastX = valueToX(values.length - 1, values.length)
  return `M ${firstX},${bottomY} L ${points.join(' L ')} L ${lastX},${bottomY} Z`
}

export function shouldShowLabel(index: number, total: number, maxLabels = 8) {
  if (total <= maxLabels) {
    return true
  }
  const step = Math.ceil(total / maxLabels)
  return index % step === 0 || index === total - 1
}

export interface MAPoint {
  date: string // YYYY-MM-DD
  actual: number // 本日実測値
  movingAvg: number // 7日移動平均値
}

/**
 * 任意のレコード配列から指定キーの7日移動平均（過去データが存在する日数分で平均、
 * 欠損は許容する）を動的計算する。DBにはキャッシュせず、呼び出しのたびに算出する方針
 * （ACWR機能・src/utils/acwrHelpers.tsと同じ設計思想）。
 * 計算コスト（windowItemsのfilterによる全件スキャン）は現状のデータ量では
 * 問題にならないため、最適化は行っていない（将来的な改善余地として認識のみ）。
 */
export function calculateMovingAverage<T>(
  records: T[],
  dateKey: keyof T,
  valueKey: keyof T,
  windowSize = 7,
): MAPoint[] {
  const sorted = [...records]
    .filter((record) => typeof record[valueKey] === 'number' && (record[valueKey] as number) > 0)
    .sort((a, b) => String(a[dateKey]).localeCompare(String(b[dateKey])))

  return sorted.map((current) => {
    const currentDate = new Date(String(current[dateKey]))
    const windowStartDate = new Date(currentDate)
    windowStartDate.setDate(windowStartDate.getDate() - (windowSize - 1))

    const windowItems = sorted.filter((item) => {
      const itemDate = new Date(String(item[dateKey]))
      return itemDate >= windowStartDate && itemDate <= currentDate
    })

    const sum = windowItems.reduce((acc, item) => acc + (item[valueKey] as number), 0)
    const avg = sum / (windowItems.length || 1)

    return {
      date: String(current[dateKey]),
      actual: current[valueKey] as number,
      movingAvg: Math.round(avg * 10) / 10,
    }
  })
}

// 体重0kg表示バグ対応（2026年9月3日）：daily_conditions.weight は null 許容で、
// 「体調は記録したが体重は未入力」の日や、AI日次コメント cron・Apple Health の
// 睡眠のみ同期などが作った行は weight が 0 になる（rowToDailyCondition で null→0）。
// トレンド表示ではその日を 0kg として描かず「その日以前で直近の実測体重」を
// そのまま引き継ぐ。DB には架空の行を作らず、表示ロジック側でのみ補完する。
export function resolveWeightOnOrBefore(
  conditions: { date: string; weight: number }[],
  dateKey: string,
): number | null {
  let best: { date: string; weight: number } | null = null
  for (const condition of conditions) {
    if (condition.weight > 0 && condition.date <= dateKey && (best === null || condition.date > best.date)) {
      best = condition
    }
  }
  return best ? best.weight : null
}

export type DisplayWeightPoint = { date: string; weight: number; isActual: boolean }

// 指定期間の各体調記録日について、体重を「その日の実測値（>0）」または
// 「その日以前の直近実測値の引き継ぎ」で解決した系列を返す。引き継ぐべき実測が
// 一度も存在しない先頭の日（carried が null）は系列から除外する。
export function buildDisplayWeightSeries(
  sortedConditions: { date: string; weight: number }[],
  periodStartKey: string,
  periodEndKey: string,
): DisplayWeightPoint[] {
  const result: DisplayWeightPoint[] = []
  for (const condition of sortedConditions) {
    if (condition.date < periodStartKey || condition.date > periodEndKey) {
      continue
    }
    if (condition.weight > 0) {
      result.push({ date: condition.date, weight: condition.weight, isActual: true })
      continue
    }
    const carried = resolveWeightOnOrBefore(sortedConditions, condition.date)
    if (carried != null) {
      result.push({ date: condition.date, weight: carried, isActual: false })
    }
  }
  return result
}

// 睡眠時間0時間表示バグ対応（Phase 1-2、2026年9月14日。体重0kg表示バグ（2026年9月3日、
// resolveWeightOnOrBefore・buildDisplayWeightSeries参照）と同型のバグを横展開）：
// daily_conditions.sleep_hours は null 許容で、「体調は記録したが睡眠時間は未入力」の日や、
// 部分列upsert（upsertWeightOnly・Apple Health同期のhandleSleep以外の専用upsert等）が
// 作った行は sleep_hours が 0 になる（rowToDailyCondition で null→0）。トレンド表示では
// その日を0時間として描かず「その日以前で直近の実測睡眠時間」をそのまま引き継ぐ。
// DBには架空の行を作らず、表示ロジック側でのみ補完する。
// 【既知の制限】weightの0kgは物理的にあり得ない値のため安全な判定基準になるが、
// 睡眠時間はConditionForm.tsxのバリデーションが0以上を許容しており（徹夜等の正当な
// 入力として0時間もあり得る）、0を「未記録」とみなす本判定は理論上の誤判定余地が残る。
// 実運用上の発生頻度は極めて低いと判断し、weightと同じ判定方式を踏襲する（判断理由、
// ユーザー確認済み）。
export function resolveSleepHoursOnOrBefore(
  conditions: { date: string; sleepHours: number }[],
  dateKey: string,
): number | null {
  let best: { date: string; sleepHours: number } | null = null
  for (const condition of conditions) {
    if (condition.sleepHours > 0 && condition.date <= dateKey && (best === null || condition.date > best.date)) {
      best = condition
    }
  }
  return best ? best.sleepHours : null
}

export type DisplaySleepHoursPoint = { date: string; sleepHours: number; isActual: boolean }

// 指定期間の各体調記録日について、睡眠時間を「その日の実測値（>0）」または
// 「その日以前の直近実測値の引き継ぎ」で解決した系列を返す。引き継ぐべき実測が
// 一度も存在しない先頭の日（carried が null）は系列から除外する
// （buildDisplayWeightSeriesと同型のロジック）。
export function buildDisplaySleepHoursSeries(
  sortedConditions: { date: string; sleepHours: number }[],
  periodStartKey: string,
  periodEndKey: string,
): DisplaySleepHoursPoint[] {
  const result: DisplaySleepHoursPoint[] = []
  for (const condition of sortedConditions) {
    if (condition.date < periodStartKey || condition.date > periodEndKey) {
      continue
    }
    if (condition.sleepHours > 0) {
      result.push({ date: condition.date, sleepHours: condition.sleepHours, isActual: true })
      continue
    }
    const carried = resolveSleepHoursOnOrBefore(sortedConditions, condition.date)
    if (carried != null) {
      result.push({ date: condition.date, sleepHours: carried, isActual: false })
    }
  }
  return result
}

// 疲労度0値表示バグ対応（Phase 1-2、2026年9月14日）：weight/sleepHoursと異なり、
// FatigueLevel（1〜5）の真ん中の値である3は、ConditionForm.tsxの5択チップの1つとして
// 実際に選択されうる正当な値のため、数値センチネル方式（>0判定）では「実測の3」と
// 「未記録（旧実装ではnull→3にデフォルト変換されていた）」を区別できない
// （ユーザー確認済みの判断）。このためsrc/api/dailyConditions.tsのrowToDailyConditionは
// null→3への変換を行わず、DailyCondition.fatigueをFatigueLevel | undefinedとして
// 未記録をそのままundefinedで伝播させる。ここでは「undefined = 未記録」を判定基準にする。
export function resolveFatigueOnOrBefore(
  conditions: { date: string; fatigue: FatigueLevel | undefined }[],
  dateKey: string,
): FatigueLevel | null {
  let best: { date: string; fatigue: FatigueLevel } | null = null
  for (const condition of conditions) {
    if (condition.fatigue !== undefined && condition.date <= dateKey && (best === null || condition.date > best.date)) {
      best = { date: condition.date, fatigue: condition.fatigue }
    }
  }
  return best ? best.fatigue : null
}

export type DisplayFatiguePoint = { date: string; fatigue: FatigueLevel; isActual: boolean }

// 指定期間の各体調記録日について、疲労度を「その日の実測値（undefinedでない）」または
// 「その日以前の直近実測値の引き継ぎ」で解決した系列を返す。引き継ぐべき実測が
// 一度も存在しない先頭の日（carried が null）は系列から除外する。
export function buildDisplayFatigueSeries(
  sortedConditions: { date: string; fatigue: FatigueLevel | undefined }[],
  periodStartKey: string,
  periodEndKey: string,
): DisplayFatiguePoint[] {
  const result: DisplayFatiguePoint[] = []
  for (const condition of sortedConditions) {
    if (condition.date < periodStartKey || condition.date > periodEndKey) {
      continue
    }
    if (condition.fatigue !== undefined) {
      result.push({ date: condition.date, fatigue: condition.fatigue, isActual: true })
      continue
    }
    const carried = resolveFatigueOnOrBefore(sortedConditions, condition.date)
    if (carried != null) {
      result.push({ date: condition.date, fatigue: carried, isActual: false })
    }
  }
  return result
}

/**
 * 指標ごとに「増加が良いか、減少が良いか」を一箇所で管理する設定。
 * 新しい指標を追加する場合はここに1行追加するだけでトレンドバッジの色分けに反映される。
 */
export type TrendMetricKey = 'weight' | 'sleep_hours' | 'fatigue_level'

export const TREND_DIRECTION: Record<TrendMetricKey, 'lower_is_better' | 'higher_is_better'> = {
  weight: 'lower_is_better',
  sleep_hours: 'higher_is_better',
  fatigue_level: 'lower_is_better',
}

/**
 * 差分（diff = 現在値 - 比較対象値）から、指標ごとの向き設定を踏まえてトレンドバッジの
 * トーン（good=改善方向/alert=悪化方向/neutral=ほぼ変化なし）を判定する。
 * Dashboard.tsx（Phase 3）で確立していた個別のweightTrend/sleepTrend/fatigueTrend
 * ロジックを、指標横断で再利用できる形に共通化したもの。
 */
export function getTrendTone(
  metricKey: TrendMetricKey,
  diff: number,
  neutralThreshold = 0.05,
): 'good' | 'alert' | 'neutral' {
  if (Math.abs(diff) < neutralThreshold) {
    return 'neutral'
  }
  const direction = TREND_DIRECTION[metricKey]
  const isIncrease = diff > 0
  if (direction === 'higher_is_better') {
    return isIncrease ? 'good' : 'alert'
  }
  return isIncrease ? 'alert' : 'good'
}

export interface DenseMAPoint {
  date: string
  movingAvg: number
}

/**
 * 日付に欠損がない連続した日次系列（休養日も0として含む）に対して、
 * 直近windowSize日間の単純移動平均を計算する。calculateMovingAverageは
 * 値が0以下/非数値のレコードを平均対象から除外する設計（体重・睡眠時間等、
 * 「記録がない日」を除外して平均したい指標向け）だが、トレーニングボリュームの
 * ような活動量指標では休養日の0も平均に含めて「週あたりの負荷」を正しく
 * 表現する必要があるため、calculateMovingAverageは流用せず専用の関数として
 * 分離した（2026年8月18日、進捗グラフ トレーニング画面刷新v2の判断）。
 * seriesは呼び出し側でbuildDateList等により1日も欠けなく作成されている前提
 * （インデックスベースの単純な範囲平均のため、日付の欠損があると不正確になる）。
 */
export function calculateDenseMovingAverage(
  series: { date: string; volume: number }[],
  windowSize = 7,
): DenseMAPoint[] {
  return series.map((point, index) => {
    const windowStart = Math.max(0, index - (windowSize - 1))
    const windowItems = series.slice(windowStart, index + 1)
    const sum = windowItems.reduce((acc, item) => acc + item.volume, 0)
    return {
      date: point.date,
      movingAvg: Math.round((sum / windowItems.length) * 10) / 10,
    }
  })
}

export function buildAxisTicks(min: number, range: number, decimals: number) {
  const tickCount = 4
  return Array.from({ length: tickCount }, (_, i) => {
    const y = MARGIN_TOP + (DISPLAY_HEIGHT / (tickCount - 1)) * i
    const value = min + range * ((MARGIN_TOP + DISPLAY_HEIGHT - y) / DISPLAY_HEIGHT)
    return { y, label: value.toFixed(decimals) }
  })
}
