import { useState } from 'react'
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  DISPLAY_HEIGHT,
  DISPLAY_WIDTH,
  MARGIN_LEFT,
  MARGIN_RIGHT,
  MARGIN_TOP,
  bucketDailyVolume,
  computeNiceScale,
  formatAxisAmount,
  valueToY,
} from '../../utils/chartHelpers'
import { ChartDateLabels } from './ChartDateLabels'

type DailyVolumePoint = { date: string; volume: number }

type TrainingVolumeChartProps = {
  periodDailyVolume: DailyVolumePoint[]
  totalVolume: number
  volumeDiff: number | null
  /** 今日（YYYY-MM-DD）。これより先の日は合計に入れず、そのまとまりを「途中」として薄く描く */
  today: string
}

function shortDate(date: string) {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`
}

// 総ボリューム推移（2026年12月9日に作り直し）。
// 以前は「日別実測の折れ線＋7日平均の折れ線」だったが、トレーニングは毎日するものではなく、
// 休んだ日の 0kg と結んだ折れ線はギザギザになって増減が読めなかった。
// 量の比較は棒が向くため、1 日ごと（14 日以下）・7 日ごと（120 日以下）・月ごと（それ以上）の棒にした。
// 棒を押すと、下の行にそのまとまりの期間と合計を出す（何も押していないときは最新のまとまり）。
export function TrainingVolumeChart({ periodDailyVolume, totalVolume, volumeDiff, today }: TrainingVolumeChartProps) {
  const [selectedStart, setSelectedStart] = useState<string | null>(null)

  const buckets = bucketDailyVolume(periodDailyVolume, today)
  const startedBuckets = buckets.filter((bucket) => bucket.start <= today)

  // 期間のボリュームがすべて 0kg のときも、空のグラフ（目盛りだけ）ではなく記録なしの表示にする
  const hasVolume = buckets.some((bucket) => bucket.volume > 0)
  if (periodDailyVolume.length === 0 || startedBuckets.length === 0 || !hasVolume) {
    return (
      <div className="progress-graph__chart-wrapper">
        <h3 className="chart-card__title">総ボリューム推移</h3>
        <p className="progress-graph__empty">この期間の記録はまだありません</p>
      </div>
    )
  }

  const { min, range } = computeNiceScale(
    buckets.map((bucket) => bucket.volume),
    { floorZero: true, decimals: 0 },
  )
  const tickValues = [0, 1, 2, 3].map((step) => min + (range / 3) * step)
  const baseY = MARGIN_TOP + DISPLAY_HEIGHT
  const band = DISPLAY_WIDTH / buckets.length
  // 棒は帯いっぱいに広げず、最大 24 まで（すき間を残す）
  const barWidth = Math.max(2, Math.min(24, band - 2))
  const centerX = (index: number) => MARGIN_LEFT + band * (index + 0.5)

  // 何も押していないときは、記録のあるいちばん新しいまとまりを選んでおく（無ければいちばん新しいまとまり）
  const latestStarted =
    [...startedBuckets].reverse().find((bucket) => bucket.volume > 0) ?? startedBuckets[startedBuckets.length - 1]
  const selected = buckets.find((bucket) => bucket.start === selectedStart && bucket.start <= today) ?? latestStarted
  const isDaily = periodDailyVolume.length <= 14
  const isMonthly = periodDailyVolume.length > 120
  const unitLabel = isDaily ? '1日ごと' : isMonthly ? '月ごと' : '7日ごと'
  const rangeLabel = (bucket: { start: string; end: string }) =>
    bucket.start === bucket.end ? shortDate(bucket.start) : `${shortDate(bucket.start)}〜${shortDate(bucket.end)}`
  const labels = buckets.map((bucket) => (isMonthly ? `${Number(bucket.start.slice(5, 7))}月` : shortDate(bucket.start)))

  return (
    <div className="progress-graph__chart-wrapper">
      <div className="chart-card__header">
        <h3 className="chart-card__title">総ボリューム推移</h3>
        <div className="chart-card__value-group">
          <span className="chart-card__value metric-value">
            {Math.round(totalVolume).toLocaleString('ja-JP')}
            <span className="chart-card__value-unit">kg</span>
          </span>
          {volumeDiff != null ? (
            <span
              className={`trend-badge ${
                volumeDiff > 0 ? 'trend-badge--good' : volumeDiff < 0 ? 'trend-badge--alert' : 'trend-badge--neutral'
              }`}
            >
              前の同じ日数比 {volumeDiff > 0 ? '+' : ''}
              {Math.round(volumeDiff).toLocaleString('ja-JP')}kg
            </span>
          ) : null}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="progress-graph__svg"
        role="img"
        aria-label={`総ボリュームの棒グラフ（${unitLabel}）`}
      >
        {tickValues.map((value) => {
          const y = valueToY(value, min, range)
          return (
            <g key={value}>
              <line x1={MARGIN_LEFT} y1={y} x2={CHART_WIDTH - MARGIN_RIGHT} y2={y} className="progress-graph__gridline" />
              <text x={MARGIN_LEFT - 6} y={y + 3} className="progress-graph__axis-label" textAnchor="end">
                {formatAxisAmount(value, min + range)}
              </text>
            </g>
          )
        })}
        {/* 選んだまとまりの帯：0kg で棒が無いまとまりを押したときも、どこを選んだかが分かるようにする */}
        {buckets.map((bucket, index) =>
          bucket.start === selected.start ? (
            <rect
              key={`selected-${bucket.start}`}
              x={MARGIN_LEFT + band * index}
              y={MARGIN_TOP}
              width={band}
              height={DISPLAY_HEIGHT}
              className="progress-graph__selected-band"
            />
          ) : null,
        )}
        {buckets.map((bucket, index) => {
          if (bucket.start > today || bucket.volume <= 0) return null
          const top = valueToY(bucket.volume, min, range)
          const left = centerX(index) - barWidth / 2
          const radius = Math.min(3, barWidth / 2, Math.max(0, baseY - top))
          const isSelected = bucket.start === selected.start
          return (
            <path
              key={`bar-${bucket.start}`}
              d={`M ${left},${baseY} L ${left},${top + radius} Q ${left},${top} ${left + radius},${top} L ${left + barWidth - radius},${top} Q ${left + barWidth},${top} ${left + barWidth},${top + radius} L ${left + barWidth},${baseY} Z`}
              className={`progress-graph__bar${isSelected ? ' progress-graph__bar--selected' : ''}${
                bucket.inProgress ? ' progress-graph__bar--in-progress' : ''
              }`}
            />
          )
        })}
        {/* 押せる範囲は棒そのものではなく、帯の幅×グラフの高さ全体にする（細い棒・0kg の日も押せるように） */}
        {buckets.map((bucket, index) =>
          bucket.start <= today ? (
            <rect
              key={`hit-${bucket.start}`}
              x={MARGIN_LEFT + band * index}
              y={MARGIN_TOP}
              width={band}
              height={DISPLAY_HEIGHT}
              className="progress-graph__hit"
              role="button"
              tabIndex={0}
              aria-label={`${rangeLabel(bucket)} ${Math.round(bucket.volume).toLocaleString('ja-JP')}kg`}
              aria-pressed={bucket.start === selected.start}
              onClick={() => setSelectedStart(bucket.start)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setSelectedStart(bucket.start)
                }
              }}
            />
          ) : null,
        )}
      </svg>
      <ChartDateLabels dates={buckets.map((bucket) => bucket.start)} xs={buckets.map((_, index) => centerX(index))} labels={labels} />

      <p className="chart-card__tooltip chart-card__readout" aria-live="polite">
        <span className="chart-card__readout-label">
          {rangeLabel(selected)}
          {isDaily ? '' : `（${unitLabel}${selected.inProgress ? '・途中' : ''}）`}
        </span>
        <strong className="metric-value">{Math.round(selected.volume).toLocaleString('ja-JP')}kg</strong>
      </p>
    </div>
  )
}
