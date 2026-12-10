import type { SportLog, TrainingLog, TrainingSchedule, Workout } from '../types'

// ホームの「中身」の見直し（2026年12月10日）：数字を出すだけでなく、
// 「あとどれだけか」「その日に何をしたか」を文字で伝えるための計算をここにまとめる。

export type DaySummary = {
  /** その日の予定（取り消した予定は含めない） */
  planned: string[]
  /** その日に記録した物 */
  done: string[]
}

/** 週の帯で選んだ日の、予定と記録を短い言葉にする。 */
export function summarizeDay(input: {
  schedules: TrainingSchedule[]
  trainingLogs: TrainingLog[]
  sportLogs: SportLog[]
  workouts: Workout[]
  mealCount: number
  hasCondition: boolean
}): DaySummary {
  const planned = input.schedules
    .filter((schedule) => schedule.status !== 'cancelled')
    .map((schedule) => schedule.title.trim())
    .filter((title) => title.length > 0)

  const done: string[] = []
  const exerciseCount = input.trainingLogs.reduce((sum, log) => sum + log.exercises.length, 0)
  if (exerciseCount > 0) {
    done.push(`トレーニング${exerciseCount}種目`)
  }
  input.sportLogs.forEach((log) => {
    const name = log.sportType === 'その他' ? log.customSportName?.trim() || 'その他' : log.sportType
    done.push(log.durationMinutes > 0 ? `${name}${log.durationMinutes}分` : name)
  })
  if (input.workouts.length > 0) {
    done.push(`ワークアウト${input.workouts.length}件`)
  }
  if (input.mealCount > 0) {
    done.push(`食事${input.mealCount}件`)
  }
  if (input.hasCondition) {
    done.push('体調')
  }
  return { planned, done }
}

export type RemainingAmount =
  | { kind: 'none' }
  | { kind: 'remaining'; amount: number }
  | { kind: 'reached' }
  | { kind: 'over'; amount: number }

/** 目標まであとどれだけか。目標が 0 以下（未設定）のときは none。 */
export function calculateRemaining(consumed: number, target: number): RemainingAmount {
  if (!(target > 0)) {
    return { kind: 'none' }
  }
  const diff = Math.round(target - consumed)
  if (diff > 0) {
    return { kind: 'remaining', amount: diff }
  }
  if (diff === 0) {
    return { kind: 'reached' }
  }
  return { kind: 'over', amount: -diff }
}

export type MonthlyPace = {
  /** 目標まであと何回か（達成済みなら 0） */
  remaining: number
  /** 今日を含めた、今月の残り日数 */
  daysLeft: number
  /** 残りを達成するのに必要な、1週間あたりの回数（小数1桁） */
  perWeek: number
}

/** 今月の目標回数に対して、あと何回・残り何日・週に何回のペースが要るか。目標が未設定なら null。 */
export function calculateMonthlyPace(count: number, goal: number, today: Date): MonthlyPace | null {
  if (!(goal > 0)) {
    return null
  }
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  const daysLeft = lastDay - today.getDate() + 1
  const remaining = Math.max(0, goal - count)
  const perWeek = Math.round((remaining / daysLeft) * 7 * 10) / 10
  return { remaining, daysLeft, perWeek }
}
