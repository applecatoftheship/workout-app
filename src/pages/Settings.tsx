import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import './Settings.css'
import { GoalPanel } from '../components/GoalPanel'
import { TrainingTemplateManager } from '../components/TrainingTemplateManager'
import { BadgeGallery } from '../components/BadgeGallery'
import type { RecordModalRequest } from '../components/RecordFormModal'
import type { Goals } from '../api/goals'
import type { AccentColorId, DailyCondition, DateString, FirstDayOfWeek, MealLog, Profile, TrainingLog } from '../types'
import { readThemeBeforeLiveru, rememberThemeBeforeLiveru, type Theme } from '../hooks/useTheme'
import { usePushSubscription } from '../hooks/usePushSubscription'
import { useToast } from '../hooks/useToast'
import { useAuth } from '../hooks/useAuth'
import { ChevronRightIcon } from '../components/icons'
import { fetchProfile, upsertProfile } from '../api/profiles'
import { buildUserDataExport } from '../api/dataExport'
import { ACCENT_COLOR_IDS, ACCENT_COLOR_LABELS, DEFAULT_ACCENT_COLOR } from '../utils/accentColor'
import { buildExportFilename } from '../utils/dataExportHelpers'
import { formatSyncedAt } from '../utils/dateFormatHelpers'
import {
  APPLE_HEALTH_SYNC_SHORTCUT_NAME,
  buildAppleHealthSyncUrl,
  isIosDevice,
  parseHealthSyncQuery,
} from '../utils/appleHealthSyncHelpers'

const ACCENT_SWATCH_COLORS: Record<AccentColorId, string> = {
  artdeco: '#E0524A',
  aetherflow: '#6D45D6',
  orange: '#E85D2C',
  teal: '#1D9C93',
  blue: '#2F6FED',
  purple: '#8B5CF6',
}

type ToggleSwitchProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

function ToggleSwitch({ checked, onChange, label }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle-switch${checked ? ' toggle-switch--checked' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-switch__thumb" />
    </button>
  )
}

type SettingsProps = {
  goals: Goals
  setGoals: React.Dispatch<React.SetStateAction<Goals>>
  trainingLogs: TrainingLog[]
  mealLogs: MealLog[]
  dailyConditions: DailyCondition[]
  today: Date
  todayString: DateString
  theme: Theme
  setTheme: React.Dispatch<React.SetStateAction<Theme>>
  openRecordModal: (request: Omit<RecordModalRequest, 'requestId'>) => void
  profile: Profile | null
  setProfile: React.Dispatch<React.SetStateAction<Profile | null>>
}

export function Settings({
  goals,
  setGoals,
  trainingLogs,
  mealLogs,
  dailyConditions,
  today,
  todayString,
  theme,
  setTheme,
  openRecordModal,
  profile,
  setProfile,
}: SettingsProps) {
  const navigate = useNavigate()
  // 記録リマインダー（プッシュ通知機能 Phase 1b、2026年8月24日）：ONにした瞬間に
  // ブラウザの通知許可リクエストを呼び出す。拒否・購読失敗時はトグルをOFFに戻す。
  const [isReminderEnabled, setIsReminderEnabled] = useState(false)
  const { subscribe, unsubscribe, checkIsSubscribed } = usePushSubscription()
  const { showToast } = useToast()
  const { user, signOut, updateEmail, updatePassword } = useAuth()
  const [isSavingPreference, setIsSavingPreference] = useState(false)

  // 設定画面拡張 Phase 2（2026年8月28日）：Apple Health連携ステータス（案内）
  const [isAppleHealthGuideOpen, setIsAppleHealthGuideOpen] = useState(false)

  // データエクスポート機能（2026年9月13日新設）：本番DBへの書き込みは一切発生しない
  // 読み取り専用機能。取得中は多重クリックを防ぐためボタンを無効化する。
  const [isExporting, setIsExporting] = useState(false)

  const handleExportData = async () => {
    setIsExporting(true)
    try {
      const payload = await buildUserDataExport()
      const filename = buildExportFilename()
      // Blob + URL.createObjectURL + 一時的な<a download>要素によるクライアント
      // 完結のダウンロード（サーバー側にファイルを生成しない）。
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      showToast('データをエクスポートしました', 'success')
    } catch (error) {
      // いずれかのテーブル取得に失敗した場合はbuildUserDataExport自体がthrowするため、
      // ここに到達した時点で部分的なファイルは一切生成されていない。
      console.error('データのエクスポートに失敗しました', error)
      showToast('データのエクスポートに失敗しました。もう一度お試しください', 'error')
    } finally {
      setIsExporting(false)
    }
  }

  // 「今すぐ同期」ボタン（2026年9月5日）：iOS以外では意味がないため非表示にする。
  // navigatorはブラウザ実行時のみ参照するSPAのため、レンダーごとの再計算コストは無視できる。
  const showAppleHealthSyncButton = isIosDevice({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
  })

  const handleAppleHealthSyncClick = () => {
    window.location.href = buildAppleHealthSyncUrl(window.location.origin)
  }

  // Shortcutsのx-callback-urlから戻ってきた直後（マウント時）にクエリパラメータを
  // 読み、結果をトースト表示する。読み取り後はhistory.replaceStateでクエリを
  // 消し、リロードで再発火しないようにする。
  useEffect(() => {
    const result = parseHealthSyncQuery(window.location.search)
    if (!result) {
      return
    }

    if (result.status === 'success') {
      showToast('同期しました', 'success')
      fetchProfile()
        .then((updated) => setProfile(updated))
        .catch((error) => {
          console.error('同期後のプロフィール再取得に失敗しました', error)
        })
    } else {
      showToast(result.errorMessage ? `同期に失敗しました（${result.errorMessage}）` : '同期に失敗しました', 'error')
    }

    const url = new URL(window.location.href)
    url.searchParams.delete('healthSync')
    url.searchParams.delete('errorMessage')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 設定画面拡張 Phase 2（2026年8月28日）：セキュリティ・アカウント（メール変更）
  const [newEmail, setNewEmail] = useState('')
  const [emailChangeMessage, setEmailChangeMessage] = useState<{ text: string; variant: 'success' | 'error' } | null>(null)
  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false)

  // 設定画面拡張 Phase 2（2026年8月28日）：セキュリティ・アカウント（パスワード変更）
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordChangeError, setPasswordChangeError] = useState<string | null>(null)
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false)

  // カレンダー週始まり・アクセントカラー設定（設定画面拡張Phase 1、2026年8月28日）：
  // upsertProfileは全体upsert方式のため、この画面が持たない他の列（displayName・
  // age・avatarType等、UserProfile.tsxが書き込む）を現在のprofileから引き継いで
  // 渡さないとnull/デフォルトで上書きしてしまう（UserProfile.tsx側でも同種の
  // 対応を行っている、src/api/profiles.tsのコメント参照）。
  const persistProfilePreference = async (patch: Partial<Pick<Profile, 'firstDayOfWeek' | 'accentColor'>>) => {
    setIsSavingPreference(true)
    try {
      await upsertProfile({
        displayName: profile?.displayName,
        age: profile?.age,
        heightCm: profile?.heightCm,
        bodyFatPercentage: profile?.bodyFatPercentage,
        avatarType: profile?.avatarType,
        avatarValue: profile?.avatarValue,
        firstDayOfWeek: profile?.firstDayOfWeek ?? 1,
        accentColor: profile?.accentColor ?? DEFAULT_ACCENT_COLOR,
        ...patch,
      })
      const updated = await fetchProfile()
      setProfile(updated)
    } catch (error) {
      console.error('設定の保存に失敗しました', error)
      showToast('設定の保存に失敗しました。もう一度お試しください', 'error')
    } finally {
      setIsSavingPreference(false)
    }
  }

  useEffect(() => {
    let isMounted = true
    checkIsSubscribed()
      .then((subscribed) => {
        if (isMounted) {
          setIsReminderEnabled(subscribed)
        }
      })
      .catch((error) => {
        console.error('プッシュ通知の購読状態確認に失敗しました', error)
      })
    return () => {
      isMounted = false
    }
  }, [checkIsSubscribed])

  const handleReminderToggle = async (checked: boolean) => {
    if (!checked) {
      setIsReminderEnabled(false)
      await unsubscribe()
      return
    }

    const success = await subscribe()
    if (success) {
      setIsReminderEnabled(true)
    } else {
      setIsReminderEnabled(false)
      showToast('通知が許可されませんでした。ブラウザの通知設定を確認してください', 'error')
    }
  }

  // 指示書通り、成功時は「確認メールを送信しました。変更を完了するには、旧アドレスと
  // 新アドレスの両方に届いた確認リンクをクリックしてください」とインライン表示する
  // （supabase.auth.updateUser({ email })はメール確認必須設定下では即座に反映されない、
  // useAuth.tsxのupdateEmailコメント参照）。エラー詳細は「デバッグ用の詳細エラー表示を
  // 汎用メッセージに戻す」既存方針（CLAUDE.md参照）に合わせ汎用メッセージのみ表示する。
  const handleEmailChangeSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setEmailChangeMessage(null)
    if (!newEmail) {
      return
    }
    setIsSubmittingEmail(true)
    const { error } = await updateEmail(newEmail)
    setIsSubmittingEmail(false)
    if (error) {
      setEmailChangeMessage({ text: 'メールアドレスの変更に失敗しました。もう一度お試しください', variant: 'error' })
      return
    }
    setEmailChangeMessage({
      text: '確認メールを送信しました。変更を完了するには、旧アドレスと新アドレスの両方に届いた確認リンクをクリックしてください',
      variant: 'success',
    })
    setNewEmail('')
  }

  const handlePasswordChangeSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setPasswordChangeError(null)
    if (newPassword.length < 6) {
      setPasswordChangeError('パスワードは6文字以上で入力してください')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordChangeError('確認用パスワードが一致しません')
      return
    }
    setIsSubmittingPassword(true)
    const { error } = await updatePassword(newPassword)
    setIsSubmittingPassword(false)
    if (error) {
      setPasswordChangeError('パスワードの更新に失敗しました。もう一度お試しください')
      return
    }
    showToast('パスワードを更新しました', 'success')
    setNewPassword('')
    setConfirmPassword('')
  }

  return (
    <div className="settings-page">
      {/* プロフィール機能（2026年8月27日）：カード全体をタップ可能にし、
          ユーザー詳細画面（/settings/profile）へ遷移する。名前はprofile.displayName
          を優先し、未設定時は従来通りメールのローカルパートにフォールバックする
          （「アカウント」セクション（下部）が既にメールアドレス全体を表示している
          ため、ここでは重複を避ける）。 */}
      <button type="button" className="panel-card settings-profile" onClick={() => navigate('/settings/profile')}>
        <div className="settings-profile__avatar">
          {profile?.avatarType === 'upload' && profile.avatarValue ? (
            <img src={profile.avatarValue} alt="" className="settings-profile__avatar-image" />
          ) : (
            profile?.avatarValue ?? '👤'
          )}
        </div>
        <div className="settings-profile__body">
          <p className="settings-profile__name">{profile?.displayName || user?.email?.split('@')[0] || 'ユーザー'}</p>
          <p className="settings-profile__meta">
            年齢: {profile?.age != null ? `${profile.age}歳` : '未設定'} ／ 身長: {profile?.heightCm != null ? `${profile.heightCm}cm` : '未設定'}
          </p>
        </div>
        <ChevronRightIcon className="settings-profile__chevron" strokeWidth={1.8} />
      </button>

      <GoalPanel goals={goals} setGoals={setGoals} trainingLogs={trainingLogs} dailyConditions={dailyConditions} today={today} />

      <TrainingTemplateManager todayString={todayString} openRecordModal={openRecordModal} />

      <BadgeGallery
        trainingLogs={trainingLogs}
        mealLogs={mealLogs}
        dailyConditions={dailyConditions}
        today={today}
        todayString={todayString}
      />

      <section className="panel-card">
        <h3 className="settings-section__title">表示</h3>
        <div className="settings-row">
          <div>
            <p className="settings-row__label">ダークモード</p>
            <p className="settings-row__description">
              {theme === 'liveru' || theme === 'clean'
                ? `現在は着せ替え「${theme === 'liveru' ? 'ポップ' : 'クリーン'}」です（オンにすると、着せ替えは外れてダークモードになります）`
                : `${theme === 'dark' ? '現在ダークモードです' : '現在ライトモードです'}（選択内容は保存され、リロード後も維持されます）`}
            </p>
          </div>
          <ToggleSwitch checked={theme === 'dark'} onChange={(checked) => setTheme(checked ? 'dark' : 'light')} label="ダークモード" />
        </div>
        {/* 着せ替え（2026年12月15日）：今までの見た目（ダーク・ライト）は残し、別の着せ替えとして選べるようにする。
            ポップ＝中の名前 liveru（もとにしたデザインシステム「ライブル」から）、クリーン＝中の名前 clean（Inspicado の実例 Cal AI を参考）。
            「デフォルト」（2026年12月15日に「なし」から名前を変えた）を選ぶと、着せ替えを選ぶ前の見た目（ダークかライト）に戻る。 */}
        <div className="settings-row settings-row--stack">
          <div>
            <p className="settings-row__label" id="settings-skin-label">着せ替え</p>
            <p className="settings-row__description">
              {theme === 'liveru'
                ? '現在はポップです（太い線・丸い文字）'
                : theme === 'clean'
                  ? '現在はクリーンです（白いカード・黒い文字）'
                  : '着せ替えを選ぶと、ホームのカロリーと休憩タイマーの並びも変わります'}
            </p>
          </div>
          <div className="settings-skin-picker" role="radiogroup" aria-labelledby="settings-skin-label">
            {([
              { value: null, label: 'デフォルト' },
              { value: 'liveru', label: 'ポップ' },
              { value: 'clean', label: 'クリーン' },
            ] as const).map((option) => {
              const isSelected = option.value === null ? theme !== 'liveru' && theme !== 'clean' : theme === option.value
              return (
                <button
                  key={option.label}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`settings-skin-picker__option${isSelected ? ' settings-skin-picker__option--selected' : ''}`}
                  onClick={() => {
                    if (isSelected) return
                    if (option.value === null) {
                      setTheme(readThemeBeforeLiveru())
                    } else {
                      rememberThemeBeforeLiveru(theme)
                      setTheme(option.value)
                    }
                  }}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
        <div className="settings-row">
          <div>
            <p className="settings-row__label">週の始まり</p>
            <p className="settings-row__description">
              {(profile?.firstDayOfWeek ?? 1) === 1 ? 'カレンダーは月曜始まりです' : 'カレンダーは日曜始まりです'}
            </p>
          </div>
          <ToggleSwitch
            checked={(profile?.firstDayOfWeek ?? 1) === 1}
            onChange={(checked) => {
              const nextValue: FirstDayOfWeek = checked ? 1 : 0
              void persistProfilePreference({ firstDayOfWeek: nextValue })
            }}
            label="週の始まりを月曜にする"
          />
        </div>
        <div className="settings-row">
          <div>
            <p className="settings-row__label">アクセントカラー</p>
            <p className="settings-row__description">アプリ全体のボタン・強調表示の色を選べます</p>
          </div>
          <div className="settings-accent-swatches" role="radiogroup" aria-label="アクセントカラー">
            {ACCENT_COLOR_IDS.map((colorId) => {
              const isSelected = (profile?.accentColor ?? DEFAULT_ACCENT_COLOR) === colorId
              return (
                <button
                  type="button"
                  key={colorId}
                  role="radio"
                  aria-checked={isSelected}
                  className={`settings-accent-swatch${isSelected ? ' settings-accent-swatch--selected' : ''}`}
                  style={{ background: ACCENT_SWATCH_COLORS[colorId] }}
                  title={ACCENT_COLOR_LABELS[colorId]}
                  aria-label={ACCENT_COLOR_LABELS[colorId]}
                  disabled={isSavingPreference}
                  onClick={() => void persistProfilePreference({ accentColor: colorId })}
                />
              )
            })}
          </div>
        </div>
      </section>

      <section className="panel-card">
        <h3 className="settings-section__title">通知</h3>
        <div className="settings-row">
          <div>
            <p className="settings-row__label">記録リマインダー</p>
            <p className="settings-row__description">
              {isReminderEnabled ? '通知が有効です' : 'ONにすると、負荷や記録に関する通知が届きます'}
            </p>
          </div>
          <ToggleSwitch
            checked={isReminderEnabled}
            onChange={(checked) => {
              void handleReminderToggle(checked)
            }}
            label="記録リマインダー"
          />
        </div>
      </section>

      <section className="panel-card">
        <h3 className="settings-section__title">データ連携</h3>
        <div className="settings-row settings-row--wrap">
          <div className="settings-row__text">
            <p className="settings-row__label">Apple Health</p>
            <p className="settings-row__description">
              {profile?.appleHealthLastSyncedAt ? `最終同期: ${formatSyncedAt(profile.appleHealthLastSyncedAt)}` : '未同期'}
            </p>
          </div>
          <div className="settings-row__actions">
            {showAppleHealthSyncButton && (
              <button type="button" className="btn-secondary" onClick={handleAppleHealthSyncClick}>
                今すぐ同期
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={() => setIsAppleHealthGuideOpen((current) => !current)}>
              連携手順を見る
            </button>
          </div>
        </div>
        {isAppleHealthGuideOpen && (
          <div className="settings-guide">
            <p className="settings-guide__title">iOSショートカットでの連携手順（概要）</p>
            <ol className="settings-guide__list">
              <li>iPhoneの「ショートカット」アプリで新規オートメーション（または手動実行用ショートカット）を作成する</li>
              <li>「ヘルスケア」アクションで睡眠・ワークアウトのデータを取得する</li>
              <li>取得したデータを本アプリの連携用エンドポイントへPOST送信するアクションを追加する</li>
              <li>送信先URLと認証ヘッダー（x-webhook-secret）は開発者にご確認ください</li>
              <li>「今すぐ同期」ボタンを使うには、上記とは別に『{APPLE_HEALTH_SYNC_SHORTCUT_NAME}』という名前の手動実行用ショートカットもあらかじめ作成しておく必要があります</li>
            </ol>
          </div>
        )}
      </section>

      <section className="panel-card">
        <h3 className="settings-section__title">データのエクスポート</h3>
        <div className="settings-row">
          <div>
            <p className="settings-row__label">全データをダウンロード</p>
            <p className="settings-row__description">
              トレーニング・食事・体調等、あなたの記録データをJSON形式の単一ファイルでダウンロードします
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={() => void handleExportData()} disabled={isExporting}>
            {isExporting ? '準備中...' : 'データをエクスポート'}
          </button>
        </div>
      </section>

      <section className="panel-card">
        <h3 className="settings-section__title">アカウント</h3>
        <div className="settings-row">
          <div>
            <p className="settings-row__label">アカウント保護有効</p>
            <p className="settings-row__description">ログイン中: {user?.email ?? '不明'}</p>
          </div>
          <button type="button" className="btn-secondary" onClick={() => void signOut()}>
            ログアウト
          </button>
        </div>
      </section>

      <section className="panel-card">
        <h3 className="settings-section__title">セキュリティ・アカウント</h3>

        <form className="settings-form" onSubmit={(event) => void handleEmailChangeSubmit(event)}>
          <p className="settings-form__label">メールアドレスの変更</p>
          {emailChangeMessage && (
            <p className={`settings-form__message settings-form__message--${emailChangeMessage.variant}`}>{emailChangeMessage.text}</p>
          )}
          <div className="settings-form__row">
            <input
              type="email"
              className="settings-form__input"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              placeholder="新しいメールアドレス"
              autoComplete="email"
              required
            />
            <button type="submit" className="btn-secondary" disabled={isSubmittingEmail}>
              {isSubmittingEmail ? '送信中...' : '変更'}
            </button>
          </div>
        </form>

        <form className="settings-form" onSubmit={(event) => void handlePasswordChangeSubmit(event)}>
          <p className="settings-form__label">パスワードの変更</p>
          {passwordChangeError && <p className="settings-form__message settings-form__message--error">{passwordChangeError}</p>}
          <input
            type="password"
            className="settings-form__input"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="新しいパスワード"
            autoComplete="new-password"
            required
          />
          <input
            type="password"
            className="settings-form__input"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="新しいパスワード（確認用）"
            autoComplete="new-password"
            required
          />
          <button type="submit" className="btn-secondary settings-form__submit" disabled={isSubmittingPassword}>
            {isSubmittingPassword ? '更新中...' : 'パスワードを更新'}
          </button>
        </form>
      </section>
    </div>
  )
}
