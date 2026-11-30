import { useEffect, useMemo, useState } from 'react'
import './BadgeGallery.css'
import { Skeleton } from './common/Skeleton'
import { BADGE_DEFINITIONS, BADGE_ORDER } from '../constants/badges'
import { useBadgeEvaluator } from '../hooks/useBadgeEvaluator'
import { fetchSportLogs } from '../api/sportLogs'
import { fetchWorkouts } from '../api/workouts'
import { calculateCurrentStreak } from '../utils/streakHelpers'
import { calculateMovingAverage, toDateKey } from '../utils/chartHelpers'
import { hasConsecutiveOptimalDays } from '../utils/acwrHelpers'
import type { DailyCondition, DateString, MealLog, SportLog, TrainingLog, Workout } from '../types'

// streak_30バッジ（30日連続）の判定に十分な余裕を持たせた取得幅。
const BADGE_STREAK_WINDOW_DAYS = 35

type BadgeGalleryProps = {
  trainingLogs: TrainingLog[]
  mealLogs: MealLog[]
  dailyConditions: DailyCondition[]
  today: Date
  todayString: DateString
}

// 設定画面拡張 Phase 4（ゲーミフィケーション、2026年8月28日）：バッジ図鑑UI。
// Settings.tsxに埋め込む想定。Dashboard.tsxと異なりこの画面はACWR計算用データ
// （sportLogs・workouts）を保持していないため、判定に必要な最小限の範囲
// （BADGE_STREAK_WINDOW_DAYS日分）をここで独立に取得する
// （Settings.tsx側に元々存在しないデータのため、これは重複フェッチではない）。
export function BadgeGallery({ trainingLogs, mealLogs, dailyConditions, today, todayString }: BadgeGalleryProps) {
  const [sportLogs, setSportLogs] = useState<SportLog[]>([])
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [isDataLoading, setIsDataLoading] = useState(true)

  const windowStartKey = useMemo(() => {
    const start = new Date(today)
    start.setDate(start.getDate() - (BADGE_STREAK_WINDOW_DAYS - 1))
    return toDateKey(start) as DateString
  }, [today])

  useEffect(() => {
    let isMounted = true

    Promise.all([fetchWorkouts(windowStartKey, todayString), fetchSportLogs(windowStartKey, todayString)])
      .then(([workoutData, sportData]) => {
        if (isMounted) {
          setWorkouts(workoutData)
          setSportLogs(sportData)
        }
      })
      .catch((error) => {
        console.error('Supabaseからバッジ判定用のワークアウト記録・スポーツ記録の取得に失敗しました', error)
      })
      .finally(() => {
        if (isMounted) {
          setIsDataLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [windowStartKey, todayString])

  const currentStreak = useMemo(
    () => calculateCurrentStreak(trainingLogs, mealLogs, dailyConditions, today, sportLogs),
    [trainingLogs, mealLogs, dailyConditions, today, sportLogs],
  )
  const hasAnyRecord =
    trainingLogs.length > 0 || mealLogs.length > 0 || dailyConditions.length > 0 || sportLogs.length > 0
  const sleepMA = useMemo(() => calculateMovingAverage(dailyConditions, 'date', 'sleepHours'), [dailyConditions])
  const sleepMovingAverageHours = sleepMA.length > 0 ? sleepMA[sleepMA.length - 1].movingAvg : null
  const isOptimalZoneStreak = useMemo(
    () => hasConsecutiveOptimalDays(trainingLogs, dailyConditions, todayString, 7, workouts, sportLogs),
    [trainingLogs, dailyConditions, todayString, workouts, sportLogs],
  )

  const { userBadges, isLoading: isBadgesLoading } = useBadgeEvaluator({
    hasAnyRecord,
    currentStreak,
    sleepMovingAverageHours,
    isOptimalZoneStreak,
  })

  const [isOpen, setIsOpen] = useState(false)
  const unlockedIds = new Set(userBadges.map((badge) => badge.badgeId))
  const isLoading = isDataLoading || isBadgesLoading

  return (
    <section className="panel-card badge-gallery">
      {/* 画面の整理（2026年11月6日）：設定画面で場所を取っていたため、ふだんは獲得数の1行だけにし、押すと一覧を開く */}
      <h2 className="badge-gallery__heading">
      <button
        type="button"
        className="badge-gallery__toggle"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="panel-card__title">獲得バッジ</span>
        <span className="badge-gallery__count">
          {isLoading ? (
            <span aria-label="読み込み中" className="badge-gallery__count-skeleton">
              <Skeleton width={40} height={12} />
            </span>
          ) : `${BADGE_ORDER.filter((badgeId) => unlockedIds.has(badgeId)).length} / ${BADGE_ORDER.length}`}
          <span aria-hidden="true">{isOpen ? ' ▼' : ' ▶'}</span>
        </span>
      </button>
      </h2>
      {!isOpen || isLoading ? null : (
        <div className="badge-gallery__grid">
          {BADGE_ORDER.map((badgeId) => {
            const badge = BADGE_DEFINITIONS[badgeId]
            const isUnlocked = unlockedIds.has(badgeId)
            return (
              <article
                key={badgeId}
                className={`badge-gallery__item ${isUnlocked ? 'badge-gallery__item--unlocked' : 'badge-gallery__item--locked'}`}
              >
                <span className="badge-gallery__icon" aria-hidden="true">
                  {isUnlocked ? badge.icon : '🔒'}
                </span>
                <strong className="badge-gallery__name">{badge.name}</strong>
                <p className="badge-gallery__description">{badge.description}</p>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
