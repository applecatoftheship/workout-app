import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchDishesWithDetails } from '../api/dishes'
import { fetchExercises } from '../api/trainingLogs'
import type { Goals } from '../api/goals'
import { withOfflineCache } from '../offline/offlineCache'
import {
  NUTRIENT_LABELS,
  PROGRESSION_REPS,
  PROGRESSION_RESET_REPS,
  PROGRESSION_WEIGHT_STEP,
  recommendDishes,
  recommendTraining,
} from '../utils/recommendationHelpers'
import type { DateString, DishWithDetails, ExerciseDefinition, MealLog, TrainingLog } from '../types'
import './RecommendationCard.css'
import { SkeletonLines } from './common/Skeleton'

// おすすめ機能（2026年11月6日）：ホーム画面に、食事・トレーニングの記録から出した
// おすすめの料理と種目を表示する（計算は utils/recommendationHelpers.ts）。
// 料理・種目の一覧は、記録フォームと同じ端末の控え（withOfflineCache）を使うので、
// オフラインでも最後に読み込めた内容で表示できる。

/** 「60kg×10回」。重量の無い種目（自重）は「10回」 */
function formatSet(weight: number | null, reps: number) {
  return weight === null ? `${reps}回` : `${weight}kg×${reps}回`
}

type RecommendationCardProps = {
  mealLogs: MealLog[]
  trainingLogs: TrainingLog[]
  goals: Goals
  /** 目標を読み込めたか。読み込めていないときは料理のおすすめを出さない（仮の初期値で判定しないため） */
  goalsStatus: 'loading' | 'loaded' | 'missing' | 'failed'
  /** 記録一覧を読み込めたか。読み込めていないときは「記録が無い」と判定しない */
  mealLogsStatus: 'loading' | 'loaded' | 'failed'
  trainingLogsStatus: 'loading' | 'loaded' | 'failed'
  todayString: DateString
}

export function RecommendationCard({
  mealLogs,
  trainingLogs,
  goals,
  goalsStatus,
  mealLogsStatus,
  trainingLogsStatus,
  todayString,
}: RecommendationCardProps) {
  const [dishes, setDishes] = useState<DishWithDetails[] | null>(null)
  const [exercises, setExercises] = useState<ExerciseDefinition[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let isMounted = true
    Promise.all([
      withOfflineCache('dishesWithDetails', () => fetchDishesWithDetails()),
      withOfflineCache('exercises', () => fetchExercises()),
    ])
      .then(([loadedDishes, loadedExercises]) => {
        if (isMounted) {
          setDishes(loadedDishes)
          setExercises(loadedExercises)
        }
      })
      .catch((error) => {
        console.error('おすすめ用の料理・種目の一覧を取得できませんでした', error)
        if (isMounted) {
          setLoadFailed(true)
        }
      })
    return () => {
      isMounted = false
    }
  }, [])

  const dishRecommendation = useMemo(
    () => (dishes ? recommendDishes(mealLogs, dishes, goals, todayString) : null),
    [dishes, mealLogs, goals, todayString],
  )
  const trainingRecommendation = useMemo(
    () => (exercises ? recommendTraining(trainingLogs, exercises, todayString) : null),
    [exercises, trainingLogs, todayString],
  )

  return (
    <section className="home-section" aria-label="おすすめ">
      <h2 className="home-section__title">おすすめ</h2>
      <div className="panel-card recommendation-card">
      {loadFailed ? (
        <p className="recommendation-card__note">料理・種目の一覧を読み込めませんでした。通信できるときに開き直してください。</p>
      ) : !dishRecommendation || !trainingRecommendation ? (
        // 読み込み後と同じ並び（見出し「食事」「トレーニング」とその下の行）にして、読み込み後に画面が大きくずれないようにする
        <div className="recommendation-card__body" role="status" aria-label="おすすめを読み込み中">
          <div className="recommendation-card__block" aria-hidden="true">
            <h3 className="recommendation-card__heading">食事</h3>
            <SkeletonLines lines={4} label="" />
          </div>
          <div className="recommendation-card__block" aria-hidden="true">
            <h3 className="recommendation-card__heading">トレーニング</h3>
            <SkeletonLines lines={4} label="" />
          </div>
        </div>
      ) : (
        <div className="recommendation-card__body">
          <div className="recommendation-card__block">
            <h3 className="recommendation-card__heading">食事</h3>
            {mealLogsStatus === 'loading' ? (
              <SkeletonLines lines={2} label="食事の記録を読み込み中" />
            ) : mealLogsStatus === 'failed' ? (
              <p className="recommendation-card__note">食事の記録を読み込めなかったため、料理のおすすめは出せません。通信できるときに開き直してください。</p>
            ) : goalsStatus === 'loading' ? (
              <SkeletonLines lines={2} label="目標を読み込み中" />
            ) : goalsStatus === 'failed' ? (
              <p className="recommendation-card__note">目標を読み込めなかったため、料理のおすすめは出せません。通信できるときに開き直してください。</p>
            ) : goalsStatus === 'missing' || dishRecommendation.status === 'noGoals' ? (
              <p className="recommendation-card__note">たんぱく質・脂質・炭水化物の目標が設定されていません。目標を設定するとおすすめの料理を出します。</p>
            ) : dishRecommendation.status === 'noMeals' ? (
              <p className="recommendation-card__note">昨日までの7日間に食事の記録がありません。記録するとおすすめの料理を出します。</p>
            ) : dishRecommendation.status === 'balanced' ? (
              <p className="recommendation-card__note">
                昨日までの7日間（記録{dishRecommendation.recordedDays}日分）のたんぱく質・脂質・炭水化物は、目標を設定したものがどれも目標の9割以上です。
              </p>
            ) : (
              <>
                {/* 「装飾しない・情報を絞る」：出せる料理が無いときは、説明と「見つかりません」の3行を1行にまとめる */}
                <p className="recommendation-card__reason">
                  昨日までの7日間の{NUTRIENT_LABELS[dishRecommendation.nutrient]}が1日平均
                  <strong> {Math.round(dishRecommendation.averagePerDay)}g</strong>（目標 {dishRecommendation.goal}g）で不足ぎみです。
                  {dishRecommendation.dishes.length === 0 ? '条件に合う料理は見つかりませんでした。' : '多く含む料理：'}
                </p>
                {dishRecommendation.dishes.length === 0 ? null : (
                  <ul className="recommendation-card__list">
                    {dishRecommendation.dishes.map((dish) => (
                      <li key={dish.id ?? dish.name} className="recommendation-card__item">
                        <span className="recommendation-card__name">
                          {dish.emoji ? `${dish.emoji} ` : ''}
                          {dish.name}
                        </span>
                        <span className="recommendation-card__meta">
                          {Math.round(dish.totalCalories)}kcal・{NUTRIENT_LABELS[dishRecommendation.nutrient]}
                          {Math.round(
                            dishRecommendation.nutrient === 'protein'
                              ? dish.totalProtein
                              : dishRecommendation.nutrient === 'fat'
                                ? dish.totalFat
                                : dish.totalCarbohydrates,
                          )}
                          g
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <div className="recommendation-card__block">
            <h3 className="recommendation-card__heading">トレーニング</h3>
            {trainingLogsStatus === 'loading' ? (
              <SkeletonLines lines={2} label="トレーニングの記録を読み込み中" />
            ) : trainingLogsStatus === 'failed' ? (
              <p className="recommendation-card__note">トレーニングの記録を読み込めなかったため、種目のおすすめは出せません。通信できるときに開き直してください。</p>
            ) : !trainingRecommendation ? null : (
              <>
                {/* 部位ごとの空き日数（2026年12月10日）：どの部位がどれだけ空いているかを一覧で見せる。
                    おすすめに選んだ部位（いちばん空いている部位）に印を付ける。
                    以前の文「○のトレーニングから○日空いています」は、この行と同じ内容なので1つにまとめた */}
                <p className="recommendation-card__parts-caption" id="recommendation-parts-caption">
                  最後にトレーニングしてからの日数（
                  {trainingRecommendation.daysSince === null
                    ? `まだ記録の無い${trainingRecommendation.bodyPart}がおすすめ`
                    : trainingRecommendation.daysSince === 0
                      ? `どの部位も今日やっています。次は${trainingRecommendation.bodyPart}がおすすめ`
                      : `いちばん空いている${trainingRecommendation.bodyPart}がおすすめ`}
                  ）
                </p>
                <ul className="recommendation-card__parts" aria-labelledby="recommendation-parts-caption">
                  {trainingRecommendation.recency.map(({ bodyPart, daysSince }) => (
                    <li
                      key={bodyPart}
                      className={`recommendation-card__part${bodyPart === trainingRecommendation.bodyPart ? ' recommendation-card__part--target' : ''}`}
                    >
                      <span className="recommendation-card__part-name">{bodyPart}</span>
                      <strong
                        className="recommendation-card__part-days metric-value"
                        aria-label={daysSince === null ? '記録なし' : undefined}
                      >
                        {daysSince === null ? '—' : daysSince === 0 ? '今日' : `${daysSince}日`}
                      </strong>
                    </li>
                  ))}
                </ul>
                {trainingRecommendation.exercises.length === 0 ? (
                  <p className="recommendation-card__note">この部位の種目が一覧にありません。</p>
                ) : (
                  <ul className="recommendation-card__list" aria-label="おすすめの種目と次の目安">
                    {/* 右の数字が何かを、畳んだままでも分かるように 1 回だけ見出しを出す */}
                    <li className="recommendation-card__list-head" aria-hidden="true">
                      <span>種目</span>
                      <span>次の目安</span>
                    </li>
                    {/* 画面の整理（2026年12月10日）：1種目を1行（種目名と次の目安）にし、
                        前回の記録・器具・目安の決め方・次に空いている部位は、下の「詳しく」に畳んだ。 */}
                    {trainingRecommendation.suggestions.map(({ exercise, next }) => (
                      <li key={exercise.id ?? exercise.name} className="recommendation-card__item">
                        <span className="recommendation-card__name">{exercise.name}</span>
                        {next ? (
                          <strong className="recommendation-card__target metric-value">{formatSet(next.weight, next.reps)}</strong>
                        ) : (
                          <span className="recommendation-card__meta">まだ記録なし</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {trainingRecommendation.exercises.length > 0 ? (
                  <details className="recommendation-card__rule">
                    <summary>前回の記録と、目安の決め方</summary>
                    <ul className="recommendation-card__history">
                      {trainingRecommendation.suggestions.map(({ exercise, last }) => (
                        <li key={exercise.id ?? exercise.name}>
                          {exercise.name}
                          {exercise.equipmentType ? `（${exercise.equipmentType}）` : ''}：
                          {last
                            ? `前回 ${formatSet(last.weight, last.reps)}（${last.daysAgo === 0 ? '今日' : `${last.daysAgo}日前`}）`
                            : 'まだ記録がありません'}
                        </li>
                      ))}
                    </ul>
                    <p>
                      右の数字は次の目安です。前回のいちばん重いセットが{PROGRESSION_REPS}回以上なら、重量を{PROGRESSION_WEIGHT_STEP}kg上げて
                      {PROGRESSION_RESET_REPS}回。届いていなければ、同じ重量で1回増やします。体調に合わせて調整してください。
                    </p>
                    {trainingRecommendation.nextBodyPart ? (
                      <p>
                        次に空いている部位：{trainingRecommendation.nextBodyPart.bodyPart}（
                        {trainingRecommendation.nextBodyPart.daysSince === null
                          ? '記録なし'
                          : trainingRecommendation.nextBodyPart.daysSince === 0
                            ? '今日やった'
                            : `${trainingRecommendation.nextBodyPart.daysSince}日空き`}
                        ）
                      </p>
                    ) : null}
                  </details>
                ) : null}
                <button
                  type="button"
                  className="detail-link recommendation-card__record-link"
                  onClick={() => navigate(`/calendar?date=${todayString}&tab=training`)}
                >
                  今日のトレーニングを記録する →
                </button>
              </>
            )}
          </div>
        </div>
      )}
      </div>
    </section>
  )
}
