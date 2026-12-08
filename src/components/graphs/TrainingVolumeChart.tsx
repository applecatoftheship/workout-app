import { useState } from 'react'
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  DISPLAY_HEIGHT,
  MARGIN_LEFT,
  MARGIN_RIGHT,
  MARGIN_TOP,
  areaPathFor,
  buildAxisTicks,
  computeScale,
  pointsFor,
  valueToX,
} from '../../utils/chartHelpers'
import { ChartDateLabels } from './ChartDateLabels'

type DailyVolumePoint = { date: string; volume: number }

type TrainingVolumeChartProps = {
  periodDailyVolume: DailyVolumePoint[]
  periodVolumeMA: DailyVolumePoint[]
  totalVolume: number
  volumeDiff: number | null
  // この日より先の日は、線と点を描かない（横軸と日付のラベルは期間全体のまま）。
  // 期間「1週間」「1ヶ月」は今日より先の日を含むため、未来の日が 0kg に見えるのを防ぐ。
  lastDrawnDate?: string
}

// 進捗グラフ：トレーニング画面 全面刷新v2（2026年8月18日）のセクション1
// 「総ボリューム推移（ヒーローグラフ）」。WeightChart.tsxと同じ視覚スタイル
// （実測=薄い破線、トレンド=太い実線+グラデーションエリア）を踏襲する。
export function TrainingVolumeChart({ periodDailyVolume, periodVolumeMA, totalVolume, volumeDiff, lastDrawnDate }: TrainingVolumeChartProps) {
  // 点を押したときに、その日の値を出す（2026年12月8日。体重・睡眠などのグラフと同じ操作）
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const drawnCount = lastDrawnDate
    ? periodDailyVolume.filter((point) => point.date <= lastDrawnDate).length
    : periodDailyVolume.length
  if (periodDailyVolume.length === 0 || drawnCount === 0) {
    return (
      <div className="progress-graph__chart-wrapper">
        <h3 className="chart-card__title">総ボリューム推移</h3>
        <p className="progress-graph__empty">この期間の記録はまだありません</p>
      </div>
    )
  }

  const maByDate = new Map(periodVolumeMA.map((point) => [point.date, point.volume]))
  const actualValues = periodDailyVolume.map((point) => point.volume)
  // 移動平均側にその日の値がない場合（履歴の起点付近等）は実測値でフォールバックし、
  // 線が途切れないようにする（WeightChart.tsxと同じ扱い）。
  const maValues = periodDailyVolume.map((point) => maByDate.get(point.date) ?? point.volume)

  // UI/UXレビュー修正 項目3（2026年8月25日）：computeScaleは値の変動幅に応じて
  // 上下にパディングを取るため、休養日（0kg）を含む期間では下限がマイナスに
  // なり得る。総ボリュームは負の値を取り得ない指標のため、上限はそのままに
  // 下限のみ0でクランプする（computeScale自体は他のグラフ（体重・睡眠・疲労度）
  // でも使われている共通ロジックのため無変更）。
  const { min: rawMin, range: rawRange } = computeScale([...actualValues.slice(0, drawnCount), ...maValues.slice(0, drawnCount)])
  const chartTop = rawMin + rawRange
  const min = Math.max(0, rawMin)
  const range = chartTop - min
  // x の位置は期間全体の日数で決め（日付のラベルと合わせる）、描くのは drawnCount 個まで。
  const actualPoints = pointsFor(actualValues, min, range).slice(0, drawnCount)
  const maPoints = pointsFor(maValues, min, range).slice(0, drawnCount)
  const areaBottomY = MARGIN_TOP + DISPLAY_HEIGHT
  const areaPath =
    drawnCount === periodDailyVolume.length
      ? areaPathFor(maValues, min, range)
      : drawnCount > 0
        ? `M ${valueToX(0, periodDailyVolume.length)},${areaBottomY} L ${maPoints.join(' L ')} L ${valueToX(drawnCount - 1, periodDailyVolume.length)},${areaBottomY} Z`
        : ''
  const ticks = buildAxisTicks(min, range, 0)
  // 描く日が 1 件だけのときは線にならないため、点を必ず出す。
  const showDots = periodDailyVolume.length <= 14 || drawnCount === 1
  const isLongPeriod = periodDailyVolume.length > 31
  const selectedIndex = selectedDate ? periodDailyVolume.findIndex((point) => point.date === selectedDate) : -1
  const selectedPoint = selectedIndex >= 0 && selectedIndex < drawnCount ? periodDailyVolume[selectedIndex] : null

  return (
    <div className="progress-graph__chart-wrapper">
      <div className="chart-card__header">
        <h3 className="chart-card__title">総ボリューム推移</h3>
        <div className="chart-card__value-group">
          <span className="chart-card__value metric-value">
            {Math.round(totalVolume)}
            <span className="chart-card__value-unit">kg</span>
          </span>
          {volumeDiff != null ? (
            <span
              className={`trend-badge ${
                volumeDiff > 0 ? 'trend-badge--good' : volumeDiff < 0 ? 'trend-badge--alert' : 'trend-badge--neutral'
              }`}
            >
              {volumeDiff > 0 ? '+' : ''}
              {Math.round(volumeDiff)}kg
            </span>
          ) : null}
        </div>
      </div>

      <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} className="progress-graph__svg" aria-hidden="true">
        <defs>
          <linearGradient id="volumeAreaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick.y}>
            <line x1={MARGIN_LEFT} y1={tick.y} x2={CHART_WIDTH - MARGIN_RIGHT} y2={tick.y} className="progress-graph__gridline" />
            <text x={MARGIN_LEFT - 6} y={tick.y + 3} className="progress-graph__axis-label" textAnchor="end">
              {tick.label}
            </text>
          </g>
        ))}
        <path d={areaPath} className="progress-graph__area" fill="url(#volumeAreaGradient)" />
        {/* 日数が多い期間（32日以上）は、日別実測を破線でつなぐと縦線の束になって読めないため、細い棒で描く */}
        {isLongPeriod ? (
          actualPoints.map((point, index) => {
            const [x, y] = point.split(',').map(Number)
            return periodDailyVolume[index].volume > 0 ? (
              <line
                key={`bar-${periodDailyVolume[index].date}`}
                x1={x}
                y1={areaBottomY}
                x2={x}
                y2={y}
                className="progress-graph__volume-bar"
              />
            ) : null
          })
        ) : (
          <polyline points={actualPoints.join(' ')} fill="none" className="progress-graph__line progress-graph__line--actual" />
        )}
        <polyline
          points={maPoints.join(' ')}
          fill="none"
          className={`progress-graph__line progress-graph__line--volume ${isLongPeriod ? 'progress-graph__line--thin' : 'progress-graph__line--emphasis'}`}
        />
        {/* 点が多い期間は、点どうしが触れて読めなくなるため線だけにする（2026年12月8日） */}
        {showDots && actualPoints.map((point, index) => {
          const [cx, cy] = point.split(',').map(Number)
          return (
            <circle
              key={`actual-${periodDailyVolume[index].date}`}
              cx={cx}
              cy={cy}
              r="3"
              className="progress-graph__dot progress-graph__dot--actual"
              onClick={() => setSelectedDate(periodDailyVolume[index].date)}
            />
          )
        })}
        {showDots && maPoints.map((point, index) => {
          const [cx, cy] = point.split(',').map(Number)
          return (
            <circle
              key={`ma-${periodDailyVolume[index].date}`}
              cx={cx}
              cy={cy}
              r="4"
              className="progress-graph__dot progress-graph__dot--volume progress-graph__dot--emphasis"
              onClick={() => setSelectedDate(periodDailyVolume[index].date)}
            />
          )
        })}
      </svg>
      <div className="progress-graph__legend">
        <span className="progress-graph__legend-item">
          <span className="progress-graph__legend-dot progress-graph__legend-dot--actual" />
          日別実測
        </span>
        <span className="progress-graph__legend-item">
          <span className="progress-graph__legend-dot progress-graph__legend-dot--volume" />
          7日平均
        </span>
      </div>
      {selectedPoint ? (
        <p className="chart-card__tooltip">
          {selectedPoint.date.replace(/-/g, '/')}｜ボリューム: {Math.round(selectedPoint.volume).toLocaleString()}kg ／ 7日平均:{' '}
          {Math.round(maValues[selectedIndex]).toLocaleString()}kg
        </p>
      ) : null}
      <ChartDateLabels dates={periodDailyVolume.map((point) => point.date)} />
    </div>
  )
}
