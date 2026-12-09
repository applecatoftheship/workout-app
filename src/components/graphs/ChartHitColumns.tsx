import { CHART_WIDTH, DISPLAY_HEIGHT, DISPLAY_WIDTH, MARGIN_LEFT, MARGIN_RIGHT, MARGIN_TOP, valueToX } from '../../utils/chartHelpers'

type ChartHitColumnsProps = {
  /** 点の個数（valueToX に渡す count） */
  count: number
  /** 押せる点の個数（先頭からこの個数まで）。省くと count */
  activeCount?: number
  /** 選ばれている点の添字。無ければ -1 */
  selectedIndex: number
  onSelect: (index: number) => void
  /** 読み上げ用の名前（点ごと） */
  labelFor: (index: number) => string
}

// 折れ線グラフで値を見る操作（2026年12月9日）。
// 以前は小さな点（半径 3〜4）にぴったり触れないと値が出なかった。
// グラフを点ごとの縦の帯に分け、帯のどこを押してもその日の値が出るようにし、選んだ日に縦の線を引く。
// svg の最後に置くこと（ほかの図形より手前で押せるようにするため）。
export function ChartHitColumns({ count, activeCount, selectedIndex, onSelect, labelFor }: ChartHitColumnsProps) {
  const active = Math.min(activeCount ?? count, count)
  const left = MARGIN_LEFT
  const right = CHART_WIDTH - MARGIN_RIGHT
  const step = count > 1 ? DISPLAY_WIDTH / (count - 1) : DISPLAY_WIDTH

  return (
    <g>
      {selectedIndex >= 0 && selectedIndex < active ? (
        <line
          x1={valueToX(selectedIndex, count)}
          y1={MARGIN_TOP}
          x2={valueToX(selectedIndex, count)}
          y2={MARGIN_TOP + DISPLAY_HEIGHT}
          className="progress-graph__crosshair"
        />
      ) : null}
      {Array.from({ length: active }, (_, index) => {
        const center = valueToX(index, count)
        const x0 = count > 1 ? Math.max(left, center - step / 2) : left
        const x1 = count > 1 ? Math.min(right, center + step / 2) : right
        return (
          <rect
            key={index}
            x={x0}
            y={MARGIN_TOP}
            width={Math.max(0, x1 - x0)}
            height={DISPLAY_HEIGHT}
            className="progress-graph__hit"
            role="button"
            tabIndex={count <= 14 ? 0 : -1}
            aria-label={labelFor(index)}
            aria-pressed={index === selectedIndex}
            onClick={() => onSelect(index)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onSelect(index)
              }
            }}
          />
        )
      })}
    </g>
  )
}
