import { useState } from 'react'
import type { PeriodSummaryItem, PeriodSummaryTab } from '../../utils/periodSummaryHelpers'

const INITIAL_VISIBLE_COUNT = 2

const TAB_LABEL: Record<PeriodSummaryTab, string> = { training: 'トレーニング', weight: '体重', sleep: '睡眠' }

// 期間のまとめ（2026年12月19日）：グラフを読む前に「この期間に何が起きたか」が文で分かるようにする。
// 行を押すと、その話のグラフに切り替えて、グラフの所まで画面を送る（行は押した後もボタンのまま残す）。
// 最初は2件まで出し、残りは見出しの右の「ほか◯件」で開く（グラフを画面の下に押し出しすぎないため）。
// 文は parts（切れ目で分けた単位）ごとに折り、単語や数字の途中では折らない。
export function PeriodSummary({
  items,
  onOpenTab,
}: {
  items: PeriodSummaryItem[]
  onOpenTab: (tab: PeriodSummaryTab) => void
}) {
  const [showAll, setShowAll] = useState(false)

  if (items.length === 0) return null

  const visibleItems = showAll ? items : items.slice(0, INITIAL_VISIBLE_COUNT)
  const hiddenCount = items.length - INITIAL_VISIBLE_COUNT

  return (
    <div className="period-summary">
      <div className="period-summary__header">
        <h3 className="period-summary__title">この期間のまとめ</h3>
        {hiddenCount > 0 ? (
          <button
            type="button"
            className="period-summary__toggle"
            aria-expanded={showAll}
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll ? '表示を減らす' : `ほか${hiddenCount}件`}
          </button>
        ) : null}
      </div>
      <ul className="period-summary__list">
        {visibleItems.map((item) => {
          const body = (
            <>
              <span className={`period-summary__mark period-summary__mark--${item.tone}`} aria-hidden="true" />
              <span className="period-summary__text">
                {item.parts.map((part, index) => (
                  <span key={index} className="period-summary__part">
                    {part}
                  </span>
                ))}
              </span>
            </>
          )
          const tab = item.tab
          return (
            <li key={item.id} className="period-summary__item">
              {tab ? (
                <button
                  type="button"
                  className="period-summary__row period-summary__row--link"
                  aria-label={`${item.text}（${TAB_LABEL[tab]}のグラフを見る）`}
                  onClick={() => onOpenTab(tab)}
                >
                  {body}
                  <span className="period-summary__open" aria-hidden="true" />
                </button>
              ) : (
                <div className="period-summary__row">{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
