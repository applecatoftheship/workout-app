# ワークアウト管理アプリ

## プロジェクト概要

トレーニング・食事・体調を一元管理する個人向けアプリ。
現在は単一ユーザーで運用しているが、将来的に複数ユーザーへの展開を想定している。

想定ユーザー：中〜上級者（数値の追跡が目的）
主軸：トレーニング記録と食事・PFC管理が同等

## 技術スタック

- フロントエンド：React + TypeScript + Vite
- バックエンド：Supabase（PostgreSQL、REST API経由）
- ホスティング：Vercel（GitHub連携で自動デプロイ）
- PWA：vite-plugin-pwa
- リポジトリ：applecatoftheship/workout-app

## 現在のファイル構成（2026年9月16日時点）

画面（pages）・フォーム/グラフ部品（components）・API層（api）・
ユーティリティ（utils）・型定義（types.ts）に分離済み。

```
src/
  api/            client.ts（Supabase Authセッション経由のgetCurrentUserId）,
                  dailyConditions.ts, dishes.ts, dishIngredients.ts, goals.ts,
                  trainingLogs.ts（種目マスタ・実績）, trainingTemplates.ts,
                  trainingSchedules.ts, foodItems.ts, mealLogs.ts,
                  mealPhotoAnalysis.ts（Gemini画像解析、2026年9月14日）,
                  sportLogs.ts（soccer_logsの後継、2026年9月13日）,
                  workouts.ts（Apple Health連携）, profiles.ts, badges.ts,
                  dailyComment.ts, dataExport.ts, notifications.ts,
                  pushSubscriptions.ts
  utils/          calendarHelpers.ts, chartHelpers.ts（calculateMovingAverage等）,
                  acwrHelpers.ts（ACWR疲労残高計算）,
                  sportCalorieHelpers.ts（soccerCalorieHelpers.tsを吸収・削除、
                  2026年9月13日）, nameMatching.ts（類似名確認ダイアログ用、
                  2026年8月19〜20日）, oneRepMaxHelpers.ts・
                  trainingVolumeSummaryHelpers.ts（1RM推移・自己ベスト・総ボリューム
                  可視化、2026年9月15日）, mealPhotoHelpers.ts・imagePrep.ts
                  （Gemini画像解析）, dishIngredientHelpers.ts,
                  periodizationHelpers.ts（MD基準の栄養・負荷調整）,
                  healthMetricsHelpers.ts・healthAutoExportHelpers.ts・
                  healthDataTrackerHelpers.ts・appleHealthSyncHelpers.ts
                  （Apple Health連携）, streakHelpers.ts, retryHelpers.ts
                  （Gemini呼び出しの汎用リトライ処理）、他
  hooks/          useAuth.tsx, useTheme.ts, useToast.tsx, useConfirm.tsx,
                  useBadgeEvaluator.ts, useDailyAiComment.ts, usePushSubscription.ts
  styles/         tokens.css（デザイントークン本体）, buttons.css
  pages/          Dashboard(.css), MonthlyCalendar(.css), ProgressGraph(.css),
                  Settings(.css), Login.tsx, Signup.tsx, UserProfile(.css)
  components/
    ACWRGaugeCard(.css), BadgeGallery(.css), BottomNav(.css), GoalPanel(.css),
    RecordFormModal(.css)（App.tsxから条件付きレンダリング＋React.lazyで分離、
    パフォーマンス改善フェーズ2・2026年9月16日）, RecordSheet(.css),
    TrainingTemplateManager.tsx、他
    calendar/     ConditionForm.tsx, ScheduleForm.tsx, SportLogForm.tsx,
                  WorkoutForm.tsx（各記録フォーム）, TrainingEditListFlow.tsx・
                  TrainingExerciseEditModal.tsx・TrainingExerciseCard.tsx・
                  TrainingSetCard.tsx・ExerciseNameInput.tsx（旧
                  TrainingLogForm.tsxを種目カード＋編集モーダル分離で置き換え、
                  2026年8月28日）, MealLogWizardModal.tsx（旧MealLogForm.tsxを
                  置き換えた3ステップウィザード、2026年8月29日新設。写真解析・
                  料理名機能の追加で1000行超まで肥大化、下記「既知の技術的負債」
                  参照）, MealLogCard.tsx・MealFoodItemCard.tsx・
                  DailyReportModal(.css)・CalendarDaySummaries.tsx（閲覧専用
                  サマリー表示、編集フォームとは別コンポーネント）,
                  MealPhotoAnalyzeSection(.css)（Gemini画像解析、2026年9月14日）,
                  DishFormModal(.css), FoodItemFormModal(.css),
                  GenreFoodPicker.tsx, ExercisePicker.tsx, SportLogCard.tsx,
                  WorkoutEditListFlow.tsx, BulkScheduleImportModal(.css),
                  CalendarForms.css, TrainingExercise.css, MealLogEntry.css
    graphs/       TrainingChart（サマリーカードのみ）, TrainingVolumeChart,
                  TrainingBodyPartDonut, TrainingBodyPartList, WeightChart,
                  SleepChart, FatigueChart, OneRepMaxChart・PersonalBestList
                  （1RM推移・自己ベスト、2026年9月15日新設）, ChartCommon.css
    celebration/  CelebrationProvider.tsx, PRCelebrationCard.tsx,
                  StreakCelebrationCard.tsx, Celebration.css
    common/       ConfirmDialog(.css)（window.confirm()全廃対応）
    timer/        RestTimerModal(.css)
  App.tsx / App.css   状態管理・データ取得・ルーティングのみ。Dashboard・
                  MonthlyCalendar・ProgressGraph・Settings・UserProfile・
                  RecordFormModalはReact.lazyでコード分割済み（パフォーマンス
                  改善フェーズ2、2026年9月16日）
  types.ts        全ドメイン型を集約
```

`mockData.ts`は2026年8月12日に完全削除。

旧`TrainingLogForm.tsx`・`MealLogForm.tsx`（かつて本セクションで「300行超だが
分割しない」と記載していたファイル）は、2026年8月28〜29日のUI/UX刷新で
それぞれ複数ファイルへ分割・置き換えされ、現存しない（本セクションの旧記載が
陳腐化していたのを2026年9月16日のパフォーマンス調査で発見・修正）。分割の
経緯・判断理由は`.claude/references/architecture-history.md`参照。現時点で
最大のファイルは`MealLogWizardModal.tsx`（1055行）で、機能一体性を優先して
分割しない旧方針を踏襲しているが、1000行を超えており分割検討の目安には
達している。

## 重要な運用ルール

### Supabase

- 新規テーブルを作ったら、必ず先に grant とRLSポリシーを設定してから動作確認する。
  後付けにすると 401 / 42501 エラーの原因調査に時間がかかる。
- 新規テーブルを作成するマイグレーションには、**anon・authenticated・service_role
  の3ロールそれぞれについて**、必ず`revoke all on <table> from <role>;` →
  `grant <実際にそのロールが必要とする操作のみ> on <table> to <role>;`の順で書く
  （2026年9月13日、全23テーブルのanon/authenticated/service_role権限監査で
  service_role以外にも同様の過剰権限問題があることが判明し、対象ロールを拡大）。
  Supabaseは新規テーブルに REFERENCES/TRIGGER/TRUNCATE を自動付与するため、
  grant だけでは過剰権限が残る（2026年9月4日、health_metrics新設時の調査で判明）。
  ロールごとの原則：
  - **anon**（未ログインでも到達するクライアント）は、実際にRLSで守られた
    anon経由のアクセスパターンが存在しない限りゼロ権限とする（例外：push通知の
    既読化のようにログインセッションを持たないコンテキスト＝Service Workerから
    device_idベースのRLSで守られたアクセスをする場合のみ、必要な操作を個別に
    許可する。src/sw.tsのnotifications既読化が現状唯一の例）。
  - **authenticated**は、ブラウザ側のAPIファイル（src/api/配下）が実際に呼んで
    いるselect/insert/update/delete操作のみを付与する。UPDATE/DELETEに`.eq()`等の
    WHERE条件を伴う場合はSELECT権限も併せて必要になる点に注意する
    （PostgreSQLの標準仕様。単純な`.upsert(row, {onConflict: '...'})`のみの
    操作はSELECT不要）。
  - **service_role**は、api/配下のサーバーレス関数が実際に呼んでいる操作のみを
    付与する。
  （2026年8月29日の過剰権限監査ではservice_roleのsoccer_logsのみ是正し、
  その後新設したworkouts・profiles・user_badgesには再び自動付与されたまま
  運用されていた（health_metricsは新設時に本ルールに沿って是正済み）。
  2026年9月13日、anon/authenticated/service_role全ロール・全23テーブルを対象と
  した是正マイグレーション（`20260913010000_anon_authenticated_service_role_
  grants_audit_DRAFT.sql`）をドラフト作成済みだが、本ファイル作成時点では
  未実行）。
- スキーマ変更は Supabase の SQL Editor で実行する。Claude Codeから直接
  Supabaseへは接続していないため、SQLは必ず人間が手動で実行する
  （スキーマ変更・SQL実行を指す。読み取り専用のREST API呼び出しについては
  別途、下記「本番シークレットの取り扱い」節を参照）。
- 本番と開発が同一プロジェクトのため、スキーマ変更は即座に本番へ反映される。
  破壊的な変更を行う前は必ず確認を取ること。
- 実行済みSQLは `.claude/references/sql-migrations.md` に日付付きで記録している。
  今後は `migrations/` ディレクトリへの保存に切り替える予定。
- 初期データを `insert ... on conflict (name) do nothing` で投入する場合、
  名前が異なる旧データとは重複を検知できず共存してしまう
  （2026年8月13日、meal_sizesで実際に発生：新4件と旧4件が両方残り、
  ドロップダウンに8件表示される状態になった）。投入前に対象カラムへの
  一意制約が効いているか、旧データの有無を確認すること。

### 本番シークレットの取り扱い（2026年9月15日制定）

2026年9月15日、本番DB調査作業中に`SUPABASE_SERVICE_ROLE_KEY`を`vercel env pull`で
ローカルファイルに書き出し、本番DBへの直接接続に使おうとした事例が発生した
（安全機構にブロックされ中止、ファイルは即座に削除し残留が無いことを確認済み。
実害無し）。「production migrationsは人間実行のみ」の既存方針の延長として、
以下を明文化する。以下は上記「人間の手動実行が必須の操作」とは別カテゴリの
制約（実行の可否ではなく、機密情報の取り扱いに関する禁止事項）である。

- service_roleキー・webhook secret（`APPLE_HEALTH_SYNC_SECRET`等）といった
  本番シークレットは、**調査目的であっても**ローカルファイルに書き出したり、
  本番DB・本番APIへの直接接続に使用したりしない（`vercel env pull`で本番環境の
  シークレットを取得すること自体を含む）。
- 本番DBへの読み取り専用の調査が必要な場合、claude-in-chromeで本番環境に
  ログイン済みのブラウザセッションから取得した認証済みセッショントークン
  （`authenticated`ロール、RLS適用済み）経由でSupabaseのREST APIを叩く方式は
  使ってよいが、**実行前に必ずこのチャットへ一声かけること**（read-onlyの
  診断エンドポイントであってもチャットでの確認が必須、という既存の学びを
  ここでも適用する。「または」ではなく、実行前確認が前提の手順である）。
- 上記に反した場合は、たとえ実害が無くても（今回のように未然にブロックされた
  場合を含む）、その旨をJohnさんへ必ず報告すること。

### 開発方針

- 推測で仕様を補完しない。不明点は必ず確認する。
  （本プロジェクト全体で一貫している最重要ルール）
- 破壊的変更・大規模なリファクタリングの前には、内容を説明して承認を得る。
- 既存の動作を壊す可能性がある変更は、影響範囲を明示する。
- ブラウザでの動作確認（claude-in-chrome使用）はコーディング作業と別セッションで行う。
  実装完了後は一度セッションを区切り、動作確認は新規セッションで行うこと。
- グローバルな状態をstate変化のたびに全件同期するような設計（ローカルとリモートの
  diff検出による全件削除・再作成）は、部分的なフェッチ失敗時にデータを全損させる
  リスクがあるため、新規実装では避ける。個別CRUD方式（保存・削除をその都度APIで
  確定させる）を標準とする（2026年8月16日、トレーニング実績データ消失事故を踏まえた
  教訓。詳細は`.claude/references/changelog.md`の「2026年8月16日：トレーニング実績データ消失事故と対応」参照）。
- フェッチ処理のcatch節でloaded系のフラグを安易にtrueにしない。失敗時はfalseのまま
  維持し、エラー通知のみ行う（同上）。
- カレンダー閲覧専用化（Phase C、2026年8月16日）以降、「編集用フォーム」
  （`ScheduleForm.tsx`等）と「閲覧用の日別サマリー表示」（`CalendarDaySummaries.tsx`）
  が別コンポーネントに分かれている。予定・実績・食事記録等に表示項目を追加する際は、
  編集フォーム側だけでなく閲覧用サマリー側も更新が必要か確認すること（2026年8月18日、
  スプリント3で試合種別表示が編集フォームにのみ反映され閲覧用サマリーに反映されて
  いなかった見落としが発生）。
- `exercises`テーブルへ新規INSERTする際は`user_id`列を明示的に指定すること
  （2026年8月19日、AI一括取り込み欠落対応時の教訓）。`exercises`は
  `is_preset`/`user_id`の組み合わせで取得条件が決まる設計（`fetchExercises`の
  `.or('is_preset.eq.true,user_id.eq.${DEFAULT_USER_ID}')`）のため、`user_id`列に
  NOT NULLのデフォルト値が設定されておらず、`NULL`のまま登録すると`is_preset=false`
  の行は取得条件のどちらにも一致せず、`is_deleted=false`であってもアプリの種目
  選択UIから一切表示されなくなる。`food_items`・`meal_sizes`の「`NULL`=共有」方式
  とは扱いが異なる点に注意（詳細は`.claude/references/changelog.md`の「2026年8月19日の変更点」参照）。
- 種目・食材等のマスタに新規追加する前に、類似の既存名がないか確認すること
  （2026年8月19日の教訓）。表記ゆれによる重複登録（例：「シーテッドロー」と
  「シーテッドロウ」）は、追加登録した時点では気づきにくく、事後の
  `training_log_exercises.exercise_id`付け替え＋論理削除といった復旧作業が
  必要になる。

### デプロイ確認

- コミットしてもpushし忘れると、Vercelには反映されないままになる
  （2026年8月13日、dishes実装時に発生：ローカルでは動作確認できたのに
  本番ではタブ自体が表示されず、原因調査に時間がかかった。実体は
  「コミットが作られていただけでpushされていなかった」だった）。
  push指示を受けたら実行後に `git branch -vv` で `origin/main` との
  同期状況（ahead/behindが無いこと）を確認すること。
- 【2026年8月23日解消】以前は本番URLへの直接アクセス（バンドルハッシュの
  比較等）でしかデプロイ反映を間接的に確認できなかったが、`vercel` CLIを
  devDependencyに導入したことで、`vercel ls`（直近デプロイ一覧・status）・
  `vercel inspect <url>`（個別デプロイの詳細）をClaude Codeから直接実行して
  デプロイ状況を確認できるようになった。ただし、Claude Code公式のVercel
  プラグイン（`.claude/plugins`にインストール済み）に含まれる`/vercel:status`
  等のSkillは、本セッションでは`Unknown skill`エラーとなり呼び出せなかった
  （原因未特定）。実際に機能を確認できたのは素の`vercel` CLIコマンドの方で、
  プラグイン経由のスラッシュコマンドが使えるかは別セッションでの再確認が必要
  （推測で「プラグインも使える」とは記載しない）。

### 品質基準・自律修正ループ（Exit Criteria、2026年8月23日制定、同日改定）

タスク完了を人間に報告する前に、以下を自動実行すること。コード改修から
報告までの流れは「①vitest→②build→③（グリーンなら）ローカルコミット→
④ブラウザ確認は別セッション→⑤完了報告（デプロイ確認を含む）」の順とする。

1. `npx vitest run`（`src/utils/`配下のユニットテスト）と `npm run build`
   （TypeScript型チェック＋Viteビルド）を実行する。エラーが出た場合は
   エラーログを解析し、コードを修正して再実行する自律修正ループを
   最大5回まで行ってよい。この2つはローカルで完結し本番・リモート状態に
   一切影響しないため、失敗のたびに人間へ確認を求める必要はない。
2. 5回試行してもグリーンにならない場合はループを止め、以下3点を含む
   エスカレーションレポートを人間に提出すること（無限に繰り返さない・
   黙って諦めない）：①試した修正内容、②直近のエラーログとエラー理由、
   ③人間の判断が必要な理由。
3. `vitest`・`build`が両方グリーンになり、チェック担当（下記）の合格を得たら、変更内容をローカルに
   コミットする（`git add`＋`git commit`。2026年8月23日改定：以前は
   コミットも都度人間の指示を受けてから実行する方針だったが、この自律
   ループ内で完結する範囲に限り自動化した）。**pushは自動化しない。**
   pushは他者から見える状態変更であり、本番と開発が同一Supabaseプロジェクト
   であることも踏まえ、これまで通り人間の明示的な指示を都度受けてから
   実行する。
4. claude-in-chromeによるブラウザ動作確認は、上記「開発方針」の
   「ブラウザでの動作確認はコーディング作業と別セッションで行う」との
   既存ルール通り、`/clear`後の別セッションで分離実行する。この自律修正
   ループのゲートには含めない（同一セッション内でコード変更直後にブラウザ
   確認まで自動連結すると、コンテキストの肥大化を招き既存ルールとも
   矛盾するため）。
5. Vercel CLI（`vercel ls`/`vercel inspect`等、上記「デプロイ確認」参照）
   によるデプロイ状況の確認は、1〜4の自律修正ゲートの一部ではなく、
   人間への完了報告に含める最終確認ステップとして実施する（コード品質の
   Exit Criteriaとは別の関心事のため、同一ループに混ぜない）。

### チェック担当（checker）を必ず通す（2026年11月2日制定）

作る役と確かめる役を分ける。コードを書いたエージェントは、自分の変更を自分で合格にできない。

1. **実装担当**：変更を作り、`npx vitest run`・`npm run build`・`npx oxlint src` を実行して出力を残す。
   画面に関わる変更は、関係する画面をすべて開いてスクリーンショットを残す。
2. **`git add`** してから、**チェック担当** `.claude/agents/checker.md`（読み取り専用：Read/Grep/Glob のみ）に、
   ①仕様・受け入れ条件 ②`git diff --cached` の対象ファイル ③1の出力 を渡す。
3. チェック担当の最終行が `判定: 合格` で、チェック中にステージ済み差分が変わっていないときだけ、合格が記録される（`.claude/state/check-pass`、
   ステージ済み差分のハッシュ）。Claude Code では SubagentStart／SubagentStop フック（`.claude/hooks/checker-start.sh`・`checker-record.sh`）が自動で記録する。
   実装担当は自分で記録しない。不合格なら実装担当が直し、2からやり直す。
   フックの無い環境（Cowork のチャットから実装する場合）では、統括が別のサブエージェントをチェック担当として起動し、
   その最終行が `判定: 合格` だったときだけ、統括が `scripts/check-record.sh` を実行する。
4. **コミット**：`.githooks/pre-commit` が、記録のハッシュとステージ済み差分のハッシュを比べ、一致しなければ止める
   （チェック後に1行でも変えたら再チェック）。`.githooks/commit-msg` が `Checked-by: checker (…)` を自動で付ける。
5. **push**：`.githooks/pre-push` が、push するコミットに `Checked-by:` が無ければ止める。
6. この門番は `git config core.hooksPath .githooks` で有効になる（クローンし直したら再設定）。
   `--no-verify` での回避はエージェントには禁止（人間の判断でのみ可）。
7. コード以外の作業（本番データの登録・修正、調査報告）も、作業した本人ではない別のエージェントが、
   データベースの実数・画面・出典を自分で確かめてから報告する。

参考：Claude Code 公式「Best practices」（別のサブエージェントによるレビュー、読み取り専用のレビュー役、Stopフック）、
Anthropic「Harness design for long-running application development」（2026-03-24、生成役と評価役の分離）。

### 人間の手動実行が必須の操作（2026年8月23日整理）

自律化・自動化を進めた結果、現時点でClaude Codeが代行できず人間の手動実行が
必須なのは以下の2点のみ。

1. **Supabase本番データベースへのマイグレーション適用**（`supabase db push`
   実行、またはSQL Editorでの実行）。
   【理由】本番と開発が同一Supabaseプロジェクトであるため、誤ったスキーマ
   書き換えが即座に本番データへ反映される。Claude Codeが生成したマイグレー
   ションSQLは人間が最終プレビューし、実行そのものは必ず人間が行うことで
   本番データ全損を防ぐ安全策とする（上記「Supabase」節の既存ルールと同一）。
2. **Vercel／GitHubの認証系コマンド**（`vercel login`・`vercel link`・
   GitHubの初回認証等、アクセストークンや秘密情報の発行・入力を伴うもの）。
   【理由】認証情報を扱う操作であり、Claude Codeが直接取り扱ってはならない
   （本ドキュメント全体の安全原則）。

**認証系CLIコマンドの試行回数制限（2026年9月21日追記）**：
- Vercel CLI（`vercel ls`・`vercel inspect`等）・GitHub CLI（`gh`）等、ブラウザでの
  ログイン確認を伴う可能性があるコマンドは、**1回実行して非対話で完了しなかった場合
  （入力待ち・確認プロンプト・ブラウザが開く等）、リトライせず直ちに中断すること**。
  自己修復ループ（Exit Criteria、最大5回）の対象には含めない
- 中断した場合は人間へ報告する。人間側の対応（再ログイン等）を待たずに同じコマンドを
  再実行しない
  （2026年9月21日、`vercel login`の意図しない多重起動でブラウザタブが大量発生した
  インシデントを受けて追記）

上記2点以外（マイグレーションSQLファイルの作成・vitest/buildの実行・
ローカルコミット・デプロイ状況確認等）はClaude Codeが自律的に実行してよい。

## デザイントークン（2026年8月15日 UIブラッシュアップで刷新）

旧コンセプト「ナイター照明の下のピッチ」（ピッチグリーン系）は廃止し、
オレンジ×ティールの配色に完全移行した。トークン本体は `src/styles/tokens.css`
に定義（ライト/ダーク両対応）。`src/index.css`側にも旧トークン名
（`--color-pitch`等）が残っているが、これは新トークンへの**エイリアス**であり、
既存コンポーネントCSSが旧名を参照していても新配色が反映される。Dashboard・
MonthlyCalendar・CalendarForms・graphs（ProgressGraph）・RecordSheet・Settingsは
Phase 1〜5（2026年8月15〜16日、`.claude/references/changelog.md`の「2026年8月15〜16日の変更点」参照）およびGoalPanel.css・
BulkScheduleImportModal.css・DishFormModal.css（2026年8月16日、`.claude/references/changelog.md`の「技術的負債一括解消」
参照）で新トークン名への置き換えが完了済み。色を直接ハードコードせず、必ず変数を経由すること。

| 用途 | 色（ライト） | 色（ダーク） |
|---|---|---|
| 背景（base） | #FAFAF8 | #0B0E11 |
| 背景（surface） | #FFFFFF | #14181D |
| テキスト（primary） | #1B1D1F | #F2F1ED |
| テキスト（secondary） | #6B6F76 | #9B9FA6 |
| アクセント | #E85D2C（オレンジ） | #FF7A33 |
| データ（グラフ等） | #1D9C93（ティール） | #35C9C0 |
| 成功 | #2E7D4F | #4CAF6D |
| 注意 | #B9791E | #F2B84B |
| 危険 | #B4443C | #E2685F |

ダークモードは`<html data-theme="dark">`属性で切り替え（`src/hooks/useTheme.ts`）。
【2026年8月28日改定】既定値はダーク固定（旧実装のOS設定`prefers-color-scheme`への
追従は廃止）。`localStorage`（`workout-app:theme`キー）に選択したテーマを保存し、
リロード後も手動で選んだテーマを維持する（保存値が無い初回アクセス時のみダークを
既定値として使う）。

フォントはInterに統一（`@fontsource/inter`でセルフホスティング、PWAオフライン
対応のためGoogle Fonts CDNは不使用）。旧来の見出し用Oswald・数値用JetBrains Mono
は廃止し、数値表示には`.metric-value`ユーティリティクラス（`tabular-nums`）を使う。

ダッシュボードの濃紺ヒーローカードは、Phase 3（2026年8月15日、`.claude/references/changelog.md`の「2026年8月15〜16日の変更点」参照）で
カロリーリング等の新デザインに置き換え済みで撤去済み。`GoalPanel.css`・
`BulkScheduleImportModal.css`・`DishFormModal.css`に残っていた旧トークン名
（`--color-pitch`・`--color-amber`・`--color-ink`・`--color-surface`・`--color-text`・
`font-mono`・`font-display`等）は、2026年8月16日の技術的負債一括解消で新トークン名に
置き換え済み（`.claude/references/changelog.md`の「2026年8月16日: 技術的負債一括解消」参照）。`src/index.css`側の
旧トークンエイリアスも、他に参照が残るもの以外は削除済み。

## データ構造（2026年8月12日 再設計済み）

**トレーニング**：種目マスタ（exercises）・セット単位実績（training_sets）・
テンプレート（training_templates / training_template_exercises）。
`training_log_exercises`は`exercise_id`+`order_index`のみを持ち、実績は
`training_sets`にセットごと（set_number, weight, reps, is_warmup）で保存する。
`training_logs.user_id`は固定プレースホルダー
`00000000-0000-0000-0000-000000000002`（`DEFAULT_USER_ID`, src/api/trainingLogs.ts）。
認証実装は後回しのため実質単一ユーザー運用だが、`unique(user_id, log_date)`
制約が機能する状態にしている。

**食事**：`food_items`に基準量（serving_amount/serving_unit）と論理削除フラグ
（is_deleted）、`meal_log_food_items`に確定スナップショット列（amount/calories/
protein/fat/carbohydrates）を追加。保存時点の食材データで栄養値を確定させる
方式のため、以後food_itemsを修正しても過去の食事記録は変化しない。
`custom_multiplier`列はDBに残存するが新コードからは未参照（後日削除を検討）。

いずれもSQL実行済み・動作確認済み。SQL全文と設計判断の理由は
`.claude/references/sql-migrations.md` / `.claude/references/architecture-history.md` 参照。

**予定（2026年8月12日 基礎インフラ構築、SQL実行済み・動作確認済み）**：`training_schedules`
（1日複数件可、`scheduled_date`単体のUNIQUE制約なし。`template_id`は
`training_templates`への任意参照）。API層は`src/api/trainingSchedules.ts`、
UIは`MonthlyCalendar.tsx`の「予定」タブ（`ScheduleForm.tsx`）。カレンダー
セルのアイコンは完了✅／未実施警告⚠️（cancelled含む）／予定絵文字（既定🏋️）を
状態から算出（`getScheduleDayIcon`, src/utils/calendarHelpers.ts）。
`TrainingLogForm.tsx`でトレーニング実績を完了として保存すると
`completeScheduleForDate`を呼び、当日の`scheduled`な予定を1件（テンプレート
一致優先、なければ最古）自動で`completed`にする。完了後は
`onScheduleUpdated`コールバック経由でMonthlyCalendar側のスケジュール一覧を
即時再取得し、リロードなしでカレンダーアイコンに反映する。

**予定ステップ2（2026年8月12日 実装済み）**：AIプロンプト生成＆JSON一括取り込み
（`BulkScheduleImportModal.tsx`）。MonthlyCalendarヘッダーの「✨ AI予定一括
取り込み」ボタンから開く。ChatGPT/Gemini等に渡すプロンプトのコピー、JSON
貼り付け＆バリデーション（scheduledDate/title必須チェック）、
`training_templates`とのtemplateName自動紐付け（`.trim()`一致）、
プレビュー、追加登録／上書き登録（対象期間の既存予定を削除してから挿入、
`deleteSchedulesInRange`）の一括登録に対応。SQL全文は
`.claude/references/sql-migrations.md`参照。

## 既知の技術的負債

改修時に遭遇したら、勝手に直さず報告すること。

1. 予定の置き場所がまだ2箇所に分散（一部解消・一部は残存）
   - training_schedules テーブル（MonthlyCalendar.tsx・Dashboard.tsxで接続済み）
   - training_templates（`training_schedules.template_id`で参照可能）

   **解消済みの部分（2026年8月18〜19日）**：予定作成時にテンプレートを選択すると、
   タイトル・部位が自動入力されるようになった（`ScheduleForm.tsx`の
   `handleTemplateChange`／`buildAutoTitle`）。`Settings.tsx`に
   テンプレート管理UI（`TrainingTemplateManager.tsx`）を新設し、テンプレートの
   新規作成・一覧・削除・「予定を作成」ボタン（該当テンプレートを事前選択した
   状態で新規予定フォームを開く）に対応した。2026年8月19日には、名前・種目構成の
   フル編集にも対応した（`updateTrainingTemplate`、`training_templates`本体を
   更新しつつ`training_template_exercises`は対象テンプレートID分のみ全削除・
   再登録する子テーブル入れ替え方式。全件diff同期ではなく、対象が確定済みの
   1レコード分の入れ替えに限定した安全な範囲）。実績保存時の自動完了判定・
   AI一括取り込み時のtemplateName紐付けも従来通り機能する。

   **残っている部分**：テンプレートと予定はあくまで別テーブル・別概念のままで、
   一元化（例：予定がテンプレートの内容を都度参照するのではなく、テンプレート
   選択時に内容をコピーして予定側に確定させる設計への統合等）はしていない。

   **テンプレート編集時、既存の予定への変更波及は意図的に見送り
   （2026年8月19日、調査の結果による設計判断）**：予定作成時のテンプレート
   自動入力は「作成時コピー確定方式」であり、`training_schedules.title`は
   一度書き込まれると以後テンプレートとは無関係な独立した文字列になる
   （動的参照ではない）。このため、テンプレート編集後にそれを参照している
   既存の予定へ内容を反映させる機能の実装を検討したが、`training_schedules`には
   タイトルが「自動入力のまま」か「ユーザーが手動編集済み」かを区別する追跡列が
   存在せず、実装するとユーザーが意図的に手直ししたタイトルを誤って上書きして
   しまうリスクを排除できないため、見送った（実装漏れではなく調査に基づく
   設計判断。技術的負債6番のcompleteScheduleForDate逆方向処理見送りと同種の
   「変更履歴を追跡する手段がない」という構造的理由）。

2. 子テーブルの一覧取得クエリはuser_idでフィルタしていない（案A・見送り）
   （2026年8月18日、技術的負債棚卸しに伴う調査・対応。旧記載を調査結果に基づき
   書き換え）。`training_log_exercises`・`training_sets`・`training_template_exercises`・
   `meal_log_food_items`・`dish_food_items`にはuser_id列があるが、一覧取得系の
   クエリ（`fetchTrainingLogs`・`fetchTrainingTemplates`・`fetchMealLogs`・
   `fetchDishesWithDetails`・`fetchLatestExerciseRecord`）は`select('*')`等で
   子テーブルを全ユーザー分取得したうえで、親テーブル（training_logs・meal_logs等）の
   user_idスコープと突き合わせてJS側でフィルタしている。最終的な表示結果は正しく
   スコープされるが、複数ユーザー化した際は他ユーザーの生データが一度クライアントに
   送信される（ネットワークレスポンスには含まれる）点に注意が必要。この是正
   （案C：全クエリへのuser_idフィルタ明示追加）は今回は見送り、Supabase Auth導入
   （認証実装）とRLS設計の見直しをセットで行う際にまとめて対応する方が二度手間に
   ならないと判断した。

   なお、削除系の「IDのみで直接delete」パターン（`deleteTrainingLogExerciseRemote`・
   `deleteTrainingLogRemote`・`deleteMealLogRemote`・`deleteDish`）については、
   削除クエリに`.eq('user_id', DEFAULT_USER_ID)`を追加する軽微な修正（案B）を
   2026年8月18日に実施済み。ただし、**RLSポリシーは対象テーブルすべて
   `for all using (true) with check (true)`（全許可）のままであり、
   アプリ側のuser_idフィルタは「アプリ自身のバグによる誤操作を防ぐガード」で
   あって「セキュリティ境界」ではない**点に注意。悪意ある第三者への防御は
   Supabase Auth導入により`auth.uid()`ベースのRLSポリシーへ切り替えない限り
   実現できない（認証実装自体が別の未着手の大きな課題）。

3. （監視事項）ACWR・移動平均とも「DBキャッシュせず呼び出しのたびに全件から
   動的計算する」方針を採用している（`acwrHelpers.ts`の`calculateACWR`、
   `chartHelpers.ts`の`calculateMovingAverage`、いずれも2026年8月16〜17日）。
   現在のデータ量では実害はないが、`calculateMovingAverage`は日ごとに直近7日分を
   フィルタで全件スキャンする実装のため、将来的にtraining_logs・daily_conditions等が
   大幅に増えた場合（数年分の運用等）、計算コストが問題になる可能性がある。
   現時点では対応不要だが、体感速度が悪化した場合は集計期間の絞り込みや
   メモ化を検討すること。

4. AI一括取り込みのマスタ名一覧未同梱
   （2026年8月17〜18日、AI一括取り込み拡張・名称マッチング改善時の判断）。
   種目名・食材名のマッチングは、完全一致→末尾括弧書き除去の再マッチという
   フォールバックのみで対応しており、プロンプトに`exercises`/`food_items`の
   実際のマスタ名一覧は埋め込んでいない（件数が多くプロンプトが冗長になるため
   見送った判断）。表記ゆれ（送り仮名違い・別名等）がフォールバックでも拾えない
   場合は引き続きスキップ＋警告表示となる。マスタ件数が今後絞り込める、または
   プロンプト長の制約が緩和されるようであれば、代表例の同梱や候補選択UIの追加を
   検討の余地あり。

   **実例（2026年8月19日）**：この技術的負債が実際に発生し、2026-08-02〜08-17の
   9日分でトレーニング記録が一部欠落する事象につながった。マスタに未登録の
   種目11件（バイセップ・トライセップ・トーソローテーション等）に加え、
   表記ゆれ3件（「ラット・プルダウン」「クランチ台」「ペクトラルフライ」）が
   フォールバックでも救えずスキップされていた。復旧は手動再取り込みで対応した
   （詳細は`.claude/references/changelog.md`の「2026年8月19日の変更点」内「AI一括取り込みでのトレーニング
   記録欠落」参照）。この際、復旧作業中に新規追加した「シーテッドロー」が
   既存の「シーテッドロウ」と同一種目の重複だったことも後日判明していた。

   **類似度確認ダイアログ機能の実装により一部解消（2026年8月19〜20日）**：
   上記の実例を踏まえ、類似度判定（レーベンシュタイン距離ベース、閾値0.6）による
   確認ダイアログ機能を実装した（詳細は`.claude/references/changelog.md`の「2026年8月19〜20日：AI一括取り込み・
   マスタ登録時の類似名確認ダイアログ機能」参照）。これによりAI一括取り込み時の
   非完全一致名・マスタ新規登録時の表記ゆれ重複は、確認ダイアログ経由で検知・
   防止できるようになった。ただし、プロンプトへのマスタ名一覧未同梱という
   この項目本来の論点（フォールバックが拾えない候補は依然スキップ＋警告のまま）
   自体は変わっていないため、項目としては残す。

5. カレンダーの✅アイコンが、種目全削除後も自動的に「未完了」へ戻らない
   （2026年8月18日、種目単位削除UI実装時の動作確認で判明。同日、技術的負債#7・#8
   まとめ実装指示書に基づき調査を実施し、実装を見送ることを判断済み）。
   カレンダーセルの完了アイコンは`training_schedules.status`（`getScheduleDayIcon`,
   src/utils/calendarHelpers.ts）に基づいており、`TrainingLogForm.tsx`での実績保存時に
   `completeScheduleForDate`で一方向にschedule側を`completed`にする連動はあるが、
   その後トレーニング実績側の種目を全削除しても、schedule側のstatusは自動的に
   `scheduled`等へ戻らない。上記1番「予定の置き場所が2箇所に分散」（予定と実績が
   別テーブルに分かれていること自体に起因する整合性の課題）の一部として扱うか、
   独立した項目とするかは判断が分かれるため、ここでは独立項目として記録する
   （予定側の状態管理を実績の変更に追従させる設計変更が必要になるため、対応する
   場合は影響範囲が1番よりも広い可能性がある）。

   **調査結果と実装見送りの判断（2026年8月18日）**：`completeScheduleForDate`の
   呼び出し箇所は`TrainingLogForm.tsx`の`saveTrainingLog`1箇所のみで、逆方向
   （未完了化）の関数は存在しない。根本原因は、`completeScheduleForDate`が
   「どの`training_schedules.id`を完了させたか」を一切記録しない、一方向の
   その場限りのUPDATEとして設計されている点にある。`training_schedules`は
   1日複数件可（上記1番参照、`scheduled_date`単体のUNIQUE制約なし）のため、
   同日に複数の予定が完了済みの状態では、逆方向処理が「今どの予定を`scheduled`に
   戻すべきか」を機械的に判定する手段がなく、無関係の予定を誤って`scheduled`に
   戻してしまうリスクがある。安全に実装するには、最低限「完了操作がどの
   `training_schedules.id`を完了させたか」を追跡する仕組み（列追加、または
   `completeScheduleForDate`自体の設計見直し）が必要であり、これは1〜2関数の
   追加では収まらない規模の変更と判断し、今回は実装を見送った。

6. vercel CLI導入時のnpm audit脆弱性を据え置いた（2026年8月23日）。
   vercel CLI導入時、npm auditで28件の脆弱性（`@vercel/node`・`@vercel/python`等、
   ビルド実行系のtransitive依存）を検出。本プロジェクトではvercelをデプロイ状態確認
   のみに使用し、`vercel dev`/`vercel build`等のビルド実行コマンドは使わない前提の
   ため、`npm audit fix --force`（vercel 54.17.3への破壊的ダウングレード）は実施せず
   据え置いた。ビルド実行系コマンドを将来使う場合は再検討が必要。

## 進行中の計画（現在地）

作業順序：土台整備 → トレーニング → 食事 → 予定

- トレーニング：完了（種目マスタ・training_sets・テンプレート・UI）
- 食事：完了（基準量・論理削除・スナップショット保存・UI、SQL実行・動作確認済み）。
  料理（dishes・meal_sizes、サイズ倍率つきPFC計算）のUIも2026年8月13日に
  実装・動作確認済み。食材の論理削除UIも2026年8月13日に実装・動作確認済み。
  残作業は技術的負債2番（既存食材の基準量個別修正）のみ
- 予定：ステップ1（基礎インフラ：training_schedules接続・絵文字表示・
  実績完了自動連動）・ステップ2（AI予定一括取り込み）とも実装・SQL実行・
  動作確認済み。Dashboard.tsxの当日予定表示もtraining_schedules直接取得に
  移行済み。残作業はtraining_templatesとの内容連携（技術的負債1番）
- サッカー：2026年8月13日にsoccer_logs新設・UI実装・SQL実行・動作確認済み
  （活動種別・活動時間・走行距離・スプリント回数・最高速度の記録、
  MET方式による消費カロリー推定）。特に残作業なし

データ件数は都度Supabaseで確認する（このファイルでは追跡しない）。

## 参照ドキュメント

- `.claude/references/sql-migrations.md` — 実行済みSQLの全文
- `.claude/references/architecture-history.md` — 再設計の背景・判断理由
- `.claude/references/changelog.md` — 2026年8月13日〜8月29日の日付ごとの変更点
