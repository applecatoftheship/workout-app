// 期間のまとめ（2026年12月19日）：進捗グラフの上に出す「この期間に何が起きたか」の文を作る。
// グラフを読む前に要点が分かるよう、数字を文にする（調査：project docs review-visualization-research_2026-12-19.md）。
// ここは計算済みの値から文を組み立てるだけで、記録の集計はしない（集計は ProgressGraph.tsx の既存の値を使う）。

export type PeriodSummaryTab = 'training' | 'weight' | 'sleep'
export type PeriodSummaryTone = 'good' | 'neutral' | 'note'

export type PeriodSummaryItem = {
  id: 'training' | 'bodyPart' | 'missingParts' | 'best' | 'weight' | 'sleep'
  /** 文の全体（parts をつないだ物） */
  text: string
  /** 折り返してよい切れ目で分けた文。画面では、この単位の途中では折らない */
  parts: string[]
  tone: PeriodSummaryTone
  /** 押したときに開くグラフ（無ければ押せない） */
  tab: PeriodSummaryTab | null
}

export type PeriodSummaryInput = {
  trainingCount: number
  totalVolume: number
  /** 前の同じ日数との差。比べられないとき（全期間など）は null */
  volumeDiff: number | null
  bodyParts: { bodyPart: string; volume: number; diff: number | null }[]
  /** この期間に更新した自己ベスト（新しい順） */
  periodBests: { exerciseName: string; best1RM: number }[]
  /** この期間に実際に記録した体重（日付の古い順） */
  weights: number[]
  /** この期間に実際に記録した睡眠時間 */
  sleepHours: number[]
  targetSleepHours: number
}

// 主な6部位。有酸素・その他は「記録が無い」と知らせる対象にしない
const MAIN_BODY_PARTS = ['胸', '背', '脚', '肩', '腕', '腹']

const item = (
  id: PeriodSummaryItem['id'],
  parts: string[],
  tone: PeriodSummaryTone,
  tab: PeriodSummaryTab | null,
): PeriodSummaryItem => ({ id, text: parts.join(''), parts, tone, tab })

const formatKg = (value: number) => Math.round(value).toLocaleString('ja-JP')
const formatOneDecimal = (value: number) => (Math.round(value * 10) / 10).toFixed(1)

export function buildPeriodSummary(input: PeriodSummaryInput): PeriodSummaryItem[] {
  const items: PeriodSummaryItem[] = []

  if (input.trainingCount === 0) {
    items.push(item('training', ['この期間の', 'トレーニングの記録は', 'まだありません'], 'neutral', 'training'))
  } else {
    const parts = [`トレーニングは${input.trainingCount}回、`, `合計 ${formatKg(input.totalVolume)}kg`]
    let tone: PeriodSummaryTone = 'neutral'
    if (input.volumeDiff != null) {
      const diff = Math.round(input.volumeDiff)
      parts[1] += '。'
      if (diff > 0) {
        parts.push('前の同じ日数より ', `${formatKg(diff)}kg 多い`)
        tone = 'good'
      } else if (diff < 0) {
        parts.push('前の同じ日数より ', `${formatKg(-diff)}kg 少ない`)
      } else {
        parts.push('前の同じ日数と同じ')
      }
    }
    items.push(item('training', parts, tone, 'training'))

    const withVolume = input.bodyParts.filter((part) => part.volume > 0)
    const grown = withVolume
      .filter((part) => part.diff != null && part.diff > 0)
      .sort((a, b) => (b.diff ?? 0) - (a.diff ?? 0))[0]
    if (grown) {
      items.push(
        item(
          'bodyPart',
          ['いちばん増えた部位は', `${grown.bodyPart}`, '（前の期間より ', `+${formatKg(grown.diff ?? 0)}kg）`],
          'good',
          'training',
        ),
      )
    } else if (withVolume.length > 0) {
      const top = [...withVolume].sort((a, b) => b.volume - a.volume)[0]
      const total = withVolume.reduce((sum, part) => sum + part.volume, 0)
      const share = total > 0 ? Math.round((top.volume / total) * 100) : 0
      items.push(item('bodyPart', ['いちばん多い部位は', `${top.bodyPart}`, `（全体の${share}%）`], 'neutral', 'training'))
    }
  }

  if (input.periodBests.length > 0) {
    const first = input.periodBests[0]
    const rest = input.periodBests.length > 1 ? ' ほか' : ''
    items.push(
      item(
        'best',
        [`自己ベストを${input.periodBests.length}種目で更新`, `（${first.exerciseName} `, `${first.best1RM}kg${rest}）`],
        'good',
        'training',
      ),
    )
  }

  if (input.weights.length >= 2) {
    // 表示する値（小数1桁）同士の差にする。元の値の差を丸めると、表示の差と食い違うことがある（70.04→70.46 は表示 70.0→70.5）
    const first = Math.round(input.weights[0] * 10) / 10
    const last = Math.round(input.weights[input.weights.length - 1] * 10) / 10
    const diff = Math.round((last - first) * 10) / 10
    const change = diff === 0 ? 'から変わらず' : `から ${diff > 0 ? '+' : '-'}${formatOneDecimal(Math.abs(diff))}kg`
    items.push(
      item(
        'weight',
        [`体重は ${formatOneDecimal(last)}kg。`, '期間の最初の記録', `（${formatOneDecimal(first)}kg）`, change],
        'neutral',
        'weight',
      ),
    )
  } else if (input.weights.length === 1) {
    items.push(
      item('weight', [`体重は ${formatOneDecimal(input.weights[0])}kg`, '（この期間の記録は1回）'], 'neutral', 'weight'),
    )
  }

  if (input.sleepHours.length > 0) {
    const average = input.sleepHours.reduce((sum, hours) => sum + hours, 0) / input.sleepHours.length
    const target = input.targetSleepHours > 0 ? `目標 ${input.targetSleepHours}時間・` : ''
    items.push(
      item(
        'sleep',
        target
          ? [`睡眠は平均 ${formatOneDecimal(average)}時間`, `（${target}`, `記録 ${input.sleepHours.length}日）`]
          : [`睡眠は平均 ${formatOneDecimal(average)}時間`, `（記録 ${input.sleepHours.length}日）`],
        input.targetSleepHours > 0 && average >= input.targetSleepHours ? 'good' : 'neutral',
        'sleep',
      ),
    )
  }

  // 記録の無い部位は、ほかの要点の後に置く（最初に出すのは、起きたこと）
  if (input.trainingCount > 0) {
    const done = new Set(input.bodyParts.filter((part) => part.volume > 0).map((part) => part.bodyPart))
    const missing = MAIN_BODY_PARTS.filter((part) => !done.has(part))
    if (missing.length > 0 && missing.length < MAIN_BODY_PARTS.length) {
      items.push(item('missingParts', [`${missing.join('・')}の`, '記録はありません'], 'note', 'training'))
    }
  }

  return items
}

// 今見ているグラフの話を先頭に出す（体重のグラフを見ているのに、体重の文が「ほか」に隠れないように）。
// トレ×栄養はトレーニングの話を先頭にする。該当の無いグラフ（疲労度）は元の並びのまま。
export function orderSummaryForTab(items: PeriodSummaryItem[], currentTab: string): PeriodSummaryItem[] {
  const tab = currentTab === 'trainingNutrition' ? 'training' : currentTab
  return [...items.filter((entry) => entry.tab === tab), ...items.filter((entry) => entry.tab !== tab)]
}
