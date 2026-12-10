import { describe, expect, it } from 'vitest'
import { calculateMonthlyPace, calculateRemaining, summarizeDay } from '../homeSummaryHelpers'
import type { SportLog, TrainingLog, TrainingSchedule, Workout } from '../../types'

const schedule = (title: string, status: TrainingSchedule['status'] = 'scheduled') =>
  ({ userId: 'u', scheduledDate: '2026-12-10', title, emoji: '', status }) as TrainingSchedule

describe('summarizeDay', () => {
  it('取り消した予定は含めず、記録は種類ごとに短い言葉にする', () => {
    const result = summarizeDay({
      schedules: [schedule('胸の日'), schedule('ランニング', 'cancelled'), schedule('練習試合', 'completed')],
      trainingLogs: [{ date: '2026-12-10', exercises: [{}, {}, {}] }, { date: '2026-12-10', exercises: [{}] }] as unknown as TrainingLog[],
      sportLogs: [
        { date: '2026-12-10', sportType: 'サッカー', durationMinutes: 90 },
        { date: '2026-12-10', sportType: 'その他', customSportName: 'ボルダリング', durationMinutes: 0 },
      ] as SportLog[],
      workouts: [{ startTime: '2026-12-10T00:00:00Z', isPrimary: true }] as Workout[],
      mealCount: 2,
      hasCondition: true,
    })
    expect(result.planned).toEqual(['胸の日', '練習試合'])
    expect(result.done).toEqual(['トレーニング4種目', 'サッカー90分', 'ボルダリング', 'ワークアウト1件', '食事2件', '体調'])
  })

  it('何も無い日は、どちらも空になる', () => {
    expect(
      summarizeDay({ schedules: [], trainingLogs: [], sportLogs: [], workouts: [], mealCount: 0, hasCondition: false }),
    ).toEqual({ planned: [], done: [] })
  })
})

describe('calculateRemaining', () => {
  it('目標より少なければ残り、ちょうどなら到達、多ければ超過', () => {
    expect(calculateRemaining(1500, 2400)).toEqual({ kind: 'remaining', amount: 900 })
    expect(calculateRemaining(2400, 2400)).toEqual({ kind: 'reached' })
    expect(calculateRemaining(2520.4, 2400)).toEqual({ kind: 'over', amount: 120 })
  })

  it('目標が未設定（0）なら none', () => {
    expect(calculateRemaining(500, 0)).toEqual({ kind: 'none' })
  })
})

describe('calculateMonthlyPace', () => {
  it('残りの回数・今日を含む残り日数・週あたりの回数を返す', () => {
    // 12月10日：残りは10日〜31日の22日。あと13回 → 13÷22×7＝4.1回/週
    expect(calculateMonthlyPace(3, 16, new Date(2026, 11, 10))).toEqual({ remaining: 13, daysLeft: 22, perWeek: 4.1 })
  })

  it('達成済みなら残りは0、月の最終日は残り1日', () => {
    expect(calculateMonthlyPace(18, 16, new Date(2026, 11, 31))).toEqual({ remaining: 0, daysLeft: 1, perWeek: 0 })
  })

  it('目標が未設定（0）なら null', () => {
    expect(calculateMonthlyPace(3, 0, new Date(2026, 11, 10))).toBeNull()
  })
})
