// プレート計算（2026年12月10日）：バーベル種目の重量を、片側に付けるプレートの組み合わせにする。
// 人気の記録アプリ（Hevy・Strong）で評価されている機能を取り入れたもの。
// バーは 20kg、プレートは下の一覧がそれぞれ十分な枚数あるものとして計算する（このチャットで決めた前提）。

export const BAR_WEIGHT_KG = 20
export const PLATE_SIZES_KG = [25, 20, 15, 10, 5, 2.5, 1.25]

export type PlateBreakdown = {
  /** 片側に付けるプレート（重い順） */
  perSide: number[]
  /** 片側で組めずに残る重さ（kg）。ぴったり組めれば 0 */
  remainder: number
}

/** 合計の重量から、片側のプレートを重い順に決める。バーより軽い・数でないときは null。 */
export function calculatePlates(
  totalKg: number,
  barKg: number = BAR_WEIGHT_KG,
  sizesKg: number[] = PLATE_SIZES_KG,
): PlateBreakdown | null {
  if (!Number.isFinite(totalKg) || totalKg < barKg) {
    return null
  }
  // 小数の誤差を避けるため、0.01kg 単位の整数で計算する
  let restUnits = Math.round(((totalKg - barKg) / 2) * 100)
  const perSide: number[] = []
  for (const size of [...sizesKg].sort((a, b) => b - a)) {
    const sizeUnits = Math.round(size * 100)
    while (sizeUnits > 0 && restUnits >= sizeUnits) {
      perSide.push(size)
      restUnits -= sizeUnits
    }
  }
  return { perSide, remainder: restUnits / 100 }
}

/** 画面に出す文字にする（例：「20kg・10kg・2.5kg」「バーのみ」）。足し算の式に見えないよう、1枚ずつ単位を付けて並べる。 */
export function formatPlates(breakdown: PlateBreakdown): string {
  const base = breakdown.perSide.length > 0 ? breakdown.perSide.map((plate) => `${plate}kg`).join('・') : 'バーのみ'
  return breakdown.remainder > 0 ? `${base}（片側 ${breakdown.remainder}kg は組めません）` : base
}
