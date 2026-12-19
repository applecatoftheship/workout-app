import { useState } from 'react'
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  MARGIN_LEFT,
  MARGIN_RIGHT,
  areaPathFor,
  buildAxisTicks,
  computeNiceScale,
  pointsFor,
} from '../../utils/chartHelpers'
import { ChartDateLabels } from './ChartDateLabels'

export type BodyPartVolumeEntry = {
  bodyPart: string
  color: string
  volume: number
  diff: number | null
  isPersonalBest: boolean
  dailyVolumes: { date: string; volume: number }[]
}

function BodyPartDrilldownChart({
  dailyVolumes,
  color,
}: {
  dailyVolumes: { date: string; volume: number }[]
  color: string
}) {
  if (dailyVolumes.length === 0) {
    // 2026年9月18日：同一ファイル内のTrainingBodyPartList（部位別詳細全体の
    // 空状態）と表現を揃え、「この期間の記録はまだありません」に統一。
    return <p className="progress-graph__empty">この期間の記録はまだありません</p>
  }

  const values = dailyVolumes.map((point) => point.volume)
  const { min, range } = computeNiceScale(values, { decimals: 0 })
  const points = pointsFor(values, min, range)
  const areaPath = areaPathFor(values, min, range)
  const ticks = buildAxisTicks(min, range, 0)

  return (
    <>
      <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} className="progress-graph__svg" aria-hidden="true">
        {ticks.map((tick) => (
          <g key={tick.y}>
            <line
              x1={MARGIN_LEFT}
              y1={tick.y}
              x2={CHART_WIDTH - MARGIN_RIGHT}
              y2={tick.y}
              className="progress-graph__gridline"
            />
            <text x={MARGIN_LEFT - 6} y={tick.y + 3} className="progress-graph__axis-label" textAnchor="end">
              {tick.label}
            </text>
          </g>
        ))}
        <path d={areaPath} fill={color} opacity="0.18" />
        <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="2" />
        {points.map((point, index) => {
          const [cx, cy] = point.split(',').map(Number)
          return <circle key={dailyVolumes[index].date} cx={cx} cy={cy} r="3" fill={color} />
        })}
      </svg>
      <ChartDateLabels dates={dailyVolumes.map((point) => point.date)} />
    </>
  )
}

// 2026年12月19日：円グラフ（部位バランス）とこの一覧は同じ4〜6個の値を2回見せていたため、1つにまとめた。
// 各行に「いちばん多い部位を100%とした横棒」と「全体に占める割合」を足し、多い順に比べられるようにした。
// 棒は1色（部位の色は左端の線だけ）。色の数を増やさず、長さで比べる。
// 進捗グラフ：トレーニング画面 全面刷新v2（2026年8月18日）のセクション3
// 「部位別詳細リスト」。各行を角丸カード化し、左端の色付きボーダーで部位を識別する
// （旧：小さな丸ドットのスウォッチ）。前週比・自己ベストバッジ・ドリルダウン
// （タップで日別ボリューム推移を展開）は旧実装（2026年8月17日）から変更なし。
export function TrainingBodyPartList({ bodyPartVolume }: { bodyPartVolume: BodyPartVolumeEntry[] }) {
  const [expandedBodyPart, setExpandedBodyPart] = useState<string | null>(null)

  if (bodyPartVolume.length === 0) {
    return (
      <div className="progress-graph__chart-wrapper">
        <h3 className="chart-card__title">部位ごとのボリューム</h3>
        <p className="progress-graph__empty">この期間の記録はまだありません</p>
      </div>
    )
  }

  const total = bodyPartVolume.reduce((sum, item) => sum + item.volume, 0)
  const maxVolume = Math.max(1, ...bodyPartVolume.map((item) => item.volume))

  return (
    <div className="progress-graph__chart-wrapper">
      <h3 className="chart-card__title">部位ごとのボリューム</h3>
      <ul className="body-part-volume__list">
        {bodyPartVolume.map((item) => {
          const isExpanded = expandedBodyPart === item.bodyPart
          const share = total > 0 ? Math.round((item.volume / total) * 100) : 0
          return (
            <li
              key={item.bodyPart}
              className="body-part-volume__item"
              style={{ borderLeftColor: item.color }}
            >
              <button
                type="button"
                className="body-part-volume__row"
                onClick={() => setExpandedBodyPart((current) => (current === item.bodyPart ? null : item.bodyPart))}
                aria-expanded={isExpanded}
              >
                <span className="body-part-volume__name">
                  {item.bodyPart}
                  {item.isPersonalBest ? (
                    <span className="body-part-volume__pr" title="自己ベスト更新">🔥</span>
                  ) : null}
                </span>
                <span className="body-part-volume__value metric-value">
                  {Math.round(item.volume).toLocaleString('ja-JP')}kg
                  <span className="body-part-volume__share">{share}%</span>
                </span>
                {item.diff != null ? (
                  <span
                    className={`trend-badge ${
                      item.diff > 0 ? 'trend-badge--good' : item.diff < 0 ? 'trend-badge--alert' : 'trend-badge--neutral'
                    }`}
                  >
                    {item.diff > 0 ? '+' : ''}
                    {Math.round(item.diff).toLocaleString('ja-JP')}kg
                  </span>
                ) : (
                  <span className="body-part-volume__diff-empty">-</span>
                )}
                <span className="body-part-volume__bar" aria-hidden="true">
                  <span className="body-part-volume__bar-fill" style={{ width: `${(item.volume / maxVolume) * 100}%` }} />
                </span>
              </button>

              {isExpanded ? (
                <div className="body-part-volume__drilldown">
                  <BodyPartDrilldownChart dailyVolumes={item.dailyVolumes} color={item.color} />
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
