import { useMemo, useRef, useState } from 'react'
import type { BodyPart, DailyCondition, MealLog, TrainingLog } from '../types'
import './ProgressGraph.css'
import '../components/graphs/ChartCommon.css'
import { TrainingChart } from '../components/graphs/TrainingChart'
import { TrainingVolumeChart } from '../components/graphs/TrainingVolumeChart'
import { TrainingBodyPartList } from '../components/graphs/TrainingBodyPartList'
import type { BodyPartVolumeEntry } from '../components/graphs/TrainingBodyPartList'
import { OneRepMaxChart } from '../components/graphs/OneRepMaxChart'
import { PeriodSummary } from '../components/graphs/PeriodSummary'
import { buildPeriodSummary, orderSummaryForTab } from '../utils/periodSummaryHelpers'
import { PersonalBestList } from '../components/graphs/PersonalBestList'
import { WeightChart } from '../components/graphs/WeightChart'
import { SleepChart } from '../components/graphs/SleepChart'
import { FatigueChart } from '../components/graphs/FatigueChart'
import { TrainingNutritionChart } from '../components/graphs/TrainingNutritionChart'
import {
  buildDateList,
  buildDisplayFatigueSeries,
  buildDisplaySleepHoursSeries,
  buildDisplayWeightSeries,
  calculateMovingAverage,
  getPeriodGoalMultiplier,
  getPeriodRange,
  toDateKey,
} from '../utils/chartHelpers'
import type { Period } from '../utils/chartHelpers'
// 推定1RM・自己ベスト（PR）のビジュアル化（指示書2026-09-15）：Epley式1RM計算・
// 全履歴からの自己ベスト算出はprHelpers.tsの既存関数（保存時PR演出機能と共用）を
// 再利用する。calculateOneRepMaxTrend等の新規ヘルパーはoneRepMaxHelpers.ts側で
// 内部的にprHelpers.calculateEstimated1RMを呼ぶのみで、1RM計算式・PR判定ロジック
// 自体はこのファイル・oneRepMaxHelpers.tsのどちらにも再実装していない。
import { calculateMaxEstimated1RM } from '../utils/prHelpers'
import { calculateOneRepMaxTrend, calculatePersonalBests, listLoggedExercises } from '../utils/oneRepMaxHelpers'

// トレーニンググラフ刷新（2026年8月17日）：部位別ボリュームの識別色。
// types.tsのBodyPart型（胸/肩/腕/背/脚/腹/有酸素/その他）に対応する固定色を
// tokens.cssに追加済み（--color-bp-*）。指示書の例（背中/腹筋等）は実際の型の
// 語彙と異なるため、背→背中の色、腹→腹筋の色として読み替えている。
const BODY_PART_COLOR_VAR: Record<BodyPart, string> = {
  胸: 'var(--color-bp-chest)',
  肩: 'var(--color-bp-shoulder)',
  腕: 'var(--color-bp-arm)',
  背: 'var(--color-bp-back)',
  脚: 'var(--color-bp-leg)',
  腹: 'var(--color-bp-core)',
  有酸素: 'var(--color-bp-cardio)',
  その他: 'var(--color-bp-other)',
}

function sumVolumeByBodyPart(logs: TrainingLog[]) {
  const map = new Map<BodyPart, number>()
  logs.forEach((log) => {
    log.exercises.forEach((exercise) => {
      const bodyPart = exercise.exercise?.bodyPart
      if (!bodyPart) return
      const volume = exercise.sets.reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0)
      map.set(bodyPart, (map.get(bodyPart) ?? 0) + volume)
    })
  })
  return map
}

function sumDailyVolumeByBodyPart(logs: TrainingLog[]) {
  const map = new Map<BodyPart, Map<string, number>>()
  logs.forEach((log) => {
    log.exercises.forEach((exercise) => {
      const bodyPart = exercise.exercise?.bodyPart
      if (!bodyPart) return
      const volume = exercise.sets.reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0)
      if (volume === 0) return
      const inner = map.get(bodyPart) ?? new Map<string, number>()
      inner.set(log.date, (inner.get(log.date) ?? 0) + volume)
      map.set(bodyPart, inner)
    })
  })
  return map
}

const chartTabs = [
  { id: 'training' as const, label: 'トレーニング' },
  // トレーニング×栄養 統合グラフ（Phase3、2026年9月19日新設）：負荷（ボリューム）と
  // 栄養（カロリー/PFC）を1画面で関連付けて見られるようにするための新タブ。
  { id: 'trainingNutrition' as const, label: 'トレ×栄養' },
  { id: 'weight' as const, label: '体重' },
  { id: 'sleep' as const, label: '睡眠' },
  { id: 'fatigue' as const, label: '疲労度' },
]

type ChartType = (typeof chartTabs)[number]['id']

const periodTabs: { id: Period; label: string }[] = [
  { id: 'week', label: '1週間' },
  { id: 'month', label: '1ヶ月' },
  { id: 'quarter', label: '3ヶ月' },
  { id: 'all', label: '全期間' },
]

export function ProgressGraph({
  trainingLogs,
  dailyConditions,
  mealLogs,
  targetWeight,
  targetSleepHours,
  monthlyTrainingGoal,
  dailyCalorieGoal,
}: {
  trainingLogs: TrainingLog[]
  dailyConditions: DailyCondition[]
  // トレーニング×栄養 統合グラフ（Phase3、2026年9月19日新設）用。既存のtraining_logs系
  // データに加え、meal_logs系データもこの画面で初めて受け取る（既存の体重・睡眠・疲労度
  // グラフはdailyConditions由来のため、mealLogsはこの統合グラフ専用）。
  mealLogs: MealLog[]
  targetWeight: number
  targetSleepHours: number
  weeklyTrainingGoal: number
  monthlyTrainingGoal: number
  dailyCalorieGoal: number
}) {
  const [selectedChart, setSelectedChart] = useState<ChartType>('training')
  const [period, setPeriod] = useState<Period>('week')
  // 推定1RM推移の種目セレクタ（指示書2026-09-15）：未選択時は「直近に実施した種目」
  // をデフォルトにする（loggedExercisesはlistLoggedExercisesが直近実施日の降順で返す）。
  const [selectedExerciseId, setSelectedExerciseId] = useState('')
  const panelRef = useRef<HTMLDivElement>(null)

  const today = useMemo(() => new Date(), [])

  const earliestDate = useMemo(() => {
    const dates = [...trainingLogs.map((log) => log.date), ...dailyConditions.map((condition) => condition.date)]
    if (dates.length === 0) return undefined
    return new Date(`${[...dates].sort()[0]}T00:00:00`)
  }, [trainingLogs, dailyConditions])

  const { start, end } = useMemo(() => getPeriodRange(period, today, earliestDate), [period, today, earliestDate])
  const periodStartKey = toDateKey(start)
  const periodEndKey = toDateKey(end)
  const periodDates = useMemo(() => buildDateList(start, end), [start, end])

  const sortedConditions = useMemo(
    () => [...dailyConditions].sort((a, b) => a.date.localeCompare(b.date)),
    [dailyConditions],
  )

  // 7日移動平均（スプリント2、2026年8月17日）は、選択期間の先頭付近でも正しい直近7日分を
  // 参照できるよう、期間で絞り込む前の全期間データ（sortedConditions）から算出し、
  // 表示のタイミングで期間内の日付だけに絞り込む。
  const weightMA = useMemo(() => calculateMovingAverage(sortedConditions, 'date', 'weight'), [sortedConditions])
  const sleepMA = useMemo(() => calculateMovingAverage(sortedConditions, 'date', 'sleepHours'), [sortedConditions])
  const fatigueMA = useMemo(() => calculateMovingAverage(sortedConditions, 'date', 'fatigue'), [sortedConditions])

  const periodWeightMA = useMemo(
    () => weightMA.filter((point) => point.date >= periodStartKey && point.date <= periodEndKey),
    [weightMA, periodStartKey, periodEndKey],
  )
  // 体重0kg表示バグ対応（2026年9月3日）：体調記録はあるが体重未入力の日を
  // 0kgで描かず「その日以前の直近実測体重」を引き継いだ系列にする。
  // 引き継ぎ元は期間外も含む全履歴（sortedConditions）から解決する。
  const periodWeightSeries = useMemo(
    () =>
      buildDisplayWeightSeries(
        sortedConditions.map((condition) => ({ date: condition.date, weight: condition.weight })),
        periodStartKey,
        periodEndKey,
      ),
    [sortedConditions, periodStartKey, periodEndKey],
  )
  const periodSleepMA = useMemo(
    () => sleepMA.filter((point) => point.date >= periodStartKey && point.date <= periodEndKey),
    [sleepMA, periodStartKey, periodEndKey],
  )
  const periodFatigueMA = useMemo(
    () => fatigueMA.filter((point) => point.date >= periodStartKey && point.date <= periodEndKey),
    [fatigueMA, periodStartKey, periodEndKey],
  )
  // 睡眠時間0時間・疲労度0値表示バグ対応（Phase 1-2、2026年9月14日）：体重と同じく
  // 未記録の日を0時間／デフォルト値として描かず「その日以前の直近実測値」を
  // 引き継いだ系列にする。引き継ぎ元は期間外も含む全履歴（sortedConditions）から解決する。
  const periodSleepSeries = useMemo(
    () =>
      buildDisplaySleepHoursSeries(
        sortedConditions.map((condition) => ({ date: condition.date, sleepHours: condition.sleepHours })),
        periodStartKey,
        periodEndKey,
      ),
    [sortedConditions, periodStartKey, periodEndKey],
  )
  const periodFatigueSeries = useMemo(
    () =>
      buildDisplayFatigueSeries(
        sortedConditions.map((condition) => ({ date: condition.date, fatigue: condition.fatigue })),
        periodStartKey,
        periodEndKey,
      ),
    [sortedConditions, periodStartKey, periodEndKey],
  )

  const trainingByDate = useMemo(() => {
    const map = new Map<string, { sets: number; volume: number; completed: boolean; hasLog: boolean }>()
    trainingLogs.forEach((log) => {
      const sets = log.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0)
      const volume = log.exercises.reduce(
        (sum, exercise) => sum + exercise.sets.reduce((setSum, set) => setSum + (set.weight ?? 0) * (set.reps ?? 0), 0),
        0,
      )
      const existing = map.get(log.date)
      map.set(log.date, {
        sets: (existing?.sets ?? 0) + sets,
        volume: (existing?.volume ?? 0) + volume,
        completed: (existing?.completed ?? false) || log.completed,
        hasLog: true,
      })
    })
    return map
  }, [trainingLogs])

  const periodTrainingDays = useMemo(
    () =>
      periodDates.map((date) => ({
        date,
        ...(trainingByDate.get(date) ?? { sets: 0, volume: 0, completed: false, hasLog: false }),
      })),
    [periodDates, trainingByDate],
  )

  // トレーニング×栄養 統合グラフ（Phase3、2026年9月19日新設）：MealLogは保存時点の
  // food_itemsデータで確定させたスナップショット値（calories/protein/fat/
  // carbohydrates）を持つため、food_items側を都度JOINして再計算する必要はない
  // （既存のDashboard.tsx todayMealTotalsと同じ考え方をperiod全体に拡張）。
  // ACWR・移動平均と同じくDBキャッシュせず呼び出しのたびに動的集計する。
  const mealTotalsByDate = useMemo(() => {
    const map = new Map<string, { calories: number; protein: number; fat: number; carbohydrates: number }>()
    mealLogs.forEach((log) => {
      const existing = map.get(log.date) ?? { calories: 0, protein: 0, fat: 0, carbohydrates: 0 }
      map.set(log.date, {
        calories: existing.calories + log.calories,
        protein: existing.protein + log.protein,
        fat: existing.fat + log.fat,
        carbohydrates: existing.carbohydrates + log.carbohydrates,
      })
    })
    return map
  }, [mealLogs])

  const periodNutritionDays = useMemo(
    () =>
      periodDates.map((date) => ({
        date,
        ...(mealTotalsByDate.get(date) ?? { calories: 0, protein: 0, fat: 0, carbohydrates: 0 }),
      })),
    [periodDates, mealTotalsByDate],
  )

  // 推定1RM推移・自己ベスト（PR）一覧（指示書2026-09-15）：
  // - 種目一覧（loggedExercises）・自己ベスト一覧（personalBests）は期間タブに
  //   連動させず、常に全履歴（trainingLogs）から算出する。ACWRGaugeCardや
  //   目標ストリップが「常に本日を示すべき指標」として期間選択の対象外に
  //   されている（Dashboard.tsx既存方針）のと同じ考え方で、「今のベストは何か」
  //   は選択中の期間に関わらず一定であるべきという判断。
  // - 1RM推移グラフの折れ線自体（oneRepMaxPoints）は他の3セクション
  //   （総ボリューム・部位バランス・部位別詳細）と同じく選択中の期間タブに従う。
  const loggedExercises = useMemo(() => listLoggedExercises(trainingLogs), [trainingLogs])
  const effectiveExerciseId = selectedExerciseId || loggedExercises[0]?.exerciseId || ''
  const periodLogs = useMemo(
    () => trainingLogs.filter((log) => log.date >= periodStartKey && log.date <= periodEndKey),
    [trainingLogs, periodStartKey, periodEndKey],
  )
  const oneRepMaxPoints = useMemo(
    () => (effectiveExerciseId ? calculateOneRepMaxTrend(periodLogs, effectiveExerciseId) : []),
    [periodLogs, effectiveExerciseId],
  )
  const allTimeBest1RM = useMemo(
    () => (effectiveExerciseId ? calculateMaxEstimated1RM(trainingLogs, effectiveExerciseId) : 0),
    [trainingLogs, effectiveExerciseId],
  )
  const personalBests = useMemo(() => calculatePersonalBests(trainingLogs), [trainingLogs])

  // 部位別ボリューム（トレーニンググラフ刷新、2026年8月17日）：ACWR・移動平均と同じく
  // DBにはキャッシュせず呼び出しのたびに動的計算する。前週比・自己ベストバッジは
  // 「全期間」選択時は比較対象となる同じ長さの期間が定義できないため算出しない
  // （合計ボリュームのみ表示、判断は指示書委任事項）。
  const bodyPartVolume = useMemo<BodyPartVolumeEntry[]>(() => {
    const periodLogs = trainingLogs.filter((log) => log.date >= periodStartKey && log.date <= periodEndKey)
    const currentVolumeByPart = sumVolumeByBodyPart(periodLogs)
    const dailyByPart = sumDailyVolumeByBodyPart(periodLogs)

    let previousVolumeByPart: Map<BodyPart, number> | null = null
    let bestPriorVolumeByPart: Map<BodyPart, number> | null = null

    if (period !== 'all') {
      const periodLengthDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
      const previousEnd = new Date(start)
      previousEnd.setDate(previousEnd.getDate() - 1)
      const previousStart = new Date(previousEnd)
      previousStart.setDate(previousStart.getDate() - (periodLengthDays - 1))
      const previousLogs = trainingLogs.filter(
        (log) => log.date >= toDateKey(previousStart) && log.date <= toDateKey(previousEnd),
      )
      previousVolumeByPart = sumVolumeByBodyPart(previousLogs)

      // 自己ベスト＝現在の期間より前の、同じ長さの非重複な過去の期間群の中での最大ボリューム
      bestPriorVolumeByPart = new Map<BodyPart, number>()
      let windowEnd = new Date(previousEnd)
      let windowStart = new Date(previousStart)
      let guard = 0
      while (earliestDate && windowEnd >= earliestDate && guard < 520) {
        const windowLogs = trainingLogs.filter(
          (log) => log.date >= toDateKey(windowStart) && log.date <= toDateKey(windowEnd),
        )
        const windowVolume = sumVolumeByBodyPart(windowLogs)
        windowVolume.forEach((volume, bodyPart) => {
          const current = bestPriorVolumeByPart?.get(bodyPart) ?? 0
          if (volume > current) bestPriorVolumeByPart?.set(bodyPart, volume)
        })
        windowEnd = new Date(windowStart)
        windowEnd.setDate(windowEnd.getDate() - 1)
        windowStart = new Date(windowEnd)
        windowStart.setDate(windowStart.getDate() - (periodLengthDays - 1))
        guard += 1
      }
    }

    return Array.from(currentVolumeByPart.entries())
      .filter(([, volume]) => volume > 0)
      .map(([bodyPart, volume]) => {
        const diff = previousVolumeByPart ? volume - (previousVolumeByPart.get(bodyPart) ?? 0) : null
        const bestPrior = bestPriorVolumeByPart?.get(bodyPart) ?? 0
        const isPersonalBest = bestPriorVolumeByPart != null && volume > bestPrior
        const dailyMap = dailyByPart.get(bodyPart) ?? new Map<string, number>()
        const dailyVolumes = periodDates.map((date) => ({ date, volume: dailyMap.get(date) ?? 0 }))
        return {
          bodyPart,
          color: BODY_PART_COLOR_VAR[bodyPart],
          volume,
          diff,
          isPersonalBest,
          dailyVolumes,
        }
      })
      .sort((a, b) => b.volume - a.volume)
  }, [trainingLogs, periodStartKey, periodEndKey, period, start, end, earliestDate, periodDates])

  const periodGoalMultiplier = useMemo(
    () => getPeriodGoalMultiplier(period, today, earliestDate),
    [period, today, earliestDate],
  )
  const trainingGoal = Math.round(monthlyTrainingGoal * periodGoalMultiplier)
  const trainingCount = periodTrainingDays.filter((day) => day.hasLog).length
  const totalSets = periodTrainingDays.reduce((sum, day) => sum + day.sets, 0)
  const totalVolume = periodTrainingDays.reduce((sum, day) => sum + day.volume, 0)
  const achievementRate = trainingGoal > 0 ? Math.min(100, Math.round((trainingCount / trainingGoal) * 100)) : 0

  // 前期間比（ヒーローグラフのトレンドバッジ、2026年8月18日）：部位別ボリュームの
  // 前週比と同じ「同じ長さの直前の期間」との比較方式を踏襲する。「全期間」選択時は
  // 比較対象となる同じ長さの期間が定義できないためnull（バッジ非表示、部位別
  // ボリュームの前週比と同じ判断）。
  const previousPeriodTotalVolume = useMemo(() => {
    if (period === 'all') return null
    const periodLengthDays = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
    const previousEnd = new Date(start)
    previousEnd.setDate(previousEnd.getDate() - 1)
    const previousStart = new Date(previousEnd)
    previousStart.setDate(previousStart.getDate() - (periodLengthDays - 1))
    const previousStartKey = toDateKey(previousStart)
    // 2026年12月10日：期間「1週間」「1ヶ月」は今日より先の日を含むため、前の期間を丸ごと足すと
    // 「4日分」と「7日分」を比べることになり、期間の前半は必ず大きなマイナスが出ていた。
    // 前の期間も、今日までに過ぎた日数と同じ日数だけを足して比べる。
    const todayKey = toDateKey(today)
    const elapsedDays = periodDates.filter((date) => date <= todayKey).length
    if (elapsedDays === 0) return null
    const comparableEnd = new Date(previousStart)
    comparableEnd.setDate(comparableEnd.getDate() + (Math.min(elapsedDays, periodLengthDays) - 1))
    const previousEndKey = toDateKey(comparableEnd)
    const previousLogs = trainingLogs.filter((log) => log.date >= previousStartKey && log.date <= previousEndKey)
    const volumeByPart = sumVolumeByBodyPart(previousLogs)
    return Array.from(volumeByPart.values()).reduce((sum, volume) => sum + volume, 0)
  }, [trainingLogs, period, start, end, periodDates, today])

  // 今日までの合計（今日より先の日付の記録は比較に入れない）
  const volumeToDate = periodTrainingDays.filter((day) => day.date <= toDateKey(today)).reduce((sum, day) => sum + day.volume, 0)
  const volumeDiff = previousPeriodTotalVolume != null ? volumeToDate - previousPeriodTotalVolume : null

  // 期間のまとめ（2026年12月19日）：グラフの上に、この期間の要点を文で出す。
  // 集計はこの画面の既存の値を使い、体重・睡眠は「実際に記録した日」だけを数える（未記録の 0 は入れない）。
  const periodSummaryItems = useMemo(() => {
    const periodConditions = sortedConditions.filter(
      (condition) => condition.date >= periodStartKey && condition.date <= periodEndKey,
    )
    return buildPeriodSummary({
      trainingCount,
      totalVolume,
      volumeDiff,
      bodyParts: bodyPartVolume.map((item) => ({ bodyPart: item.bodyPart, volume: item.volume, diff: item.diff })),
      periodBests: personalBests.filter(
        (entry) => entry.achievedDate >= periodStartKey && entry.achievedDate <= periodEndKey,
      ),
      weights: periodConditions.map((condition) => condition.weight).filter((weight) => weight > 0),
      sleepHours: periodConditions.map((condition) => condition.sleepHours).filter((hours) => hours > 0),
      targetSleepHours,
    })
  }, [
    sortedConditions,
    periodStartKey,
    periodEndKey,
    trainingCount,
    totalVolume,
    volumeDiff,
    bodyPartVolume,
    personalBests,
    targetSleepHours,
  ])

  // まとめの行を押したとき：そのグラフに切り替え、グラフの所まで画面を送って、そこに読み上げの位置も移す。
  const openChartFromSummary = (tab: ChartType) => {
    setSelectedChart(tab)
    const panel = panelRef.current
    if (!panel) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    panel.focus({ preventScroll: true })
    // 切り替えた後の画面（まとめの並びとグラフの高さが変わる）が描かれてから送る
    requestAnimationFrame(() => {
      panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    })
  }

  return (
    <section className="progress-graph">
      <div className="progress-graph__header">
        <h2>進捗グラフ</h2>
      </div>

      <div className="progress-graph__tabs">
        {chartTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`progress-graph__tab ${selectedChart === tab.id ? 'progress-graph__tab--active' : ''}`}
            onClick={() => setSelectedChart(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="progress-graph__period">
        {periodTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`progress-graph__period-button ${period === tab.id ? 'progress-graph__period-button--active' : ''}`}
            onClick={() => setPeriod(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <PeriodSummary items={orderSummaryForTab(periodSummaryItems, selectedChart)} onOpenTab={openChartFromSummary} />

      <div className="progress-graph__panel" ref={panelRef} tabIndex={-1}>
        {selectedChart === 'training' ? (
          <>
            <TrainingChart
              periodTrainingDays={periodTrainingDays}
              trainingGoal={trainingGoal}
              trainingCount={trainingCount}
              totalSets={totalSets}
              totalVolume={totalVolume}
              achievementRate={achievementRate}
            />
            <TrainingVolumeChart
              periodDailyVolume={periodTrainingDays}
              today={toDateKey(today)}
              totalVolume={totalVolume}
              volumeDiff={volumeDiff}
            />
            <TrainingBodyPartList bodyPartVolume={bodyPartVolume} />
            <OneRepMaxChart
              exercises={loggedExercises}
              selectedExerciseId={effectiveExerciseId}
              onSelectExercise={setSelectedExerciseId}
              points={oneRepMaxPoints}
              allTimeBest={allTimeBest1RM}
            />
            <PersonalBestList personalBests={personalBests} />
          </>
        ) : null}
        {selectedChart === 'trainingNutrition' ? (
          <TrainingNutritionChart
            periodDates={periodDates}
            periodTrainingDays={periodTrainingDays}
            periodNutritionDays={periodNutritionDays}
            dailyCalorieGoal={dailyCalorieGoal}
            lastDrawnDate={toDateKey(today)}
          />
        ) : null}
        {selectedChart === 'weight' ? (
          <WeightChart
            periodWeightSeries={periodWeightSeries}
            periodWeightMA={periodWeightMA}
            targetWeight={targetWeight}
            periodEnd={end}
            periodEndKey={periodEndKey}
          />
        ) : null}
        {selectedChart === 'sleep' ? (
          <SleepChart periodSleepSeries={periodSleepSeries} periodSleepMA={periodSleepMA} targetSleepHours={targetSleepHours} />
        ) : null}
        {selectedChart === 'fatigue' ? (
          <FatigueChart periodFatigueSeries={periodFatigueSeries} periodFatigueMA={periodFatigueMA} />
        ) : null}
      </div>
    </section>
  )
}
