import { CHART_WIDTH, formatShortDate, shouldShowLabel, valueToX } from '../../utils/chartHelpers'

// グラフの下の日付ラベル（2026年12月8日）。
// 以前は等幅の列の中央に置いていたため、点の真下から 10px 以上ずれていた。
// 点と同じ式（valueToX）で横位置を決め、点の真下に置く。
// dates は昇順で、グラフの点と同じ個数・同じ並びで渡すこと。
// xs（viewBox の x 座標）と labels を渡すと、その位置にその文字を置く（棒グラフは点と位置の式が違うため）。
export function ChartDateLabels({ dates, xs, labels }: { dates: string[]; xs?: number[]; labels?: string[] }) {
  const total = dates.length
  const shown = dates.map((_, index) => shouldShowLabel(index, total))
  // 間引いたとき、最後の日付とその手前のラベルが近すぎると重なるため、手前を外す。
  if (total > 8) {
    const step = Math.ceil(total / 8)
    const lastRegular = Math.floor((total - 2) / step) * step
    // 間隔が通常の刻み（step）より狭いと、幅390pxで文字が重なる（3ヶ月の体重で確認）。
    if (total - 1 - lastRegular < step) {
      shown[lastRegular] = false
    }
  }

  return (
    <div className="progress-graph__labels progress-graph__labels--positioned">
      {dates.map((date, index) =>
        shown[index] ? (
          <span key={`${date}-${index}`} style={{ left: `${((xs ? xs[index] : valueToX(index, total)) / CHART_WIDTH) * 100}%` }}>
            {labels ? labels[index] : formatShortDate(date)}
          </span>
        ) : null,
      )}
    </div>
  )
}
