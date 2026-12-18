# StreamNook Japanese (ja) localization catalog

# Language picker
lang-picker-aria = 言語を変更
lang-picker-tooltip = アプリの言語
lang-follow-device = 端末の言語に従う（{ $language }）
lang-follow-device-short = 端末の言語に従う

# Desktop system tray and background mode
tray-show = StreamNook を表示
tray-open-multichat = MultiChat を開く
tray-overlay-clickable = チャットオーバーレイをクリック可能にする
tray-automations-resume = オートメーションを再開
tray-automations-pause = オートメーションを一時停止
tray-automations-back = 戻りました
tray-automations-away = 離席中にする
tray-quit = StreamNook を終了
tray-bg-waiting = 未獲得バッジの収集を待機中
tray-bg-collecting = { $name } を獲得中（{ $cur } / { $req } 分）
tray-bg-paused = バッジ収集を一時停止中
tray-bg-autopilot-paused = Autopilot を一時停止中
tray-bg-autopilot-waiting = ドロップを待機中
tray-bg-signed-out = バッジ獲得のため Drops にサインインしてください
tray-bg-consent = { $provider } が Twitch を使うには許可が必要です
tray-bg-update-ready = アップデートの準備完了
tray-bg-open = StreamNook を開く
tray-tooltip-status = StreamNook: { $status }
tray-told-notice = StreamNook はトレイで未獲得バッジの収集を続けます。停止するにはトレイアイコンから終了してください。
tray-closing-notice = 未獲得バッジの収集が停止したため、StreamNook を終了します。
tray-action-open = 開く

# Setup Wizard (Onboarding)
setup-swipe-hint = 横にスワイプしてページを移動
setup-welcome-title-top = ようこそ
setup-welcome-title-brand = StreamNook
setup-welcome-subtitle = はい、またセットアップウィザードです。数クリックで終わるのでお付き合いください。
setup-cta-get-started = はじめる
setup-components-ready-title = コンポーネント準備完了
setup-components-ready-subtitle = 広告ブロッカーの準備ができました。次へ進みます。
setup-components-working-title = セットアップ中
setup-components-working-subtitle = 広告ブロッカーをインストールしています。まもなく完了します。
setup-components-adblocker = TTV LOL 広告ブロッカー
setup-accounts-signed-in-title = サインイン済み
setup-accounts-connect-title = アカウントを接続
setup-accounts-signed-in-subtitle = フォロー、チャット、チャンネル操作が接続されました。
setup-accounts-connect-subtitle = 視聴するプラットフォームを接続して、フォローやチャット、チャンネル機能を使えます。
setup-login-failed = サインインに失敗しました: { $error }
setup-login-start-failed = サインインを開始できませんでした: { $error }
setup-waiting-sign-in = サインイン待機中
setup-sign-in-twitch = Twitch でサインイン
setup-cta-continue = 続ける
setup-cta-skip = スキップ
setup-cta-start-watching = 視聴を始める
setup-cta-back = 戻る
setup-step-aria = ステップ { $step }
setup-theme-title = 見た目を選ぶ
setup-theme-subtitle = 最初のテーマを選んでください。タップして試せます。フォントやテーマ作成はあとから設定で行えます。
setup-sidebar-title = サイドバーを設定
setup-sidebar-subtitle = フォロー中のチャンネルが並ぶ場所です。画面に表示する大きさを選んでください。
setup-sidebar-expanded = 展開
setup-sidebar-expanded-desc = チャンネル名とプレビューを常に表示
setup-sidebar-compact = コンパクト
setup-sidebar-compact-desc = アイコンのみ表示、ホバーで展開
setup-sidebar-hidden = 非表示
setup-sidebar-hidden-desc = 左端にカーソルを合わせると表示
setup-sidebar-off = オフ
setup-sidebar-off-desc = サイドバーを表示しない
setup-notifications-title = 通知
setup-notifications-subtitle = StreamNook が通知する項目を選んでください。設定からいつでも変更できます。
setup-notif-show-in = 表示場所
setup-notif-mode-island = Dynamic Island
setup-notif-mode-island-desc = ウィンドウ上部
setup-notif-mode-toast = トースト
setup-notif-mode-toast-desc = 選んだ画面の隅
setup-notif-mode-both = 両方
setup-notif-mode-both-desc = Island とトースト
setup-notif-macos-refused = macOS の設定で StreamNook の通知がオフになっています。許可するまでアプリ外に通知は届きません。
setup-notif-open-macos = macOS の設定を開く
setup-notif-android-refused = Android の設定で StreamNook の通知がオフになっています。許可するまで通知は届きません。
setup-notif-open-android = Android の設定を開く
setup-notif-away-title = 離席中のメンション
setup-notif-away-detail = StreamNook のサーバーがフォロー中チャンネルのチャットからあなたの名前や返信を見守り、全デバイスで同期します。7日間保存されます。
setup-done-title = 準備完了
setup-done-subtitle = StreamNook の準備が整いました。配信を選んで楽しみましょう。
setup-done-skipped = スキップ済み
setup-done-shortcut-prefix = いつでも
setup-done-shortcut-suffix = を押してすべてを検索
setup-toast-complete = セットアップが完了しました！
setup-toast-save-failed = 設定を保存できませんでした

# Alert types (keys match alert_types.json IDs)
alert-type-live-title = ライブ中のチャンネル
alert-type-live-detail = フォロー中のチャンネルが配信を開始したとき
alert-type-favorite_live-title = お気に入りの配信開始
alert-type-favorite_live-detail = お気に入りチャンネルが配信を開始したとき
alert-type-favorite_category-title = お気に入り配信者のカテゴリー変更
alert-type-favorite_category-detail = 配信中のお気に入りがカテゴリーを変更したとき
alert-type-mentions-title = メンションと返信
alert-type-mentions-detail = 誰かがあなたにメンションまたは返信したとき
alert-type-whispers-title = ウィスパー
alert-type-whispers-detail = 誰かからウィスパーが届いたとき
alert-type-drops-title = Drops
alert-type-drops-detail = キャンペーンの進行状況と受け取れる報酬
alert-type-badges-title = 新しいバッジ
alert-type-badges-detail = 新しいグローバルバッジが登場したとき
alert-type-gift_subs-title = サブスクギフト
alert-type-gift_subs-detail = 誰かからサブスクを贈られたとき
alert-type-twitch_rewards-title = 獲得した報酬
alert-type-twitch_rewards-detail = バッジや Drop の獲得が Twitch から通知されたとき
alert-type-channel_points-title = チャンネルポイント
alert-type-channel_points-detail = ボーナスチェスト、レイド、連続視聴、予想の結果
alert-type-predictions-title = 予想
alert-type-predictions-detail = 視聴中のチャンネルで予想が始まったとき
alert-type-updates-title = アプリの更新
alert-type-updates-detail = StreamNook の新しいバージョンが出たとき

# Navigation and Titlebar
nav-tab-following = フォロー中
nav-tab-browse = 探す
nav-tab-chats = チャット
nav-tab-rewards = 報酬
nav-tab-you = マイページ
nav-sidebar-favorites = お気に入り
nav-sidebar-followed = フォロー中
nav-sidebar-recommended = おすすめ
nav-sidebar-offline = オフライン
nav-sidebar-show-more = もっと見る
nav-sidebar-show-less = 折りたたむ
nav-sidebar-empty = 配信中のチャンネルはありません
nav-search-placeholder = チャンネルやカテゴリーを検索...
nav-settings = 設定
nav-multichat = MultiChat
nav-multinook = MultiNook

# Home and Browse
home-tab-following = フォロー中
home-tab-discover = 見つける
home-tab-categories = カテゴリー
home-tab-results = 検索結果
home-tab-channels = チャンネル
home-tab-tags = タグ
home-search-placeholder = 配信、チャンネル、カテゴリーを検索...
home-search-tags = タグを検索
home-following-empty = 現在配信中のフォローチャンネルはありません。
home-discover-empty = ライブ配信が見つかりません。
home-offline-channels = オフラインのチャンネル
home-live-now = 配信中
home-tags-on-streams = これらの配信のタグ
home-streams-tagged = タグ付きの配信

# Core Chat chrome
chat-status-disconnected = 切断されました
chat-status-reconnecting = 再接続中
chat-status-connecting = 接続中
chat-status-stream = 配信チャット
chat-status-offline = オフラインチャット
chat-status-combined = 統合チャット
chat-status-shared = 共有配信チャット
chat-glance-offline = オフライン
multinook-tuck-label = チャットを広く表示
multinook-tuck-detail = コントロールバーを隠し、各チャットのヘッダーを1行にします。コントロールは配信のすぐ上にポインターを合わせると表示されます。
multinook-tuck-show-controls = MultiNookのコントロールを表示
multinook-tuck-docked-one = ドッキング中の配信 1 件。ここにポインターを合わせると表示されます。
multinook-tuck-docked-many = ドッキング中の配信 { $count } 件。ここにポインターを合わせると表示されます。
chat-paused = チャット一時停止中
chat-resume = 再開
chat-send-placeholder = メッセージを送信
chat-send-narrow = メッセージ
chat-connect-kick = 送信するには Kick アカウントを接続
chat-connect-youtube = 送信するには YouTube アカウントを接続
chat-connect-tiktok = 送信するには TikTok アカウントを接続
chat-connect-narrow = サインイン
chat-signin-again = チャットするには再サインインしてください
chat-watch-streak = 連続視聴にメッセージを追加
chat-resub = サブスク継続にメッセージを追加
chat-sub-only = サブスク限定モード
chat-sub-only-narrow = サブ限定
chat-reconnect = 再接続
chat-signin-banner = サインインしてチャット

# Settings shell, Interface, Mobile Settings, and Command Palette
settings-search-placeholder = 設定を検索
settings-search-empty = 「{ $query }」に一致する設定はありません。
settings-reset-default = 初期値に戻す
settings-more-info = この設定について詳しく見る
settings-changelog = 更新履歴
settings-sign-out = サインアウト
settings-back = 戻る
settings-loading = 読み込み中...
settings-group-watching = 視聴
settings-group-chat = チャット
settings-group-creator = クリエイターと拡張
settings-group-app = アプリとデータ
settings-page-player = プレーヤー
settings-page-ad-free = 広告ブロック
settings-page-interface = インターフェース
settings-page-theme = テーマ
settings-page-chat = チャット
settings-page-chat-layout = 外観とレイアウト
settings-page-chat-events = イベントとカード
settings-page-chat-highlights = ハイライトとフィルター
settings-page-chat-input = 入力欄とツール
settings-page-moderation = モデレーション
settings-page-notifications = 通知
settings-page-automations = オートメーション
settings-page-shortcuts = ショートカット
settings-page-overlay = 配信オーバーレイ
settings-page-integrations = 連携
settings-page-plugins = プラグイン
settings-page-storage = ストレージとバックアップ
settings-page-cache = キャッシュ
settings-page-backup = バックアップ
settings-page-support = サポート
settings-page-changed = 変更した設定
settings-page-whats-new = 新機能
settings-page-profile = プロフィール
settings-mobile-desc-player = 画質、低遅延、再生動作
settings-mobile-desc-ad-free = 配信の取得方法と使用するリレー
settings-mobile-desc-chat = チャットの見た目と動作
settings-mobile-desc-moderation = スワイプでのモデレーションとユーザーカードのボタン
settings-mobile-desc-theme = テーマ、言語、透過効果、フォント
settings-mobile-desc-notifications = 配信開始や Drops のシステム通知
settings-mobile-desc-automations = 返信、通知、モデレーションの自動ルール
settings-mobile-desc-cache = エモート、バッジ、メタデータのキャッシュ
settings-mobile-desc-support = ログ、診断、フィードバック
settings-mobile-desc-changed = 初期設定から変更したすべての項目
settings-mobile-desc-backup = 毎日の自動コピー、復元、ファイル保存
settings-mobile-desc-whats-new = 最近のリリース
settings-section-language = 言語
settings-section-language-desc = StreamNook の画面とメニューで使う言語を選びます。
settings-app-language-title = アプリの言語
settings-app-language-desc = 選ぶまで端末の言語に従います。
settings-section-hidden-channels = 非表示チャンネル
settings-section-sidebar = サイドバー
settings-section-discover = 見つける
settings-section-performance-mode = パフォーマンスモード
settings-section-motion = アニメーション
settings-section-window = ウィンドウ
settings-section-compact-view = コンパクト表示
settings-discover-languages-title = 配信言語
settings-discover-languages-desc = 「見つける」や Kick に表示する配信の言語。未選択時は端末の言語に従います。
settings-palette-change-language = 言語を変更: { $language }
settings-palette-app-language = アプリの言語

# Phase 2: Complete Settings, Overlays, Context Menus, and Command Palette

common-cancel = キャンセル
common-close = 閉じる
common-save = 保存
settings-not-signed-in = 未サインイン
# Shown after the 'Ctrl K' keycap badge in the Settings sidebar.
settings-search-hint = でどこからでも検索
settings-search-title = 検索
settings-search-results-for = 「{ $query }」の検索結果
settings-search-empty-hint = 短い単語や別の言い回しで試してみてください。
settings-page-profile-desc = アカウント、ID、7TV コスメティック
settings-page-player-desc = Streamlink、ビデオプレーヤー、自動切り替え
settings-page-interface-desc = サイドバー、アニメーション、ウィンドウ、パフォーマンス
# Glassiness = frosted-glass translucency/blur effect on surfaces.
settings-page-theme-desc = カラーテーマ、透過効果、フォント
settings-page-chat-layout-desc = メッセージ表示、ユーザー名、バッジ、エモート、配置
settings-page-chat-events-desc = サブスク、連続視聴、レイド、投票、ハイプトレイン、Drops
settings-page-chat-highlights-desc = メンション、ユーザーハイライト、通知音、ボット、スパム対策
# Composer = the chat message typing bar.
settings-page-chat-input-desc = 入力欄、自動補完、動作、コマンド、ログ
settings-page-moderation-desc = モデレーション操作、配信者モード、ログ、一括操作
settings-page-overlay-desc = OBS や StreamElements 用のチャットオーバーレイを作成
settings-page-automations-desc = 返信・通知・モデレーションを自動化するルール
settings-page-notifications-desc = トースト、Dynamic Island、サウンド、アラート
settings-page-shortcuts-desc = キーボードショートカット、Ctrl+K パレット、定型文
settings-page-integrations-desc = Discord Rich Presence と広告ブロック
settings-page-storage-desc = ディスクキャッシュ、エモート先読み、バックアップ、設定ファイル
settings-page-support-desc = Discord コミュニティ、診断、アカウントデータ
# Checkbox under 'Also hide from' for a hidden channel.
settings-hidden-realm-chat = チャットメッセージ
settings-hidden-realm-search = 検索結果
settings-hidden-realm-follows = フォロー・お気に入り・配信開始通知
# Short filter chip label for hiding a channel's chat messages.
settings-opt-chat = チャット
# Short filter chip label for hiding a channel from search results.
settings-opt-search = 検索
# Short filter chip label for hiding a channel from follows/favorites/live alerts.
settings-opt-follows = フォロー
settings-hidden-channels-list-desc = チップをタップして非表示にする場所を変更するか、「表示」で元に戻せます。
settings-hidden-channels-empty = 非表示のチャンネルはありません。
settings-hidden-blocked-twitch = Twitch でブロック済み
settings-hidden-block = Twitch でブロック
settings-hidden-unblock = ブロック解除
# Button to unhide a hidden channel.
settings-hidden-show = 表示
# Sidebar mode tile title.
settings-sidebar-expanded = 展開
settings-sidebar-expanded-hint = サイドバーを常に展開
# Sidebar mode tile title.
settings-sidebar-compact = コンパクト
settings-sidebar-compact-hint = アイコンのみ表示
# Sidebar mode tile title.
settings-sidebar-hidden = 非表示
settings-sidebar-hidden-hint = ホバー時のみ表示
# Sidebar mode tile title.
settings-sidebar-disabled = オフ
settings-sidebar-disabled-hint = 完全に非表示
settings-sidebar-expanded-desc = チャンネル名と配信詳細をサイドバーに常時表示します。
settings-sidebar-compact-hover-desc = アイコンのみ表示し、カーソルを合わせると詳細が展開されます。
settings-sidebar-compact-arrow-desc = アイコンのみ表示します。矢印ボタンで展開できます。
settings-sidebar-hidden-desc = マウスを左端に合わせるとサイドバーが表示されます。
settings-sidebar-disabled-desc = サイドバーはオフです。配信はホーム画面から探せます。
# Empty-selection label in the Discover stream languages multi-select.
settings-discover-device-language = 端末の言語
# Option in Discover stream languages multi-select to disable language filtering.
settings-discover-any-language = すべての言語
# Option for other broadcast languages.
settings-discover-other-language = その他
settings-perf-off-desc = 常にすべての視覚効果を有効にします。
settings-perf-background-desc = 他のアプリが前面にある間は軽量表示に切り替え、ゲームに GPU を最大限使わせます。
settings-perf-always-desc = StreamNook が前面にある間も常に軽量表示を維持します。
# Animation level tile title.
settings-motion-full = フル
settings-motion-full-hint = すべての動きを有効
# Animation level tile title.
settings-motion-reduced = 控えめ
settings-motion-reduced-hint = フェードのみ
# Animation level tile title.
settings-motion-off = オフ
settings-motion-off-hint = 即時表示・軽快
settings-motion-full-desc = アプリ全体で滑らかなスプリング、スライド、ホバー効果を使用します。
settings-motion-reduced-desc = スライドや弾む動きを省き、穏やかなフェードのみにします。
settings-motion-off-desc = トランジションなしで即座に表示します。最も軽快で CPU 負荷も最小です。
settings-close-tray-always-desc = ウィンドウを閉じても StreamNook はシステムトレイで動作し続けます。
settings-close-tray-never-desc = ウィンドウを閉じると StreamNook を終了します。
settings-close-tray-popouts-desc = チャットのポップアウトが開いているときだけトレイに最小化し、それ以外は終了します。
settings-close-tray-badges-note = 未獲得バッジの自動収集が動作している間は、設定に関わらずトレイに常駐します。
settings-interface-theater-mode-desc = 配信の視聴中に { $key } を押すとタイトルバーとサイドバーが隠れ、配信とチャットだけが表示されます。
settings-compact-preset-sizes = プリセットサイズ
settings-compact-custom-presets = カスタムプリセット
settings-compact-name-optional = 名前（任意）
settings-compact-name-placeholder = 例: サブモニター
settings-compact-width = 幅 (px)
settings-compact-height = 高さ (px)
settings-compact-edit-preset = プリセットを編集
settings-compact-delete-preset = プリセットを削除
settings-compact-add-preset = カスタムプリセットを追加
settings-compact-add-custom = カスタムサイズを追加
settings-compact-info-1 = コンパクト表示は、上のサイズに合わせて StreamNook を小さなプレーヤーウィンドウに縮小します。
settings-compact-info-2 = タイトルバーから切り替えるか、いつでも Ctrl+Shift+C で切り替えられます。
# Toast corner position.
settings-opt-top-left = 左上
# Toast edge position.
settings-opt-top-center = 上中央
# Toast corner position.
settings-opt-top-right = 右上
# Toast corner position.
settings-opt-bottom-left = 左下
# Toast edge position.
settings-opt-bottom-center = 下中央
# Toast corner position.
settings-opt-bottom-right = 右下
settings-notif-toast-picker-hint = 場所をクリックしてトーストの表示位置を変更
# Button that sends a sample test notification.
settings-notif-send = 送信
settings-notif-enabled-desc = StreamNook は以下のカテゴリーについて通知します。
settings-notif-disabled-desc = StreamNook の通知はすべてオフになっています。
settings-notif-display-desc = 通知の表示場所を選びます。ウィンドウ上部の Dynamic Island、トーストポップアップ、別アプリ使用時の { $system } 通知に対応しています。
settings-notif-system-desc = 他のアプリを使っているときや、StreamNook が最小化・トレイ常駐しているときは { $system } 通知としても表示されます。
drops-overlay-title = Drops とチャンネルポイント
# Label on live Twitch poll banner in chat.
chat-card-poll = 投票
# Label on live Twitch Channel Points prediction banner in chat.
chat-card-prediction = 予想
# Action button to wager channel points on a prediction outcome.
chat-card-predict = 予想する
# Input label for channel points wager amount.
chat-card-amount = ポイント数
ctx-cut = 切り取り
ctx-copy = コピー
ctx-search-web-for = 「{$query}」をGoogleで検索
ctx-paste = 貼り付け
ctx-select-all = すべて選択
ctx-checking-spelling = スペルを確認中...
ctx-add-dictionary = 辞書に追加
# Open the channel's chat in a separate window.
ctx-popout-chat = チャットをポップアウト
ctx-view-profile = プロフィールを見る
ctx-share = 共有
ctx-link-copied = リンクをコピーしました！
ctx-add-multinook = MultiNook に追加
# Shown when MultiNook already has 4 streams open.
ctx-grid-full = グリッドが満杯です (4/4)
ctx-checking = 確認中...
ctx-unfollow = フォロー解除
ctx-follow = フォロー
ctx-unfavorite = お気に入りから削除
ctx-favorite = お気に入りに追加
# Unhide a previously hidden channel.
ctx-show-channel = チャンネルを表示
# Hide a channel from Discover and sidebar.
ctx-hide-channel = チャンネルを非表示
palette-placeholder = 配信、視聴者、設定、アクションへ移動...
# Footer shortcut hint next to arrow keys.
palette-hint-navigate = 移動
# Footer shortcut hint next to Enter key.
palette-hint-open = 開く
palette-result-count = { $count } 件
palette-empty-hint = チャンネル名、「フォント」などの設定名、「ミュート」などのコマンドを試してみてください。
palette-section-recent = 最近
palette-section-now-playing = 再生中
palette-section-jump-to = 移動
palette-section-tips = ヒント
palette-section-quick-actions = クイックアクション
palette-section-current-stream = 視聴中の配信
palette-section-share = 共有
palette-section-snippets = 定型文
palette-section-categories = カテゴリー
palette-section-tags = タグ
palette-section-settings = 設定
palette-section-followed-channels = フォロー中のチャンネル
palette-section-recent-chatters = 最近のチャット投稿者
palette-section-streamers = 配信者
changelog-signoff-prompt = 見落としや、お気に入りの機能が壊れていませんか？
changelog-signoff-wish = Discord で教えてください
# Attach chat panel back into the main window.
chat-menu-dock = チャットをドッキング
# Detach chat panel into a floating/separate view.
chat-menu-undock = チャットを切り離す
chat-menu-dock-desc = 次にどの配信を見ても、このチャットを横に開いたままにします
chat-menu-undock-desc = 他の配信の横にこのチャットを開いたままにするのをやめます
chat-menu-dock-list = ドッキング中のチャット
chat-menu-dock-list-desc = 隣に並べて表示する追加チャットを選びます
chat-menu-dock-another = 別のチャットをドッキング
chat-menu-dock-another-desc = 2つ目のチャンネルのチャットを並べて表示します
chat-menu-popout-all = すべてのチャットをポップアウト
chat-menu-popout-desc = 自由に動かせる別ウィンドウでチャットを開きます
chat-menu-float = デスクトップ上にチャットを表示
chat-menu-float-desc = 常に最前面に表示される透過チャットオーバーレイ
chat-connecting = チャットに接続中...
chat-drop-upload = ドロップして画像をアップロード
settings-opt-a-channel-goes-live-or-offline = チャンネルが配信開始・終了したとき
settings-opt-a-cheer = チアーされたとき
settings-opt-a-gift-bomb = サブスクギフトが複数贈られたとき
settings-opt-a-gifted-sub = サブスクギフトが贈られたとき
settings-opt-a-new-sub = 新規サブスクされたとき
settings-opt-a-new-twitch-badge-drops = 新しい Twitch バッジが登場したとき
settings-opt-a-raid = レイドされたとき
settings-opt-a-random-line = ランダムな行
settings-opt-a-resub = サブスク継続されたとき
settings-opt-accent-bar = アクセントバー
settings-opt-acted = 実行済み
settings-opt-activity = アクティビティ
settings-opt-add-to-multinook = MultiNook に追加
settings-opt-after = 後ろ
settings-opt-all = すべて
settings-opt-all-of-these-words = これらの語句をすべて含む
settings-opt-alpha = アルファ
settings-opt-always = 常に
settings-opt-always-minimize = 常に最小化
settings-opt-always-quit = 常に終了
settings-opt-an-announcement = お知らせが投稿されたとき
settings-opt-animated = アニメーション
settings-opt-announced = 通知済み
settings-opt-any-chat-you-have-open = 開いているすべてのチャット
settings-opt-any-of-these-words = これらの語句のいずれかを含む
# Username separator style in chat: 'name ›'. Keep the arrow punctuation.
settings-opt-arrow-name = 矢印 name ›
settings-opt-as-sent = 送信時の通貨のまま
settings-opt-audio-only = 音声のみ
settings-opt-auto = 自動
settings-opt-bar = バー
settings-opt-beside = 横
settings-opt-beside-the-video = 映像の横
settings-opt-beta = ベータ
settings-opt-bold = 太字
settings-opt-bonus-chest-only = ボーナスチェストのみ
settings-opt-both = 両方
settings-opt-bottom = 下
settings-opt-bottom-line = 下の行
# Username style in chat: '[name]'. Keep the brackets.
settings-opt-brackets-name = 角括弧 [name]
settings-opt-browsing = ブラウズ中
# Rounded capsule-shaped button/badge style.
settings-opt-capsule = カプセル
settings-opt-card = カード
settings-opt-card-link = カード + リンク
settings-opt-cards = カード
settings-opt-carousel = カルーセル
settings-opt-category = カテゴリー
settings-opt-center = 中央
# Animated chasing-light border/effect.
settings-opt-chase = チェイス
settings-opt-chip-tag = チップ / タグ
settings-opt-chips = チップ
settings-opt-clean = クリーン
settings-opt-clips-vods = クリップと VOD
settings-opt-close-stream = 配信を閉じる
# Username separator style in chat: 'name:'. Keep the ':' punctuation.
settings-opt-colon-name = コロン name:
settings-opt-color-dot = カラードット
settings-opt-contains = 含む
settings-opt-contains-this = これを含む
settings-opt-context-line = 返信元の引用行
settings-opt-create-clip = クリップを作成
settings-opt-current-channel = 現在のチャンネル
settings-opt-custom = カスタム
settings-opt-dark = ダーク
# Username separator style in chat: 'name –'. Keep the dash punctuation.
settings-opt-dash-name = ダッシュ name –
settings-opt-delay = 遅延
settings-opt-delete = 削除
settings-opt-dimmed = 暗く表示
settings-opt-dot = ドット
# Username separator style in chat: 'name ·'. Keep the middot punctuation.
settings-opt-dot-name = 中点 name ·
settings-opt-duplicate = 複製
settings-opt-each-line-once-then-again = 全行を1周してから繰り返す
settings-opt-earnable = 獲得可能
settings-opt-edge = 端
settings-opt-edit-in-reminders = リマインダーで編集
settings-opt-every-gain = すべての獲得
settings-opt-everyone = 全員
settings-opt-exact = 完全一致
settings-opt-exact-command = 完全一致コマンド
settings-opt-exactly-the-same = 完全に一致
settings-opt-fade = フェード
# Collapse repeated messages/events into one line.
settings-opt-fold-into-one = 1行にまとめる
settings-opt-follow-unfollow = フォロー / フォロー解除
settings-opt-followed-streams = フォロー中の配信
settings-opt-friday = 金曜日
settings-opt-fun-phrases = ユニークなフレーズ
settings-opt-gamma = ガンマ
settings-opt-gradient = グラデーション
settings-opt-hidden = 非表示
settings-opt-huge = 特大
settings-opt-icon = アイコン
settings-opt-in-order = 順番通り
settings-opt-in-the-background = バックグラウンド時
settings-opt-in-the-text = 本文内
settings-opt-instant = 即時
settings-opt-interval = 間隔
settings-opt-italic = 斜体
settings-opt-jump-to-live = ライブ最新へ移動
settings-opt-just-count-them = 回数だけ数える
settings-opt-keep = そのまま残す
settings-opt-keyword = キーワード
settings-opt-label = ラベル
settings-opt-large = 大
settings-opt-left = 左
settings-opt-light = ライト
settings-opt-like-the-message = メッセージと同じ
settings-opt-line-buttons = 行内ボタン
settings-opt-list = リスト
settings-opt-listening = 再生中
settings-opt-live = ライブ
# Chatting while a streamer is live.
settings-opt-live-chat = ライブチャット
settings-opt-long = 長い
settings-opt-make-it-a-rule = ルールにする
settings-opt-medium = 中
settings-opt-message = メッセージ
settings-opt-minimal = 最小限
settings-opt-monday = 月曜日
settings-opt-move-down = 下へ移動
settings-opt-move-up = 上へ移動
settings-opt-my-own-link = 独自のリンク
# Display style showing @username mentions as '@name'. Keep '@name' or natural local equivalent.
settings-opt-name = @name
settings-opt-nearly-the-same = ほぼ同じ
settings-opt-never = しない
settings-opt-no-link = リンクなし
settings-opt-no-sound = サウンドなし
settings-opt-none = なし
settings-opt-nothing = 何もしない
settings-opt-off = オフ
# Chatting in a channel whose streamer is currently offline (NOT a network disconnect).
settings-opt-offline-chat = オフラインチャット
settings-opt-on = オン
settings-opt-on-hover = ホバー時
settings-opt-one = 1つ
settings-opt-one-color = 単色
settings-opt-only-with-popouts = ポップアウト中のみ
settings-opt-outline = 枠線
settings-opt-over-the-video = 映像の上
settings-opt-own-line = 独立した行
# Rounded pill-shaped badge/chip style.
settings-opt-pill = ピル型
# Username separator style in chat: 'name |'. Keep the pipe punctuation.
settings-opt-pipe-name = パイプ name |
settings-opt-plain = プレーン
settings-opt-platform = プラットフォーム
settings-opt-playing = プレイ中
settings-opt-poll = 投票
settings-opt-prediction = 予想
settings-opt-prefix = 接頭辞
settings-opt-preview = プレビュー
settings-opt-pulse = パルス
# Thin vertical side rail navigation/indicator style.
settings-opt-rail = レール
settings-opt-refresh = 更新
settings-opt-regular = 標準
settings-opt-regular-expression = 正規表現
settings-opt-remove-this-step = このステップを削除
settings-opt-right = 右
settings-opt-ring = リング
settings-opt-rise = ライズ
settings-opt-same-as-mentions = メンションと同じ
settings-opt-same-category = 同じカテゴリー
settings-opt-sample = サンプル
settings-opt-saturday = 土曜日
settings-opt-scene = シーン
settings-opt-share = 共有
# Glossy light reflection effect on surfaces.
settings-opt-sheen = シマー
settings-opt-short = 短い
settings-opt-show-all = すべて表示
settings-opt-skipped = スキップ済み
settings-opt-slide = スライド
settings-opt-slider = スライダー
settings-opt-small = 小
settings-opt-solid = 塗りつぶし
settings-opt-someone-chats-for-the-first-time = 誰かが初めてチャットしたとき
settings-opt-someone-follows-you = 誰かがあなたをフォローしたとき
settings-opt-someone-mentions-you = 誰かがあなたにメンションしたとき
settings-opt-someone-redeems-a-reward = 誰かが報酬を引き換えたとき
settings-opt-someone-says-certain-words = 誰かが特定の語句を発言したとき
settings-opt-someone-subs-gifts-raids-or-cheers = 誰かがサブスク・ギフト・レイド・チアーしたとき
settings-opt-songs = 曲
# Highest native broadcast video quality ('Source' on Twitch).
settings-opt-source = ソース
settings-opt-specific-channel = 特定のチャンネル
settings-opt-standard = 標準
settings-opt-starts-with = 先頭一致
settings-opt-starts-with-this = これで始まる
# Static/non-animated state (opposite of animated).
settings-opt-still = 静止
# Third-party badge/stream lookup database label.
settings-opt-stream-database = Stream Database
settings-opt-streamer = 配信者
settings-opt-streamnook-badge-page = StreamNook バッジページ
settings-opt-strikethrough = 取り消し線
settings-opt-subscribe-gift = サブスク / ギフト
settings-opt-sunday = 日曜日
settings-opt-system = システム
settings-opt-tabs = タブ
settings-opt-test = テスト
settings-opt-the-platform = プラットフォーム名
settings-opt-the-stream-youre-watching = 視聴中の配信
settings-opt-the-whole-message = メッセージ全体
settings-opt-their-color = ユーザーの色
settings-opt-theme-accent = テーマアクセント
settings-opt-these-channels = 指定したチャンネル
settings-opt-this-phrase = このフレーズ
settings-opt-thursday = 木曜日
settings-opt-time = 時間
settings-opt-time-watching = 視聴時間
settings-opt-top = 上
# YouTube's filtered 'Top chat' mode (vs 'Live chat' showing all messages).
settings-opt-top-chat = 上位チャット
settings-opt-top-line = 上の行
settings-opt-transparent = 透過
settings-opt-trusted-chatters = 信頼できる視聴者
settings-opt-try-a-message = メッセージをテスト
settings-opt-tuesday = 火曜日
settings-opt-turn-back-on = 再度オンにする
settings-opt-under = 下
settings-opt-uptime = 配信時間
settings-opt-user-color = ユーザーカラー
settings-opt-vod-clips = VOD とクリップ
# Subtle tinted background wash style.
settings-opt-wash = 薄塗り
settings-opt-watching = 視聴中
settings-opt-wednesday = 水曜日
settings-opt-when-it-limits-you = 制限がかかったとき
settings-opt-where-you-paused = 一時停止した位置
settings-opt-you-start-a-poll = あなたが投票を開始したとき
settings-opt-you-start-a-prediction = あなたが予想を開始したとき
settings-opt-your-channel = あなたのチャンネル
settings-row-16-9-window = 16:9 ウィンドウ
settings-row-16-9-window-desc = ウィンドウを 16:9 に保ちます。リサイズ時に映像比率にスナップし、周囲に黒帯が出ません。
settings-row-action-notices = モデレーション通知
settings-row-action-notices-desc = モデレーターがタイムアウト・BAN・メッセージ削除を行ったとき、チャット内に通知行を追加します。既存の取り消し線と併用されます。
settings-row-activation = 有効化
settings-row-activation-desc = 配信者モードをオフ、常時オン、または配信ソフトの起動中のみ自動でオンにします。
settings-row-activation-help = 軽量表示ではすりガラスぼかしやプレーヤー周囲の発光をオフにし、ループ演出を止め、メニューや新着チャットをアニメーションなしで即座に表示します。読み込みスピナーは通常通り動き、配信映像には影響しません。
settings-row-activity = アクティビティ
settings-row-activity-counts = アクティビティ集計
settings-row-activity-counts-desc = プロフィール統計のため、送信メッセージ数、視聴した配信、獲得したチャンネルポイントを集計します。
settings-row-activity-counts-help = 集計されるのは数値のみです。プロフィール統計は Twitch プロフィールと同様に公開されます。
settings-row-activity-desc = Discord で StreamNook の前に表示されるステータス種別です。
settings-row-add-on-badges = アドオンバッジ
settings-row-add-on-badges-desc = 7TV、FFZ、Chatterino などのサードパーティ製バッジを表示します。
settings-row-add-on-badges-help = 各プラットフォーム標準のバッジは上の「バッジ」スイッチに従います。
settings-row-alignment = 配置
settings-row-alignment-desc = 左・中央・右から選べます。イベントカードも同じ揃えになります。
settings-row-also-hide-from = 非表示にする範囲
settings-row-also-hide-from-desc = 次にチャンネルを非表示にするとき、併せて隠す場所を選びます。下のリストからチャンネルごとに個別変更もできます。
settings-row-also-on-your-other-devices = 他のデバイスにも適用
settings-row-ambient-glow = アンビエントグロウ
settings-row-ambient-glow-desc = 配信画面の色に合わせてプレーヤーの周囲がほのかに光り、ネオンのゲームと雑談配信で雰囲気が変わります。
settings-row-animation = アニメーション
settings-row-animation-help = シマーは光が表面を横切ります。パルスは呼吸するように明るくなります。チェイスは枠の周りを光が走ります。
settings-row-animation-level = アニメーションレベル
settings-row-animation-level-help = すりガラスぼかしのアニメーションは負荷が高いため、低スペック PC では「オフ」がおすすめです。
settings-row-app-language = アプリの言語
settings-row-arrival-effect = 出現エフェクト
settings-row-arrival-effect-desc = イベント行が表示された瞬間の短いハイライトです。シマー、パルス、または枠を走る光を選べます。
settings-row-arrival-effect-help = ループをオンにすると光り続け、オフにすると表示時に1回だけ再生されます。
settings-row-auto-clear = 自動クリア
settings-row-auto-clear-desc = 指定時間が経過したメッセージをオーバーレイから消去し、静かな配信でも古いチャットが残らないようにします。
settings-row-autoplay = 自動再生
settings-row-autoplay-desc = 配信を開くと再生ボタンを押さずにすぐ再生が始まります。
settings-row-background = 背景
settings-row-background-play = バックグラウンド再生
settings-row-backup = バックアップ
settings-row-backup-desc = 設定ファイルのコピーを USB ドライブやクラウド同期フォルダなど好きな場所へ書き出します。
settings-row-badge-size = バッジサイズ
settings-row-badges = バッジ
settings-row-badges-help = Twitch、Kick、YouTube、TikTok のメッセージに付く標準バッジです。チャットクライアント用バッジや StreamNook メンバーバッジは下の「アドオンバッジ」で別管理されるため、これをオフにしても表示が残ります。
settings-row-ban-confirmation = BAN 確認
settings-row-big-picture = 大きい画像
settings-row-big-picture-desc = ステータスに表示される大きな画像です。
settings-row-bonus-chests = ボーナスチェスト
settings-row-bonus-chests-desc = 視聴中の配信にボーナスチェストが出現した瞬間、自動で受け取ります。
settings-row-bonus-chests-help = オフにするとポイントアイコンに受け取りボタンが表示され、手動で受け取れます。対象は視聴中のチャンネルのみです。
settings-row-bot-commands = ボットコマンド
settings-row-bot-commands-desc = ボットコマンドのメッセージを非表示にし、!drops や !uptime だらけのチャットを読みやすくします。
settings-row-bot-commands-help = パターン設定: 接頭辞はそれで始まるコマンドすべてを隠し、完全一致はメッセージ先頭のその単語のみを隠します。未設定の場合は ! で始まるすべてのメッセージが非表示になります。自分のメッセージは常に表示されます。
settings-row-bottom-line = 下の行
settings-row-brightness-and-volume-swipes = 明るさ・音量スワイプ
settings-row-brightness-and-volume-swipes-desc = 横画面で映像の左側を上下スワイプすると明るさ、右側で音量を調整できます。オフにするとスワイプで誤変更しません。
settings-row-bubbles = 吹き出し表示
settings-row-bubbles-desc = 各メッセージを吹き出しで囲みます。動きの激しいゲーム画面の上でも読みやすくなります。
settings-row-bubbles-help = メンバーの専用テーマ（アトモスフィア）がある行では吹き出しの代わりにそちらが表示されます。
settings-row-card-buttons = カードボタン
settings-row-card-buttons-desc = タイムアウト時間の下に並べる独自ボタンです。理由付きでタイムアウト、BAN、BAN 解除、警告を送れます。
settings-row-centered-settings = 中央ウィンドウで設定を開く
settings-row-centered-settings-desc = 設定を中央のウィンドウで開きます。オフにするとアプリ全体を使うフルページ表示になります。
settings-row-centered-settings-help = フルページ表示にすると長いタブが見渡せ、スクロールが減って項目を一覧しやすくなります。
settings-row-channels = チャンネル
settings-row-channels-and-emotes = チャンネルとエモート
settings-row-channels-and-emotes-desc = チャンネルごとの視聴時間と使用したエモートを集計し、プロフィール統計や実績（アコレード）の解除に使います。
settings-row-channels-and-emotes-help = チャンネル別・エモート別の累計として保存されます。イベント報酬で同じ1分が二重カウントされないよう、視聴した分はチャンネル情報付きで1日間（イベント中は延長）記録されます。サインアウト中は集計されません。
settings-row-chat-events-cheers-desc = ビッツのチアーをジェム付きの専用カードで表示するか、チアーモート付きの通常メッセージとして表示するか選びます。
settings-row-chat-events-event-style-desc = サブスク・ギフト・ビッツ・マイルストーンを色付きカード、枠線付きの通常行、またはシンプルな通常行で表示します。
settings-row-chat-events-event-style-help = 「枠線」では「枠線の色」でリングの色を指定します。初期値のままにするとテーマのアクセントカラーが使われます。
settings-row-chat-events-event-text-desc = イベントの種類ごとに独自の文章を設定できます。波括弧のトークンに詳細が差し込まれ、空欄の項目はプラットフォーム標準の文言が使われます。
# Keep the literal placeholder tokens like {"{"}username{"}"} EXACTLY unchanged in English! Only translate the prose around them.
settings-row-chat-events-event-text-help = 使用できるトークン: {"{"}username{"}"} {"{"}tier{"}"} {"{"}months{"}"} {"{"}years{"}"} {"{"}streak{"}"} {"{"}recipient{"}"} {"{"}count{"}"} {"{"}bits{"}"} {"{"}viewers{"}"} {"{"}channel{"}"} {"{"}platform{"}"} {"{"}time{"}"} {"{"}default{"}"}。空欄にするとプラットフォーム標準の文言が使われます。
settings-row-chat-events-shown-events-desc = サブスク、サブスク継続、ギフト、ビッツ、チアー、レイド、連続視聴のうち、チャットに表示するイベントをプラットフォームごとに選びます。
settings-row-chat-notes = チャットメモ
settings-row-chat-notes-desc = ルールが動作したとき（またはテストモードで動作対象になったとき）に、自分だけに表示されるチャット行です。
settings-row-chatter-names = ユーザー名
settings-row-chatters-animation-desc = メッセージが届いたときに枠線上で再生されます。
settings-row-chatters-fill-desc = 枠線の内側に淡い背景色を付けます。
settings-row-chatters-loop-desc = メッセージが表示されている間、アニメーションを続けます。
settings-row-cheers = チアー
settings-row-cinema-mode = シネマモード
settings-row-cinema-mode-desc = 黒帯を純黒で塗りつぶします。オフにするとテーマカラーに馴染み、映像が浮かんでいるように見えます。
settings-row-click-to-pause = クリックで一時停止
settings-row-click-to-pause-desc = 映像をクリックして一時停止・再生します。オフにするとクリックでチャット入力欄からフォーカスを外すだけになり、Space や M などの操作キーが使えます。
settings-row-click-to-pause-help = ダブルクリックでの全画面切り替えは引き続き有効です。一時停止中は方法に関わらず配信データの受信を止めます。
settings-row-clickable-text = クリック可能なテキスト
settings-row-clickable-text-desc = 上の行や配信者の画像をクリックしてチャンネルを開けます。
settings-row-clip-chat-replay = クリップのチャットリプレイ
settings-row-clip-chat-replay-desc = クリップ撮影時に流れていたチャットをクリップの横に表示します。
settings-row-clip-chat-replay-help = 元のアーカイブが残っている必要があるため、古いクリップでは再生できない場合があります。
settings-row-close-button = 閉じるボタン
settings-row-collapse-badges = バッジの折りたたみ
settings-row-collapse-badges-desc = この数を超えたアドオンバッジをオーバーレイ上で +N のピル表示にまとめます。Twitch 標準バッジは常に表示されます。
settings-row-collapse-repeats = 連投の折りたたみ
settings-row-collapse-repeats-help = 一致条件: 「ほぼ同じ」は大文字・小文字、余分なスペース、末尾の記号を無視するため「LULW!!」と「lulw」がまとまります。「最小数」はカウンターが出るまでの回数です。「期間」は1つのまとまりを維持する時間で、過ぎると新たに数え直します。「カウンターの色」は小さな x12 表示の色です。「モデレーター・VIP を除外」はモデレーター・VIP・配信者の発言をまとめずに残します。「モデレーター権限のあるチャンネル」は、対応が必要なメッセージを見落とさないようモデレーション中のチャンネルで折りたたみを無効にします。
settings-row-colon-emotes = コロンでエモート補完
settings-row-colon-emotes-desc = : に続けて文字を入力するとエモート一覧が開き、各エモートの提供元も確認できます。
settings-row-color = カラー
settings-row-color-desc = 初期値はスタイルに合わせ、Twitch ピンクまたは StreamNook パープルになります。
settings-row-color-help = 1つの色が枠線・塗りつぶし・バー・ラベルすべてに反映されます。
settings-row-commands = コマンド
settings-row-connection = 接続
settings-row-corner-radius = 角丸の半径
settings-row-counts-as-a-mention = メンション扱いする語句
settings-row-counts-as-a-mention-desc = 自分の @name は常に対象です。ここで追加した語句も通知やメンション履歴に含まれます。
settings-row-custom-font = カスタムフォント
settings-row-custom-font-desc = アプリ本体とオーバーレイの両方で自動的に読み込まれます。
settings-row-custom-host = カスタムホスト
settings-row-custom-host-desc = 自前アップローダーでよく使われる設定です。ホストが画像リンクをプレーンテキストで返す場合は最後の欄を空にしてください。
settings-row-custom-mod-vip-badges = カスタムモデレーター・VIP バッジ
settings-row-custom-mod-vip-badges-desc = チャンネル独自の FrankerFaceZ モデレーター・VIP バッジを表示します。
settings-row-custom-mod-vip-badges-help = オフにすると Twitch 標準のモデレーター・VIP バッジが表示されます。チャンネル独自画像は様々なデザインがあるため、初期設定はオフです。
settings-row-dark = 濃い枠線
settings-row-dark-desc = より太く濃いアウトラインを表示します。
settings-row-deleted-messages = 削除されたメッセージ
settings-row-deleted-messages-desc = モデレーターによる削除、タイムアウト、BAN 後のメッセージ表示方法を選びます。
settings-row-detailed-log = 詳細ログ
settings-row-detailed-log-desc = 問題発生時に原因を追えるよう、接続・再生・チャットの動作をこの端末の streamnook.log に記録します。
settings-row-detailed-log-help = バグ報告をする可能性がある場合はオンのままにしてください。オフにすると送信に役立つ記録がほとんど残りません。ファイルは自分で共有するまで端末外へ送られません。
settings-row-direction = 表示方向
settings-row-direction-desc = 新しいメッセージが表示される位置を選びます。
settings-row-disk-cache = ディスクキャッシュ
settings-row-drops-progress = Drops の進行状況
settings-row-drops-progress-help = 視聴中のチャンネルで Drop を獲得できる間だけ表示されます。オフにしてもタイトルバーのバッジと Drops ページは動作します。
settings-row-dynamic-island = Dynamic Island
settings-row-dynamic-island-desc = ウィンドウ上部の通知センターに通知を表示します。
settings-row-emoji-style = 絵文字スタイル
settings-row-emoji-style-desc = すべてのプラットフォームで統一された絵文字セットを使います。
settings-row-emoji-style-help = 「システム」を選ぶと OS 標準の絵文字フォントを使用します。
settings-row-emote-size = エモートサイズ
settings-row-emotes-badges-badges-desc = サブスクライバー、モデレーター、VIP などプラットフォームが送信するバッジです。
settings-row-emotes-badges-size-desc = オーバーレイ上に描画するアップロード画像の高さです。
settings-row-entrance = 出現アニメーション
settings-row-entrance-desc = 新しいメッセージが表示されるときの動きを選びます。
settings-row-entrance-help = スライドは左から素早く入ります。ドリフトは斜めにふわっと現れます。ライズは下から弾むように上がります。ポップは拡大しながら表示されます。スタンプは上から勢いよく収まります。
settings-row-event-style = イベントスタイル
settings-row-event-text = イベントテキスト
settings-row-events-animation-desc = イベントが届いたときにリング上で再生されます。
settings-row-events-cheers-desc = ビッツのチアーを通常メッセージのようにインライン表示するか、サブスクやレイドのようなイベントカードで表示するか選びます。
settings-row-events-event-style-desc = 控えめな薄塗り、プラットフォーム色の細いリング、または StreamNook グラデーションから選べます。
settings-row-events-event-style-help = どのスタイルでも送信者のバッジとペイント名は表示されます。
settings-row-events-event-text-desc = イベントごとのカスタム文章です。トークンを使って詳細を差し込めます。
settings-row-events-event-text-help = 空欄にするとプラットフォーム標準の文言が使われます。トークンをクリックするとカーソル位置に挿入でき、全一覧から参照可能な項目を確認できます。
settings-row-events-fill-desc = 枠線の色に合わせた、ごく薄い背景色をリングの内側に付けます。
settings-row-events-loop-desc = イベントが表示されている間、アニメーションを続けます。
settings-row-events-shown-events-desc = 表示するイベントをプラットフォームごとに設定します。各プラットフォームで個別にフィルターされます。
settings-row-fill = 塗りつぶし
settings-row-fill-help = 枠線と同系色で塗りつぶすため、単なる囲みではなくハイライトとして見やすくなります。StreamNook スタイルは専用の薄塗りを使用します。
settings-row-filters = フィルター
settings-row-filters-desc = モデレーター限定、サブスク限定、メンション、リンクなど自由に条件を作れます。プリセットから作成し、チャットヘッダーの漏斗アイコンから適用します。切り替えてもメッセージは失われません。
settings-row-filters-help = フィルターは message.content contains 'giveaway' や author.subbed のような短い式を and、or、括弧で組み合わせて書きます。各メッセージは到着時にバックエンドで1回だけ判定されるため、ウィンドウを増やしても負荷はかかりません。
settings-row-first-time-chatters = 初見チャット
settings-row-first-time-chatters-desc = そのチャンネルで初めて送信されたメッセージに目印を付けます。
settings-row-first-time-chatters-help = Twitch スタイルは Twitch チャットと同じ枠線とラベルを表示し、StreamNook スタイルはアプリ標準のパープルで強調します。シグナルを送るのは Twitch のみのため他プラットフォームでは反応しません。
settings-row-follow-raids = レイドに追従
settings-row-follow-raids-desc = 配信者が別チャンネルへレイドしたとき、StreamNook も自動で移動します（サインインが必要です）。
settings-row-followed-channels = フォロー中のチャンネル
settings-row-followed-channels-desc = フォロー中チャンネルをスキャンして未取得のエモート数と必要容量を確認し、他の作業中にバックグラウンドでダウンロードします。
settings-row-followed-channels-help = 1. フォローをスキャン。2. 件数と容量を確認。3. ダウンロード。共通エモートは重複保存されず、キャッシュ済みはスキップされるため、再実行時は新規分だけを取得します。離席前に開始するのがおすすめです。
settings-row-font = フォント
settings-row-from = 許可する送信者
settings-row-from-desc = オーバーレイに画像を表示できるユーザーの範囲を選びます。
settings-row-full-screen-chat-background-desc = メッセージ背面の不透明度です。下げると映像が透けて見え、文字の鮮明さは保たれます。
settings-row-full-screen-chat-width-desc = 映像の上に重ねるチャット欄の幅です。
settings-row-giant-emotes = 巨大エモート
settings-row-giant-emotes-desc = 「エモートを巨大化」パワーアップを Twitch と同じく4倍サイズで表示します。
settings-row-giant-emotes-help = 巨大化されたメッセージの末尾のエモートが、メッセージの下に4倍サイズで表示されます。
settings-row-gifs = GIF
settings-row-gifs-desc = ティア2・ティア3 サブスクライバーがチャットに投稿した GIF を、巨大エモートのように大きく表示します。
settings-row-gifs-help = 各 GIF は入力された場所（ユーザー名の直後）に通常の本文と同じように表示されます。オフにすると代わりに Twitch が送る短い説明文が表示されます。
settings-row-gift-sub-batches = サブスクギフトのまとめ表示
settings-row-gift-sub-batches-desc = 複数ギフトが贈られた際、1件ずつ行を分けず「N件のサブスクをギフト」の1行に受取人をまとめて表示します。
settings-row-gift-sub-batches-help = オフにするとギフト1件ごとに個別の行が表示されます。
settings-row-glassiness = 透過効果
settings-row-glassiness-desc = すべてのテーマに共通する、すりガラスの透過度とぼかし具合を調整します。
settings-row-glassiness-help = 100% が標準のガラス質感です。0% にすると透過とぼかしがすべて消え、完全なフラット表示になります。
settings-row-height = 高さ
settings-row-height-desc = 高くするほど一度に表示できるチャット量が増えます。
settings-row-hidden-everywhere = すべてで非表示
settings-row-hidden-everywhere-desc = ここに追加したユーザーのメッセージはどのプラットフォームでも表示されません。ここから追加するか、チャット内のユーザーカードから設定できます。
settings-row-hidden-per-channel = チャンネルごとに非表示
settings-row-hidden-per-channel-desc = 視聴中にユーザーカードから追加されたユーザーです。削除するとそのチャンネルでメッセージが再び表示されます。
settings-row-hide-bots = ボットを非表示
settings-row-hide-bots-desc = Nightbot、StreamElements などの既知ボットと、ボットバッジを持つアカウントを非表示にします。
settings-row-hide-bots-help = チャンネル独自のボットは通り抜けることがあります。漏れたものは「非表示アカウント」から名前指定で隠せます。
settings-row-hide-commands = コマンドを非表示
settings-row-hide-commands-desc = !title のようなチャットコマンドをオーバーレイに表示しません。対象は下で選べます。
settings-row-hide-link-only-messages = リンクのみのメッセージを非表示
settings-row-hide-link-only-messages-desc = URL だけのメッセージを非表示にします。文章と一緒に送られたリンクは表示されます。
settings-row-hide-link-only-messages-help = 「アップロード画像」でオーバーレイに描画される画像はリンク単体扱いにならないため表示されます。イベントにも影響しません。
settings-row-hide-shared-chat = 共有チャットを非表示
settings-row-hide-shared-chat-desc = Twitch の共有チャットで相手チャンネルから来たメッセージを非表示にし、このチャンネルの視聴者だけを表示します。
settings-row-hide-strikethrough = 取り消し線を隠す
settings-row-hide-strikethrough-desc = BAN・タイムアウト・削除されたメッセージを、取り消し線を付けずにそのまま表示します。
settings-row-highlight-appearance-style-help = 不透明度は「標準」スタイルでの行背景の濃さです。20% が従来の見た目です。
settings-row-hold-menu-buttons = 長押しメニューのボタン
settings-row-hold-menu-buttons-desc = 長押しメニューに削除・タイムアウト・BAN を表示します。
settings-row-hover-buttons = ホバーボタン
settings-row-hover-buttons-desc = カーソルを合わせたメッセージの隅に BAN、削除、10分タイムアウトを表示し、他の時間も1クリックで選べます。コピーとピン留めは常に表示されます。
settings-row-hover-pause = ホバーで一時停止
settings-desc-chat-also-pauses-while-your-b127 = チャットにマウスを乗せている間も自動スクロールを止め、カーソルを外すか静止すると自動で再開します。上スクロール時は常に一時停止します。
settings-desc-chat-also-pauses-while-your-2af8 = チャットにマウスを乗せている間も自動スクロールを止め、カーソルを外すと再開します。上スクロール時は常に一時停止します。
settings-row-ignored-phrases = 無視するフレーズ
settings-row-ignored-phrases-desc = ここで指定した語句を含むメッセージをすべてのチャットで非表示にします。送信者には通知されません。通常の単語に加え、フレーズごとに正規表現や単語単位一致も使えます。
settings-row-images-tab = 画像タブ
settings-row-images-tab-desc = エモートメニュー内に画像を選んで送信できる「画像」タブを表示します。
settings-row-images-tab-help = ホストへ初めて画像を送信するときだけ確認が表示されます。ここにあるホストのリンクは StreamNook のチャット内で画像として表示されます。
settings-row-italic = 斜体
settings-row-italic-desc = メッセージ本文を斜体にします。アクション（/me）は設定に関わらず斜体になります。
settings-row-keep-chat = チャットを残す
settings-row-keep-chat-desc = コンパクト表示でもチャットを隠さずドッキング位置に残します。ウィンドウサイズは維持したまま映像側がチャット分のスペースを空けます。
settings-row-keep-chat-help = チャットを横に置くと幅を保ったまま高さが縮み、下に置くと高さを保ったまま幅が縮むため映像に黒帯が出ません。ホバー表示のチャットはスペースを使いません。オフにするとコンパクト表示では映像のみになります。
settings-row-keep-on-top = 常に最前面に表示
settings-row-keep-on-top-desc = コンパクト表示の間、小さなプレーヤーを他アプリの手前に固定し、ブラウザをクリックしても隠れないようにします。
settings-row-keep-on-top-help = コンパクト表示を解除すると通常のウィンドウに戻ります。
settings-row-known-bots = 既知のボット
settings-row-known-bots-desc = StreamElements、Nightbot、Moobot などの有名なチャットボットをすべてのチャンネルで非表示にします。
settings-row-languages = 言語
settings-row-languages-desc = 「見つける」や Kick の一覧に表示する配信の言語です。選択するまで端末の言語に従います。
settings-row-layout-background-desc = 「透過」は配信シーンを透かして表示し、「塗りつぶし」はチャットの背面にパネルを描画します。
settings-row-layout-width-desc = オーバーレイの幅です。狭いほど長いメッセージが早めに折り返されます。
settings-row-left-handed-swipes = 左利き用スワイプ
settings-row-left-handed-swipes-desc = メッセージを左スワイプでモデレーション、右スワイプで返信と、通常の左右を入れ替えます。
settings-row-length = 長さ
settings-row-line-height = 行間
settings-row-line-height-desc = 折り返されたメッセージ内の行の高さです。
settings-row-linked-accounts = 連携済みアカウント
settings-row-linked-accounts-desc = 再インストール後も引き継げるよう、接続している他プラットフォームの情報を記録します。
settings-row-links = リンク
settings-row-links-desc = 「アクセント」はリンクを専用色で表示し、「本文」は通常のテキストと同じ色で表示します。
settings-row-location = 保存先
settings-row-location-help = テーマ、チャットレイアウト、ショートカット、ハイライト語句、カスタムコマンド、プレーヤー・通知設定、自作テーマがすべてこの1ファイルに入っています。
settings-row-log-export = ログを書き出す
settings-row-log-export-desc = バグ報告に添付できるよう、ログを1つの zip にまとめてダウンロードフォルダへ保存するか、別アプリへ直接送ります。
settings-row-log-folder = ログフォルダ
settings-row-log-folder-desc = バグ報告に添付できるよう、streamnook.log が入っているフォルダを開きます。
settings-row-log-panel = ログパネル
settings-row-log-panel-desc = チャットの横にモデレーションログを表示し、タイムアウト・BAN・メッセージ削除をリアルタイムで一覧表示します。
settings-row-loop = ループ
settings-row-loop-help = シマーとパルスは5秒ごとに繰り返します。チェイスは連続して回転します。
settings-row-low-latency = 低遅延
settings-row-low-latency-desc = 対応チャンネルで Twitch 公式サイトと同等の低遅延再生を行います。初期設定でオンです。
settings-row-low-latency-help = オフにすると余裕のある通常セグメント再生に切り替わります。映像がカクついたり再生できないときはまずこれをオフにしてみてください。
settings-row-max-lines = 最大行数
settings-row-max-lines-desc = 1メッセージあたりの表示行数です。長文を切り詰めて画面を埋め尽くさないようにします。
settings-row-media-keys = メディアキー
settings-row-media-keys-desc = キーボードの再生/一時停止キーで配信を操作できます。音楽プレーヤー用に残したい場合はオフにしてください。変更は StreamNook 再起動後に反映されます。
settings-row-media-keys-help = オフにすると Windows のメディアパネルにも表示されなくなります。起動時に読み込まれるためトレイへ閉じても反映されません。ここから再起動するか、トレイから終了して開き直してください。
settings-row-member-list = メンバーリスト
settings-row-member-list-desc = サーバーのメンバーリストで自分の名前の下に表示される1行です。
settings-row-mentions-while-youre-away = 離席中のメンション
settings-row-mentions-while-youre-away-desc = StreamNook のサーバーがフォロー中チャンネルのチャットからあなたの名前や返信を見守り、全デバイスでメンションとハイライトを同期します。7日間保存されます。
settings-row-menu-style = メニュースタイル
settings-row-menu-style-desc = チャット名から開くリスト形式か、ヘッダー下に1クリックで切り替えられるタブ行を表示するか選びます。
settings-row-messages-a-minute = 1分あたりの送信上限
settings-row-messages-a-minute-desc = 全デバイス合計で、ルールが1分間に送信できる最大メッセージ数です。
settings-row-messages-first = メッセージ履歴を先に表示
settings-row-messages-first-desc = ユーザーカードを開いたとき、直近のチャット履歴を最初に表示します。オフにするとバッジや統計のプロフィールが先に開きます。どちらでもカード内で切り替えられます。
settings-row-middle-click-mute = 中クリックでミュート
settings-row-middle-click-mute-desc = プレーヤー上でマウスホイールをクリックしてミュートを切り替えます。
settings-row-middle-click-opens-multinook = 中クリックで MultiNook を開く
settings-row-middle-click-opens-multinook-desc = ホームやサイドバーの配信をマウスホイールクリックで MultiNook に開きます。
settings-row-middle-click-opens-multinook-help = すでに視聴中の配信も隣り合うグリッドへ自動で移動します。
settings-row-missed-mentions = 見逃したメンション
settings-row-missed-mentions-desc = 「離席中のメンション」がオンの間、StreamNook のサーバーがフォロー中チャンネルであなた宛てのメンションや返信を預かり、アプリ起動時に届けます。各端末が拾ったメンション・ハイライトや既読・消去状態も同期され、どの端末でも同じ受信箱になります。ハイライト語句自体は端末外へ送信されません。
settings-row-missed-mentions-help = 各メンションは7日間保存されます。オフにするとサーバーに保存されているデータは即座に削除されます。
settings-row-mod-commands = モデレーターコマンド
settings-row-mod-commands-desc = モデレーターがチャットからオーバーレイの再読み込みや消去を行えます。
settings-row-mod-commands-help = 配信者とモデレーターは !refreshoverlay で再読み込み、!clearoverlay で全消去できます。コマンド自体はオーバーレイに表示されません。
settings-row-moderating-messages-ban-confirmation-desc = ユーザーカードの BAN は2回目のタップを待つため、誤操作で BAN することがありません。スワイプはすでに長押し確認が入ります。
settings-row-moderation-actions-ban-confirmation-desc = BAN 時に2回目の操作を確認し、誤爆を防ぎます。ユーザーカード、ホバーボタン、行内ボタン、B キーに適用されます（スライダーでの BAN 選択は意図的操作のため対象外）。
settings-row-muted-chats = ミュート中のチャット
settings-row-names = ユーザー名
settings-row-names-desc = 7TV ペイントを含むユーザー名の背後に影を付けます。
settings-row-new-people-to-whisper-a-day = 1日の新規ウィスパー上限
settings-row-new-people-to-whisper-a-day-desc = 全デバイス合計で、ルールが1日に初めてウィスパーを送れる相手の上限人数です。
settings-row-notifications = 通知
settings-row-nuke = /nuke
settings-row-nuke-desc = /nuke <パターン> <操作> <過去[:未来]> と入力して、語句または /正規表現/フラグ に一致する直近メッセージを一括で BAN・タイムアウト・削除します。
settings-row-nuke-help = パターンは一致させる文字列です。操作には delete、ban、または 10m などの時間を指定します。過去は遡る時間で、:未来 を付けるとその時間だけ新着の一致メッセージも続けて処理します。
settings-row-nuke-reason = /nuke の理由
settings-row-nuke-reason-desc = /nuke によるすべての BAN とタイムアウトに記録される理由です。空欄にすると「/nuke」とだけ記録されます。
settings-row-oled-accent = OLED アクセント
settings-row-oled-accent-desc = 純黒の背景に映える発光カラーです。
settings-row-opacity = 不透明度
settings-row-outline-color = 枠線の色
settings-row-outline-color-desc = すべてのイベントに共通の固定リング色を使います。初期値では各プラットフォームの色になります。
settings-row-paste-upload = 貼り付けでアップロード
settings-row-paste-upload-desc = スクリーンショットを入力欄に貼り付けると自動でアップロードします。誤貼り付けを防ぐため初期設定はオフです。
settings-row-paste-upload-help = オンの間、チャット入力欄に貼り付けた画像だけが送信されます。テキストの貼り付けには影響しません。
settings-row-personal-emotes = パーソナルエモート
settings-row-personal-emotes-desc = 7TV サブスクライバーが自分の個人セットから全チャンネルに持ち込めるエモートを表示します。
settings-row-personal-emotes-help = サブスクライバーの個人 7TV セットはどのチャンネルでも使えるため、チャンネル未登録のエモートが表示されることがあります。オフにすると入力された文字のまま表示されます。チャンネル自身の 7TV エモートには影響しません。
settings-row-personalized = パーソナライズ
settings-row-personalized-desc = Twitch アカウントを使って視聴傾向に合わせて「見つける」を調整します。オフにすると地域情報のみに基づく匿名のおすすめが表示されます。
settings-row-phrases = フレーズ
settings-row-phrases-desc = 指定した単語やフレーズを含むメッセージを非表示にします。
settings-row-phrases-help = チャンネル側のモデレーション設定に関わらず、大文字・小文字を区別せずメッセージ内のどこにあっても一致します。イベントには影響しません。
settings-row-picture-in-picture = ピクチャーインピクチャー
settings-row-picture-in-picture-desc = 配信再生中にアプリを離れると、映像を小さなフローティングウィンドウで再生し続けます。
settings-row-picture-in-picture-help = オフにするとそのままバックグラウンド再生に移行するか、バックグラウンド再生もオフの場合は一時停止します。
settings-row-placement = 配置
settings-row-placement-desc = 大きなエモートを表示する位置を選びます。
settings-row-placement-help = 左・中央・右はメッセージの下に独立した行を作ります。インラインは入力位置のまま表示するため、エモートのみのメッセージでは名前の直後に並びます。
settings-row-platforms = プラットフォーム
settings-row-platforms-desc = ソースを削除せずに特定プラットフォームのメッセージだけを非表示にします。
settings-row-position = 表示位置
settings-row-position-desc = チャットをプレーヤーの左・右・下に配置するか、非表示にして映像をウィンドウいっぱいに広げます。通常ウィンドウとシアターモードに適用されます。
settings-row-position-help = ホバー表示（左または右のみ）はチャットを端に隠しておき、カーソルを寄せたときだけスライド表示します。プレーヤーはチャットを開いたときと同様に自動で縮みます。プレーヤー自体の全画面チャットは下の「全画面チャット」で設定します。
settings-row-post-in-other-channels = 他チャンネルへの投稿
settings-row-post-in-other-channels-desc = 自分のチャンネル以外のチャットにもルールから投稿できるようにします（各間隔ごとにチャットあたり最大1回）。
settings-row-prefix = @ プレフィックス
settings-row-prefix-desc = YouTube ユーザー名の先頭の @ を残して表示します。
settings-row-prefix-help = YouTube の名前は @ハンドル 形式で届きます。オフにすると先頭の @ をすべて省きます。
settings-row-presets = プリセット
settings-row-presets-desc = 定番サイズをベースに選んでから下で微調整できます。
settings-row-privacy-policy = プライバシーポリシー
settings-row-privacy-policy-desc = StreamNook が保存する情報、閲覧できる範囲、削除依頼の方法を確認できます。
settings-row-profile-pictures = プロフィール画像
settings-row-profile-pictures-desc = ユーザー名の横にアバターを表示します。
settings-row-profile-pictures-help = YouTube と TikTok はアバターを送信します。Twitch と Kick にはないため表示は変わりません。
settings-row-quick-mod = クイックモデレーション
settings-row-quick-mod-help = スライダーと行内ボタンは他の視聴者のメッセージにのみ表示されます。自分、チャンネル主、他モデレーター（自チャンネル以外）のメッセージには出ません。スライダーの各段階はチャット幅に関わらず「長さ」で指定した一定幅になり、狭いときは自動で収まります。すべてのタイムアウトと BAN には通知内に「元に戻す」が付きます。操作対象にカーソルを乗せている間はチャットが止まるため、狙っている途中で流れず、外すと最新に追いつきます。タイムアウト時間はプラットフォーム仕様に従います（Kick は分単位切り上げ・最大1週間、YouTube は5分固定）。
settings-row-readable-colors = 見やすいユーザー名カラー
settings-row-readable-colors-desc = 暗すぎて読みにくいユーザー名の色を明るく補正します。
settings-row-readable-colors-help = 吹き出しや背景、配信映像の上で見分けやすい明るさまで色相を保ったまま調整します。7TV ペイントは変更されません。
settings-row-recent-chat = 直近のチャット
settings-row-recent-chat-desc = オーバーレイ起動時にチャンネルの最新メッセージを読み込んで表示します。
settings-row-recent-chat-help = 起動時に新しい発言を待たず、直近最大40件の Twitch メッセージを表示します。削除済みメッセージは含まれません。
settings-row-recommended = おすすめ
settings-row-recommended-desc = サイドバーに「おすすめ」セクションを表示します。オフにするとフォロー中のチャンネルとお気に入りだけになります。
settings-row-redemption-color = 引き換えカラー
settings-row-redemption-color-desc = 「自分のメッセージを強調表示」などチャンネルポイント付きメッセージの背景色です。
settings-row-redemption-color-help = 指定するまではテーマのシアン・ブルー系が使われます。
settings-row-redemption-style = 引き換えスタイル
settings-row-redemption-style-desc = 「自分のメッセージを強調表示」などの強調方法を選びます。帯状の薄塗り、均一な背景色、または左端のバーから選べます。
settings-row-redemption-style-help = 3種類すべての色合いに「引き換えカラー」が適用されます。
settings-row-redemptions = 報酬引き換え
settings-row-redemptions-desc = テキスト入力なしなど、自動でチャット投稿されないチャンネルポイント報酬が引き換えられたときにチャット行を表示します。
settings-row-redemptions-help = もともとチャットに投稿される報酬には影響しません。
settings-row-replies = 返信表示
settings-row-replies-desc = 返信元のメッセージをどのように表示するか選びます。
settings-row-replies-help = 「返信元の引用行」は返信の上に細い線で、誰への返信かと元の発言を表示します。「@name」はその名前だけを、送信者名の後ろに小さなタグで表示します。「オフ」は返信本文のみを表示します。
settings-row-restore = 復元
settings-row-restore-desc = バックアップファイルを選ぶと設定を入れ替え、すべてに反映されるよう StreamNook を再読み込みします。
settings-row-restore-help = 現在の設定は上書きされるため、元に戻せるよう先にエクスポートしておくのがおすすめです。Twitch のログイン情報は維持されます。
settings-row-restore-on-reload = 再読み込み時に復元
settings-row-restore-on-reload-desc = OBS ソースの再読み込み時に直前のチャットメッセージを復元します。
settings-row-restore-on-reload-help = オフにすると OBS の再起動や配信開始時にオーバーレイがクリアされます。配信中のリフレッシュや2分以内のシーン切り替えでは直前のメッセージが保持されます。
settings-row-resume-vods = VOD の続きから再生
settings-row-save-logs = ログを保存
settings-row-save-logs-desc = 視聴中のチャットをチャンネル別フォルダ・日別ファイルでプレーンテキストに書き出します。
settings-row-save-logs-help = チャット量に応じてファイルが増えるため、活発なチャンネルでは数週間で容量が膨らみます。古い日付のファイルはいつでも削除できます。「フォルダ」で保存先を指定できます（参照で変更、横の矢印で初期値に戻す）。「チャンネル」で対象を絞れ、空欄なら開いた全チャンネルを記録します。「タイムスタンプ」は各行頭に時刻を付け、「イベント」はサブスク・レイド・お知らせ・タイムアウト・削除も記録します。
settings-row-saved-reasons = 保存済みの理由
settings-row-saved-reasons-desc = ユーザーカードやメッセージから BAN・タイムアウトするときの候補リストです。1行に1件入力し、先頭が初期入力されます。
settings-row-scroll-for-about = スクロールで概要を表示
settings-row-scroll-volume = ホイールで音量調整
settings-row-scroll-volume-desc = プレーヤー上でマウスホイールを回して配信の音量を上下させます。
settings-row-scroll-volume-help = 「ステップ」はホイール1目盛りごとの音量変化幅です。
settings-row-scrollbar-marks = スクロールバーの目印
settings-row-scrollbar-marks-desc = メンション、サブスク、お知らせ、ピン留めメッセージの位置をスクロールバーに小さな目印で表示し、遡って確認しやすくします。
settings-row-scrollbar-marks-help = ハイライト色があるメッセージはその色で表示されます。ギフトボムなど同種の連続イベントは1本のバーにまとまり、メンションは常に最前面に表示されます。
settings-row-search-depth = 検索の遡り件数
settings-row-search-depth-desc = Ctrl+F 検索で遡れるチャットごとの保持メッセージ数です。大きくするほど過去の発言を探せます（1000件で開いているチャットあたり約 1 MB）。
settings-row-search-depth-help = 画面表示ではなくバックエンドで保持するため、数値を上げてもスクロールの滑らかさは変わりません。範囲は 200〜5000 です。
settings-row-services = サービス
settings-row-services-desc = バッジ提供サービスを個別にオン・オフします。
settings-row-services-help = StreamNook はメンバーバッジ、それ以外はサードパーティ製です。新しく追加されたサービスは初期状態でオフです。
settings-row-shadow = 影
settings-row-shadow-desc = どんな配信シーンの上でも文字・名前・バッジを読みやすくする影を付けます。
settings-row-shape = 形状
settings-row-shape-desc = 角丸、ピル型、吹き出しから選べます。
settings-row-shape-help = 「角丸」は下の角丸半径を使います。「ピル型」は両端を完全に丸くします。「吹き出し」はメッセンジャーのように左下隅を小さく尖らせます。
settings-row-show = 表示内容
settings-row-show-desc = 視聴する配信を探している間のステータス表示です。
settings-row-show-in-the-tray = トレイ常駐時も表示
settings-row-show-in-the-tray-desc = StreamNook のウィンドウをすべて閉じてトレイで動作している間もステータスを維持します。
settings-row-shown-as = 表示形式
settings-row-shown-events = 表示するイベント
settings-row-sidebar-style-help = 「ホバーで展開」（コンパクト時のみ）はカーソルを合わせた間だけサイドバーを全展開し、離れると折りたたみます。
settings-row-size = サイズ
settings-row-size-help = 1.00x が従来の GIF 表示サイズです。「エモートサイズ」に連動するため、エモートを大きくすると GIF も一緒に大きくなります。
settings-row-small-badge = 小さいバッジ
settings-row-small-badge-desc = 大きい画像の隅に表示される小さな丸アイコンです。
settings-row-smooth-resume = スムーズ再開
settings-row-sound = サウンド
settings-row-sound-desc = 通知ごとに控えめな効果音を鳴らします。
settings-row-sound-help = どの音も短く穏やかなので驚くことはありません。音量スライダーを離すと試聴できます。
settings-row-source-tag = ソースタグ
settings-row-source-tag-desc = メッセージの送信元プラットフォームをドット、アイコン、またはプラットフォーム名で表示します。
settings-row-spacing = 間隔
settings-row-spacing-desc = メッセージ同士の余白です。
settings-row-speed = 速度
settings-row-speed-help = 1秒間隔は Twitch が通常視聴者に許可するペースです。モデレーター・VIP・配信者はさらに速く送れます。権限以上に速く送ると発言が破棄されたり1時間の送信制限を受けたり、モデレーターからスパムでタイムアウトされる場合があります。Twitch に3行連続で破棄されるかタイムアウトされると自動停止します。
settings-row-start-muted = ミュートで開始
settings-row-start-muted-desc = すべての配信を無音状態で開き、ミュート解除するまで音を出さないようにします。
settings-row-start-quality = 開始画質
settings-row-start-quality-desc = すべての配信をこの画質で開きます（プレーヤーからいつでも変更可能）。「自動」は回線が不安定なときに画質を下げて再生を保ち、回復すると元に戻します。
settings-row-stay-in-chat = チャットに留まる
settings-row-stay-in-chat-desc = 視聴中の配信が終了しても別チャンネルへ移動せず、そのチャンネルのチャットに留まります。
settings-row-steps = 段階
settings-row-steps-desc = スワイプ時に軽い順から提示される選択肢です。タップして不要な時間を除外できます。
settings-row-storage = ストレージ
settings-row-storage-help = 削除しても安全で、設定やログイン情報には影響しません。キャッシュが再び溜まるまで、各チャンネルの初回読み込みだけ少し遅くなります。
settings-row-stream-switching = 自動切り替え
settings-row-stream-switching-desc = 視聴中のチャンネルがオフラインになったとき、別の配信中チャンネルを選んで自動再生します。
settings-row-stream-switching-help = 移動先: 「同じカテゴリー」は同じゲーム・カテゴリーで最も視聴者の多い配信、「フォロー中の配信」は配信中のフォローチャンネルから選びます。「通知」は切り替え時に新しいチャンネル名をトースト表示します。
settings-row-streamnook-button = StreamNook ボタン
settings-row-strength = 強さ
settings-row-strength-desc = 影の濃さです。
settings-row-strikethrough = 取り消し線
settings-row-strikethrough-desc = メッセージ本文に取り消し線を引きます。
# Visual layout/appearance style of this UI element.
settings-row-style = スタイル
settings-row-style-desc = 重要度に応じた各ログ行の強調スタイルです。プレビューではサンプルイベントを表示しています。
settings-row-suggest-while-typing = 入力中に候補を表示
settings-row-suggest-while-typing-desc = 先頭に : を付けなくても、エモート名を3文字以上入力する（先頭または途中一致）と候補を表示します。Tab キーで確定できます。
settings-row-super-chat-currency = Super Chat の通貨
settings-row-super-chat-currency-desc = YouTube の Super Chat をすべて指定通貨に換算して表示するか、送信時の通貨のまま表示するか選びます。
settings-row-swipe-to-moderate = スワイプでモデレーション
settings-row-system-notifications = システム通知
settings-row-test-notification = テスト通知
settings-row-test-notification-desc = サンプル通知を送り、選んだ表示位置・サウンド・スタイルを確認します。
settings-row-test-upload = テストアップロード
settings-row-test-upload-desc = 選択したホストへ 1 ピクセルのテスト画像を送信し、返ってきたリンクを表示します。
settings-row-text = テキスト
settings-row-text-badges-desc = 各バッジの形に沿った影を背後に付けます。
settings-row-text-desc = メッセージやイベントのテキスト背後に影を付けます。
settings-row-text-size-desc = 影の広がり幅です。0 でオフになります。
settings-row-theater-mode = シアターモード
settings-row-theater-mode-help = オフにするとシアターモードでもタイトルバーとサイドバーを残します。ホーム画面はタブと検索があるため常にタイトルバーが表示されます。これは映像だけになるプレーヤー固有の全画面（全画面ボタン、F キー、映像ダブルクリック）とは別です。全画面でチャットを出すにはチャットボタンまたは C キーを使います。
settings-row-theme = テーマ
settings-row-this-device = この端末
settings-row-this-devices-name = この端末の名前
settings-row-this-devices-name-desc = この端末が先に応答したとき、他のデバイスに表示される名前です。
settings-row-timeout-lengths = タイムアウト時間
settings-row-timer = タイマー
settings-row-timer-desc = 配信開始からの経過時間をカウントします。
settings-row-timestamps = タイムスタンプ
settings-row-title-bar-auto-hide = タイトルバーを自動で隠す
settings-row-title-bar-auto-hide-desc = 配信再生中はタイトルバーを隠して映像を広げ、マウスを上端に動かすと再表示します。
settings-row-title-flash = タイトル点滅
settings-row-title-flash-desc = StreamNook がバックグラウンドにある間にハイライトが届くと、画面を戻すまでウィンドウタイトルを点滅させます。
settings-row-title-flash-help = チャンネル参加時に読み込まれる過去のチャット履歴では点滅しません。
settings-row-toasts = トースト
settings-row-toasts-desc = ウィンドウの端に小さなカードとして通知をポップアップ表示します。
settings-row-toasts-help = 表示位置: ミニ画面の好きな場所をクリックしてトーストの隅や辺を変更します。「端からの距離」はウィンドウ上下端からの余白で、大きくすると内側に寄ります。
settings-row-top-line = 上の行
settings-row-twitch-badges = Twitch バッジ
settings-row-twitch-badges-desc = 種類ごとに Twitch バッジを非表示にできます。
settings-row-twitch-badges-help = 「予想」は青・ピンク・グレーの予想バッジ、「サブスクギフト」はギフトリーダーとギフター、「ビッツ」はビッツリーダーとチアー、「権限ロール」はリードモデレーター・モデレーター・VIP、「その他」は Prime・Turbo・イベント・ゲームバッジです。配信者自身のバッジは常に表示されます。
settings-row-underline = 下線
settings-row-undo = /undo
settings-row-undo-desc = このチャンネルで直前に実行した /nuke を取り消します。BAN とタイムアウトは解除されますが、削除済みメッセージは Twitch の仕様上復元できません。
settings-row-uploaded-images = アップロード画像
settings-row-uploaded-images-desc = 視聴者が StreamNook から送った画像を、URL ではなくメッセージ内にそのまま描画します。
settings-row-uploaded-images-help = StreamNook の対応画像ホストへのリンクのみ描画されます。「信頼できる視聴者」は配信者・モデレーター・VIP・サブスクライバーを指します。削除されたメッセージの画像はオーバーレイからも消えます。
settings-row-vary-repeats = 連投の重複回避
settings-row-vary-repeats-desc = 直前と同じ文章に不可視文字を加えて、Twitch に重複メッセージとして破棄されないようにします。
settings-row-vary-repeats-help = Twitch は30秒以内に直前と完全一致するメッセージを送ると破棄します。オフにすると /spam は入力通りの文字を送り、連投が破棄される場合があります。
settings-row-version-and-platform = バージョンとプラットフォーム
settings-row-version-and-platform-desc = 使用中のビルド、OS、最終起動日時、アップデート確認が届いているかを記録します。
settings-row-version-and-platform-help = これによりアップデートの不具合を検知できます。記録がないと更新が静かに止まったクライアントと最新版の区別がつきません。
settings-row-vertical-screens = 縦画面レイアウト
settings-row-vertical-screens-desc = ウィンドウが縦長のとき、表示位置の設定に関わらず映像を上部いっぱいに、チャットをその下に配置します。
settings-row-vertical-screens-help = 縦置きモニター向けの機能です。最大化すると上に配信、下にチャットが並び、タイトルバーとサイドバーは上端・左端へのホバー時だけ現れます。ウィンドウの縦横比に連動するため横長画面上の縦長ウィンドウでも働き、横長に戻すと元の配置に戻ります。非表示チャットやコンパクト表示の設定は維持され、縦長表示中はアスペクト比固定が一時解除されます。
settings-row-video-codecs = ビデオコーデック
settings-row-vod-positions = VOD の再生位置
settings-row-vod-positions-help = 自分で開いたアーカイブのみが対象で、ライブ視聴は含まれません。90日間保存されます。「プレーヤー > VOD の続きから再生」でデバイス同期をオフにすると送信が止まります。
settings-row-volume-leveling = 音量レベリング
settings-row-volume-leveling-desc = 通常の音量スライダーに加えて、配信の音量を均一化して聞き取りやすく引き上げます。
settings-row-volume-leveling-help = 音声はコンプレッサーを通った後にブーストされます。「ブースト」は圧縮後に音量をどれだけ持ち上げるかで、100% で追加ブーストなしです。「コンプレッサー」は応答特性を細かく調整でき、各ラベルにホバーすると説明が表示されます。初期値で自然でバランスの良い音量になります。
settings-row-watch-button = 視聴ボタン
settings-row-watch-button-desc = フレンドがクリックするとチャンネル、VOD、またはクリップを開けるボタンを表示します。
settings-row-weight = 太さ
settings-row-weight-desc = 本文の文字の太さです。ユーザー名は設定に関わらず太字になります。
settings-row-when-you-unpause = 再開時の位置
settings-row-when-you-unpause-desc = 一時停止したライブ配信を再開する位置を選びます。「一時停止した位置」はその場から続き、「ライブ最新へ移動」はすぐリアルタイムに追いつきます。
settings-row-when-you-unpause-help = 「一時停止した位置」でも約30秒以上止めていた場合は配信が進んでいるため最新へ移動します。「ライブ最新へ移動」は短い一時停止でもすぐライブに戻ります。VOD は常に一時停止した位置から再開します。
settings-row-where-images-go = 画像のアップロード先
settings-row-where-images-go-desc = 画像を送信するホストを選びます。リンクを知っている人なら誰でも画像を閲覧できます。
settings-row-width = 幅
settings-row-your-songs = 識別した曲
settings-row-your-songs-desc = 識別したすべての曲を新しい順に、リンクと再生していた配信情報付きで一覧表示します。
settings-row-zoom-to-fill = 画面いっぱいにズーム
settings-row-zoom-to-fill-desc = 横画面で細長い端末に合わせるため、上下を少しトリミングして映像を画面いっぱいに広げます。映像のピンチ操作でも切り替えられます。
settings-section-about = アプリ情報
settings-section-account-data = アカウントデータ
settings-section-account-data-desc = サインイン中、StreamNook はアカウントに紐づく一部のデータを保持します。チャットメッセージや入力内容は含まれず、プラットフォームと直接やり取りされます。
settings-section-activity = アクティビティ
settings-section-animations = アニメーション
settings-section-animations-desc = フルアニメーションから即時表示まで、画面の動きの量を選びます。
settings-section-audio-boost = 音量ブースト
settings-section-auto-switch = 自動切り替え
settings-section-auto-switch-desc = 視聴中の配信が終わったときの動作と、次の移動先を設定します。
settings-section-autocomplete = 自動補完
settings-section-backup-restore = バックアップと復元
settings-section-backup-restore-desc = 初期化、再インストール、新しい PC への移行時にすぐ戻せるよう設定を保存します。
settings-section-badge-highlights = バッジハイライト
settings-section-badge-highlights-desc = 特定の Twitch バッジを持つユーザーのメッセージをすべて強調表示します。name/version（例: moderator/1）または任意のバージョンに一致する name/* で指定します。
settings-section-behavior = 動作
settings-section-behavior-desc = 新着メッセージの出現位置、表示時間、再読み込み時の挙動などチャットの動きを設定します。
settings-section-buttons = ボタン
settings-section-cache = キャッシュ
settings-section-cache-desc = エモート、バッジ、チャンネル情報をディスクに保存し、再取得なしで素早くチャットを開けます。使用量の確認や初期化を行えます。
settings-section-channel-points = チャンネルポイント
settings-section-channel-points-desc = 視聴中チャンネルでのボーナスチェスト受け取り設定です。
settings-section-chat-behavior = チャットの動作
# Stream chat events: subs, resubs, gift subs, raids, cheers, watch streaks.
settings-section-chat-events = チャットイベント
settings-section-chat-events-desc = 視聴中にチャットへ表示するチャンネルアクティビティを選びます。不要な項目をオフにしてチャットをすっきり保てます。
settings-section-chat-input = チャット入力欄
settings-section-chat-input-desc = メッセージ入力欄の便利機能と、周囲に表示するボタンを設定します。
settings-section-chat-logging = チャットログ保存
settings-section-chat-logging-desc = あとで検索したり外部ツールで活用したりできるよう、チャットをテキストファイルで保存します。
settings-section-chat-placement = チャットの配置
settings-section-chat-placement-desc = プレーヤーに対するチャットの位置を設定します。
settings-section-chatter-highlights = ユーザー種別ハイライト
settings-section-chatter-highlights-desc = 特定の種類の視聴者からのメッセージを強調表示します。フレーズハイライトと併用でき、メンションや返信の点滅には影響しません。
settings-section-chatters = ユーザー表示
settings-section-chatters-desc = 各メッセージ送信者のアイコン、名前、コスメティックの表示設定です。
settings-section-combined-chat = 統合チャット
settings-section-combined-chat-desc = 配信者が同時配信している他プラットフォームのチャットを、視聴中のチャットと一緒に表示します。
settings-section-compact-view-desc = サブモニターに置ける小型プレーヤーです。最前面固定やスナップするウィンドウサイズを設定します。
settings-section-connection-codecs = 接続とコーデック
settings-section-connection-codecs-desc = Twitch から配信を取得する方法と、開始が遅いチャンネルでの待機設定です。
settings-section-custom-commands = カスタムコマンド
settings-section-custom-sounds = カスタムサウンド
settings-section-custom-sounds-desc = 1ファイル最大 2 MB の独自音声を追加できます。追加するとハイライト・メンション・通知のすべてのサウンド選択に内蔵音と並んで表示されます。StreamNook 内にコピーを保持するため、元ファイルを移動しても再生できます。
settings-section-develop = 開発
settings-section-develop-desc = 開発中のプラグインをフォルダ（plugin.toml を含むフォルダ）から直接読み込みます。「Dev」と表示され署名チェックをスキップしますが、権限確認はストア版と同じです。
settings-section-devices = デバイス
settings-section-diagnostics = 診断
settings-section-diagnostics-desc = StreamNook がログファイルに記録する情報量と、提出時にファイルを探す場所です。
settings-section-discover-desc = 「見つける」タブとサイドバーの「おすすめ」に表示する内容を設定します。
settings-section-display = 表示
settings-section-docked-chats = ドッキング中のチャット
settings-section-docked-chats-desc = 配信の横に並べて開いておくチャットと、切り替え方法を設定します。
settings-section-drops = Drops
settings-section-drops-desc = 視聴中のチャンネルにおける Drops の進捗表示です。
settings-section-emotes-badges = エモートとバッジ
settings-section-emotes-badges-desc = エモートの大きさと各種バッジの表示設定です。
settings-section-events = イベント
settings-section-events-desc = サブスク、ギフト、レイドなどの見た目と、ソースごとの表示設定です。
settings-section-filters = フィルター
settings-section-filters-desc = ボット、コマンド、リンクのみのメッセージをオーバーレイから除外します。
settings-section-filters-search = フィルターと検索
settings-section-filters-search-desc = 流れの速いチャットを見たい内容だけに絞り込み、過去のメッセージも探せます。ここでフィルターを作成し、チャットヘッダーの漏斗アイコンから適用します。Ctrl+F でどのチャットでも検索できます。
settings-section-full-screen-chat = 全画面チャット
settings-section-hidden-accounts = 非表示アカウント
settings-section-hidden-accounts-desc = ユーザー名や表示名を指定して、ソースごとに特定のユーザーを非表示にします。
settings-section-hidden-channels-desc = 非表示にしたチャンネルは「見つける」、カテゴリー、「おすすめ」に表示されなくなります。配信を右クリックして「チャンネルを非表示」から追加できます。
settings-section-hidden-messages = 非表示メッセージ
settings-section-hidden-messages-desc = 指定したユーザー、ボット、コマンド、フレーズをチャットから隠します。自分の画面だけに反映されプラットフォームには送信されません。自分の発言は常に表示されます。
settings-section-highlight-appearance = ハイライトの見た目
settings-section-highlight-appearance-desc = フレーズ、ユーザー名、バッジ、ユーザー種別のすべてのハイライトに適用されます。
settings-section-highlight-phrases = ハイライトフレーズ
settings-section-highlight-phrases-desc = 特定の単語、名前、パターンに一致するメッセージを点滅や「背景色を維持」で強調表示します。自分へのメンションや返信は常に強調され、こちらは追加条件です。
settings-section-image-uploads = 画像アップロード
settings-section-image-uploads-desc = エモートメニューの「画像」タブからチャットへ画像を送信できます。ここで選んだホストへアップロードされ、リンクがメッセージに入ります。
settings-section-installed = インストール済み
settings-section-installed-desc = プラグインはStreamNookに機能を追加します。各プラグインができるのは、カードに記載された内容だけです。
settings-section-keyboard-shortcuts = キーボードショートカット
settings-section-landscape-chat = 横画面チャット
settings-section-landscape-chat-desc = スマホを横向きにしたときのチャットと映像の分け方です。
settings-section-latency-buffering = 遅延とバッファリング
settings-section-latency-buffering-desc = 配信のリアルタイム性と、先読みしておくバッファ量を調整します。
settings-section-layout = レイアウト
settings-section-layout-desc = オーバーレイのサイズと背景です。OBS のブラウザソースにも同じ幅と高さを設定してください。
settings-section-limits = 上限設定
settings-section-links = リンク
settings-section-log-highlights = ログハイライト
settings-section-log-highlights-desc = モデレーションログを重要度ごとに色分けします。強調スタイルを選び、各カテゴリーの色をカスタマイズできます。
settings-section-mass-actions = 一括操作
settings-section-mass-actions-desc = チャット入力欄から複数メッセージを一括処理できるコマンドです。モデレーター権限のあるチャンネルでのみ動作し、それ以外では反応しません。
settings-section-mentions = メンション
settings-section-mentions-desc = あなた宛てのメンションと返信はすべて Dynamic Island の通知履歴に保存されます。
settings-section-messages = メッセージ
settings-section-messages-desc = 各メッセージの見た目を設定します。
settings-section-mod-logs = モデレーションログ
settings-section-mod-logs-desc = 視聴中チャンネルでのタイムアウト、BAN、削除の履歴を一覧表示し、モデレーターチームの動きを確認できます。
settings-section-mod-reasons = モデレーション理由
settings-section-mod-reasons-desc = BAN やタイムアウト時に記録する理由です。Twitch のチャンネルモデレータービューに表示されます。
settings-section-mod-rooms = モデレータールーム
settings-section-mod-rooms-desc = あなたがモデレーターを務めるチャンネルのチーム向け暗号化プライベートチャットです。担当チャンネルの確認のみを行いアカウント操作は一切しない、1回限りの Twitch 同意で利用可能になります。
settings-section-moderating-messages = メッセージのモデレーション
settings-section-moderating-messages-desc = モデレーター権限のあるチャンネルで、メッセージから削除・タイムアウト・BAN を行う2つの方法です。両方オフでもユーザーカードのモデレーション行から全操作を使えます。
settings-section-moderation-actions = モデレーション操作
settings-section-moderation-actions-desc = メッセージから直接 BAN・タイムアウト・削除を行えます。モデレーターまたは配信者のチャンネルでのみ有効で、自分自身・チャンネル主・他モデレーター（自チャンネル以外）には適用されません。
settings-section-mouse-controls = マウス操作
settings-section-mouse-controls-desc = マウスだけで片手操作できます。プレーヤー操作はメインプレーヤーと各 MultiNook タイルに適用されます。
settings-section-nicknames = ニックネーム
settings-section-nicknames-desc = 個別の視聴者に付けたニックネームです。自分だけに表示されます。設定や解除はチャット内のプロフィールカードから行えます。
settings-section-notifications = 通知
settings-section-notify-me-about = 通知する項目
settings-section-notify-me-about-desc = 通知を受け取りたいイベントを選びます。
settings-section-offline-chat = オフラインチャット
settings-section-offline-chat-desc = 配信していないチャンネルのチャット設定です。オフライン画面、最新アーカイブ、配信開始時の動作を設定します。
settings-section-palette-sections = パレットのセクション
settings-section-performance-mode-desc = ゲームの横で StreamNook を再生している間、CPU とグラフィックカードの負荷を抑える軽量表示です。配信映像自体は変わりません。
settings-section-picture = 映像表示
settings-section-picture-desc = ウィンドウの比率や映像周囲の見え方を設定します。
settings-section-pictures = 画像
settings-section-playback = 再生
settings-section-playback-desc = 配信開始時の初期動作です。多くの項目はプレーヤー側からもいつでも変更できます。
settings-section-player-buttons = プレーヤーボタン
settings-section-player-buttons-desc = プレーヤー右上に表示するアクションボタンを選びます。各ボタンは利用可能なときだけ表示されます（クリップ可能なときのクリップ作成、ライブ配信での MultiNook や更新など）。
settings-section-preload-emotes = エモートを先読み
settings-section-preload-emotes-desc = フォロー中チャンネルの全エモートを事前にダウンロードし、どのチャットでもエモートメニューを瞬時に開けるようにします。
settings-section-presets = プリセット
settings-section-reminders = リマインダー
settings-section-reminders-desc = タイマーまたは特定のキーワードに反応して投稿するメッセージです。上の全体ステータスとは別に独自のスイッチで動作します。
settings-section-removed-messages = 削除されたメッセージ
settings-section-removed-messages-desc = タイムアウト、BAN、削除されたメッセージをチャット内でどう表示するか設定します。初期設定では取り消し線付きでその場に残ります。
settings-section-repeated-messages = 連投メッセージ
settings-section-repeated-messages-desc = 複数の視聴者が同じ内容を続けて投稿したとき、チャットを埋め尽くさずに回数付きの1行へまとめます。
settings-section-rules = ルール
settings-section-rules-desc = 各ルールはイベントを待ち受け、条件を確認してから実行します。新しいルールはテストモードで作成されます。
settings-section-settings-file = 設定ファイル
settings-section-settings-file-desc = StreamNook のカスタマイズはこの端末の1つのファイルに保存されます。Twitch のログイン情報は別管理のためバックアップには含まれません。
settings-section-sidebar-desc = 視聴中に配信リストをどの程度画面に残すか選びます。
settings-section-small-notices = 軽微なお知らせ
settings-section-small-notices-desc = 省略しても問題ない短い確認メッセージです。エラーは常に表示されます。
settings-section-song-identification = 楽曲識別
settings-section-sound = サウンド
settings-section-sound-desc = 必要に応じて通知ごとに控えめな効果音を鳴らします。
settings-section-sources = ソース
settings-section-sources-desc = このオーバーレイがチャットを読み込むチャンネルです。プラットフォームを自由に組み合わせられます。
settings-section-spam-pyramid = スパムとピラミッド
settings-section-spam-pyramid-desc = /spam と /pyramid がメッセージを送る際の設定です。
settings-section-status = ステータス
settings-section-streamer-mode = 配信者モード
settings-section-streamer-mode-desc = 配信中に映したくない情報を隠します。チャットヘッダーの視聴者数非表示、リンクプレビュー無効化、制限付き（低信頼）ユーザーの非表示、ハイライト音の消音が有効になります。「自動」は OBS、Streamlabs、XSplit、Twitch Studio、vMix の起動を検知します。
settings-section-text = テキスト
settings-section-text-desc = メッセージ本文のフォント、サイズ、読みやすさを設定します。
settings-section-theme = テーマ
settings-section-user-cards = ユーザーカード
settings-section-user-cards-desc = チャットでユーザーをクリックしたときに開くカードの設定です。
settings-section-username-highlights = ユーザー名ハイライト
settings-section-username-highlights-desc = 指定したログイン名のユーザーからのメッセージを常に強調表示します。大文字・小文字は区別されません。
settings-section-window-desc = 閉じるボタンの動作、設定の開き方、シアターモードで隠す要素を設定します。
settings-section-your-themes = マイテーマ
settings-section-your-themes-desc = あなたが作成したテーマ
settings-section-youtube-chat = YouTube チャット
settings-section-youtube-chat-desc = YouTube チャット専用の設定です。2つのチャットフィードの切り替えや Super Chat 金額の表示方法を選べます。
settings-sub-animation = アニメーション
settings-sub-arrival-effect = 出現エフェクト
settings-sub-background = 背景
settings-sub-boost = ブースト
settings-sub-buttons = ボタン
settings-sub-channels = チャンネル
settings-sub-clock = 時刻形式
settings-sub-collapsed = 折りたたみ
settings-sub-color = カラー
settings-sub-compact = コンパクト
settings-sub-compressor = コンプレッサー
settings-sub-counter-color = カウンターの色
settings-sub-custom-mod-vip-badges = カスタムモデレーター・VIP バッジ
settings-sub-delay = 遅延
settings-sub-destination = 移動先
settings-sub-device-sync = デバイス同期
settings-sub-dictionary = 辞書
settings-sub-display-name = 表示名
settings-sub-edge-distance = 端からの距離
settings-sub-events = イベント
settings-sub-flash = 点滅
settings-sub-folder = フォルダ
settings-sub-for = 対象
settings-sub-freeze-emotes = エモートを静止
settings-sub-gap = 間隔
settings-sub-hide-sidebar = サイドバーを隠す
settings-sub-hide-sidebar-desc = マウスを左端に動かすとスライド表示されます。
settings-sub-hide-title-bar = タイトルバーを隠す
settings-sub-hide-title-bar-desc = マウスを上端に動かすとスライド表示されます。
settings-sub-highlight-words = ハイライト語句
settings-sub-hover-expand = ホバーで展開
settings-sub-hover-reveal = ホバーで表示
settings-sub-italic = 斜体
settings-sub-keep-tinted = 背景色を維持
settings-sub-kinds = 種類
settings-sub-label = ラベル
settings-sub-length = 長さ
settings-sub-live-streams = ライブ配信
settings-sub-loop = ループ
settings-sub-match = 一致条件
settings-sub-matching = 一致方法
settings-sub-minimum = 最小数
settings-sub-mod-vip-exemption = モデレーター・VIP を除外
settings-sub-moderated-channels = モデレーター権限のあるチャンネル
settings-sub-most-at-once = 最大同時表示数
settings-sub-my-badge = 自分のバッジ
settings-sub-name-without = @ なしの名前
settings-sub-new-drops = 新着 Drops
settings-sub-next-reward = 次の報酬
settings-sub-notice = 通知
settings-sub-only-after-a-colon = コロンの後ろのみ
settings-sub-opacity = 不透明度
settings-sub-outline-color = 枠線の色
settings-sub-patterns = パターン
settings-sub-platform-marks = プラットフォームマーク
settings-sub-platforms = プラットフォーム
settings-sub-position = 表示位置
settings-sub-prefix-color = プレフィックスの色
settings-sub-resume-after = 再開までの時間
settings-desc-how-long-chat-waits-after-c887 = マウスが止まるか外れてから、チャットが再び動き出すまでの待機時間です。
settings-desc-how-long-chat-waits-after-09d3 = マウスが外れてから、チャットが再び動き出すまでの待機時間です。
settings-sub-rewards-button = 報酬ボタン
settings-sub-ring-fill = リングの塗りつぶし
settings-sub-seconds = 秒数
settings-sub-sentences-only = 文章のみ
settings-sub-separator = 区切り文字
settings-sub-shape = 形状
settings-sub-show = 表示
settings-sub-show-all-recipients = 受取人を全員表示
settings-sub-show-all-recipients-desc = 初期設定ではギフトを受け取った全員を一覧表示します。オフにすると8人まで表示し「+N 人」ボタンで展開します。自分の名前は常に強調表示されます。
settings-sub-show-gains = 獲得を表示
settings-sub-side = 表示側
settings-sub-size = サイズ
settings-sub-stay-paused-while-hovered = ホバー中は一時停止を維持
settings-sub-stay-paused-while-hovered-desc = マウスがチャットの上にある間ずっと一時停止を維持し、カーソルが外れてから再開までのカウントダウンを始めます。
settings-sub-step = ステップ
settings-sub-steps = 段階
settings-sub-streamers-message = 配信者のメッセージ
settings-sub-style = スタイル
settings-sub-suggestions = 候補表示
settings-sub-text = テキスト
settings-sub-timeout-lengths = タイムアウト時間
settings-sub-timestamps = タイムスタンプ
settings-sub-tone = 通知音
settings-sub-top-card = トップカード
settings-sub-trusted-sites = 信頼済みサイト
settings-sub-try-one = 試してみる
settings-sub-volume = 音量
settings-sub-weight = 太さ
settings-sub-which-channels = 対象チャンネル
settings-sub-width = 幅
settings-sub-window = 期間
settings-sub-word-size = 文字サイズ

# Phase 2b: Dynamic, conditional, slider, and data-driven Settings copy

settings-desc-a-7tv-chip-next-to-ebfe = 名前の横に 7TV チップを表示し、クリックするとブラウザで 7TV プロフィールを開きます。
settings-desc-a-card-at-the-top-3d34 = チャット上部のカードに、このチャンネルで次に獲得できる Drop と進捗状況を表示します。
settings-desc-a-copy-is-stored-after-1b55 = 初回ダウンロード後にコピーを保存します。オフにすると起動のたびに再取得します。アプリデータフォルダ内のわずかな容量のみを使用します。オフにしても保存済みデータは削除されないため、削除する場合は下の「キャッシュをクリア」を使ってください。
settings-desc-a-link-to-streamnook-app-2322 = ラベルが切り替わる streamnook.app へのリンクです。
settings-desc-a-link-to-streamnook-app-6167 = streamnook.app へのリンクです。サブスクライバーはオフにできます。
settings-desc-a-note-only-you-can-689f = 自分だけが見られるメモで、ユーザーが名前を変更しても引き継がれます。モデレーターに便利です。
settings-desc-a-notification-confirms-each-drop-620a = StreamNook が代わりに受け取った Drop ごとに通知でお知らせします。「新着 Drops」: 起動時にお気に入りカテゴリーを確認し、新しく獲得できる Drops があるときに通知します。
settings-desc-a-slim-bar-above-the-e63f = メッセージ入力欄の上のスリムバーに、このチャンネルで次に獲得できる Drop を表示します。クリックすると獲得可能な報酬を一覧表示し、受け取り可能なものを獲得できます。
settings-desc-act-on-chat-in-channels-aa9f = モデレーター権限のあるチャンネルでチャットを操作します。J キーと K キーでフォーカスを移動し、選択中のメッセージに操作キーを押します。
settings-desc-adds-a-plain-english-age-a6d1 = 日付の横に分かりやすい経過期間を添えます（例: 「2019年3月3日」の横に「(6年前)」と表示）。
settings-desc-also-cycles-through-the-names-7f90 = 現在チャットにいるユーザーの名前も候補として順番に切り替えます。
settings-desc-also-suggest-display-names-of-a234 = 現在チャットにいるユーザーの表示名も候補として表示します。
settings-desc-animates-the-scroll-back-to-1387 = 「再開」をクリックしたときや「ホバーで一時停止」が解除されたときに、最下部まで滑らかにスクロールします。新着メッセージの自動スクロールは即時のままです。
settings-desc-asks-twitch-for-av1-and-3dbf = h264 に加えて、AV1 および h265 (HEVC) 形式の配信を Twitch にリクエストします。
settings-desc-asks-twitch-for-av1-and-7291 = h264 に加えて AV1 および h265 (HEVC) 形式の配信を Twitch にリクエストします。一部チャンネルでは同じ通信量でより高画質になります。
settings-desc-bring-chat-up-without-leaving-bcb0 = プレーヤーの全画面表示を解除せずにチャットを表示できます。プレーヤー操作バーのチャットボタンまたは C キーを押してください。
settings-desc-chat-placement-is-hidden-so-03c3 = 「チャットの配置」が「非表示」のため、全画面で表示できるチャットはありません。
settings-desc-clicking-one-or-its-button-fd09 = 通知またはボタンをクリックすると、該当の画面で StreamNook を開きます。効果音は StreamNook 側で鳴るためシステム通知は無音です。オンの間、MultiChat のカード代わりにこちらが使われます。
settings-desc-colored-left-border-only-no-ad40 = 左端のカラー線のみ表示し、行の背景色は付けません。
settings-desc-control-playback-while-a-stream-f419 = 配信や VOD の再生中に操作するショートカットです。
settings-desc-delete-a-timeout-and-ban-f478 = メッセージの先頭に削除・タイムアウト・BAN の小さなボタンを並べ、各1クリックで実行できます。タイムアウトボタン上でホイールを回すと時間を調整できます。
settings-desc-deleted-messages-shared-chat-hover-73d3 = 削除されたメッセージ、共有チャット、ホバーで一時停止やスクロール、チャットの保持件数を設定します。
settings-desc-deleted-messages-shared-chat-scrolling-cd86 = 削除されたメッセージ、共有チャット、スクロール、チャットの保持件数を設定します。
settings-desc-each-new-whisper-clicking-it-d256 = 新しいウィスパーが届くたびに通知します。クリックすると会話を開きます。
settings-desc-even-a-favorite-you-do-e5d7 = Twitch でフォローしていないお気に入りも対象です。クリックすると配信を開きます。
settings-desc-even-for-a-channel-you-906f = その時点で視聴していないチャンネルでも通知します。
settings-desc-highlight-a-users-first-ever-207e = そのチャンネルで初めて送信されたメッセージを強調表示します。
settings-desc-highlight-a-users-first-ever-e03c = そのチャンネルで初めて送信されたメッセージを強調表示します（Twitch の first-msg タグ）。初期設定で紫のグラデーションが有効になっており、ここからオフにしたり色を変更できます。
settings-desc-highlight-someones-first-message-ever-13e7 = このチャンネルで初めて送信されたメッセージを紫で強調表示します。ここからオフにしたり色を変更したりできます。
settings-desc-highlight-messages-from-streamers-and-3f40 = フォロー中の配信者やチャンネルがチャットしたときに強調表示します。
settings-desc-highlight-the-x-is-raiding-a57f = レイドが到着したときの「X が Y 人の視聴者とレイドしました」通知行を強調表示します。
settings-desc-highlight-users-coming-back-after-0efb = 久しぶりにチャットへ戻ってきたユーザーを強調表示します（Twitch の returning-chatter タグ）。
settings-desc-highlight-users-coming-back-after-a1d9 = 久しぶりにチャットへ戻ってきたユーザーを強調表示します。
settings-desc-hold-shift-and-scroll-down-23cd = Shift キーを押しながらプレーヤー上で下スクロールすると、チャンネルの概要パネルが配信の上にスライド表示されます。
settings-desc-how-close-to-live-the-64c7 = リアルタイムにどれだけ近づけて再生するかを設定します。値が小さいほど最新に近くなります。「自動」は各チャンネルに適した間隔を選びます（配信を開き直すと反映されます）。
settings-desc-how-far-behind-the-live-1820 = ライブの最新地点からどれだけ遅れて再生するかを設定します。値が小さいほどリアルタイムに近くなります。「自動」はチャンネルごとに最適な間隔を選びます。
settings-desc-how-many-channels-this-person-8ab3 = このユーザーがフォローしているチャンネル数です。
settings-desc-how-many-messages-each-chat-53c0 = 各チャットで遡って見られる画面上の保持メッセージ数です。多くするほどメモリ消費が増えます。
settings-desc-how-many-messages-each-chat-ce9f = 各チャットで遡って見られる保持メッセージ数です。スマホ版は 300 件が上限です（それ以上は表示上の利点がないままメモリ消費と動作の重さが増えるため）。
settings-desc-how-many-people-are-in-aa8d = 現在このユーザー自身のチャットにいる人数です。
settings-desc-it-opens-the-changelog-to-1356 = 更新履歴を開いて新機能を表示します。オフにしてもタイトルバーの更新ボタンと更新履歴内の「アップデートを確認」は残ります。
settings-desc-jump-between-the-main-screens-8a4c = マウスに手を伸ばさず StreamNook の主要画面を素早く移動します。
settings-desc-keeps-emotes-and-badges-on-9f16 = エモートとバッジをこの端末に保存し、チャンネルをほぼ瞬時に読み込めるようにします。
settings-desc-keeps-the-first-one-and-af0f = 最初の1件を残し、続く連投を回数として加算します。
settings-desc-leave-the-app-or-lock-779d = アプリを離れても端末をロックしても、メディア通知から音声の再生を続けます。
settings-desc-leaves-every-message-in-chat-4c3c = すべてのメッセージをチャットに残したまま連番を付けるだけで、何も隠しません。
settings-desc-leaving-the-app-floats-the-88a4 = アプリを離れると映像がピクチャーインピクチャーで浮かびます。ウィンドウを閉じると再生を終了し、端末をロックすると一時停止します。
settings-desc-leaving-the-app-floats-the-9986 = アプリを離れると映像がピクチャーインピクチャーで浮かびます。ウィンドウを閉じても端末をロックしても、メディア通知から音声の再生を続けます。
settings-desc-leaving-the-app-or-locking-7a3c = アプリを離れるか端末をロックすると配信を一時停止します。
settings-desc-loads-emotes-and-badges-from-1ffc = エモートとバッジをディスクから読み込みます。初回ダウンロード後に端末へコピーを保存するため、次回以降はほぼ瞬時にチャンネルを開けます。オフにすると起動のたびに再取得します。
settings-desc-none-nothing-said-in-a-1e4a = なし。ミュートしたチャット内の発言は通知されず、履歴にも残りません。
settings-desc-not-connected-grant-the-one-375b = 未接続です。1回限りの同意を許可すると、モデレーターを務めるチャンネルのルームが利用できるようになります。
settings-desc-nothing-drawn-on-the-row-7bc2 = 行の装飾は表示しません。
settings-desc-nothing-drawn-the-sound-and-3b77 = 行の装飾は表示しません。通知音とタイトル点滅は引き続き動作します。
settings-desc-nothing-on-the-left-edge-489d = 左端には何も表示しません。下のホバーボタンまたはキーボードを使ってください。
settings-desc-nothing-said-in-these-chats-e155 = これらのチャット内の発言は通知されず、履歴にも残りません。
settings-desc-off-starts-every-vod-from-d5fb = 「オフ」にするとすべての VOD を最初から再生し、「視聴を続ける」行を非表示にします（動画カード用の再生位置は記憶されます）。「ライブ配信」は途中で離れた配信を行に追加し、離れた位置からアーカイブを開きます（最後まで視聴した配信や数分だけ見た配信は含まれません）。「デバイス同期」はサインイン中のすべての StreamNook で「視聴を続ける」行と各 VOD の再生位置を揃え、Twitch 公式アプリ用にも Twitch アカウントへ保存します。
settings-desc-off-starts-every-vod-from-df3f = 「オフ」にするとすべての VOD を最初から再生します。記憶されるのは自分で開いた過去の配信のみで、視聴していたライブ配信は含まれません。「デバイス同期」はサインイン中のすべての StreamNook で各 VOD の再生位置を揃え、Twitch 公式アプリ用にも Twitch アカウントへ保存します。
settings-desc-only-after-a-colon-a-f83b = 「コロンの後ろのみ」: 通常の単語では候補を出しません。:lul のようにコロンから始めると一致するエモート、@ から始めるとチャット参加者を表示します。
settings-desc-press-tab-to-complete-the-557e = Tab キーで入力中のエモートを補完するか、: と文字を入力して使えるエモートを一覧表示します。
settings-desc-press-the-dotted-handle-on-c2ca = メッセージ左端の点線ハンドルを押して右へドラッグすると、削除、長めのタイムアウト、少し待ってから確定する BAN の順に切り替わります。指を離すと実行され、左へ戻す・メッセージから外す・Esc キーでキャンセルできます。
settings-desc-reopen-the-stream-to-apply-ecbf = 変更を反映するには配信を開き直してください。
settings-desc-reopening-a-past-broadcast-picks-b3b2 = 過去の配信を開き直すと前回の続きから再生され、ホームに「視聴を続ける」行が表示されます。
settings-desc-reopening-a-past-broadcast-picks-fd7f = 過去の配信を開き直すと前回の続きから再生されます。
settings-desc-repeats-are-left-completely-alone-fc41 = 連投メッセージをそのまま表示します。
settings-desc-resolving-location-5497 = 保存先を確認中...
settings-desc-says-what-it-switched-from-ad23 = 変更前後のカテゴリーをチャンネルごとに数分あたり最大1回通知します。クリックすると配信を開きます。
settings-desc-scroll-down-over-the-player-abb7 = プレーヤー上で下スクロールすると、チャンネルの概要パネルが配信の上にスライド表示されます。
settings-desc-shift-is-needed-because-the-0a29 = 通常のホイール操作が音量調整に割り当てられているため Shift キーが必要です。「ホイールで音量調整」をオフにすると、通常の下スクロールだけで開けるようになります。
settings-desc-shortcuts-inside-multichat-windows-these-02d4 = MultiChat ウィンドウ内で使うショートカットです。現在は固定されており変更できません。
settings-desc-shortcuts-inside-the-chat-box-da10 = チャット入力欄内で使うショートカットです。現在は固定されており変更できません。
settings-desc-shortcuts-that-work-anywhere-in-d3ff = StreamNook のどこからでも使えるショートカットです。
settings-desc-some-channels-offer-them-at-a47d = 一部チャンネルでは同じ通信量でより高画質な映像を提供しています。古い環境でデコードエラーや画面が真っ暗になる場合はオフにしてください。設定は次回配信を読み込む際に反映され、再起動は不要です。
settings-desc-style-carousel-puts-the-best-c4e4 = 「スタイル」: 「カルーセル」は最有力候補をそのまま入力欄に差し込み、Tab キーを押すたびに次の候補へ切り替えます（Shift+Tab で戻り、空の箇所ではお気に入りとこのチャンネルのエモートから始まります）。「リスト」は使えるエモートを提供元付きで一覧表示し、矢印キーで移動、Tab または Enter で挿入、Esc で閉じます。「一致方法」: 「先頭一致」は入力した文字で始まるエモートのみ、「含む」は名前のどこにでも一致します。: リストと「入力中に候補を表示」は常に部分一致するため、peepo で widepeepoHappy も見つかります。
settings-desc-style-is-a-tinted-wash-0e9f = 「スタイル」は左端にバーが付く薄塗りか、メッセージを囲むリングから選べます。「リングの塗りつぶし」は内側に同系色の淡い背景を付けます。「出現エフェクト」は行が表示された瞬間の短いハイライト（シマー、パルス、または枠を走る光）で、「ループ」をオンにすると光り続けます。
settings-desc-subscribers-can-show-the-platform-63f0 = サブスクライバーは代わりに「Twitch を視聴中」のようにプラットフォーム名を表示できます。
settings-desc-the-about-pill-that-appears-49ff = プレーヤーにカーソルを合わせたときに現れる「概要」ピルからもいつでも開けます。
settings-desc-the-bell-beside-it-turns-9eb3 = 横のベルアイコンで、そのチャンネルの配信開始通知をオン・オフできます。
settings-desc-the-greeting-when-streamnook-opens-b6c8 = サインイン状態で StreamNook を開いたときのあいさつ
settings-desc-the-moment-it-starts-streaming-77b9 = 配信が始まった瞬間に通知します。クリックすると配信を開きます。
settings-desc-the-music-note-identifies-the-328d = 音符アイコンで再生中の曲を識別し、横の矢印から「識別した曲」を開けます。
settings-desc-the-name-after-the-activity-7554 = アクティビティ名の後に続く名前です。Discord 上で Twitch や YouTube のマークも表示されます。
settings-desc-their-pronouns-from-pronouns-alejo-8c58 = pronouns.alejo.io に登録された代名詞を表示します。ユーザーごとに1回だけ軽量な取得を行い、6時間キャッシュされます。サードパーティへの照会となるため初期設定はオフです。
settings-desc-they-stay-silent-since-streamnook-17dd = 効果音は StreamNook 側で鳴るためシステム通知は無音です。オンの間、MultiChat のカード代わりにこちらが使われます。
settings-desc-tint-your-own-outgoing-messages-8512 = 自分の送信メッセージに色を付け、流れの速いチャットでも見つけやすくします。
settings-desc-tinted-row-background-plus-colored-5a7c = 淡い背景色と左端のカラー線を両方表示します。
settings-desc-total-months-subscribed-for-people-0bd3 = 現在はサブスクしていないユーザーの累計サブスク月数です。
settings-desc-turn-this-off-if-you-53c6 = 古い環境でデコードエラーや画面が真っ暗になる場合はオフにしてください。設定は次回配信を読み込む際に反映され、再起動は不要です。
settings-desc-type-part-of-an-emote-0132 = チャットでエモート名の一部を入力すると、入力欄の上に候補が表示されます。横にスワイプして他の候補を見たり、タップして入力できます。「コロンの後ろのみ」がオンのときは、単語の先頭にコロンを付けてください。
settings-desc-uses-a-little-disk-space-84ae = アプリデータフォルダ内のわずかな容量のみを使用します。オフにしても保存済みデータは削除されないため、削除する場合は下の「キャッシュをクリア」を使ってください。
settings-desc-view-cache-info-shows-a-5ad1 = 「キャッシュ情報を表示」はディスク上の保存件数を確認し、「フォルダを開く」は保存先のファイルを表示します。「キャッシュをクリア」は保存済みのエモートとバッジをすべて削除して再取得します。
settings-desc-view-cache-info-shows-a-891d = 「キャッシュ情報を表示」は端末上の保存件数を確認し、「キャッシュをクリア」は保存済みのエモートとバッジをすべて削除して再取得します。
settings-desc-when-a-drop-reward-is-8906 = Drop 報酬が手動または自動で受け取られたとき
settings-desc-when-a-link-emote-or-ffee = リンク、エモート、または名前がコピーされたとき
settings-desc-when-a-player-setting-restarts-b1de = プレーヤー設定の変更で配信が再読み込みされたとき
settings-desc-when-a-video-picks-up-c7f8 = 動画が前回の続きから再生されたとき
settings-desc-when-the-streams-quality-switches-595f = 配信の画質が切り替わったとき
settings-desc-when-their-twitch-account-was-75b8 = Twitch アカウントの作成日です。
settings-desc-when-they-followed-this-channel-dcab = このチャンネルをフォローした日時です。Twitch はチャンネルのモデレーターおよび本人のアカウントにこの情報を公開しています。
settings-desc-when-they-last-streamed-if-069d = 配信履歴がある場合、最後に配信した日時です。
settings-desc-which-badge-you-earned-or-ecb7 = 獲得方法に関わらず、手に入れたバッジや受け取り待ちの Drop 報酬を名前付きで通知します。
settings-desc-while-streamnook-is-in-the-75b4 = StreamNook がバックグラウンドにある間、選択肢と残り受付時間付きで通知します。クリックすると配信を開きます。
settings-desc-while-that-chat-is-not-527b = そのチャットが画面に表示されていないときに通知します。クリックすると該当メッセージの位置でチャットを開きます。
settings-desc-with-device-sync-on-keeps-a93f = 「デバイス同期」がオンのとき、開いた各 VOD の再生位置を保存し、「視聴を続ける」を他のデバイスにも引き継ぎます。
settings-desc-with-device-sync-on-keeps-ccd7 = 「デバイス同期」がオンのとき、開いた各 VOD の再生位置を保存し、他のデバイスにも引き継ぎます。
settings-desc-with-only-after-a-colon-e8e7 = 「コロンの後ろのみ」がオンのとき、名前候補は @ で始まる単語にのみ表示されます。「一致方法」: 「先頭一致」は入力した文字で始まる名前のみ、「含む」は名前のどこにでも一致します。
settings-row-7tv-profile-link = 7TV プロフィールリンク
settings-row-buffer = バッファ
settings-row-buffer-desc = プレーヤーが再生位置より先に読み込んでおく映像の量です。増やすと不安定な回線でも途切れにくくなりますが、遅延が増えます。
settings-row-copied = コピー完了
settings-row-drop-claimed = Drop 受け取り済み
settings-row-follow-count = フォロー数
settings-row-follow-unfollow = フォロー / フォロー解除
settings-row-followed-users = フォロー中のユーザー
settings-row-following-since = フォロー開始日
settings-row-join-date = アカウント作成日
settings-row-last-live = 最終配信
settings-row-listen-time = 聴き取り時間
settings-row-listen-time-desc = 音声フィンガープリントを取得する秒数です。長くすると話し声やノイズの中でも正確に一致しやすくなりますが、結果の表示まで少し時間がかかります。
settings-row-message-history = メッセージ履歴
settings-row-past-subscriber = 過去のサブスクライバー
settings-row-private-notes = プライベートメモ
settings-row-pronouns = 代名詞
settings-row-quality-changes = 画質の切り替え
settings-row-raid-announcements = レイド通知
settings-row-refresh-after = 更新間隔
settings-row-refresh-after-desc = この期間を過ぎたデータは次に必要になったとき再取得されるため、新しいエモートやバッジ画像が自動で反映されます。
settings-row-refresh-after-help = 1〜30日（初期値は7日）。短くすると最新状態を保ちやすくなりますがダウンロードが増え、長くすると通信量を節約できます。
settings-row-relative-dates = 相対日付
settings-row-resumed-video = 動画の続きから再生
settings-row-retries = 再試行回数
settings-row-retries-desc = 最初の聴き取りで一致しなかった場合、StreamNook がこの回数だけ再度聴き取ります。
settings-row-retries-help = 再試行ごとに新しい区間の音声を聴き取るため、CM 中や静かな場面でももう一度判定できます。
settings-row-retry-delay = 再試行の間隔
settings-row-retry-delay-desc = 配信がまだ始まっていないときの試行間の待機時間です（0 で1回のみ試行）。
settings-row-returning-chatters = 久しぶりの視聴者
settings-row-songs = 曲
settings-row-start-timeout = 開始タイムアウト
settings-row-start-timeout-desc = StreamNook が諦めるまで配信の読み込みを試行し続ける時間です。配信が始まったばかりのチャンネルを開く際に役立ちます。
settings-row-start-volume = 開始時の音量
settings-row-start-volume-desc = 手動で調整する前の、すべての配信の初期音量です。
settings-row-stream-restarted = 配信の再読み込み
settings-row-viewer-count = 視聴者数
settings-row-welcome-back = おかえりなさい
settings-row-your-own-messages = 自分のメッセージ

# Complete settings, theme, home, platform switcher, and automations coverage (SN-816 / SN-818)
settings-desc-style-is-a-fading-wash-f9f0 = 「スタイル」は左端にバーが付くフェード薄塗り、行全体を暗く塗りつぶすスタイル、またはメッセージを囲むリングから選べます。「リングの塗りつぶし」は内側に同系色の淡い背景を付けます。「出現エフェクト」は行が表示された瞬間の短いハイライト（シマー、パルス、または枠を走る光）で、「ループ」をオンにすると光り続けます。
settings-desc-choose-which-events-show-in-8eaa = サブスク、サブスク継続、ギフト、ビッツ、チアー、レイド、連続視聴のうち、チャットに表示するイベントをプラットフォームごとに選びます。
settings-desc-subs-gifts-bits-and-milestones-f136 = サブスク・ギフト・ビッツ・マイルストーンを色付きカード、枠線付きの通常行、またはシンプルな通常行で表示します。
settings-desc-with-outline-outline-color-sets-643d = 「枠線」では「枠線の色」でリングの色を指定します。初期値のままにするとテーマのアクセントカラーが使われます。
settings-desc-bits-cheers-as-their-own-726c = ビッツのチアーをジェム付きの専用カードで表示するか、チアーモート付きの通常メッセージとして表示するか選びます。
settings-desc-your-own-sentence-for-each-5cd3 = イベントの種類ごとに独自の文章を設定できます。波括弧のトークンに詳細が差し込まれ、不足している項目がある場合はプラットフォーム標準の文言が使われます。
settings-desc-tokens-username-tier-months-years-b2af = 使用できるトークン: {"{"}username{"}"} {"{"}tier{"}"} {"{"}months{"}"} {"{"}years{"}"} {"{"}streak{"}"} {"{"}recipient{"}"} {"{"}count{"}"} {"{"}bits{"}"} {"{"}viewers{"}"} {"{"}channel{"}"} {"{"}platform{"}"} {"{"}time{"}"} {"{"}default{"}"}。空欄にするとプラットフォーム標準の文言が使われます。
settings-desc-how-solid-the-column-is-c01e = メッセージ背面の不透明度です。下げると映像が透けて見え、文字の鮮明さは保たれます。
settings-desc-how-wide-the-chat-column-0059 = 映像の上に重ねるチャット欄の幅です。
settings-row-side = 表示側
settings-desc-which-edge-of-the-screen-f8f6 = チャットを画面のどちら側に表示するか選びます。「自動」は「チャットの配置」に従い、下配置のチャットは右側に表示されます。
settings-row-keep-beside-video = 映像の横に並べる
settings-desc-shifts-the-video-aside-so-247c = 映像を横にずらし、全画面チャットが映像に重ならず隣に並ぶようにします。全画面チャットの内側の端をドラッグして幅を調整することもできます。
settings-row-auto-hide = 自動で隠す
settings-desc-chat-fades-out-with-the-afbf = プレーヤー操作と一緒にチャットがフェードアウトし、マウスを動かすと再び表示されます。オフにすると閉じるまで表示されたままになります。
settings-desc-pointing-at-chat-or-typing-c012 = チャットにカーソルを合わせている間や入力中は、設定に関わらず表示されたままになります。
settings-row-layout = レイアウト
settings-desc-turn-the-phone-sideways-and-d386 = スマホを横向きにしてプレーヤーのチャットボタンをタップします。チャットを映像の上に浮かせるか、横に並べて表示するか選べます。
settings-desc-drag-the-columns-edge-to-e46c = どちらの方式でもチャット欄の端をドラッグして幅を調整できます。フロート表示のチャットは閲覧専用で、端をタップすると背景スライダーが開きます。背景を下げると映像がより透けて見えます。
settings-row-merged-feed = 統合フィード
settings-desc-when-a-streamer-you-are-f61c = 視聴中の配信者が他のプラットフォームでも同時配信している場合、そのチャットを1つのフィードに統合し、各メッセージに元のプラットフォームを表示します。
settings-desc-off-by-default-and-inactive-2d39 = 初期設定ではオフになっており、オフの間は余分な接続やデータ取得を一切行いません。「候補表示」は配信を開いたときに同名の Kick や YouTube チャンネルを探してチャットヘッダーの + ボタン内に待機させます（YouTube はライブ中のみ検出され、自動で連携されることはありません）。「プラットフォームマーク」は他プラットフォームからのメッセージに小さなロゴを付けます。「プラットフォーム」で統合を許可するサービスを指定でき、チャットヘッダーのマークからこのチャンネルだけ一時的に外すこともできます。発言は視聴中のプラットフォームへ送られますが、他プラットフォームのユーザーへの返信はそのプラットフォームへ届きます。サブスク期間やビッツに関する保存済みフィルターは Twitch メッセージのみに一致します。
settings-row-feed = フィード
settings-desc-live-chat-shows-everything-while-1cd7 = 「ライブチャット」はすべてのメッセージを表示し、「上位チャット」は YouTube 独自のフィルターで流れの速いチャットを読みやすく保ちます。
settings-desc-top-chat-drops-messages-youtube-f2a8 = 「上位チャット」では YouTube が低品質と判断したメッセージや同一ユーザーの連投の多くが除外されるため、すっきりする反面、一部の発言を見逃すことがあります。
settings-row-currency = 通貨
settings-desc-show-super-chat-amounts-converted-4cdf = Super Chat の金額を1つの通貨に換算して表示します。為替レートは毎日更新され、読み込み前は送信時の通貨のまま表示されます。
settings-section-polls-predictions = 投票と予想
settings-desc-the-live-cards-at-the-bcb1 = 配信者が投票や予想を実施している間、チャット上部に表示されるライブカードの設定です。
settings-row-polls = 投票
settings-desc-a-live-poll-card-with-66e1 = 現在の投票数をリアルタイムで表示するライブ投票カードです。
settings-desc-collapsed-opens-a-poll-as-e898 = 「折りたたみ」をオンにすると投票がヘッダーバーだけで開くためチャット上部を圧迫せず、タップで展開できます。一度折りたたむとそのまま維持され、誰かが投票するたびに勝手に開くことはありません。
settings-row-predictions = 予想
settings-desc-a-live-prediction-card-with-6eee = 結果の選択肢とポイントの集まり具合を表示するライブ予想カードです。
settings-desc-collapsed-opens-a-prediction-as-66f9 = 「折りたたみ」をオンにすると予想がヘッダーバーだけで開き、タップで展開できます。すでに受付が終了して結果待ちの予想は設定に関わらず折りたたんで開きます。「トップカード」は投票と予想が同時に進んでいるときに上に置く方を選びます。どちらを選んでも両方のカードが重なって表示されます。
settings-section-chats-tab = チャットタブ
settings-desc-reading-your-chats-with-no-3c66 = 配信を再生せずにチャットだけを読むときの設定です。
settings-row-keep-screen-on = 画面を常時点灯
settings-desc-the-screen-stays-on-while-cffa = チャットタブを開いている間、操作せずに30分経つまで画面を点灯したままにします。
settings-section-hype-train = ハイプトレイン
settings-desc-the-bar-at-the-top-1da3 = チャンネルでハイプトレインが発生している間のチャット上部バーと、レベルアップ時の紙吹雪を設定します。
settings-row-level-up-confetti = レベルアップ時の紙吹雪
settings-desc-throws-confetti-down-chat-whenever-92e1 = ハイプトレインがレベルアップするたびにチャットへ紙吹雪を降らせます。オフにすると紙吹雪を完全に無効にします。
settings-row-confetti-cleanup = 紙吹雪の自動消去
settings-desc-confetti-that-lands-on-the-72fe = メッセージ入力欄に積もった紙吹雪が数秒後にフェードアウトします。オフにすると手で払うまで残ります。
settings-desc-each-piece-starts-its-own-25c2 = 紙吹雪は1枚ごとに着地時からタイマーが始まるため、新たなレベルアップで古い紙吹雪が延命されることはありません。「遅延」を 0s にすると入力欄に紙吹雪が積もらなくなります。
settings-section-fundraisers = チャリティー募金
settings-desc-the-card-at-the-top-d007 = チャンネルが Twitch でチャリティー募金を行っている間、チャット上部に表示されるカードです。
settings-row-fundraiser-card = 募金カード
settings-desc-shows-the-charity-how-much-0f7c = 寄付先団体、現在の募金額、「寄付する」ボタンを、開いて見られる1行のカードで表示します。
settings-desc-donate-opens-twitchs-own-donate-c552 = 「寄付する」を押すと Twitch 公式の寄付ページが開き、そこで金額を選べます。ハイプトレイン、投票、予想、Drop、メンションカードが表示されている間は一時的に隠れ、終わると再表示されます。
settings-section-pinned-messages = ピン留めメッセージ
settings-desc-how-a-pinned-message-shows-0b1b = ピン留めメッセージをチャット上部に表示する方法を設定します。
settings-row-collapsed = 折りたたみ
settings-desc-shows-the-pinned-message-as-3c4c = チャンネルに入ったとき、ピン留めメッセージをコンパクトな1行バーで表示します。
settings-section-message-layout = メッセージレイアウト
settings-desc-spacing-text-size-animation-and-5174 = 行間、文字サイズ、アニメーション、タイムスタンプを設定します。
settings-row-dividers = 区切り線
settings-desc-a-thin-line-between-messages-0a65 = メッセージの間に細い線を引き、流れの速いチャットでも追いやすくします。
settings-row-striped-rows = 行の縞模様
settings-desc-gives-every-other-message-a-d47e = テーマカラーに合わせてメッセージ1行ごとに背景色をわずかに変え、行を目で追いやすくします。
settings-desc-blank-space-between-messages-more-d112 = メッセージ同士の余白です。広げるほど画面に収まるメッセージ数は減ります。
settings-row-text-size = 文字サイズ
settings-desc-size-of-message-text-194d = メッセージ本文の文字サイズです。
settings-desc-size-of-message-text-with-8d45 = メッセージ本文の文字サイズです。MultiChat をモニターいっぱいに表示するとき向けに大きくできます。
settings-row-activity-feed-size = アクティビティフィードの文字サイズ
settings-desc-text-size-for-the-multichat-fb1d = サブスク、レイド、ギフトが流れる MultiChat アクティビティフィードの文字サイズです。
settings-row-text-weight = 文字の太さ
settings-desc-how-heavy-the-message-text-4a1b = 細字から太字まで、メッセージ本文の太さを選びます。
settings-row-italic-me-messages = /me メッセージを斜体にする
settings-desc-a-me-message-is-written-29bb = Twitch と同様に、/me メッセージをユーザー名の色で斜体表示します。オフにすると通常の立体で表示します。
settings-row-paint-me-messages = /me メッセージにペイントを適用
settings-desc-a-me-messages-text-wears-91b1 = /me メッセージの本文にもユーザーの 7TV ペイントを適用します。オフにすると本文は Twitch の名前色になり、名前だけにペイントが残ります。
settings-row-message-animation = メッセージアニメーション
settings-desc-how-a-new-message-arrives-7c81 = 新着メッセージが表示されるときの短いフェードやスライド演出です。入室時に読み込まれる履歴には適用されず、アニメーション控えめ設定時も省略されます。
settings-row-older-messages = 過去のメッセージ
settings-desc-dim-the-older-messages-that-5f5d = チャット入室時に読み込まれた過去のメッセージを少し暗く表示し、ライブの新着メッセージを見分けやすくします。
settings-desc-shows-the-time-each-message-db7a = 各メッセージが送信された時刻をユーザー名の横に表示します。
settings-desc-position-puts-the-time-beside-73e3 = 「表示位置」で時刻を名前の横に置くか、メッセージ上の独立した行に置くか選びます。「時刻形式」は12時間表記（7:42 PM）または24時間表記（19:42）です。「秒数」をオンにすると 7:42:30 PM のように秒まで表示します。
settings-section-names-badges = ユーザー名とバッジ
settings-desc-how-chatter-names-badges-7tv-914f = ユーザー名、バッジ、7TV ペイント、アトモスフィアの見た目を設定します。
settings-row-name-style = ユーザー名スタイル
settings-desc-how-names-stand-out-from-23fd = 本文からユーザー名を見分けやすくする装飾を、プレーン、バー、チップ、角括弧、ドットから選びます。
settings-desc-separator-is-the-mark-between-9a36 = 「区切り文字」はコロンや矢印など名前と本文の間に入る記号です（/me メッセージには付きません）。「プレフィックスの色」は区切り文字、バー、ドット、角括弧、チップにユーザーの色とテーマアクセントのどちらを使うか選びます。
settings-desc-nudges-a-chatters-color-lighter-88e9 = テーマの背景から見分けやすくなるまで、ユーザー名の色を少し明るくまたは暗く補正します。
settings-desc-nudges-a-chatters-color-lighter-79d4 = 背景から見分けやすくなるまで、ダークテーマでは明るく、ライトテーマでは暗くユーザー名の色を補正します。元の色相は保たれます。オフにすると設定されたそのままの色で表示します。
settings-desc-lighter-on-a-dark-theme-30cd = ダークテーマでは明るく、ライトテーマでは暗く補正します。元の色相は保たれます。オフにすると設定されたそのままの色で表示します。
settings-desc-the-platforms-own-badges-next-a09d = モデレーター、サブスクライバー、VIP など、名前の横に表示されるプラットフォーム標準バッジです。
settings-desc-the-platforms-own-badges-next-e3d8 = モデレーター、サブスクライバー、VIP など、名前の横に表示されるプラットフォーム標準バッジです。カスタムモデレーター・VIP バッジには FrankerFaceZ のチャンネル独自画像が使われます。
settings-desc-a-channel-that-uploads-its-70f0 = チャンネルが FrankerFaceZ に独自のモデレーター・VIP バッジを登録している場合、標準バッジの代わりにそちらを表示します。誰がモデレーターや VIP かは引き続き Twitch の情報に従います。オフにすると全チャンネルで標準バッジを表示します。
settings-desc-how-big-badges-draw-relative-d892 = 本文の文字に対するバッジの表示サイズです。
settings-desc-collapse-add-on-badges-past-fa2d = この数を超えたアドオンバッジを +N のピルにまとめ、ホバー（スマホではタップ）で確認できるようにします。Twitch 標準バッジは常に表示されます。
settings-desc-the-n-wears-a-foil-cdf2 = +N ピルは、この設定値に関わらずその人が持つアドオンバッジ総数に応じて装飾が変わります（2個以上でシルバー、3個以上でゴールド、5個以上でコスモス、8個以上でレインボー）。
settings-desc-badges-from-7tv-ffz-chatterino-093a = 7TV、FFZ、Chatterino、Homies、Limerino、JilChat などの外部サービスバッジと、StreamNook メンバーシップバッジを表示します。
settings-desc-badge-order-below-turns-single-1f34 = 下の「バッジの並び順」でサービスごとにオン・オフを切り替えられます。「自分のバッジ」をオフにすると、きれいなスクリーンショット用に自分の画面でだけ自分の名前から StreamNook バッジを外せます。
settings-row-badge-order = バッジの並び順
settings-desc-the-order-badges-sit-in-61e1 = 名前の横に左から右へ並ぶバッジの順序です。ハンドルをドラッグして移動するか、2つのハンドルをタップして入れ替えられます。
settings-desc-the-order-badges-sit-in-84c4 = 名前の横に左から右へ並ぶバッジの順序です。ハンドルをドラッグして移動するか、2つのハンドルをクリックして入れ替えられます。
settings-desc-twitchs-own-badges-kicks-and-77ee = Twitch 標準バッジ（Kick や YouTube の行では各プラットフォーム標準バッジ）は1つのまとまりとして移動します。オフにしたサービスも位置は保持され、再びオンにしたとき元の場所に戻ります。ユーザーカードやプロフィールもこの順序に従います。+N 折りたたみが設定されている場合、自分の StreamNook バッジと左端に近いアドオンバッジが優先して +N の外に残ります。
settings-desc-7tv-shows-the-picture-someone-ca3d = 「7TV」は 7TV で設定されたプロフィール画像がある場合にそれを表示します。「Twitch」はアプリ全体で常にプラットフォーム標準の画像を表示します。
settings-desc-twitch-shows-the-picture-each-19f8 = 「Twitch」は各プラットフォーム標準の画像のみを表示し、7TV には画像を問い合わせません（ペイントとバッジはそのまま表示されます）。アニメーションは下の設定で個別に指定し、「アニメーション」設定には連動しません。
settings-row-pictures-in-chat = チャット内のアイコン画像
settings-desc-on-platforms-that-send-one-12db = アバターを送信するプラットフォーム（YouTube、TikTok）で、メッセージの先頭にユーザーのアイコン画像を表示します。
settings-desc-writes-every-name-as-name-924a = すべてのユーザー名を @name 形式で表示します。
settings-row-paint-shadows = ペイントの影
settings-desc-some-paints-stack-several-drop-d517 = 一部のペイントは読みやすさのために複数のドロップシャドウを重ねています。すべて残すか、1つだけにするか、見づらい場合はなしにできます。
settings-row-atmospheres = アトモスフィア
settings-desc-a-streamnook-members-atmosphere-behind-7ab7 = StreamNook メンバーのメッセージ背面にアトモスフィアを表示します。オフにすると全メッセージが通常表示になります（プロフィールには引き続き表示されます）。
settings-section-mentions-replies = メンションと返信
settings-desc-how-a-message-that-mentions-fd2f = 自分宛てのメンションや返信の強調方法と、チャット内での @name の表示形式を設定します。
settings-row-mention-sound = メンション通知音
settings-desc-plays-when-someone-s-you-8dac = 開いているチャットで誰かに @ メンションされたときに再生されます。
settings-desc-at-most-once-every-few-572c = チャットごとに数秒に最大1回まで再生され、配信者モード中は鳴りません。独自の音声は「カスタムサウンド」から追加できます。
settings-row-reply-sound = 返信通知音
settings-desc-plays-when-someone-replies-to-80bf = 自分のメッセージに誰かが返信したときに再生されます。
settings-desc-same-as-mentions-plays-your-0d79 = 「メンションと同じ」を選ぶとメンション通知音が同じ音量で鳴ります。別の音を選ぶと返信専用の通知音にできます。
settings-desc-how-an-mention-reads-in-056a = チャット内で @メンションをどのように表示するか選びます。
settings-desc-how-an-mention-reads-in-6a2d = チャット内で @メンションをどのように表示するか選びます。選択肢にカーソルを合わせるとプレビューで確認できます。
settings-desc-a-me-message-is-italic-7b76 = /me メッセージは全体が斜体になります。「メッセージと同じ」は含まれるメンションも斜体にし、「しない」は通常の立体を保ちます。
settings-row-highlight = ハイライト
settings-desc-the-color-that-marks-a-e603 = 自分へのメンションや返信を強調する色です。
settings-desc-flash-briefly-lights-the-message-3f8f = 「点滅」はメッセージ到着時に一瞬明るく光らせ、流れの速いチャットでも見逃しにくくします。「背景色を維持」は画面に表示されている間ずっと行全体に色を残します。どちらでも左端のカラー線は表示されます。
settings-row-pin-mentions = メンションをピン留め
settings-desc-a-mention-a-reply-to-3c78 = 離席中などで見逃さないよう、自分へのメンション、返信、ハイライト語句、サブスクギフトを閲覧中チャットの上部にピン留めします。
settings-desc-tap-a-pin-to-jump-1c84 = ピンをタップすると該当メッセージへ移動します。× で1件ずつ閉じ、「すべてクリア」でまとめて消せます。ピンの表示時間は StreamNook を使用している間だけ進みます。
settings-desc-click-a-pin-to-jump-edc7 = ピンをクリックすると該当メッセージへ移動します。× で全ウィンドウから1件ずつ閉じ、「すべてクリア」でまとめて消せます。ピンの表示時間は StreamNook を使用している間だけ進みます。
settings-row-vibration = バイブレーション
settings-desc-a-short-buzz-when-a-6d0f = 自分の名前が呼ばれたとき、ハイライトに加えて短く振動します。
settings-row-paint = ペイント
settings-row-7tv-paint = 7TV ペイント
settings-desc-draws-a-mentioned-name-in-84ad = メンションされたユーザー名を単色ではなく、その人の 7TV ペイントで描画します。
settings-desc-off-shows-mentions-in-the-0bc4 = オフにするとメンションはそのユーザーの通常の名前色で表示されます。
settings-row-thread-color = スレッドカラー
settings-desc-the-color-that-marks-replies-2f0c = スレッド内の返信を区別するための色です。
settings-row-reply-preview = 返信プレビュー
settings-desc-how-a-reply-shows-the-b010 = 返信元メッセージの表示方法を選びます。上の引用行、先頭の @name、または非表示から選択できます。
settings-desc-how-links-in-chat-look-42e2 = チャット内のリンクの見た目と、自動でプレビューカードを展開するサイトを設定します。
settings-row-link-previews = リンクプレビュー
settings-desc-off-keeps-links-as-plain-0594 = 「オフ」はリンクを通常テキストのままにし、「カード + リンク」はリンクの下にプレビューカードを追加、「クリーン」はカードのみを表示します。
settings-desc-in-clean-tap-the-card-d8e8 = 「クリーン」ではカードをタップしてリンク先を開きます。カード生成のため StreamNook がこの端末からページを取得するため、アクセス先にはあなたからの閲覧として記録されます。信頼済みサイトは自動で展開され、それ以外は「プレビューを読み込む」ボタンが表示され、横の盾アイコンからチャット上で信頼済みサイトに追加できます。主要サイトは最初から信頼済みです。
settings-desc-in-clean-hover-the-card-a4e8 = 「クリーン」ではカードにカーソルを合わせるとリンク先を確認できます。カード生成のため StreamNook がこの PC からページを取得するため、アクセス先にはあなたからの閲覧として記録されます。信頼済みサイトは自動で展開され、それ以外は「プレビューを読み込む」ボタンが表示され、ボタン上の盾アイコンからチャット上で信頼済みサイトに追加できます。主要サイトは最初から信頼済みです。
settings-row-short-links = 短縮リンク表示
settings-desc-shows-each-link-as-a-37f4 = 長い生 URL の代わりに、サイト名と短いパスからなるコンパクトなラベルでリンクを表示します。
settings-desc-the-full-link-still-opens-a491 = タップすると元の完全なリンクが開き、長押しすると全 URL を確認できます。
settings-desc-the-full-link-still-opens-66f9 = クリックすると元の完全なリンクが開き、カーソルを合わせると全 URL を確認できます。
settings-desc-the-color-of-links-in-a153 = チャット内のリンクの色です。初期値のままにするとテーマに従います。
settings-desc-off-leaves-links-colored-but-cee1 = オフにするとリンクの色はそのままに、下線だけを消します。
settings-section-emotes = エモート
settings-desc-how-big-emotes-are-how-4214 = エモートのサイズ、アニメーション再生方法、長押ししたときの拡大サイズを設定します。
settings-desc-how-big-emotes-are-how-5851 = エモートのサイズ、アニメーション再生方法、カーソルを合わせたときの拡大サイズを設定します。
settings-desc-which-set-draws-the-emoji-024b = メッセージ内の絵文字に使うセットを選びます。「システム」は端末標準の絵文字を使用します。
settings-row-smiley-style = 顔文字スタイル
settings-desc-how-3-look-when-you-08b2 = :) ;) <3 を入力したときの見た目を選びます。Twitch アカウント側の設定が変わるため、他の全員にも反映されます。
settings-desc-twitch-keeps-this-on-your-6200 = この設定は Twitch アカウント（Prime や Turbo の設定と同じ項目）に保存されるため、twitch.tv や他のアプリにも反映されます。
settings-desc-emotes-from-a-chatters-own-4886 = ユーザーの個人 7TV セットに含まれるエモートを表示します。オフにすると入力されたテキストのまま表示されます。
settings-row-emote-words = エモートの語句表示
settings-desc-shows-the-word-that-was-aa27 = 各エモートと一緒に入力された名前を表示し、エモートばかりのメッセージでも文章として読みやすくします。
settings-desc-under-puts-the-word-in-643a = 「下」はエモートの下に小さく名前を表示し、「後ろ」はエモートの後ろに並べ、「チップ」は小さなエモートと名前をピル型にまとめます。「文字サイズ」でスタイルの標準サイズから拡大・縮小でき、ドラッグしながらプレビューで確認できます。「文章のみ」をオンにすると、エモートだけのメッセージはそのまま表示します。
settings-desc-play-animated-emotes-or-show-9503 = アニメーションエモートを再生するか、最初のフレームのみ表示するか選びます。「しない」は流れの速いチャットで GPU 負荷を最も抑えられます。
settings-desc-play-animated-emotes-always-only-1e68 = アニメーションエモートを常時再生、メッセージへのホバー時のみ再生、または再生しない（最初のフレーム固定）から選びます。「しない」は流れの速いチャットで GPU 負荷を最も抑えられます。
settings-desc-gifs-also-follow-animation-never-046b = GIF も「アニメーション」設定に従います。「しない」の場合は代わりにチップ表示になります。
settings-desc-gifs-also-follow-animation-never-d4e5 = GIF も「アニメーション」設定に従います。「しない」の場合はチップ表示、「ホバー時」はメッセージにカーソルを合わせた間だけ再生します。
settings-desc-scales-emotes-in-chat-relative-b5cc = 本文の文字サイズに対するチャット内エモートの倍率です。1.00x が標準サイズです。
settings-row-hover-size = ホバー時のサイズ
settings-desc-off-while-compact-is-on-025c = 「コンパクト」がオンの間は、ホバーカードがエモート名のみの表示になるため無効になります。
settings-desc-how-large-an-emote-grows-b032 = チャット内やエモートメニューでエモートにカーソルを合わせたときの拡大サイズです。
settings-desc-hover-the-sample-below-to-e9a5 = 下のサンプルにカーソルを合わせてサイズを試せます。メッセージ内のエモートサイズは上の「サイズ」に従います。「コンパクト」をオンにすると、ホバー時にカードと「右クリックでコピー」の案内を出さずエモート名だけを表示します。
settings-desc-space-on-each-side-of-2780 = エモートの左右の余白です。マイナスの値にすると隣り合うエモート同士を少し重ねられます。
settings-row-notices = 通知
settings-row-7tv-notices = 7TV 通知
settings-desc-shows-a-chat-notice-when-388b = チャンネルのモデレーターが 7TV エモートを追加・削除・リネームしたときにチャット内へ通知を表示します。
settings-desc-the-new-emote-is-usable-f352 = 設定に関わらず、新しいエモートはすぐに使用できます。
settings-section-emote-effects = エモートエフェクト
settings-desc-emotes-that-change-the-emote-6b61 = 隣のエモートを変化させるモディファイアエモートや、Twitch の巨大化パワーアップを設定します。
settings-row-effects = エフェクト
settings-row-ffz-effects = FFZ エフェクト
settings-desc-applies-frankerfacez-modifiers-wide-flips-f76f = FFZ と同様に、直前のエモートへ FrankerFaceZ のモディファイア（横長、反転、レインボー、揺れ）を適用します。
settings-desc-off-shows-modifier-emotes-as-573b = オフにするとモディファイアエモートを通常の重ね合わせエモートとして表示します。
settings-row-modifiers = モディファイア
settings-row-betterttv-modifiers = BetterTTV モディファイア
settings-desc-applies-betterttv-modifiers-w-wide-0230 = BetterTTV と同様に、直後のエモートへ BetterTTV のモディファイア（w! 横長、h!・v! 反転、c! カースド、p! パーティー、s! 揺れ）を適用します。
settings-desc-off-shows-the-modifiers-as-ca1e = オフにするとモディファイアを通常のエモートとして表示します。
settings-desc-draws-the-last-emote-of-459d = 「エモートを巨大化」パワーアップが使われたメッセージの末尾エモートを、Twitch と同じくメッセージの下に4倍サイズで表示します。
settings-desc-off-shows-the-emote-inline-ed61 = オフにすると通常サイズで本文内に表示します。「表示位置」でメッセージ下の左・中央・右に置くか、通常サイズで本文内に残すか選べます。
settings-row-duplicate-sends = 同じメッセージの連続送信
settings-desc-lets-you-send-the-same-be30 = 目に見えない文字を末尾に付けて、Twitch に弾かれずに同じメッセージを連続送信できるようにします。
settings-desc-twitch-normally-blocks-identical-messages-e7d3 = 通常 Twitch は同じ内容の連続投稿をブロックします。エモートを連打したいときに便利です。
settings-row-ctrl-enter = Ctrl+Enter
settings-desc-sends-the-message-and-keeps-2afa = メッセージを送信したあとも入力欄の文字を残し、そのままもう一度すぐ送れるようにします。
settings-desc-plain-enter-still-sends-and-d1b6 = 通常の Enter キーではこれまで通り送信後に入力欄がクリアされます。
settings-row-spellcheck = スペルチェック
settings-desc-underlines-misspelled-words-as-you-1143 = 入力中のスペルミスに下線を引き、タップすると修正候補を表示します。
settings-desc-underlines-misspelled-words-as-you-d930 = 入力中のスペルミスに下線を引き、右クリックで修正候補を表示します。エモート、ユーザー名、コマンド、リンクは対象外です。
settings-desc-dictionary-holds-the-words-you-2518 = 「辞書」にはチャットで「辞書に追加」して登録した単語が入ります。誤って登録した単語はここから削除できます。
settings-row-chat-modes = チャットモード
settings-desc-shows-when-a-channel-limits-59c0 = エモート限定やスローモードなど、チャンネルでチャット制限がかかっているときに表示します。
settings-desc-tells-you-when-a-channels-be70 = フォロワー限定、サブスクライバー限定、スローモードなど、チャンネルの制限で発言できないときに案内を表示します。
settings-desc-while-a-mode-stops-you-07cb = チャット制限によって発言できない間、入力欄の「メッセージを送信」の代わりに制限名と「フォローしてチャットに参加」「あと4分で発言できます」などの案内を表示します。モデレーターや条件を満たしたフォロワーなど制限対象外の場合は何も表示されません。有効な制限はすべてチャットメニューで確認できます。スローモード中は送信ボタンに次の発言までのカウントダウンが表示されます（Twitch・Kick 対応）。
settings-desc-when-it-limits-you-names-360c = 「制限がかかったとき」は発言できない間だけ入力欄に制限名と「フォローしてチャットに参加」「あと4分で発言できます」などの案内を表示し、対象外の場合は何も出しません。「常に」は制限がオンの間、入力欄の端に小さなチップを常時表示し、ホバーまたはタップですべての制限を確認できます。スローモード中は送信ボタンにカウントダウンが表示されます（Twitch・Kick 対応）。
settings-row-hide-placeholder = 入力案内テキストを隠す
settings-desc-leaves-the-message-box-empty-28f7 = メッセージ入力欄の案内テキストを消し、空のままにします。閲覧専用やサブスクライバー限定など対応が必要な制限案内は引き続き表示されます。
settings-row-match-chat-font-size = チャットの文字サイズに合わせる
settings-desc-scales-the-message-box-text-68f7 = 入力欄の文字サイズを 14px 固定にせず、チャットの文字サイズに合わせます。
settings-row-emote-preview-in-message-box = 入力欄のエモートプレビュー
settings-desc-shows-recognized-emotes-in-a-d878 = 入力中に認識されたエモートを入力欄の上のコンパクトな帯に表示し、送信前に正しく変換されるか確認できます。
settings-row-hide-emote-button = エモートボタンを隠す
settings-desc-removes-the-emote-button-from-310e = メッセージ入力欄の中からエモートボタンとエモートピッカーを外します。入力欄の上のエモート候補は引き続き表示されます。
settings-desc-removes-the-emote-button-from-cf89 = メッセージ入力欄の中からエモートボタンと、エモート・GIF・コマンドのメニューを外します。Tab 補完、: 検索、/ 入力は引き続き使えます。
settings-desc-the-emote-button-opens-one-e932 = エモートボタンからはメッセージに挿入できるすべてを1つのメニューで開けます（エモート、チャンネルが許可している場合は GIF、さらにこの場で使える全コマンドを例文クリックで入力できるコマンド一覧）。ボタンには現在チャットで最も使われているエモートが表示され、カーソルを合わせると背後の GIF とコマンドカードが覗きます。
settings-row-inbox-button = 受信箱ボタン
settings-desc-which-end-of-the-message-682d = メッセージバーのどちらの端に受信箱ボタンを置くか選びます。「右」にすると右手の親指で押しやすいようチャットメニューと位置を入れ替えます。
settings-row-wallet-balance = ウォレット残高
settings-desc-always-shows-your-balance-beside-f9a5 = 「常に」は入力欄のウォレットボタン横に残高を表示します。「非表示」はアイコンのみになり、開いたときに残高を確認できます。
settings-desc-always-shows-your-channel-points-d7ec = 「常に」は入力欄横のウォレットボタンにチャンネルポイントとビッツの残高を表示します。「非表示」にするとボタン自体が隠れますが、ボーナスチェストが届いたときは自動で再表示されます。
settings-desc-the-wallet-holds-what-you-e353 = ウォレットにはこのチャンネルで使えるチャンネルポイント報酬と、チアー対応チャンネルでのビッツがまとまっています。
settings-desc-the-wallet-holds-what-you-cf92 = ウォレットにはこのチャンネルで使えるチャンネルポイント報酬と、チアー対応チャンネルでのビッツがまとまっています。ボタンにカーソルを合わせると正確な残高を確認できます。
settings-row-emotes = エモート
settings-desc-suggest-matching-emotes-as-you-1a0e = 入力に合わせて一致するエモート候補を表示します。
settings-desc-press-tab-to-complete-the-79ca = Tab キーで入力中のエモートをカルーセルまたはリスト形式で補完します。
settings-desc-opacity-is-how-bright-the-75be = 不透明度は「標準」および全面塗りつぶしスタイルでの行背景の濃さです。20% が従来の見た目です。
settings-desc-hover-expand-compact-only-opens-546f = 「ホバーで展開」（コンパクト時のみ）は、カーソルを乗せている間だけサイドバーを完全に展開し、外すと元に戻します。
settings-desc-ban-on-a-user-card-585a = ユーザーカードの BAN は2回目のタップを待つため、誤操作で BAN することがありません。スワイプはすでに長押し確認が入ります。
settings-desc-the-buttons-on-a-user-03e2 = モデレーター権限のあるチャンネルでユーザーカードに表示されるボタンです。BAN と（サインイン権限がある場合の）警告は常にタイムアウト時間ボタンの後ろに並びます。
settings-desc-ban-waits-for-a-second-79ca = BAN 時に2回目の操作を確認し、誤爆を防ぎます。ユーザーカード、ホバーボタン、行内ボタン、B キーに適用されます（スライダーでの BAN 選択は意図的操作のため対象外）。
settings-row-gift-sub-preview = サブスクギフトプレビュー
settings-desc-development-builds-only-shows-the-4c73 = 開発ビルド限定です。Twitch フィードに実際のサブスクギフトがある場合、それを使ってプレビュー行を表示します。
settings-row-reward-preview = 報酬プレビュー
settings-desc-development-builds-only-shows-the-f11c = 開発ビルド限定です。Twitch フィードにある最新の実際のバッジまたは Drop 報酬を表示します。
settings-row-target-latency = 目標遅延
settings-desc-what-discover-and-kick-browse-350f = 「見つける」と Kick の一覧に表示する内容を設定します。
settings-desc-where-streamnook-looks-for-plugins-a4c1 = StreamNook がインストール可能なプラグインを探す取得元です。StreamNook はコミュニティ提供元の内容を審査・ホストしていないため、信頼できるソースのみ追加してください。
settings-desc-how-wide-the-overlay-is-0df7 = オーバーレイの幅です。狭いほど長いメッセージが早めに折り返されます。
settings-desc-transparent-lets-your-scene-show-2a16 = 「透過」は配信シーンを透かして表示し、「塗りつぶし」はチャットの背面にパネルを描画します。
settings-desc-behind-badges-in-each-badges-b8c1 = 各バッジの形に沿って背後に影を付けます。
settings-desc-how-far-the-shadow-spreads-e213 = 影の広がり具合です。0 にするとオフになります。
settings-desc-how-big-gifs-draw-on-9256 = オーバーレイ上に描画する GIF の大きさです。
settings-desc-how-tall-uploaded-pictures-draw-f733 = オーバーレイ上に描画するアップロード画像の高さです。
settings-desc-badges-the-platform-sends-subscriber-8ffe = サブスクライバー、モデレーター、VIP などプラットフォームが送信するバッジです。
settings-desc-colored-and-animated-username-gradients-52f4 = 色付きやアニメーション付きのユーザー名グラデーションを表示します。
settings-desc-a-members-animated-wash-behind-47b2 = メンバーのメッセージ背面に表示されるアニメーション背景です。
settings-desc-separate-from-event-styles-and-20b6 = イベントスタイルやオーバーレイの背景とは別個に適用されます。
settings-desc-a-faint-tint-inside-the-65ae = 枠線の内側に淡い背景色を付けます。
settings-desc-plays-on-the-border-when-56f4 = メッセージが届いたときに枠線上で再生されます。
settings-desc-keep-the-animation-going-while-61fd = メッセージが表示されている間、アニメーションを続けます。
settings-desc-show-a-bits-cheer-inline-e185 = ビッツのチアーを通常メッセージのようにインライン表示するか、サブスクやレイドのようなイベントカードで表示するか選びます。
settings-desc-show-when-an-emote-is-36e8 = 自分の 7TV セットでエモートが追加・削除・リネームされたときに表示します。
settings-desc-each-change-shows-who-made-e8f4 = 各変更には変更者とエモートが、他のイベントと同じスタイルで表示されます。
settings-desc-a-subtle-tint-a-thin-5828 = 控えめな薄塗り、プラットフォーム色の細いリング、または StreamNook グラデーションから選べます。
settings-desc-every-style-shows-the-senders-844f = どのスタイルでも送信者のバッジとペイント名は表示されます。
settings-desc-a-nearly-transparent-tint-inside-a614 = 枠線の色に合わせた、ごく薄い背景色をリングの内側に付けます。
settings-desc-plays-on-the-ring-when-dd8d = イベントが届いたときにリング上で再生されます。
settings-desc-keep-the-animation-going-while-b606 = イベントが表示されている間、アニメーションを続けます。
settings-desc-custom-event-text-your-own-e60a = イベントごとのカスタム文章です。トークンを使って詳細を差し込めます。
settings-desc-leave-one-blank-to-keep-9c99 = 空欄にするとプラットフォーム標準の文言が使われます。トークンをクリックするとカーソル位置に挿入でき、全一覧から参照可能な項目を確認できます。
settings-desc-which-events-show-set-per-b928 = 表示するイベントをプラットフォームごとに設定します。各プラットフォームで個別にフィルターされます。
settings-desc-turn-a-type-off-and-5359 = 種類をオフにすると、そのプラットフォームの該当イベントはオーバーレイに送られなくなります。他のプラットフォームには影響しません。
settings-desc-add-sources-and-this-narrows-2a3d = ソースを追加すると、ここで選んだプラットフォームだけに絞り込まれます。種類をオフにするとそのプラットフォームの分だけが非表示になります。
settings-desc-full-dimmed-row-background-plus-1dd7 = 行全体を暗く塗りつぶし、左端にカラー線を表示します。
settings-desc-even-out-loud-and-quiet-2f4f = 音量の大小を均一にし、100% 超えの音量アップで起きる耳障りな音割れを防ぎながら、元の配信より少し大きく鳴らします。
settings-desc-the-song-command-and-the-6cdb = /song コマンドやプレーヤーの音符ボタンで配信を数秒間聴き取り、曲名を識別します。
settings-desc-away-reply-974b = 離席時の自動返信
settings-desc-answers-people-who-mention-you-e72d = この端末で離席中の間、メンションしてきた相手に自動で返信します
settings-desc-when-someone-mentions-you-or-31f4 = 離席中、開いているチャットで誰かがメンションまたは返信したとき: 返信する
settings-desc-welcome-first-timers-9e36 = 初見さんへのあいさつ
settings-desc-says-hello-to-someones-first-f397 = 配信中、チャットで初めて発言した人にあいさつします
settings-desc-when-someone-chats-for-the-f9aa = 配信中、自分のチャンネルで誰かが初めてチャットしたとき: 返信する
settings-desc-raid-thanks-969a = レイドへのお礼
settings-desc-thanks-a-raider-and-welcomes-0de3 = レイドしてくれた配信者にお礼を伝え、視聴者を歓迎します
settings-desc-on-a-raid-in-your-f97c = 自分のチャンネルにレイドが来たとき: メッセージを送信
settings-desc-sub-and-gift-thanks-4c97 = サブスク・ギフトへのお礼
settings-desc-thanks-new-subs-resubs-and-98a0 = 新規サブスク、継続サブスク、サブスクギフトにお礼を伝えます
settings-desc-on-a-new-sub-a-0103 = 自分のチャンネルで新規サブスク・継続・ギフト・まとめギフトがあったとき: メッセージを送信
settings-desc-badge-news-174f = 新着バッジのお知らせ
settings-desc-posts-each-new-twitch-badge-700f = 配信中、新しい Twitch バッジをチャットに投稿します
settings-desc-when-a-new-twitch-badge-6bad = 配信中、自分のチャンネルで新しい Twitch バッジが発表または獲得可能になったとき: メッセージを送信
settings-desc-friend-goes-live-77a1 = フレンドの配信開始
settings-desc-shows-you-a-card-when-676e = 指定したチャンネルが配信を始めるとカードでお知らせします。通常の配信開始通知もこれまで通り表示されます
settings-desc-when-a-channel-you-pick-ea07 = 指定したチャンネルが配信を開始したとき: 通知する
settings-row-subscribe-gift = サブスク / ギフト
settings-row-create-clip = クリップを作成
settings-row-share = 共有
settings-row-clips-vods = クリップと VOD
settings-row-add-to-multinook = MultiNook に追加
settings-row-refresh = 更新
settings-row-close-stream = 配信を閉じる
theme-cat-signature = シグネチャー
theme-cat-signature-desc = StreamNook オリジナルテーマ
theme-cat-universal = 定番
theme-cat-universal-desc = 世界中で人気の3大テーマ
theme-cat-modern = モダン・落ち着いた雰囲気
theme-cat-modern-desc = 雰囲気のあるムーディーな配色
theme-cat-classic = クラシック
theme-cat-classic-desc = 端正で機能的な配色
theme-cat-cozy = コージー・パステル
theme-cat-cozy-desc = やわらかく心地よい配色
theme-desc-winters-glass = 氷のようなブルーのアクセントが映える涼やかなすりガラス調。Winters が形作った StreamNook 原点のデザインです。
theme-desc-antidepressants-tactical = オリーブグリーン、タン、温かみのあるブラウンを組み合わせたミリタリー調。無骨で落ち着いた配色で、Antidepressant へのオマージュです。
theme-desc-prince0fdubai-oled = OLED 画面向けの純黒ベースに、好みのアクセントカラーを合わせられます。prince0fdubai へのオマージュです。
theme-desc-prism = 黒に近い背景にアイボリーの文字、あえて色を削ぎ落としたデザイン。ダイアログの隅に滲む光、フォーカス時の冷たい縁取り、カーソル下に走るシアンからアンバーの光の筋がガラスを彩ります。
theme-desc-nookmas = 降りしきる雪、常緑の松、明かりの灯る山小屋、プレゼントに、ヒイラギの赤と雪の白のアクセント、12月仕様のカーソルをあしらった等幅フォントのクリスマスイブテーマです。
theme-desc-dracula = ネオンピンク、グリーン、パープルが映える高コントラストなヴァンパイア調テーマです。
theme-desc-nord = 氷のようなブルーとフロスト調のアクセントを備えた、クールで端正な北欧テーマです。
theme-desc-gruvbox = ブラウン、グリーン、マスタードイエローを基調にした、レトロで温かみのあるアースカラーテーマです。
theme-desc-material-theme = 鮮やかなティール、パープル、アンバーが映える Google Material Design ベースのテーマです。
theme-desc-ayu-dark = 絶妙なコントラストと温かなオレンジのアクセントが美しい、ミニマルなテーマです。
theme-desc-night-owl = 深夜の作業に向けて細かく調整された、ブルーアクセントの目に優しいテーマです。
theme-desc-synthwave84 = ホットピンク、エレクトリックブルー、ネオングリーンが輝くサイバーパンク調テーマです。
theme-desc-rose-pine = パイン、フォーム、ゴールド、ローズを合わせた、上品でやわらかな有機的テーマです。
theme-desc-tokyo-night = 深いブルーと鮮やかなネオンアクセントが夜の都会を思わせるサイバーパンク調テーマです。
theme-desc-kanagawa = 「神奈川沖浪裏」に着想を得た、日本の伝統美を感じるテーマです。
theme-desc-github-dark = GitHub のインターフェースに着想を得た、すっきり端正なダークテーマです。
theme-desc-solarized-dark = 独自のティール背景と控えめなコントラストで精密に設計された定番テーマです。
theme-desc-monokai = 鮮やかなイエロー、ピンク、グリーンが映える、象徴的なコードエディタ配色です。
theme-desc-one-dark = Atom 発祥の、どんな場面でも使いやすいバランスの取れたダークテーマです。
theme-desc-solarized-sand = Solarized に着想を得て、ベージュとタンでまとめた温かな砂漠調テーマです。
theme-desc-catppuccin-mocha = フラミンゴやラベンダーなどのパステルアクセントが心地よい、やわらかく温かなテーマです。
theme-desc-catppuccin-latte = 層を感じるサーフェスと眩しさを抑えた優しいコントラストの、クリーミーなライトテーマです。
theme-desc-everforest = 苔むしたグリーンやセージなど、心が落ち着く自然由来のアースカラーテーマです。
settings-compact-preset-1080x608 = 1080p サブモニター
settings-compact-preset-1920x1080 = 4K モニター（コンパクト）
settings-compact-preset-1280x720 = 1440p モニター（コンパクト）
settings-compact-preset-1366x768 = ノート PC HD
settings-compact-preset-960x540 = 小さめコンパクト
settings-compact-preset-854x480 = ミニ
settings-player-controls-hint = 再生操作はすべてプレーヤー本体にあります。ここでは裏側の動作設定を行えます。
settings-theme-create = テーマを作成
settings-section-glassiness = 透過効果
settings-theme-solid = 不透明
settings-theme-frosted-glass = すりガラス
settings-theme-glassiness-desc = すべてのテーマに共通する透過度とすりガラスの強さです。100% が標準のガラス質感で、0% にすると透過とぼかしがすべて消えて完全なフラット表示になります。
settings-row-blur-behind-glass = ガラスの背面ぼかし
settings-row-blur-behind-glass-desc = ガラス越しに見える背景をぼかします。動作が重いと感じたらオフにしてください。
settings-section-font = フォント
settings-theme-your-themes = マイテーマ
settings-theme-your-creations = あなたが作成したテーマ
settings-theme-oled-glow-desc = 純黒の背景に映える発光カラー
settings-theme-custom-tip = 自分の環境に合わせてカスタムテーマを作成できます。
home-last-live = 最終配信: { $ago }
home-offline = オフライン
time-just-now = たった今
time-minutes-ago = { $count }分前
time-hours-ago = { $count }時間前
time-yesterday = 昨日
time-days-ago = { $count }日前
time-months-ago = { $count }か月前
time-years-ago = { $count }年前
platform-all = すべてのプラットフォーム
platform-live-count = { $count } 件ライブ中
platform-followed-live = フォロー中 { $count } 件ライブ中
platform-sign-in-again = 再サインインが必要
platform-not-connected = 未接続
platform-connect = 接続
platform-watching-on = { $provider } で視聴中
settings-opt-light-300 = 細字 (300)
settings-opt-normal-400 = 標準 (400)
settings-opt-medium-500 = 中太 (500)
settings-opt-semi-bold-600 = やや太字 (600)
settings-opt-bold-700 = 太字 (700)
automations-tag-live = ライブ
automations-tag-test = テスト
automations-where-mobile = このスマホで StreamNook を開いている間、ルールが動作します。
automations-where-mac-menu-bar = メニューバーからルールが動作し続けます。
automations-where-tray = システムトレイからルールが動作し続けます。
automations-where-open = StreamNook を開いている間、ルールが動作します。
automations-multi-device-note = 複数の端末で動作している場合、最初に検知した端末が応答します。
automations-limits-title = 上限とこの端末
automations-limits-spm = 1分あたり { $count } 件
automations-limits-whispers = 1日あたりウィスパー { $count } 件
automations-limits-other-channels = 他のチャンネルも対象
automations-limits-own-channels = 自分のチャンネルのみ
automations-limits-notes-on = チャットメモ オン
automations-limits-notes-off = チャットメモ オフ
automations-outage = 現在 StreamNook に接続できません。ルールは待機中です。
automations-busy = StreamNook が混み合っています。ルールは少し待機しています。
automations-run-opt-off = オフ
automations-run-opt-test = テスト
automations-run-opt-on = オン
automations-run-off-title = オートメーションはオフです
automations-run-test-title = オートメーションはテスト中です
automations-run-on-title = オートメーションはオンです
automations-run-off-desc = 何も実行されません。次にオンにするときのため、各ルールのスイッチ状態は保持されます。
automations-run-test-desc = ルールは実行予定の内容をアクティビティに記録するだけで、実際には何も送信しません。
automations-run-on-desc = 「ライブ」に設定されたルールは実際に動作します。「テスト」のルールはアクティビティへの記録のみ行います。
automations-kept-chats-one = ルールが監視のため 1 件のチャットを開いたままにしています。
automations-kept-chats-many = ルールが監視のため { $count } 件のチャットを開いたままにしています。
automations-away = 離席中
automations-away-for = { $span } 離席中
automations-away-desc = 「離席中のみ」に設定されたルールが代わりに応答します。/afk と /back コマンドも使えます。
automations-im-back = 戻りました
automations-away-message = 離席メッセージ
automations-away-default = すぐ戻ります
automations-set-away = 離席中にする
automations-new-reminder = 新しいリマインダー
automations-what-your-rules-did = ルールの実行履歴
automations-reminder-edit = リマインダーで編集
automations-reminder-turn-back-on = 再度オンにする
automations-reminder-turn-back-on-help = 再びリマインダーとして投稿します
automations-reminder-make-rule = ルールにする
automations-reminder-make-rule-help = テストモードの新しいルールを作成し、このリマインダーはオフにします
automations-reminder-now-a-rule = ルールに変換済み
automations-reminder-not-posted = 未投稿
automations-reminder-last-posted = 最終投稿: { $ago }
automations-reminder-open-rule = ルールを開く
automations-reminders-empty = リマインダーはまだありません。「新しいリマインダー」から追加するか、チャットで /remind と入力してください。
automations-rule-move-up = 上へ移動
automations-rule-move-down = 下へ移動
automations-rule-duplicate = 複製
automations-rule-delete = 削除
automations-rule-keep = そのまま残す
automations-rule-untitled = 無題のルール
automations-rule-newer-version = 新しいバージョンの StreamNook で作成されました。編集するにはアップデートしてください。
automations-rules-loading = ルールを読み込み中
automations-rules-empty = ルールはまだありません。テンプレートから始めるか、「新しいルール」から作成してください。
automations-rules-signin = ルールを作成するには Twitch でサインインしてください。
automations-templates = テンプレート
automations-new-rule = 新しいルール
automations-templates-loading = テンプレートを読み込み中
automations-adding = 追加中
automations-add = 追加
automations-templates-note = テンプレートは動作を先に確認できるよう、テストモードで追加されます。
automations-activity-reminder-tag = リマインダー
automations-activity-empty-all = まだ履歴はありません。ルールが実行されたとき、またはテストで実行対象になったときにここへ表示されます。
automations-activity-empty-acted = 実行されたルールはまだありません。
automations-activity-empty-test = テスト結果はまだありません。
automations-activity-empty-skipped = スキップされた項目はありません。
automations-activity-today = 今日
automations-activity-earlier = それ以前
automations-activity-show-all = すべてのアクティビティを表示
automations-activity-show-older = 古い履歴を表示
automations-activity-clear-all = アクティビティをすべてクリア
automations-activity-keep-it = そのまま残す
automations-activity-clear = クリア
automations-activity-filter-all = すべて
automations-activity-filter-acted = 実行済み
automations-activity-filter-test = テスト
automations-activity-filter-skipped = スキップ済み
automations-tab-activity = アクティビティ
automations-tab-try = メッセージをテスト
automations-activity-show = 表示
automations-time-just-now = たった今
automations-time-min-ago = { $count }分前
automations-time-h-ago = { $count }時間前
automations-time-yesterday = 昨日
automations-time-days-ago = { $count }日前
automations-span-under-min = 1分未満
automations-span-one-min = 1分
automations-span-mins = { $count }分
automations-span-one-hour = 1時間
automations-span-hours = { $count }時間
automations-not-acted-yet = まだ実行されていません
automations-acted-once = 1回実行（最終: { $ago }）
automations-acted-many = { $count }回実行（最終: { $ago }）
settings-desc-removes-ads-before-the-video-b51e = 動画の再生前に広告を取り除くため、配信はライブより数秒遅れます。
home-offline-chat = チャット
home-offline-vod = VOD
home-offline-vod-tip = 最新の配信を見る
home-offline-profile = プロフィール
home-offline-chat-aria = { $user }のチャットを開く
home-offline-chat-streak-aria = { $user }のチャットを開く、{ $count }配信連続視聴
home-offline-vod-aria = { $user }の最新の配信を見る
home-offline-profile-aria = { $user }のプロフィールを見る
viewers-count = 視聴者{ $count }人
viewers-live-aria = ライブ配信中、視聴者{ $count }人
viewers-watching-now = 現在の視聴者
viewers-together = { $total }人が一緒に視聴中
viewers-together-here = { $total }人が一緒に視聴中（ここに{ $here }人）
chat-viewers-back = チャットに戻る
chat-viewers-see-who = 視聴者を見る
chat-viewers-see-who-detail = { $detail } · 視聴者を見る
chat-viewers-list = 視聴者リスト
chat-viewers-list-detail = 視聴者リスト（{ $detail }）
chat-toast-signin-send = チャットにメッセージを送るには Twitch にサインインしてください。
chat-toast-profile-loading = 送信されませんでした: Twitch のプロフィールを読み込み中です。
chat-signin-twitch-to-chat = Twitch にサインインしてチャット
chat-reply-placeholder = #{ $channel } で @{ $user } に返信...
chat-reply-to = { $name } に返信
chat-reply-replying-to = 返信先
chat-reply-on = 送信先
chat-reply-cancel = 返信をやめる
chat-reply-you = あなた
chat-reply-removed = 削除されたメッセージ
chat-reply-open = { $name } のメッセージを表示
chat-reply-view-conversation = 会話を見る
chat-thread-heading = 会話
chat-thread-count = { $count } 件のメッセージ
chat-thread-title = 会話 · { $count } 件のメッセージ
chat-thread-reply = 返信
chat-thread-close = 会話を閉じる
chat-thread-jump = { $name }: { $text }。チャットでこのメッセージを表示します
chat-thread-left-chat-tag = チャットに残っていません
chat-thread-left-chat = このメッセージはもうチャットにありません
chat-thread-earlier-message = 以前のメッセージ
chat-hint-message-short = メッセージ
chat-hint-slash = / でコマンドを入力
chat-hint-slash-short = / を入力
chat-hint-gif = GIF を検索
chat-hint-gif-short = GIF を探す
chat-dock-pin = メッセージをピン留め
chat-dock-unpin = ピン留めを外す
chat-dock-pinned = メッセージをピン留めしました
chat-dock-unpinned = ピン留めを外しました
chat-dock-pin-failed = メッセージをピン留めできませんでした
chat-dock-unpin-failed = ピン留めを外せませんでした
chat-dock-translate = メッセージを翻訳
chat-dock-show-original = 原文を表示
chat-dock-show-translation = 翻訳を表示
chat-dock-copy-to-box = 入力欄にコピー
chat-dock-copy-to-box-tip = 入力欄にコピー (クリップボードはそのまま)
chat-dock-copy = クリップボードにコピー
chat-dock-copied = メッセージをクリップボードにコピーしました
chat-dock-copy-failed = クリップボードにアクセスできませんでした
chat-dock-reply = 返信
chat-dock-reply-hint = またはメッセージを右クリック
chat-mod-ban = { $name } を BAN
chat-mod-ban-tip = { $name } を BAN。Shift + クリックで理由を追加。
chat-mod-ban-confirm = もう一度押すと { $name } を BAN します
chat-mod-alt-reason = Alt + クリックで理由を選択。
chat-mod-delete = このメッセージを削除
chat-mod-timeout-for = { $length } タイムアウト
chat-mod-timeout-user = { $name } を { $length } タイムアウト
chat-mod-timeout-tip = { $name } を { $length } タイムアウト。Shift + クリックで理由を追加。
chat-mod-close-lengths = 時間の選択を閉じる
chat-mod-other-lengths = ほかのタイムアウト時間
mod-step-delete = 削除
mod-step-ban = BAN
mod-length-invalid = 45m、2h、3d のように 14 日以内の時間を入力してください。
mod-confirm-ban = { $seconds } 秒以内にもう一度押すと { $name } を BAN します
mod-confirm-hide = { $seconds } 秒以内にもう一度押すと { $name } をチャットから非表示にします
mod-someone = そのユーザー
mod-done-timeout = { $name } を { $length } タイムアウトしました
mod-done-ban = { $name } を BAN しました
mod-done-hide = { $name } をチャットから非表示にしました
mod-done-untimeout = { $name } のタイムアウトを解除しました
mod-done-unhide = { $name } は再びチャットできます
mod-done-unban = { $name } の BAN を解除しました
mod-done-delete = メッセージを削除しました
mod-done-delete-from = { $name } のメッセージを削除しました
mod-done-warn = { $name } に警告しました
mod-warn-needs-reason = 警告には相手に表示される理由が必要です
mod-warn-twitch-only = 警告は Twitch の機能です
mod-undo = 元に戻す
settings-preview-replay = もう一度再生
settings-preview-replay-label = プレビューをもう一度再生
chat-not-sent = 送信されませんでした: { $why }
chat-why-profile-loading = Twitch のプロフィールを読み込み中です
chat-why-signin-send = メッセージを送るには Twitch にサインインしてください
chat-why-not-connected = チャットに接続されていません
chat-why-refused = ルームに拒否されました
chat-retry = 再試行
chat-discard = 破棄
palette-chatter-seen = @{ $user } · 現在のチャットで確認
browse-categories-retry = これ以上カテゴリーを読み込めませんでした · タップして再試行
browse-categories-capped = 上位{ $count }件のカテゴリーを表示中 · 他は検索で探せます
ad-free-note-turbo = Turbo の登録、またはチャンネルのサブスクがあれば、Twitch 自体ですでに広告なしで、最高画質も選べます。その配信ではリレーを使いません。
ad-free-note-latency = オンの間は、ライブより数秒遅れて再生されます。広告は映像が届く前に公開リレーで取り除かれるため、低遅延はオフのままになります。
settings-section-good-to-know = 知っておくと便利
settings-row-stream-bar-latency-pill = 配信バーの遅延表示
settings-row-stream-bar-latency-pill-desc = プレーヤーバーの LIVE ボタンの横に、状態つきでライブの遅延を表示し、クリックでライブに戻れます。ライブ遅延、遅延の表示、配信バーの統計。
settings-desc-shows-live-latency-right-next-384d = プレーヤーバーの LIVE ボタンのすぐ横にライブの遅延を表示します。クリックでライブに戻り、Shift+クリックまたは右クリックで統計の表示を切り替えます。
emote-prefetch-scan = フォローをスキャン
emote-prefetch-scanning = フォローをスキャン中…
emote-prefetch-channels-progress = { $done } / { $total } チャンネル
emote-prefetch-emotes-found = エモート{ $count }個を検出
emote-prefetch-all-cached = { $channels }チャンネルのエモート{ $emotes }個はすべてキャッシュ済みです。
emote-prefetch-plan = ダウンロード対象のエモート{ $count }個（約{ $size }、{ $channels }チャンネル分）。{ $cached }個はキャッシュ済み。
emote-prefetch-download = エモート{ $count }個をダウンロード
emote-prefetch-rescan = 再スキャン
emote-prefetch-downloading = エモートをダウンロード中…
emote-prefetch-stop = 停止
emote-prefetch-failed = { $count }個失敗
emote-prefetch-finished-errors = エラーありで完了しました。
emote-prefetch-complete = 先読みが完了しました。
emote-prefetch-stopped = 停止しました。
emote-prefetch-result-downloaded = エモート{ $count }個をダウンロード
emote-prefetch-result-cached = { $count }個はキャッシュ済み
emote-prefetch-scan-again = もう一度スキャン

legendary-tier-uncommon = アンコモン
legendary-tier-rare = レア
legendary-tier-epic = エピック
legendary-tier-divine = ディバイン
chat-legendary-share = { $name } がエモートチェストを開けました
emote-picker-section-legendary = レジェンダリーエモート
emote-picker-section-global = グローバルエモート
emote-picker-section-bits = ビッツエモート
emote-picker-section-follower = フォロワーエモート
emote-picker-section-channel-points = チャンネルポイントエモート
emote-picker-section-channel = チャンネル { $id }
emote-picker-section-personal = パーソナル
emote-picker-section-standard = 標準
emote-picker-section-wide = ワイド
emote-picker-section-ultra-wide = ウルトラワイド
emote-picker-section-most-used = よく使う
emote-picker-section-recent = 最近使った
emote-search-placeholder = エモートを検索…
emote-search-placeholder-gifs = GIFを検索…
emote-list-hint-move = 移動
emote-list-hint-insert = 挿入
emote-list-hint-close = 閉じる
emote-menu-emotes = エモート
emote-menu-images = 画像
emote-menu-commands = コマンド
emote-menu-switch-label = 挿入
emote-menu-gifs-tier-hint = GIF（ティア2またはティア3のサブスクライバー）
emote-menu-unlisted = 非公開
emote-menu-zero-width = 幅ゼロ
emote-menu-modifier-next = 修飾エモート：次のエモートに適用
emote-menu-modifier-previous = 修飾エモート：前のエモートに適用
emote-menu-ffz-effect = FFZサブスクライバー効果
emote-menu-ffz-effect-locked = FFZサブスクライバー効果：ロック中
emote-menu-replaced-by = 代わりにあなたの個人用 { $name } が表示されます
emote-menu-favorite-add = お気に入りに追加
emote-menu-favorite-remove = お気に入りから削除
emote-menu-toast-favorite-added = { $name } をお気に入りに追加しました
emote-menu-toast-favorite-removed = { $name } をお気に入りから削除しました
emote-menu-toast-favorite-failed = お気に入りを更新できませんでした
emote-menu-group-channel-emoji = チャンネルの絵文字
emote-menu-group-youtube-emoji = YouTubeの絵文字
emote-menu-searching = 検索中…
emote-menu-no-emoji-for = 「{ $query }」に一致する絵文字はありません
emote-menu-no-emotes-for = 「{ $query }」に一致するエモートはありません
emote-menu-show-from-every-tab = すべてのタブから{ $count }件を表示
emote-menu-showing-best = { $total }件中、上位{ $shown }件を表示しています。入力を続けると絞り込めます。
emote-menu-emoji = 絵文字
emote-menu-show-all-emoji = 絵文字{ $count }件をすべて表示
emote-menu-stop-filtering = チャットからの絞り込みを解除
emote-menu-pop-out = ポップアウト
emote-menu-pop-out-label = エモートメニューをポップアウト
emote-menu-manage-7tv = 7TVエモートを管理
emote-menu-tab-all = すべて
emote-menu-tab-all-tip = すべて（{ $count }）
emote-menu-tab-recent = 最近
emote-menu-tab-recent-tip = 最近（{ $count }）
emote-menu-tab-favorites-tip = お気に入り（{ $count }）
emote-menu-tab-youtube-signin = YouTube（サインインするとこのチャンネルの絵文字を読み込めます）
emote-menu-gifs-locked = ティア2とティア3のサブスクライバーは、このチャンネルでGIFを投稿できます。
emote-menu-gifs-others-show = 他の人が投稿したGIFは、あなたのチャットにも表示されます。
emote-menu-gifs-failed = GIFを読み込めませんでした。
emote-menu-gifs-retry = 再試行
emote-menu-gifs-loading = GIFを読み込み中…
emote-menu-gifs-empty = GIFが見つかりません
emote-menu-gifs-sending = 送信中…
emote-menu-gifs-send-failed = そのGIFを送信できませんでした。
emote-menu-gifs-powered-by = Powered by GIPHY。GIFを選ぶと、そのままチャットに投稿されます。
emote-menu-emoji-loading = 絵文字を読み込み中…
emote-menu-emoji-empty = 絵文字が見つかりません
emote-menu-emotes-loading = エモートを読み込み中…
emote-menu-emotes-empty = エモートが見つかりません
emote-menu-recent-empty-title = 最近使ったエモートはまだありません
emote-menu-recent-empty-body = チャットで送ったエモートがここに表示されます。
emote-menu-favorites-empty-title = お気に入りはまだありません
emote-menu-favorites-empty-body-phone = お気に入りのエモートがここに表示されます。
emote-menu-favorites-empty-body-desktop = エモートにカーソルを合わせて星をクリックすると、ここに保存されます。
emote-menu-youtube-connect = YouTubeアカウントを連携すると、このチャンネルの絵文字が表示されます。それまでは、チャットに投稿された絵文字のみ表示されます。
emote-menu-list-carousel = カルーセル
emote-menu-list-carousel-tip = Tabキーでカルーセルを開くようにする
emote-menu-list-loading = エモートを読み込み中です
emote-menu-list-no-match = 「{ $query }」に一致するエモートはありません
emote-menu-list-none-yet = ここにはまだエモートがありません
emote-menu-list-count = { $total }件中{ $shown }件
emote-menu-list-narrow = 入力を続けるとリストを絞り込めます
emote-menu-ac-user = ユーザー
emote-menu-ac-cycle = 切り替え
emote-menu-ac-list = リスト
emote-menu-ac-list-tip = Tabキーでエモートリストを開くようにする
emote-menu-gifs-send-unavailable = GIFを送信できませんでした。少し待ってからもう一度お試しください。
emote-menu-gifs-send-integrity = Twitchのセキュリティチェックに通らなかったため、GIFは送信されませんでした。少し待ってからもう一度お試しください。
emote-menu-gifs-send-cooldown = 少し待ってください。あと{ $seconds }秒で次のGIFを送信できます。
emote-menu-emoji-smileys = スマイリー
emote-menu-emoji-people = 人
emote-menu-emoji-animals = 動物
emote-menu-emoji-food = 食べ物
emote-menu-emoji-travel = 旅行
emote-menu-emoji-activities = アクティビティ
emote-menu-emoji-objects = オブジェクト
emote-menu-emoji-symbols = 記号
emote-menu-emoji-flags = 旗
emote-menu-strip-hint = スワイプして、タップで使用
emote-menu-strip-chatter = チャット参加者
emote-kind-sub = サブスクエモート
emote-kind-follower = フォロワーエモート
emote-kind-bits = ビッツエモート
emote-kind-channel-points = チャンネルポイントエモート
emote-kind-hype-train = ハイプトレインエモート
emote-kind-prime = Prime エモート
emote-kind-turbo = Turbo エモート
emote-kind-global = グローバルエモート
emote-kind-reward = 報酬エモート
emote-kind-legendary = レジェンダリーエモート
emote-kind-legendary-tier = レジェンダリーエモート · { $tier }
emote-kind-personal = パーソナルエモート
emote-kind-channel = チャンネルエモート
emote-card-kind-sub = { $provider } のサブスクエモート
emote-card-kind-follower = { $provider } のフォロワーエモート
emote-card-kind-bits = { $provider } のビッツエモート
emote-card-kind-channel-points = { $provider } のチャンネルポイントエモート
emote-card-kind-hype-train = { $provider } のハイプトレインエモート
emote-card-kind-prime = { $provider } の Prime エモート
emote-card-kind-turbo = { $provider } の Turbo エモート
emote-card-kind-global = { $provider } のグローバルエモート
emote-card-kind-reward = { $provider } の報酬エモート
emote-card-kind-legendary = { $provider } のレジェンダリーエモート
emote-card-kind-legendary-tier = { $provider } のレジェンダリーエモート · { $tier }
emote-card-kind-personal = { $provider } のパーソナルエモート
emote-card-kind-channel = { $provider } のチャンネルエモート
emote-card-alias-of = { $name } の別名 · { $kind }
emote-card-open-on = { $site } で開く
emote-card-profile = { $site } のプロフィール
emote-card-nobody-listed = { $site } にはこのエモートの作者が載っていません。
emote-card-role-artist = 作画
emote-card-role-uploader = 追加した人
emote-card-role-channel = チャンネル
emote-hover-art-by = 作画: { $name }
emote-hover-from = { $name } のエモート
emote-hover-added-by = { $name } が追加
emote-hover-by = { $name } が追加
emote-hover-alias = { $name } の別名
chat-event-category-subscription = サブスク
chat-event-category-gift = ギフト
chat-event-category-raid = レイド
chat-event-category-cheer = ビッツと Super Chat
chat-event-category-milestone = マイルストーン
chat-event-category-redemption = チャンネルポイント
chat-event-category-follow = フォロー
chat-event-category-announcement = お知らせ
chat-event-category-legendary = エモートチェスト
chat-event-category-twitch-cheer = ビッツ
chat-event-category-youtube-cheer = Super Chat
chat-event-category-tiktok-cheer = コイン

# Common words shared by every screen (buttons and short labels)
common-remove = 削除
common-try-again = もう一度試す
common-retry = 再試行
common-add = 追加
common-dismiss = 閉じる
common-back = 戻る
common-delete = 削除
common-copy = コピー
common-copied = コピーしました
common-copy-link = リンクをコピー
common-share = 共有
common-connect = 接続
common-disconnect = 接続を解除
common-clear = クリア
common-clear-all = すべてクリア
common-clear-search = 検索をクリア
common-none = なし
common-show = 表示
common-hide = 非表示
common-preview = プレビュー
common-undo = 元に戻す
common-move-up = 上へ移動
common-move-down = 下へ移動
common-custom = カスタム
common-default = デフォルト
common-loading = 読み込み中…
common-edit = 編集
common-search = 検索
common-stop = 停止
common-reset = リセット
common-open = 開く
common-change = 変更
common-done = 完了
common-apply = 適用
common-confirm = 確認
common-turn-on = オンにする
common-turn-off = オフにする
common-on = オン
common-off = オフ
common-next = 次へ
common-skip = スキップ
common-more = その他
common-learn-more = 詳しく見る
common-settings = 設定
common-sign-in = サインイン
common-sign-out = サインアウト
common-all = すべて
common-favorite = お気に入り
common-unknown-error = 問題が発生しました
common-saved = 保存しました
common-archive = アーカイブ
common-refresh = 更新
common-watch = 視聴
common-more-options = その他のオプション

# Root components: About, badges, changelog, channel points, chat clients
about-widget-title = { $name }について
about-widget-tagline = Twitch、Kick、YouTubeに対応した、モダンな配信コンパニオン。
about-widget-made-by = 制作: <author>Winters</author> <heart>♥</heart>
about-widget-thanks = 感謝と愛を込めて
about-widget-streamdatabase-tip = StreamDatabase: 視聴者向けのバッジ、エモートなど
about-widget-built-with = 使用技術
about-widget-other-devices = ほかのデバイスでも使えます
about-widget-version = { $platform } · バージョン { $version }
about-widget-github-tip = GitHubで見る
audio-boost-faders-title = 音量ブースト
audio-boost-faders-reset = 初期設定に戻す
badge-detail-overlay-loading = バッジを読み込み中
badge-detail-overlay-badge-link = バッジのリンク
badge-detail-overlay-kind = Twitchチャットバッジ
badge-detail-overlay-back = バッジに戻る
badge-detail-overlay-available-now = 入手可能
badge-detail-overlay-coming-soon = まもなく登場
badge-detail-overlay-view-image = { $size }pxの画像を表示
badge-detail-overlay-how-to-earn = 入手方法
badge-detail-overlay-participating = 参加チャンネル
badge-detail-overlay-channel-count =
    { $count ->
       *[other] { $count }チャンネル
    }
badge-detail-overlay-see-live-subscribe = ライブ中のチャンネルを確認して、どれかをサブスクしましょう
badge-detail-overlay-see-live-watch = ライブ中のチャンネルを確認して視聴できます
badge-detail-overlay-drops-event = Dropsイベント
badge-detail-overlay-view-campaign = Dropsキャンペーンを見る
badge-detail-overlay-finding-category = カテゴリーを検索中…
badge-detail-overlay-all-tiers = すべてのティア
# { $when } is a date or a short time ago, for example "Oct 5, 2025"
badge-detail-overlay-added = 追加: { $when }
badge-detail-overlay-twitch-drops = Twitch Drops
badge-detail-overlay-technical = 技術情報
badge-detail-overlay-id = ID
badge-detail-overlay-version = バージョン
badge-detail-overlay-title = タイトル
badge-detail-overlay-click-action = クリック時の動作
badge-detail-overlay-click-url = クリック先URL
badge-detail-overlay-loading-more = バッジの追加情報を読み込み中...
badge-spotlight-owned = 所持済み
badge-spotlight-holders =
    { $count ->
       *[other] { $count }人が所持
    }
badge-spotlight-open-badges = バッジで開く
badge-spotlight-open-website = ウェブサイトを開く
badges-overlay-sort-newest = 新しい順
badges-overlay-sort-oldest = 古い順
badges-overlay-sort-most-used = 使用数が多い順
badges-overlay-sort-least-used = 使用数が少ない順
badges-overlay-sort-available = 入手可能
badges-overlay-sort-coming-soon = まもなく登場
badges-overlay-7tv-badges-failed = 7TVバッジを読み込めませんでした
badges-overlay-7tv-paints-failed = 7TVペイントを読み込めませんでした
badges-overlay-chat-clients-failed = チャットクライアントのバッジを読み込めませんでした
badges-overlay-load-failed = バッジを読み込めませんでした。もう一度お試しください。
badges-overlay-refresh-failed = バッジを更新できませんでした。もう一度お試しください。
badges-overlay-none-available = 現在入手できるバッジはありません。
badges-overlay-none-upcoming = 今後登場するバッジはまだ発表されていません。
badges-overlay-none-found = バッジが見つかりません
badges-overlay-tab-badges = バッジ
badges-overlay-tab-paints = ペイント
badges-overlay-tab-chat-clients = チャットクライアント
badges-overlay-sort = 並べ替え
badges-overlay-sort-badges = バッジを並べ替え
badges-overlay-checking = Twitchの新しいバッジを確認中
badges-overlay-checked-ago =
    { $count ->
       *[other] { $count }日前に確認済み。Twitchを再確認
    }
badges-overlay-check = Twitchで新しいバッジを確認
badges-overlay-search-paints = ペイントを検索
badges-overlay-search-badges = バッジを検索
badges-overlay-loading = バッジを読み込み中...
badges-overlay-loading-data = バッジのデータを読み込み中
badges-overlay-getting-new =
    { $count ->
       *[other] 新しいバッジを{ $count }個取得中
    }
badges-overlay-collected-tip = { $title }(収集済み!)
badges-overlay-loading-7tv-badges = 7TVバッジを読み込み中...
badges-overlay-no-7tv-badges = 7TVバッジが見つかりません
badges-overlay-sort-label = 並べ替え:
badges-overlay-newest-first = 新しい順
badges-overlay-oldest-first = 古い順
badges-overlay-a-z = 名前順
badges-overlay-badge-count =
    { $count ->
       *[other] { $count }個のバッジ
    }
badges-overlay-loading-7tv-paints = 7TVペイントを読み込み中...
badges-overlay-no-7tv-paints = 7TVペイントが見つかりません
badges-overlay-most-used = 使用数が多い順
badges-overlay-least-used = 使用数が少ない順
badges-overlay-filter-label = フィルター:
badges-overlay-animated = アニメーション
badges-overlay-static = 静止画
badges-overlay-paint-count =
    { $count ->
       *[other] { $count }個のペイント
    }
badges-overlay-community-identity = コミュニティIDバッジ
badges-overlay-community-identity-desc = 参加順で決まる永続的なランクで、ティアのラベルが付きます。チャットでバッジにカーソルを合わせるとランクが表示されます。他のメンバーにのみ表示されます。
badges-overlay-atmospheres = アトモスフィア
badges-overlay-collected = 収集済み
badges-overlay-loading-atmospheres = アトモスフィアを読み込み中...
badges-overlay-secret-tip = ひみつです。StreamNookを使い続けると、解放方法が見つかります。
badges-overlay-hidden-challenge = 隠しチャレンジ
badges-overlay-included-tip = StreamNookのサブスクリプションに含まれています。
badges-overlay-subscriber = サブスク
# { $name } is the accolade's name, for example "Founder"
badges-overlay-accolade = { $name }の称号
badges-overlay-subscribe = サブスク
badges-overlay-loading-bttv = BetterTTVバッジを読み込み中...
badges-overlay-no-bttv = BetterTTVバッジが見つかりません
badges-overlay-title-users =
    { $count ->
       *[other] { $title } · { $count }人
    }
badges-overlay-description = 説明
badges-overlay-added = 追加日
badges-overlay-animated-badge = アニメーションバッジ
badges-overlay-your-name = あなたの名前
badges-overlay-usage = 使用状況
badges-overlay-worn-by =
    { $count ->
       *[other] { $count }人が使用中
    }
badges-overlay-tags = タグ
badges-overlay-acquire-free = StreamNookのすべてのメンバーに無料
badges-overlay-acquire-contribution =
    { $count ->
       *[other] StreamNookのDiscordで報告したバグや要望のうち、実装されたものから{ $count }ポイントを獲得
    }
badges-overlay-acquire-subscription = 有効な月額サブスクリプションで付与されます
badges-overlay-acquire-donation = 1回限りの寄付で付与されます
badges-overlay-how-to-acquire = 入手方法
badges-overlay-your-progress = 進捗
badges-overlay-unequip = 外す
badges-overlay-equip = 装備する
badges-overlay-support = StreamNookを応援する
badges-overlay-have-of-collected = { $total }個中<num>{ $have }</num>個を収集済み
badges-overlay-have-of-owned = { $total }個中<num>{ $have }</num>個を所持
broadcast-timeline-label = 配信タイムライン
broadcast-timeline-live = ライブ
broadcast-timeline-left-here = ここまで視聴 · { $time }
changelog-overlay-load-failed = リリースノートを読み込めませんでした
changelog-overlay-stat-new = 新機能 <num>{ $count }</num>件
changelog-overlay-stat-fixed =
    { $count ->
       *[other] 修正 <num>{ $count }</num>件
    }
changelog-overlay-stat-people = <num>{ $count }</num>人のみなさんが形にしました
changelog-overlay-update-ready = StreamNook { $version } の準備ができました
changelog-overlay-current-version = 現在のバージョン: { $version }
changelog-overlay-behind =
    { $count ->
       *[other] 少なくとも{ $count }バージョン遅れ
    }
changelog-overlay-see-whats-in-it = 新機能を見る
changelog-overlay-starting = 開始中…
changelog-overlay-install = インストール
changelog-overlay-checking = 確認中…
changelog-overlay-no-notes = 利用できるリリースノートはありません
changelog-overlay-full = 更新履歴をすべて見る
changelog-overlay-up-to-date = 最新です
changelog-overlay-check = アップデートを確認
channel-about-reveal-back = 配信に戻る
channel-about-reveal-clips-vods = クリップと VOD
channel-about-reveal-about = 概要
channel-points-leaderboard-empty = チャンネルポイントのデータはまだありません
channel-points-leaderboard-empty-hint = 配信を見てポイントを貯めましょう
channel-points-leaderboard-title = チャンネルポイントランキング
channel-points-leaderboard-refresh-all = フォロー中のチャンネルをすべて更新
channel-points-leaderboard-watch = { $name }を視聴
# Short for "points" under a balance number
channel-points-leaderboard-pts = pt
channel-points-leaderboard-total-streamers = 配信者の合計
channel-points-leaderboard-total-points = ポイント合計
channel-points-menu-mod-bw = モノクロ
channel-points-menu-mod-bw-desc = グレースケール版
channel-points-menu-mod-hf = 反転
channel-points-menu-mod-hf-desc = 左右反転
channel-points-menu-mod-sg = サングラス
channel-points-menu-mod-sg-desc = かっこいいサングラス付き
channel-points-menu-mod-sq = つぶれた
channel-points-menu-mod-sq-desc = 縦につぶれた
channel-points-menu-mod-tk = 考え中
channel-points-menu-mod-tk-desc = 考える手つき
channel-points-menu-mod-cv = 呪われた
channel-points-menu-mod-cv-desc = 不気味な歪み
channel-points-menu-load-failed = 報酬を読み込めませんでした
# Label on a reward that disappeared from the channel's list
channel-points-menu-gone = 終了
channel-points-menu-gone-detail = この報酬は提供されなくなりました
channel-points-menu-emotes-failed = エモートを読み込めませんでした
channel-points-menu-redeem-failed = 引き換えに失敗しました
channel-points-menu-pick-emote-modifier = エモートと効果を選択してください
channel-points-menu-modify-failed = エモートを変更できませんでした
channel-points-menu-pick-emote = エモートを選択してください
channel-points-menu-unlock-failed = エモートを解放できませんでした
channel-points-menu-default-name = チャンネルポイント
channel-points-menu-empty = 利用できる報酬はありません
channel-points-menu-empty-hint = このチャンネルにはまだ報酬が設定されていません
# { $name } is the channel's points name, for example "Channel Points"
channel-points-menu-refresh-balance = 残高を更新: { $name }
channel-points-menu-click-refresh = クリックして更新
# Screen reader label: the points name, the balance, then the refresh action
channel-points-menu-balance-refresh = { $name }: { $balance }。更新
channel-points-menu-balance-unknown = 不明
channel-points-menu-find = 報酬を探す
channel-points-menu-loading = 報酬を読み込み中
channel-points-menu-no-match = 「{ $query }」に一致する報酬はありません
channel-points-menu-asks-message = メッセージの入力が必要
channel-points-menu-back = 報酬に戻る
channel-points-menu-rewards = 報酬
channel-points-menu-answer-placeholder = 回答を入力...
channel-points-menu-message-placeholder = メッセージを入力...
channel-points-menu-irreversible = 取り消せません
channel-points-menu-unlocked = 🎉 エモートを解放しました! 🎉
channel-points-menu-tap-dismiss = タップして閉じる
channel-points-menu-select-emote = エモートを選択
channel-points-menu-choose-modification = 効果を選択
channel-points-menu-loading-emotes = エモートを読み込み中...
channel-points-menu-no-emotes-modify = 変更できるエモートはありません
channel-points-menu-mod-default-desc = 変更されたエモート
channel-points-menu-selected = 選択中: { $name }
channel-points-menu-unknown = 不明
channel-points-menu-click-emote = エモートをクリックして選択
channel-points-menu-effect = 効果: { $name }
channel-points-menu-choose-effect = 変更する効果を選択
channel-points-menu-unlocking = 解放中...
channel-points-menu-choose-emote = エモートを選択
channel-points-menu-no-emotes-unlock = 解放できるエモートはありません
channel-points-menu-unlock = 解放
chat-clients-gallery-blurb-chatterino = Chatterinoデスクトップクライアントの開発者、貢献者、サポーター。
chat-clients-gallery-blurb-homies = Chatterino Homiesフォーク: 開発者、創設者、サポーター。
chat-clients-gallery-blurb-moltorino = ChatterinoのフォークMoltorinoのサポーターティア。
chat-clients-gallery-blurb-limerino = iPhone向けのネイティブTwitchチャットアプリ。
chat-clients-gallery-blurb-jilchat = iPhone向けのTwitchチャットアプリで、Chatterinoのフォークでもあります。
chat-clients-gallery-blurb-bchat = bChat配信チャットオーバーレイの管理者とサポーター。
chat-clients-gallery-blurb-ffz = FrankerFaceZの開発者、サポーター、ボットのバッジ。
chat-clients-gallery-blurb-dankchat = DankChat Androidクライアントのバッジ。
chat-clients-gallery-blurb-chatsen = ChatsenモバイルクライアントのPatreonティア。
chat-clients-gallery-blurb-chatty = Chattyのサポーターカラーと、再配信しているFrankerFaceZのバッジ。
chat-clients-gallery-blurb-badgehq = BadgeHQのサポーター、シーズン、コミュニティのバッジ。公開フィードには、現在装備しているバッジが一覧表示されます。
chat-clients-gallery-blurb-chatlee = Chatleeクライアントのサポーターとイベントのバッジ。公開フィードには、現在装備しているバッジが表示されます。
chat-clients-gallery-yours = 所持中
chat-clients-gallery-badge-count =
    { $count ->
       *[other] { $count }個のバッジ
    }
# How many of this client's badges the signed-in person owns
chat-clients-gallery-owned-count = { $count }個所持
chat-clients-gallery-open = { $name }を開く
chat-clients-gallery-loading = チャットクライアントのバッジを読み込み中...
chat-clients-gallery-no-match = 「{ $query }」に一致するチャットクライアントのバッジはありません
chat-clients-gallery-none = チャットクライアントのバッジが見つかりません
chat-clients-gallery-intro = 他のチャットクライアントが開発者やサポーターに贈るバッジです。所持者がチャットすると、StreamNookでも名前の横にバッジが表示されます。

# Settings: account identity, backup, cache, highlights, chat profiles
account-identity-editor-connected = このアカウントの 7TV を連携しました
account-identity-editor-login-failed = 7TV のログインを開けませんでした
account-identity-editor-disconnected = 7TV の連携を解除しました
account-identity-editor-disconnect-failed = 7TV の連携を解除できませんでした
account-identity-editor-paint-failed = ペイントを変更できませんでした
account-identity-editor-badge-failed = バッジを変更できませんでした
account-identity-editor-badges-save-failed = バッジを保存できませんでした
account-identity-editor-editing = アイデンティティを編集中 · @{ $login }
account-identity-editor-connect-intro = このアカウントの 7TV を連携すると、ペイントとバッジを管理できます。別のサインインウィンドウが開くので、そこで Twitch に <name>@{ $login }</name> としてサインインしてください。メインアカウントには影響しません。
account-identity-editor-waiting = サインインを待っています…
account-identity-editor-connect = 7TV を連携
# A 7TV name paint (the colored or animated fill on a username)
account-identity-editor-paint = ペイント
account-identity-editor-no-paints = このアカウントにはペイントがありません。
account-identity-editor-badge = バッジ
account-identity-editor-no-badges = このアカウントにはバッジがありません。
account-identity-editor-other-badges = その他のバッジ
account-identity-editor-other-badges-hint = 他の StreamNook ユーザーのチャットで、このアカウントの名前の横に表示するバッジを選びます。
automations-settings-people-a-day = 1日あたりの人数
backup-settings-open-failed = 設定フォルダを開けませんでした。
backup-settings-export-title = StreamNook の設定をエクスポート
backup-settings-file-filter = StreamNook の設定
backup-settings-exported = 設定をエクスポートしました。
backup-settings-export-failed = エクスポートに失敗しました: { $error }
backup-settings-import-title = StreamNook の設定をインポート
backup-settings-imported = 設定をインポートしました。再読み込みしています…
backup-settings-import-failed = インポートに失敗しました: { $error }
backup-settings-open-folder = フォルダを開く
backup-settings-export = エクスポート
backup-settings-import = インポート
backup-settings-resolving = 場所を確認しています…
badge-highlights-settings-broadcaster = 配信者
badge-highlights-settings-moderator = モデレーター
badge-highlights-settings-any-subscriber = サブスクライバー全員
badge-highlights-settings-twitch-staff = Twitch スタッフ
badge-highlights-settings-twitch-admin = Twitch 管理者
badge-highlights-settings-partner = パートナー
badge-highlights-settings-empty = バッジのハイライトはまだありません。
badge-highlights-settings-add-custom-first = カスタムバッジを追加
badge-highlights-settings-disable = バッジのハイライトを無効にする
badge-highlights-settings-enable = バッジのハイライトを有効にする
badge-highlights-settings-key-placeholder = moderator/1 または subscriber/*
badge-highlights-settings-color = ハイライトの色
badge-highlights-settings-delete = バッジのハイライトを削除
badge-highlights-settings-keep-tinted = 色付きのままにする
badge-highlights-settings-add-custom = カスタムバッジを追加
built-in-highlights-settings-color = ハイライトの色
settings-opt-full-fill = 全面塗りつぶし
cache-settings-refresh-after =
    更新間隔: { $count ->
       *[other] { $count }日
    }
cache-settings-empty = 空
cache-settings-stats-failed = キャッシュの統計を取得できませんでした: { $error }
cache-settings-view-info = キャッシュ情報を表示
cache-settings-open-failed = キャッシュフォルダを開けませんでした: { $error }
cache-settings-open-folder = フォルダを開く
cache-settings-cleared = キャッシュをクリアしました！
cache-settings-clear-failed = キャッシュをクリアできませんでした: { $error }
cache-settings-clear = キャッシュをクリア
cache-settings-currently-cached = 現在のキャッシュ: <info>{ $info }</info>
channel-picker-choose = チャンネルを選択
channel-picker-search = チャンネルを検索
chat-burst-settings-speed-desc = { $delay }ごとに 1 行送ります。コマンドに --delay <ms> を付けると、その 1 回だけ変更できます。
chat-burst-settings-ms-between = 行の間隔（ミリ秒）
settings-section-chat-profiles = チャットプロファイル
settings-section-chat-profiles-desc = チャットの見た目とフィルターを保存して切り替えられます。通常のチャット設定はそのまま残ります。
settings-row-chat-profiles = チャットプロファイル
settings-row-chat-profiles-desc = 使うプロファイルを選ぶか、編集します。未設定の項目は通常のチャット設定に従います。
settings-row-auto-switch-when-broadcasting = 配信中に自動で切り替え
settings-row-auto-switch-when-broadcasting-desc = OBS、Streamlabs、Prism Live Studio の実行中は、配信者モードがオフでも自動でチャットプロファイルに切り替わります。
chat-profiles-settings-same-as-normal = 通常と同じ
chat-profiles-settings-mods-only = モデレーターのみ
chat-profiles-settings-subs-only = サブスクライバーのみ
chat-profiles-settings-ascii-only = ASCII のみ
chat-profiles-settings-saved-filter = 保存済み: { $name }
chat-profiles-settings-default-hint = 通常のチャット設定のまま
chat-profiles-settings-new = 新しいプロファイル
chat-profiles-settings-builtin = 内蔵
chat-profiles-settings-active-auto = 使用中（自動）
chat-profiles-settings-active = 使用中
chat-profiles-settings-done-editing = 編集を終了
chat-profiles-settings-edit-profile = プロファイルを編集
chat-profiles-settings-edit-named = { $name } を編集
chat-profiles-settings-duplicate-profile = プロファイルを複製
chat-profiles-settings-duplicate-named = { $name } を複製
chat-profiles-settings-reset-to-defaults = 初期設定に戻す
chat-profiles-settings-reset-named = { $name } を初期設定に戻す
chat-profiles-settings-delete-profile = プロファイルを削除
chat-profiles-settings-delete-named = { $name } を削除
chat-profiles-settings-name = 名前
chat-profiles-settings-icon-accent = アイコンとアクセント
chat-profiles-settings-icon-named = アイコン { $icon }
chat-profiles-settings-default-accent = 標準のアクセントカラー
chat-profiles-settings-accent-named = アクセント { $color }
chat-profiles-settings-text-size-aria = プロファイルの文字サイズ
chat-profiles-settings-spacing-aria = プロファイルのメッセージ間隔
# Follow the normal chat setting instead of this profile's own value
chat-profiles-settings-inherit = 継承
chat-profiles-settings-inherit-px = 継承（{ $px }px）
chat-profiles-settings-field-hype-train-bar = ハイプトレインのバー
chat-profiles-settings-field-mod-notices = モデレーション操作の通知
chat-profiles-settings-field-mod-line-buttons = 行のモデレーションボタン
chat-profiles-settings-field-mute-highlight-sounds = ハイライト音をミュート
chat-profiles-settings-conflict-both = 「ボットを非表示」と「コマンドを非表示」は「非表示メッセージ」ですべてのチャットに対してオンになっているため、ここでもそれらのメッセージは非表示のままです。
chat-profiles-settings-conflict-bots = 「ボットを非表示」は「非表示メッセージ」ですべてのチャットに対してオンになっているため、ここでもそれらのメッセージは非表示のままです。
chat-profiles-settings-conflict-commands = 「コマンドを非表示」は「非表示メッセージ」ですべてのチャットに対してオンになっているため、ここでもそれらのメッセージは非表示のままです。
chat-profiles-settings-repeated-messages = 繰り返しメッセージ
chat-profiles-settings-repeated-messages-aria = プロファイルの繰り返しメッセージ
# Group repeated messages into one line
chat-profiles-settings-collapse = まとめる
chat-profiles-settings-deleted-messages-aria = プロファイルの削除されたメッセージ
chat-profiles-settings-animated-emotes = アニメーションエモート
chat-profiles-settings-animated-emotes-aria = プロファイルのアニメーションエモート
chat-profiles-settings-highlight-display = ハイライト表示
chat-profiles-settings-highlight-display-aria = プロファイルのハイライト表示
chat-profiles-settings-emote-words-aria = プロファイルのエモート名表示
chat-profiles-settings-filter-preset = フィルタープリセット
chat-profiles-settings-filter-preset-aria = プロファイルのフィルタープリセット

# Core services: badge standing words, evolution, image uploads, membership, profile visibility, 7TV, updates
atmospheres-unlock-accolade = アコレード「{ $name }」で獲得
atmospheres-unlock-hidden = 隠しチャレンジ
atmospheres-unlock-subscriber = サブスク特典
channel-lookup-failed = その { $platform } チャンネルを見つけられませんでした。もう一度お試しください。
emote-credit-fallback-provider = エモート
emote-service-members-only = メンバー限定
evolution-auto-swap-label = 自動切り替え
evolution-auto-swap-detail = 今日の分数がそろうと、次のポケモンの番になります。選んだポケモンが毎日最初に進みます。
evolution-save-failed = 保存できませんでした。しばらくしてからもう一度お試しください。
evolution-closed-toast = 次のポケモンイベントまで進化を非表示にしました
evolution-all-evolved = すべて進化済み
evolution-needs = { $name } が必要
evolution-done-today = 今日は完了
evolution-evolving = 進化中
evolution-from = { $name } から
evolution-days-to-evolve =
    { $count ->
       *[other] 進化まで { $count } 日
    }
image-upload-service-filter-name = 画像
image-upload-service-file-unreadable = そのファイルを開けませんでした。
image-upload-service-consent-body = アップロードした画像は { $host } に送られ、リンクを知っている人なら誰でも見られます。
image-upload-service-consent-title = このホストに画像を送信しますか？
image-upload-service-consent-ok = アップロード
image-upload-service-failed = 画像のアップロードに失敗しました。
image-upload-service-resend-failed = 再送信に失敗しました。
image-upload-service-delete-failed = 削除に失敗しました。
image-upload-service-uploading = { $host } に画像をアップロード中…
membership-status-label-gifted = ギフト
membership-status-label-past-due = 支払い遅延
membership-status-label-ending = 終了予定
membership-status-label-paid = 有料
membership-status-label-boost = ブースト
membership-status-gifted-ends = ギフトメンバーシップ · { $date } に終了
membership-status-boost-runs-until = ブースト特典の無料1か月は { $date } まで続き、その後ギフトの期間が始まります。
membership-status-boost-runs-first = ブースト特典の無料1か月が先に続き、その後ギフトの期間が始まります。
membership-status-gifted-permanent = ギフトメンバーシップ · 無期限
membership-status-gifted-starts-ends = ギフトメンバーシップ · { $start } に開始、{ $end } に終了
membership-status-billing-paused-resumes = お支払いは一時停止中で、{ $date } に自動で再開します。
membership-status-billing-paused = ギフトの期間中、お支払いは一時停止されます。
membership-status-billing-paypal = PayPal のお支払いはこれまでどおり続きます。
membership-status-billing-card = カードのお支払いはこれまでどおり続きます。
membership-status-billing-cancel = 有料メンバーシップは解約の予約済みなので、今後請求はありません。
membership-status-billing-none-permanent = お支払い方法は未設定で、請求されることはありません。
membership-status-billing-none-ends = お支払い方法は未設定で、その時点で自然に終了します。
membership-status-paid-past-due = 有料メンバーシップ · 前回のお支払いが完了しませんでした
membership-status-paid-past-due-detail = 継続するにはお支払い方法を更新してください。
membership-status-paid-ends = 有料メンバーシップ · { $date } に終了
membership-status-paid-ending = 有料メンバーシップ · 終了予定
membership-status-paid-ending-detail = これ以上請求されることはありません。
membership-status-paid-renews = 有料メンバーシップ · { $date } に更新
membership-status-paid = 有料メンバーシップ
membership-status-boost-ends = ブースト特典の無料1か月 · { $date } に終了
membership-status-boost = ブースト特典の無料1か月
membership-status-boost-detail = StreamNook の Discord をブーストしていただきありがとうございます。料金はかからず、Uplift バッジはそのままお使いいただけます。
profile-visibility-hours-watched = 視聴時間
profile-visibility-roast-line = 視聴時間についてのひと言
profile-visibility-twitch = Twitch
profile-visibility-twitch-age = Twitch アカウントの年数
profile-visibility-followers = フォロワー
profile-visibility-account-type = アカウントの種類
profile-visibility-lifetime = 通算
profile-visibility-messages-sent = 送信メッセージ数
profile-visibility-streams-watched = 視聴した配信数
profile-visibility-top-channels = よく見るチャンネル
profile-visibility-subs-gifted = ギフトしたサブスク
profile-visibility-cosmetics-count = コスメの数
profile-visibility-member-rank = メンバーランク
profile-visibility-top-emotes = よく使うエモート
profile-visibility-accolades = アコレード
profile-visibility-profile-views = プロフィール閲覧数
profile-visibility-collection = コレクション
profile-visibility-joined = StreamNook に参加した日
profile-visibility-relics = レリック
profile-visibility-badge-collection = バッジコレクション
profile-visibility-paints = 7TV ペイント
profile-visibility-how-you-watch = 視聴スタイル
profile-visibility-watch-platforms = プラットフォーム別の視聴時間
profile-visibility-watch-rhythm = 1日のリズム
profile-visibility-watch-week = 1週間の視聴
profile-visibility-watch-streak = 最長の連続記録
seventv-editor-session-expired = 7TV のセッションが期限切れです。7TV アカウントを再接続してください。
seventv-editor-request-failed = 7TV へのリクエストに失敗しました。
seventv-editor-personal-emotes = パーソナルエモート
seventv-event-switched-set-to = { $actor } が 7TV のエモートセットを { $set } に切り替えました
seventv-event-switched-set = { $actor } が 7TV のエモートセットを切り替えました
seventv-event-renamed-emote = { $actor } がエモート { $old } を { $name } に名前変更しました
seventv-event-added-emote = { $actor } がエモート { $name } を追加しました
seventv-event-removed-emote = { $actor } がエモート { $name } を削除しました
seventv-wear-later = { $name } を使うには 7TV のサブスクが必要です
seventv-wear-later-unnamed = これを使うには 7TV のサブスクが必要です
stream-manager-read-failed = チャンネルを読み込めませんでした
supabase-service-equip-failed = そのバッジを装着できませんでした。
update-status-timeout = 更新サーバーからの応答がありませんでした。接続を確認して、もう一度お試しください。
update-status-dns = streamnook.app を名前解決できませんでした。このネットワークの DNS や VPN のフィルターが原因のことがよくあります。
update-status-unreachable = 更新サーバーに接続できませんでした。接続、VPN、ファイアウォールを確認してください。
update-status-server-error = 更新サーバーがエラーを返しました。こちら側の問題です。しばらくしてからもう一度お試しください。
update-status-unreadable = 更新情報を読み取れませんでした。こちら側の問題です。しばらくしてからもう一度お試しください。
update-status-unknown = 原因不明の理由で更新の確認に失敗しました。
reward-earn-watch = 視聴
reward-earn-watch-days = { $base } × { $days }日
reward-earn-subs =
    { $count ->
       *[other] { $count } サブスク
    }
reward-earn-sub = サブスク
reward-earn-ticket = チケット
reward-earn-paid = 有料
reward-earn-creator = クリエイター
reward-earn-in-person = 現地参加
reward-earn-special = 特別
reward-earn-minutes = { $count }分
reward-earn-hours = { $count }時間
reward-earn-hint-watch-campaign = キャンペーン期間中に視聴する
reward-earn-hint-watch = { $time }視聴する
reward-earn-hint-watch-days = { $days }日間、それぞれ{ $time }視聴する
reward-earn-hint-subscribe =
    { $count ->
       *[other] サブスク登録、またはギフトサブを { $count } 件贈る
    }
reward-earn-hint-subscribe-one = サブスクするか、ギフトサブを贈る
reward-earn-hint-ticket = チケット購入で付与されます
reward-earn-hint-purchase = 購入で付与されます
reward-earn-hint-cheer = ビッツでチアーする
reward-earn-hint-create = クリエイターとして行うこと
reward-earn-hint-attend = 現地に参加する
reward-earn-hint-other = 詳細を見る
reward-strip-ending = 終了間近
reward-strip-days-left = 残り{ $count }日
reward-strip-hours-left = 残り{ $count }時間
reward-strip-ends-soon = まもなく終了
reward-strip-closes-in-days = { $count }日後
reward-strip-closes-in-hours = { $count }時間後
reward-strip-closes-soon = まもなく
reward-strip-watch-minutes = { $minutes }分
reward-strip-watch-hours-minutes = { $hours }時間{ $minutes }分
reward-strip-watch-hours = { $hours }時間
reward-strip-watch-days-hours = { $days }日{ $hours }時間
reward-strip-watch-days = { $days }日

# Root components: Home, Hype Train bar, live alerts, error panel, unlock note
emote-spotlight-login-failed = 7TVのログインを開けませんでした
entitlement-unlock-note-title = { $name } をアンロックしました
entitlement-unlock-note-body = バッジと特典が有効になりました。StreamNookを応援してくれてありがとうございます。
# { $name } is the name of the panel that stopped, such as Home or Chat
error-boundary-title = { $name } が応答しなくなりました
error-boundary-body = このパネルを再読み込みすると、たいてい直ります。アプリのほかの部分は動き続けます。
# { $name } is the name of the panel to reload
error-boundary-reload = { $name } を再読み込み
live-alert-bell-on = { $name } のライブ通知: オン
live-alert-bell-off = { $name } のライブ通知: オフ
live-alert-bell-turn-off = { $name } のライブ通知をオフにする
live-alert-bell-turn-on = { $name } のライブ通知をオンにする
live-alert-island-action-label = { $name } のライブ通知
live-alert-island-action-turn-off = { $name } の通知をオフにする
live-alert-island-action-turn-on = { $name } の通知をオンにする
live-alert-menu-row-title = ライブ通知
live-alert-menu-row-loading = 読み込み中
hype-train-banner-all-time-high = 過去最高
# The level number is drawn in place of the n tag
hype-train-banner-level = レベル <n></n>
hype-train-banner-level-label = レベル { $level }
# { $name } is the kind of train, such as Golden Kappa Train
hype-train-banner-named-level-label = { $name }、レベル { $level }
# { $bits } is an already shortened count such as 1.2K; the sub count picks the plural
hype-train-banner-to-go-label =
    { $subs ->
       *[other] あと { $bits } ビッツ、または { $subs } サブスク
    }
hype-train-banner-to-go = 必要
hype-train-banner-level-up-incoming = まもなくレベルアップ
# { $time } is the time left, such as 2:35
hype-train-banner-time-left = 残り { $time }
hype-train-banner-level-up-lead = レベル { $level }！
hype-train-banner-message-1 = ハイイイイプ！🚂
hype-train-banner-message-2 = ポッポー！みんな乗車！🚂💨
hype-train-banner-message-3 = ハイプトレインに全員乗車、いくぞー 🎉
hype-train-banner-message-4 = 今夜はごちそうだ 🍽️🔥
hype-train-banner-message-5 = チャットがPOGGERS 🐸
hype-train-banner-message-6 = 列車は駅を出発、燃えてるぞ 🚂🔥
hype-train-banner-message-7 = いっくぞおおおおおお 🔥
hype-train-banner-message-8 = チャットが大盛り上がり 📈
hype-train-banner-message-9 = これが見たかった熱気だ 🙌
hype-train-banner-message-10 = 音量マックスまで上げろ 🔊✨
hype-train-banner-message-11 = チャットが輝いてる 🌟
hype-train-banner-message-12 = 最高のバイブスだ 🤩✨
hype-train-banner-message-13 = 今夜イチの大勝利 🏆
hype-train-banner-message-14 = みんな完全復活 🙌🔥
hype-train-banner-message-15 = これぞ絶好調 📈💯
hype-train-banner-message-16 = チャットのみんな最高 💖
hype-train-banner-message-17 = ハイプ最大値に到達 🚀
hype-train-banner-message-18 = 全員ゾーンに入った 🔒🔥
hype-train-banner-message-19 = 最高の世界線確定 ✨
hype-train-banner-message-20 = 今夜のチャットは止まらない 💪
hype-train-banner-message-21 = 夢ってこういうことだ 🌈
hype-train-banner-message-22 = 全速前進！🚂💨
hype-train-banner-message-23 = 次の停車駅は成層圏 🚂🌌
hype-train-banner-message-24 = この列車にブレーキはない 🚂⚡
hype-train-banner-message-25 = エンジンは限界突破、最高 🚂🔥
hype-train-banner-message-26 = シートベルトを締めて、上昇するよ 🚂📈
hype-train-banner-message-27 = 車掌が「あと1レベル」だって 🚂🎩
hype-train-banner-message-28 = この列車で月まで行こう 🚂🌙
hype-train-banner-message-29 = StreamNookのハイプトレインに全員乗車！🎉
hype-train-banner-message-30 = StreamNookのみんな、いくぞー 🔥
hype-train-banner-message-31 = NookがPOGGERS 🐸🏠
hype-train-banner-message-32 = 列車は駅を出発、運転手はStreamNook 🚂🌪️
hype-train-banner-message-33 = StreamNookのチャットが大盛り上がり 📈
hype-train-banner-message-34 = StreamNookの熱気は無敵 🙌
hype-train-banner-message-35 = 今夜のNookは最高にあったかい盛り上がり 🛋️🚂
hype-train-banner-message-36 = Nookが輝いてる ✨🏠
hype-train-banner-message-37 = Nook に勝る場所はほかにない 💯
hype-train-banner-message-38 = StreamNookのみんなは今日もトップ 🏆
hype-train-banner-message-39 = このNookの瞬間は伝説級 🌟🚂
hype-train-banner-message-40 = Nook一番の特等席へようこそ 🛋️🔥
home-add-to-multinook = MultiNookに追加
# { $query } is what the person typed into search
home-tags-matching = 「{ $query }」に一致するタグ
# { $scope } is the tab the search was started from: Following, Categories or Discover
home-recent-searches = 最近の検索 · { $scope }
# Label on a recent search: what kind of thing it was
home-search-kind-category = カテゴリー
home-search-kind-tag = タグ
home-search-kind-channel = チャンネル
home-remove-recent = { $query } を削除
home-automation-stop-failed = Dropsの自動化を停止できませんでした
# { $game } is the game the drops belong to
home-automation-started = { $game } のDrops自動化を開始しました
home-automation-start-failed = Dropsの自動化を開始できませんでした
home-queued-in-multinook = MultiNookで待機中
home-recall-from-multinook = MultiNookから戻す
# Small uppercase chip on a card
home-drops-chip = DROPS
# Small uppercase chip on the category page
home-drops-enabled = DROPS対応
# { $provider } is a platform name such as Kick or YouTube
home-unfollow-press-again = もう一度押すと { $provider } のフォローを解除
home-unfollow-on = { $provider } のフォローを解除
home-follow-on = { $provider } でフォロー
home-favorite-remove = お気に入りから削除
home-favorite-add = お気に入りに追加
home-favorite-remove-named = { $name } をお気に入りから削除
home-favorite-add-named = { $name } をお気に入りに追加
# { $name } is the game the drops belong to
home-automation-stop-tip = クリックで { $name } の自動化を停止
home-automation-start-tip = { $name } の自動化を開始
home-automation = 自動化
home-collect-drops = Dropsを集める
# { $name } is the person who made the clip
home-clipped-by = クリップ作成者: { $name }
home-search-channels = チャンネルを検索
home-nook-return-to-streams = 配信に戻る
home-nook-enjoy-the-scene = 風景を楽しむ
home-close-search = 検索を閉じる
home-category-missing = このIDのTwitchカテゴリーはありません。
home-category-load-failed = このカテゴリーを読み込めませんでした
home-category-loading = カテゴリーを読み込み中
# { $name } is the category name
home-favorite-category-aria = { $name } をお気に入りにする
home-link-copied = リンクをコピーしました
home-copy-category-link = このカテゴリーへのリンクをコピー
home-share-category = カテゴリーを共有
# { $shown } is a shortened count such as 1.2K; { $count } picks the plural
home-followers =
    { $count ->
       *[other] フォロワー { $shown } 人
    }
home-read-more = 続きを読む
home-show-less = 閉じる
home-no-description = 説明はありません
# { $shown } is a shortened count such as 1.2K; { $count } picks the plural
home-viewers-shown =
    { $count ->
       *[other] 視聴者 { $shown } 人
    }
home-all-categories = ← すべてのカテゴリー
home-favorites = お気に入り
home-loading-categories = カテゴリーを読み込み中…
home-categories-empty-title = カテゴリーが見つかりません
home-categories-empty-body = カテゴリーを読み込めませんでした。
home-other-platforms = 他のプラットフォーム
home-no-more-categories = これ以上カテゴリーはありません
home-category-tab-live = ライブ
home-category-tab-clips = クリップ
home-category-tab-videos = ビデオ
home-search-clips-placeholder = クリップを検索…
home-search-videos-placeholder = ビデオを検索…
home-period-24h = 過去24時間
home-period-7d = 過去7日間
home-period-30d = 過去30日間
home-period-all = 全期間
home-sort-recent = 新着
home-sort-trending = トレンド
home-sort-most-viewed = 視聴数順
home-loading-streams = 配信を読み込み中…
home-no-live-streams = ライブ配信はありません
home-no-more-tag-streams = このタグの配信はこれ以上ありません
home-no-more-category-streams = このカテゴリーの配信はこれ以上ありません
home-loading-clips = クリップを読み込み中…
home-clips-empty-title = クリップが見つかりません
home-no-results = 結果なし
# { $query } is what the person typed into search
home-clips-no-match = 「{ $query }」に一致するクリップはありません。
home-end-of-clips = 以上でクリップは終わりです
home-loading-videos = ビデオを読み込み中…
home-videos-empty-title = ビデオが見つかりません
# { $query } is what the person typed into search
home-videos-no-match = 「{ $query }」に一致するビデオはありません。
home-end-of-videos = 以上でビデオは終わりです
home-searching = 検索中…
home-sign-in-again = 再ログイン
home-not-logged-in = ログインしていません
home-login-to-see-follows = ログインすると、フォロー中の配信が表示されます。
home-logging-in = ログイン中…
home-sign-in-with-twitch = Twitchでログイン
home-not-connected = 未接続
home-connect-account-body = { $provider } アカウントを接続すると、フォロー中のチャンネルが表示されます。
home-load-streams-failed-title = 配信を読み込めませんでした
home-no-provider-channels-title = { $provider } のチャンネルはまだありません
home-no-streams = 配信なし
home-provider-unreachable = 現在 { $provider } に接続できません。
home-connect-in-settings = 設定で { $provider } アカウントを接続すると、フォロー中のチャンネルが表示されます。
home-tiktok-sign-in = ログインすると、フォロー中のTikTokクリエイターが表示されます。
home-follow-creators-hint = 見つけるで { $provider } のクリエイターをフォローすると、ここに表示されます。
home-none-live-provider = フォロー中の { $provider } チャンネルはライブ中ではありません。
home-nothing-live-provider = 現在 { $provider } でライブ中の配信はありません。
home-none-followed-live = フォロー中のチャンネルはライブ中ではありません。
home-load-streams-failed-body = 配信を読み込めませんでした。
# { $query } is what the person typed into search
home-no-categories-for = 「{ $query }」のカテゴリーは見つかりません。
# { $query } is what the person typed into search
home-no-channels-for = 「{ $query }」のチャンネルは見つかりません。
home-or-follow-discover = または、見つけるで見つけたクリエイターをフォロー
home-browse-tiktok = TikTokを探す
home-browse-provider = { $provider } を探す
home-connect-to-follow = { $provider } を接続して、チャンネルのフォローやチャットを利用
home-login-better-experience = ログインすると、より快適に使えます
home-no-more-streams = これ以上配信はありません

# Root components: loading screen, offline room, platform pickers, player stats, resub banner, shared viewers, sidebar
marketplace-overlay-title = マーケットプレイス
mention-autocomplete-header = ユーザーにメンション
media-card-kind-clip = クリップ
media-card-kind-vod = VOD
media-card-kind-highlight = ハイライト
media-card-kind-upload = アップロード
nav-flipper-back-following = フォロー中に戻る
nav-flipper-back-discover = 見つけるに戻る
nav-flipper-back-categories = カテゴリーに戻る
nav-flipper-back-to-name = { $name }に戻る
nav-flipper-back-category = カテゴリーに戻る
nav-flipper-back-search = 検索に戻る
nav-flipper-keep-browsing = 探し続ける
nav-flipper-back-browse = 探すに戻る
nav-flipper-back-tagged = タグ付き配信に戻る
nav-flipper-return-stream = 配信に戻る
# A channel that is live (a solid red dot beside the word)
offline-card-live = ライブ
offline-card-starting = 配信を開始しています
offline-card-watch-live = ライブを見る
# { $when } is a phrase such as "3h ago" or "last time"
offline-card-resume-category = { $when }の{ $category }配信を続きから再生
offline-card-resume = { $when }の配信を続きから再生
offline-card-watch-category = { $when }の{ $category }配信を見る
offline-card-watch = { $when }の配信を見る
offline-card-last-time = 前回
# { $time } is a position in a video such as "1:02:03"
offline-card-resume-at = { $time }から
offline-card-videos-clips = ビデオとクリップ
offline-card-videos = ビデオ
# { $when } is a time such as "Today at 8:00 PM"
offline-card-next-stream = 次の配信 <when>{ $when }</when>
offline-card-starts-here = ライブが始まると、ここで配信が始まります。
offline-card-waiting-tip = 今チャットにいて、一緒に待っています
# { $shown } is a short count such as "1.2K"
offline-card-waiting = { $shown }人が待機中
offline-room-this-channel = このチャンネル
offline-live-pill-live-now = { $name }がライブ中です
penrose-march-loading = 読み込み中
penrose-logo-about-tip = StreamNook について
platform-account-chip-connect = { $platform }を接続
platform-login-button-connecting = 接続中…
platform-login-button-login-with = { $platform }でログイン
# { $name } is a platform, { $status } says how many followed channels are live or that it is not connected
platform-switcher-aria = プラットフォーム: { $name }、{ $status }
platform-switcher-menu = プラットフォーム
platform-stack-picker-on = 有効なプラットフォーム: { $names }
platform-stack-picker-group = 検索とおすすめの対象プラットフォーム
player-stats-overlay-title = 配信の統計
player-stats-overlay-close = 統計を閉じる
player-stats-overlay-behind-live = ライブとの差
player-stats-overlay-speed = 速度
player-stats-overlay-source-low-latency = ソースの低遅延
player-stats-overlay-streamer-on = オン (配信者)
player-stats-overlay-streamer-off = オフ (配信者)
player-stats-overlay-resolution = 解像度
player-stats-overlay-dropped = ドロップ
player-stats-overlay-video-bitrate = 映像ビットレート
player-stats-overlay-bandwidth = 帯域幅
player-stats-overlay-buffer = バッファ
player-stats-overlay-source = ソース
player-stats-overlay-go-live = ライブへ移動
player-volume-osd-muted = ミュート
prediction-overlay-your-points = あなたのポイント: { $balance }
resub-notification-banner-failed = 送信できませんでした。もう一度お試しください。
resub-notification-banner-from = { $name }から
resub-notification-banner-months =
    { $count ->
       *[other] { $count }か月
    }
resub-notification-banner-gift-shared = ギフトサブをシェアしました
resub-notification-banner-resub-shared = 継続サブをシェアしました
resub-notification-banner-sharing-gift = ギフトサブをシェアします
resub-notification-banner-sharing-resub = 継続サブをシェアします
resub-notification-banner-next-with-streak = 次のメッセージと一緒に{ $count }か月連続を送信
resub-notification-banner-next-message = 次のメッセージと一緒に送信されます
resub-notification-banner-cancel = シェアをキャンセル
resub-notification-banner-gift-sub = ギフトサブ
resub-notification-banner-resub = 継続サブ
resub-notification-banner-include-streak = { $count }か月連続を含める
resub-notification-banner-dismiss = 継続サブを閉じる
search-profile-modal-unfollowed = { $name }のフォローを解除しました
search-profile-modal-followed = { $name }をフォローしました
search-profile-modal-unfollow-failed = { $name }のフォローを解除できませんでした。もう一度お試しください。
search-profile-modal-follow-failed = { $name }をフォローできませんでした。もう一度お試しください。
search-profile-modal-live = ライブ
# { $game } is the category being streamed, { $shown } the formatted viewer count
search-profile-modal-playing =
    { $game }を配信中 • { $count ->
       *[other] 視聴者 { $shown }人
    }
search-profile-modal-checking = 確認中...
search-profile-modal-unfollow-confirm = フォロー解除しますか?
search-profile-modal-unfollow = フォロー解除
search-profile-modal-follow = フォロー
search-profile-modal-open-chat = チャットを開く
search-profile-modal-tab-about = 概要
search-profile-modal-tab-clips = クリップ
search-profile-modal-tab-videos = ビデオ
send-as-picker-sending-as = @{ $login }として送信
send-as-picker-choose = 送信するアカウントを選択
send-as-picker-header = メッセージの送信元
# Short tag after the name of the main (primary) linked account
send-as-picker-main = メイン
settings-dialog-sections = 設定のセクション
shared-viewers-together = コラボ
shared-viewers-shared-chat = 共有チャット
shared-viewers-panel-together = 一緒に配信中
shared-viewers-panel-sharing = チャットを共有中
# Label on the channel that leads a Stream Together group
shared-viewers-host = ホスト
shared-viewers-watching = 視聴中
shared-viewers-in-multinook = MultiNook に表示中
shared-viewers-watch-member = { $name }を見る
# { $count } is the number of channels in the group; two reads "both"
shared-viewers-watch-group =
    { $count ->
        [2] 2つとも MultiNook で見る
       *[other] { $count }つすべてを MultiNook で見る
    }
shared-viewers-open-multinook = MultiNook を開く
shared-viewers-add-group =
    { $count ->
        [2] 2つともグリッドに追加
       *[other] { $count }つすべてをグリッドに追加
    }
shared-viewers-add-more = あと{ $missing }つをグリッドに追加
shared-viewers-replace-aria =
    { $count ->
        [2] MultiNook のグリッドを2つの配信に置き換える
       *[other] MultiNook のグリッドを{ $count }つの配信に置き換える
    }
shared-viewers-replace-grid = グリッドを置き換え
shared-viewers-combined =
    { $count ->
       *[other] 合計視聴者 { $shown }人
    }
shared-viewers-one-chat = { $count }チャンネルで1つのチャット
sidebar-subscribed = サブスク中
sidebar-drops-enabled = Drops 対応
sidebar-remove-favorite = お気に入りから削除
sidebar-add-favorite = お気に入りに追加
sidebar-drag-resize = ドラッグしてサイドバーの幅を変更
sidebar-streams = 配信
sidebar-collapse = サイドバーを折りたたむ
sidebar-expand = サイドバーを展開
sidebar-hide-tip = サイドバーを隠す (端にマウスを置くと再表示)
sidebar-hide = サイドバーを隠す
sidebar-pin = サイドバーを開いたままにする
sidebar-sign-in-again = フォロー中の配信を見るには、もう一度サインインしてください
sidebar-log-in = フォロー中の配信を見るには、ログインしてください
sidebar-connect-platform = フォロー中の配信を見るには、{ $platform }を接続してください
loading-widget-loading-stream = 配信を読み込み中...
loading-widget-twitch-yours = Twitch を、あなた好みに
loading-widget-nine-cubes = 9個の立方体、1つの不可能な三角形
loading-widget-bending-penrose = ペンローズを曲げて収めています
loading-widget-triangle-impossible = 三角形はやっぱり不可能なまま
loading-widget-counting-cubes = 立方体を2回数えています
loading-widget-assembling = あり得ないものを組み立て中
loading-widget-your-client = あなたのクライアント、あなたのルール
loading-widget-emote-providers = すべてのエモート提供元が、ひとつのチャットに
loading-widget-emote-trio = 7TV、BTTV、FFZ、全員参加
loading-widget-paints-badges = ペイントはオン、バッジを掲げよう
loading-widget-one-window = チャット、ドロップ、クリップをひとつの画面で
loading-widget-tuned = あなたの視聴スタイルに合わせて調整
loading-widget-built-by = Twitch を見すぎな人が作りました
loading-widget-second-monitor = サブモニターのために作りました
loading-widget-streamer-live = どこかで配信者がライブを始めたところ
loading-widget-clip-this = 誰かがこれをクリップしそう
loading-widget-raid = レイド接近中
loading-widget-chat-typing = チャットはもう打ち込み中
loading-widget-first-sub = 誰かが初めてのサブスクを獲得
loading-widget-hype-train = ハイプトレイン、まもなく出発
loading-widget-first-message = チャットの最初のメッセージ、まもなく到着
loading-widget-vod-remember = VOD はこの瞬間を覚えています
loading-widget-clip-ship = クリップして共有しよう
loading-widget-live-best = ライブがいちばんおいしい
loading-widget-second-screen = チャットはもうひとつの画面
loading-widget-lurkers = ROM 勢のみなさん、見ていますよ
loading-widget-lurker-counts = ROM 勢もちゃんと視聴者です
loading-widget-follow-new = 今夜は新しい配信者をフォローしてみよう
loading-widget-four-people = 4人に向けて配信して、楽しんでいる人がいます
loading-widget-never-planned = 最高の瞬間は、決して計画できない
loading-widget-nine-hours = 9時間経ってもまだ続いている
loading-widget-subathon = サブアソンのタイマーはまだ動いています
loading-widget-clip-ask = チャットの誰かがクリップを求めています
loading-widget-mods = モデレーターが見ています、お行儀よく
loading-widget-emote-spam = あのエモートがもうすぐ連打されます
loading-widget-quiet-nights = いいクリップは静かな夜から生まれる
# In the next messages { $emote } is a 7TV emote picture followed by the joke
loading-widget-bedge = { $emote } まだ待っています
loading-widget-pausechamp = { $emote } もうすぐです
loading-widget-prayge = { $emote } ping が安定しますように
loading-widget-copium = { $emote } もうほぼ準備完了
loading-widget-monkas = { $emote } バッファが考え中
loading-widget-sadge = { $emote } パケットが迷子になりました
loading-widget-deadge = { $emote } 読み込みが力尽きました
loading-widget-peepoleave = { $emote } 行かないで、もうすぐです
loading-widget-aware = { $emote } ちょっと時間がかかっています
loading-widget-clueless = { $emote } 所要時間は不明
loading-widget-susge = { $emote } 怪しいほど遅い
loading-widget-erm = { $emote } こうなるはずじゃなかったのに
loading-widget-hmm = { $emote } 興味深い読み込み時間です
loading-widget-thisisfine = { $emote } すべて順調です
loading-widget-nooo = { $emote } またハンドシェイクなの
loading-widget-catjam = { $emote } 読み込み完了までノリノリ
loading-widget-vibepls = { $emote } 読み込み用BGM再生中
loading-widget-plink = { $emote } 順番待ちをぷりんぷりん進行中
loading-widget-docspin = { $emote } プロの回転技
loading-widget-peepohappy = { $emote } もう少しです
loading-widget-chatting = { $emote } CDN と交渉中
loading-widget-sniffa = { $emote } 配信をくんくん探し中
loading-widget-kekw = { $emote } サーバーに断られました
loading-widget-pepelaugh = { $emote } もう準備できたと思った？
loading-widget-gigachad = { $emote } 最大効率で読み込み中
loading-widget-ripbozo = { $emote } 最初の試行に合掌
loading-widget-waytoodank = { $emote } 速すぎて描画できません
loading-widget-okayeg = { $emote } 読み込み中、eg
loading-widget-palette-try = Ctrl+K でコマンドパレットが開きます、試してみて
loading-widget-palette-away = このアプリのすべては Ctrl+K ひとつで届きます
loading-widget-palette-search = Ctrl+K で配信者、設定、操作を検索できます
loading-widget-palette-thanks = いつか Ctrl+K を押してみて、あとできっと感謝するはず
loading-widget-palette-lost = 設定で迷子？ Ctrl+K が道案内します
loading-widget-dns = 原因はいつも DNS
loading-widget-router = ルーターのせいにしています
loading-widget-keyframe = キーフレームを待っています
loading-widget-live-edge = ライブエッジを追いかけています
loading-widget-handshake = ハンドシェイクに時間がかかっています
loading-widget-resolving-emotes = あなたのエモートをすべて解決中
loading-widget-websocket = WebSocket を起こしています
loading-widget-rate-limit = お行儀よく自主的にレート制限中
loading-widget-manifest = マニフェストを音読しています
loading-widget-segments = セグメントを整列中
loading-widget-measure-twice = 2回測って、1回読み込む
loading-widget-statistically = 統計的には、もうすぐです
loading-widget-nearly-ready = たぶんもうすぐ準備完了
loading-widget-yelling-packets = パケットに怒鳴っています
loading-widget-off-on = 電源を切って、また入れています
loading-widget-pixels = ピクセルが向かっています

# Root components: stream menus and cards, queue, title bar, toasts, update overlay
stream-context-menu-search-failed = Web 検索のためにブラウザを開けませんでした。
stream-context-menu-queue-removed = { $name } をキューから削除しました
stream-context-menu-queue-added = { $name } をキューに追加しました
stream-context-menu-shown-unblocked = { $name } を再表示し、Twitch でのブロックも解除しました。
stream-context-menu-shown = { $name } を再表示しました。
stream-context-menu-show-failed = { $name } を再表示できませんでした
stream-context-menu-hidden = { $name } を非表示にしました。
stream-context-menu-also-block = Twitch でもブロック
stream-context-menu-blocked = { $name } を Twitch でブロックしました。
stream-context-menu-block-failed = { $name } をブロックできませんでした
stream-context-menu-hidden-channels = 非表示チャンネル
stream-context-menu-queue-remove = キューから削除
stream-context-menu-queue-add = キューに追加
stream-context-menu-playing-now = 再生中
stream-hover-card-drops = DROPS
# { $shown } is the viewer count already formatted for the language; { $count } picks the plural
stream-hover-card-live-viewers =
    { $count ->
       *[other] ライブ中、視聴者 { $shown } 人
    }
# { $names } is a list of channel names
stream-hover-card-streaming-together = { $names } と一緒に配信中
# { $names } is a list of channel names
stream-hover-card-sharing-chat = { $names } とチャットを共有中
stream-nook-badge-tier-ethereal = エーテル
stream-nook-badge-tier-mythic = ミシック
stream-nook-badge-tier-ascendant = アセンダント
stream-nook-badge-tier-founder = 創設メンバー
stream-nook-badge-tier-member = メンバー
stream-nook-badge-egg-42 = 究極の答え
stream-nook-badge-egg-67 = シックスセブン
stream-nook-badge-egg-69 = ナイス
stream-nook-badge-egg-141 = 潜伏開始
stream-nook-badge-egg-404 = 見つかりません
stream-nook-badge-egg-420 = ブレイズイット
stream-nook-badge-egg-1337 = リート
stream-nook-badge-egg-9000 = 戦闘力9000超え
# Abbreviation for "number" in front of a member's StreamNook number
stream-nook-badge-number-sign = No.
# Caption above the name of the cosmetic badge a member wears
stream-nook-badge-cosmetic = バッジ
stream-nook-badge-open-profile = クリックしてプロフィールを開く
stream-queue-popover-reorder = { $name } を並べ替え
stream-queue-popover-live-now = ライブ中
stream-queue-popover-offline = オフライン
stream-queue-popover-checking = 状態を確認中...
stream-queue-popover-queued = キュー待ち
stream-queue-popover-play-now = { $name } を今すぐ再生
stream-queue-popover-move-up = { $name } を上へ移動
stream-queue-popover-move-down = { $name } を下へ移動
stream-queue-popover-remove = { $name } をキューから削除
stream-queue-popover-removed = { $name } をキューから削除しました
stream-queue-popover-cleared =
    { $count ->
       *[other] 配信 { $count } 件をキューから削除しました
    }
stream-queue-popover-title = 配信キュー
stream-queue-popover-refresh = ライブ状況を更新
stream-queue-popover-refresh-aria = キューのライブ状況を更新
stream-queue-popover-close = 配信キューを閉じる
stream-queue-popover-empty = キューは空です
stream-queue-popover-empty-hint = 配信カードを右クリックして「キューに追加」を選ぶと、次に再生する配信を並べられます。
stream-queue-popover-advance = 配信が終わったら次へ進む
stream-queue-popover-switch-category = カテゴリー変更時に切り替える
stream-queue-popover-skip-offline = オフラインの配信をスキップ
stream-tag-chips-show-more =
    { $count ->
       *[other] 他のタグ { $count } 件を表示
    }
streamer-about-panel-panel = パネル
streamer-about-panel-panel-image = パネル画像
streamer-about-panel-empty = 概要情報はありません
streamer-about-panel-empty-hint = この配信者はまだパネルを設定していません。
streamer-about-panel-load-failed = チャンネル情報を読み込めませんでした
streamer-about-panel-load-failed-hint = 配信者が存在しないか、チャンネルが停止されている可能性があります。
# { $shown } is the follower count already formatted for the language; { $count } picks the plural
streamer-about-panel-followers =
    { $count ->
       *[other] フォロワー { $shown } 人
    }
streamer-about-panel-also-watch = この配信者を見ている人はこちらも視聴
# { $shown } is the viewer count already formatted for the language; { $count } picks the plural
streamer-about-panel-viewers =
    { $count ->
       *[other] 視聴者 { $shown } 人
    }
# { $name } is the person who made the clip
streamer-media-clipped-by = クリップ作成者: { $name }
streamer-media-search-clips = クリップを検索...
streamer-media-search-videos = ビデオを検索...
streamer-media-most-viewed = 再生数が多い順
streamer-media-most-reactions = リアクションが多い順
streamer-media-last-24-hours = 過去 24 時間
streamer-media-last-7-days = 過去 7 日間
streamer-media-last-30-days = 過去 30 日間
streamer-media-all-time = 全期間
# Sort order of a channel's videos: newest first
streamer-media-recent = 新しい順
# Sort order of a channel's videos: most viewed first
streamer-media-popular = 人気順
streamer-media-all-videos = すべてのビデオ
streamer-media-past-broadcasts = 過去の配信
streamer-media-highlights = ハイライト
streamer-media-uploads = アップロード
streamer-media-load-failed-clips = クリップを読み込めませんでした
streamer-media-load-failed-videos = ビデオを読み込めませんでした
streamer-media-none-clips = クリップはまだありません
streamer-media-none-videos = ビデオはまだありません
streamer-media-none-clips-hint = このチャンネルには、選択した期間のクリップがありません。
streamer-media-none-videos-hint = このチャンネルには、利用できる過去の配信がありません。
streamer-media-no-results = 結果なし
streamer-media-no-match-clips = 「{ $query }」に一致するクリップはありません。
streamer-media-no-match-videos = 「{ $query }」に一致するビデオはありません。
streamer-media-load-more = さらに読み込む
theme-color-picker-hue = 色相
theme-color-picker-saturation = 彩度
theme-color-picker-lightness = 明度
theme-color-picker-opacity = 不透明度: { $value }%
theme-color-picker-copy = 色をコピー
theme-color-picker-quick-select = クイック選択
title-bar-update-starting = アップデートを開始しています…
title-bar-drops = Drops
title-bar-drops-both = Drops（両方有効）
title-bar-drops-progress = Drops の進行状況: { $percent }%
title-bar-drops-complete = Drops 完了: このゲームの報酬をすべて獲得しました
title-bar-drops-points = Drops（チャンネルポイント有効）
title-bar-marketplace = マーケットプレイス
title-bar-cosmetics = グローバルコスメティック
title-bar-badge-alt = バッジ
# { $from } and { $to } are version numbers; { $count } is how many releases the app is behind
title-bar-update-behind =
    アップデート v{ $from } → v{ $to } · 少なくとも { $count ->
       *[other] { $count } バージョン
    }遅れています
title-bar-update-tip = アップデート v{ $from } → v{ $to }
title-bar-updates-pill =
    { $count ->
       *[other] { $count } 件のアップデート
    }
# Button in the title bar offering an app update
title-bar-update-pill = 更新
title-bar-compact-exit = コンパクト表示を終了
# { $preset } is the name of the selected Compact View size preset
title-bar-compact-enter = コンパクト表示（{ $preset }）
title-bar-immersive-off = イマーシブをオフ
title-bar-immersive = イマーシブ
title-bar-keep-on-top-off = 最前面表示を解除
title-bar-keep-on-top = 最前面に表示
title-bar-fullscreen-exit = フルスクリーンを終了
# { $shortcut } is the keyboard shortcut, for example F11
title-bar-theater-exit-tip = シアターモードを終了（{ $shortcut }）
# { $shortcut } is the keyboard shortcut, for example F11
title-bar-theater-tip = シアターモード（{ $shortcut }）
title-bar-theater-exit = シアターモードを終了
title-bar-theater = シアターモード
title-bar-minimize = 最小化
title-bar-restore = 元に戻す
title-bar-maximize = 最大化
toast-manager-switched = { $name } が { $game } に切り替えました
toast-manager-was = 前: { $game }
toast-manager-now-live = { $name } がライブ配信を開始しました！
toast-manager-game = ゲーム
toast-manager-click-to-watch = クリックして視聴
# Label on the button of a test notification
toast-manager-test = テスト
toast-manager-open-failed = 配信を開けませんでした。もう一度お試しください。
toast-manager-joke-01 = 引っかかりましたね！本当に xQc が今配信していると思いました？
toast-manager-joke-02 = ただのテストですよ！でも反射神経はなかなかです。
toast-manager-joke-03 = 通知を解放できそうでしたが…惜しい！
toast-manager-joke-04 = おめでとうございます！何もないところをクリックしました！
toast-manager-joke-05 = どんでん返し：配信なんてありません。最初からありませんでした。
toast-manager-joke-06 = xQc はライブ中ではありませんが、あなたの落胆はライブ中です！
toast-manager-joke-07 = クリックの精度は完璧です。ここで無駄になったのが残念です。
toast-manager-joke-08 = *ポンッ* 配信は煙のように消えました…
toast-manager-joke-09 = 何を期待してたんですか？本物の配信？このご時世に？
toast-manager-joke-10 = ライブ配信に出会えるという希望と夢に合掌
toast-manager-joke-11 = まんまと騙されましたね！ちょろさ +100 XP
toast-manager-joke-12 = 本当の配信は、その道中で出会った仲間たちでした
toast-manager-joke-13 = サーカスへようこそ！住民：あなた
toast-manager-joke-14 = 私の悪の計画は完璧に成功しました！ムハハハハ！
toast-manager-joke-15 = この通知は「偽りの希望™」の提供でお送りしました
toast-manager-joke-16 = エラー 418：私はティーポットです、本物の通知ではありません
toast-manager-joke-17 = じゃじゃーん！マジック：あなたのワクワクを消してみました！
toast-manager-joke-18 = かっこいい人はテスト通知をクリックしないんですよ…言ってみただけです
toast-manager-joke-19 = この通知はユニコーンくらい実在します
toast-manager-joke-20 = 実績解除：偽の配信をクリックした
toast-manager-joke-21 = サプライズ！なんとサプライズはありません！
toast-manager-joke-22 = 通知にまんまと踊らされましたね
toast-manager-joke-23 = 実験完了：人間は光るボタンをクリックする
toast-manager-joke-24 = そして最優秀クリック賞は…あなたです！
toast-manager-joke-25 = 疑心暗鬼になりました？これを機に少し疑ってみてください。
toast-manager-joke-26 = 配信はずっと、あなたの心の中にありました
toast-manager-joke-27 = 気まずい…これはただのテストなんです…
toast-manager-joke-28 = もちろん本物の配信に行くわけないじゃないですか！
toast-manager-joke-29 = 惜しい！でもこの通知はどこにも繋がっていません
toast-manager-joke-30 = 本当に引っかかったんですか？定番ですね。
toast-manager-joke-31 = 「テスト通知」と書いてあるのに、それでもクリックしましたね。ドンマイ。
toast-manager-joke-32 = テスト通知をクリックするなんて想像できません。私には無理です。
toast-manager-joke-33 = 読解力をもう少し鍛えましょう。
toast-manager-joke-34 = 「読んでません」と言わずに読んでいないことを証明しましたね。
toast-manager-joke-35 = 「テスト」という文字はそこにありますよ。設定の中に。あなたがクリックした場所です。
toast-manager-joke-36 = 「テスト」と書いてあるところを飛ばしました？
toast-manager-joke-37 = StreamNook で一番賢いユーザーがこちらです。
toast-manager-joke-38 = こういう人がいるから良いものが長続きしないんです。
toast-manager-joke-39 = おみくじの方がまだ判断力があります。
toast-manager-joke-40 = あなたのクリックの価値はマイナスです。お見事です。
toast-manager-joke-41 = 恥ずかしさ RTA any%
toast-manager-joke-42 = 就職の面接でも「テスト」ボタンをクリックしますか？
toast-manager-joke-43 = Brain.exe は動作を停止しました
toast-manager-joke-44 = おめでとうございます、自分でやらかしましたね。
toast-manager-joke-45 = 通知も共感性羞恥を感じています。
toast-manager-joke-46 = 最高のパフォーマンスです。これが頂点です。
toast-manager-joke-47 = 「テスト」と、はっきり書いてありましたよね？
toast-manager-joke-48 = 読むのはタダですよ。
toast-manager-joke-49 = 誇れるクリックではありませんね。
toast-manager-joke-50 = 今日は朝から騙される気満々ですね。
twitch-overlay-open-failed = Twitch のウィンドウを開けませんでした（{ $error }）。もう一度お試しください。
twitch-overlay-sign-in-other-device = 別のデバイスでサインイン
update-overlay-installed = アップデートをインストールしました
update-overlay-installed-body = 変更を適用するため StreamNook を再起動しています…
update-overlay-restarting = 再起動中…
update-overlay-failed = アップデートに失敗しました
update-overlay-failed-body = アップデート中に問題が発生しました。
update-overlay-installing = アップデートをインストール中
update-overlay-starting = アップデートを開始しています…

# Root components: command palette, drops center, notification island, device login, emote cards
continue-watching-row-title = 続きを見る
continue-watching-row-scroll-left = 左にスクロール
continue-watching-row-scroll-right = 右にスクロール
continue-watching-row-past-broadcast = 過去の配信
continue-watching-row-remove = 「続きを見る」から { $title } を削除
device-login-overlay-title = Twitch にログイン
device-login-overlay-hint-mobile = 下のリンクを開き、このコードを入力して StreamNook を承認してください。
device-login-overlay-hint-desktop = スマートフォン、または Twitch にログイン済みのブラウザで twitch.tv/activate を開き、このコードを入力してください。
device-login-overlay-tap-to-copy = タップしてコピー
device-login-overlay-click-to-copy = クリックしてコピー
device-login-overlay-tap-code = コードをタップするとコピーされます
device-login-overlay-click-code = コードをクリックするとコピーされます
device-login-overlay-open-link = { $link } を開く
device-login-overlay-open-browser = このパソコンのブラウザで開く
device-login-overlay-waiting = 承認を待っています…
emote-card-copied = { $name } をコピーしました
emote-card-copy-failed = 名前をコピーできませんでした
emote-card-looking-up = 作成者を調べています…
emote-card-copy-name = 名前をコピー
emote-sets-overlay-login-failed = 7TV のログイン画面を開けませんでした
emote-sets-overlay-now-editing = { $name } を編集中です
emote-sets-overlay-declined = { $name } からの招待を辞退しました
emote-sets-overlay-respond-failed = 招待に返信できませんでした
emote-sets-overlay-title = 7TV エモート
emote-sets-overlay-refresh = チャンネルを更新
emote-sets-overlay-pending = 保留中の招待
emote-sets-overlay-invited = さんが編集に招待しています
emote-sets-overlay-accept = 承諾
emote-sets-overlay-decline = 辞退
emote-sets-overlay-no-channels = まだどのチャンネルの 7TV エディターでもありません。ご自身のチャンネルはここに表示されます。
emote-sets-overlay-your-channel = あなたのチャンネル
emote-sets-overlay-role-owner = オーナー
emote-sets-overlay-role-editor = エディター
emote-sets-overlay-role-view-only = 閲覧のみ
emote-sets-overlay-select-channel = チャンネルを選択してください。
emote-sets-overlay-connect-title = 7TV アカウントを連携
emote-sets-overlay-connect-desc = 7TV にサインインすると、自分のチャンネルと、エディターを務めるすべてのチャンネルのエモートを管理できます。
emote-sets-overlay-waiting = 7TV を待っています…
emote-sets-overlay-connect = 7TV を連携
drops-center-claimed = ドロップを受け取りました
drops-center-claim-failed = ドロップを受け取れませんでした
drops-center-save-failed = 設定を保存できませんでした
drops-center-favorite-removed = { $game } をお気に入りから削除しました
drops-center-favorite-added = { $game } をお気に入りに追加しました
drops-center-title = Drops センター
drops-center-signin-desc = Twitch にサインインすると、ドロップを追跡し、視聴しながら報酬を受け取れます。
drops-center-approve-desc = Twitch で StreamNook を承認すると、ここにドロップが表示されます。
drops-center-approve-once-desc = StreamNook がドロップを追跡する前に、Twitch が一度だけ確認します。
drops-center-waiting-twitch = Twitch を待っています
drops-center-approve-button = Twitch で承認
drops-center-signin-button = Twitch でサインイン
drops-center-tab-campaigns = キャンペーン
drops-center-tab-inventory = インベントリ
drops-center-tab-stats = 統計
# Completes "{ plugin } is off, so { this } is hidden": the name of what the plugin collects
drops-center-collect = 受け取り
# A label before the sort choice, as in "Sort: Newest"
drops-center-sort = 並べ替え
drops-center-sort-games = ゲームを並べ替え
drops-center-sort-recommended = おすすめ順
drops-center-sort-newest = 新しい順
drops-center-sort-oldest = 古い順
drops-center-search-games = ゲームを検索
drops-center-loading = ドロップとインベントリを読み込み中…
drops-center-no-games-title = ゲームが見つかりません
drops-center-no-drops-title = 利用できるドロップがありません
drops-center-no-games-match = 「{ $query }」に一致するゲームはありません
drops-center-no-drops-desc = 現在、開催中のドロップキャンペーンはありません。また後で確認してください。
drops-center-completed-count = 受け取り済み（{ $count }）
drops-center-caught-up-title = すべて受け取り済み
drops-center-caught-up-desc = 受け取れるドロップはすべて受け取りました。
drops-center-completed = 受け取り済み
drops-center-completed-desc = これらのゲームのドロップはすべて受け取り済みです
drops-center-games-count =
    { $count ->
       *[other] { $count } 件のゲーム
    }
settings-opt-watch-to-earn = 視聴して獲得
settings-opt-all-drops = すべてのドロップ
command-palette-tip-search-title = 配信者やゲームを検索
command-palette-tip-search-subtitle = 名前を入力するだけで、Twitch、Kick、YouTube、TikTok を横断して検索します。
command-palette-tip-snippets-title = スニペットライブラリを見る
command-palette-tip-snippets-subtitle = お気に入りの登録、エイリアスの設定、独自の追加ができます
command-palette-now-playing-header = 再生中 · { $details }
command-palette-aria = コマンドパレット
command-palette-searching-channels = チャンネルを検索中…
# Said after a person's name in a mention row, then the channel name follows
dynamic-island-gifted-in = からサブギフト：
# Said after a person's name in a mention row, then the channel name follows
dynamic-island-in = チャンネル:
dynamic-island-message-deleted = モデレーターがメッセージを削除しました
# Marks a whisper you sent yourself, before the message text
dynamic-island-you = あなた:
dynamic-island-preview-replied = { $name } さんが { $channel } であなたに返信しました
dynamic-island-preview-word = { $channel } の { $name } さん
dynamic-island-preview-gift = { $name } さんが { $channel } であなたにサブをギフトしました
dynamic-island-preview-mentioned = { $name } さんが { $channel } であなたをメンションしました
dynamic-island-switched-to = { $streamer } さんが { $game } に切り替えました
dynamic-island-preview-live-game = { $streamer } さんがライブ配信中 • { $game }
dynamic-island-is-live = { $streamer } さんがライブ配信中
dynamic-island-whisper-from = { $name } さんからのウィスパー
dynamic-island-update-available = アップデートがあります
dynamic-island-drop-claimed = ドロップを受け取りました
dynamic-island-channel-points = チャンネルポイント
dynamic-island-membership-given = StreamNook メンバーシップが贈られました
dynamic-island-update-ready = StreamNook v{ $version } をダウンロードできます
dynamic-island-see-whats-new = 新機能を見る
dynamic-island-was = 以前: { $game }
dynamic-island-whisper-toast = { $name } さんからのウィスパー: { $text }
dynamic-island-badge-earned = バッジを獲得
dynamic-island-drop-reward = ドロップ報酬
dynamic-island-view = 見る
dynamic-island-gift-subscription = ギフトサブスクリプション
dynamic-island-open-channel = チャンネルを開く
dynamic-island-perks-active = 特典はすでに有効です。
dynamic-island-drop-claimed-game = ドロップを受け取りました: { $drop }（{ $game }）
dynamic-island-drop-claimed-named = ドロップを受け取りました: { $drop }
dynamic-island-reason-watch = 視聴
dynamic-island-reason-watch-streak = 連続視聴
dynamic-island-reason-claim = ボーナスチェスト
dynamic-island-reason-automation = オートメーション
dynamic-island-reason-raid = レイド
dynamic-island-reason-prediction = 予想
dynamic-island-reason-bits = ビッツ
dynamic-island-reason-sub = サブスクリプション
dynamic-island-reason-gift-sub = ギフトサブ
dynamic-island-points-more-channels = { $list } ほか { $count } 件
dynamic-island-channels-count =
    { $count ->
       *[other] { $count } チャンネル
    }
dynamic-island-from-channels =
    { $count ->
       *[other] { $count } チャンネルから
    }
# The unit after a channel points balance, when the channel has no name for its points
dynamic-island-points-word = ポイント
dynamic-island-badge-new = 新しいバッジ
dynamic-island-badge-now-available = 配布中
dynamic-island-badge-coming-soon = まもなく
dynamic-island-badge-ended = 終了
dynamic-island-badge-line-new = 新しいバッジがあります
dynamic-island-badge-line-available = バッジを配布中です
dynamic-island-badge-line-coming-soon = バッジがまもなく登場します
dynamic-island-new-drops = 新しいドロップがあります
dynamic-island-new-campaigns =
    { $count ->
       *[other] 新しいキャンペーン { $count } 件
    }
dynamic-island-new-campaigns-toast =
    { $count ->
       *[other] { $game }: 新しいキャンペーンが { $count } 件あります
    }
dynamic-island-new-drops-for = { $game } の新しいドロップ
dynamic-island-new-campaigns-available =
    { $count ->
       *[other] 新しいキャンペーンが { $count } 件あります
    }
dynamic-island-just-now = たった今
dynamic-island-mark-all-read = すべて既読にする
dynamic-island-mark-mentions-read = メンションを既読にする
dynamic-island-mark-highlights-read = ハイライトを既読にする
dynamic-island-mark-whispers-read = ウィスパーを既読にする
dynamic-island-notifications = 通知
dynamic-island-notifications-unread = 通知、未読 { $count } 件
dynamic-island-refresh-streaks = 連続視聴を更新
dynamic-island-open-whispers = ウィスパーを開く
dynamic-island-notification-settings = 通知設定
dynamic-island-mark-read = 既読
dynamic-island-sounds-off = 通知音はオフです
dynamic-island-streaks = 連続視聴
dynamic-island-nothing-new = 新しい通知はありません
dynamic-island-row-switched-to = { $game } に切り替え
dynamic-island-row-streaming = 配信中
dynamic-island-row-offline = オフライン
dynamic-island-membership-title = StreamNook メンバーシップ
dynamic-island-membership-permanent = 誰かがメンバーシップを贈ってくれました。期限はありません。
dynamic-island-membership-active = 誰かがメンバーシップを贈ってくれました。特典はすぐに有効になります。
dynamic-island-update-title = アップデートがあります
dynamic-island-drop-claimed-title = ドロップを受け取りました
dynamic-island-points-earned = ポイントを獲得
dynamic-island-mark-as-read = 既読にする
dynamic-island-unmute-chat = このチャットのミュートを解除
dynamic-island-mute-chat = このチャットをミュート
dynamic-island-remove-notification = 通知を削除

# Settings: live alert channels, membership, moderation, notifications, platform accounts, player, plugins
live-alert-channels-modal-title = 通知を受け取るチャンネル
live-alert-channels-modal-copy-from-twitch = Twitch からコピー
live-alert-channels-modal-copying = Twitch のベル設定をコピー中…
live-alert-channels-modal-copy-hint = Twitch で通知ベルがオフのチャンネルをすべてミュートします。
live-alert-channels-modal-search = チャンネルを検索
live-alert-channels-modal-loading = フォロー中のチャンネルを読み込み中…
live-alert-channels-modal-load-failed = フォロー中のチャンネルを読み込めませんでした。閉じてからもう一度開いてください。
live-alert-channels-modal-none = フォロー中のチャンネルが見つかりません。
live-alert-channels-modal-no-match = 一致するチャンネルがありません。
live-alert-channels-modal-alerts-on = { $name } のライブ通知: オン
live-alert-channels-modal-alerts-off = { $name } のライブ通知: オフ
live-alert-channels-modal-turn-off = { $name } のライブ通知をオフにする
live-alert-channels-modal-turn-on = { $name } のライブ通知をオンにする
live-alert-channels-modal-truncated = 表示されるのは最初の 2,000 件のフォローのみです。
membership-section-pill-active = 有効
membership-section-pill-ending = 終了予定
membership-section-pill-past-due = 支払い遅延
membership-section-pill-canceled = 解約済み
membership-section-title = StreamNook メンバーシップ
membership-section-subtitle = サポーター状況と継続期間
membership-section-member-since = 加入日
membership-section-member-since-value = { $date } · { $count ->
       *[other] { $shown } 日
    }
membership-section-total-months = 合計月数
membership-section-total-with-gifts = { $total } · ギフト { $gifted } か月分が未反映
membership-section-ends-on = 終了日
membership-section-renews-on = 更新日
membership-section-ended-on = 終了した日
membership-section-canceled-on = 解約日
membership-section-last-payment = 最後の支払い
membership-section-stays-active = サブスクリプションは { $date } まで有効です。獲得したバッジやアンロックはそのままご利用いただけます。
mod-slider-steps-type-hint = 45m、2h、3d のように時間を入力して Enter を押してください
mod-slider-steps-custom-aria = カスタムのタイムアウト時間
mod-slider-steps-custom-length = カスタム時間…
mod-slider-steps-add-aria = タイムアウト時間を追加
mod-slider-steps-remove = { $length } を削除
mod-slider-steps-ban = BAN
moderation-card-settings-kind-timeout = タイムアウト
moderation-card-settings-kind-ban = BAN
moderation-card-settings-kind-unban = BAN 解除
moderation-card-settings-kind-warning = 警告
moderation-card-settings-type-hint = 45m、2h、3d のように 14 日まで入力できます。
moderation-card-settings-custom-length = カスタム時間…
moderation-card-settings-save-failed = その時間は保存できませんでした
moderation-card-settings-swipe-desc-left = メッセージを左にスワイプし、さらに引くと長いタイムアウトになります。BAN は短く長押しが必要です。
moderation-card-settings-swipe-desc-right = メッセージを右にスワイプし、さらに引くと長いタイムアウトになります。BAN は短く長押しが必要です。
moderation-card-settings-remove = { $length } を削除
moderation-card-settings-add-length = 時間を追加
moderation-card-settings-add-option = + 追加
moderation-card-settings-lengths-desc-tap = タップして変更します。クイックタイムアウトはすべてこの 4 つを使います。
moderation-card-settings-lengths-desc-pick = 選んで変更します。クイックタイムアウトはすべてこの 4 つを使います。
moderation-card-settings-length-n = タイムアウト時間 { $n }
moderation-card-settings-button-label = ボタン名
moderation-card-settings-label-example = 例: ネタバレ
moderation-card-settings-what-it-does = 動作
moderation-card-settings-length = 時間
moderation-card-settings-timeout-length = タイムアウト時間
moderation-card-settings-remove-button = このボタンを削除
moderation-card-settings-reason-warn = 相手に表示する理由(空欄の場合は毎回確認)
moderation-card-settings-reason-optional = 相手に表示する理由(任意)
moderation-card-settings-reason-example = 例: ネタバレはご遠慮ください
moderation-card-settings-add-button = ボタンを追加
settings-row-auto-switch-profile-when-live = ライブ中にプロフィールを自動切り替え
settings-desc-switches-to-a-chat-profile-f88f = OBS、Streamlabs、Prism Live Studio の起動中は、配信者モードがオフでも自動でチャットプロファイルに切り替えます。
moderation-settings-reason-example-spam = スパム
moderation-settings-reason-example-hate = ヘイトスピーチ
moderation-settings-reason-example-backseating = バックシート(口出し)
moderation-settings-reason-example-evasion = BAN 回避
moderation-settings-connected-as = { $login } として接続中です。ルームはモデレーター権限を確認し、このアカウントで開きます。アカウントを切り替えるかアクセスを取り消すには、接続を解除してください。
moderation-settings-opening-browser = ブラウザを開いています...
moderation-settings-sample-banned = BAN 済み
moderation-settings-color-tip = { $label }の色
moderation-settings-nuke-example-ban = 直近 5 分に「spam」を含む人を BAN し、その後 1 分間も一致する人を BAN し続けます。
moderation-settings-nuke-example-timeout = 直近 10 分の raid/follow4follow パターンに 10 分のタイムアウト。
moderation-settings-nuke-example-delete = 直近 1 時間の一致するメッセージをすべて削除します。
notifications-settings-help-live = 配信が始まった瞬間に通知します。クリックすると配信が開きます。
notifications-settings-help-favorite-live = Twitch でフォローしていないお気に入りも対象です。クリックすると配信が開きます。
notifications-settings-help-favorite-category = 変更前と変更後のカテゴリーを伝えます。1 チャンネルにつき数分に 1 回までです。クリックすると配信が開きます。
notifications-settings-help-mentions = そのチャットが画面に表示されていないときに通知します。クリックするとそのメッセージのチャットが開きます。
notifications-settings-help-whispers = 新しいウィスパーごとに通知します。クリックすると会話が開きます。
notifications-settings-help-drops = StreamNook が受け取ったドロップごとに通知で知らせます。新しいドロップ: 起動時にお気に入りカテゴリーを確認し、獲得できる新しいドロップがあればお知らせします。
notifications-settings-help-gift-subs = そのとき視聴していなかったチャンネルでも通知します。
notifications-settings-help-twitch-rewards = 獲得したバッジや受け取り待ちのドロップ報酬を、獲得方法にかかわらず名前付きでお知らせします。
notifications-settings-help-channel-points-windows = チャンネルのアイコンと、そのチャンネル独自のポイント名で表示します。StreamNook がバックグラウンドのときは、視聴で得たポイントは表示されません。各チャンネルはこのセッションで獲得した内容を 1 件だけアクションセンターに残し、同じチャンネルの新しい通知が古い通知を置き換えます。「報酬ボタン」はチャンネルの報酬を開くボタンを追加し、「次の報酬」はまだ手が届かない最も安い報酬までの進捗バーを追加します。どちらもシステム通知が必要です。
notifications-settings-help-channel-points = チャンネルのアイコンと、そのチャンネル独自のポイント名で表示します。StreamNook がバックグラウンドのときは、視聴で得たポイントは表示されません。
notifications-settings-help-predictions = StreamNook がバックグラウンドのときに、選択肢と予想の受付が続く時間をお知らせします。クリックすると配信が開きます。
notifications-settings-help-legendary-chests = 手に入れてから数分以内に、どのデバイスでもお知らせします。クリックするとエモートコレクションが開きます。
notifications-settings-help-updates = 更新内容の変更履歴を開きます。オフにしても、タイトルバーの更新ボタンと変更履歴の「更新を確認」は残ります。
notifications-settings-save-failed = 変更を保存できませんでした。
notifications-settings-gift-preview-failed = ギフトサブのプレビューに失敗しました。ログを確認してください
notifications-settings-reward-preview-failed = 報酬のプレビューに失敗しました: { $error }
notifications-settings-sample-failed = サンプルを表示できませんでした: { $error }
notifications-settings-edge-distance-label = 端からのトーストの距離
notifications-settings-mac-denied = macOS の設定で StreamNook の通知がオフになっているため、許可するまで StreamNook の外では通知が届きません。
notifications-settings-open-mac-settings = macOS の設定を開く
notifications-settings-choose = 選択
notifications-settings-sound-aria = 通知音
notifications-settings-sound-volume-aria = 通知音の音量
notifications-settings-test = テスト
notifications-settings-unmute = ミュート解除
notifications-settings-unmute-channel = { $channel } のミュートを解除
notifications-settings-about-title = 通知について
notifications-settings-about-body = 通知は、Dynamic Island(上部の通知センター)、好きな角や端に出るトーストポップアップ、またはその両方に表示でき、別のアプリを使っているときは { $system } 通知としても届きます。クリックすると操作が実行されます。ライブ通知は配信を開始し、ウィスパーは会話を開き、アップデートは更新ページに移動します。
platform-account-rows-title = その他のプラットフォーム
platform-account-rows-intro = これらのいずれかで視聴すると、そのアカウントがフォロー、チャット、それで解除できる機能に使われます。StreamNook のバッジとアトモスフィアも、StreamNook で視聴している他の人には、そちらでのあなたのメッセージに表示されます。
platform-account-rows-tiktok = TikTok では、サインインするとフォロー中のクリエイターのうちライブ中の人も表示され、18 歳以上向けの LIVE も再生できます。StreamNook のバッジは TikTok のメッセージには表示されません。
platform-account-rows-not-connected = 未接続
platform-account-rows-channels = { $label } · { $count ->
       *[other] { $count } チャンネル
    }
platform-account-rows-cosmetics-on = コスメティックはオン
platform-account-rows-switch-channel-tip = チャンネルを切り替え(チャンネルごとに別のサブスクリプションがあります)
platform-account-rows-switch-channel = YouTube チャンネルを切り替え
platform-account-rows-disconnect = { $name } を切断
player-settings-priority-order = 優先順
player-settings-priority-order-hint = 視聴者数の多いチャンネルに頼る前に、このリストで最初にライブ中のチャンネルへ切り替えます。
player-settings-priority-placeholder = Twitch のユーザー名を追加...
player-settings-priority-add-aria = 自動切り替えの優先チャンネルを追加
player-settings-priority-move-up = { $name } を上へ
player-settings-priority-move-down = { $name } を下へ
player-settings-priority-remove = { $name } を削除
settings-row-advance-queue-when-stream-ends = 配信終了時にキューを進める
settings-desc-automatically-load-the-next-channel-95b5 = 現在の配信がオフラインになったら、配信キューの次のチャンネルを自動で読み込みます。
settings-row-switch-queue-if-category-changes = カテゴリー変更でキューを進める
settings-desc-automatically-advance-to-the-next-a81c = 配信者が別のゲームやカテゴリーに変えたら、配信キューの次のチャンネルへ自動で進みます。
settings-row-skip-offline-queued-streams = オフラインのキュー項目をスキップ
settings-desc-pass-over-offline-channels-in-fee4 = ライブ中の配信が見つかるまで、配信キューのオフラインのチャンネルを飛ばします。オフラインの項目はそのまま残ります。
player-settings-wheel-notch = ホイール 1 目盛りあたりの音量
player-settings-media-keys-pending = まだ反映されていません。再起動すると、視聴中の配信が開き直されます。
player-settings-restarting = 再起動中…
player-settings-restart-now = 今すぐ再起動
player-settings-quality-aria = 既定の配信画質
player-settings-latency-help = 自動では、低遅延エンジンが対応するチャンネルで { $ll } 秒、その他の低遅延配信で { $promotion } 秒、通常遅延の配信で { $plain } 秒遅れで再生します。自分で数値を決めると 3 つすべてを上書きします。最も小さい遅延は、安定した接続がないと滑らかに再生できません。
player-settings-latency-help-mobile = 変更を反映するには配信を開き直してください。自動では、低遅延エンジンが対応するチャンネルで { $ll } 秒、その他の低遅延配信で { $promotion } 秒、通常遅延の配信で { $plain } 秒遅れで再生します。自分で数値を決めると 3 つすべてを上書きします。最も小さい遅延は、安定した接続がないと滑らかに再生できません。
player-settings-audio-boost-desc = 大きい音と小さい音をならし、ソースより少し大きく再生します。音量を 100% 以上に上げたときの耳障りな音割れはありません。
player-settings-show-advanced = 詳細コントロールを表示
player-settings-song-id-desc = /song コマンドとプレーヤーの音楽ボタンは、配信の音を数秒聞いて曲名を調べます。
plugins-settings-this-system = このシステム
plugins-settings-registered = フォルダーから { $name } を登録しました(有効にするまで無効です)
plugins-settings-source-added = ソース「{ $name }」を追加しました(キー { $key })
plugins-settings-tab-discover = 見つける
plugins-settings-tab-installed = インストール済み
plugins-settings-tab-sources = ソース
plugins-settings-search = プラグインを検索
plugins-settings-none-for-os-title = { $os } 向けのプラグインはまだありません
plugins-settings-none-for-os-body = ソースは問題なく読み込まれました。{ $count ->
       *[other] 含まれる { $count } 件のプラグインは、他のシステム向けのビルドのみです。{ $os } 向けのビルドが公開されると、ここに表示されます。
    }
plugins-settings-empty-title = 表示できるプラグインがありません
plugins-settings-empty-unreachable = どのソースにも接続できませんでした。接続を確認するか、「ソース」でソースを追加してください。
plugins-settings-empty-hint = ソースから承認されたプラグインがここに表示されます。さらに見るには、「ソース」でソースを追加してください。
plugins-settings-no-match = 検索に一致するプラグインはありません。
plugins-settings-by = 作者: { $author }
plugins-settings-needs-app = StreamNook { $version } が必要
plugins-settings-update = 更新
plugins-settings-get = 入手
plugins-settings-installed-empty-title = まだ何もインストールされていません。
plugins-settings-installed-empty-hint = 「見つける」でプラグインを探しましょう。
plugins-settings-open-discover = 「見つける」を開く
plugins-settings-manage-sources = ソースを管理
plugins-settings-updates-available = { $count ->
       *[other] { $count } 件のプラグインに更新があります
    }
plugins-settings-update-all = すべて更新
plugins-settings-dev = 開発
plugins-settings-version-by = v{ $version } 作者: { $author }
plugins-settings-hide-details = 詳細を隠す
plugins-settings-details = 詳細
plugins-settings-uninstall = アンインストール
plugins-settings-updated-to = { $version } に更新しました
plugins-settings-whats-new = 新機能
plugins-settings-what-it-can-do = できること
plugins-settings-login-revoked = Twitch ログイン · 取り消し済み
plugins-settings-login-allowed = Twitch ログイン · 許可済み
plugins-settings-sign-in-again = 再度サインイン
plugins-settings-allow = 許可
plugins-settings-revoke = 取り消す
plugins-settings-from-local = ローカルフォルダーから
plugins-settings-from-source = 提供元: { $source }
plugins-settings-official = 公式
plugins-settings-source-key = { $url } · キー { $key }
plugins-settings-remove-source = ソースを削除
plugins-settings-no-sources = ソースはまだありません。公式の StreamNook インデックスはこのビルドでは利用できません。コミュニティソースは URL で追加できます。
plugins-settings-source-url-aria = ソースインデックスの URL
plugins-settings-add-source = ソースを追加
plugins-settings-add-source-confirm = コミュニティのプラグインソースを追加しますか? StreamNook はコミュニティソースの掲載内容を審査も配信もしないので、信頼できるものだけを追加してください。ソースの署名キーは追加時に検証して固定され、今後の更新も同じキーで署名されている必要があります。
plugins-settings-add-community-source = コミュニティソースを追加
plugins-settings-folder-aria = プラグインフォルダーのパス
plugins-settings-register = 登録
plugins-settings-register-folder = プラグインフォルダーを登録

# Panels: activity feed, badge strips, mentions, title bar, whispers, small shared controls
activity-feed-widget-gifted = ギフト
activity-feed-widget-gifted-subs =
    { $count ->
       *[other] サブスク
    }
activity-feed-widget-gifted-memberships =
    { $count ->
       *[other] メンバーシップ
    }
activity-feed-widget-folded-subs =
    { $count ->
       *[other] サブスク{ $count }件
    }
activity-feed-widget-sent = 送信
activity-feed-widget-via-prime = Prime経由
# Short for "months" in a subscription chip, such as "3 mo"
activity-feed-widget-months = { $count }か月
# A subscriber's gift or sub streak, shown as "5 streak"
activity-feed-widget-streak = { $count }連続
# A multi-month sub chip with no tier, such as "3× sub"
activity-feed-widget-stat-months-sub = { $months }× サブスク
activity-feed-widget-stat-raiders =
    { $count ->
       *[other] レイド{ $count }人
    }
activity-feed-widget-stat-bits =
    { $count ->
       *[other] { $count } ビッツ
    }
activity-feed-widget-stat-likes =
    { $count ->
       *[other] いいね{ $count }件
    }
# "new" events since the feed was folded, such as "3 new"
activity-feed-widget-new = 新着{ $count }件
activity-feed-widget-folded-aria = アクティビティ: 新着{ $count }件。フィードを開く
activity-feed-widget-empty = 登録元のサブスク、レイド、ギフトなどのイベントがここに表示されます。
activity-feed-widget-fold-tip = 1行に折りたたむ
activity-feed-widget-title = アクティビティ
activity-feed-widget-this-stream = この配信
activity-feed-widget-currency-tip = YouTubeのスーパーチャットをこの通貨に換算
activity-feed-widget-super-chat = スーパーチャット
# Short for "original", shown when Super Chats are not converted
activity-feed-widget-original = 元
activity-feed-widget-filter-tip = アクティビティフィードに表示するイベントを選択
activity-feed-widget-clear-confirm-tip = もう一度クリックするとこの表示をクリア
activity-feed-widget-clear-tip = 表示中のアクティビティ履歴をクリア
activity-feed-widget-clear-confirm = クリア?
activity-feed-widget-show-in-activity = アクティビティに表示
badge-category-card-label = カテゴリー
badge-category-card-browse = このカテゴリーを見る
badge-channel-card-label = チャンネル
badge-channel-chip-watch = { $name }を視聴
# Tooltip name of a small red dot that marks a channel as live
badge-channel-chip-live = ライブ中
badge-eligible-categories-title = 対象カテゴリー
reward-catch-up-subs =
    { $count ->
       *[other] サブスク{ $count }件分
    }
reward-catch-up-watching = の視聴時間
reward-catch-up-passes =
    { $count ->
       *[other] イベントパス
    }
reward-catch-up-note-shared-badges = 同じカテゴリー内のサブスクと視聴時間は、そのカテゴリーのすべてのバッジに対してカウントされるため、1回だけ合算されます。サブスクは米国価格の$5.99で計算しています。
reward-catch-up-note-shared-emotes = 同じカテゴリー内のサブスクと視聴時間は、そのカテゴリーのすべてのエモートに対してカウントされるため、1回だけ合算されます。サブスクは米国価格の$5.99で計算しています。
reward-catch-up-note-random-badges =
    { $count ->
       *[other] バッジ{ $count }個はランダムに入手するため、さらに時間がかかる場合があります。
    }
reward-catch-up-note-random-emotes =
    { $count ->
       *[other] エモート{ $count }個はランダムに入手するため、さらに時間がかかる場合があります。
    }
reward-catch-up-note-unpriced-badges =
    { $count ->
       *[other] バッジ{ $count }個は合算できる費用がありません(ビッツ、クリエイターのタスクなど)。
    }
reward-catch-up-note-unpriced-emotes =
    { $count ->
       *[other] エモート{ $count }個は合算できる費用がありません(ビッツ、クリエイターのタスクなど)。
    }
reward-catch-up-note-estimated-badges = 一部の数値はTwitchではなく、バッジの説明文から取得しています。
reward-catch-up-note-estimated-emotes = 一部の数値はTwitchではなく、エモートの説明文から取得しています。
reward-catch-up-label-at-least = 追いつくには最低でも
reward-catch-up-label = 追いつくには
# { $channels } is a list of channel names, such as "a, b and c"
reward-earn-only-on = { $channels }のみ
reward-earn-only-on-count =
    { $count ->
       *[other] { $count }チャンネルのみ
    }
# { $channels } is a list of channel names, such as "a, b and c"
reward-earn-counts-only-on = { $channels }でのみカウントされます
reward-earn-random-tip-badges = { $count }種類のバッジからランダムに1つ入手します
reward-earn-random-tip-emotes = { $count }種類のエモートからランダムに1つ入手します
# Short label for a random draw, such as "1 of 3 at random"
reward-earn-random = { $count }個からランダムに1つ
evolution-picker-equip-failed = Twitchに受け付けてもらえませんでした。しばらくしてからもう一度お試しください。
evolution-picker-claim-failed = Twitchで受け取れませんでした。しばらくしてからもう一度お試しください。
# The Pokémon evolution event strip above the missing badges
evolution-picker-title = 進化
evolution-picker-hide-tip = 次のポケモンイベントまで非表示にする
evolution-picker-hide-aria = 進化を非表示
evolution-picker-pick = 進化させるポケモンを選択 · 一度に1体まで
# { $status } is the strip's status text and { $when } is when the event ends, such as "in 3 days"
evolution-picker-status-ends = { $status } · 終了 <when>{ $when }</when>
evolution-picker-day-label = { $total }日中{ $done }日目まで完了
# { $from } is the badge being evolved and { $to } is the badge it becomes
evolution-picker-evolve = { $from }を{ $to }に進化させる
evolution-picker-this-badge = このバッジ
evolution-picker-locked-named-tip = { $to } へ進化させるには、先にリワードドロップで { $name } バッジを獲得してください。
evolution-picker-locked-base-tip = { $to } へ進化させるには、先にこのキャンペーンのリワードドロップで進化前バッジを獲得してください。
evolution-picker-locked-row-tip = { $reason } · 先にリワードドロップで進化前バッジを獲得してから、この進化ラインに切り替えて進捗を貯めてください。
reward-strip-title = 未入手・今すぐ入手可能
reward-strip-checking = Twitchを確認中
# { $when } is the time until the soonest item closes, such as "in 3 days"
reward-strip-next-closes = 次の終了は <when>{ $when }</when>
reward-strip-last-checked = 最終確認は少し前です
reward-strip-failed-badges = Twitchからバッジを読み込めませんでした。更新してもう一度お試しください。
reward-strip-failed-emotes = Twitchからエモートを読み込めませんでした。更新してもう一度お試しください。
reward-strip-empty-badges = 今入手できるバッジはすべて持っています。
reward-strip-empty-emotes = 今入手できるエモートはすべて持っています。
reward-strip-show-fewer = 表示を減らす
reward-strip-show-all = { $count }件すべて表示
# Screen reader label of the button that opens an item's details
reward-strip-details = { $title }の詳細
# Credit label in front of the names, such as "Requested by Anna and Ben"
release-notes-requested-by = リクエスト:
# Credit label in front of the names, such as "Reported by Anna and Ben"
release-notes-reported-by = 報告:
release-notes-empty = リリースノートはありません。
donate-button-fundraising-for = 募金の対象
donate-button-aria = { $name }に寄付する
donate-button-label = 寄付
my-clips-panel-title = マイクリップ
my-clips-panel-link-copied = リンクをコピーしました
my-clips-panel-copy-failed = リンクをコピーできませんでした
my-clips-panel-remove-failed = クリップを削除できませんでした
my-clips-panel-count =
    { $count ->
       *[other] { $count }件のクリップ
    }
my-clips-panel-empty-title = クリップはまだありません
my-clips-panel-empty-body = 作成したクリップはここに表示されます。
# Fallback title of a clip that has none
my-clips-panel-clip = クリップ
my-clips-panel-copy-link-aria = { $title }のリンクをコピー
my-clips-panel-remove-tip = マイクリップから削除
my-clips-panel-remove-aria = { $title }をマイクリップから削除
card-hovers-partner = パートナー
# { $shown } is the follower count already shortened, such as "1.2K"
card-hovers-followers =
    { $count ->
       *[other] フォロワー{ $shown }人
    }
# { $uptime } is how long the stream has been live, such as "2h 5m"
card-hovers-live-for = 配信時間 { $uptime }
tag-page-remove-tag = { $tag }を削除
# { $name } is the sender and { $channel } the channel name; the name is shown bold
streamnook-alert-toast-headline = #{ $channel }の<name>{ $name }</name>
mention-notify-dispatch-view = 見る
mention-notify-dispatch-reply = { $channel }で{ $sender }さんがあなたに返信しました
mention-notify-dispatch-gift = { $channel }で{ $sender }さんがあなたにサブスクをギフトしました
# A watched word was said in the channel
mention-notify-dispatch-word = { $channel }の{ $sender }さん
mention-notify-dispatch-mention = { $channel }で{ $sender }さんがあなたをメンションしました
# { $name } is the StreamNook member and { $channel } the channel they wrote in
streamnook-user-alert-dispatch-headline = #{ $channel }の{ $name }
streamnook-user-alert-dispatch-view = 見る
use-inbox-focus-missing = そのメンションは受信ボックスにもうありません
# Said after the sender's name in a card, such as "Anna mentioned you"
mention-context-card-kind-mention = があなたをメンション
# Said after the sender's name in a card, such as "Anna replied to you"
mention-context-card-kind-reply = があなたに返信
# Said after the sender's name in a card, such as "Anna matched a highlight"
mention-context-card-kind-word = がハイライトに一致
# Said after the sender's name in a card, such as "Anna gifted you a sub"
mention-context-card-kind-gift = がサブスクをギフト
mention-context-card-older = チャット履歴より前
mention-context-card-fold = 1行に折りたたむ
mention-context-card-removed = モデレーターがメッセージを削除しました
mention-pins-paused-tip = 一時停止中。ピンの時間はStreamNookを使っている間だけ進みます。
mention-pins-paused = 一時停止中
# Screen reader label of a pinned mention row; { $name } is the sender
mention-pins-open-reply = { $name }さんがあなたに返信しました。開く
# Screen reader label of a pinned mention row; { $name } is the sender
mention-pins-open-mention = { $name }さんがあなたをメンションしました。開く
mention-pins-dismiss = この固定メンションを閉じる
mention-pins-count =
    { $count ->
       *[other] 固定メンション{ $count }件
    }
# { $count } pinned mentions, then how many more cards are folded into the stack
mention-pins-count-more =
    { $count ->
       *[other] 固定メンション{ $count }件
    } · { $more ->
       *[other] ほかにカード{ $more }枚
    }
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-mention = があなたをメンション ·
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-reply = があなたに返信 ·
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-word = がハイライトに一致 ·
# Said after the sender's name in an inbox row; the channel name follows it
mentions-list-kind-gift = がサブスクをギフト ·
mentions-list-unmute = このチャットのミュートを解除
mentions-list-mute = このチャットをミュート
mentions-list-removed = モデレーターがメッセージを削除しました
mentions-list-you-whispered = あなたがウィスパー
mentions-list-whispered-you = からウィスパー
# Number of unread whispers in a conversation, such as "3 new"
mentions-list-new = 新着{ $count }件
mentions-list-mark-read = 既読にする
mentions-list-title = 受信ボックス
mentions-list-clear-confirm = メンションを削除してウィスパーを非表示にしますか?
mentions-list-mark-all-read = すべて既読にする
mentions-list-empty-title = まだ何もありません
mentions-list-empty-body = メンション、返信、ウィスパーがここに表示されます。
# { $shown } is a short viewer count such as "1.2K"; the number is shown stronger than the word
channel-result-row-watching = <count>{ $shown }</count><rest>人が視聴中</rest>
channel-result-row-live = ライブ
channel-result-row-offline = オフライン
# { $shortcut } is a key combination such as "Ctrl+Enter"
channel-result-row-add-multinook-tip = MultiNookに追加 ({ $shortcut })
channel-result-row-add-multinook = MultiNookに追加
# { $platforms } is a list of platform names, such as "Twitch and Kick"
account-stack-signed-in-to = { $platforms }にサインイン済み
account-stack-sign-in-again = 再度サインイン
account-stack-accounts = アカウント
# Status of a connected account whose sign-in ran out
account-stack-expired = 期限切れ
account-stack-reconnect = 再接続
account-stack-your-clips = マイクリップ
account-stack-manage = アカウントを管理
drop-preview-kind-badge = チャットバッジ
drop-preview-kind-emote = エモート
drop-preview-kind-item = ゲーム内アイテム
drop-preview-minutes-left = 残り{ $count }分
drop-preview-to-go-minutes = あと{ $minutes }分
drop-preview-to-go-hours-minutes = あと{ $hours }時間{ $minutes }分
drop-preview-to-go-hours = あと{ $hours }時間
# { $channel } is the channel being watched for the drop
drops-preview-card-watching = { $channel }を視聴中
# Shown after the minutes watched, such as "30 / 60 min"
drops-preview-card-required-minutes = { $count }分
# Which reward in a campaign is being earned, such as "2 of 4"
drops-preview-card-tier-of = { $total }個中{ $index }個目
drops-preview-card-rewards =
    { $count ->
       *[other] 報酬{ $count }個
    }
drops-preview-card-all = すべてのDrops
# { $shortcut } is a key combination such as "Ctrl+K"
title-bar-search-tip = 検索 ({ $shortcut })
window-actions-return-multinook = MultiNookに戻る
window-actions-enter-multinook = MultiNookを開く
window-actions-open-multichat = MultiChatを開く
window-actions-stream-queue = 配信キュー
window-caption-buttons-minimize = 最小化
window-caption-buttons-restore = 元に戻す
window-caption-buttons-maximize = 最大化
# { $query } is the text typed into the tag search box
category-search-box-matching = 「{ $query }」に一致するタグ
category-search-box-suggested = おすすめのタグ
# { $tag } is the text the person typed, offered as a tag to filter by; it is shown bold
category-search-box-filter-by-tag = タグで絞り込む <tag>「{ $tag }」</tag>
glass-select-placeholder = 選択…
hype-train-chip-name = ハイプトレイン
# { $name } is the hype train's name and { $level } its level number
hype-train-chip-level = { $name } レベル{ $level }
# { $query } is the text typed into the tag search box
stream-tag-search-box-matching = 「{ $query }」に一致するタグ
whisper-view-delivery-sending = 送信中…
whisper-view-delivery-sent = 送信済み
whisper-view-delivery-checking = 確認中…
whisper-view-delivery-delivered = 配信済み
whisper-view-delivery-not-delivered = 未配信
# { $count } is the number of characters Twitch kept of the whisper
whisper-view-cut =
    { $count ->
       *[other] Twitchがこのウィスパーを{ $count }文字に切り詰めました。
    }
whisper-view-sync-added =
    { $count ->
       *[other] 新しいメッセージを{ $count }件追加しました
    }
whisper-view-sync-up-to-date = 最新の状態です
whisper-view-sync-partial = 古いメッセージの一部はまだTwitch上にあります
whisper-view-sync-still-running = 同期中…
whisper-view-sync-no-session = Twitchにサインインしてウィスパーを読み込む
whisper-view-sync-wrong-session = twitch.tvに再度サインインしてウィスパーを読み込む
# { $reason } is the reason the refresh failed, as given by Twitch
whisper-view-sync-failed = 更新できませんでした: { $reason }
# { $time } is a clock time, such as "9:41 PM"
whisper-view-today = 今日 · { $time }
whisper-view-yesterday = 昨日
whisper-view-live = ライブ
# { $shown } is the viewer count already shortened, such as "1.2K"
whisper-view-watching =
    { $count ->
       *[other] { $shown }人が視聴中
    }
whisper-view-syncing = Twitchと同期中…
whisper-view-synced = Twitchと同期済み
whisper-view-synced-just-now = たった今Twitchと同期しました
whisper-view-synced-minutes-ago = { $minutes }分前にTwitchと同期しました
# { $reason } is why the whisper was not delivered, as given by Twitch
whisper-messages-not-delivered-reason = 未配信。{ $reason }
whisper-messages-discard = 破棄
whisper-messages-deleted = メッセージは削除されました
# Marks a whisper that was edited after it was sent
whisper-messages-edited = 編集済み
# { $name } is the name of a 7TV emote that is not listed publicly
whisper-parts-unlisted-tip = { $name } · 非公開の7TVエモート · クリックで表示
whisper-parts-unlisted-aria = 非公開の7TVエモート{ $name }を表示

# Root components: user profile card, video player, viewers, whispers, watch streaks
vod-card-marks-watched = 視聴済み
vod-card-marks-watched-percent = { $percent }%視聴済み
vod-card-marks-live-now = ライブ配信中
vod-chapters-menu-title = チャプター
watch-streak-banner-failed = 完了できませんでした。もう一度お試しください。
watch-streak-banner-shared = 視聴ストリークをシェアしました
watch-streak-banner-sharing = 視聴ストリークをシェア中
watch-streak-banner-sends-next = 次のメッセージと一緒に送信されます
watch-streak-banner-cancel = シェアをキャンセル
watch-streak-banner-title = 視聴ストリーク
watch-streak-banner-streams =
    { $count ->
       *[other] { $count }配信
    }
watch-streak-banner-bonus = シェアで+{ $points }ポイント
watch-streak-banner-dismiss = 視聴ストリークを閉じる
watch-streaks-panel-share-refused = 現在、Twitchがこのストリークのシェアを受け付けませんでした。
watch-streaks-panel-claim-failed = 視聴ストリークを受け取れませんでした。
watch-streaks-panel-checking = フォロー中・お気に入りのライブチャンネルを確認中...
watch-streaks-panel-empty-title = 現在アクティブなストリークはありません
watch-streaks-panel-empty-body = フォロー中・お気に入りのライブチャンネルのアクティブなストリークがここに表示され、ワンクリックで受け取れます。
# Shown right after the streak number, so it continues "5" as "5-stream watch streak"
watch-streaks-panel-streak-suffix = 連続視聴
watch-streaks-panel-claim-bonus = +{ $points }を受け取る
watch-streaks-panel-claim = 受け取る
watch-streaks-panel-shared = シェア済み
watch-streaks-panel-active = アクティブ
viewers-panel-role-broadcaster = 配信者
viewers-panel-role-moderators = モデレーター
viewers-panel-role-vips = VIP
viewers-panel-role-viewers = 視聴者
viewers-panel-subtitle-truncated = { $total }人中{ $shown }人を表示中。モデレーターは全員を確認できます。
viewers-panel-subtitle = ここにいる全員(役割別)
viewers-panel-subtitle-loading = チャットにいる人を読み込み中
viewers-panel-title = チャット参加者
viewers-panel-refresh = 視聴者リストを更新
viewers-panel-back = チャットに戻る
viewers-panel-find = ユーザーを探す
viewers-panel-find-aria = 視聴者リストからユーザーを探す
viewers-panel-matches =
    { $count ->
       *[other] { $shown }件一致
    }
viewers-panel-loading = 視聴者を読み込み中
viewers-panel-reauth-title = 視聴者リストを読み込むには、もう一度サインインしてください。
viewers-panel-reauth-body = Twitchのサインインに、チャット参加者を読み取る権限がありません。
viewers-panel-open-settings = 設定を開く
viewers-panel-error = 視聴者リストを読み込めませんでした。
viewers-panel-no-match = その名前に一致する人はいません。
viewers-panel-empty = まだ誰もいません。
whispers-widget-older-failed = Twitchから過去のメッセージを読み込めませんでした。
whispers-widget-refresh-failed-reason = 更新できませんでした: { $error }
whispers-widget-refresh-failed = 更新できませんでした。
whispers-widget-send-failed = このウィスパーを送信できませんでした。
whispers-widget-profile-title = { $name }のプロフィール
whispers-widget-title = ウィスパー
whispers-widget-search-people = ユーザーを検索
whispers-widget-search = ウィスパーを検索
whispers-widget-refresh = Twitchから更新
whispers-widget-new-whisper = 新しいウィスパー
whispers-widget-signed-out = Twitchにサインインするとウィスパーが表示されます
whispers-widget-no-match = その名前のユーザーはいません
whispers-widget-loading = ウィスパーを読み込み中...
whispers-widget-empty = まだ会話がありません
whispers-widget-start-conversation = 新しい会話を始める
# Start of a conversation preview line: the last whisper was sent by you
whispers-widget-you = あなた:
whispers-widget-no-messages = まだメッセージがありません
whispers-widget-who = 誰にウィスパーを送りますか?
whispers-widget-search-someone = ユーザーを探す
whispers-widget-nobody-found = その名前のユーザーは見つかりませんでした
whispers-widget-open-profile = { $name }のプロフィールを開く
whispers-widget-profile = プロフィール
whispers-widget-older-on-twitch = 過去のメッセージはTwitchにあります
whispers-widget-load-older = 過去を読み込む
whispers-widget-say-hi = { $name }に挨拶しよう
whispers-widget-emotes = エモート
whispers-widget-whisper-to = { $name }にウィスパー
whispers-widget-send = 送信
whispers-widget-pick = 会話を選択
video-player-song-toast = ♪ { $title } / { $artist }
video-player-song-toast-album = ♪ { $title } / { $artist }({ $album })
video-player-song-unknown = 曲を特定できませんでした。音楽がはっきり聞こえるときにもう一度お試しください。
video-player-quality-switched = このデバイスで再生できる画質に切り替えました
video-player-no-rewind = { $name }はVODをオフにしているため、配信を巻き戻せません
video-player-no-rewind-unnamed = このチャンネルはVODをオフにしているため、配信を巻き戻せません
video-player-resumed = { $time }から再開しました
video-player-max-streams = ストリームは最大{ $max }個までです
video-player-views-suffix =
    • { $count ->
       *[other] { $shown }回視聴
    } • { $date }
video-player-back-to-chat = { $name }のチャットに戻る
video-player-back-to-named = { $name }に戻る
video-player-back-to-category = カテゴリーに戻る
video-player-open-profile = { $name }のプロフィールを開く
video-player-browse = { $name }を探す
# Shown over the video while Twitch has muted the audio; { $time } is how long the muted stretch lasts
video-player-audio-muted = Twitchにより音声がミュートされています · { $time }
video-player-skip-muted = 音が戻る位置までスキップ
video-player-follow-checking = フォロー状況を確認中...
video-player-follow-processing = 処理中...
video-player-unfollow-armed = もう一度押すと{ $name }のフォローを解除します
video-player-unfollow-armed-youtube = もう一度押すと { $name } のチャンネル登録を解除します
video-player-unfollow = { $name }のフォローを解除
video-player-unfollow-youtube = { $name } のチャンネル登録を解除
video-player-follow = { $name }をフォロー
video-player-follow-youtube = { $name } をチャンネル登録
video-player-gift-tip = { $name }のコミュニティにサブスクをギフト
video-player-gift-tip-youtube = { $name }のコミュニティにメンバーシップをギフト
video-player-resub-tip =
    { $name }のサブスクを再開({ $months ->
       *[other] { $months }か月
    })
video-player-resub-tip-youtube =
    { $name } のメンバーシップに再加入（{ $months ->
       *[other] { $months }か月
    }）
video-player-sub-tip = { $name }をサブスク
video-player-sub-tip-youtube = { $name }のメンバーになる
video-player-gift = サブスクをギフト
video-player-gift-youtube = メンバーシップをギフト
video-player-resub = サブスクを再開
video-player-resub-youtube = 再加入
video-player-sub = サブスク
video-player-sub-youtube = メンバーになる
video-player-sub-badge = サブスクバッジ
video-player-create-clip = クリップを作成 (Alt+X)
video-player-link-copied = リンクをコピーしました
video-player-share = { $name }を共有
video-player-clips-vods = クリップと VOD
video-player-add-multinook = MultiNookに追加
video-player-reload = ストリームとチャットを再読み込み
video-player-close-stream = ストリームを閉じる
video-player-open-settings = 設定で開く
video-player-pip-playing = ピクチャーインピクチャーで再生中
video-player-pip-return = プレーヤーに戻す
video-player-stopped-reloading = ストリームを再読み込み中です。
video-player-stopped = ストリームが停止し、自動で再開できませんでした。
video-player-reloading = 再読み込み中
video-player-reload-button = 再読み込み
video-player-reconnecting = { $name }の再接続を待っています
user-profile-card-role-failed = ロールを更新できませんでした。もう一度お試しください。
user-profile-card-nickname = ニックネーム
user-profile-card-nickname-edit = ニックネームを編集
user-profile-card-nickname-clear = ニックネームを削除
user-profile-card-nickname-set = ニックネームを設定
user-profile-card-color = 色
user-profile-card-color-override = チャットの色を上書き
user-profile-card-color-reset = 色をリセット
user-profile-card-chat-filters = チャットフィルター
user-profile-card-hide-here-tip = 自分のチャットのみ、このチャンネルのみに適用されます
user-profile-card-unhide-here = ここで再表示
user-profile-card-hide-here = このチャンネルで非表示
user-profile-card-hide-everywhere-tip = 自分のチャットのみ、すべてのチャンネルに適用されます
user-profile-card-unhide-everywhere = すべてで再表示
user-profile-card-hide-everywhere = すべてで非表示
user-profile-card-hidden-note = { $name }の新しいメッセージはチャットに表示されません。
user-profile-card-follow-failed = { $name }をフォローできませんでした。もう一度お試しください。
user-profile-card-unfollow-failed = { $name }のフォローを解除できませんでした。もう一度お試しください。
user-profile-card-verified-partner = 認証済みパートナー
user-profile-card-unfollow-armed-tip = もう一度押すと{ $name }のフォローを解除します
user-profile-card-unfollow-tip = { $name }のフォローを解除
user-profile-card-follow-tip = { $name }をフォロー
user-profile-card-unfollow-confirm = 解除しますか？
user-profile-card-unfollow = フォロー解除
user-profile-card-follow = フォロー
user-profile-card-whisper = ウィスパー
# The user's own chat history in this channel
user-profile-card-messages = メッセージ
user-profile-card-join-chat = チャットに参加
user-profile-card-badges = バッジ
user-profile-card-processing = 処理中...
user-profile-card-working = 処理中...
user-profile-card-join-chat-title = チャットに参加
user-profile-card-open-twitch = Twitchで開く
user-profile-card-link-copied = リンクをコピーしました
user-profile-card-show-messages = 最近のメッセージを表示
user-profile-card-banned = BAN済み
user-profile-card-back-to-profile = プロフィールに戻る
user-profile-card-history-loading = チャット履歴 · 読み込み中…
user-profile-card-history = チャット履歴
user-profile-card-reason-no-access = Twitchは、視聴者の過去のメッセージをこのチャンネルのモデレーターにのみ共有します。
user-profile-card-reason-reconnect = Twitchの履歴からメッセージを読み込むには、Twitchアカウントを再接続してください。
user-profile-card-reason-failed = 過去のメッセージを取得するためのTwitchへの接続に失敗しました。
user-profile-card-reason-new-messages = このユーザーの新しいメッセージがここに表示されます。
user-profile-card-reason-none = このチャンネルには過去のメッセージがありません。
user-profile-card-no-messages = メッセージが見つかりません
user-profile-card-today = 今日
user-profile-card-yesterday = 昨日
user-profile-card-joined-kick = Kick参加日
user-profile-card-following-since = フォロー開始
user-profile-card-subscribed = サブスク期間
user-profile-card-months =
    { $count ->
       *[other] { $count }か月
    }
user-profile-card-followers = フォロワー
user-profile-card-status = ステータス
user-profile-card-banned-here = このチャンネルでBAN済み
user-profile-card-subscribers = 登録者
# Months of a Kick subscription, shown on its badge
user-profile-card-badge-months = · { $months }か月
user-profile-card-open-on = { $provider }で開く
# { $provider } is a platform name such as Twitch
user-profile-card-joined = { $provider }参加日
user-profile-card-hidden = 非表示
user-profile-card-following = フォロー中
user-profile-card-not-following = フォローしていません
# How many channels this person follows
user-profile-card-follows = フォロー数
user-profile-card-follows-channels =
    { $count ->
       *[other] { $shown }チャンネル
    }
user-profile-card-chatters-tip = このユーザー自身のチャットに現在いる人数
user-profile-card-chatters = チャット参加者
user-profile-card-last-live = 最終配信
user-profile-card-note = プライベートメモ
user-profile-card-note-saving = 保存中…
user-profile-card-note-private = あなただけに表示されます
user-profile-card-note-placeholder = この人についてのメモを追加…
user-profile-card-moderator = モデレーター
user-profile-card-since = { $date }から
user-profile-card-mod-actions = モデレーター操作
user-profile-card-yt-timeout = タイムアウト
user-profile-card-yt-timeout-tip = タイムアウト（時間は YouTube 側で設定されます）
user-profile-card-yt-hide-tip = このユーザーをチャットから永久に非表示にする
user-profile-card-yt-unhide = 再表示
user-profile-card-yt-unhide-tip = このユーザーをチャットに戻す
user-profile-card-yt-hide-armed = もう一度押すと非表示にします
user-profile-card-kick-timeout-10m = 10分間タイムアウト
user-profile-card-kick-timeout-24h = 24時間タイムアウト
user-profile-card-kick-ban = BAN
user-profile-card-kick-ban-tip = 永久にBANする
user-profile-card-kick-unban = BAN解除
user-profile-card-kick-unban-tip = BANまたはタイムアウトを解除する
user-profile-card-kick-ban-armed = もう一度押すとBANします
user-profile-card-blocked-owner = このチャンネルの所有者なので、ここで行える操作はありません。
user-profile-card-blocked-mod = Twitchでは、モデレーターが別のモデレーターに対して操作することはできません。配信者のみ可能です。
user-profile-card-unmod = モデレーター解除
user-profile-card-mod = モデレーター任命
user-profile-card-unmod-tip = { $name }をモデレーターから外す
user-profile-card-mod-tip = { $name }をモデレーターにする
user-profile-card-unmod-done = { $name }をモデレーターから外しました
user-profile-card-mod-done = { $name }がモデレーターになりました
user-profile-card-unvip = VIPを解除
user-profile-card-vip = VIP
user-profile-card-unvip-tip = { $name }のVIPを解除
user-profile-card-vip-tip = { $name }にVIPを付与
user-profile-card-unvip-done = { $name }のVIPを解除しました
user-profile-card-vip-done = { $name }がVIPになりました
user-profile-card-close = プロフィールを閉じる

# Chat header, filters and chat panels
chat-filter-strip-reset-profile = プロファイル「{ $name }」をリセット
chat-filter-strip-remove-filter = フィルター「{ $name }」を外す
chat-header-arrange-save-failed = チャットバーを保存できませんでした
chat-header-arrange-move = { $name }を移動
chat-header-arrange-list-label = バーに表示する項目
chat-header-arrange-dialog-label = チャット上のバーを編集
chat-header-arrange-title = このバーを編集
chat-header-arrange-hidden-note = バーは非表示なので、チャットは一番上から始まります。
chat-header-arrange-hint = 表示したい項目をオンにします。ハンドルをドラッグして並べ替えられます。
chat-header-arrange-show-bar = バーを表示
chat-header-arrange-hide-bar = バーを非表示
chat-header-arrange-restore-note = 閉じたあとは、設定 > チャット > チャットヘッダーから元に戻せます。
chat-header-menu-more-actions = その他のチャット操作
# Slow mode wait between messages, in seconds
chat-modes-group-length-seconds = { $count }秒
chat-modes-group-any-follower = すべてのフォロワー
# Followers-only mode: how long someone must have followed, in minutes
chat-modes-group-length-minutes = { $count }分
chat-modes-group-title = チャットモード
# $name is a chat mode such as Slow mode
chat-modes-group-length-label = { $name }の時間
chat-modes-group-shield-confirm = シールドモードをオンにしますか?
chat-modes-group-shield-detail = チャットを消去し、すべてのモードを厳しくすることがあります。
chat-modes-group-shield-mode = シールドモード
chat-overlay-stack-more = 他に{ $count }枚のカード
chat-profile-popover-tooltip = チャットプロファイル: { $name }
chat-profile-popover-tooltip-auto = チャットプロファイル: { $name }(自動)
chat-profile-popover-tooltip-default = チャットプロファイル: デフォルト
chat-profile-popover-title = チャットプロファイル
chat-profile-popover-list-label = チャットプロファイル一覧
chat-profile-popover-close = チャットプロファイルを閉じる
chat-profile-popover-follow-global = グローバル設定に従う({ $name })
chat-profile-popover-follow-global-note = すべてのチャットで、選んだプロファイルを使います
chat-profile-popover-default-note = いつものチャット設定
# Tag on a profile that was picked automatically
chat-profile-popover-auto = 自動
chat-profile-popover-manage = プロファイルを管理...
chat-search-bar-hint-from = ユーザーのメッセージ(複数はカンマ区切り)
chat-search-bar-hint-is = メッセージの種類: sub、highlighted、system、first-msg、cheer-msg、redemption、reply、shared、deleted、mention
chat-search-bar-hint-badge = 送信者がバッジを付けている(例: badge:moderator)
chat-search-bar-hint-link = リンクを含むメッセージ
chat-search-bar-hint-regex = 正規表現(スペースを含む場合は引用符で囲む)
chat-search-bar-hint-not = 次の語を除外(例: !from:nightbot)
chat-search-bar-hint-in = 1つのチャンネルに絞る(例: in:forsen)
chat-search-bar-failed = 検索に失敗しました
# Small tags on a search result that could not be jumped to
chat-search-bar-miss-filtered = フィルター済み
chat-search-bar-miss-hidden = 非表示
chat-search-bar-miss-not-in-view = 表示範囲外
chat-search-bar-scope-channel = #{ $channel } 内
chat-search-bar-scope-all = 開いているすべてのチャット内
chat-search-bar-count-capped = { $count }件以上一致
chat-search-bar-count = { $count }件一致
chat-search-bar-title = チャットを検索
# Next to the Enter and Esc key caps: what Enter does
chat-search-bar-jump = 移動
chat-search-bar-close = 検索を閉じる
chat-search-bar-placeholder = 単語、名前、フィルターを入力
chat-search-bar-input-label = チャットメッセージを検索
chat-search-bar-empty = 最近の履歴に一致するものはありません。
chat-translate-button-translating-to = { $language }に翻訳中
chat-translate-button-translating = あなたの言語に翻訳中
chat-translate-button-title = チャットを翻訳
chat-translate-button-getting = { $name }を取得中 { $percent }%
chat-translate-button-removed = { $name }はこのデバイスにありません
chat-translate-button-failed = { $name }を取得できませんでした
chat-translate-button-removed-note = { $name }はこのデバイスにありません。
chat-translate-button-every-chat = すべてのチャットを翻訳
chat-translate-button-this-chat = このチャットを翻訳
chat-translate-button-shows-in = 新しいメッセージは{ $language }で表示されます
chat-translate-button-shows-in-yours = 新しいメッセージはあなたの言語で表示されます
chat-translate-button-download = ダウンロード
chat-translate-button-into = 翻訳先
chat-translate-button-into-label = 翻訳先の言語
chat-translate-button-change-failed = 言語を変更できませんでした
chat-translate-button-from = 翻訳元
chat-view-button-closet = クローゼットとバッジ
chat-view-button-profile = チャットプロファイル
chat-view-button-filter = フィルター
chat-view-button-filters-count = { $count }個のフィルター
chat-view-button-look = 見た目とフィルター
chat-view-button-look-detail = 見た目とフィルター: クローゼットとバッジ、チャットプロファイル、フィルター
cheer-bar-sending =
    { $count ->
       *[other] { $amount }ビッツをチアー中...
    }
cheer-bar-cheering =
    { $count ->
       *[other] { $amount }ビッツをチアー
    }
# $amount is the number of bits still available
cheer-bar-left = 残り{ $amount }
cheer-bar-get-bits = ビッツを入手
cheer-bar-without-message = メッセージなしでチアー
cheer-bar-cheer-amount = { $amount }をチアー
cheer-bar-remove = チアーを取り消す
# The Closet holds saved looks: badges, paint and name color together
closet-looks-wearing-label = 着用中: { $name }
closet-looks-wear-label = { $name }を着用
closet-looks-wearing = 着用中
closet-looks-delete-label = { $name }を削除
closet-looks-read-failed = 現在の着用内容を読み取れませんでした。もう一度お試しください。
closet-looks-saved = 「{ $name }」をクローゼットに保存しました。
closet-looks-intro = ルックは、バッジ、ペイント、名前の色をひとまとめにしたものです。いまの組み合わせを保存して、あれこれ変えても、いつでも戻せます。
closet-looks-list-label = 保存したルック
closet-looks-full = クローゼットがいっぱいです({ $max })
closet-looks-name-label = 新しいルックの名前
closet-looks-save-label = 現在のルックを保存
closet-looks-save = このルックを保存
command-autocomplete-title = チャットコマンド
# Follows the Tab key cap
command-autocomplete-to-select = で選択
command-menu-rail-all = すべてのコマンド
command-menu-blurb-all = すべてのコマンド。このチャンネルで役割が必要なものは薄く表示されます。
command-menu-rail-everyone = 全員
command-menu-blurb-everyone = どの視聴者でも使えるコマンド。
command-menu-rail-moderator = モデレーター
command-menu-blurb-moderator = BAN、タイムアウト、ピン留め、AutoMod の用語。
command-menu-rail-chat-modes = チャットモード
command-menu-blurb-chat-modes = スロー、フォロワー限定、サブスクライバー限定、エモート限定モード。
command-menu-rail-engagement = エンゲージメント
command-menu-blurb-engagement = お知らせとシャウトアウト。
command-menu-rail-channel = チャンネル
command-menu-blurb-channel = 投票、予想、タイトル、カテゴリー。
command-menu-rail-broadcaster = 配信者
command-menu-blurb-broadcaster = レイド、広告、マーカー、チーム。
command-menu-rail-7tv-editor = 7TV エディター
command-menu-blurb-7tv-editor = このチャンネルの 7TV セットでエモートを追加・削除・名前変更します。
command-menu-rail-custom = あなたのコマンド
command-menu-blurb-custom = 設定、チャット、カスタムコマンドで作ったコマンド。
command-menu-who-everyone = だれでも使えます
command-menu-who-mods = モデレーターと配信者
command-menu-who-channel = 配信者、エディター、モデレーター
command-menu-who-broadcaster = 配信者のみ
command-menu-who-7tv-editor = このチャンネルの 7TV エディター
command-menu-who-custom = 自分のコマンド
# Small tags on a command you cannot use here
command-menu-tag-broadcaster = 配信者
command-menu-tag-mods = モデレーター
command-menu-needs-broadcaster = このチャンネルでは配信者が必要です
command-menu-needs-moderator = このチャンネルではモデレーター権限が必要です
command-menu-search-placeholder = コマンド名ややりたいことで検索
command-menu-back-to-chat = チャット欄に戻る
command-menu-more-room = 広げる
command-menu-shrink = コマンドメニューを縮小
command-menu-expand = コマンドメニューを拡大
command-menu-empty = 一致するものがありません。ban、slow、reminder のように、やりたいことを表す単語を試してください。
command-menu-runs-local-short = StreamNook 内だけで実行され、チャットには送信されません
command-menu-sent-to-twitch-short = Twitch に送信
command-menu-put-in-chat-box = これをチャット欄に入力
command-menu-enter-puts = Enter かクリックで /{ $name } を入力欄に入れます
command-menu-put-in-box = /{ $name } を入力欄に入れる
command-menu-who-label = 使える人
command-menu-where-label = 実行される場所
command-menu-runs-local-long = StreamNook 内だけで実行されます。チャットサーバーには何も送信されません。
command-menu-sent-to-twitch-long = チャットコマンドとして Twitch に送信されます。
command-menu-examples = 例
command-menu-try-one = 試してみる
command-menu-insert = 入力
command-menu-pick-prompt = 左のコマンドを選ぶと説明が表示されます。
command-menu-count = { $count }件のコマンド
command-menu-count-match = { $count }件のコマンドが一致
command-menu-label = チャットコマンド
chat-identity-popover-twitch-badge-failed = Twitch バッジを切り替えられませんでした: { $error }
chat-identity-popover-seventv-badge-failed = 7TV バッジを切り替えられませんでした: { $error }
chat-identity-popover-seventv-paint-failed = 7TV ペイントを切り替えられませんでした: { $error }
chat-identity-popover-color-failed = チャットの色を変更できませんでした: { $error }
chat-identity-popover-channel-badge-failed = チャンネルバッジを切り替えられませんでした
chat-identity-popover-role-badge-failed = ロールバッジを切り替えられませんでした
chat-identity-popover-closet-tooltip = クローゼット: 見た目を変更
chat-identity-popover-title = クローゼットとバッジ
chat-identity-popover-close = チャットの見た目の設定を閉じる
# Follows your name: "<name>: how you look in chat"
chat-identity-popover-preview-note = : チャットでの見た目
chat-identity-popover-tabs-label = 見た目を変更
chat-identity-popover-closet-tab = クローゼット
chat-identity-popover-closet-tab-count = クローゼット({ $count })
chat-identity-popover-one-at-a-time = 個別に選ぶ
chat-identity-popover-search-placeholder = バッジとペイントを検索...
chat-identity-popover-search-label = バッジとペイントを検索
chat-identity-popover-this-channel = このチャンネル
chat-identity-popover-drops-sign-in = Drops へのサインインが必要
chat-identity-popover-using-global = グローバル設定を使用中
chat-identity-popover-loading-channel = チャンネルバッジを読み込み中
chat-identity-popover-channel-load-failed = #{ $channel } のバッジを読み込めませんでした。
chat-identity-popover-channel-sign-in = Drops にサインインすると、#{ $channel } のバッジを選べます。
chat-identity-popover-channel-role = チャンネルでの役割
chat-identity-popover-role-badge-label = ロールバッジ: { $name }
chat-identity-popover-channel-badge = チャンネルバッジ
chat-identity-popover-use-global-tooltip = #{ $channel } でグローバルの Twitch バッジを使う
chat-identity-popover-use-global-label = { $channel } でグローバルバッジを使う
chat-identity-popover-global = グローバル
chat-identity-popover-badge-channel-only = { $title } · #{ $channel }
chat-identity-popover-badge-override = { $title }(#{ $channel } のみ)
chat-identity-popover-badge-in-channel-label = { $channel } の{ $title }
chat-identity-popover-using-global-note = グローバルバッジを使用中です。#{ $channel } 専用のバッジはまだ獲得していません。
chat-identity-popover-hide-overrides = #{ $channel } でグローバルの上書きを隠す
chat-identity-popover-show-overrides = このチャンネル専用のバッジ({ $count })
chat-identity-popover-no-matching-channel = #{ $channel } に一致するバッジはありません。
chat-identity-popover-no-channel-badges = #{ $channel } のチャンネルバッジはまだ獲得していません。
chat-identity-popover-global-twitch-badge = グローバルの Twitch バッジ
chat-identity-popover-twitch-badge = Twitch バッジ
chat-identity-popover-overridden = #{ $channel } で上書き中
chat-identity-popover-twitch-sign-in = Drops にサインインすると、Twitch バッジを選べます。
chat-identity-popover-no-matching-twitch = 一致する Twitch バッジはありません。
chat-identity-popover-seventv-badge = 7TV バッジ
chat-identity-popover-connect-seventv = 7TV を接続
chat-identity-popover-no-seventv-badge = 7TV バッジなし
chat-identity-popover-seventv-sub-required = { $title }(7TV のサブスクが必要)
chat-identity-popover-seventv-paint = 7TV ペイント
chat-identity-popover-chat-color = チャットの色
chat-identity-popover-custom-color = カスタム { $color }
chat-identity-popover-customize-profile = プロフィールをカスタマイズ
chat-identity-popover-manage-closet = クローゼットを管理

# Chat panel: automations, AutoMod, badges, bits, combined chat, tools, wallet, filters, chat dock
automation-dot-on = このチャンネルでオートメーションが有効です
automation-dot-waiting = オートメーションは StreamNook を待っています
automod-queue-strip-blocked-terms = ブロックされた語句: { $terms }
automod-queue-strip-blocked-term = ブロックされた語句
automod-queue-strip-category-level = { $category } · レベル { $level }
automod-queue-strip-held =
    { $count ->
       *[other] 件のメッセージが AutoMod に保留されています
    }
automod-queue-strip-allow-tip = メッセージが投稿されます
automod-queue-strip-deny-tip = メッセージは破棄されます
automod-queue-strip-allow = 許可
automod-queue-strip-deny = 拒否
badge-fold-more-count =
    { $count ->
       *[other] 他にバッジ { $count } 個
    }
badge-fold-more-badges = その他のバッジ
badge-hover-card-click-details = クリックで詳細を表示
bits-pane-pick-range = { $min } ～ { $max } ビッツから選んでください。
bits-pane-hint-min = このチャンネルのチアーは { $min } ビッツから始まります。チアーモートを選んで追加します。使う前に確認が表示されます。
bits-pane-hint = チアーモートを選んで追加します。使う前に確認が表示されます。
bits-pane-amount-label = 1回のチアーのビッツ数
bits-pane-add-tip = { $cheer } を追加
bits-pane-unit = ビッツ
bits-pane-sign-in = Twitch にログインするとビッツを確認できます
bits-pane-get-bits = ビッツを入手
bits-pane-not-loaded = このチャンネルのチアーモートはまだ読み込まれていません。
bits-pane-amount = 数量
bits-pane-this-channel = このチャンネル
bits-pane-cheermotes = チアーモート
blend-bar-platform = プラットフォーム
blend-bar-placeholder-kick = Kick のチャンネル名またはリンク
blend-bar-placeholder-youtube = @ハンドルまたはチャンネルリンク
blend-bar-placeholder-tiktok = TikTok の @ハンドルまたは LIVE リンク
blend-bar-placeholder-twitch = Twitch のユーザー名またはリンク
blend-bar-placeholder-default = チャンネル名またはリンク
blend-bar-already-platform = このチャットはすでに { $platform } です。配信者の別プラットフォームのチャンネルを連携してください。
blend-bar-cannot-combine = { $platform } のチャットはここでは統合できません。{ $options } をお試しください。
blend-bar-stray-link = このリンクは { $platforms } のチャンネルを指していません。
blend-bar-already-combined = すでにこのチャットと統合されています。
blend-bar-looking-up = { $platform } で { $channel } を検索中
blend-bar-live-title = ライブ中: { $title }
blend-bar-live-now = ライブ中
blend-bar-offline = オフライン
blend-bar-platform-channel = { $platform } チャンネル
blend-bar-missing = { $channel } という { $platform } チャンネルは見つかりません。
blend-bar-channel-on = <name>{ $channel }</name>（{ $platform }）
blend-bar-intro = そのメッセージがこのチャットに加わり、それぞれにプラットフォームの印が付きます。
blend-bar-combine-chat = チャットを統合
blend-bar-link = 連携
blend-bar-linked = 連携済み
blend-bar-unlink = { $platform } の { $name } の連携を解除
blend-bar-suggest-live-title = { $platform } でライブ中: { $title }
blend-bar-suggest-live = { $platform } でライブ中
blend-bar-suggest-offline = { $platform } は現在オフライン
blend-bar-combine-tip = 同じ配信者です。{ $platform } のチャットをこのチャットと統合します
blend-bar-combine = 統合
blend-bar-not-them-tip = 別のチャンネルです。この { $platform } チャンネルは今後提案されません。
blend-bar-not-them = 別の人
blend-bar-same-streamer = ほかのサービスの同じ配信者ですか？
blend-bar-hide-tip = 非表示にします。ヘッダーの + から呼び出せます。
blend-bar-link-different = 別のチャンネルを連携
blend-sources-chat-from-platform = { $platform } のチャット
blend-sources-combined-list = 統合チャット: { $platforms }
blend-sources-take-a-look = { $platforms } でも配信中です。見てみましょう
blend-sources-combine = 別のプラットフォームのチャットを統合
blend-sources-menu = 統合チャットのソース
blend-sources-chat-from = 表示するチャット
blend-sources-combined = 統合
blend-sources-combined-desc = すべてのチャットを1つに
blend-sources-off-in-settings = { $platform } は設定でオフです
blend-sources-chat-only = { $platform } チャットのみ
blend-sources-in-this-chat = このチャット内
blend-sources-also-streaming = { $platforms } でも配信中ですか？
blend-sources-link-another = 別のチャンネルを連携
blocked-terms-sheet-block-phrase = 語句をブロック
blocked-terms-sheet-placeholder = 単語またはフレーズ
blocked-terms-sheet-block = ブロック
blocked-terms-sheet-wildcard = * を使うと語のあらゆる形にマッチします（例: spam*）。
blocked-terms-sheet-length = 2～500文字。
blocked-terms-sheet-search = ブロックした語句を検索
blocked-terms-sheet-search-count =
    { $count ->
       *[other] { $count } 件の語句を検索
    }
blocked-terms-sheet-loading = ブロックした語句を読み込み中…
blocked-terms-sheet-empty = このチャンネルにはまだブロックした語句がありません。
blocked-terms-sheet-empty-note = ブロックした語句を含むメッセージはチャットに届きません。
blocked-terms-sheet-no-match = 「{ $query }」に一致するものはありません。
blocked-terms-sheet-remove-term = { $term } を削除
channel-tools-menu-mod-room-unread = モデレータールームに未読 { $count } 件
channel-tools-menu-tools-collecting = ツール（{ $game } のドロップを収集中）
channel-tools-menu-tools = ツール
channel-tools-menu-with-parts = チャンネルツール、{ $parts }
channel-tools-menu-channel-tools = チャンネルツール
channel-tools-menu-back = ツールに戻る
channel-tools-menu-blocked-terms = ブロックした語句
channel-tools-menu-unban-requests = BAN解除リクエスト
channel-tools-menu-open-larger = 大きく開く
channel-tools-menu-drops = Drops
channel-tools-menu-collect-drops = { $game } のドロップを収集
channel-tools-menu-your-channel = あなたのチャンネル
channel-tools-menu-channel = チャンネル
channel-tools-menu-chat-modes = チャットモード
channel-tools-menu-reading = チャットの状態を読み取り中…
channel-tools-menu-modes-failed = チャットモードを読み取れませんでした
channel-tools-menu-moderation = モデレーション
channel-tools-menu-mod-room = モデレータールーム
channel-tools-menu-mod-room-detail = 暗号化されたモデレーターチャット
channel-tools-menu-your-settings = あなたの設定
channel-tools-menu-mod-logs-pane = モデレーションログパネル
channel-tools-menu-manage-7tv = 7TV エモートを管理
channel-tools-menu-mod-log-settings = モデレーションログの設定
channel-wallet-channel-points = チャンネルポイント
channel-wallet-bits-unit = ビッツ
channel-wallet-bonus = ボーナス
channel-wallet-points-label = { $amount } { $name }
channel-wallet-points-name = チャンネルポイント
channel-wallet-bits-label = { $amount } ビッツ
channel-wallet-claim-bonus = ボーナスポイントを受け取る
channel-wallet-claim-aria = チャンネルポイントのボーナスを受け取る
channel-wallet-wallet = ウォレット
channel-wallet-wallet-with = ウォレット: { $label }
channel-wallet-points = ポイント
channel-wallet-loading-bits = ビッツを読み込み中
charity-stack-card-open-failed = Twitch の寄付ページを開けませんでした。もう一度お試しください。
charity-stack-card-donate-to = { $charity } に寄付
charity-stack-card-donate = 寄付する
charity-stack-card-fold = 1行に折りたたむ
chat-filter-popover-mods-only = モデレーターのみ
chat-filter-popover-mods = モデレーター
chat-filter-popover-subs-only = サブスクライバーのみ
chat-filter-popover-subs = サブスク
chat-filter-popover-hide-bots = ボットを非表示
chat-filter-popover-no-bots = ボットなし
chat-filter-popover-hide-commands = コマンドを非表示
chat-filter-popover-no-cmds = コマンドなし
chat-filter-popover-filters-count =
    { $count ->
       *[other] { $count } 件のフィルター
    }
chat-filter-popover-filters-active = チャットフィルター（{ $count } 件有効）
chat-filter-popover-filter-chat = チャットを絞り込む
chat-filter-popover-chat-filters = チャットフィルター
chat-filter-popover-quick-filters = クイックフィルター
chat-filter-popover-close-filters = フィルターを閉じる
chat-filter-popover-on-globally = 全体でオン
chat-filter-popover-ascii-only = ASCII のみ
chat-filter-popover-saved-filters = 保存済みフィルター
chat-filter-popover-all-messages = すべてのメッセージ
chat-filter-popover-reset = フィルターをリセット
chat-dock-mark-mentions =
    { $count ->
       *[other] メンション { $count } 件
    }
chat-dock-mark-new = 新着メッセージ
chat-dock-switcher-open-count =
    { $count ->
       *[other] { $count } 件のチャットを開いています
    }
chat-dock-switcher-list-label =
    { $count ->
       *[other] チャット一覧: { $name }、{ $count } 件
    }
chat-dock-live = ライブ
chat-dock-row-light-on-tip = 新着メッセージを表示中（オン）。クリックでメンションのみにします
chat-dock-row-light-off-tip = メンションのみ。クリックで新着メッセージも表示します
chat-dock-row-mark-mentions-only = メンションのみ表示
chat-dock-row-mark-new = 新着メッセージを表示
chat-dock-row-close-tip = このチャットを閉じる
chat-dock-close-name = { $name } を閉じる
chat-dock-panel-not-found = その名前のチャンネルはありません。Twitch の名前またはチャンネルのリンクをお試しください。
chat-dock-panel-is-watching = これは視聴中の配信です。
chat-dock-open-chats = 開いているチャット
chat-dock-panel-find-placeholder = チャットを検索または追加
chat-dock-panel-find-label = チャットを検索、または追加するチャンネルを入力
chat-dock-panel-watching = 視聴中
chat-dock-panel-docked = ドッキング中
chat-dock-panel-empty = チャットをドッキングすると、ライブでもオフラインでも配信の横に開いたままにできます。上にチャンネルを入力するか、チャットのメニューで「チャットをドッキング」を選んでください。
chat-dock-panel-following-live = フォロー中 · ライブ
chat-dock-panel-offline = オフライン
chat-dock-panel-all-channels = すべてのチャンネル
chat-dock-panel-searching = 検索中
chat-dock-panel-dock-typed = <name>{ $name }</name> をドッキング
chat-dock-tab-on-platform = { $name }（{ $platform }）
chat-dock-tab-watching = { $name }（{ $platform }）、視聴中の配信
chat-dock-tabs-fold = タブを折りたたむ
chat-dock-tabs-show-all = すべてのタブを表示
chat-dock-tabs-add = チャットを追加

# Settings: chatter highlights, channel picker, chat profiles, chat previews
built-in-highlights-settings-first-time-glint = 初回のきらめき
channel-picker-no-channels = チャンネルが見つかりません。
channel-picker-type-to-search = 入力して検索するか、ライブ中のフォローを選んでください。
chat-profiles-settings-untitled = 名称未設定のプロファイル
chat-profiles-settings-custom = カスタムプロファイル
# { $name } is the name of the profile that was duplicated
chat-profiles-settings-copy-name = { $name }のコピー
chat-preview-play-again = もう一度再生
chat-preview-play-again-label = プレビューをもう一度再生
chat-preview-deleted-strikethrough = 取り消し線と薄い表示で、理由は赤で表示
chat-preview-deleted-dimmed = 薄い表示で、理由は非表示
chat-preview-deleted-italic = 控えめな斜体で、何が起きたかのタグ付き
chat-preview-deleted-keep = 送信されたままの表示
chat-preview-deleted-hidden = チャットから削除
chat-preview-clutch = さっきのクラッチやばすぎ
chat-preview-free-subs = 無料サブはプロフのリンクから
chat-preview-boss = gg、あのボスは相手にならなかったね
chat-preview-villain = ラストはどんでん返しで、彼女が黒幕だった
chat-preview-emote-boss = あのボスは
chat-preview-emote-for-him = 彼にとって
chat-preview-emote-thought = 本当にいけると思ったのに
chat-preview-emote-off = エモートのみ
chat-preview-emote-under = 各エモートの下に小さく単語を表示
chat-preview-emote-after = 各エモートのすぐ後ろに単語を表示
chat-preview-emote-chips = 各エモートと単語を小さなピルにまとめて表示
# { $step } is the timeout length or action the slider was let go on
chat-preview-mod-slider-released = { $step } で離しました。プレビューからは何も送信されません
chat-preview-mod-slider-drag = { $name } のメッセージの左端を右へドラッグ
# { $action } is a short phrase such as "ban pixelfox"
chat-preview-nothing-sent = { $action }。プレビューからは何も送信されません
# { $label } is the button that was clicked, { $name } the chatter whose line it was
chat-preview-line-clicked = { $name } の行で { $label } をクリックしました
chat-preview-that-chatter = このチャッター
chat-preview-line-hover = 行にカーソルを合わせるとボタンが表示されます。タイムアウトの上でスクロールすると長さを変更できます
chat-preview-line-always = 行のボタンを1回クリックすると、そのチャッターに実行されます。タイムアウトの上でスクロールすると長さを変更できます
chat-preview-hover-caption = カーソルの下にあるメッセージの隅に表示されるボタン
chat-preview-hover-ban = { $name } をBAN
chat-preview-hover-timeout = { $name } を { $length } タイムアウト
chat-preview-hover-delete = { $name } のメッセージを削除
chat-preview-hover-pin = メッセージをピン留め
chat-preview-hover-copy = メッセージをコピー
chat-preview-hover-reply = { $name } に返信
chat-preview-copy-message = メッセージをコピー
chat-preview-layout-caption = チャットでのメッセージの並び方
chat-preview-first-time = ライブで見るのは初めてです、こんにちは
chat-preview-gift-caption = チャットに表示されるギフトサブ
chat-preview-welcome = ようこそ
chat-preview-gift-line = <from>{ $from }</from> さんが <to>{ $to }</to> さんにサブスクをギフトしました！
chat-preview-redemption-gradient = 帯状のぼかしで強調されたメッセージ
chat-preview-redemption-solid = 均一な色で強調されたメッセージ
chat-preview-redemption-edge = 左側にバーが付いた強調メッセージ
chat-preview-redeemed = 「メッセージを目立たせる」を交換しました
chat-preview-gg-chat = GGチャット、今週一番の配信
chat-preview-mention-caption = メンションと、/me メッセージ内のメンション
chat-preview-high-fives = <who>{ $name }</who> とハイタッチ
chat-preview-mark-evening = こんばんは
chat-preview-mark-mention = @you さっきのプレー見た？
chat-preview-mark-sub = 6か月サブスク！
chat-preview-mark-drops = Drops 配布中、パネルにリンクあり
chat-preview-mark-clutch-though = でもあのクラッチ
chat-preview-mark-schedule = スケジュールは概要タブにあるよ
chat-preview-mark-raid = 視聴者120人でレイド中
chat-preview-mark-hydrate = 水分補給チェック
chat-preview-mark-first-time = 初めて来ました、こんにちは！
chat-preview-mark-redeemed = 水分補給を交換
chat-preview-mark-queue = キューに戻る
chat-preview-mark-one-more = もう1試合
chat-preview-mark-locked-in = 超集中してる
chat-preview-marks-on = 目印は、さかのぼって読むときに上にあるものを示します
chat-preview-marks-off = オンの種類はありません
chat-preview-room-followers-label = フォロワー限定チャット（10分）
chat-preview-room-followers-compact = フォロワー限定（10分）
chat-preview-room-followers-short = フォロワー 10分
chat-preview-room-followers-detail = 10分以上フォローしているアカウントだけがチャットできます。
chat-preview-room-slow-label = スローモード（30秒）
chat-preview-room-slow-compact = スローモード（30秒）
chat-preview-room-slow-short = スロー 30秒
chat-preview-room-slow-detail = チャッターはメッセージの間に30秒待ちます。
chat-preview-room-prompt = 4分後にチャットできます
chat-preview-room-prompt-short = 4分後にチャット
chat-preview-room-chip-caption = スローモードのフォロワー限定ルーム。チップにカーソルを合わせると両方が見られます
chat-preview-room-prompt-caption = 10分間のフォロワー限定ルームで、6分前にフォローした場合
chat-preview-hello-chat = こんにちは、チャット
chat-preview-badges-all-off = このサンプルのバッジはすべてオフです
# { $list } is a list of badge sources such as "Twitch, FFZ and Chatterino"
chat-preview-badges-from = { $list } のサンプルバッジ
chat-preview-inbox-right = 右手の親指で届く受信トレイ
chat-preview-inbox-left = 左に受信トレイ、右にチャットメニュー
chat-preview-mention-you = @you さっきのクラッチやばすぎ
chat-preview-reply-you = だよね？今夜のベストプレー
chat-preview-mention-row-hold = 自分宛てのメンションと返信を、ずっと色付きで表示
chat-preview-mention-row-flash = 自分宛てのメンションと返信を、点滅のあとに表示

# Drops and emote sets
channel-picker-modal-title = チャンネルを選択
channel-picker-modal-checking = ライブ中のチャンネルを確認しています...
channel-picker-modal-load-failed = チャンネルを読み込めませんでした。
channel-picker-modal-nothing-title = 今は獲得できるチャンネルがありません
channel-picker-modal-nothing-acl = この報酬は、対象チャンネルがライブ中のときだけ獲得できます。現在ライブ中の対象チャンネルはないため、あとでもう一度確認してください。
channel-picker-modal-nothing-open = 現在 { $game } を配信している人はいません。あとでもう一度確認してください。
channel-picker-modal-live = ライブ
drops-inventory-tab-connect-tip = アカウント連携ページをブラウザで開きます。TwitchとゲームにはすでにサインインしているブラウザでOKです。
drops-inventory-tab-connect = アカウントを連携
drops-inventory-tab-status-active = 開催中
drops-inventory-tab-status-upcoming = 開催予定
drops-inventory-tab-status-expired = 終了
drops-inventory-tab-empty-title = インベントリにアイテムがありません
drops-inventory-tab-empty-body = Dropsのインベントリは空です。Dropsが有効な配信を視聴して報酬を獲得しましょう!
drops-inventory-tab-stat-total = Drops合計
drops-inventory-tab-stat-claimed = 受け取り済み
drops-inventory-tab-stat-ready = 受け取り可能
drops-inventory-tab-stat-in-progress = 進行中
drops-inventory-tab-search-placeholder = ゲームやキャンペーンを検索
drops-inventory-tab-filter-aria = Dropsを絞り込む
drops-inventory-tab-filter-all = すべてのDrops
drops-inventory-tab-filter-expired = 終了したキャンペーン
drops-inventory-tab-auto-claim-tip = 準備ができたDropを自動で受け取り、ミステリー報酬も自動で開けます。オフにすると、完了したDropはここで受け取りを待ちます。
drops-inventory-tab-auto-claim = 自動で受け取る
drops-inventory-tab-completed-title = 完了したDrops
drops-inventory-tab-completed-count =
    { $count ->
       *[other] すべてのキャンペーンで獲得した { $count } 件のDrop
    }
drops-inventory-tab-completed-total = 合計 { $count } 件
drops-inventory-tab-no-match = 条件に一致するアイテムはありません
drops-inventory-tab-campaigns =
    { $count ->
       *[other] { $count } 件のキャンペーン
    }
drops-inventory-tab-drops-claimed =
    { $count ->
       *[other] { $claimed }/{ $count } 件のDropを受け取り済み
    }
drops-inventory-tab-link-to-claim = 連携すると受け取れるもの { $count } 件
drops-inventory-tab-to-claim = 受け取り可能 { $count } 件
drops-inventory-tab-claim-all-tip =
    { $count ->
       *[other] { $game } の Drop { $count } 件をすべて受け取る
    }
drops-inventory-tab-claiming = 受け取り中...
drops-inventory-tab-claim-all = すべて受け取る
drops-inventory-tab-in-progress-count = 進行中 { $count } 件
drops-inventory-tab-ended-early = 早期終了
drops-inventory-tab-campaign-progress = キャンペーンの進行状況
drops-inventory-tab-campaign-drops =
    { $count ->
       *[other] { $claimed }/{ $count } 件のDrop
    }
drops-inventory-tab-ready-bang = 受け取り可能です!
drops-inventory-tab-requires-special = ギフトサブまたは特別なアクションが必要です
drops-inventory-tab-subscribe = サブスクライブ
drops-inventory-tab-event-only = イベント限定
drops-inventory-tab-expired-tip = キャンペーンは終了しました。なくなる前に受け取りましょう!
drops-stats-tab-empty-title = 統計はまだありません
drops-stats-tab-empty-body = Dropsを集め始めると、ここに統計が表示されます。
drops-stats-tab-drops-claimed = 受け取ったDrops
drops-stats-tab-channel-points = チャンネルポイント
drops-stats-tab-available-campaigns = 開催中のキャンペーン
drops-stats-tab-in-progress = 進行中
drops-stats-tab-collecting = 現在集めているもの
drops-stats-tab-channel = チャンネル
drops-stats-tab-campaign = キャンペーン
drops-stats-tab-current-drop = 現在のDrop
drops-stats-tab-progress = 進行状況
drops-stats-tab-idle = 現在獲得中のDropはありません。ゲームを選んで視聴すると獲得できます。
game-card-drop = Drop
game-card-ready = 受取可 { $count }
game-card-done = 完了
game-card-favorite = お気に入りに追加
game-card-unfavorite = お気に入りから削除
game-card-time-left = 残り { $time }
game-card-all-collected = すべての報酬を獲得済み
game-card-campaigns =
    { $count ->
       *[other] { $count } 件のキャンペーン
    }
game-card-events =
    { $count ->
       *[other] { $count } 件のイベント
    }
game-card-drops =
    { $count ->
       *[other] { $count } 件のDrop
    }
game-card-in-progress-tip = 進行中のDrops
game-card-time-based-tip =
    { $count ->
       *[other] 視聴時間型のDrop { $count } 件
    }
game-card-paid-tip =
    { $count ->
       *[other] サブスク/有料のDrop { $count } 件
    }
game-card-collected = { $count } 件獲得済み
game-detail-panel-unlock-gift = 対象チャンネルでサブスクをギフトすると、この報酬を解除できます。
game-detail-panel-unlock-prime = 対象チャンネルをPrimeでサブスクライブすると、この報酬を解除できます。
game-detail-panel-unlock-subscribe = 対象チャンネルをサブスクライブすると、この報酬を解除できます。
game-detail-panel-unlock-cheer = 対象チャンネルでビッツを送ると、この報酬を解除できます。
game-detail-panel-unlock-follow = 対象チャンネルをフォローすると、この報酬を解除できます。
game-detail-panel-unlock-other = 視聴では獲得できません。この報酬は、キャンペーンのサブスク、ギフト、または特別なアクションで解除されます。
game-detail-panel-kind-badge = バッジ
game-detail-panel-kind-emote = エモート
game-detail-panel-kind-mystery = ミステリー
game-detail-panel-kind-item = アイテム
game-detail-panel-collect = 集める
game-detail-panel-campaigns-active =
    { $count ->
       *[other] 開催中のキャンペーン { $count } 件
    }
game-detail-panel-event-campaigns =
    { $count ->
       *[other] イベントキャンペーン { $count } 件
    }
game-detail-panel-connect-tip = アカウント連携ページをブラウザで開きます。TwitchとゲームにはすでにサインインしているブラウザでOKです。
game-detail-panel-connect = アカウントを連携
game-detail-panel-how-to-unlock = 解除方法
game-detail-panel-reward-from = { $name } · { $kind } · 提供元: { $from }
game-detail-panel-rewards = 報酬
game-detail-panel-earned = { $earned }/{ $total } 獲得
game-detail-panel-event-special = イベント / 特別
game-detail-panel-drop-in-progress = 進行中のDrop
game-detail-panel-currently-earning = 獲得中
game-detail-panel-drops-count =
    { $count ->
       *[other] { $count } 件のDrop
    }
game-detail-panel-starting = 開始中...
game-detail-panel-waiting = 進行状況の更新を待っています...
game-detail-panel-active-campaigns = 開催中のキャンペーン
game-detail-panel-remaining = 残り { $count } 件
game-detail-panel-completed-campaigns = 完了したキャンペーン
game-detail-panel-done = 完了 { $count } 件
game-detail-panel-no-campaigns = このゲームで開催中のキャンペーンは現在ありません。
game-detail-panel-collection = コレクション
game-detail-panel-items =
    { $count ->
       *[other] { $count } 件のアイテム
    }
game-detail-panel-ready-bang = 受け取り可能です!
game-detail-panel-claim = 受け取る
game-detail-panel-type-mixed = 混合
game-detail-panel-type-subscribe = サブスクライブ
game-detail-panel-type-event-only = イベント限定
game-detail-panel-type-special = 特別
game-detail-panel-type-completed = 完了
game-detail-panel-watch-tip-acl = 視聴する対象チャンネルを選択
game-detail-panel-watch-tip-categories = このDropの対象カテゴリーの配信を視聴してください
game-detail-panel-watch-tip-game = { $game } を視聴してこのDropを獲得
game-detail-panel-subscribe-tip-acl = ライブ中の対象チャンネルを確認して、いずれかをサブスクライブ
game-detail-panel-subscribe-tip-game = { $game } でライブ中の配信者を確認して、サブスクライブ
game-detail-panel-channels = チャンネル
game-detail-panel-earning = 獲得中
game-detail-panel-not-started = 未開始
game-detail-panel-gives = { $name } がもらえる
game-detail-panel-random = { $count } 種類からランダムで1つ
game-detail-panel-next-reward = 次: <name>{ $reward }</name> まであと { $minutes } 分
game-detail-panel-all-reached =
    { $count ->
       *[other] 全 { $count } 件の報酬を獲得
    }
game-detail-panel-status-claimed = 受け取り済み
game-detail-panel-status-earned = 獲得済み
game-detail-panel-status-ready = 受け取り可能
game-detail-panel-claim-named = { $name } を受け取る
partial-retry-inventory-in = TwitchからDropの進行状況が届きませんでした。{ $seconds } 秒後に再試行します。
partial-retry-inventory-now = TwitchからDropの進行状況が届きませんでした。今すぐ再試行します。
partial-retry-campaigns-in = TwitchからDropsの一覧が届きませんでした。{ $seconds } 秒後に再試行します。
partial-retry-campaigns-now = TwitchからDropsの一覧が届きませんでした。今すぐ再試行します。
partial-notice-retry-now = 今すぐ再試行
inventory-stale-pill-text = Twitchの更新が追いつくまで、保存済みの進行状況を表示しています
emote-sets-session-expired = 7TVのセッションが期限切れです。7TVアカウントを再接続してください。
emote-sets-action-failed = 操作に失敗しました
emote-sets-link-copied = エモートのリンクをコピーしました
emote-sets-open-on-seventv = 7tv.appで開く
add-emotes-drawer-sort-trending = トレンド
add-emotes-drawer-sort-top = 人気
add-emotes-drawer-sort-newest = 新着
add-emotes-drawer-add-failed-name = エモートを追加できませんでした(同じ名前がセットにすでにある可能性があります)
add-emotes-drawer-add-failed = エモートを追加できませんでした
add-emotes-drawer-not-found = そのエモートは見つかりませんでした
add-emotes-drawer-resolve-failed = エモートを特定できませんでした
add-emotes-drawer-title = エモートを追加
add-emotes-drawer-to-set = 追加先: { $name }
add-emotes-drawer-search-placeholder = 7TVのエモートを検索、または7tv.appのリンクを貼り付け
add-emotes-drawer-resolve = このリンク / IDを読み込む
add-emotes-drawer-filter-animated = アニメーション
add-emotes-drawer-filter-zero-width = ゼロ幅
add-emotes-drawer-filter-exact = 完全一致
add-emotes-drawer-none = エモートが見つかりません。
add-emotes-drawer-added = 追加済み
add-emotes-drawer-add-custom-name = 名前を付けて追加
add-emotes-drawer-alias-mark = aA
add-emotes-drawer-upload = 見つかりませんか? 7tv.appで新しいエモートをアップロードしてから、ここで検索してください。
channel-workspace-tab-emotes = エモート
channel-workspace-tab-sets = セット
channel-workspace-tab-editors = エディター
channel-workspace-view-only = 閲覧のみです。このチャンネルのエモートを変更する権限がありません。
channel-workspace-no-set-short = セットなし
channel-workspace-active = 使用中
channel-workspace-personal = パーソナル
channel-workspace-add-emotes = エモートを追加
channel-workspace-no-set = このチャンネルにはまだエモートセットがありません。
channel-workspace-no-set-create = このチャンネルにはまだエモートセットがありません。「セット」タブから作成できます。
editors-panel-user-not-found = 「{ $name }」の7TVユーザーが見つかりませんでした
editors-panel-invited = { $name } をエディターとして招待しました
editors-panel-add-failed = エディターを追加できませんでした
editors-panel-lookup-placeholder = Twitchのユーザー名またはID
editors-panel-invite = 招待
editors-panel-add-editor = エディターを追加
editors-panel-accept-note = エディターは、招待を承諾すると変更できるようになります。
editors-panel-none = エディターはまだいません。
editors-panel-state-pending = 招待中
editors-panel-state-declined = 辞退
editors-panel-state-editor = エディター
editors-panel-perm-emotes = エモート
editors-panel-perm-sets = セット
editors-panel-revoke = 権限を外す: { $label }
editors-panel-grant = 権限を付ける: { $label }
editors-panel-confirm-remove = エディターの削除を確定
editors-panel-remove = エディターを削除
emote-detail-original = 元の名前: { $name }
emote-detail-by = 作成者: { $name }
emote-detail-animated = アニメーション
emote-detail-overlay = オーバーレイ
emote-detail-nsfw = NSFW
emote-detail-channel-count =
    { $count ->
       *[other] { $count } チャンネル
    }
emote-detail-rename = 名前を変更
emote-detail-unset-overlay = オーバーレイを解除
emote-detail-make-overlay = オーバーレイにする(ゼロ幅)
emote-detail-remove-confirm = 削除しますか?
emote-detail-add-to = 追加先: { $name }
emote-detail-choose-set = セットを選択
emote-detail-added = 追加済み
emote-detail-loading-channels = チャンネルを読み込み中…
emote-detail-connect-to-add = 7TVアカウントを接続すると、編集できるチャンネルにこのエモートを追加できます。
emote-detail-connect-and-edit = 7TVアカウントを接続し、チャンネルのエディターになると、ここからこのエモートを追加できます。
emote-detail-connect-seventv = 7TVを接続
emote-detail-emote-added = エモートを追加しました
emote-detail-add-to-channel = 編集できるチャンネルに追加
emote-detail-channel = チャンネル
emote-detail-channel-self = { $name }(あなた)
emote-detail-set = セット
emote-detail-no-permission = { $name } のエモートを編集する権限がありません。
emote-grid-remove-failed = エモートを削除できませんでした
emote-grid-rename-failed = エモートの名前を変更できませんでした
emote-grid-update-failed = エモートを更新できませんでした
emote-grid-filter-placeholder = このセットのエモートを絞り込む
emote-grid-no-match = 条件に一致するエモートはありません。
emote-grid-empty = このセットは空です。
emote-grid-previous-page = 前のページ
emote-grid-next-page = 次のページ
emote-grid-overlay = オーバーレイ
emote-grid-confirm-remove = 削除を確定
emote-grid-unset-overlay = オーバーレイを解除
emote-grid-make-overlay = オーバーレイにする(ゼロ幅)
emote-grid-rename = 名前を変更
sets-panel-new-set-placeholder = 新しいセットの名前
sets-panel-create = 作成
sets-panel-new-set = 新しいセット
sets-panel-none = このチャンネルにはまだエモートセットがありません。
sets-panel-capacity = 容量 { $value }
sets-panel-active = 使用中
sets-panel-set-active-tip = このチャンネルの使用中セットにする
sets-panel-set-active = 使用中にする
sets-panel-edit-capacity = 容量を編集
sets-panel-rename-set = セット名を変更
sets-panel-confirm-delete = セットの削除を確定
sets-panel-delete-set = セットを削除

# Chat: drops bar and drawer, emote palette window, global chat search, AutoMod held rows, image uploads, link previews, manage channel window, moderator logs, mod slider
creator-chip-twitch-profile = Twitchプロフィール
creator-chip-site-profile = { $site }のプロフィール
# The emote's creator: "by Name"
creator-chip-by = 作者: { $name }
# The lip's spoken line when the lead reward waits on a linked game account
drops-chat-bar-spoken-link = { $name }、受け取るにはアカウントを連携してください
drops-chat-bar-rewards-here = ここで獲得できる報酬が{ $count }件
drops-chat-bar-rewards-spoken = このチャンネルで獲得できる報酬が{ $count }件
drops-chat-bar-preview-name = Rustパーカー
# Must start with the time (a number and d, h or m), then a space and the rest
drops-chat-bar-preview-status = 12m 視聴で獲得
drops-chat-bar-preview-spoken = Rustパーカー、あと12分
drops-chat-bar-claim = 受け取る
drops-chat-bar-claiming = 受け取り中
drops-chat-bar-ready = 受け取り可
drops-chat-bar-link-to-claim = アカウント連携で受け取り
drops-chat-bar-tuck-away = Dropsバーをしまう
# { $spoken } is the reward line, for example "Rust hoodie, 12 minutes left"
drops-chat-bar-hairline-aria = { $spoken }。Dropsバーを表示
drops-chat-bar-show = Dropsバーを表示
drops-chat-bar-tuck-until-new = 新着があるまでしまう
drops-chat-bar-more =
    { $count ->
       *[other] このチャンネルにあと{ $count }件
    }
drops-chat-bar-click-for-all = クリックですべて表示
drops-drawer-title = このチャンネルのDrops
drops-drawer-left = 残り{ $count }件
# For example "1 of 3" rewards claimed
drops-drawer-progress = { $claimed } / { $total }
# { $time } is a short time such as 12m
drops-drawer-time-left = あと<time>{ $time }</time>
drops-drawer-claimed = 受け取り済み
drops-drawer-claiming = 受け取り中
drops-drawer-ready-to-claim = 受け取り可能
drops-drawer-link-game-account = 受け取るにはゲームアカウントを連携してください
drops-drawer-watched-waiting = 視聴完了、Twitchの処理待ち
drops-drawer-minutes-watched = { $current } / { $required } 分視聴済み
emote-palette-window-title = エモート
emote-palette-window-unpin = 最前面の固定を解除
emote-palette-window-keep-on-top = 常に最前面
# Search words such as from: and in: stay in English because the search reads them
global-chat-search-modal-tip-from = ユーザーのメッセージ(複数はカンマ区切り)
global-chat-search-modal-tip-in = 開いている1つのチャンネルに限定。例: in:forsen
global-chat-search-modal-tip-is = メッセージの種類: sub、highlighted、reply、mention、cheer-msg
global-chat-search-modal-tip-badge = 送信者がバッジを付けている。例: badge:moderator
global-chat-search-modal-tip-link = リンクを含むメッセージ
global-chat-search-modal-tip-regex = 正規表現(スペースは引用符で囲む)
global-chat-search-modal-tip-not = 次の語を除外。例: !from:nightbot
global-chat-search-modal-search-failed = 検索に失敗しました
global-chat-search-modal-matches-limit = { $limit }件以上が一致
global-chat-search-modal-matches =
    { $count ->
       *[other] { $count }件が一致
    }
global-chat-search-modal-aria = 開いているすべてのチャットを検索
global-chat-search-modal-title = チャット横断検索
global-chat-search-modal-no-open-chats = 開いているチャットなし
global-chat-search-modal-open-chats =
    { $count ->
       *[other] 開いているチャット{ $count }件
    }
# Keyboard hint for the arrow keys
global-chat-search-modal-up-down = 上/下
global-chat-search-modal-close = チャット横断検索を閉じる
global-chat-search-modal-placeholder = 開いているチャットのメッセージを検索(from:、in:、is:sub、badge:、regex:)
global-chat-search-modal-input-aria = 開いているすべてのチャットを横断して検索
global-chat-search-modal-clear = 検索語を消去
global-chat-search-modal-scope = 検索対象のチャンネル
global-chat-search-modal-all-open = 開いているすべてのチャット
global-chat-search-modal-none-to-search = 現在、検索できるチャットが開いていません。
global-chat-search-modal-searching = 検索中…
global-chat-search-modal-no-matches = 最近の履歴に一致するものはありません。
held-message-row-held = AutoModが保留中
held-message-row-allowing = 許可中…
held-message-row-allow = 許可
held-message-row-denying = 拒否中…
held-message-row-deny = 拒否
hover-pause-chip-resume = チャットを再開
image-upload-section-edit-hint-delete = 画像をタップすると削除します。
image-upload-section-edit-hint-mixed = 画像をタップすると削除します。ゴミ箱マークのホストはファイルごと削除し、それ以外のホストはファイルが残るため、リンクは使えたままです。
image-upload-section-edit-hint-remove = 画像をタップするとこの一覧から外します。ホストにはファイルが残るため、リンクは使えたままです。
image-upload-section-uploading = { $host }にアップロード中…
image-upload-section-uploading-generic = ホストにアップロード中…
image-upload-section-choose = 画像を選択
image-upload-section-formats = JPG、PNG、GIF、WebP
image-upload-section-formats-limit = JPG、PNG、GIF、WebP(最大{ $max } MB)
image-upload-section-uploads = アップロード
image-upload-section-open-manager = アップロード管理を開く
image-upload-section-show-as = アップロードの表示形式
image-upload-section-view-pictures = 画像
image-upload-section-view-details = 詳細
image-upload-section-open-folder = フォルダーを開く
image-upload-section-title = 画像アップロード
image-upload-section-up-to-mb = 最大{ $max } MB
# { $hours } is how many hours an upload's link lasts
image-upload-section-links-last = リンクの有効期間 { $hours }時間
image-upload-section-links-expire = リンクに有効期限あり
image-upload-section-kept = 保存
image-upload-section-deletable = 削除可
image-upload-section-where = アップロード先
image-upload-section-delete-picture = この画像を削除
image-upload-section-remove-picture = この画像を一覧から外す
image-upload-section-send-again-insert = この画像を再送信して新しいリンクを挿入
image-upload-section-insert-picture-link = この画像のリンクを挿入
image-upload-section-uploaded = アップロード: { $when }
image-upload-section-send-it-again = 再送信して新しいリンクを取得
image-upload-section-send-again-short = 再送信して挿入
image-upload-section-insert-link = リンクを挿入
image-upload-section-send-again-fresh = 再送信して新しいリンクを取得
image-upload-section-delete-from = { $host }から削除
image-upload-section-remove-tip = この一覧から外す(ホストにはファイルが残ります)
image-upload-section-remove-from-list = 一覧から外す
link-preview-card-load = プレビューを読み込む · { $host }
link-preview-card-always-trust = { $host }を常に信頼
link-preview-card-unavailable = プレビューはありません · { $host }
link-preview-card-youtube-video = YouTube動画
# { $shown } is a short follower count such as 1.2K
link-preview-card-followers = · フォロワー{ $shown }人
# { $shown } is a short view count such as 1.2K
link-preview-card-views = 視聴{ $shown }回
link-preview-card-twitch-vod = TwitchのVOD
link-preview-card-twitch-clip = Twitchのクリップ
link-preview-card-online = オンライン <n>{ $count }</n>人
link-preview-card-members = メンバー <n>{ $count }</n>人
link-preview-card-join = 参加
link-preview-card-linked-image = リンク先の画像
manage-channel-window-blocked-terms = ブロックした語句
manage-channel-window-unban-requests = BAN解除リクエスト
manage-channel-window-title = チャンネル管理
# The page picker in the window header
manage-channel-window-page = ページ
manage-channel-window-back-to-panel = パネルに戻る
moderation-group-title = モデレーション
moderation-group-mod-room = モデレーター用ルーム
moderation-group-mod-room-detail = 暗号化されたモデレーターチャット
moderation-group-announce = アナウンス
moderation-group-unban-requests = BAN解除リクエスト
moderation-group-stop-nuke = 実行中の /nuke を停止
moderation-group-stopped-nukes =
    { $count ->
       *[other] 実行中の /nuke を { $count } 件停止しました
    }
moderation-group-stop-failed = 停止できませんでした
# { $count } is how many nukes are running
moderation-group-stop-count = { $count }件を停止
moderation-group-unpin-message = メッセージのピン留めを外す
moderation-group-unpinned = ピン留めを外しました
moderation-group-nothing-pinned = 現在ピン留めはありません
moderation-group-unpin = ピン留め解除
moderation-group-blocked-terms = ブロックした語句
moderation-group-clear-everyone = 全員のチャットを消去しますか?
moderation-group-chat-cleared = チャットを消去しました
moderation-group-clear-failed = チャットを消去できませんでした
moderation-group-clear-chat = チャットを消去
# Short for messages, after a ban or removal
mod-logs-widget-msgs =
    { $count ->
       *[other] { $count }件
    }
mod-logs-widget-banned = BAN
mod-logs-widget-timed-out = タイムアウト
mod-logs-widget-removed = 削除
mod-logs-widget-message-deleted = メッセージ削除
mod-logs-widget-chat-cleared = チャット消去
mod-logs-widget-unbanned = BAN解除
mod-logs-widget-timeout-lifted = タイムアウト解除
mod-logs-widget-warned = 警告
mod-logs-widget-vip-granted = VIP付与
mod-logs-widget-vip-removed = VIP解除
mod-logs-widget-modded = モデレーター任命
mod-logs-widget-unmodded = モデレーター解任
mod-logs-widget-raid-started = レイド開始
mod-logs-widget-raid-cancelled = レイド中止
mod-logs-widget-emote-only-on = エモート限定モード オン
mod-logs-widget-emote-only-off = エモート限定モード オフ
mod-logs-widget-followers-only-on = フォロワー限定モード オン
mod-logs-widget-followers-only-off = フォロワー限定モード オフ
mod-logs-widget-subs-only-on = サブスク限定モード オン
mod-logs-widget-subs-only-off = サブスク限定モード オフ
mod-logs-widget-slow-mode-on = スローモード オン
mod-logs-widget-slow-mode-off = スローモード オフ
mod-logs-widget-unique-chat-on = ユニークチャット オン
mod-logs-widget-unique-chat-off = ユニークチャット オフ
mod-logs-widget-blocked-term-added = ブロック語句を追加
mod-logs-widget-blocked-term-removed = ブロック語句を削除
mod-logs-widget-permitted-term-added = 許可語句を追加
mod-logs-widget-permitted-term-removed = 許可語句を削除
mod-logs-widget-unban-approved = BAN解除を承認
mod-logs-widget-unban-denied = BAN解除を却下
# The label of a moderation action Twitch sent that has no name of its own
mod-logs-widget-action = 操作
mod-logs-widget-unban-aria = { $name }のBANを解除
mod-logs-widget-lift-aria = { $name }のタイムアウトを解除
mod-logs-widget-this-chatter = このチャッター
mod-logs-widget-unban = BAN解除
mod-logs-widget-lift-timeout = タイムアウト解除
mod-logs-widget-view-profile = { $name }のプロフィールを見る
mod-logs-widget-no-events = イベントなし
mod-logs-widget-title = モデレーターログ
mod-logs-widget-combine = 1つの一覧にまとめる
mod-logs-widget-split = チャンネルごとの列に分ける
# { $label } is the name of a plugin's column
mod-logs-widget-dock-hide = { $label }を隠す
mod-logs-widget-dock-show = このペインに{ $label }を表示
mod-logs-widget-settings = モデレーション設定
mod-logs-widget-clear = ログを消去(これらのチャンネルの保存済み履歴も消えます)
mod-logs-widget-empty = モデレーションイベントはまだありません
mod-slider-drag-right = 右にドラッグして実行
mod-slider-let-go-to-cancel = 離すとキャンセル
# Added after the step name, so it starts with a comma
mod-slider-hold-for-ban = 、BANは長押し

# Chat: moderation tags, polls and predictions, stream manager, songs, translation
moderation-tag-timed-out = タイムアウト
moderation-tag-banned = BAN
moderation-tag-deleted = 削除済み
moderation-tag-timed-out-for = { $length }のタイムアウト
moderation-tag-strike-timeout-for-by = [{ $name }による{ $length }のタイムアウト]
moderation-tag-strike-timeout-for = [{ $length }のタイムアウト]
moderation-tag-strike-timeout-by = [{ $name }によるタイムアウト]
moderation-tag-strike-timeout = [タイムアウト]
moderation-tag-strike-ban-by = [{ $name }によるBAN]
moderation-tag-strike-ban = [BAN]
moderation-tag-strike-deleted-by = [{ $name }が削除]
moderation-tag-strike-deleted-mod = [モデレーターが削除]
moderation-tag-tip-by = 実行者: { $name }
moderation-tag-tip-reason = 理由: { $reason }
moderation-tag-spoken-by-reason = { $what }（実行者: { $name }）。理由: { $reason }
moderation-tag-spoken-by = { $what }（実行者: { $name }）
moderation-tag-spoken-reason = { $what }。理由: { $reason }
own-send-row-sending = 送信中…
own-send-row-held = モデレーターの確認待ち
own-send-row-not-sent = 送信されませんでした: { $reason }
own-send-row-not-posted = Twitch に投稿されませんでした
own-send-row-may-not-have-posted = 投稿されていない可能性があります
own-send-row-resend = 再送信
own-send-row-put-in-box = 入力欄に戻す
own-send-row-restore = 元に戻す
timeout-details-reason = 理由: <bdi>{ $reason }</bdi>
timeout-details-by = タイムアウトを実行: <bdi>{ $name }</bdi>
paint-name-tip-label = 7TVペイント: { $name }
pinned-bar-collapse = ピン留めメッセージを折りたたむ
pinned-bar-unpin = ピン留めを外す
pinned-bar-pinned-by = ピン留めした人:
manager-kit-open-larger = 拡大して開く
manager-kit-hint-start = 開始
manager-kit-hint-close = 閉じる
manager-kit-starting = 開始中
manager-kit-started = 開始しました
manager-store-no-answer = Twitch から応答がありませんでした。
poll-prediction-composer-problem-question = 質問を入力してください
poll-prediction-composer-problem-min-choices = { $min ->
   *[other] 選択肢を{ $min }個以上入力してください
}
poll-prediction-composer-problem-min-outcomes = { $min ->
   *[other] 結果を{ $min }個以上入力してください
}
poll-prediction-composer-problem-too-long = 文字数を超えている部分を短くしてください
poll-prediction-composer-kind-aria = 投票または予想
poll-prediction-composer-poll = 投票
poll-prediction-composer-prediction = 予想
poll-prediction-composer-question = 質問
poll-prediction-composer-recent-tip = 最近のものを再利用
poll-prediction-composer-recent = 最近
poll-prediction-composer-title-poll-hint = 次は何をプレイする？
poll-prediction-composer-title-prediction-hint = この試合は勝てる？
poll-prediction-composer-choices = 選択肢
poll-prediction-composer-outcomes = 結果
poll-prediction-composer-runs-for = 実施時間
poll-prediction-composer-duration-aria = 実施時間の長さ
poll-prediction-composer-extra-votes = チャンネルポイントで追加投票
poll-prediction-composer-per-vote = 1票あたり
poll-prediction-composer-preview-poll = あなたの質問
poll-prediction-composer-preview-prediction = あなたの予想
poll-prediction-composer-option = 選択肢{ $n }
poll-prediction-composer-option-of = { $total }個中{ $n }個目の選択肢
poll-prediction-composer-remove-option = 選択肢{ $n }を削除
poll-prediction-composer-start-poll = 投票を開始
poll-prediction-composer-start-prediction = 予想を開始
poll-prediction-composer-title-poll = 投票を開始する
poll-prediction-composer-title-prediction = 予想を開始する
reason-picker-label = { $title }: 理由を選択
reason-picker-no-reason = 理由なし
reason-picker-write = 理由を入力
song-card-open-tip = 「識別した曲」で開く
song-card-search-on = 検索先:
song-result-card-open-label = { $artist }の{ $title }。「識別した曲」で開く
song-result-card-open-tip = 「識別した曲」で開く
song-result-card-open-in = { $name }で開く
listening-words-lemme-hear-that = ちょっと聴かせて
listening-words-ears-up = 耳を澄ませて
listening-words-locked-in = 集中モード
listening-words-vibing = ノリノリ
listening-words-catching-the-vibe = 雰囲気をつかむ
listening-words-ooh-whats-this = おっ、これは？
listening-words-say-less = 皆まで言うな
listening-words-tuning-in = 聴いてます
listening-words-hold-up-listening = ちょっと待って、聴いてる
listening-words-picking-up-the-melody = メロディーをキャッチ中
listening-words-let-me-cook = 任せて
listening-words-cooking = 調理中
listening-words-digging = レコードを掘ってます
listening-words-running-it-down = 追跡中
listening-words-checking-receipts = 証拠を確認中
listening-words-hold-that-thought = ちょっと待ってね
listening-words-almost-got-it = もうすぐ分かりそう
listening-words-putting-a-name = 曲名を探してます
listening-words-found-it = 見つけた
listening-words-got-it = 分かった
listening-words-thats-the-one = これだ
listening-words-here-it-is = ありました
listening-words-banger-found = 名曲発見
listening-words-couldnt-catch-it = 聴き取れませんでした
listening-words-mystery = この曲は分かりませんでした
listening-words-no-clue = これは分かりません
listening-words-didnt-catch = 聞き取れませんでした
stack-marks-hype = ハイプトレイン
stack-marks-prediction = 予想
stack-marks-poll = 投票
stack-marks-drop = Drop
stack-marks-channel-pin = ピン留めメッセージ
stack-marks-mention = メンション
stack-marks-charity = チャリティー募金
stack-marks-mention-pins = ピン留めしたメンション
stack-marks-label = { $name }: { $note }
stream-info-preview-verified = 認証済み
stream-info-preview-live = ライブ
stream-info-preview-offline = オフライン
stream-info-preview-viewers = 視聴者
stream-info-preview-your-title = あなたのタイトル
stream-info-preview-live-viewers = { $count ->
   *[other] ライブ中、視聴者{ $shown }人
}
title-emoji-picker-cat-smileys = スマイリー
title-emoji-picker-cat-people = 人物
title-emoji-picker-cat-animals = 動物
title-emoji-picker-cat-food = 食べ物
title-emoji-picker-cat-travel = 旅行
title-emoji-picker-cat-activities = アクティビティ
title-emoji-picker-cat-objects = 物
title-emoji-picker-cat-symbols = 記号
title-emoji-picker-cat-flags = 旗
title-emoji-picker-results = 検索結果
title-emoji-picker-no-match = 一致する絵文字はありません
title-emoji-picker-label = タイトル用の絵文字
title-emoji-picker-search = 絵文字を検索
title-emoji-picker-note = Twitch のタイトルには絵文字を使えます。Twitch のエモートは使えません。
unban-requests-page-empty = 現在、BAN解除をリクエストしている人はいません。
unban-requests-page-reply-hint = 相手に表示される返信（任意）
unban-requests-page-reply-label = { $name }への返信
unban-requests-page-approve-tip = BAN解除されます
unban-requests-page-approve = 承認
unban-requests-page-deny-tip = BANのままです
unban-requests-page-deny = 却下
unban-requests-failed = 完了できませんでした
blocked-terms-too-short = { $min }文字以上で入力してください。
blocked-terms-too-long = { $max }文字以内にしてください。
blocked-terms-failed = 完了できませんでした
blocked-terms-not-refreshed = 「{ $phrase }」をブロックしました。リストが更新されなかったため、開き直して確認してください。
translation-status-translated-from = { $language }から翻訳
translation-status-getting = { $name }を取得中 { $percent }%
translation-status-translating = 翻訳中
translation-status-already-in = すでに{ $language }です
translation-status-removed = この端末から{ $name }を削除したため、このチャットは翻訳されません。
translation-status-couldnt-get = { $name }を取得できませんでした
translation-status-download-again = { $why } もう一度ダウンロード
translation-status-get-again = { $name }を再取得
chat-header-layout-platforms-name = 連携チャット
chat-header-layout-platforms-about = 他のプラットフォームのチャット
chat-header-layout-viewers-name = 視聴者
chat-header-layout-viewers-about = 視聴人数と視聴者の一覧
chat-header-layout-look-name = 見た目とフィルター
chat-header-layout-look-about = クローゼット、チャットプロファイル、フィルター
chat-header-layout-profile-name = チャットプロファイル
chat-header-layout-profile-about = ワンタッチでチャットの見た目を切り替え
chat-header-layout-closet-name = クローゼット
chat-header-layout-closet-about = バッジ、ペイント、名前の色を切り替え
chat-header-layout-pinned-name = ピン留めメッセージ
chat-header-layout-pinned-about = メッセージがピン留めされている間だけ表示
chat-header-layout-translate-name = 翻訳
chat-header-layout-translate-about = このチャットを自分の言語で読む
chat-header-layout-search-name = 検索
chat-header-layout-search-about = メッセージや人を探す
chat-header-layout-popout-name = ポップアウト
chat-header-layout-popout-about = このチャットを別ウィンドウで開く
global-search-routing-chat-hidden = 現在のレイアウトではチャットが非表示です
scrollbar-mark-layout-mentions = メンション
scrollbar-mark-layout-highlights = ハイライト
scrollbar-mark-layout-pinned = ピン留め
scrollbar-mark-layout-announcements = お知らせ
scrollbar-mark-layout-subs = サブスク
scrollbar-mark-layout-redeems = 引き換え
scrollbar-mark-layout-raids = レイド
scrollbar-mark-layout-first-messages = 初めてのメッセージ
use-drop-claim-claimed = ドロップを受け取りました
use-drop-claim-failed = そのドロップを受け取れませんでした。
mod-line-delete-message = メッセージを削除
mod-line-ban = BAN
mod-line-time-out = { $length }のタイムアウト
manager-kit-hint-save = 保存
manager-kit-hint-back = 戻る
manager-kit-hint-pick = 選択
manager-kit-hint-send = 送信
manager-kit-hint-new-line = 改行
manager-kit-saving = 保存中
manager-kit-sending = 送信中
manager-kit-sent = 送信しました
stream-manager-panel-title-info = 配信情報
stream-manager-panel-title-raid = チャンネルをレイド
stream-manager-panel-title-ads = 広告ブレイク
stream-manager-panel-title-rewards = 報酬キュー
stream-manager-panel-title-announce = お知らせ
stream-manager-panel-title = タイトル
stream-manager-panel-title-hint = 何を配信していますか？
stream-manager-panel-emoji = 絵文字
stream-manager-panel-category = カテゴリー
stream-manager-panel-pick-category = カテゴリーを選択
stream-manager-panel-search-categories = カテゴリーを検索
stream-manager-panel-recent-categories = 最近のカテゴリー
stream-manager-panel-tags = タグ
stream-manager-panel-remove-tag = { $tag }を削除
stream-manager-panel-add-tag = + タグを追加
stream-manager-panel-language = 言語
stream-manager-panel-what-viewers-see = 視聴者に見える内容
stream-manager-panel-in-sidebar = サイドバーでの表示
stream-manager-panel-in-sidebar-live = サイドバーでの表示（ライブ配信中）
stream-manager-panel-picking-up = 保存していない編集を引き継ぎました
stream-manager-panel-start-over = やり直す
stream-manager-panel-save-failed = 保存できませんでした。{ $line } 変更内容は残っています。
stream-manager-panel-discard = 破棄
stream-manager-panel-info-unreadable = 配信情報を今は読み込めません。
stream-manager-panel-info-retry = しばらくしてからもう一度開いてください。
stream-manager-panel-raid-in = { $time }後にレイド
stream-manager-panel-canceling = キャンセル中
stream-manager-panel-cancel-raid = レイドをキャンセル
stream-manager-panel-raid-now = 今すぐレイド
stream-manager-panel-raiding = <name>{ $name }</name>へレイド中
stream-manager-panel-raided = { $name }にレイドしました
stream-manager-panel-raid-canceled = レイドをキャンセルしました
stream-manager-panel-start-raid = レイドを開始
stream-manager-panel-raid-confirm = { $name }をレイドしますか？
stream-manager-panel-raid-note = カウントダウンが終わると視聴者も一緒に移動します。それまではキャンセルできます。
stream-manager-panel-search-channel = チャンネルを検索
stream-manager-panel-next-ad = 次の広告まで{ $time }
stream-manager-panel-snoozing = 延期中
stream-manager-panel-snoozed = 延期しました
stream-manager-panel-snooze-next-ad = 次の広告を延期
stream-manager-panel-run-ad-break = 広告ブレイクを開始
stream-manager-panel-length = 長さ
stream-manager-panel-ad-length = 広告の長さ
stream-manager-panel-queue-error = キューを読み込めませんでした
stream-manager-panel-queue-empty = 待機中のものはありません
stream-manager-panel-resume = 再開
stream-manager-panel-pause = 一時停止
stream-manager-panel-completing-all = すべて完了中
stream-manager-panel-complete-all = すべて完了
stream-manager-panel-working = 処理中
stream-manager-panel-refunded = 返金済み
stream-manager-panel-complete = 完了
stream-manager-panel-reject-tip = ポイントを返金します
stream-manager-panel-reject = 却下
stream-manager-panel-more-waiting = 他にも待機中のものがあり、これらが片付くとここに表示されます。
stream-manager-panel-announce = お知らせを送る
stream-manager-panel-announced = 送信しました
stream-manager-panel-your-announcement = お知らせの内容
stream-manager-panel-color = 色
stream-manager-panel-in-chat = チャットでの表示
stream-manager-panel-announcement = お知らせ
stream-manager-panel-prediction-locked = 予想は締め切られました
stream-manager-panel-poll-running = 投票実施中
stream-manager-panel-prediction-running = 予想実施中
stream-manager-panel-end = 終了
stream-manager-panel-lock = 締め切る
stream-manager-panel-outcome-won = { $outcome }が的中
stream-manager-panel-refund = 返金
stream-manager-panel-running-now = 実施中
stream-manager-panel-open-now = 受付中

# Phone: shared pieces, Rewards, You, Watch, Whispers and Settings backup
platform-menu-all = すべてのプラットフォーム
platform-menu-platform = プラットフォーム
title-controls-cards = カード
title-controls-list = リスト
title-controls-layout = レイアウト
empty-note-pull-to-refresh = 下に引っ張って更新します。
keyboard-dismiss-hide = キーボードを閉じる
category-tag-rail-search = タグを検索
category-tag-rail-tags = タグ
category-tag-sheet-title = タグ
category-tag-sheet-search = タグを検索
category-tag-sheet-filter = タグ<b>「{ $tag }」</b>で絞り込む
category-tag-sheet-type-any = 任意のタグを入力して絞り込めます。
channel-hold-open-chat = チャットを開く
channel-hold-removed = { $name }をキューから削除しました
channel-hold-added = { $name }をキューに追加しました
channel-hold-remove-from-queue = キューから削除
channel-hold-add-to-queue = キューに追加
channel-hold-playing = 再生中
menu-icons-unfavorite = お気に入りから削除
media-row-live = ライブ
media-row-clip = クリップ
mobile-stream-card-live = ライブ
mobile-stream-card-drops-enabled = Drops対応
mobile-stream-card-hype-train = ハイプトレイン
mobile-stream-card-hype-level = { $name } レベル{ $level }
mobile-stream-card-streak = 連続視聴 { $count }
mobile-stream-card-drops = DROPS
stream-card-tags-label = タグ
stream-queue-sheet-title = 配信キュー
stream-queue-sheet-button-queued = 配信キュー、{ $count }件
stream-queue-sheet-refresh = キューのライブ状況を更新
stream-queue-sheet-empty = キューは空です
stream-queue-sheet-empty-hint = 配信カードを長押しして「キューに追加」を選ぶと、次に見る配信を順番に並べられます。
stream-queue-sheet-desktop-only = デスクトップのみ
stream-queue-sheet-live-now = 配信中
stream-queue-sheet-offline = オフライン
stream-queue-sheet-checking = 状況を確認中…
stream-queue-sheet-queued = キュー待ち
stream-queue-sheet-play-now = { $name }を今すぐ再生
stream-queue-sheet-name-desktop-only = { $name }はデスクトップのみ
stream-queue-sheet-move-up = { $name }を上へ
stream-queue-sheet-move-down = { $name }を下へ
stream-queue-sheet-remove = { $name }をキューから削除
stream-queue-sheet-advance = 配信終了で次へ進む
stream-queue-sheet-switch-category = カテゴリー変更で切り替える
stream-queue-sheet-skip-offline = オフラインの配信をスキップ
tag-screen-back = 「探す」に戻る
tag-screen-remove = { $tag }を削除
tag-screen-loading-more = 配信をさらに読み込み中
watch-screen-close = 配信を閉じる
watch-screen-mute = ミュート
watch-screen-unmute = ミュート解除
watch-screen-show-chat = チャット全体を表示
chat-overlay-chrome-width = チャットの幅
chat-overlay-chrome-background = チャットの背景
chat-overlay-chrome-hide = チャットを隠す
dial-indicator-auto = 自動
dial-indicator-brightness = 明るさ
dial-indicator-volume = 音量
dial-indicator-reading = { $axis } { $value }
dial-indicator-zoomed = 画面いっぱいに拡大
dial-indicator-fit = 画面に合わせる
mobile-channel-sheet-videos = ビデオ
mobile-channel-sheet-clips = クリップ
mobile-channel-sheet-live-now = 配信中
mobile-channel-sheet-offline = オフライン
mobile-channel-sheet-show = 表示
mobile-channel-sheet-kind = 種類
mobile-channel-sheet-period = 期間
mobile-channel-sheet-load-failed = 読み込めませんでした
mobile-channel-sheet-sort = 並べ替え
mobile-channel-sheet-link-copied = リンクをコピーしました
mobile-channel-sheet-watch-full = ここから配信全体を視聴
channel-media-kind-archive = 過去の配信
channel-media-kind-highlight = ハイライト
channel-media-kind-upload = アップロード
channel-media-sort-recent = 新着
channel-media-sort-popular = 人気
channel-media-period-24h = 24時間
channel-media-period-7d = 7日間
channel-media-period-30d = 30日間
channel-media-period-all = 全期間
channel-media-empty-archive = 過去の配信はまだありません
channel-media-empty-highlight = ハイライトはまだありません
channel-media-empty-upload = アップロードはまだありません
channel-media-empty-clips = この期間のクリップはありません
channel-media-recorded = { $date }に録画
channel-media-recorded-bare = 録画
close-video-failed = このチャットを「チャット」で開けませんでした。
mobile-clip-editor-made = クリップを作成しました
mobile-clip-editor-failed = クリップを作成できませんでした
mobile-clip-editor-create = クリップを作成
mobile-clip-editor-preview-failed = プレビューを読み込めませんでした。時間を指定してトリミングできます。
mobile-clip-editor-pause = 一時停止
mobile-clip-editor-play = 選択範囲を再生
mobile-clip-editor-getting-footage = 映像を取得中
mobile-clip-editor-making-note = 閉じても大丈夫です。Twitch が作成できれば、Twitch のクリップページに表示されます。
mobile-clip-editor-add-title = クリップを作成するにはタイトルを入力してください。
mobile-clip-editor-drag-handles = ハンドルをドラッグしてトリミング
mobile-clip-editor-title = タイトル
mobile-clip-editor-name-placeholder = クリップに名前を付ける
mobile-clip-editor-making = クリップを作成中
mobile-clip-editor-link-copied = リンクをコピーしました
mobile-clip-editor-open-twitch = Twitch で開く
mobile-clip-editor-gave-up = Twitch はこのクリップをまだ完成させていません。
mobile-clip-editor-still-rendering = Twitch がクリップを作成中です。完成するとここで再生されます。
mobile-clip-editor-twitch-failed = Twitch がクリップを作成できませんでした。もう一度お試しください。
mobile-clip-sheet-title = クリップ
pinned-banner-unpin = メッセージのピン留めを解除
split-handle-resize = プレーヤーとチャットのサイズ変更、タップでリセット
vertical-chat-hide = チャットを隠す
vertical-chat-collapse = チャットを折りたたむ
vertical-view-show-chat = チャットを表示
vertical-view-show-chat-new = チャットを表示、新着メッセージ{ $count }件
vertical-view-landscape = 横向き
vertical-view-watch-landscape = 横向きで視聴
vertical-view-vertical = 縦向き
vertical-view-watch-vertical = 縦向きで視聴
vertical-view-ads-note = 縦向きは Twitch から直接再生されるため、広告が表示されることがあります。
vertical-view-ad-free-detail = 縦向き表示は Twitch から直接再生されます。広告が表示されることがあります。
watch-tag-line-show-all = { $count }個のタグをすべて表示
watch-tag-line-count = { $count }個のタグ
whisper-model-thread-empty = まだメッセージはありません。
whisper-model-discard = 破棄
whisper-model-deleted = メッセージは削除されました
whisper-model-edited = 編集済み
whisper-model-show-earlier = 以前のメッセージを表示
whisper-model-older-on-twitch = Twitch から古いメッセージを読み込む
whisper-model-loading-older = 古いメッセージを読み込み中
whisper-model-older-failed = 古いメッセージを読み込めませんでした。
whisper-model-fallback-reason = メッセージを送信できませんでした。もう一度お試しください。
whisper-model-someone = 誰か
whisper-model-placeholder = { $name }にウィスパー
whisper-model-today = 今日
whisper-model-yesterday = 昨日
whisper-model-today-at = 今日 · { $time }
whisper-inbox-archive-failed = その会話をアーカイブできませんでした。
whisper-thread-inbox = 受信箱
whisper-thread-emotes = エモートと絵文字
whisper-thread-send = 送信
settings-backup-today = 今日
settings-backup-yesterday = 昨日
settings-backup-size-bytes = { $count }バイト
settings-backup-size-kb = { $size } KB
settings-backup-first-copy = 最初のコピーは、次に設定が変更されたときに保存されます。
settings-backup-replace-with = 現在の設定を{ $day }のものに置き換える
settings-backup-restore-day = { $day }を復元
settings-backup-restoring = 復元中…
settings-backup-replace-current = 現在の設定を置換
settings-backup-restore = 復元
settings-backup-saved-downloads = ダウンロードに保存しました。
settings-backup-imported = { $name }をインポートしました。
settings-backup-saving = 保存中…
settings-backup-save-downloads = ダウンロードに保存
settings-backup-importing = インポート中…
settings-backup-import-file = ファイルをインポート
settings-screen-unknown-section = 不明なセクションです。
settings-section-daily-copies = 毎日のコピー
settings-desc-streamnook-keeps-a-copy-of-2d7e = StreamNook は使った日ごとに設定のコピーを保存し、直近7日分を保持します。設定を読み込めなくなった場合は、最新のコピーが自動的に復元されます。
settings-desc-restored-your-settings-now-match-95d6 = 復元しました。設定がこの日の状態になりました。
settings-row-export = エクスポート
settings-desc-saves-the-file-to-downloads-cb6e = ファイルをダウンロードに保存するか、アプリに直接送ります。
settings-row-import = インポート
settings-desc-replaces-your-settings-with-the-9545 = 設定をファイルの内容に置き換えます。アカウントはサインインしたままです。
settings-desc-save-every-setting-to-one-05fe = すべての設定を1つのファイルに保存できます（アカウントは含まれません）。このスマートフォンや別の端末で読み込むこともできます。
you-screen-download-failed = ダウンロードページを開けませんでした。
you-screen-update-to = { $version }に更新
you-screen-you-are-on = 現在のバージョンは{ $version }です
you-screen-you-are-on-size = 現在のバージョンは{ $version } · { $size } MB
you-screen-inbox = 受信箱
you-screen-inbox-whispers = メンション、返信、ウィスパー
you-screen-inbox-replies = メンションと返信
you-screen-inbox-unread = 受信箱に未読があります
you-screen-songs = 曲
you-screen-songs-detail = 識別したすべての曲
you-screen-accounts = アカウント
you-screen-your-twitch = あなたの Twitch
you-screen-your-clips = あなたのクリップ
you-screen-your-clips-detail = 視聴中に作成したクリップ
you-screen-how-you-watch = 視聴の傾向
you-screen-how-you-watch-detail = 1日・1週間の視聴と連続視聴
you-screen-open-on = アプリの起動画面
rewards-screen-loading-badge = バッジを読み込み中
rewards-screen-tab-drops = Drops
rewards-screen-tab-badges = バッジ
rewards-screen-connect-failed = Drops への接続に失敗しました: { $reason }
rewards-screen-title = 報酬
rewards-screen-loading-badges = バッジを読み込み中…
rewards-screen-no-badges = 現在利用できるバッジはありません。
rewards-screen-all-badges = すべてのバッジ
rewards-screen-updating-badges = バッジを更新中
rewards-screen-loading-drops = Drops を読み込み中…
rewards-screen-unreachable = Twitch に接続できません · タップして再試行
rewards-screen-twitch-drops = Twitch Drops
rewards-screen-approval-note = StreamNook が Drops を追跡するには、Twitch で一度だけ承認が必要です。
rewards-screen-waiting = Twitch を待っています…
rewards-screen-approve = Twitch で承認
rewards-screen-search = ゲームやキャンペーンを検索
rewards-screen-in-progress = 進行中
rewards-screen-available-now = 今すぐ参加可能
rewards-screen-recently-earned = 最近獲得
rewards-screen-added = 追加日: { $date }
rewards-screen-event-duration = イベント期間
rewards-screen-more-info = 詳細
rewards-screen-link-page-failed = アカウント連携ページを開けませんでした。
rewards-screen-live-now = 配信中
rewards-screen-watch-channel = { $name }を視聴
rewards-screen-reward-more = { $name }、この報酬の詳細
rewards-screen-earned = 獲得済み
rewards-screen-find-stream = 配信を探す

# Root components: chat rows, chat panel, clip editor and clip player
chat-message-list-label = チャット
# { $name } is a chatter's name
chat-message-view-profile = { $name } のプロフィールを見る
chat-message-click-profile = クリックでプロフィールを表示
chat-message-repeat-times = { $count } 回送信
# { $names } is a list of chatter names
chat-message-repeat-also = { $names } も送信
chat-message-repeat-also-more = { $names } ほか { $count } 人も送信
chat-message-reveal-unlisted = 未掲載の 7TV エモート { $name } を表示
chat-message-unlisted-tip = 未掲載の 7TV エモート · クリックで表示
chat-message-unlisted = 未掲載
chat-message-modifier = モディファイア
chat-message-zero-width = ゼロ幅
chat-message-details-copy-hint = クリックで詳細 · 右クリックでコピー
chat-message-copy-hint = 右クリックでコピー
chat-message-reveal-copy-hint = クリックで表示 · 右クリックでコピー
chat-message-bits = { $count ->
       *[other] { $shown } ビッツ
    }
chat-message-redeemed-highlight = 「自分のメッセージを強調表示」を引き換えました
chat-message-sent-gigantified = 巨大化エモートを送信しました
chat-message-sent-animated = アニメーションメッセージを送信しました
chat-message-sent-sub-only = サブ限定モードでメッセージを送信しました
# { $title } is the name of a channel points reward
chat-message-redeemed-title = { $title } を引き換えました
chat-message-redeemed-reward = チャンネルポイントの報酬を引き換えました
# A verb in a row like "name redeemed reward-title 50"
chat-message-redeemed = 引き換え:
chat-message-event-raid = レイド
chat-message-event-returning = 久しぶりの視聴者
chat-message-event-first = チャット初メッセージ
# Label on your own highlighted messages
chat-message-event-you = あなた
chat-message-event-followed = フォロー中
chat-message-event-announcement = お知らせ
chat-message-event-restricted = 制限付きユーザー
chat-message-event-monitored = 監視対象ユーザー
# { $name } is a channel in a shared chat
chat-message-from = { $name } から
chat-message-from-shared-chat = 共有チャットから
chat-message-switch-failed = { $name } の配信に切り替えられませんでした
# The <name> tag marks where the chatter's name goes
chat-message-cheered = <name></name> が <bits>{ $shown } { $count ->
       *[other] ビッツ
    }</bits> をチアーしました
chat-message-sent-super-amount = <name></name><amt> が { $amount } の { $kind ->
        [sticker] Super Sticker
       *[chat] Super Chat
    } を送りました</amt>
chat-message-sent-super = <name></name><amt> が { $kind ->
        [sticker] Super Sticker
       *[chat] Super Chat
    } を送りました</amt>
chat-message-donated = <name></name><amt> が { $amount } を寄付しました</amt>
chat-message-donated-charity = <name></name><amt> が { $amount } を寄付しました</amt><note>（{ $charity } を支援）</note>
chat-message-watch-streak = { $shown } 回連続で配信を視聴し、連続視聴を達成しました！
chat-message-sub-subscribed = { $name } さんがサブスクしました！
chat-message-sub-resub = { $name } さんが { $shown } { $count ->
       *[other] か月
    }サブスクしています！
# { $recipient } is the viewer who received the gift
chat-message-sub-subgift = { $name } さんが { $recipient } さんにサブスクをギフトしました！
chat-message-sub-mystery = { $name } さんがコミュニティに { $shown } { $count ->
       *[other] 件
    }のサブスクをギフトしています！
chat-message-sub-anon-mystery = 匿名ユーザーがコミュニティに { $shown } { $count ->
       *[other] 件
    }のサブスクをギフトしています！
chat-message-sub-anon-subgift = 匿名ユーザーが { $recipient } さんにサブスクをギフトしました！
# Followed by a list of the viewers who got the gifts
chat-message-gifted-of = { $expected } 件中 { $shown } 件のギフト先:
# Followed by a list of the viewers who got the gifts
chat-message-gifted-to = ギフト先:
# Tag beside your own name in a list of gift recipients
chat-message-you = あなた
chat-message-gifted-more = ほか { $count } 人
chat-message-show-less = 表示を減らす
chat-message-raiding-with = <name></name><raid> が { $shown } { $count ->
       *[other] 人
    }の視聴者でレイドしています！</raid>
chat-message-raiding = <name></name><raid> がレイドしています！</raid>
chat-widget-watching-now = 視聴中
chat-widget-live-for = ライブ配信時間
chat-widget-no-recent = 最近のメッセージはありません
chat-widget-waiting = メッセージを待っています…
chat-widget-no-filter-match = 有効なフィルターに一致するメッセージはありません
# Shown after "Chat Paused": how many messages came in
chat-widget-new-count = （新着 { $shown } 件）
chat-widget-youtube-unconfirmed = YouTube のメッセージが送信されていない可能性があります
chat-widget-restore = 元に戻す
chat-widget-subs-only = サブスクライバーのみチャットできます。
chat-widget-followers-only = フォロワーのみチャットできます。
room-mode-status-blocks = チャット制限中
room-mode-status-exempt = 条件クリア
room-mode-follow-cta = フォロー
room-mode-following-cta = フォロー中…
chat-widget-drops-nothing = 今ここで集められるものはありません
chat-widget-drops-stop-failed = Drops の収集を停止できませんでした
chat-widget-drops-start-failed = Drops の収集を開始できませんでした
chat-widget-drops-collecting = { $game } の Drops を収集中
chat-widget-hidden-filters-profile = フィルターとチャットプロファイルの設定でこのメッセージは非表示になっています
chat-widget-hidden-profile = チャットプロファイルの設定でこのメッセージは非表示になっています
chat-widget-hidden-filters = フィルターの設定でこのメッセージは非表示になっています
chat-widget-clear-filters-profile = フィルターとプロフィールを解除
chat-widget-switch-default = デフォルトに切り替え
chat-widget-clear-filters = フィルターを解除
chat-widget-hidden-settings = チャット設定でこのメッセージは非表示になっています
chat-widget-too-old = このメッセージは古すぎるため、チャットにはもう残っていません
chat-widget-left-buffer = そのメッセージはチャットの履歴から外れました
chat-widget-no-channel-moderate = モデレートするチャンネルがありません
chat-widget-not-sent-disconnected = 送信されませんでした：チャットに接続されていません。しばらくしてからもう一度お試しください。
chat-widget-send-failed = メッセージを送信できませんでした。もう一度お試しください。
# "s" is seconds
chat-widget-slow-mode-wait = スローモード：{ $seconds } 秒待ってください。
# "s" is seconds
chat-widget-slow-mode-tip = スローモード：{ $seconds } 秒後に再送信できます
chat-widget-paste-cut = 貼り付けたテキストは { $shown } 文字に切り詰められました。
chat-widget-no-stream = 配信が選択されていません
chat-widget-translate-chat = このチャットを翻訳
# { $language } is the language name
chat-widget-translate-chat-target = 新着メッセージを { $language } で表示
chat-widget-translate-chat-yours = 新着メッセージをあなたの言語で表示
chat-widget-search-chat = チャットを検索
chat-widget-search-chat-detail = ここでメッセージや人を探せます
chat-widget-edit-bar = このバーを編集
chat-widget-edit-bar-detail = ここに表示する項目と順序を選べます
chat-widget-back-to-chat = チャットに戻る
chat-widget-viewers = 視聴者
chat-widget-viewers-list = 視聴者リスト
chat-widget-absent-beside-stream = 配信の横のチャットに表示されます
chat-widget-absent-combined-off = 統合チャットは設定でオフになっています
chat-widget-absent-sign-in = 使うには Twitch にサインインしてください
chat-widget-absent-twitch-only = Twitch のチャットに表示されます
# { $when } is a date and time
chat-widget-last-live = 最後のライブ: { $when }
chat-widget-not-streaming = 現在配信していません
chat-widget-hide-pinned = ピン留めメッセージを隠す
chat-widget-show-pinned = ピン留めメッセージを表示
chat-widget-pinned-message = ピン留めメッセージ
chat-widget-show-header = チャットヘッダーを表示
chat-widget-just-you = あなただけ
# Follows a number: how many people are in a mod room
chat-widget-in-room = 人が参加中
chat-widget-connecting = 接続中…
chat-widget-chat = チャット
chat-widget-encrypted = 暗号化
chat-widget-not-connected = チャットに接続されていません。メッセージを送信できません。
chat-widget-nuke-empty = 履歴にはまだ一致するものがありません
# { $action } is what the nuke would do, such as ban or delete
chat-widget-nuke-preview = プレビュー（{ $action }）：<n>{ $users }</n> { $userCount ->
       *[other] 人
    }の <n>{ $messages }</n> { $messageCount ->
       *[other] 件
    }のメッセージ
chat-widget-send-again = 再送信
# { $reason } is why the message was refused
chat-widget-not-sent = 送信されませんでした：{ $reason }
chat-widget-typed-emotes = 入力したエモートのプレビュー
chat-widget-unlisted-emote = { $name } · 未掲載の 7TV エモート
chat-widget-vod-chat = VOD チャット
chat-widget-live-chat = ライブチャット
chat-widget-deck-twitch = エモート、GIF、コマンド
chat-widget-deck-other = エモートとコマンド
chat-widget-share-streak = 連続視聴を共有
chat-widget-send-message = メッセージを送信
chat-widget-cheer = { $shown } { $count ->
       *[other] ビッツ
    }をチアー
chat-widget-send-again-in = { $count } 秒後に再送信
clip-editor-preview-failed = プレビューを読み込めませんでした。時間を指定してトリミングできます。
clip-editor-making-note = このウィンドウは閉じても大丈夫です。Twitch で作成されると、Twitch のクリップページに表示されます。
clip-editor-needs-title = クリップを作成するにはタイトルを入力してください。
clip-editor-create = クリップを作成
clip-editor-failed = クリップを作成できませんでした
clip-editor-play-selection = 選択範囲を再生
clip-editor-pause = 一時停止
clip-editor-getting-footage = 映像を取得しています
clip-editor-preview-selection = 選択範囲をプレビュー
clip-editor-title-placeholder = クリップのタイトル（必須）
clip-editor-title-label = クリップのタイトル
clip-editor-making = クリップを作成中
clip-modal-no-chat = このクリップのチャットはありません。
clip-modal-no-broadcast = 元の配信はもう利用できません。
clip-modal-chat-failed = このクリップのチャットを読み込めませんでした。
clip-modal-loading-chat = チャットを読み込み中…
clip-modal-link-copied = クリップのリンクをコピーしました
clip-modal-copy-failed = リンクをコピーできませんでした
clip-modal-no-channel = 投稿先のチャンネルがありません
clip-modal-posted = クリップをチャットに投稿しました
clip-modal-unconfirmed = クリップを送信しました。Twitch からの確認はまだありません
clip-modal-post-failed = チャットに投稿できませんでした
clip-modal-deleted = クリップを削除しました
clip-modal-delete-failed = クリップを削除できませんでした
clip-modal-send-to-chat = チャットに送信
clip-modal-edit-on-twitch = Twitch で編集
clip-modal-open-in-browser = ブラウザーで開く
clip-modal-confirm-delete = 削除しますか？
clip-modal-created = クリップを作成しました
clip-modal-hide-replay = チャットリプレイを隠す
clip-modal-show-replay = チャットリプレイを表示
clip-modal-close = クリップを閉じる
clip-modal-load-failed = このクリップを読み込めませんでした。
clip-modal-preparing = クリップを準備しています…

# Mod rooms, member profile, Twitch card moderation, watch stats
mod-room-pane-today = 今日
mod-room-pane-yesterday = 昨日
mod-room-pane-decrypt-failed = 復号できません
mod-room-pane-decrypting = 復号中...
mod-room-pane-edited = (編集済み)
mod-room-pane-failed = 失敗
mod-room-pane-discard = 破棄
mod-room-pane-reply = 返信
mod-room-pane-connect-title = モデレータールームを接続
mod-room-pane-connect-body = 担当しているチャンネルへの1回限りのアクセスを許可すると、そのプライベートなモデレータールームに参加できます。
mod-room-pane-opening-browser = ブラウザーを開いています...
mod-room-pane-supporter-title = サポーター限定機能
mod-room-pane-supporter-body = モデレータールームは StreamNook のサポーターと購読者が利用できます。
mod-room-pane-become-supporter = サポーターになる
mod-room-pane-none-title = ここにはモデレータールームがありません
mod-room-pane-none-body = このチャンネルのモデレーターではないため、参加できるルームがありません。
mod-room-pane-error-title = モデレータールームに接続できません
mod-room-pane-error-body = 接続中に問題が発生しました。しばらくしてからもう一度お試しください。
mod-room-pane-empty = まだメッセージはありません。モデレーターチームにあいさつしましょう。
mod-room-pane-new = 新着
mod-room-pane-jump-to-latest = 最新へ移動
# { $name } is a chat member typing in the mod room
mod-room-pane-typing-one = { $name } が入力中...
mod-room-pane-typing-two = { $first } と { $second } が入力中...
mod-room-pane-typing-several = 複数の人が入力中...
mod-room-pane-editing = メッセージを編集中
mod-room-pane-attach-image = 画像を添付
mod-room-pane-emotes = エモート
mod-room-pane-placeholder-connecting = 接続中...
mod-room-pane-placeholder-encrypted = 暗号化メッセージ
mod-room-pane-placeholder-securing = ルームを保護しています...
mod-room-pane-send = 送信
mod-room-pane-attachment-unavailable = 添付ファイルを表示できません
mod-room-pane-attachment-alt = 添付ファイル
identity-chips-paint = 7TV ペイント: { $name }
identity-chips-atmosphere = アトモスフィア: { $name }
identity-chips-open-7tv = 7TV プロフィールを開く
member-profile-hero-fallback-name = StreamNook メンバー
member-profile-hero-views = プロフィール閲覧数
# Short for "number", shown before a member's StreamNook number
member-profile-hero-number-sign = No.
profile-nameplate-open-page = { $name }さんの StreamNook ページを開く
profile-nameplate-link-copied = リンクをコピーしました
relic-strip-title = レリック
relic-strip-view-all = すべて表示 ({ $count })
reliquary-title = レリックの保管庫
twitch-card-moderate-press-again = もう一度押すとBAN
twitch-card-moderate-change-refused = Twitch がその変更を受け付けませんでした
# { $action } is a moderation action such as "10 minutes" or "Ban"
twitch-card-moderate-shift-click = { $action }。Shift を押しながらクリックすると、先にチャットで編集できます
twitch-card-moderate-title = モデレーター操作
# { $action } is the button label (such as Warn); { $name } is the person who will see the reason
twitch-card-moderate-reason-label = { $action }: { $name }さんに表示される理由
twitch-card-moderate-reason-placeholder = 理由を入力するか、下から選択
# Twitch's Low Trust treatment for a suspicious chatter
twitch-card-moderate-low-trust = 信頼度が低い
twitch-card-moderate-not-flagged = このチャンネルを開いている間、Twitch はこのユーザーにフラグを付けていません。
twitch-card-moderate-history = 履歴
twitch-card-moderate-asking = Twitch に問い合わせ中…
twitch-card-moderate-no-answer = Twitch から応答がありませんでした。しばらくしてからもう一度お試しください。
twitch-card-moderate-empty = ここには記録がありません。
# { $name } is the moderator who took the action
twitch-card-moderate-by = 実行者: { $name }
twitch-card-moderate-show-fewer = 表示を減らす
twitch-card-moderate-show-all = { $count } 件すべて表示
watch-section-persona-early-bird = 早起きタイプ
watch-section-persona-early-bird-owner = チャットの誰よりも早く起きています。
watch-section-persona-early-bird-pub = チャットの誰よりも早起き。
watch-section-persona-afternoon = 午後の常連
watch-section-persona-afternoon-owner = あなたの視聴は午後のペースです。
watch-section-persona-afternoon-pub = 午後のペースで視聴。
watch-section-persona-prime-time = プライムタイム派
watch-section-persona-prime-time-owner = チャットが盛り上がり始める頃にちょうど現れます。
watch-section-persona-prime-time-pub = チャットが盛り上がり始める頃にちょうど登場。
watch-section-persona-night-owl = 夜型
watch-section-persona-night-owl-owner = 就寝時間は目安のようなものです。
watch-section-persona-night-owl-pub = 就寝時間は目安のようなもの。
watch-section-part-morning = 朝
watch-section-part-afternoon = 午後
watch-section-part-evening = 夜
watch-section-part-late-night = 深夜
watch-section-this-month = 今月
watch-section-last-month = 先月
watch-section-only-you = あなたにだけ表示されます
watch-section-peak-badge = ピーク
watch-section-percent-of-peak = ピークの { $pct }%
watch-section-quiet = 静か
watch-section-aria-by-hour = 時間帯別の視聴
watch-section-aria-by-day = 曜日別の視聴
watch-section-aria-streak-grid = 配信があった日、直近16週間
watch-section-your-day = あなたの1日 (06:00〜06:00)
# { $name } is the member whose profile this is
watch-section-their-day-named = { $name }さんの1日 (06:00〜06:00)
watch-section-their-day = 1日の流れ (06:00〜06:00)
watch-section-eq-days = 連続日数
watch-section-eq-movies = 映画
watch-section-eq-work-weeks = 勤務週
watch-section-eq-flights = 東京行きフライト
# { $time } is an hour such as 21:00
watch-section-peak-hour = ピーク { $time }
watch-section-hours-watched = 視聴時間
watch-section-tracked-hours = 記録した時間
# Short for hours, shown after a large number
watch-section-hours-unit = 時間
watch-section-tracked-since-recap = { $date } から { $hours } を記録 · Twitch Recap から { $recap }
watch-section-tracked-since = { $date } から { $hours } を記録
watch-section-tap-for-another = タップで別のコメント
watch-section-tracked-since-h = { $date } から { $hours } 時間を記録
watch-section-your-rhythm = あなたのリズム
watch-section-rhythm = リズム
watch-section-every-hour-since = { $date } からの毎時
watch-section-parts-of-day = 時間帯
# { $part } is 0 morning, 1 afternoon, 2 evening, 3 late night
watch-section-part-share =
    { $part ->
        [0] 朝が { $pct }%
        [1] 午後が { $pct }%
        [2] 夜が { $pct }%
       *[3] 深夜が { $pct }%
    }
watch-section-busiest-hour = 最も活発な時間 { $time }
# { $dow } is the weekday: 0 Monday to 6 Sunday
watch-section-most-day-owner =
    { $dow ->
        [0] 月曜日
        [1] 火曜日
        [2] 水曜日
        [3] 木曜日
        [4] 金曜日
        [5] 土曜日
       *[6] 日曜日
    }に一番よく視聴しています
watch-section-most-day-public = { $day }は配信日
watch-section-your-week = あなたの1週間
watch-section-week = 週
watch-section-share-by-day = 曜日別の視聴の割合
watch-section-week-hover-top = { $day } · { $pct }% · 最多の日
watch-section-week-hover = { $day } · 視聴の { $pct }%
watch-section-longest-streak = 最長の連続記録
watch-section-days =
    { $count ->
       *[other] { $count } 日
    }
watch-section-date-range = { $from } 〜 { $to }
watch-section-days-in-a-row = 配信がある日の連続日数
watch-section-day-unit =
    { $count ->
       *[other] 日
    }
# { $count } is the number of channels; { $shown } is the same number formatted
watch-section-channels-on-twitch =
    { $count ->
       *[other] Twitch で { $shown } チャンネル
    }
watch-section-top-of-on-twitch = Twitch 全 { $total } 件中の上位 { $shown } 件
watch-section-top-on-twitch = Twitch の上位 { $shown } 件
watch-section-your-channels = あなたのチャンネル
watch-section-channels = チャンネル
watch-section-top-by-hours = 視聴時間 1位
watch-section-top-share-owner = { $hours } 時間 · あなたの視聴時間の { $share }%
watch-section-top-share-public = { $hours } 時間 · 全視聴時間の { $share }%
watch-section-level-quiet = 静かな日
watch-section-level-light = 軽め
watch-section-level-solid = しっかり
watch-section-level-heavy = たっぷり
watch-section-longest-sub = 最長 · { $from } 〜 { $to }
watch-section-no-streak = まだ連続記録なし
watch-section-today = 今日
watch-section-hover-day-streak = { $day } · { $level } · 連続中
watch-section-hover-day = { $day } · { $level }
watch-section-streaks = 連続記録
watch-section-streak-counting =
    <b>{ $count ->
       *[other] { $count } 日
    }</b>継続中です。
watch-section-start-streak = 今日から連続記録を始めましょう。
# { $month } is a month name
watch-section-month-so-far = { $month }のここまで
watch-section-on-pace = ペース比
watch-section-new-this-month = 今月から
watch-section-day-alone = { $date } だけで { $time }。
watch-section-next-up = 次の目標
watch-section-hours-accolades = 視聴時間のアコレード
watch-section-all-accolades = 視聴時間のアコレードをすべて獲得しました
# { $count } is the hours needed; { $hours } is the same number formatted
watch-section-accolade-hours =
    { $count ->
       *[other] アコレード · { $hours } 時間
    }
watch-section-of-hours = { $have } / { $target } 時間
watch-section-to-go-pace = 残り { $hours } 時間 · このペースだと { $month }
watch-section-to-go-no-pace = 残り { $hours } 時間 · まだペースなし
watch-section-platforms =
    { $count ->
       *[other] { $count } プラットフォーム
    }
# { $count } is the number of channels; { $shown } is the same number formatted
watch-section-channel-count =
    { $count ->
       *[other] { $shown } チャンネル
    }
watch-section-since = { $date } から
watch-section-lock-public = あなただけに表示 · 残りはプロフィールに表示されます
watch-section-lock-private = あなただけに表示
watch-section-how-you-watch = あなたの視聴スタイル
watch-section-how-name-watches = { $name }さんの視聴スタイル
watch-section-how-they-watch = このユーザーの視聴スタイル

# Mobile shell, chat sheets, casting and the message bar
mobile-nav-following = フォロー中
mobile-nav-browse = 探す
mobile-nav-drops = Drops
m-mobile-app-loading = StreamNookを読み込み中
m-mobile-onboarding-tagline = エモート、バッジ、コスメティックをそのままに、どこでもTwitchを視聴できます。
m-mobile-onboarding-waiting = サインイン待機中
m-mobile-onboarding-sign-in-again = もう一度サインイン
m-mobile-onboarding-sign-in = Twitchでサインイン
m-use-mobile-boot-new-badge = 新しいバッジ：{ $name }
m-use-mobile-boot-drop-ready = Dropを受け取れます
m-use-mobile-boot-drop-claimed = Dropを受け取りました
m-cast-card-pick = テレビで再生する配信を選んでください。
m-cast-card-starting = 配信を開始しています…
m-cast-card-buffering = バッファリング中…
m-cast-card-paused = 一時停止中
m-cast-card-waiting = テレビを待っています…
m-cast-card-casting-to = { $device }にキャスト中
m-cast-card-casting-to-speaker = スピーカーにキャスト中
m-cast-card-casting-to-tv = テレビにキャスト中
m-cast-card-play-tv = テレビで再生
m-cast-card-pause-tv = テレビで一時停止
m-cast-card-stop = キャストを停止
m-cast-card-ended = キャストが終了しました
m-cast-card-watch-here = このスマホで視聴
m-cast-card-playing-on = { $name }で再生中
m-cast-card-playing-on-tv = テレビで再生中
m-cast-card-filling = ミラーリング中のテレビに全画面で表示しています
m-cast-card-show-phone = スマホの画面を表示
m-cast-sheet-title = テレビで視聴
m-cast-sheet-cast = キャスト
m-cast-sheet-cast-detail = Google CastでテレビやスピーカーにStreamNookから再生します。スマホがリモコンになります。
m-cast-sheet-fill = { $name }に全画面表示
m-cast-sheet-fill-detail = ミラーリング先のテレビで配信を全画面表示します。チャットはスマホに残ります。
m-cast-sheet-mirror = 画面をミラーリング
m-cast-sheet-mirror-detail = スクリーンミラーリング対応のテレビにスマホの画面を表示します。
m-cast-sheet-mirror-hint = このスマホにはミラーリングのショートカットがありません。画面の上から下にスワイプし、クイック設定で「画面のキャスト」「Smart View」「スクリーンミラーリング」を探してください。
m-cast-sheet-no-play-services = キャストにはGoogle Playサービスが必要ですが、このスマホにはありません。ミラーリングは引き続き使えます。
m-cast-sheet-not-castable = キャストはTwitchとKickの配信に対応しています。この配信をテレビで見るには画面をミラーリングしてください。
m-add-chat-sheet-title = チャットを追加
m-badge-sheet-owned = 所持しています
m-badge-sheet-holders = { $count ->
       *[other] { $shown }人が所持
    }
m-badge-sheet-open-website = ウェブサイトを開く
m-blocked-terms-page-block-phrase = 語句をブロック
m-blocked-terms-page-placeholder = 単語またはフレーズ
m-blocked-terms-page-block = ブロック
m-blocked-terms-page-wildcard-hint = * を使うと、spam* のように単語のあらゆる形を対象にできます。
m-blocked-terms-page-length-hint = 2～500文字。
m-blocked-terms-page-blocked-count = ブロック済み · { $count }
m-blocked-terms-page-blocked = ブロック済み
m-blocked-terms-page-search-label = ブロックした語句を検索
m-blocked-terms-page-empty = このチャンネルにはまだブロックした語句がありません。
m-blocked-terms-page-empty-hint = ブロックした語句を含むメッセージはチャットに表示されません。
m-blocked-terms-page-no-match = 「{ $query }」に一致するものはありません。
m-blocked-terms-page-remove-label = { $term }を削除
m-chat-fan-out-reply = 返信
m-chat-fan-out-profile = プロフィール
m-chat-fan-out-copy = コピー
m-chat-fan-out-thread = スレッド
m-chat-fan-out-translate = 翻訳
m-chat-fan-out-delete = 削除
m-chat-fan-out-timeout = タイムアウト
m-chat-fan-out-ban = BAN
m-chat-fan-out-pin = ピン留め
m-chat-fan-out-original = 原文
m-chat-from-sheet-title = チャットの接続先
m-chat-from-sheet-off = { $provider }は設定でオフになっています
m-chat-from-sheet-chat = { $provider }のチャット
m-chat-from-sheet-footer = このチャットはそのプラットフォームのアカウントで読み書きします。この選択は、この配信者のどのプラットフォームでも有効です。
m-chat-from-sheet-live-title = { $provider }でライブ中：{ $title }
m-chat-from-sheet-live = { $provider }でライブ中
m-chat-from-sheet-offline = { $provider }にいますが、現在オフラインです
m-chat-from-sheet-same = 同じ配信者
m-chat-from-sheet-not-them = 別の人
m-chat-from-sheet-link-offer = ここでも配信していますか？リンクすると、そのチャットを読み書きできます。
m-chat-from-sheet-looking = この配信者をKickとYouTubeで探しています。
m-chat-from-sheet-none = この配信者の他のプラットフォームは見つかりませんでした。いずれかのプラットフォームでリンクされたチャンネルがここに表示されます。
m-chat-picker-open-kick = このKickチャットを開く
m-chat-picker-following = フォロー中
m-chat-picker-live = ライブ
m-chat-picker-offline = オフライン
m-chat-picker-together = コラボ中
m-chat-picker-shared-chat = 共有チャット
m-chat-picker-search = チャンネルを検索
m-chat-picker-searching = 検索中…
m-chat-picker-none-found = チャンネルが見つかりません。
m-chat-picker-results = 検索結果
m-chat-picker-nobody-live = フォロー中の配信者でライブ中の人はいません。
m-chat-tab-strip-live = ライブ
m-chat-tab-strip-close = { $name }のチャットを閉じる
m-chat-settings-sheet-title = チャット設定
m-emote-sheet-copied = { $name }をコピーしました
m-emote-sheet-copy-failed = 名前をコピーできませんでした
m-emote-sheet-stacked = ここに重なっているエモート
m-emote-sheet-looking = 作成者を調べています...
m-emote-sheet-copy-name = 名前をコピー
m-composer-menu-sheet-unfollow-again-named = もう一度タップして{ $name }のフォローを解除
m-composer-menu-sheet-unfollow-named = { $name }のフォローを解除
m-composer-menu-sheet-follow-named = { $name }をフォロー
m-composer-menu-sheet-unfollow-again = もう一度タップしてフォロー解除
m-composer-menu-sheet-unfollow = フォロー解除
m-composer-menu-sheet-follow = フォロー
m-composer-menu-sheet-chat = チャット
m-composer-menu-sheet-modes = このチャットの設定
m-composer-menu-sheet-subscribed = サブスク中
m-composer-menu-sheet-paid-to = { $name }に{ $action }
m-composer-menu-sheet-donate = { $name }に寄付
m-composer-menu-sheet-live-alerts = ライブ通知
m-composer-menu-sheet-add-chat = チャットを追加
m-composer-menu-sheet-chat-from = チャットの接続先
m-composer-menu-sheet-inbox = 受信箱
m-composer-menu-sheet-pinned = ピン留めされたメッセージ
m-composer-menu-sheet-reload = このチャットを再読み込み
m-composer-menu-sheet-keep = このチャットを残す
m-composer-menu-sheet-commands = チャットコマンド
m-composer-menu-sheet-closet = クローゼットとバッジ
m-composer-menu-sheet-profile = チャットプロファイル
m-composer-menu-sheet-translate-all = すべてのチャットでオン
m-composer-menu-sheet-translate = このチャットを翻訳
m-composer-menu-sheet-filters = チャットフィルター
m-composer-menu-sheet-search = チャットを検索
m-composer-menu-sheet-moderation = モデレーション
m-composer-menu-sheet-manage = チャンネルを管理
m-composer-menu-sheet-mod-tools = モデレーターツール
m-composer-menu-sheet-close = このチャットを閉じる
m-composer-menu-sheet-mod-hint = メッセージを長押しすると、削除・タイムアウト・BANができます。
m-manage-channel-sheet-title = チャンネルを管理
m-manage-channel-sheet-poll = 投票を開始
m-manage-channel-sheet-prediction = 予想を開始
m-manage-channel-sheet-blocked = ブロックした語句
m-manage-channel-sheet-stream = 配信
m-manage-channel-sheet-moderation = モデレーション
m-manage-channel-sheet-announce = お知らせ
m-mobile-chat-filter-mods = モデレーターのみ
m-mobile-chat-filter-mods-detail = 配信者とモデレーター
m-mobile-chat-filter-subs = サブスクのみ
m-mobile-chat-filter-subs-detail = サブスクライバー、ファウンダー、スタッフ
m-mobile-chat-filter-bots = ボットを隠す
m-mobile-chat-filter-bots-detail = 既知のチャットボットと、ボットバッジ付きのアカウント
m-mobile-chat-filter-commands = コマンドを隠す
m-mobile-chat-filter-commands-detail = ! または / で始まるメッセージ
m-mobile-chat-filter-title-channel = フィルター · { $channel }
m-mobile-chat-filter-title = チャットフィルター
m-mobile-chat-filter-quick = クイックフィルター
m-mobile-chat-filter-global = 全体でオン
m-mobile-chat-filter-ascii-detail = /localascii でオンになっています
m-mobile-chat-filter-ascii = ASCIIのみ
m-mobile-chat-filter-saved = 保存したフィルター
m-mobile-chat-filter-all = すべてのメッセージ
m-mobile-chat-filter-reset = フィルターをリセット
m-mobile-chat-filter-footer = フィルターはこのセッションの、このルームでのあなたの表示にのみ適用されます。メッセージは削除されません。
m-chat-identity-sheet-equip-failed = そのバッジを装着できませんでした。
m-chat-identity-sheet-badge-failed = 7TVバッジを切り替えられませんでした。
m-chat-identity-sheet-paint-failed = 7TVペイントを切り替えられませんでした。
m-chat-identity-sheet-color-failed = 名前の色を変更できませんでした。
m-chat-identity-sheet-title = クローゼットとバッジ
m-chat-identity-sheet-look = スタイルを変更
m-chat-identity-sheet-closet-count = クローゼット（{ $count }）
m-chat-identity-sheet-closet = クローゼット
m-chat-identity-sheet-one-at-a-time = 個別に変更
m-chat-identity-sheet-manage = プロフィール編集で管理
m-chat-identity-sheet-search = バッジとペイントを検索...
m-chat-identity-sheet-search-label = バッジとペイントを検索
m-chat-identity-sheet-twitch-badge = Twitchバッジ
m-chat-identity-sheet-drops-sign-in = Dropsへのサインインが必要です
m-chat-identity-sheet-no-badges = 一致するTwitchバッジはありません。
m-chat-identity-sheet-7tv-badge = 7TVバッジ
m-chat-identity-sheet-connect-7tv = 7TVを接続
m-chat-identity-sheet-no-7tv-badge = 7TVバッジなし
m-chat-identity-sheet-7tv-paint = 7TVペイント
m-chat-identity-sheet-color = チャットの色
m-chat-identity-sheet-custom-color = カスタム { $color }
m-mobile-chat-input-failure = 問題が発生しました
m-mobile-chat-input-reason = 理由：{ $reason }
m-mobile-chat-input-timed-out-by = { $name }によるタイムアウト
m-mobile-chat-input-commands-twitch-only = コマンドはTwitchのチャットでのみ使えます
m-mobile-chat-input-commands-open-stream = ここでコマンドを実行するには、このチャンネルの配信を開いてください
m-mobile-chat-input-restricted = チャットは制限されています
m-mobile-chat-input-slow-long = スローモード：{ $seconds }秒後にまた送信できます
m-mobile-chat-input-slow-short = { $seconds }秒後に送信できます
m-mobile-chat-input-finish = メッセージの入力を続ける
m-mobile-chat-input-write = メッセージを書く
m-mobile-chat-input-options = チャットのオプション
m-mobile-chat-input-emotes-gifs = エモート、絵文字、GIF
m-mobile-chat-input-emotes = エモートと絵文字
m-mobile-chat-input-kick-waiting = サインインを待っています
m-mobile-chat-input-kick-sign-in = チャットするにはKickにサインインしてください
m-mobile-chat-input-unavailable = チャットは利用できません
m-mobile-chat-input-char-count = { $limit }文字中{ $count }文字
m-mobile-chat-input-commands = チャットコマンド
m-mobile-chat-input-wallet-close = ウォレットを閉じる
m-mobile-chat-input-wallet = ウォレット
m-mobile-chat-input-send-wait = { $count ->
       *[other] { $count }秒後に再送信できます
    }
m-mobile-chat-input-cheer = { $count ->
       *[other] { $count }ビッツをチアー
    }
m-mobile-chat-input-send = 送信
m-mobile-chat-input-keyboard-show = キーボードを表示
m-mobile-chat-input-keyboard-hide = キーボードを隠す
m-mobile-chat-input-inbox-close = 受信箱を閉じる
m-mobile-chat-input-inbox-new = { $count ->
       *[other] 受信箱、新着{ $count }件
    }
m-mobile-chat-input-inbox = 受信箱
m-mobile-chat-input-options-new = { $count ->
       *[other] チャットのオプション、受信箱に新着{ $count }件
    }

# Automations on iPhone: models, tones, store and Settings panel
ios-automation-models-run-on-desc = 「ライブ」に設定されたルールは実際に動作します。「テスト」のルールは引き続きアクティビティへの記録のみ行います。
ios-automation-models-reward-untitled = 名称未設定の報酬
ios-automation-models-reward-label = { $name }（{ $price }ポイント）
ios-automation-models-reward-label-off = { $name }（{ $price }ポイント、オフ）
ios-automation-models-event-new-subs = 新規サブスク
ios-automation-models-event-resubs = サブスク継続
ios-automation-models-event-gifted-subs = サブスクギフト
ios-automation-models-event-gift-bombs = まとめてサブスクギフト
ios-automation-models-event-super-stickers = スーパーステッカー
ios-automation-models-event-new-members = 新規メンバー
ios-automation-models-event-gifted-memberships = ギフトメンバーシップ
ios-automation-models-event-tiktok-gifts = ギフト
ios-automation-models-event-tiktok-shares = シェア
ios-automation-models-try-super-chat = スーパーチャット
ios-automation-models-try-super-sticker = スーパーステッカー
ios-automation-models-try-new-member = 新規メンバー
ios-automation-models-try-tiktok-gift = ギフト
ios-automation-models-try-tiktok-follow = フォロー
ios-automation-models-try-tiktok-share = シェア
ios-automation-models-amount-months = 月数
ios-automation-models-amount-gifts = ギフト数
ios-automation-models-amount-viewers = 視聴者数
ios-automation-models-badge-leg-announced-words = Twitchが新しいバッジを初めて表示したときに投稿します。
ios-automation-models-badge-leg-earnable-words = バッジを獲得できるようになったときに投稿します。
ios-automation-models-badge-leg-both-words = 告知されたときと、獲得できるようになったときの2回投稿します。
ios-automation-models-link-post-streamnook = StreamNook のリンクを投稿する
ios-automation-models-link-post-without = リンクなしで投稿する
ios-automation-models-trigger-whisper = ウィスパーを受け取ったとき
ios-automation-models-trigger-timer = 一定の間隔で
ios-automation-models-trigger-clock = 指定した時刻に
ios-automation-models-trigger-uptime = 配信が一定時間に達したとき
ios-automation-models-trigger-delay = チャットを開いた後
ios-automation-models-live-change-online = 配信を開始
ios-automation-models-live-change-offline = 配信を終了
ios-automation-models-roles-broadcaster = 配信者
ios-automation-models-roles-moderators = モデレーター
ios-automation-models-roles-vips = VIP
ios-automation-models-roles-subscribers = サブスクライバー
ios-automation-models-roles-everyone-else = その他の全員
ios-automation-models-action-name-reply = 返信する
ios-automation-models-action-name-send = メッセージを投稿する
ios-automation-models-action-name-notify = 通知する
ios-automation-models-action-name-speak = 音声で読み上げる
ios-automation-models-action-name-highlight = メッセージをハイライトする
ios-automation-models-action-name-command = コマンドを実行する
ios-automation-models-action-name-whisper = ウィスパーを送る
ios-automation-models-action-name-timeout = タイムアウトにする
ios-automation-models-action-name-delete = メッセージを削除する
ios-automation-models-action-name-pin = メッセージをピン留めする
ios-automation-models-action-name-announce = お知らせを投稿する
ios-automation-models-action-name-shoutout = シャウトアウトする
ios-automation-models-action-name-join-chat = チャットに参加したままにする
ios-automation-models-action-name-leave-chat = チャットの参加を解除する
ios-automation-models-action-name-wait = 待つ
ios-automation-models-action-name-log = 記録する
ios-automation-models-action-word-send = 投稿
ios-automation-models-action-word-speak = 読み上げ
ios-automation-models-action-word-highlight = ハイライト
ios-automation-models-action-word-command = 実行
ios-automation-models-action-word-timeout = タイムアウト
ios-automation-models-action-word-pin = ピン留め
ios-automation-models-action-word-shoutout = シャウトアウト
ios-automation-models-action-word-join = 参加
ios-automation-models-action-word-leave = 退出
ios-automation-models-action-word-log = 記録
ios-automation-models-action-word-notify = 通知
ios-automation-models-command-slow-on = スローモードをオン
ios-automation-models-command-slow-off = スローモードをオフ
ios-automation-models-command-followers-on = フォロワー限定モードをオン
ios-automation-models-command-followers-off = フォロワー限定モードをオフ
ios-automation-models-command-subscribers-on = サブスクライバー限定モードをオン
ios-automation-models-command-subscribers-off = サブスクライバー限定モードをオフ
ios-automation-models-command-unique-chat-on = ユニークチャットをオン
ios-automation-models-command-unique-chat-off = ユニークチャットをオフ
ios-automation-models-command-emote-only-on = エモート限定モードをオン
ios-automation-models-command-emote-only-off = エモート限定モードをオフ
ios-automation-models-command-marker = ストリームマーカーを追加
ios-automation-models-command-set-title = 配信タイトルを設定
ios-automation-models-command-set-category = カテゴリーを設定
ios-automation-models-badge-phase-earnable = 獲得可能
ios-automation-models-badge-phase-announced = 告知済み
ios-automation-models-gap-seconds = { $count }秒
ios-automation-models-gap-minutes = { $count }分
ios-automation-models-timeout-days =
    { $count ->
       *[other] { $count }日
    }
ios-automation-models-timeout-hours =
    { $count ->
       *[other] { $count }時間
    }
ios-automation-models-dot-on = ここではオートメーションがオンです
ios-automation-models-dot-waiting = オートメーションは StreamNook を待っています
ios-automation-models-sample-hello-there = こんにちは
ios-automation-models-sample-mention = @{ $name } いますか？
ios-automation-models-sample-first-message = みなさん、こんにちは！
ios-automation-models-sample-whisper = どうも
ios-automation-tone-subtle-boop = やさしいポン
ios-automation-tone-cozy-knock = 心地よいノック
ios-automation-tone-fireplace-crackle = 暖炉のぱちぱち
ios-automation-tone-raindrop = 雨粒
ios-automation-tone-wind-chime = ウィンドチャイム
ios-automation-tone-morse-sms = モールスSMS
ios-automation-tone-pager = ポケベル
ios-automation-tone-flip-phone = ガラケー
ios-automation-tone-arcade = アーケード
ios-automation-tone-spy-gadget = スパイガジェット
ios-automation-tone-old-ringtone = 懐かしい着信音
ios-automation-tone-gran-vals = グラン・ヴァルス
ios-automation-tone-custom-sound = カスタムサウンド
ios-automations-store-generic-error = 完了できませんでした。もう一度お試しください。
ios-automations-store-no-category = { $name } というカテゴリーはありません
ios-automations-store-lookup-failed = カテゴリーを検索できませんでした: { $error }
ios-automations-panel-hide-templates = テンプレートを隠す
ios-automations-panel-sends-as = { $name } として送信
ios-automations-panel-runs-elsewhere = ほかのデバイスで動作します
ios-automations-panel-rule = ルール
ios-automations-panel-rule-options = { $name } のオプション
ios-automations-panel-turn-off = { $name } をオフにする
ios-automations-panel-turn-on = { $name } をオンにする
ios-automations-panel-this-rule = このルール
ios-automations-panel-delete-title = { $name } を削除しますか？
ios-automations-panel-delete-rule = ルールを削除
ios-automations-panel-delete-note = アクティビティは残ります。
ios-automations-panel-away-for-message = { $span } 離席中: { $message }
settings-desc-rules-run-while-streamnook-is-573f = このスマホで StreamNook を開いている間、ルールが動作します。複数の端末で動作している場合、最初に検知した端末が応答します。

# Phone chat, moderation, streak banners and inbox
m-held-rows-decided = 保留メッセージの判断済み
m-inbox-arrival-now = たった今
# Spoken label of a new inbox card: { $name } sent it, { $lead } is a short link word such as "in", { $place } is the channel, { $text } is the message
m-inbox-arrival-open = { $name } { $lead } { $place }: { $text }。開く
m-inbox-arrival-whispered = ウィスパー
m-inbox-model-someone = 誰か
# { $text } is the last whisper you sent
m-inbox-model-you-said = あなた: { $text }
m-inbox-panel-failed = 受信トレイを読み込めませんでした。
m-inbox-panel-failed-hint = しばらくしてからもう一度お試しください。
m-inbox-panel-loading-more = 読み込み中
m-inbox-panel-mark-all-read = すべて既読にする
m-inbox-panel-mark-read = 既読にする
m-inbox-panel-mute-chat = このチャットをミュート
m-inbox-panel-new-count = 新着 { $count } 件
m-inbox-panel-notification-settings = 通知設定
m-inbox-panel-same-message = 同じメッセージ
m-inbox-panel-show-older = 古いものを表示
m-inbox-panel-title = 受信トレイ
m-inbox-panel-unmute-chat = このチャットのミュートを解除
m-inbox-panel-unread = 未読
# Spoken label of a whisper row: { $name } is the other person, { $preview } the newest message
m-inbox-panel-whisper-read = { $name }: { $preview }
m-inbox-panel-whisper-unread = 未読。{ $name }: { $preview }
# Marks the newest whisper as one you sent
m-inbox-panel-you = あなた:
# { $name } is the emote's name
m-inbox-parts-reveal-unlisted = 未掲載の 7TV エモート { $name } を表示
m-inbox-parts-deleted = モデレーターがメッセージを削除しました
# { $count } is how many unread items there are
m-inbox-sheet-mark-all-read = すべて既読にする、新着 { $count } 件
m-inbox-sheet-notification-settings = 通知設定
m-inbox-sheet-title = 受信トレイ
m-inbox-text-chip-highlights = ハイライト
m-inbox-text-chip-mentions = メンション
m-inbox-text-chip-whispers = ウィスパー
# Short time ago in the inbox: 2 days
m-inbox-text-days = { $count }日
m-inbox-text-empty-all = まだ何もありません。
m-inbox-text-empty-all-hint = メンション、返信、ハイライト、ウィスパーがここに表示されます。
m-inbox-text-empty-highlights = ハイライトはまだありません。
m-inbox-text-empty-highlights-hint = ハイライトに設定したフレーズを含むメッセージがここに表示されます。
m-inbox-text-empty-mentions = メンションはまだありません。
m-inbox-text-empty-mentions-hint = チャットで誰かがあなたにメンションまたは返信すると、ここに表示されます。
m-inbox-text-empty-whispers = ウィスパーはまだありません。
m-inbox-text-empty-whispers-hint = Twitch のウィスパーの会話がここに表示されます。
m-inbox-text-empty-whispers-syncing = Twitch からウィスパーを読み込んでいます。
m-inbox-text-empty-whispers-syncing-hint = 会話は届き次第ここに表示されます。
# The line under an inbox row that folds identical items
m-inbox-text-folded-gifts =
    { $count ->
       *[other] 同じギフト { $count } 件
    }
m-inbox-text-folded-mentions =
    { $count ->
       *[other] 同じメンション { $count } 件
    }
m-inbox-text-folded-messages =
    { $count ->
       *[other] 同じメッセージ { $count } 件
    }
m-inbox-text-folded-replies =
    { $count ->
       *[other] 同じ返信 { $count } 件
    }
# Sits right before the channel name on an inbox row
m-inbox-text-gifted-you-in = サブスクをギフト:
# Short time ago in the inbox: 3 hours
m-inbox-text-hours = { $count }時間
# Sits right before the channel name on an inbox row
m-inbox-text-in = チャンネル:
# Short time ago in the inbox: 5 minutes
m-inbox-text-minutes = { $count }分
m-inbox-text-now = たった今
m-inbox-text-whispered = ウィスパー
m-inbox-title-button-label = 受信トレイ
# { $count } is the number of unread items; the button opens the inbox
m-inbox-title-button-unread = 受信トレイ、新着 { $count } 件
m-inbox-tray-close = 受信トレイを閉じる
m-inbox-tray-label = 受信トレイ
m-inbox-tray-unread = 受信トレイ、新着 { $count } 件
m-live-alerts-text-channels-muted =
    { $count ->
       *[other] { $count } チャンネルをミュート中
    }
m-live-alerts-text-copy-muted =
    { $count ->
       *[other] Twitch のベルがオフの { $count } チャンネルをミュートしました。
    }
m-live-alerts-text-copy-muted-truncated =
    { $count ->
       *[other] Twitch のベルがオフの { $count } チャンネルをミュートしました。確認したのはフォロー先の最初の 2,000 件のみです。
    }
m-live-alerts-text-copy-nothing = コピーする新しい項目はありません。Twitch のベルがオフのチャンネルはすべてミュート済みです。
m-live-alerts-text-copy-nothing-truncated = コピーする新しい項目はありません。Twitch のベルがオフのチャンネルはすべてミュート済みです。確認したのはフォロー先の最初の 2,000 件のみです。
m-live-alerts-text-error-busy = ベルの設定をすでにコピー中です。
m-live-alerts-text-error-save-failed = 保存できませんでした。もう一度お試しください。
m-live-alerts-text-error-signed-out = ベルの設定をコピーするには Twitch にサインインしてください。
m-live-alerts-text-error-stale = このコピーはもう元に戻せません。
m-live-alerts-text-error-twitch = Twitch から応答がありませんでした。しばらくしてからもう一度お試しください。
m-live-alerts-text-error-wrong-account = ここでは Twitch が別のアカウントでサインインされています。ベルの設定をコピーするには元のアカウントに切り替えてください。
m-live-alerts-text-everything = フォロー中のすべて
m-live-alerts-text-everything-except = フォロー中のすべて({ $count } 件を除く)
m-live-alerts-text-intro-all = フォロー中のすべてのチャンネルの配信開始を通知します。通知が不要なチャンネルはオフにしてください。
m-live-alerts-text-intro-except = フォロー中のすべてのチャンネルの配信開始を通知します({ $count } 件を除く)。
m-live-alerts-text-intro-muted =
    { $count ->
       *[other] { $count } チャンネルがミュートされています。
    }
m-live-alerts-text-undo-back-on =
    { $count ->
       *[other] { $count } チャンネルの通知をオンに戻しました。
    }
m-live-alerts-text-undo-nothing = 元に戻すものはありません。
m-mention-context-card-deleted = モデレーターがメッセージを削除しました
m-mention-context-card-older = チャット履歴より古い
m-mobile-chat-pane-clear-both = フィルターとプロファイルを解除
m-mobile-chat-pane-clear-filters = フィルターを解除
m-mobile-chat-pane-dismiss-swipe-hint = スワイプのヒントを閉じる
m-mobile-chat-pane-hidden-by-both = フィルターとチャットプロファイルによりこのメッセージは非表示です
m-mobile-chat-pane-hidden-by-filters = フィルターによりこのメッセージは非表示です
m-mobile-chat-pane-hidden-by-profile = チャットプロファイルによりこのメッセージは非表示です
m-mobile-chat-pane-hidden-by-settings = チャット設定によりこのメッセージは非表示です
m-mobile-chat-pane-live-chat = ライブチャット
m-mobile-chat-pane-moved-paused = 押した瞬間にチャットが動いたため、一時停止しました。もう一度タップして選んでください。
m-mobile-chat-pane-no-match = 有効なフィルターに一致するメッセージはありません
m-mobile-chat-pane-no-recent = 最近のメッセージはありません
m-mobile-chat-pane-pin-failed = このメッセージをピン留めできませんでした。
# { $name } is the name of the active chat profile
m-mobile-chat-pane-profile-label = チャットプロファイル: { $name }
# { $name } is the name of the active chat profile
m-mobile-chat-pane-profile-reset = プロファイル「{ $name }」をリセット
m-mobile-chat-pane-reload = 再読み込み
# { $name } is the name of a chat filter
m-mobile-chat-pane-remove-filter = フィルター「{ $name }」を削除
m-mobile-chat-pane-sign-in-again = 再度サインイン
m-mobile-chat-pane-stop-translating-all = すべてのチャットの翻訳を停止
m-mobile-chat-pane-stop-translating-this = このチャットの翻訳を停止
m-mobile-chat-pane-swipe-mod-left = メッセージを左にスワイプしてモデレーション
m-mobile-chat-pane-swipe-mod-right = メッセージを右にスワイプしてモデレーション
m-mobile-chat-pane-switch-default = デフォルトに切り替え
m-mobile-chat-pane-too-old = このメッセージは古すぎて、もうチャットに残っていません
m-mobile-chat-pane-translating = 翻訳中
# { $language } is the language chat is translated into
m-mobile-chat-pane-translating-to = 翻訳先: { $language }
m-mobile-chat-pane-video-chat = この動画のチャット
m-mobile-chat-pane-vod-chat = VOD チャット
m-mobile-chat-profile-sheet-active-preset = 使用中のプリセット
m-mobile-chat-profile-sheet-default-detail = 通常のチャット設定
m-mobile-chat-profile-sheet-footer = プロファイルは、オンの間だけチャットの見た目を変えます。通常のチャット設定はそのまま残ります。
m-mobile-chat-profile-sheet-manage = プロファイルを管理
m-mobile-chat-profile-sheet-title = チャットプロファイル
m-mobile-chat-search-sheet-clear = 検索語を消去
m-mobile-chat-search-sheet-failed = 検索に失敗しました
m-mobile-chat-search-sheet-hint = 単語か名前を入力するか、from:ユーザー や is:sub で絞り込めます。
m-mobile-chat-search-sheet-input = チャットメッセージを検索
m-mobile-chat-search-sheet-no-chats = 検索できる開いたチャットがありません。
m-mobile-chat-search-sheet-no-match = 最近の履歴に一致するものはありません。
m-mobile-chat-search-sheet-placeholder-all = 開いているすべてのチャットを検索(in:、from:、is:sub)
m-mobile-chat-search-sheet-placeholder-this = メッセージを検索(from:、is:sub、badge:、!)
m-mobile-chat-search-sheet-scope = 検索範囲
m-mobile-chat-search-sheet-scope-all = 開いているすべてのチャット
m-mobile-chat-search-sheet-scope-this = このチャット
m-mobile-chat-search-sheet-title = チャットを検索
# { $channel } is the channel being searched
m-mobile-chat-search-sheet-title-channel = 検索 · { $channel }
m-mobile-command-sheet-empty = 一致するものがありません。ban、slow、reminder など、やりたいことの言葉で試してみてください。
m-mobile-command-sheet-search = コマンドを検索
m-mobile-command-sheet-title = チャットコマンド
# Label of the small person mark on an emote suggestion that comes from a chatter
m-mobile-emote-carousel-chatter = チャッター
m-mobile-emote-carousel-hint = スワイプして、タップで使用
m-moderation-list-allowed = 許可済み
m-moderation-list-allowed-by = { $name } が許可
m-moderation-list-answered = 対応済み
m-moderation-list-approved = 承認済み
m-moderation-list-approved-by = { $name } が承認
# { $name } is the moderator, { $target } the person who asked to be unbanned
m-moderation-list-approved-unban-request = { $name } が { $target } さんの BAN 解除リクエストを承認
m-moderation-list-denied = 拒否済み
m-moderation-list-denied-by = { $name } が拒否
m-moderation-list-expired = 期限切れ
m-moderation-list-now-banned-by = { $name } により BAN 済み
m-moderation-list-now-timed-out-by = { $name } によりタイムアウト中
m-moderation-list-request-denied = 拒否済み
m-moderation-list-request-denied-by = { $name } が拒否
# Stands in for a chatter's name when it is unknown
m-moderation-list-them = この人
m-moderation-list-timeout-ended = タイムアウト終了
m-moderation-list-timeout-lifted-by = { $name } がタイムアウトを解除
m-moderation-list-unbanned = BAN 解除済み
m-moderation-list-unbanned-by = { $name } が BAN を解除
m-moderation-sheet-allow = 許可
m-moderation-sheet-approve = 承認
m-moderation-sheet-approved = 承認済み
m-moderation-sheet-block = ブロック
m-moderation-sheet-block-placeholder = フレーズをブロック
# { $text } is the phrase just blocked
m-moderation-sheet-blocked = 「{ $text }」をブロックしました
m-moderation-sheet-chat-modes = チャットモードとシールドモード
m-moderation-sheet-denied = 拒否済み
m-moderation-sheet-deny = 拒否
m-moderation-sheet-failed = 完了できませんでした
m-moderation-sheet-held = AutoMod が保留中
# { $count } is how many messages wait for a decision
m-moderation-sheet-held-count = AutoMod が保留中 · { $count }
m-moderation-sheet-lift-timeout = タイムアウト解除
# The pill on a section that shows how many new rows arrived
m-moderation-sheet-new = 新着 { $count } 件
m-moderation-sheet-no-actions = このチャットを開いてから、モデレーターの操作はありません。
m-moderation-sheet-no-nuke = 実行中の /nuke はありません
m-moderation-sheet-no-requests = 現在、BAN 解除を求めている人はいません。
m-moderation-sheet-nothing-held = 現在、保留中のものはありません。
m-moderation-sheet-recent-actions = 最近の操作
m-moderation-sheet-reply-placeholder = 相手に表示される返信(任意)
# { $name } is the person who asked to be unbanned
m-moderation-sheet-reply-to = { $name } さんへの返信
m-moderation-sheet-requests = BAN解除リクエスト
# { $count } is how many requests wait for an answer
m-moderation-sheet-requests-count = BAN解除リクエスト · { $count }
# Heading of the section with room-wide actions
m-moderation-sheet-room = ルーム
m-moderation-sheet-stop-nuke = 実行中の /nuke を停止
m-moderation-sheet-timeout-lifted = タイムアウトを解除しました
m-moderation-sheet-title = モデレーション
m-moderation-sheet-unban = BAN解除
m-moderation-sheet-unbanned = BAN を解除しました
# { $text } is the phrase just unblocked
m-moderation-sheet-unblocked = 「{ $text }」のブロックを解除しました
m-reply-swipe-hint = メッセージを左にスワイプして返信
m-reply-swipe-hint-flipped = メッセージを右にスワイプして返信
m-reply-swipe-hint-short = 左にスワイプして返信
m-reply-swipe-hint-short-flipped = 右にスワイプして返信
# { $count } is how many messages arrived while chat was paused
m-resume-label-new-messages =
    { $count ->
       *[other] 新着メッセージ { $count } 件、最新のメッセージへスクロール
    }
m-resume-label-scroll-latest = 最新のメッセージへスクロール
m-seven-tv-connect-title = 7TV にサインイン
m-streak-banners-cancel-share = 共有をキャンセル
m-streak-banners-dismiss-resub = サブスク継続を閉じる
m-streak-banners-dismiss-watch = 連続視聴を閉じる
m-streak-banners-failed = 送信できませんでした。もう一度お試しください。
# { $name } is the person who gifted you the sub
m-streak-banners-from-gifter = { $name } さんから
m-streak-banners-gift-shared = サブスクギフトを共有しました
m-streak-banners-gift-sub = サブスクギフト
# { $months } is the length of your sub streak in months
m-streak-banners-include-streak = { $months } か月連続の記録を含める
m-streak-banners-months =
    { $count ->
       *[other] { $count } か月
    }
m-streak-banners-resub = サブスク継続
m-streak-banners-resub-shared = サブスク継続を共有しました
m-streak-banners-sending = 送信中…
m-streak-banners-sends-next = 次のメッセージと一緒に送信されます
m-streak-banners-sharing-gift = サブスクギフトを共有中
m-streak-banners-sharing-resub = サブスク継続を共有中
m-streak-banners-sharing-watch = 連続視聴を共有中
m-streak-banners-streams =
    { $count ->
       *[other] { $count } 配信
    }
m-streak-banners-watch-shared = 連続視聴を共有しました
m-streak-banners-watch-streak = 連続視聴
m-warning-box-acknowledge-failed = 警告を確認できませんでした
m-warning-box-acknowledging = 確認中…

# Phone: player, profile sheet, accounts, notification channels
m-accolade-wall-unlocked = { $earned } / { $total } 解除済み
m-accolade-wall-locked-label = { $name }（ロック中）
m-accolade-wall-show-fewer = 表示を減らす
m-accolade-wall-show-all = すべての{ $total }件を表示（{ $locked }件ロック中）
m-mobile-player-failure-network = 配信の読み込みが止まりました。接続を確認してください。
m-mobile-player-failure-stall = 配信から映像が届かなくなりました。
m-mobile-player-failure-timeout = 配信の開始に時間がかかりすぎました。
m-mobile-player-failure-media = このスマートフォンでは映像を再生できませんでした。
m-mobile-player-failure-unsupported = このスマートフォンでは、ここでライブ映像を再生できません。
m-mobile-player-failure-default = 再生に失敗しました。しばらくしてからもう一度お試しください。
m-mobile-player-close-video = 動画を閉じる
m-mobile-player-live-alerts-on = { $name }のライブ通知をオンにする
m-mobile-player-live-alerts-off = { $name }のライブ通知をオフにする
m-mobile-player-together = 一緒に
m-mobile-player-shared-chat = 共有チャット
m-mobile-player-viewers = 視聴者
m-mobile-player-sleep-timer-on = スリープタイマー作動中
m-mobile-player-minimize = 最小化
m-mobile-player-videos-and-clips = { $name }のビデオとクリップ
m-mobile-player-play = 再生
m-mobile-player-pause = 一時停止
m-mobile-player-back-to-room = ルームに戻る
m-mobile-player-room = ルーム
m-mobile-player-live = ライブ
m-mobile-player-live-badge = ライブ
m-mobile-player-create-clip = クリップを作成
m-mobile-player-watch-on-tv = テレビで見る
m-mobile-player-share-stream = 配信を共有
m-mobile-player-unmute = ミュート解除
m-mobile-player-mute = ミュート
m-mobile-player-restart-stream = 配信を再起動
m-mobile-player-quality = 画質
m-mobile-player-stack-above-chat = プレーヤーをチャットの上に配置
m-mobile-player-chat-beside = チャットをプレーヤーの横に配置
m-mobile-player-hide-chat = チャットを非表示
m-mobile-player-show-chat = チャットを表示
m-mobile-player-rotate-portrait = 縦向きに回転
m-mobile-player-rotate-landscape = 横向きに回転
m-mobile-player-minimize-player = プレーヤーを最小化
m-profile-edit-section-uploading = アップロード中
m-profile-edit-section-image-unreadable = その画像を読み込めませんでした。
m-profile-edit-section-twitch-image-refused = Twitchがその画像を受け付けませんでした。しばらくしてからもう一度お試しください。
m-profile-edit-section-seventv-no-account = 7TVがあなたのアカウントを確認できませんでした。
m-profile-edit-section-seventv-expired = 7TVのサインインの有効期限が切れました。もう一度接続してから、画像を選び直してください。
m-profile-edit-section-seventv-picture-refused = 7TVがその画像を受け付けませんでした。
m-profile-edit-section-name-failed = 名前を変更できませんでした。
m-profile-edit-section-twitch-picture = Twitchの画像
m-profile-edit-section-twitch-picture-detail = Twitchで表示
m-profile-edit-section-change-twitch-picture = Twitchの画像を変更
m-profile-edit-section-seventv-picture = 7TVの画像
m-profile-edit-section-seventv-processing = 7TVで処理中
m-profile-edit-section-seventv-picture-detail = チャットで表示
m-profile-edit-section-change-seventv-picture = 7TVの画像を変更
m-profile-edit-section-connecting = 接続中
m-profile-edit-section-connect-seventv = 7TVの画像を変更するには7TVを接続してください
m-profile-edit-section-banner = バナー
m-profile-edit-section-banner-detail = チャンネルページ全体に表示
m-profile-edit-section-change-banner = バナーを変更
m-profile-edit-section-name-capitalization = 変更できるのは名前の大文字・小文字のみです
m-profile-edit-section-display-name = 表示名
m-profile-edit-section-saving = 保存中
m-profile-edit-section-bio = 自己紹介
m-profile-edit-section-bio-empty = ひとことを追加
m-profile-edit-section-bio-failed = 自己紹介を保存できませんでした。
m-profile-edit-section-bio-placeholder = あなたについてひとこと
m-profile-sheet-parts-badge = バッジ
m-profile-sheet-parts-paint = 7TVペイント
m-profile-sheet-parts-atmosphere = アトモスフィア
m-profile-sheet-parts-relics = レリック
m-profile-sheet-parts-top-emotes = よく使うエモート
m-profile-sheet-parts-accolades = アコレード
m-own-identity-header-paint-name = { $name }ペイント
m-own-identity-header-edit-profile = プロフィールを編集
m-own-identity-header-edit-profile-hint = 画像、自己紹介、アトモスフィア、ペイント、色
m-own-identity-header-signed-in = サインイン済み
m-own-identity-header-not-signed-in = 未サインイン
m-own-identity-header-waiting = Twitchからの応答があるとプロフィールが表示されます。
m-own-identity-header-sign-in-why = サインインすると、バッジ・アトモスフィア・7TVペイントを表示したり、チャンネルをフォローしてチャットしたりできます。
m-own-identity-header-signing-in = サインイン中
m-own-identity-header-sign-in-twitch = Twitchでサインイン
m-zoom-to-fill-save-failed = その変更を保存できませんでした。
m-mobile-offline-room-this-channel = このチャンネル
m-mobile-offline-room-is-offline = { $name }はオフラインです
m-mobile-offline-room-offline = オフライン
m-identity-parts-which-picture = どの画像がどこに表示されるか
m-identity-parts-member-number = StreamNookメンバー番号{ $number }、{ $label }
m-identity-parts-number-sign = No.
m-identity-parts-note-seventv-set = あなたの7TV画像です。StreamNookと7TVの視聴者には、チャットで名前の横に表示されます。
m-identity-parts-note-seventv-unset = 7TV画像を設定すると、StreamNookと7TVの視聴者にはチャットでその画像が表示されます。
m-identity-parts-note-twitch = Twitchの画像はTwitch上で表示され、7TV画像がない場所では全員に表示されます。
m-identity-parts-note-change = どちらも「プロフィールを編集」で変更できます。
m-identity-parts-paint-label = 7TVペイント：{ $name }
m-identity-parts-atmosphere-label = アトモスフィア：{ $name }
m-identity-parts-open-seventv = 7TVのプロフィールを開く
m-identity-parts-preview-label = プレビュー：{ $name }：{ $message }
m-identity-parts-sample-message = 今のプレイ、きれいだった
m-watch-sheet-empty = 何かを視聴すると、ここにあなたの1日が表示されます
m-watch-sheet-error = 視聴統計を読み込めませんでした
m-watch-sheet-title = 視聴スタイル
m-picks-store-seventv-unfinished = 7TVのサインインが完了しませんでした。もう一度お試しください。
m-picks-store-seventv-no-account = 7TVがあなたのアカウントを確認できませんでした。
m-picks-store-seventv-sign-in-failed = 7TVにサインインできませんでした。
m-picks-store-seventv-sign-out-failed = 7TVからサインアウトできませんでした。
m-chatter-tools-not-through = 実行できませんでした
m-chatter-tools-change-refused = Twitchがその変更を受け付けませんでした
m-chatter-tools-tap-again-ban-name = もう一度タップして{ $name }をBANします
m-chatter-tools-tap-again-ban = もう一度タップでBAN
m-chatter-tools-moderate = モデレート
m-chatter-tools-reason-placeholder = 本人に表示される理由
m-chatter-tools-warn = 警告
m-chatter-tools-low-trust = 低信頼
m-chatter-tools-not-flagged = このチャンネルを開いている間、Twitch はこのユーザーにフラグを付けていません。
m-chatter-tools-history = 履歴
m-chatter-tools-history-unanswered = Twitchから応答がありませんでした。しばらくしてからもう一度お試しください。
m-chatter-tools-history-empty = ここに記録はありません。
m-chatter-tools-by = { $name }による
m-chatter-tools-show-fewer = 表示を減らす
m-chatter-tools-show-all = { $count }件すべて表示
m-chatter-tools-only-you = あなただけに表示されます
m-chatter-tools-note-placeholder = メモを追加
m-chatter-tools-name-color = 名前の色
m-chatter-tools-color-label = 色 { $hex }
m-use-mobile-hls-engine-quality-switched = このスマートフォンで再生できる画質に切り替えました
m-turn-picture-turn = 映像を回転
m-turn-picture-other-way = 逆方向に回転
m-turn-picture-back = 元に戻す
m-mention-inbox-update-failed = 受信ボックスを更新できませんでした。
m-mention-inbox-save-failed = その変更を保存できませんでした。
m-user-profile-sheet-tab-profile = プロフィール
m-user-profile-sheet-tab-messages = メッセージ
m-user-profile-sheet-badges = バッジ
m-user-profile-sheet-badge = バッジ
m-user-profile-sheet-show-fewer = 表示を減らす
m-user-profile-sheet-show-all = { $count }件すべて表示
m-user-profile-sheet-no-badges = このユーザーに表示できるバッジはありません。
m-user-profile-sheet-sections = プロフィールのセクション
m-user-profile-sheet-recent-messages = 最近のメッセージ
m-user-profile-sheet-no-messages = このチャットではまだ発言がありません。
m-vod-controls-position = 再生位置
m-vod-controls-position-of = { $total }中{ $shown }
m-vod-controls-skip-muted = ミュート部分をスキップ
m-vod-controls-muted = ミュート
m-vod-controls-back-10 = 10秒戻る
m-vod-controls-forward-10 = 10秒進む
m-vod-controls-speed-at = 速度 { $rate }
m-vod-controls-speed = 再生速度
m-accounts-card-kick-found = フォロー中のKickチャンネルが{ $count }件見つかりました
m-accounts-card-kick-failed = Kickのフォローを読み込めませんでした。しばらくしてからもう一度お試しください。
m-accounts-card-follow-count = { $count }件フォロー中
m-accounts-card-signed-in = サインイン済み
m-accounts-card-not-signed-in = 未サインイン
m-accounts-card-signs-you-out = StreamNookからサインアウトします
m-accounts-card-your-account = StreamNookアカウント
m-accounts-card-seventv-stays = ペイントとバッジは7TVに残ります
m-accounts-card-connected = 接続済み
m-accounts-card-seventv-paints = ペイントとバッジ
m-accounts-card-connecting = 接続中
m-accounts-card-update-kick-follows = Kickのフォローを更新
m-accounts-card-signing-in = サインイン中
m-relic-showcase-relic = レリック
m-relic-showcase-view-all = すべて表示（{ $count }）
m-relic-showcase-more = 他{ $count }個のレリック
m-relic-showcase-reliquary = レリック一覧
m-profile-hero-rows-badge = バッジ
m-profile-hero-rows-profile-views = プロフィール閲覧{ $views }回
m-notifications-live-name = 配信開始
m-notifications-live-description = フォロー中のチャンネルが配信を開始しました
m-notifications-drops-name = Drops
m-notifications-drops-description = 受け取れる報酬と、自動で受け取った報酬
m-notifications-badges-name = 新しいバッジ
m-notifications-badges-description = 新しいグローバルバッジが利用可能になりました
m-notifications-points-name = チャンネルポイント
m-notifications-points-description = バックグラウンドで回収したボーナスチェスト
m-notifications-mentions-name = メンションと返信
m-notifications-mentions-description = チャットで誰かがあなたにメンションまたは返信しました
m-notifications-whispers-name = ウィスパー
m-notifications-whispers-description = Twitchで誰かからウィスパーが届きました
m-quality-sheet-audio-only = 音声のみ
m-quality-sheet-lowest = 最低
m-quality-sheet-title = 画質
m-quality-sheet-empty = 配信の読み込みが終わると画質の選択肢が表示されます。
m-quality-sheet-auto-note = 画面と接続に合わせます
m-quality-sheet-stream-queue = 配信キュー
m-quality-sheet-queued = { $count }件待機中
m-quality-sheet-queue-empty = 空
m-sleep-timer-section-hours = { $count }時間
m-sleep-timer-section-minutes = { $count }分
m-sleep-timer-section-title = スリープタイマー
m-sleep-timer-section-hours-label = 時間
m-sleep-timer-section-minutes-label = 分
m-sleep-timer-section-start = 開始

# Phone: Recap, rewards, Browse, cosmetics, notification settings and other phone screens
m-recap-following-card-hidden = Recap を非表示にしました。
# $year is the calendar year of the Recap, such as 2025
m-recap-following-card-title = あなたの { $year } 年 Recap
m-recap-following-card-hide = { $year } 年の Recap を非表示
m-recap-phone-story-intro-hint = タップまたはスワイプで次のカードへ
m-recap-phone-story-loading = 今年のまとめを準備しています…
m-recap-phone-story-label = Twitch Recap { $year }
m-recap-phone-story-title = あなたの { $year } 年 Recap
m-recap-phone-story-close = Recap を閉じる
m-recap-you-section-row = Twitch Recap
m-badge-sort-menu-newest = 新しい順
m-badge-sort-menu-available = 入手可能
m-badge-sort-menu-soon = まもなく開始
m-badge-sort-menu-usage = よく使う順
m-badge-sort-menu-oldest = 古い順
# $sort is the sort that is chosen now, such as Newest
m-badge-sort-menu-aria = バッジの並べ替え、{ $sort }
m-badge-sort-menu-label = バッジの並べ替え
m-campaign-link-marks-link-to-claim = 受け取るには連携が必要
m-mobile-evolution-equip-failed = Twitch に受け付けられませんでした。しばらくしてからもう一度お試しください。
m-mobile-evolution-claim-failed = Twitch で受け取れませんでした。しばらくしてからもう一度お試しください。
# The Pokémon Evolution lines shown above the badge wall
m-mobile-evolution-title = 進化
m-mobile-evolution-hide = 次のポケモンイベントまで進化を非表示
# $status is a progress line or a short hint; $when is a date such as Dec 20
m-mobile-evolution-status = { $status } · 終了 <b>{ $when }</b>
m-mobile-evolution-evolving = 進化中
m-mobile-evolution-pick = 進化させるポケモンを選んでください · 一度に1匹
# $steps is a list of earning steps
m-mobile-missing-now-earn-aria = 入手方法: { $steps }
# $title is the badge name
m-mobile-missing-now-earn-label = { $title } の入手方法
m-mobile-missing-now-counted = カウントの仕組み
m-mobile-missing-now-title = 未入手、今すぐ入手可能
m-mobile-missing-now-checking = Twitch を確認中
# $when is how soon, such as in 2 days
m-mobile-missing-now-closes = 次の終了 <b>{ $when }</b>
m-mobile-missing-now-failed = Twitch からバッジを読み込めませんでした。下に引っ張ってもう一度お試しください。
m-mobile-missing-now-none = 今入手できるバッジはすべて持っています。
m-mobile-missing-now-show-fewer = 一部のみ表示
m-mobile-missing-now-show-all = { $count } 件すべて表示
m-reward-detail-body-earned = 入手済み
m-reward-detail-body-how-to-earn = 入手方法
m-reward-detail-body-where-to-watch = 視聴できる場所
# A Twitch category (game) a reward can be earned in
m-watch-place-cards-category = カテゴリー
# Opens the category in Browse
m-watch-place-cards-browse = 探す
# $name is a streamer
m-watch-place-cards-watch-aria = { $name } を視聴
# How the stream is served: no relay in between
m-ad-free-settings-direct = 直接
m-ad-free-settings-turbo-detail = Turbo に登録しているため、この配信はすでに広告なしで再生されます。リレーは使いません。
m-ad-free-settings-subscribed = サブスク中
m-ad-free-settings-subscribed-detail = このチャンネルのサブスクにより、すでに広告なしで再生されます。リレーは使いません。
# $region is a region code of the relay, such as EU
m-ad-free-settings-relay-region = リレー（{ $region }）
m-ad-free-settings-relay = リレー
m-ad-free-settings-relay-detail = 公開リレー経由でプレイリストを取得し、広告セグメントを取り除いています。
m-ad-free-settings-direct-detail = どのリレーも応答しなかったため、Twitch から直接配信を受けています。広告が表示されることがあります。
m-ad-free-settings-ad-free = 広告なし
m-ad-free-settings-ad-free-detail = この配信は広告なしで再生されています。
# Shown when no stream is playing
m-ad-free-settings-idle = 再生していません
m-ad-free-settings-idle-detail = 配信を再生すると、どのように配信されているかが表示されます。
m-ad-free-settings-save-failed = 変更を保存できませんでした。
m-ad-free-settings-relays-hide = リレー一覧を隠す
m-ad-free-settings-relays-show = リレー一覧を表示
m-ad-free-settings-relays-bundled-note = 空のままにすると、同梱の一覧を使います。配信ごとに同時に試し、最も早く応答したリレーが使われます。特定のリレーを運用している場合や信頼している場合だけ、アドレスを1行に1つずつ入力してください。
m-ad-free-settings-relays-own-note = 入力した一覧だけが使われます。どれも応答しない場合は、同梱のリレーには戻らず、Twitch から直接広告つきで再生します。
m-browse-screen-search-kick = Kick のチャンネルを検索
m-browse-screen-no-channels = チャンネルが見つかりません。
m-browse-screen-nothing-to-recommend = おすすめはまだありません。
m-browse-screen-no-categories = カテゴリーが見つかりません。
m-browse-screen-no-categories-yet = カテゴリーはまだありません。下に引っ張って更新してください。
m-browse-screen-loading-more = カテゴリーをさらに読み込み中
m-browse-tags-body-none-yet = これらの配信にはまだタグがありません。
m-browse-tags-body-none-yet-hint = タグを入力して検索できます。
m-browse-tags-body-no-match = 一致するタグがありません。
m-category-streams-screen-no-match-tag = このタグに一致するライブ配信はありません。
m-category-streams-screen-no-match-tags = これらのタグに一致するライブ配信はありません。
m-category-streams-screen-load-failed = 配信を読み込めませんでした
m-category-streams-screen-empty = このカテゴリーにライブ配信はありません。
m-category-streams-screen-back = 探すに戻る
m-category-streams-screen-missing = このIDの Twitch カテゴリーはありません。
m-category-streams-screen-category-failed = このカテゴリーを読み込めませんでした
m-category-streams-screen-loading = カテゴリーを読み込み中
m-category-streams-screen-share = カテゴリーを共有
m-category-streams-screen-loading-more = 配信をさらに読み込み中
# $title is the name of a setting
m-changed-settings-reset-aria = { $title } を初期値に戻す
# $title is the name of a setting; $error is the reason
m-changed-settings-reset-failed = { $title } をリセットできませんでした: { $error }
m-changed-settings-intro = インストール直後から変更した設定の一覧です。矢印で元に戻せます。行をタップすると、その設定のページが開きます。
m-changed-settings-all-default = すべての設定が初期値です。
m-chats-screen-close = チャットを閉じる
# Label for chats shared between streamers who stream together
m-chats-screen-together = コラボ
m-chats-screen-shared-chat = 共有チャット
# $name is a streamer
m-chats-screen-watch-aria = { $name } を視聴
# $name is a streamer
m-chats-screen-open-channel-aria = { $name } のチャンネルを開く
m-chats-screen-search = チャットを検索
m-chats-screen-add = チャットを追加
m-cosmetics-screen-watch-to-earn = 視聴して入手
m-cosmetics-screen-show-fewer = 一部のみ表示
m-cosmetics-screen-show-all = { $count } 件すべて表示
m-cosmetics-screen-badge-failed = バッジを装着できませんでした。
m-cosmetics-screen-atmosphere-failed = アトモスフィアを適用できませんでした。
m-cosmetics-screen-save-failed = 保存できませんでした。しばらくしてからもう一度お試しください。
m-cosmetics-screen-seventv-unknown = 7TV がアカウントを識別できませんでした。
m-cosmetics-screen-seventv-expired = 7TV のログインの有効期限が切れました。もう一度タップして接続してください。
m-cosmetics-screen-paint-failed = ペイントを装着できませんでした。
m-cosmetics-screen-color-failed = 名前の色を変更できませんでした。
# $name is the name of the saved look
m-cosmetics-screen-closet-saved = 「{ $name }」をクローゼットに保存しました。
m-cosmetics-screen-edit-profile = プロフィールを編集
m-cosmetics-screen-save-look = 見た目を保存
m-cosmetics-screen-look-name-placeholder = 見た目の名前...
m-cosmetics-screen-look-name-label = クローゼットの見た目の名前
m-cosmetics-screen-section-profile = プロフィール
m-cosmetics-screen-section-atmosphere = アトモスフィア
m-cosmetics-screen-section-badge = バッジ
m-cosmetics-screen-section-badges = バッジ
m-cosmetics-screen-section-paint = ペイント
m-cosmetics-screen-section-name-color = 名前の色
m-cosmetics-screen-show-in-chat = 自分のチャットメッセージに表示
m-cosmetics-screen-show-in-chat-aria = 自分のチャットメッセージにアトモスフィアを表示
m-cosmetics-screen-no-badges = バッジはまだありません。獲得したバッジやイベントバッジはここに表示されます。
# $count is how many 7TV paints the person owns
m-cosmetics-screen-connect-paints = 7TV に接続するとペイントを切り替えられます。所持数: { $count }。
m-cosmetics-screen-connect-all = 7TV に接続すると、ペイントとバッジを着けられます。
m-cosmetics-screen-connecting = 接続中
m-cosmetics-screen-waiting-twitch = Twitch を待っています…
m-cosmetics-screen-choose-badge = 着けるバッジを選ぶ
# $platform is Twitch, Kick or YouTube
m-following-screen-none-live-platform = フォロー中の { $platform } チャンネルで、今ライブ中のものはありません。
# $name is a Kick category
m-kick-browse-body-show-all-aria = { $name } だけでなく Kick 全体を表示
m-kick-browse-body-no-channels = Kick のチャンネルが見つかりません。
m-kick-browse-body-nothing-live = 今 Kick でライブ中の配信はありません。
m-kick-browse-body-no-categories = カテゴリーが見つかりません。
m-kick-browse-body-no-categories-yet = カテゴリーはまだありません。下に引っ張って更新してください。
m-mobile-notifications-settings-save-failed = 変更を保存できませんでした。
# $name is a chat room name
m-mobile-notifications-settings-unmute-aria = { $name } のミュートを解除
m-mobile-notifications-settings-unmute = ミュート解除
m-mobile-notifications-settings-app-off-title = Android の設定でオフになっています
m-mobile-notifications-settings-not-allowed-title = 通知がまだ許可されていません
m-mobile-notifications-settings-app-off-text = StreamNook には権限がありますが、Android の設定でこのアプリの通知がオフになっています。オンに戻すまで通知は届きません。
m-mobile-notifications-settings-blocked-text = Android は再度確認しないため、システム設定でオンにする必要があります。
m-mobile-notifications-settings-not-allowed-text = StreamNook を閉じていても通知が届くように、通知を許可してください。
m-mobile-notifications-settings-allow = 通知を許可
m-mobile-notifications-settings-open-system = システム設定を開く
m-mobile-notifications-settings-system-title = システム通知
m-mobile-notifications-settings-system-text = StreamNook は通知シェードに通知を表示できます。
m-mobile-notifications-settings-sounds = Android のサウンドとカテゴリー
m-mobile-notifications-settings-silenced = Android の設定でオフになっています
m-mobile-notifications-settings-which-channels = 対象のチャンネル
m-mobile-notifications-settings-unreliable-title = 通知が不安定になります
m-mobile-notifications-settings-unreliable-text = Android がバックグラウンドでの StreamNook を制限しています。解除されるまで、アプリを閉じている間は通知が数時間遅れたり、届かなかったりすることがあります。
m-mobile-notifications-settings-run-background = バックグラウンドでの実行を許可
# $count is a number of minutes between background checks
m-mobile-notifications-settings-minutes = { $count } 分
m-mobile-notifications-settings-test-body = 通知は正常に動作しています。
m-mobile-notifications-settings-test = テスト通知を送信
m-mobile-whats-new-loading = リリースノートを読み込み中
m-mobile-whats-new-none = 現在リリースノートはありません
m-mobile-whats-new-none-hint = アップデートサービスから読み込むため、通常は接続がないことが原因です。
# $version is the app version running now
m-mobile-whats-new-running = 現在のバージョン: <b>{ $version }</b>
m-mobile-whats-new-on-this = このバージョンを使用中です
m-mobile-whats-new-update-available = アップデートがあります
# $version is the app version running now
m-mobile-whats-new-you-are-on = · 現在のバージョン { $version }
m-mobile-whats-new-no-notes = このリリースのノートはありません。
m-my-clips-screen-title = 自分のクリップ
m-my-clips-screen-link-copied = リンクをコピーしました
m-my-clips-screen-remove-failed = クリップを削除できませんでした。
m-my-clips-screen-empty = クリップはまだありません
m-my-clips-screen-empty-hint = 視聴中に作ったクリップはここに表示されます。
m-my-clips-screen-remove = 自分のクリップから削除
m-notified-channels-sheet-title = 通知を受け取るチャンネル
m-notified-channels-sheet-copying = Twitch のベル設定をコピー中…
m-notified-channels-sheet-copy = Twitch からコピー
m-notified-channels-sheet-copy-hint = Twitch で通知ベルがオフのチャンネルをすべてミュートします。
m-notified-channels-sheet-search = チャンネルを検索
m-notified-channels-sheet-loading = フォロー中のチャンネルを読み込み中…
m-notified-channels-sheet-none = フォロー中のチャンネルが見つかりません。
m-notified-channels-sheet-no-match = 一致するチャンネルがありません。
# $name is a channel
m-notified-channels-sheet-turn-on-aria = { $name } の通知をオンにする
m-notified-channels-sheet-turn-off-aria = { $name } の通知をオフにする
m-notified-channels-sheet-truncated =
    { $count ->
       *[other] フォロー中のチャンネルのうち、最初の { $count } 件を表示しています。検索はこの範囲のみです。
    }
settings-section-ad-free = 広告ブロック
settings-row-ad-free-playback = 広告なし再生
settings-desc-streams-play-exactly-as-twitch-f015 = 配信は Twitch が提供するそのままの状態で再生されます。
settings-section-this-stream = この配信
settings-section-relays = リレー
settings-row-relays = リレー
settings-desc-your-own-list-7cfe = 独自の一覧
settings-desc-the-bundled-list-1cc8 = 同梱の一覧
settings-row-name-without = @ なしの名前
settings-row-display-name = 表示名
settings-row-highlight-words = ハイライト語句
settings-desc-mentions-here-never-notify-you-808a = ここでのメンションは通知されず、メンション一覧にも表示されません。
settings-desc-none-mute-a-chat-from-51dd = なし。メンションの一覧にある行からチャットをミュートできます。
settings-desc-streamnook-can-alert-you-about-7930 = 下のカテゴリーについて StreamNook からお知らせできます。
settings-desc-all-streamnook-notifications-are-off-6368 = StreamNook の通知はすべてオフです。
settings-section-background-checking = バックグラウンド確認
settings-row-instant-alerts = 即時通知
settings-desc-pushed-the-moment-a-channel-51aa = チャンネルがライブになった瞬間に通知します。オフの場合は、下の定期確認のタイミングで届きます。
settings-row-how-often-to-check = 確認の頻度
settings-desc-checking-less-often-uses-less-53df = 確認の間隔を空けるほど電池の消費を抑えられます。Android がこれより長く待つ場合もあります。

# Twitch Recap story, Following card, Profile shelf and share card; Your songs panel, flyout, song links and QR dialog
recap-story-logic-saved = ダウンロードに保存しました
recap-story-logic-shared = 共有しました
recap-story-logic-link-copied = リンクをコピーしました
recap-story-logic-failed = うまくいきませんでした。もう一度お試しください。
recap-state-not-ready-title = { $year }年のRecapはまだ準備中です
recap-state-not-ready-body = Twitchがまだ作成中です。しばらくしてからもう一度ご確認ください。
recap-state-signed-out-title = Twitchにもう一度サインインしてください
recap-state-signed-out-body = Twitchのセッションが終了したため、Recapを読み込めませんでした。
recap-state-mismatch-title = このTwitchセッションは別のアカウントのものです
recap-state-mismatch-body = Recapを見るには、視聴に使っているアカウントでもう一度サインインしてください。
recap-state-failed-title = Recapを読み込めませんでした
recap-state-failed-body = 今回はTwitchから応答がありませんでした。
recap-state-sign-in-again = もう一度サインイン
recap-story-aria = Twitch Recap { $year }
recap-story-title = Recap
recap-story-close = Recapを閉じる
recap-story-loading = あなたの1年をまとめています…
recap-story-intro-hint = クリックまたは → キーで次のカードへ
recap-following-card-hidden = Recapを非表示にしました。
recap-following-card-aria = { $year }年のTwitch Recap
recap-following-card-ready = { $year }年のRecapができました
recap-following-card-open = Recapを開く
recap-following-card-hide = Recapを非表示
recap-shelf-open-aria = { $year }年のTwitch Recapを開く、{ $hours }
recap-shelf-just-out = Twitch Recap · 公開されました
recap-shelf-open-your = Recapを開く
recap-shelf-label = Recap
recap-share-card-copy-image = 画像をコピー
recap-share-card-save-image = 画像を保存
recap-share-card-heading = { $year }年のRecapを共有
recap-share-card-picture-aria = 共有する画像
recap-share-card-emote-unlocked = Recapエモートを解放しました
recap-share-card-pick-both = 両方
recap-share-card-scope-all-time = 全期間
recap-share-card-scope-side-by-side = 並べて表示
recap-share-card-open-failed = Twitchを開けませんでした。
recap-share-card-open-on-twitch = TwitchでRecapを開く
recap-share-card-alt-twitch = { $name }さんの{ $year }年のTwitch Recap
recap-share-card-alt-streamnook = { $name }さんの{ $year }年のStreamNook Recap
recap-share-card-alt-both = { $name }さんの{ $year }年のTwitchとStreamNookのRecap
recap-cards-year-aria = Recapの年
recap-cards-thank-you-from = { $name }さんからのお礼
recap-cards-in-other-words = 言い換えると
recap-cards-all-time = 全期間
recap-cards-your-streamnook = あなたのStreamNook
recap-cards-what-counted = StreamNookが数えたもの
recap-cards-most-watched = StreamNookで最も視聴
recap-cards-your-emotes = あなたのエモート
recap-cards-haul = { $year }年の収穫
recap-cards-rarest-pull = 最もレアな獲得
recap-cards-new-paints = 新しいペイント
recap-cards-meme-fluency = ミーム力
recap-cards-chat-top-emotes = 7TVのチャットで人気のエモート
recap-cards-chat-top-emotes-aria = チャットで人気のエモート。送ったことのあるものが先頭
recap-cards-go-to = よく使うエモート:
recap-cards-trending = 今週のトレンド
recap-cards-number-one = 第1位
# Under the year's message count: "14,208" then this line
recap-cards-chat-sent = { $year }年にチャットで送信
recap-cards-top-emotes = よく使ったエモート
recap-cards-top-clip-aria = トップクリップを再生: { $title }
recap-cards-top-clip = あなたのトップクリップ
songs-group-today = 今日
songs-group-yesterday = 昨日
songs-group-week = 今週
songs-group-month = 今月の前半
songs-group-older = それ以前
songs-link-open-in = { $name }で開く
songs-link-open-in-browser = ブラウザで開く
songs-link-choose-app = アプリを選ぶ
songs-link-choose-app-for = { $name }のアプリを選ぶ
songs-link-open-on-phone = スマホで開く
songs-link-qr-for = { $name }のQRコードを表示
# The label in front of a row of search-page logos
songs-link-search-label = 検索先
songs-link-search-on = { $name }で検索
songs-link-search-on-phone = この検索をスマホで開く
songs-link-search-qr-for = { $name }の検索のQRコードを表示
songs-qr-code-aria = QRコード
songs-qr-copy-failed = リンクをコピーできませんでした
songs-qr-heading-search = スマホで{ $service }を検索
songs-qr-heading-open = スマホの{ $service }で開く
songs-qr-point-camera = スマホのカメラでコードを読み取ってください
songs-qr-too-long = このリンクはQRコードにするには長すぎます
songs-qr-on-this-computer = このパソコンで
songs-flyout-all = 識別した曲をすべて見る
songs-flyout-identify = この曲を識別
songs-flyout-identify-song = 曲を識別
songs-flyout-listening-in = 聞き取り中
songs-flyout-listens-hint = 配信を数秒間聞き取ります
songs-flyout-looking-up = 照合中
songs-flyout-recent = 最近
songs-flyout-stop-listening = 聞き取りを停止
songs-panel-all-services = すべてのサービス
songs-panel-back-aria = 曲に戻る
songs-panel-clear-count = { $count }曲を削除
songs-panel-clear-failed = 識別した曲を削除できませんでした
songs-panel-copy-failed = 曲名をコピーできませんでした
songs-panel-copy-name = 名前をコピー
songs-panel-count = { $count }曲
songs-panel-empty-title = 識別した曲はここに表示されます
songs-panel-empty-hint-desktop = プレーヤーの音符ボタンを押すか、チャットで <kbd>/song</kbd> と入力してください。
songs-panel-empty-hint-phone = 配信の再生中にチャットで <kbd>/song</kbd> と入力してください。
# Shown under the song's facts: when it was first heard
songs-panel-first-heard = 初めて聞いた日
songs-panel-last-heard = 最後に聞いた日
songs-panel-times-heard = 聞いた回数
# { $ago } is how long ago, for example "3d ago"
songs-panel-latest = 最新 · { $ago }
songs-panel-list-failed = 識別した曲を開けませんでした。
songs-panel-song-failed = この曲を開けませんでした。
songs-panel-listen-on = 聴く
songs-panel-new-songs = 新しい曲{ $count }件
songs-panel-no-match = 「{ $query }」に一致する曲はありません
songs-panel-none-yet = まだ曲がありません
songs-panel-remove = 識別した曲から削除
songs-panel-remove-failed = 曲を削除できませんでした
songs-panel-removed = 「{ $title }」を削除しました
songs-panel-restore-failed = 曲を元に戻せませんでした
songs-panel-search-aria = 識別した曲を検索
songs-panel-search-hint = 曲名、アーティスト、チャンネル、カテゴリーで検索できます。
songs-panel-search-placeholder = 曲、アーティスト、チャンネル、カテゴリーを検索
songs-panel-summary = { $songs }曲 · { $channels }チャンネル
songs-panel-title = 識別した曲
# The phone screen's shorter title
songs-panel-title-short = 曲
# Read by a screen reader after the number of times a song was heard
songs-panel-times-sr = { $count }回
songs-panel-where-heard = 聞いた場所

# MultiNook and MultiChat windows: tabs, popout, blended chat, view menu, connections, settings
nook-chat-tabs-unpin-hint = チャットの固定を解除: フォーカス中の配信に合わせる
nook-chat-tabs-pin-hint = チャットを固定: フォーカスが移ってもここに残す
nook-chat-tabs-group = MultiNook のチャット
# { $name } is a channel name, with its live state after it when known
nook-chat-tabs-switch-to = チャットを { $name } に切り替え
nook-chat-tabs-unpin = チャットの固定を解除
nook-chat-tabs-pin = チャットを固定
nook-chat-tabs-live = ライブ
nook-chat-tabs-offline = オフライン
nook-stream-tabs-live = ライブ
nook-stream-tabs-offline = オフライン
nook-stream-tabs-put-back = グリッドに戻す
nook-stream-tabs-pop-back = グリッドに戻す
nook-stream-tabs-dock = タブとしてドッキング
nook-stream-tabs-close = 配信を閉じる
nook-stream-tabs-hint-front = { $name } を表示中
nook-stream-tabs-hint-screen = { $name } にフォーカス
# { $name } is the docked stream, { $other } the stream on the grid it would replace
nook-stream-tabs-hint-docked-swap = { $other } の代わりに { $name } を表示、またはグリッドにドラッグして追加
nook-stream-tabs-hint-docked = { $name } を表示
nook-stream-tabs-hint-window = { $name } のウィンドウにフォーカス
nook-stream-tabs-group = MultiNook の配信
nook-stream-tabs-release-to-dock = 放すとドッキング
multi-nook-view-removed = MultiNook から { $name } を削除しました
# { $docked } streams are docked as tabs, { $popped } are open in their own windows
multi-nook-view-tuck-mixed = ドッキング { $docked } 件、ポップアウト { $popped } 件
multi-nook-view-tuck-popped =
    { $count ->
       *[other] ポップアウト中の配信 { $count } 件
    }
multi-nook-view-all-docked-title = すべての配信がドッキング中です
multi-nook-view-mixed-title = 配信はポップアウトまたはドッキング中です
multi-nook-view-all-popped-title = すべての配信がポップアウト中です
multi-nook-view-all-docked-body = 再生は続いています。上のタブをクリックすると表示できます。
multi-nook-view-popped-body =
    { $count ->
       *[other] { $count } 件の配信がそれぞれ別ウィンドウで開いています。
    }
multi-nook-view-put-all-back = すべて戻す
multi-nook-view-pop-all-in = すべて戻す
multi-nook-view-release-to-add = 放すとグリッドに追加
multi-nook-view-drop-to-add = ここにドロップしてグリッドに追加
use-multi-nook-player-load-failed = この配信を読み込めませんでした
use-multi-nook-player-hiccup = 映像が乱れました。復旧中です
use-multi-nook-player-reconnecting = 再接続中...
use-multi-nook-player-stopped = この配信の再生が止まりました
nook-popout-window-inactive = この配信はもう配信中ではありません
nook-popout-window-close-window = ウィンドウを閉じる
nook-popout-window-cant-play-quality = この画質はここでは再生できません
nook-popout-window-pick-another = 歯車から別の画質を選んでください
# { $name } is the channel that raided
nook-popout-window-raided = { $name } がレイドしました
nook-popout-window-add-to-nook = MultiNook に追加
nook-popout-window-show-again = この配信を再表示
nook-popout-window-unpin-top = 最前面を解除
nook-popout-window-always-top = 常に最前面
nook-popout-window-pop-out-chat = チャットをポップアウト
nook-popout-window-return-to-player = プレーヤーに戻る
nook-popout-window-pop-back-nook = MultiNook に戻す
nook-popout-window-remove-stream = 配信を削除
nook-popout-window-minimize = 最小化
nook-popout-window-restore = 元に戻す
nook-popout-window-maximize = 最大化
nook-popout-window-pop-back-in = 戻す
blended-chat-pane-hidden-filters-profile = フィルターとチャットプロファイルにより、このメッセージは非表示です
blended-chat-pane-hidden-profile = チャットプロファイルにより、このメッセージは非表示です
blended-chat-pane-hidden-filters = フィルターにより、このメッセージは非表示です
blended-chat-pane-clear-filters-profile = フィルターとプロフィールを解除
blended-chat-pane-switch-default = デフォルトに切り替え
blended-chat-pane-clear-filters = フィルターを解除
blended-chat-pane-hidden-settings = チャット設定により、このメッセージは非表示です
blended-chat-pane-too-old = このメッセージは古すぎて、もうチャットに残っていません
blended-chat-pane-no-chats-selected = チャットが選択されていません
blended-chat-pane-all-chats =
    { $count ->
       *[other] すべてのチャット ({ $count })
    }
# { $selected } of the { $total } chats are ticked as send targets
blended-chat-pane-some-chats = { $total } 件中 { $selected } 件のチャット
blended-chat-pane-title =
    { $count ->
       *[other] ミックスチャット · { $count } ルーム
    }
blended-chat-pane-search-tooltip = ミックスチャットを検索 (Ctrl+F)
blended-chat-pane-search = ミックスチャットを検索
blended-chat-pane-no-match = 現在のフィルターに一致するメッセージはありません
blended-chat-pane-paused = チャット一時停止中
# { $count } is how many messages arrived while chat was paused
blended-chat-pane-paused-new = チャット一時停止中 (新着 { $count } 件)
# { $reason } is why the message was refused
blended-chat-pane-not-sent = 送信できませんでした: { $reason }
blended-chat-pane-send-again = 再送信
# { $rooms } is a list of channel names
blended-chat-pane-retry-in = { $rooms } で再試行
blended-chat-pane-retry-select = このメッセージを再送するチャットを選んでください。
# { $seconds } is how long until the next message can be sent
blended-chat-pane-slow-mode = スローモード · あと { $seconds } 秒で再送できます
blended-chat-pane-choose-targets = 送信先のチャットを選択
blended-chat-pane-sign-in-tooltip = アカウント連携からサインイン
blended-chat-pane-log-in = ログイン
blended-chat-pane-read-only = 閲覧専用
blended-chat-pane-reply-to = { $name } に返信…
# { $provider } is a platform name such as Kick or YouTube
blended-chat-pane-log-in-to-reply = { $provider } で返信するにはログインしてください…
blended-chat-pane-log-in-to-send = これらのチャットに送信するにはログインしてください…
blended-chat-pane-send-connected =
    { $count ->
       *[other] 接続済みの { $count } 件のチャットに送信…
    }
blended-chat-pane-send-selected = 選択したチャットに送信…
blended-chat-pane-send-message = メッセージを送信…
blended-chat-pane-send = 送信
chat-only-settings-modal-tab-chat = チャット
chat-only-settings-modal-tab-chat-desc = ハイライト、コマンド、ニックネーム、メッセージのデザイン
chat-only-settings-modal-tab-theme = テーマ
chat-only-settings-modal-tab-theme-desc = アプリ全体の配色
chat-only-settings-modal-tab-connections = 連携
chat-only-settings-modal-tab-connections-desc = プラットフォームのアカウント
# "Panels" are the mod log and activity feed panes, as the View menu names them
chat-only-settings-modal-tab-panels = パネル
chat-only-settings-modal-tab-panels-desc = モデレーションログとアクティビティフィード
chat-only-settings-modal-title = MultiChat 設定
chat-only-settings-modal-search-placeholder = 設定を検索
chat-only-settings-modal-results-for = 「{ $query }」の検索結果
settings-row-account-connections = アカウント連携
settings-row-collect-while-hidden = 非表示中も収集
settings-section-mod-logs-and-activity = モデレーションログとアクティビティ
settings-section-appearance = 外観
settings-section-accounts = アカウント
settings-page-connections = 連携
settings-page-panels = パネル
settings-desc-color-theme-palette-dark-light-69b6 = 色 テーマ パレット ダーク ライト 外観 チャットウィンドウの見た目
settings-desc-connect-link-sign-in-log-e784 = 接続 連携 サインイン ログイン twitch kick youtube アカウント プラットフォーム
settings-desc-keep-collecting-while-closed-panes-a49b = 収集を続ける 閉じている ペイン パネル アクティビティフィード モデレーター モデレーションログ イベント メモリ
settings-desc-both-panels-keep-recording-while-d6f8 = どちらのパネルも閉じている間は記録を続けるので、開くと見逃した内容を確認できます。
settings-desc-off-frees-the-memory-a-2900 = オフにすると、閉じているパネルが使うメモリを解放します。次に開くときは空の状態から始まり、閉じている間に起きたことは表示されません。
chat-overlay-window-no-channel = チャンネルが指定されていません。
# { $percent } is the window's background opacity from 0 to 100
chat-overlay-window-glass = ガラス { $percent }%
chat-overlay-window-opacity = オーバーレイの不透明度
chat-overlay-window-click-through-on = クリックは背面のアプリに通ります。クリックで解除
chat-overlay-window-click-through-off = クリックを背面のアプリに通す
chat-overlay-window-toggle-click-through = クリック透過を切り替え
chat-overlay-window-close = オーバーレイを閉じる
connections-settings-status-native = 接続済み · メインアプリで管理
connections-settings-status-connected = 接続済み
connections-settings-status-disconnected = 未接続
connections-settings-status-anonymous = 匿名で閲覧中 · サインイン不要
connections-settings-status-soon = 近日対応
# { $name } is the connected account's name
connections-settings-connected-as = { $name } として接続済み
# { $count } is how many of the account's channels came across
connections-settings-connected-channels =
    { $count ->
       *[other] 接続済み · { $count } チャンネル
    }
connections-settings-connected-as-channels =
    { $count ->
       *[other] { $name } として接続済み · { $count } チャンネル
    }
connections-settings-intro = プラットフォームのアカウントを接続すると、StreamNook で探す、観る、チャットするがまとめてできます。対応プラットフォームは連携の完成に合わせて増えていきます。
connections-settings-connecting = 接続中…
# Button that reads the account's channels again
connections-settings-sync = 同期
# Small badge on a platform that is not available yet
connections-settings-soon = 近日
multi-chat-tab-hover-card-live = ライブ
multi-chat-tab-hover-card-offline = オフライン
multi-chat-tab-hover-card-latest-vod = 最新のVOD
multi-chat-tab-hover-card-check-failed = ライブ中かどうか確認できませんでした
multi-chat-tab-hover-card-checking = 配信の状態を確認中...
multi-chat-tab-hover-card-unread =
    { $count ->
       *[other] 未読メンション { $count } 件
    }
multi-chat-theme-picker-intro = テーマを選んでください。どこでも反映されます。アクセント、ガラス、フォントなどの詳細設定はメインアプリの設定にあります。
multi-chat-view-picker-tabs = タブ
multi-chat-view-picker-columns = 列
multi-chat-view-picker-splits = カスタム分割
multi-chat-view-picker-blend = ミックス
multi-chat-view-picker-inbox = 受信箱
multi-chat-view-picker-mod-room = モデレータールーム
# { $unread } is how many unread messages the mod room has
multi-chat-view-picker-unread = モデレータールームに未読 { $unread } 件
multi-chat-view-picker-unread-mentions =
    { $mentions ->
       *[other] モデレータールームに未読 { $unread } 件 (メンション { $mentions } 件)
    }
# { $name } is the current view such as Tabs
multi-chat-view-picker-trigger = 表示: { $name }
# { $summary } is the unread note for the mod room
multi-chat-view-picker-trigger-unread = 表示: { $name } ({ $summary })
multi-chat-view-picker-view = 表示
multi-chat-view-picker-chat-count =
    { $count ->
       *[other] チャット { $count } 件
    }
# { $shown } is the total live viewer count, already formatted
multi-chat-view-picker-watching = { $shown } 人が視聴中
multi-chat-view-picker-layout = レイアウト
multi-chat-view-picker-tabs-detail = チャットを1つずつ表示
multi-chat-view-picker-columns-detail = チャットを横に並べて表示
multi-chat-view-picker-column-count = 列の数
multi-chat-view-picker-n-columns =
    { $count ->
       *[other] { $count } 列
    }
multi-chat-view-picker-splits-detail = ペインを自由に分割し、仕切りをドラッグして調整
multi-chat-view-picker-one-feed = 1つのフィード
multi-chat-view-picker-blend-detail = すべてのチャットを1つにまとめて表示
multi-chat-view-picker-inbox-detail = メンション、返信、ウィスパー
multi-chat-view-picker-mod-room-detail-many =
    { $count ->
       *[other] { $count } ルームをまたぐ暗号化チャット
    }
multi-chat-view-picker-mod-room-detail = 暗号化されたモデレーターチャット
multi-chat-view-picker-split-tools = 分割ツール
multi-chat-view-picker-shared-composer = 共通の入力欄
multi-chat-view-picker-shared-composer-detail = 分割したすべてのペインで1つの入力欄を使用
multi-chat-view-picker-sync-scroll = スクロールを同期
multi-chat-view-picker-sync-scroll-detail = 1つのチャットをスクロールすると、ほかのチャットも同じ時刻までスクロール
multi-chat-view-picker-panels = パネル
multi-chat-view-picker-mod-logs = モデレーションログ
multi-chat-view-picker-mod-logs-detail = BAN、タイムアウト、削除
multi-chat-view-picker-activity = アクティビティ
multi-chat-view-picker-activity-detail = サブスク、ギフト、レイド
multi-chat-view-picker-window = ウィンドウ

# MultiChat window, split composer, split layout, viewer counter and VOD player
multi-chat-window-channel-required = チャンネル名を入力してください
# { $name } is a channel name or handle
multi-chat-window-already-open = { $name } はすでに開いています
multi-chat-window-youtube-required = YouTube チャンネル（@ハンドル）またはライブの URL を入力してください
multi-chat-window-tiktok-required = TikTok の @ハンドルまたは LIVE リンクを入力してください
# { $name } is a Twitch channel login
multi-chat-window-no-twitch-channel = 「{ $name }」という Twitch チャンネルは見つかりません。つづりを確認してください。
# { $reason } is the error text from the service
multi-chat-window-add-failed-reason = 「{ $name }」を追加できませんでした。{ $reason }
multi-chat-window-add-failed = 「{ $name }」を追加できませんでした。もう一度お試しください。
# Window title when several chats are open
multi-chat-window-heading-split = MultiChat · { $count } チャンネル
# Button on a toast: opens the chat the alert is about
multi-chat-window-view = 表示
multi-chat-window-open-main = メインアプリを開く
multi-chat-window-open-main-detail = StreamNook のウィンドウを前面に表示します
multi-chat-window-watch-in-main = メインアプリで視聴
multi-chat-window-watch-in-main-detail = このチャットをメインアプリに移し、このウィンドウを閉じます
multi-chat-window-new-window = 新しいウィンドウ
multi-chat-window-new-window-detail = もうひとつの MultiChat ウィンドウです。こちらを分割するほうがメモリを節約できます
# The streamer's own setup that loads their chats and closes the main app
multi-chat-window-go-live = 配信を開始
multi-chat-window-go-live-detail-load = 保存したソースを読み込み、メインアプリを閉じます
multi-chat-window-go-live-detail-setup = 配信で使うチャットを設定します
multi-chat-window-back-to-chat = チャットに戻る
multi-chat-window-chat = チャット
# { $channel } is the channel the mod room belongs to
multi-chat-window-switch-mod-room = モッドルームのチャンネルを切り替え（{ $channel }）
multi-chat-window-select-channel = チャンネルを選択
multi-chat-window-moderated-channels = モデレート中のチャンネル
multi-chat-window-just-you = あなただけ
# { $count } is how many mods are in the mod room
multi-chat-window-in-room = ルームに <b>{ $count }</b> 人
multi-chat-window-encrypted = 暗号化済み
# The split pane that follows whichever tab is selected
multi-chat-window-active-tab = アクティブなタブ
multi-chat-window-resize-mod-logs = ドラッグしてモッドログの大きさを変更
multi-chat-window-resize-activity = ドラッグしてアクティビティの大きさを変更
multi-chat-window-live-tip = 配信中です（メインアプリは閉じています）。クリックでメインアプリに戻ります
multi-chat-window-go-live-tip = 配信を開始：保存したソースを読み込み、メインアプリを閉じます
multi-chat-window-go-live-setup-tip = 配信開始用のチャンネルを設定
# Shown on the red button while the streamer's setup is loaded
multi-chat-window-live-chat = ライブチャット
multi-chat-window-go-live-options = 配信開始のオプション
multi-chat-window-edit-sources = ソースを編集
multi-chat-window-no-sources = 保存されたソースはまだありません。
multi-chat-window-add-from-open = 開いているチャットから追加
multi-chat-window-open-channel-hint = ＋ボタンでチャンネルを開くと、設定に追加できます。
multi-chat-window-go-live-setup = 配信開始の設定
multi-chat-window-load-sources = 保存したソースを読み込む
multi-chat-window-update-setup = 現在の設定で更新
multi-chat-window-save-setup = 現在の状態を自分の設定として保存
multi-chat-window-restore-to-main = メインアプリに戻す
multi-chat-window-shared-composer-off = 共通入力欄をオフにする
multi-chat-window-shared-composer-on = 共通入力欄をオンにする
multi-chat-window-shared-composer = 共通入力欄
multi-chat-window-sync-scroll-off = これらのチャットの連動スクロールを止める
multi-chat-window-sync-scroll-on = これらのチャットを連動してスクロール
multi-chat-window-sync-scroll = 連動スクロール
multi-chat-window-hide-mod-logs = モッドログを隠す
multi-chat-window-show-mod-logs = モッドログを表示
multi-chat-window-hide-activity = アクティビティを隠す
multi-chat-window-show-activity = アクティビティを表示
multi-chat-window-chat-settings = チャット設定
multi-chat-window-minimize = 最小化
multi-chat-window-restore = 元に戻す
multi-chat-window-maximize = 最大化
multi-chat-window-new-window-tip = 新しい MultiChat ウィンドウ。ウィンドウごとに専用のメモリを使いますが、こちらを分割しても追加のメモリは使いません。
multi-chat-window-new-window-label = 新しい MultiChat ウィンドウ
multi-chat-window-add-channel = チャンネルを追加
multi-chat-window-live = ライブ
multi-chat-window-offline = オフライン
# { $shown } is the unread mention count on a tab, like 3 or 9+
multi-chat-window-tab-unread = 未読 { $shown }
multi-chat-window-unread-mentions = 未読メンション { $count } 件
# { $channel } is the channel name on the tab
multi-chat-window-remove-channel = { $channel } を削除
multi-chat-window-move-to-new-window = 新しいウィンドウに移動
multi-chat-window-close-tab = タブを閉じる
multi-chat-window-source-platform = ソースのプラットフォーム
multi-chat-window-search-placeholder = フォロー中から検索、またはチャンネル名を入力
# { $platform } is Kick, YouTube or TikTok
multi-chat-window-type-placeholder = { $platform } のチャンネル名を入力
multi-chat-window-no-live-follows = 今ライブ中のフォロー中チャンネルはありません。チャンネル名を入力して Enter キーを押してください。
# { $query } is what the person typed
multi-chat-window-no-follow-match = 「{ $query }」に一致するフォロー中チャンネルはありません。Enter キーでそのまま追加できます。
multi-chat-window-type-hint = { $platform } のチャンネル名を入力して Enter キーを押してください。
# Tag on a channel that is already open
multi-chat-window-added = 追加済み
# Shown when a stream has no category
multi-chat-window-just-chatting = 雑談
multi-chat-window-viewers = 視聴者 { $count } 人
# { $name } is a channel name
multi-chat-window-add-name = { $name } を追加
# Follows the channel name on the add button, like: Add name on Kick
multi-chat-window-on-platform = （{ $platform }）
multi-chat-window-add-anyway-hint = フォローしていない、またはライブ中でなくても、このチャンネルのチャットを開きます。
multi-chat-window-empty-title = すべてのチャットを、ひとつの場所に
multi-chat-window-empty-body = Twitch、Kick、YouTube、TikTok のチャットを並べて読んだり、ひとつのライブフィードにまとめたりできます。
multi-chat-window-add-stream = ＋ 配信を追加
multi-chat-window-about-to-stream = これから配信しますか？
multi-chat-window-go-live-hint-saved = 保存したチャンネルとフィルターを読み込み、まとめて表示します。
multi-chat-window-go-live-hint-new = まずあなたの Twitch から始めます。ほかのプラットフォームを追加して、設定を保存してください。
split-input-router-sign-in-twitch = メッセージを送信するには Twitch にサインインしてください。
# { $channel } is a channel name
split-input-router-not-connected = { $channel } · チャットに接続されていません。
# { $platform } is Kick, YouTube or TikTok
split-input-router-log-in-to-send = 送信するには、アカウント連携で { $platform } にログインしてください。
split-input-router-read-only = { $platform } のチャットは読み取り専用です。
split-input-router-none-can-send = 今は、どのチャットにも送信できません。
split-input-router-slash-one-chat = スラッシュコマンドは一度にひとつのチャットでのみ使えます。
# { $rooms } is a list of the first three channels, { $count } how many more
split-input-router-rooms-more = { $rooms } ほか { $count } 件
# { $rooms } is a list of channels
split-input-router-retry-pill = 再試行：{ $rooms }
split-input-router-all-channels = すべて（{ $count } チャンネル）
split-input-router-retry-placeholder = { $rooms } で再試行...
split-input-router-none-can-send-placeholder = 今は、どのチャットにも送信できません
split-input-router-send-all-placeholder = 全 { $count } チャンネルに送信...
split-input-router-message-placeholder = #{ $channel } にメッセージを送信...
# { $rooms } is a list of channels
split-input-router-confirm-send = { $rooms } に送信しますか？
split-input-router-send-to-all = すべてに送信
# { $reason } says why the message did not go out
split-input-router-not-sent = 送信されませんでした：{ $reason }
split-input-router-send-again = もう一度送信
split-input-router-retry-in = { $rooms } で再試行
split-input-router-pick-remaining = このメッセージを再送するには、残っているチャットを選んでください。
split-input-router-slow-mode = スローモード · { $seconds } 秒後に再送信できます
split-input-router-target-tip = 送信先のペインを選択（入力欄が空のとき Tab、いつでも Ctrl+Tab）
# { $label } is the current target, like #channel or All 3 channels
split-input-router-target-pane = 送信先ペイン：{ $label }
split-input-router-targets-label = 分割ペインの送信先
# Shown beside a pane that cannot send
split-input-router-locked = ロック中
split-input-router-all-tip-reply = 返信は、返信先のチャンネルにのみ送信されます
split-input-router-all-tip-share = シェアは、そのチャンネルにのみ送信されます
split-input-router-all-tip = 開いているすべてのチャンネルに送信（Ctrl+Shift+Enter）
# The watch streak share chip
split-input-router-share-streak = 連続視聴
# The resub share chip
split-input-router-share-resub = サブスク継続
split-input-router-cancel-share = シェアを取り消す
split-input-router-input-label = 分割チャット共通の入力欄
split-input-router-send-all-tip = すべての分割ペインに送信
split-input-router-send = 送信
split-layout-resize-tip = ドラッグでサイズ変更、ダブルクリックで均等に
split-layout-pane-channel = このペインのチャンネル
split-layout-split-right = 右に分割
split-layout-split-down = 下に分割
split-layout-close-pane = ペインを閉じる
# { $total } is the total viewer count
viewer-counter-heading-watching = 視聴者 · { $total } 人が視聴中
viewer-counter-heading = 視聴者
viewer-counter-offline = オフライン
vod-modal-load-failed = この動画を読み込めませんでした。
vod-modal-close = 動画を閉じる
vod-modal-open-in-browser = ブラウザで開く

# iPhone Automations: rule editor, activity, try it
ios-automation-activity-another-device = 別のデバイス
ios-automation-channel-sheet-searching = 検索中
ios-automation-channel-sheet-none = チャンネルが見つかりません。
ios-automation-channel-sheet-hint = 入力して検索するか、ライブ中のフォロー中チャンネルを選んでください。
ios-automation-reward-picker-loading = 報酬を読み込み中
ios-automation-reward-picker-any = すべての報酬
ios-automation-reward-picker-chosen = 選択した報酬
ios-automation-reward-picker-missing = リストにない報酬
ios-automation-reward-picker-label = 報酬
ios-automation-reward-picker-hint-empty = まだ報酬がありません。「すべての報酬」は引き続き使えます。
ios-automation-reward-picker-hint = 特定の報酬、またはすべての報酬。
ios-automation-try-it-intro = メッセージやイベントに対してどのルールが動作し、何を投稿するかを確認できます。送信・カウント・受け取りは一切行われません。
ios-automation-try-it-sample-text = こんにちは
ios-automation-try-it-sample-mention = @{ $name } さん、いますか？
ios-automation-try-it-channel-placeholder = チャンネル
ios-automation-try-it-sender-placeholder = 視聴者
ios-automation-try-it-sent-by = 送信者
ios-automation-try-it-roles = その人のロール
ios-automation-try-it-roles-hint = 一般の視聴者の場合はすべてオフのままにしてください。
ios-automation-try-it-first-message = ここでの初メッセージ
ios-automation-try-it-first-message-detail = この人がここで一度もチャットしたことがない場合として扱います。
ios-automation-try-it-trying = 試行中
ios-automation-try-it-try = 試す
ios-automation-try-it-event = イベント
ios-automation-try-it-try-with = 試す対象
ios-automation-try-it-try-with-hint = 最近のバッジドロップ。バッジのルール用です。
ios-automation-try-it-no-badge = バッジなし
ios-automation-try-it-no-rules = 試せるルールがまだありません。
ios-automation-try-it-would-act = 動作します
ios-automation-try-it-wont-act = 動作しません
ios-automation-rule-editor-gone = そのルールはもうありません。
ios-automation-rule-editor-title = ルール
ios-automation-rule-editor-saving = 保存中
ios-automation-rule-editor-fix-fields = 保存するには、マークされた項目を修正してください。
ios-automation-rule-editor-add-channel = チャンネルを追加
ios-automation-rule-editor-choose-chat = チャットを選択
ios-automation-rule-editor-use-saved = 保存済みのバージョンを使う
ios-automation-rule-editor-other-devices = 他のデバイスで動作します
ios-automation-rule-editor-from-reminder = このルールはリマインダーから作成され、テストで始まります。以下の点が今は動作が異なります。
ios-automation-rule-editor-got-it = 了解
ios-automation-rule-editor-what-changes = 変わる点
ios-automation-rule-editor-name-placeholder = ルールに名前を付ける
ios-automation-rule-editor-name = 名前
ios-automation-rule-editor-new-rules-test = 新しいルールはテストで始まるので、まず何をするかを確認できます。
ios-automation-rule-editor-when = いつ
ios-automation-rule-editor-when-it = チャンネルが
ios-automation-rule-editor-words = キーワード
ios-automation-rule-editor-match-case = 大文字と小文字を区別
ios-automation-rule-editor-match-case-detail = 大文字も一致する必要があります。
ios-automation-rule-editor-replies-count = 返信も対象
ios-automation-rule-editor-replies-count-detail = あなたのメッセージへの返信もメンションとして扱います。
ios-automation-rule-editor-first-message-note = チャットでの各ユーザーの最初のメッセージに対して動作します。
ios-automation-rule-editor-follow-note = チャンネルの新しいフォロワーごとに動作します。
ios-automation-rule-editor-poll-note = あなたのチャンネルで投票を開始したときに動作します。
ios-automation-rule-editor-prediction-note = あなたのチャンネルで予想を開始したときに動作します。
ios-automation-rule-editor-min-resub-months = 継続月数
ios-automation-rule-editor-min-months-suffix = か月以上
ios-automation-rule-editor-min-gift-bomb = ギフトの数
ios-automation-rule-editor-min-gifts-suffix = 個以上
ios-automation-rule-editor-min-raid = レイドの規模
ios-automation-rule-editor-min-viewers-suffix = 人以上
ios-automation-rule-editor-min-cheer = チアーの規模
ios-automation-rule-editor-min-bits-suffix = ビッツ以上
ios-automation-rule-editor-badge-note = あなたのチャンネルで、ライブ中のみ動作します。バッジのルールは常にこの動作です。
ios-automation-rule-editor-where = 場所
ios-automation-rule-editor-remove-chat = { $name } を削除
ios-automation-rule-editor-from-hint = すべてオフのままにすると、誰にでも応答します。
ios-automation-rule-editor-only-live = ライブ中のみ
ios-automation-rule-editor-only-live-detail = そのチャットの配信がライブ中のみ。
ios-automation-rule-editor-only-away = 離席中のみ
ios-automation-rule-editor-only-away-detail = このページか /afk で離席に設定します。
ios-automation-rule-editor-only-open = 開いているチャットのみ
ios-automation-rule-editor-only-open-detail = ルールのために StreamNook だけが開いているチャットは除外します。リマインダーも同じ動作です。
ios-automation-rule-editor-more-conditions = その他の条件
ios-automation-rule-editor-skip-people = 除外する人
ios-automation-rule-editor-names-hint = 名前はカンマで区切ります。
ios-automation-rule-editor-only-people = 対象にする人
ios-automation-rule-editor-only-people-hint = 空のままにすると、誰にでも応答します。
ios-automation-rule-editor-shared-chat = 共有チャット
ios-automation-rule-editor-shared-chat-detail = 共有チャットでは、他のチャンネルからのメッセージにも応答します。
ios-automation-rule-editor-hours = 特定の時間帯のみ
ios-automation-rule-editor-hours-detail = お住まいの地域の時刻です。
ios-automation-rule-editor-hours-from = 開始
ios-automation-rule-editor-to = 終了
ios-automation-rule-editor-days = 曜日
ios-automation-rule-editor-days-hint = すべてオフのままにすると毎日になります。「終了」が「開始」より前の場合は、日付をまたぎます。
ios-automation-rule-editor-pace = 頻度とクールダウン
ios-automation-rule-editor-chat-cooldown = チャットのクールダウン
ios-automation-rule-editor-chat-cooldown-hint = 同じチャットでの2回の応答の間隔です。
ios-automation-rule-editor-person-cooldown = ユーザーごとのクールダウン
ios-automation-rule-editor-person-cooldown-hint = 同じユーザーにもう一度応答するまでの間隔です。
ios-automation-rule-editor-most-hour = 1時間あたりの上限
ios-automation-rule-editor-longest-wait = 最大待機時間
ios-automation-rule-editor-longest-wait-hint = 送信できるタイミングを待つ最大時間です。超えるとスキップします。
ios-automation-rule-editor-unit-seconds = 秒
ios-automation-rule-editor-unit-times = 回
ios-automation-rule-editor-vary-detail = 見えない印を加えて、Twitch が同じ文を続けて受け付けるようにします。
ios-automation-rule-editor-filter-expression = フィルター式
ios-automation-rule-editor-expression = 式
ios-automation-rule-editor-expression-hint = 保存したチャットフィルターと同じ書き方です。例: author.subbed && message.length > 20
ios-automation-rule-editor-only-if = 条件
ios-automation-rule-editor-platforms-hint-one = 投稿するルールは1つのプラットフォームで動作します。
ios-automation-rule-editor-platforms-hint-many = 監視するプラットフォームをすべて選んでください。
ios-automation-rule-editor-scope-hint-others = 自分以外のチャットへのルールの投稿は、「上限設定」の「他チャンネルへの投稿」がオンのときだけ行われます。
ios-automation-rule-editor-scope-hint-any-open = ウィンドウをトレイに閉じたとき、開いていたチャットでも応答を続けます。
ios-automation-rule-editor-custom-sound = カスタムサウンド
ios-automation-rule-editor-do = 動作
ios-automation-rule-editor-steps-count = { $count } / 5
ios-automation-rule-editor-add-step = ステップを追加
ios-automation-rule-editor-own-event-note = あなたのチャンネルで、発生した時点で動作します。
ios-automation-rule-editor-only-live-own-detail = あなたの配信がライブ中のみ。
ios-automation-rule-editor-channels-hint = 追加した各チャンネルの配信ごとに1回動作します。
ios-automation-rule-editor-kick-connect = このルールを実行するには、設定で Kick アカウントを接続してください。
ios-automation-rule-editor-kick-connected = 接続済みの Kick アカウントです。頻度とクールダウンはこのアカウントで数えます。
ios-automation-rule-editor-send-as = 送信アカウント
ios-automation-rule-editor-main-account-name = { $name }（メインアカウント）
ios-automation-rule-editor-signed-out-name = { $name }（ログアウト済み）
ios-automation-rule-editor-send-as-note = 頻度とクールダウンは、発言するアカウントで数えます。
ios-automation-rule-editor-delete-rule = ルールを削除
ios-automation-rule-editor-discard = 変更を破棄
ios-automation-rule-editor-group-in-chat = チャット内
ios-automation-rule-editor-group-moderate = モデレート
ios-automation-rule-editor-group-just-you = 自分だけに
ios-automation-rule-editor-step-post = メッセージを投稿
ios-automation-rule-editor-step-notify = 通知する
ios-automation-rule-editor-step-speak = 声に出して読み上げる
ios-automation-rule-editor-step-help-reply = きっかけになったメッセージに返信
ios-automation-rule-editor-step-help-send = このチャットまたは別のチャットに1行投稿
ios-automation-rule-editor-step-help-whisper = プライベートメッセージ
ios-automation-rule-editor-step-help-announce = 色付きのお知らせ
ios-automation-rule-editor-step-help-command = タイトル、カテゴリー、マーカーなど
ios-automation-rule-editor-step-help-shoutout = きっかけになった人をシャウトアウト
ios-automation-rule-editor-step-help-pin = メッセージをピン留め
ios-automation-rule-editor-step-help-timeout = 送信者をタイムアウト
ios-automation-rule-editor-step-help-delete = メッセージを削除
ios-automation-rule-editor-step-help-notify = ここにカード、またはシステム通知
ios-automation-rule-editor-step-help-speak = このデバイスで読み上げ
ios-automation-rule-editor-step-help-highlight = チャット内のメッセージに色を付ける
ios-automation-rule-editor-step-help-log = アクティビティまたはファイルに書き込む
ios-automation-rule-editor-step-help-wait = 次のステップの前に一時停止
ios-automation-rule-editor-step-help-join = ルール用にチャットへの参加を維持
ios-automation-rule-editor-step-help-leave = チャットへの参加維持をやめる
ios-automation-rule-editor-step-label = ステップ { $number }、{ $name }
ios-automation-rule-editor-step-options = ステップ { $number } のオプション
ios-automation-rule-editor-keep-it = 残す
ios-automation-try-it-message = メッセージ
ios-automation-try-it-chat = チャット

# Settings: Chat panel and previews
settings-desc-collapsed-opens-a-prediction-as-69dd = 「折りたたみ」では、予想がヘッダーバーの状態で開きます。バーをタップすると展開します。すでに締め切られて結果待ちの予想は、どちらの設定でも折りたたんだ状態で開きます。「トップカード」は、投票と予想が同時に進行しているときに、どちらを開いて表示するかを決めます。もう一方は下の細いバーに畳まれ、タップすると開きます。
settings-row-top-card = トップカード
settings-row-hype-train-bar = ハイプトレインのバー
settings-desc-show-the-hype-train-progress-4c6f = ハイプトレインの進行中、チャット上部に進行バーを表示します。
settings-desc-throws-a-burst-of-confetti-e2f8 = ハイプトレインがレベルアップするたびに、チャット全体に紙吹雪が舞います。
settings-desc-turn-this-off-to-keep-0819 = オフにすると、紙吹雪なしでハイプトレインのバーだけを表示します。
settings-desc-each-piece-starts-its-own-c08a = 紙吹雪は着地した瞬間からそれぞれ独自にカウントされるため、新しいレベルアップで古い紙吹雪が長く残ることはありません。それより前に、なでる・タップ・スワイプで消すこともできます。遅延を0秒にすると、紙吹雪はメッセージ入力欄に着地しなくなります。
settings-desc-donate-opens-twitchs-own-donate-89dd = 「寄付」を押すとTwitchの寄付ページが開き、金額を選べます。ハイプトレイン、投票、予想、メンションのカードが表示されている間は、このカードは一時的に隠れ、あとで戻ります。
settings-desc-one-gifting-n-subs-row-b938 = 複数ギフトが贈られた際、1件ずつ行を分けず「N件のサブスクをギフト」の1行に受取人をまとめて表示します。
settings-desc-turn-this-off-to-see-5386 = オフにするとギフト1件ごとに個別の行が表示されます。
settings-row-show-all-recipients = 受取人を全員表示
settings-desc-list-every-gifted-viewer-by-ebe0 = 初期設定ではギフトを受け取った全員を一覧表示します。オフにすると8人まで表示し「+N 人」ボタンで展開します。自分の名前は常に強調表示されます。
settings-desc-a-chat-row-when-someone-e0a7 = テキスト入力なしなど、自動でチャット投稿されないチャンネルポイント報酬が引き換えられたときにチャット行を表示します。
settings-desc-rewards-that-already-post-to-c40a = もともとチャットに投稿される報酬には影響しません。
settings-desc-how-channel-points-messages-like-a03a = 「自分のメッセージを強調表示」などの強調方法を選びます。帯状の薄塗り、均一な背景色、または左端のバーから選べます。
settings-desc-redemption-color-sets-the-tint-661e = 3種類すべての色合いに「引き換えカラー」が適用されます。
settings-desc-tap-the-bar-to-expand-5a91 = バーをタップすると展開します。オフにすると、ピン留めメッセージは常に完全に展開した状態で開きます。「スタイル」は、折りたたんだピン留めを送信者とメッセージの冒頭だけの細いバーに縮めるか、完全に非表示にします。「非表示」を選ぶと、チャットメニューから開くまでチャットには出ません。
settings-row-chat-background = チャットの背景
settings-opt-default = デフォルト
settings-opt-soft-glow = やわらかな光
settings-opt-dot-grid = ドットグリッド
settings-opt-fine-grid = 細かいグリッド
settings-opt-aurora-mesh = オーロラメッシュ
settings-opt-vignette = ビネット
settings-desc-adds-a-subtle-theme-matched-875b = テーマに合わせた控えめな模様や光を、チャットメッセージの背景に加えます。
settings-row-padding-style = 余白のスタイル
# A row spacing choice, between the default look and Compact.
settings-opt-cozy = ゆったり
settings-opt-compact = コンパクト
settings-desc-density-preset-for-chat-rows-172e = チャット行の密度のプリセットです。「ゆったり」は標準の間隔、「コンパクト」は画面に多くの行を表示し、「Twitch」は左右の余白を広めにします。
settings-desc-dim-the-scrollback-that-loads-182e = チャットに入ったときに読み込まれる過去メッセージを暗くして、リアルタイムのメッセージを目立たせます。
settings-row-clock = 時刻形式
settings-row-seconds = 秒数
settings-desc-how-chatter-names-badges-and-c7ec = チャット参加者の名前、バッジ、7TVペイントの見た目です。
settings-row-separator = 区切り文字
settings-row-prefix-color = プレフィックスの色
settings-desc-twitch-shows-each-platforms-own-1c37 = 「Twitch」では各プラットフォーム自身の画像(Kickも含む)を表示し、7TVには画像を問い合わせません。ペイントとバッジはそのまま残ります。アニメーションは独自の設定で、「視差効果を減らす」には従いません。
settings-desc-opens-on-the-persons-recent-3a3f = 最初にその人の最近のチャット履歴を開きます。オフにすると、バッジや統計を含むプロフィールが先に開きます。どちらの場合も、カードをスクロールするともう一方が見えます。
settings-row-badges-before-n = +N の前に出すバッジ
settings-desc-add-on-badges-past-this-5b63 = この数を超えるアドオンバッジは「+N」にまとめられ、タップすると表示されます。Twitch自身のバッジは常に表示されます。
settings-row-keep-tinted = 背景色を維持
settings-desc-a-mention-reply-highlight-word-8631 = あなた宛てのメンション、返信、ハイライトワード、ギフトは、届いたときに席を外していても気づけるよう、見ているチャットの上部にピン留めされます。ピンをタップすると内容を確認でき、×でそのピンを、「すべてクリア」ですべてを片づけます。
settings-desc-a-pins-time-counts-while-5945 = ピンの時間は、StreamNookを使っている間だけ進みます。
settings-row-for = 対象
settings-opt-1-minute = 1分
settings-opt-2-minutes = 2分
settings-opt-5-minutes = 5分
settings-opt-10-minutes = 10分
settings-opt-15-minutes = 15分
settings-opt-30-minutes = 30分
settings-opt-60-minutes = 60分
settings-opt-until-i-close-them = 閉じるまで
settings-row-most-at-once = 最大同時表示数
# How a reply shows the message it answers (a row title).
settings-row-context = 返信元の表示
settings-row-blur-unlisted-7tv-emotes = 未掲載の7TVエモートをぼかす
settings-desc-blur-7tv-emotes-not-approved-9cd9 = 7tv.appへの掲載が承認されていない7TVエモートをぼかします。ぼかされたエモートをタップすると表示されます。
settings-row-word-size = 文字サイズ
settings-row-sentences-only = 文章のみ
settings-desc-twitch-lets-tier-2-and-1d8f = Twitchでは、ティア2とティア3のサブスクライバーがGIFを投稿できます。オフにすると、GIFは小さなチップに置き換わり、タップで表示できます。
settings-row-show-emote-modifier-text = エモート修飾テキストを表示
settings-desc-shows-hidden-emote-modifier-codes-4c28 = w! や c! のような、通常は隠れているエモート修飾コードを、修飾されたエモートの横に表示します。視覚効果はそのままです。
settings-desc-underlines-misspelled-words-as-you-9676 = 入力中のスペルミスに下線を引き、タップすると修正候補を表示します。エモート、チャット参加者名、コマンド、リンクは対象外です。
settings-desc-removes-the-smiley-from-inside-9b0f = メッセージ入力欄の中のスマイルボタンと、それに伴うエモートピッカーを取り除きます。エモートの候補は入力欄の上に引き続き表示されます。
settings-row-default-emote-tab = 標準のエモートタブ
# Let the platform choose which emote tab opens.
settings-opt-platform-default = プラットフォームの標準
settings-opt-recent = 最近
settings-opt-favorites = お気に入り
settings-desc-which-tab-the-emote-picker-5db7 = エモートピッカーが最初に開くタブです。そのタブが使えない場合は、チャンネルの標準タブになります。
settings-section-tab-completion = タブ補完
settings-desc-only-after-a-colon-a-1e6f = 「コロンの後ろのみ」: 通常の単語には候補が出ません。:lul のようにコロンで始めると該当するエモート、@ で始めるとチャット参加者が表示されます。「エモートの一致方法」: 「先頭一致」はエモート名が入力した文字で始まるもののみ、「含む」は名前のどこにでも一致します。
settings-row-only-after-a-colon = コロンの後ろのみ
settings-row-emote-matching = エモートの一致方法
settings-desc-with-only-after-a-colon-e3c7 = 「コロンの後ろのみ」がオンのとき、名前候補は @ で始まる単語にのみ表示されます。「一致方法」: 「先頭一致」は入力した文字で始まる名前のみ、「含む」は名前のどこにでも一致します。
settings-row-matching = 一致方法
settings-desc-collects-the-bonus-chest-on-3159 = 視聴中の配信にボーナスチェストが出現した瞬間、自動で受け取ります。
settings-desc-when-this-is-off-a-28b5 = オフにするとポイントアイコンに受け取りボタンが表示され、手動で受け取れます。対象は視聴中のチャンネルのみです。
settings-desc-a-strip-on-the-message-d1e8 = メッセージ入力欄の上のバーに、このチャンネルで獲得中の次のドロップと、その進み具合が表示されます。
settings-desc-tap-the-strip-to-see-8b1a = バーをタップすると、ここで獲得できる報酬がすべて表示され、受け取れるものを受け取れます。報酬が受け取れる状態になると、ガラスが緑色に変わります。
settings-desc-how-a-message-looks-once-c9f4 = モデレーターによる削除、タイムアウト、BAN 後のメッセージ表示方法を選びます。
settings-desc-hides-messages-that-came-from-ae56 = Twitch の共有チャットで相手チャンネルから来たメッセージを非表示にし、このチャンネルの視聴者だけを表示します。
settings-desc-animates-the-scroll-back-to-ebca = 「再開」をタップしたとき、最下部へのスクロールをアニメーションで表示します。新着メッセージの自動スクロールは今までどおり即時です。
settings-desc-groups-incoming-messages-over-a-2111 = 届いたメッセージを短い時間でまとめて表示し、流れの速いチャットでも読みやすくします。自分のメッセージとモデレーションによる削除は、これまでどおりすぐに反映されます。
settings-desc-match-nearly-the-same-ignores-55b9 = 一致条件: 「ほぼ同じ」は大文字・小文字、余分なスペース、末尾の記号を無視するため「LULW!!」と「lulw」がまとまります。「最小数」はカウンターが出るまでの回数です。「期間」は1つのまとまりを維持する時間で、過ぎると新たに数え直します。「カウンターの色」は小さな x12 表示の色です。「モデレーター・VIP を除外」はモデレーター・VIP・配信者の発言をまとめずに残します。「モデレーター権限のあるチャンネル」は、対応が必要なメッセージを見落とさないようモデレーション中のチャンネルで折りたたみを無効にします。
settings-row-match = 一致条件
settings-row-minimum = 最小数
settings-row-counter-color = カウンターの色
settings-row-mod-vip-exemption = モデレーター・VIP を除外
settings-row-moderated-channels = モデレーター権限のあるチャンネル
settings-desc-optional-streamnook-native-chat-highlights-3d71 = StreamNook独自のチャットハイライトと、バックグラウンドでのメンバー通知(任意)です。
# Tier means a StreamNook badge rank (Ethereal, Mythic), not a subscription tier.
settings-row-tier-highlights = ランク別ハイライト
settings-desc-adds-a-subtle-colored-edge-9b11 = チャットで、StreamNookバッジのエーテル(#1)とミシック(#2〜#10)の所持者に、控えめな色付きの縁とにじみを加えます。点滅や音はありません。
settings-row-streamnook-user-alerts = StreamNookユーザーの通知
# The notification style: a banner at the top of the screen.
settings-opt-banner = バナー
settings-opt-banner-sound = バナー + サウンド
settings-desc-alerts-you-when-another-streamnook-6cf2 = バックグラウンドで開いているチャンネルで、ほかのStreamNookメンバーがチャットしたときに通知します。そのままそのチャットへ移動できます。
settings-desc-adds-invisible-characters-to-a-56fd = 直前と同じ文章に不可視文字を加えて、Twitch に重複メッセージとして破棄されないようにします。
settings-desc-twitch-drops-a-message-identical-57c3 = Twitch は30秒以内に直前と完全一致するメッセージを送ると破棄します。オフにすると /spam は入力通りの文字を送り、連投が破棄される場合があります。
settings-desc-the-images-tab-in-the-7a7d = エモートメニュー内に画像を選んで送信できる「画像」タブを表示します。
settings-row-show-gains = 獲得を表示
settings-row-hide-bits-balance = ビッツの残高を非表示
settings-row-history-opacity = 履歴の不透明度
settings-row-message-batching = メッセージのまとめ表示
settings-row-message-batching-instant-every-frame = メッセージのまとめ表示: 即時(毎フレーム)
ios-chat-settings-panel-confetti-no-landing = 0秒(落ちない)
ios-chat-settings-panel-name-separator = 名前の区切り
ios-chat-settings-panel-mention-pin-length = メンションをピン留めしておく時間
ios-chat-settings-panel-emote-spacing = エモートの間隔
ios-chat-settings-panel-scrollback-label = チャット履歴
ios-chat-settings-panel-highlight-style = ハイライトのスタイル
ios-chat-settings-panel-mention-color = メンションの色
ios-chat-settings-panel-send-test-image = テスト画像を送信
ios-chat-settings-panel-test-worked = 成功しました。ホストの応答:
# The largest file an image host accepts, in megabytes.
ios-chat-settings-panel-upload-limit = 最大 { $mb } MB
ios-chat-settings-panel-upload-failed = アップロードに失敗しました
ios-chat-settings-sheet-title = チャット設定
ios-chat-background-strength-faint = このテーマでは薄め
ios-smiley-style-other-smileys = その他のスマイリー
ios-smiley-style-opens-prime = { $name }、Twitch Primeを開きます
ios-smiley-style-row-cannot-open = ブラウザを開けませんでした。
ios-smiley-style-row-change-failed = Twitchがスマイリーのスタイルを変更しませんでした。しばらくしてからもう一度お試しください。
ios-smiley-style-row-faces = 顔文字: { $faces }
ios-chat-previews-best-play = うん、今夜のベストプレイ
ios-chat-previews-did-anyone = 今の見た人いる?
ios-chat-previews-clutch-is-at = クラッチはここ
ios-chat-previews-picture-twitch = Twitchの画像
ios-chat-previews-picture-seventv = 7TVの画像
ios-chat-previews-followers-only-chat = フォロワー限定チャット
ios-chat-previews-gift-line = { $gifter } さんが { $recipient } さんにサブスクをギフトしました!
ios-chat-settings-panel-scrollback =
    { $count ->
       *[other] チャット履歴: { $count }件
    }
ios-chat-settings-panel-font-weight = 文字の太さ

# iPhone settings: chat lists (links, hidden messages, highlights, commands, nicknames) and chat profiles
settings-row-trusted-sites = 信頼するサイト
settings-row-patterns = パターン
settings-row-ring-fill = リングの塗りつぶし
settings-row-glint = きらめき
settings-section-event-highlights = イベントハイライト
settings-desc-streamnook-fetches-the-page-from-6969 = カードを作るため、StreamNook があなたのスマートフォンからページを取得します。そのため、サイト側にはあなたの訪問として記録されます。カードが表示されるのは信頼するサイトだけです。主要なサイトは最初から信頼されています。追加する場合は「信頼するサイト」で登録してください。
settings-desc-highlight-messages-from-certain-kinds-3cdc = 特定の種類の視聴者からのメッセージを強調表示します。フレーズハイライトと併用でき、メンションや返信の点滅には影響しません。
settings-desc-style-is-a-tinted-wash-8125 = 「スタイル」は、左にバーが付く薄塗り、行全体を暗めに塗りつぶす表示、メッセージを囲むリングから選べます。「リングの塗りつぶし」はリングの内側に同じ色の淡い塗りを加えます。「きらめき」は行が現れたときの短い強調(シマー、パルス、縁に走る光)で、「ループ」で繰り返します。
ios-chat-list-settings-add-word = 語句を追加
ios-chat-list-settings-link-style = リンクの表示形式
ios-chat-list-settings-stop-trusting = { $host } を信頼しない
ios-chat-list-settings-username-to-hide = 非表示にするユーザー名
ios-chat-list-settings-type-username = ユーザー名を入力
ios-chat-list-settings-unhide = { $name } の非表示を解除
ios-chat-list-settings-unhide-in = { $channel } で { $name } の非表示を解除
ios-chat-list-settings-default-patterns = 初期設定を使用中: ! で始まるものすべて
ios-chat-list-settings-filter-exact = 完全一致
ios-chat-list-settings-filter-prefix = 前方一致
ios-chat-list-settings-add-phrase = フレーズを追加
ios-chat-list-settings-disable-phrase = フレーズを無効にする
ios-chat-list-settings-enable-phrase = フレーズを有効にする
ios-chat-list-settings-phrase-to-hide = 非表示にする語句
ios-chat-list-settings-phrase = 語句
ios-chat-list-settings-case-sensitive = 大文字と小文字を区別
ios-chat-list-settings-whole-words = 単語全体のみ一致
ios-chat-list-settings-treat-regex = 正規表現として扱う
ios-chat-list-settings-remove-phrase = フレーズを削除
ios-chat-list-settings-delete-phrase = フレーズを削除
ios-chat-list-settings-chip-word = 単語
ios-chat-list-settings-no-phrases = ハイライトするフレーズはまだありません。
ios-chat-list-settings-add-first-phrase = 最初のフレーズを追加
ios-chat-list-settings-add-another-phrase = フレーズをさらに追加
ios-chat-list-settings-first-time-glint = 初見チャットのきらめき
ios-chat-list-settings-no-users = ハイライトするユーザーはまだいません。
ios-chat-list-settings-add-first-user = 最初のユーザーを追加
ios-chat-list-settings-disable-user = ユーザーのハイライトを無効にする
ios-chat-list-settings-enable-user = ユーザーのハイライトを有効にする
ios-chat-list-settings-delete-user = ユーザーのハイライトを削除
ios-chat-list-settings-add-another-user = ユーザーをさらに追加
ios-chat-list-settings-hide-reference = リファレンスを隠す
ios-chat-list-settings-show-reference = リファレンスを表示
ios-chat-list-settings-commands-intro = 独自のコマンドを作れます。トリガーが「lurk」、テキストが「ROMります、すぐ戻ります」なら、/lurk と入力するとそのテキストが代わりに送信されます。
ios-chat-list-settings-no-commands = カスタムコマンドはまだありません。
ios-chat-list-settings-add-first-command = 最初のコマンドを追加
ios-chat-list-settings-add-another-command = コマンドをさらに追加
ios-chat-list-settings-disable-command = コマンドを無効にする
ios-chat-list-settings-enable-command = コマンドを有効にする
ios-chat-list-settings-delete-command = コマンドを削除
ios-chat-list-settings-trigger = トリガー
ios-chat-list-settings-message-it-sends = 送信するメッセージ
ios-chat-list-settings-expansion-placeholder = このコマンドがチャットに送る内容。{ $one }、{ $two }、{ $all }、{ $user }、{ $channel } が使えます。
ios-chat-list-settings-description-optional = 説明(任意)
ios-chat-list-settings-description-placeholder = 選択画面でコマンドの横に表示されます
ios-chat-list-settings-require-slash = 先頭の / を必須にする
ios-chat-list-settings-match-suffix = メッセージの末尾でも反応する
ios-chat-list-settings-duplicate-command = 別のコマンドがすでに「/{ $trigger }」を使っています。最初のものだけが実行されます。
ios-chat-list-settings-ref-words-title = 入力された単語
ios-chat-list-settings-ref-words-numbered = コマンドの後に入力された語は番号で呼び出せます。「so」コマンドを作り、誰かが /so jane いいね 最高 と入力すると、{ $one } は jane、{ $two } は いいね、{ $three } は 最高 になります。
ios-chat-list-settings-ref-words-onward = ある単語以降すべてを使うには { $twoPlus }(いいね 最高)か { $all }(jane いいね 最高、{ $onePlus } と同じ)を使います。
ios-chat-list-settings-ref-auto-title = 自動で入る情報
ios-chat-list-settings-ref-auto-intro = 自動的に置き換えられます。入力は不要です。
ios-chat-list-settings-ref-user = { $token }  あなたの表示名
ios-chat-list-settings-ref-user-id = { $token }  あなたの数値の Twitch ID
ios-chat-list-settings-ref-channel = { $token }  視聴中のチャンネル
ios-chat-list-settings-ref-channel-id = { $token }  そのチャンネルの数値の Twitch ID
ios-chat-list-settings-ref-stream-title = { $token }  配信者が付けたタイトル
ios-chat-list-settings-ref-stream-game = { $token }  配信者のカテゴリー
ios-chat-list-settings-ref-stream-uptime = { $token }  配信を始めてからの経過時間(例: 2h 14m)
ios-chat-list-settings-ref-stream-offline = チャンネルがオフラインのとき、配信に関するものは空になります。
ios-chat-list-settings-ref-literal-title = { $open } または { $close } をそのまま送る
ios-chat-list-settings-ref-literal-body = 2つ重ねます。{ $openTwice } は { $open } を1つ、{ $closeTwice } は { $close } を1つ送ります。
ios-chat-list-settings-ref-examples-title = 例
ios-chat-list-settings-ref-example-so = トリガー so、送信内容 @{ $one } さんを紹介します、twitch.tv/{ $one } でフォローしてね。/so jane と入力すると「@jane さんを紹介します、twitch.tv/jane でフォローしてね」が送られます。
ios-chat-list-settings-ref-example-title = トリガー title、送信内容 { $title }({ $game } をプレイ中、配信時間 { $uptime })。/title と入力すると、現在のタイトル、ゲーム、配信時間が送信されます。トリガーの後に単語は不要です。
ios-chat-list-settings-ref-example-day = トリガー day、送信内容「{ $onePlus }な一日を！」。/day とても素敵 と入力すると「とても素敵な一日を！」が送信されます。
ios-chat-list-settings-ref-checkboxes-title = 各コマンドの2つのチェックボックス
ios-chat-list-settings-ref-checkbox-slash = 「先頭の / を必須にする」は初期状態でオンです。オフにすると、スラッシュなしの通常のメッセージでもトリガーが反応します。トリガーが lurk でオフの場合、lurk と入力するだけでメッセージが送信されます。
ios-chat-list-settings-ref-checkbox-suffix = 「メッセージの末尾でも反応する」をオンにすると、トリガーがメッセージの最後の単語のときにも実行されます。話の締めに決め台詞のショートカットを使いたいときに便利です。
ios-chat-list-settings-no-overrides = カスタム設定はまだありません。チャットでユーザー名をタップしてプロフィールカードを開き、ニックネームを設定してください。
ios-chat-list-settings-no-nickname = (ニックネームなし)
ios-chat-list-settings-clear-override = { $name } の設定を解除
ios-chat-profiles-settings-base-settings = 基本のチャット設定
ios-chat-profiles-settings-edit-overrides = 上書きを編集
ios-chat-profiles-settings-options-for = { $name } のオプション
ios-chat-profiles-settings-custom-profile = カスタムプロファイル
ios-chat-profiles-settings-copy-name = { $name } のコピー
ios-chat-profiles-settings-profile-name = プロファイル名
ios-chat-profiles-settings-accent = アクセント
ios-chat-profiles-settings-color-named = カラー { $color }
ios-chat-profiles-settings-platform-badges = プラットフォームバッジ
ios-chat-profiles-settings-animate-emotes = エモートをアニメーション
ios-chat-profiles-settings-hover = ホバー時
ios-chat-profiles-settings-highlight-style = ハイライトの種類
ios-chat-profiles-settings-appearance-overrides = 外観の上書き
ios-chat-profiles-settings-behavior-overrides = 動作の上書き
ios-chat-profiles-settings-mod-notices = モデレーター通知
ios-chat-profiles-settings-override-hidden-events = 非表示イベントを上書き
ios-chat-profiles-settings-chat-events = チャットイベント
ios-chat-profiles-settings-events-hide-hint = このプロファイルの使用中に隠したいイベントの種類をオフにします。
ios-chat-profiles-settings-events-inherit-hint = 基本設定で非表示にしたチャットイベントを引き継ぎます。
ios-chat-profiles-settings-global-bots = 「非表示メッセージ」で「ボットを非表示」が全体でオンになっているため、プロファイルを適用する前にボットはすでに除外されています。
ios-chat-profiles-settings-global-commands = 「非表示メッセージ」で「コマンドを非表示」が全体でオンになっているため、プロファイルを適用する前にコマンドはすでに除外されています。
ios-chat-profiles-settings-inherit-none = 継承(なし)
ios-chat-profiles-settings-view-filters = 表示フィルター
ios-chat-profiles-settings-filters-footer = プロファイルのフィルターは自分の画面でメッセージを隠すだけです。「デフォルト」に戻すと再び表示されます。
ios-chat-profiles-settings-reset-builtin = 内蔵の初期設定に戻す
ios-chat-profiles-summary-text-px = 文字 { $px }px
ios-chat-profiles-summary-spacing-px = 間隔 { $px }px
ios-chat-profiles-summary-no-timestamps = タイムスタンプなし
ios-chat-profiles-summary-hide-badges = バッジを非表示
ios-chat-profiles-summary-show-badges = バッジを表示
ios-chat-profiles-summary-label-repeats = 連投にラベル表示
ios-chat-profiles-summary-no-repeat-collapse = 連投を折りたたまない
ios-chat-profiles-summary-hide-deleted = 削除分を非表示
ios-chat-profiles-summary-strikethrough-deleted = 削除分を取り消し線
ios-chat-profiles-summary-deleted-style = 削除分: { $style }
ios-chat-profiles-summary-still-emotes = 静止エモート
ios-chat-profiles-summary-hover-emotes = ホバー時エモート
ios-chat-profiles-summary-no-hype-train = ハイプトレインなし
ios-chat-profiles-summary-mod-notices = モデレーター通知
ios-chat-profiles-summary-hide-mod-notices = モデレーター通知を非表示
ios-chat-profiles-summary-mod-buttons = モデレーターボタン
ios-chat-profiles-summary-mute-pings = 通知音をミュート
ios-chat-profiles-summary-highlights-style = ハイライト: { $style }
ios-chat-profiles-summary-filter = フィルター: { $preset }
ios-chat-profiles-summary-matches-base = 基本設定と同じ
ios-chat-profiles-builtin-watching = 視聴
ios-chat-profiles-builtin-streaming = 配信
ios-chat-profiles-builtin-modding = モデレート
ios-chat-profiles-builtin-fast = 高速チャット

# iPhone Settings: Ad-free, Notifications, Cache, Support, Moderation, Changed and Backup
settings-desc-routes-the-playlist-through-a-1c74 = プレイリストを公開リレー経由にし、プレーヤーに届く前に広告セグメントを取り除きます。
settings-row-streamers-message = 配信者のメッセージ
settings-row-which-channels = 対象チャンネル
settings-desc-streamnooks-server-watches-chat-in-7e16 = StreamNook のサーバーが、フォロー中のチャンネルのチャットであなたの名前や返信を監視し、一致したものを7日間保存します。
settings-desc-keeps-emotes-and-badges-on-ac69 = エモートとバッジをこの iPhone に保存し、チャンネルをほぼ即座に表示します。
settings-section-emote-prefetch = エモートの先読み
ios-settings-kit-shown = 表示中
ios-lock-screen-check-lock-screen-title = アラートがロック画面に表示されません
ios-lock-screen-check-lock-screen-body = StreamNook のロック画面表示がオフのため、iPhone のロック中はライブ開始のアラートが表示されません。「通知」でロック画面をオンにしてください。
ios-lock-screen-check-summary-on-title = StreamNook は時刻指定要約に含まれています
ios-lock-screen-check-summary-on-body = ライブ開始のアラートはこれまでどおりすぐに届きます。そのほかのアラートは次の要約まで待つことがあります。
ios-lock-screen-check-summary-held-title = アラートが要約まで待たされます
ios-lock-screen-check-summary-held-body = StreamNook は時刻指定要約に含まれているため、ライブ開始のアラートが配信開始からかなり遅れて届くことがあります。リアルタイムで受け取るには「即時配信」を選んでください。
ios-lock-screen-check-time-sensitive-title = 集中モードがライブ開始のアラートを止めています
ios-lock-screen-check-time-sensitive-body = StreamNook の「時間通知」がオフのため、睡眠、おやすみモードなどの集中モードがライブ開始のアラートを止めます。届くようにするにはオンにしてください。
ios-lock-screen-check-previews-unlock-title = ロックを解除するまで、誰がライブを始めたか表示されません
ios-lock-screen-check-previews-unlock-body = 「プレビューを表示」が「ロックされていないとき」になっているため、ロック中の iPhone ではライブ開始が「{ $preview }」と表示されます。アラートは届きます。ロック画面で内容を読むには、「プレビューを表示」を「常に」にしてください。
ios-lock-screen-check-previews-never-title = 誰がライブを始めたか表示されません
ios-lock-screen-check-previews-never-body = 「プレビューを表示」が「しない」になっているため、ライブ開始は常に「{ $preview }」と表示されます。アラートは届きます。ロック画面で内容を読むには、「プレビューを表示」を「常に」にしてください。
ios-lock-screen-check-banners-title = iPhone の使用中はバナーが表示されません
ios-lock-screen-check-banners-body = StreamNook のバナーがオフのため、iPhone のロック解除中はアラートが通知センターにだけ届きます。
ios-lock-screen-check-hidden-live = フォロー中のチャンネルがライブ中です
ios-lock-screen-check-hidden-mentions = 誰かがあなたにメンションまたは返信しました
ios-lock-screen-check-hidden-whispers = 誰かからウィスパーが届きました
ios-live-alert-text-intro-all = フォロー中のすべてのチャンネルをアラートします。通知が不要なものはオフにしてください。
ios-live-alert-text-everything = フォロー中のすべて
ios-live-alert-text-everything-except = フォロー中のすべて({ $count } 件を除く)
ios-live-alert-text-muted-count =
    { $count ->
       *[other] { $count } 件のチャンネルをミュート中
    }
ios-live-alert-text-intro-except = フォロー中のすべてのチャンネルをアラートします({ $count } 件を除く)。
ios-live-alert-text-intro-muted =
    { $count ->
       *[other] { $count } 件のチャンネルがミュートされています。
    }
ios-live-alert-text-copy-muted =
    { $count ->
       *[other] Twitch のベルがオフの { $count } 件のチャンネルをミュートしました。
    }
ios-live-alert-text-copy-muted-truncated =
    { $count ->
       *[other] Twitch のベルがオフの { $count } 件のチャンネルをミュートしました。確認したのは最初の2,000件のフォローのみです。
    }
ios-live-alert-text-copy-nothing = コピーする新しい項目はありません。Twitch のベルがオフのチャンネルはすべてミュート済みです。
ios-live-alert-text-copy-nothing-truncated = コピーする新しい項目はありません。Twitch のベルがオフのチャンネルはすべてミュート済みです。確認したのは最初の2,000件のフォローのみです。
ios-live-alert-text-error-signed-out = ベル設定をコピーするには Twitch にサインインしてください。
ios-live-alert-text-error-wrong-account = ここでは Twitch が別のアカウントでサインインされています。ベル設定をコピーするには元のアカウントに戻してください。
ios-live-alert-text-error-busy = すでにベル設定をコピー中です。
ios-live-alert-text-error-stale = このコピーはもう元に戻せません。
ios-live-alert-text-error-save-failed = 保存できませんでした。もう一度お試しください。
ios-live-alert-text-error-twitch = Twitch から応答がありません。しばらくしてからもう一度お試しください。
ios-live-alert-text-undo-done =
    { $count ->
       *[other] { $count } 件のチャンネルのアラートをオンに戻しました。
    }
ios-live-alert-text-undo-nothing = 元に戻すものはありません。
ios-service-panels-ad-free-note-latency = これがオンの間は低遅延はオフのままです。どちらもプレーヤーが読むプレイリストを作ろうとするため、同時には使えません。
ios-service-panels-relays-hide = リレーの一覧を隠す
ios-service-panels-relays-show = リレーの一覧を表示
ios-service-panels-relays-empty-note = 空のままにすると同梱のリストを使います。配信ごとに競わせ、最初に応答したリレーが採用されます。特定のリレーを自分で運用している、または信頼している場合のみ、アドレスを1行に1つずつ入力してください。
ios-service-panels-relays-own-note = 自分のリストだけを使います。どれも応答しない場合は、同梱のリレーに切り替えず、広告つきで Twitch から直接再生されます。
ios-service-panels-ad-free-direct = ダイレクト
ios-service-panels-ad-free-direct-detail = どのリレーからも応答がなかったため、Twitch から直接届く配信です。広告が表示されることがあります。
ios-service-panels-ad-free-turbo = Turbo
ios-service-panels-ad-free-turbo-detail = Turbo の登録によりこの配信はすでに広告なしで届くため、リレーは使いません。
ios-service-panels-ad-free-subscribed = サブスク中
ios-service-panels-ad-free-subscribed-detail = このチャンネルのサブスクによりすでに広告なしで届くため、リレーは使いません。
ios-service-panels-ad-free-relay = リレー
ios-service-panels-ad-free-relay-region = リレー({ $region })
ios-service-panels-ad-free-relay-detail = プレイリストは公開リレー経由で届き、広告セグメントは取り除かれています。
ios-service-panels-ad-free-served = この配信は広告なしで届いています。
ios-service-panels-ad-free-not-playing = 再生していません
ios-service-panels-ad-free-start-stream = 配信を開始すると、どのように届いているかが表示されます。
ios-service-panels-notifications-off = プッシュ通知とアラートはオフです。
ios-service-panels-test-notification = テスト通知を送信
ios-service-panels-system-notifications-body = StreamNook はこの iPhone に通知を送信できます。
ios-service-panels-sounds-banners = iPhone の設定でサウンドとバナーを変更
ios-service-panels-open-iphone-settings = iPhone の設定を開く
ios-service-panels-not-allowed-title = 通知がまだ許可されていません
ios-service-panels-not-allowed-ask = 下のアラートを受け取れるように、通知を許可してください。
ios-service-panels-not-allowed-denied = iPhone は再度確認しません。設定で StreamNook の通知をオンにしてください。
ios-service-panels-allow-notifications = 通知を許可
ios-service-panels-notifications-working = 通知は正常に動作しています。
ios-service-panels-alerts-turn-off = { $name } のアラートをオフにする
ios-service-panels-alerts-turn-on = { $name } のアラートをオンにする
ios-service-panels-channels-truncated = フォロー中の最初の2000チャンネルを表示しています。検索の対象はこの範囲のみです。
ios-service-panels-currently-cached = 現在のキャッシュ: { $info }
ios-service-panels-cache-count-emotes =
    { $count ->
       *[other] エモート { $count } 件
    }
ios-service-panels-cache-count-badges =
    { $count ->
       *[other] バッジ { $count } 件
    }
ios-service-panels-cache-count-third-party-badges =
    { $count ->
       *[other] サードパーティバッジ { $count } 件
    }
ios-service-panels-cache-count-cosmetics =
    { $count ->
       *[other] コスメ { $count } 件
    }
ios-service-panels-community = コミュニティ
ios-service-panels-read-it = 読む
ios-service-panels-join-community = コミュニティに参加
ios-service-panels-join-community-detail = サポートを受けたり、機能をリクエストしたり、アップデート情報を知ったり、ほかの StreamNook ユーザーと交流したりできます。
ios-service-panels-online = オンライン { $count }
ios-service-panels-members = メンバー { $count }
ios-service-panels-join-discord = Discord に参加
ios-service-panels-nothing-logged = まだ何も記録されていません。
ios-service-panels-logs-failed = ログを取得できませんでした。もう一度お試しください。
ios-service-panels-streamnook-for = { $platform } 版 StreamNook
ios-service-panels-opens-downloads = streamnook.app/downloads を開きます
ios-moderation-settings-custom-length-title = カスタム時間
ios-moderation-settings-step-on = { $title }、オン
ios-moderation-settings-step-off = { $title }、オフ
ios-moderation-settings-timeout-length-value = タイムアウト時間 { $n }: { $length }
ios-moderation-settings-label-placeholder = ラベル(例: ネタバレ)
ios-moderation-settings-reason-warn = 理由(空の場合は毎回確認)
ios-moderation-settings-reason-optional = 理由(任意)
ios-settings-directory-changed-intro = 初期状態から変更したすべての設定です。矢印で元に戻せます。行をタップするとそのページが開きます。
ios-settings-directory-changed-failed = 変更した設定を読み込めませんでした。
ios-settings-directory-all-default = すべての設定が初期値です。
ios-settings-directory-reset-row = { $title } を初期値に戻す
ios-settings-directory-first-copy = 最初のコピーは、次に設定が変更されたときに保存されます。
ios-settings-directory-restored = 復元しました。設定がこの日の内容になりました。
ios-settings-directory-replace-current = 現在の設定を置き換え
ios-settings-directory-export-settings = 設定を書き出す
ios-settings-directory-import-file = ファイルを読み込む
ios-settings-directory-yesterday = 昨日
ios-settings-directory-export-failed = 設定を書き出せませんでした: { $error }
ios-settings-directory-imported = { $name } を読み込みました。

# iPhone Settings: player, theme, chat translation
settings-desc-when-the-channel-you-are-da3d = 視聴中のチャンネルがオフラインになったとき、別の配信中チャンネルを選んで自動再生します。
settings-desc-destination-same-category-picks-the-6653 = 移動先: 「同じカテゴリー」は同じゲーム・カテゴリーで最も視聴者の多い配信、「フォロー中の配信」は配信中のフォローチャンネルから選びます。「通知」は切り替え時に新しいチャンネル名をトースト表示します。
settings-desc-when-the-streamer-raids-another-90f7 = 配信者が別チャンネルへレイドしたとき、StreamNook も自動で移動します（サインインが必要です）。
settings-desc-when-the-stream-you-are-5cee = 視聴中の配信が終了しても別チャンネルへ移動せず、そのチャンネルのチャットに留まります。
settings-desc-how-streamnook-fetches-the-stream-f453 = Twitch から配信を取得する方法と、開始が遅いチャンネルでの待機設定です。
settings-desc-how-long-streamnook-keeps-trying-35ef = StreamNook が諦めるまで配信の読み込みを試行し続ける時間です。配信が始まったばかりのチャンネルを開く際に役立ちます。
settings-desc-how-long-to-wait-between-a7d4 = 配信がまだ始まっていないときの試行間の待機時間です（0 で1回のみ試行）。
settings-desc-a-stream-starts-playing-as-dbe9 = 配信を開くと再生ボタンを押さずにすぐ再生が始まります。
settings-desc-where-a-paused-live-stream-e6d0 = 一時停止したライブ配信を再開する位置を選びます。「一時停止した位置」はその場から続き、「ライブ最新へ移動」はすぐリアルタイムに追いつきます。
settings-desc-where-you-paused-a-stream-66e5 = 「一時停止した位置」でも約30秒以上止めていた場合は配信が進んでいるため最新へ移動します。「ライブ最新へ移動」は短い一時停止でもすぐライブに戻ります。VOD は常に一時停止した位置から再開します。
settings-desc-leaving-the-app-while-a-0920 = 配信再生中にアプリを離れると、映像を小さなフローティングウィンドウで再生し続けます。
settings-desc-off-the-stream-goes-straight-2f22 = オフにするとそのままバックグラウンド再生に移行するか、バックグラウンド再生もオフの場合は一時停止します。
settings-desc-on-its-side-the-stream-efd6 = 横画面で細長い端末に合わせるため、上下を少しトリミングして映像を画面いっぱいに広げます。映像のピンチ操作でも切り替えられます。
settings-desc-on-its-side-swipe-up-731e = 横画面で映像の左側を上下スワイプすると明るさ、右側で音量を調整できます。オフにするとスワイプで誤変更しません。
settings-desc-every-stream-opens-silent-until-5f24 = すべての配信を無音状態で開き、ミュート解除するまで音を出さないようにします。
settings-desc-the-volume-every-stream-opens-b555 = 手動で調整する前の、すべての配信の初期音量です。
settings-desc-rides-as-close-to-live-96ab = 対応チャンネルで Twitch 公式サイトと同等の低遅延再生を行います。初期設定でオンです。
settings-desc-off-falls-back-to-the-e9cf = オフにすると余裕のある通常セグメント再生に切り替わります。映像がカクついたり再生できないときはまずこれをオフにしてみてください。
settings-desc-follows-your-device-language-until-b996 = 選ぶまで端末の言語に従います。
settings-desc-leave-the-app-or-lock-3d96 = アプリを離れても端末をロックしても音声の再生を続け、操作はロック画面から行えます。
settings-desc-leaving-the-app-floats-the-655f = アプリを離れると映像がピクチャーインピクチャーで浮かびます。ウィンドウを閉じても端末をロックしても音声の再生を続け、操作はロック画面から行えます。
settings-desc-leaving-the-app-floats-the-f592 = アプリを離れると映像がピクチャーインピクチャーで浮かびます。ウィンドウを閉じると配信は終了し、端末をロックすると一時停止します。
settings-desc-every-stream-opens-at-this-ae2b = すべての配信がこの画質で開きます。プレーヤーの操作からいつでも変更できます。
settings-desc-how-close-to-live-the-80b7 = プレーヤーがライブにどれだけ近い位置で再生するかを設定します。
settings-desc-reopen-the-stream-to-apply-71c7 = 変更を反映するには、配信を開き直してください。「自動」は、低遅延エンジンが対応するチャンネルでは1.5秒、それ以外の低遅延配信では3.0秒、通常遅延の配信では5.0秒遅れで再生します。数値を指定すると3つすべてを上書きします。遅延を最小に近づけるほど、安定した接続が必要です。
settings-row-destination = 移動先
settings-row-notice = 通知
settings-row-device-sync = デバイス同期
settings-section-streaming = ストリーミング
settings-opt-auto-source = 自動（ソース）
ios-player-panel-intro = 音量・画質・再生速度などの主なプレーヤー操作は、動画プレーヤーから直接行えます。ここでは高度なストリーミング動作を設定します。
ios-player-panel-quality-label = 既定の配信画質
ios-player-panel-latency = 遅延
ios-player-panel-languages-device-note = 端末の言語で表示しています。言語を選ぶと、お好みの言語に変更できます。
ios-player-panel-languages-none-note = 何も選ばないと、端末の言語に戻ります。
settings-section-chat-translation = チャット翻訳
settings-desc-read-chat-in-your-language-053e = チャットを自分の言語で読めます。エモート、メンション、リンクはそのままです。
settings-row-translate-into = 翻訳先
settings-row-translate-every-chat = すべてのチャットを翻訳
settings-desc-off-until-you-want-it-f8c1 = 必要になるまではオフです。1つのチャットだけ翻訳するには、そのチャットのメニューの「このチャットを翻訳」を使ってください。
settings-row-translate-from = 翻訳元
settings-opt-every-language = すべての言語
settings-opt-only-some = 一部のみ
settings-opt-all-except = 指定以外すべて
settings-row-show-translate-on-messages = メッセージに「翻訳」を表示
settings-desc-adds-translate-to-each-message-5b65 = 各メッセージに「翻訳」を追加します。1件だけ翻訳したいときに便利です。
settings-row-languages-on-this-device = このデバイス内の言語
settings-desc-everything-is-translated-on-this-2a5f = 翻訳はすべてこのデバイス内で行われ、外部には送信されません。言語は初めて必要になったときにダウンロードされます。事前にここで追加することもできます。
ios-chat-translation-settings-target-detail = チャットを読む言語です。
ios-chat-translation-settings-target-detail-device = チャットを読む言語です。このデバイスでは{ $language }です。
ios-chat-translation-settings-from-every = 翻訳するチャットでは、あなたの言語以外のメッセージがすべて翻訳されます。
ios-chat-translation-settings-from-only = 翻訳するチャットでは、ここで追加した言語のメッセージだけが翻訳されます。
ios-chat-translation-settings-from-except = すでに読める言語を指定します。翻訳するチャットでも、それらの言語はそのままです。
ios-chat-translation-settings-chats-turned-on = オンにしたチャット
ios-chat-translation-settings-stop-translating = { $name }の翻訳を停止
ios-chat-translation-settings-take-out = { $name }を外す
ios-chat-translation-settings-add-language = 言語を追加
ios-chat-translation-settings-couldnt-get = { $name }を取得できませんでした。
ios-chat-translation-settings-couldnt-stop-chat = そのチャットの翻訳を停止できませんでした。
ios-chat-translation-settings-downloading = ダウンロード中: { $percent }%
ios-chat-translation-settings-download-again = { $name }をもう一度ダウンロード
ios-chat-translation-settings-stop-downloading = { $name }のダウンロードを停止
ios-chat-translation-settings-remove = { $name }を削除
ios-chat-translation-settings-couldnt-stop = { $name }を停止できませんでした。
ios-chat-translation-settings-couldnt-remove = { $name }を削除できませんでした。
ios-chat-translation-settings-search-languages = 言語を検索
ios-chat-translation-settings-loading-languages = 言語を読み込み中
ios-chat-translation-settings-no-match = 一致する言語がありません。
ios-chat-translation-translating = 翻訳中
ios-chat-translation-already-in = すでに{ $language }です
ios-chat-translation-showing-original = 原文を表示中
ios-chat-translation-translated-from = { $language }から翻訳
ios-chat-translation-blended-chat = 統合チャット
ios-chat-translation-your-language = あなたの言語
ios-chat-translation-language-auto = このデバイスと同じ
ios-chat-translation-language-en = 英語
ios-chat-translation-language-es = スペイン語
ios-chat-translation-language-fr = フランス語
ios-chat-translation-language-de = ドイツ語
ios-chat-translation-language-pt = ポルトガル語
ios-chat-translation-language-it = イタリア語
ios-chat-translation-language-ja = 日本語
ios-chat-translation-language-ko = 韓国語
ios-chat-translation-language-zh-cn = 中国語（簡体字）
ios-chat-translation-language-zh-tw = 中国語（繁体字）
ios-chat-translation-language-ru = ロシア語
ios-chat-translation-language-ar = アラビア語
ios-chat-translation-language-hi = ヒンディー語
ios-chat-translation-language-tr = トルコ語
ios-chat-translation-language-pl = ポーランド語
ios-chat-translation-language-nl = オランダ語
ios-chat-translation-language-sv = スウェーデン語
ios-chat-translation-language-th = タイ語
ios-chat-translation-language-vi = ベトナム語
ios-chat-translation-language-id = インドネシア語
ios-chat-translation-language-uk = ウクライナ語
ios-translation-languages-getting = { $name }を取得中 { $percent }%
ios-translation-languages-size = { $megabytes } MB
ios-translation-languages-this-language = この言語
ios-translation-languages-unknown-short = 言語を判別できません
ios-translation-languages-unknown-full = このメッセージは短すぎて、言語を判別できません。
ios-translation-languages-unsupported-short = { $language }は未対応
ios-translation-languages-unsupported-full = StreamNookはまだ{ $language }を翻訳できません。
ios-translation-languages-couldnt-get = { $language }を取得できませんでした
ios-translation-languages-offline-full = { $language }をダウンロードできませんでした。接続を確認して、もう一度お試しください。
ios-translation-languages-disk-full-short = 空き容量がありません
ios-translation-languages-disk-full-full = このデバイスには{ $language }を保存する空き容量が足りません。容量を空けてから、もう一度お試しください。
ios-translation-languages-disk-refused-short = { $language }を保存できませんでした
ios-translation-languages-disk-refused-full = { $language }をこのデバイスに保存できませんでした。もう一度お試しください。
ios-translation-languages-bad-file-full = { $language }が正しくダウンロードされませんでした。もう一度お試しください。
ios-translation-languages-engine-short = 翻訳できませんでした
ios-translation-languages-engine-full = このメッセージを翻訳できませんでした。もう一度お試しください。
ios-theme-panel-custom-created = カスタムテーマを{ $date }に作成
ios-theme-panel-font-serif = セリフ
ios-theme-panel-font-placeholder = 例: Poppins
ios-theme-panel-font-name-label = カスタムフォント名
ios-theme-panel-font-help = fonts.google.com の無料フォントなら何でも使えます。正確な名前を入力してください。一度読み込むと、この端末に保存されます。
ios-theme-panel-font-loading = { $family }を読み込み中…
ios-theme-panel-font-not-found = { $family }という名前のGoogleフォントはありません
ios-theme-panel-font-unreachable = Google Fontsに接続できませんでした。オンラインになってからもう一度お試しください。
ios-theme-panel-custom-color = カスタムカラー

# iPhone chat sheets: manage channel, chat menu, moderation, closet and badges
ios-manage-channel-read-failed = チャンネルを読み込めませんでした。下に引いてもう一度お試しください。
ios-manage-channel-action-failed = 実行できませんでした
ios-manage-channel-shield-turn-on = シールドモードをオンにする
ios-manage-channel-shield-message = Twitchのシールドモードは、チャットを消去してチャットモードを厳しくできます。
ios-manage-channel-stream = 配信
ios-manage-channel-poll-end = 終了
ios-manage-channel-prediction-locked = 予想は締め切られました
ios-manage-channel-prediction-lock = 締め切る
ios-manage-channel-outcome-won = { $title }の勝ち
ios-manage-channel-prediction-refund = 返金
ios-manage-channel-title-placeholder = 何を配信していますか?
ios-manage-channel-title = タイトル
ios-manage-channel-pick-category = カテゴリーを選ぶ
ios-manage-channel-remove-tag = { $tag }を削除
ios-manage-channel-add-tag = タグを追加
ios-manage-channel-your-title = あなたのタイトル
ios-manage-channel-what-viewers-see = 視聴者に表示される内容
ios-manage-channel-stream-info = 配信情報
ios-manage-channel-search-categories = カテゴリーを検索
ios-manage-channel-prediction-placeholder = この試合は勝てる?
ios-manage-channel-poll-placeholder = 次は何をプレイする?
ios-manage-channel-question = 質問
ios-manage-channel-option = 選択肢{ $number }
ios-manage-channel-add-outcome = 結果を追加
ios-manage-channel-add-choice = 選択肢を追加
ios-manage-channel-outcomes = 結果
ios-manage-channel-choices = 選択肢
ios-manage-channel-open-for = 受付時間
ios-manage-channel-runs-for = 実施時間
ios-manage-channel-extra-votes = チャンネルポイントで追加投票
ios-manage-channel-use-recent = 最近のものを使う
ios-manage-channel-start-prediction = 予想を開始
ios-manage-channel-start-poll = 投票を開始
ios-manage-channel-start = 開始
ios-manage-channel-raiding = { $name }をレイド中
ios-manage-channel-cancel-raid = レイドを取り消す
ios-manage-channel-raid-now = 今すぐレイド
ios-manage-channel-search-channel = チャンネルを検索
ios-manage-channel-raid-channel = チャンネルをレイド
ios-manage-channel-snooze-ad = 次の広告を延期
ios-manage-channel-ad-break = 広告ブレイク
ios-manage-channel-run = 実行
ios-manage-channel-complete = 完了
ios-manage-channel-reject = 却下
ios-manage-channel-reward-resume = 再開
ios-manage-channel-reward-pause = 一時停止
ios-manage-channel-swipe-hint = 左にスワイプで完了、右にスワイプで却下してポイントを返金します。
ios-manage-channel-rewards-queue = 報酬キュー
ios-manage-channel-your-announcement = アナウンスの内容
ios-chat-sheets-translate-global = すべてのチャットでオン
ios-chat-sheets-translate-global-hint = 設定のチャット翻訳でオフにできます
ios-chat-sheets-translate-stop-hint = { $name }の翻訳を停止します
ios-chat-sheets-translate-start-hint = { $name }の新しいメッセージを{ $language }に翻訳します
ios-chat-sheets-modes-header = このチャットの状態
ios-chat-sheets-unfollow-armed = もう一度タップすると{ $name }のフォローを解除
ios-chat-sheets-unfollow-hint = { $name }のフォローを解除します
ios-chat-sheets-unfollow-armed-hint = { $name }のフォロー解除にはもう一度押す必要があります
ios-chat-sheets-follow-hint = { $name }をフォローします
ios-chat-sheets-live-alerts-off-hint = { $name }のライブ通知をオフにします
ios-chat-sheets-live-alerts-on-hint = { $name }のライブ通知をオンにします
ios-chat-sheets-unfavorite = お気に入りから外す
ios-chat-sheets-unfavorite-hint = { $name }をお気に入りから外します
ios-chat-sheets-favorite-hint = { $name }をお気に入りに追加します
ios-chat-sheets-chat-from-title = { $platform }の{ $name }
ios-chat-sheets-same-streamer = 同じ配信者? { $title }
ios-chat-sheets-second-chat = 2つ目のチャットを表示
ios-chat-sheets-filters-on = { $count }件オン
ios-chat-sheets-reload = このチャットを再読み込み
ios-chat-sheets-chat-settings = チャット設定
ios-chat-sheets-moderator-tools = モデレーターツール
ios-chat-sheets-keep-chat = このチャットを残す
ios-chat-sheets-swipe-hint-left = メッセージを左にスワイプすると、削除、タイムアウト、BANができます。長押しでその他の操作。
ios-chat-sheets-swipe-hint-right = メッセージを右にスワイプすると、削除、タイムアウト、BANができます。長押しでその他の操作。
ios-chat-sheets-subscribe-to = { $name }をサブスクする
ios-chat-sheets-resubscribe-to = { $name }を再サブスクする
ios-chat-sheets-unfollow-failed = フォローを解除できませんでした。もう一度お試しください。
ios-chat-sheets-follow-failed = フォローできませんでした。もう一度お試しください。
ios-chat-sheets-search-commands = コマンドを検索
ios-chat-identity-no-looks = 保存したルックはまだありません
ios-chat-identity-wear-look = このルックを着用
ios-chat-identity-delete-look = ルックを削除
ios-chat-identity-wearing-warning = { $name }を着用中、警告: { $warnings }
ios-chat-identity-wear-warning = { $name }を着用、警告: { $warnings }
ios-chat-identity-filter-placeholder = バッジとペイントを絞り込む
ios-chat-identity-filter-label = バッジとペイントを絞り込む
ios-chat-identity-clear-filter = 絞り込みを解除
ios-chat-identity-drops-sign-in = Twitchのグローバルバッジを切り替えるには、設定でDropsにサインインしてください。
ios-chat-identity-connect-seventv = 7TVのバッジとペイントを切り替えるには、7TVを接続してください。
ios-chat-identity-subscription-required = サブスクが必要です
ios-chat-identity-name-color = 名前の色
ios-chat-identity-loading = コスメを読み込み中...
ios-moderation-sheet-allowed = 許可しました
ios-moderation-sheet-denied = 拒否しました
ios-moderation-sheet-approved = 承認しました
ios-moderation-sheet-nothing-held = 現在、保留中のものはありません。
ios-moderation-sheet-held-count = AutoModが保留中 · { $count }
ios-moderation-sheet-no-requests = 現在、BAN解除をリクエストしている人はいません。
ios-moderation-sheet-reply-placeholder = 相手に表示される返信(任意)
ios-moderation-sheet-approve = 承認
ios-moderation-sheet-requests-count = BAN解除リクエスト · { $count }
ios-moderation-sheet-no-actions = このチャットを開いてからモデレーター操作はありません。
ios-moderation-sheet-recent-actions = 最近の操作
ios-moderation-sheet-stop-nuke = 実行中の/nukeを停止
ios-moderation-sheet-no-nuke = 実行中の/nukeはありません
ios-moderation-sheet-chat-modes-shield = チャットモードとシールドモード
ios-moderation-sheet-room = ルーム
ios-moderation-sheet-blocked = 「{ $text }」をブロックしました
ios-moderation-sheet-unblocked = 「{ $text }」のブロックを解除しました
ios-mod-sheet-list-allowed-by = { $name }が許可しました
ios-mod-sheet-list-denied-by = { $name }が拒否しました
ios-mod-sheet-list-approved-by = { $name }が承認しました
ios-mod-sheet-list-unbanned-by = { $name }がBAN解除しました
ios-mod-sheet-list-answered = 対応済み
ios-mod-sheet-list-now-banned-by = { $name }がBANしました
ios-mod-sheet-list-now-timed-out-by = { $name }がタイムアウトにしました
ios-mod-sheet-list-approved-unban-request = { $moderator }が{ $target }のBAN解除リクエストを承認しました
ios-mod-sheet-list-approved-unban-request-anon = { $moderator }がBAN解除リクエストを承認しました
ios-mod-sheet-list-timeout-lifted-by = { $name }がタイムアウトを解除しました
ios-mod-sheet-list-timeout-ended = タイムアウトは終了しました
ios-chat-mod-actions-message-copied = メッセージをコピーしました
ios-chat-mod-actions-pin-failed = そのメッセージをピン留めできませんでした。

# iPhone Automations: action and P2 editors, reminders
ios-automation-action-editor-pick = 選択方法
ios-automation-action-editor-reply-in-thread = スレッドで返信
ios-automation-action-editor-reply-in-thread-detail = 相手のメッセージへの返信として表示されます。
ios-automation-action-editor-lines-hint = 実行のたびに1つが選ばれます。
ios-automation-action-editor-line-sample-reply = @{ $user } 来てくれてありがとう！
ios-automation-action-editor-line-sample-send = みなさん、ようこそ！
ios-automation-action-editor-line-n = メッセージ { $number }
ios-automation-action-editor-remove-line = この行を削除
ios-automation-action-editor-add-line = 行を追加
ios-automation-action-editor-where = 投稿先
ios-automation-action-editor-choose-chat = チャットを選択
ios-automation-action-editor-target-here = 発生したチャット
ios-automation-action-editor-target-other = 別のチャット
ios-automation-action-editor-title-sample = { $user } があなたをメンションしました
ios-automation-action-editor-in-the-app = アプリ内
ios-automation-action-editor-in-the-app-detail = StreamNook内のカードで、サウンド付きです。
ios-automation-action-editor-play = 再生
ios-automation-action-editor-say = 読み上げ
ios-automation-action-editor-say-hint = この端末で読み上げます。チャットには投稿されません。
ios-automation-action-editor-say-sample = { $user } がフォローしました
ios-automation-action-editor-also-streamer-mode = 配信者モード中も実行
ios-automation-action-editor-also-streamer-mode-detail = 配信者モード中は、この設定をオンにしない限り音を出しません。
ios-automation-action-editor-color-hint = このルールに一致するメッセージに色を付けます。
ios-automation-action-editor-color-swatch = カラー { $hex }
ios-automation-action-editor-insert-variable = 変数を挿入
ios-automation-action-editor-variables-help = 変数を長押しすると、何に置き換わるか、どこに使えるかが表示されます。
ios-automation-action-editor-posts-when = 投稿するタイミング
ios-automation-action-editor-link = リンク
ios-automation-action-editor-link-custom-help = バッジは { $id } と { $version } で指定します。
ios-automation-action-editor-newest-badge = 最新のバッジの場合
ios-automation-action-editor-checking = 確認中
ios-automation-action-editor-check-it = 確認する
ios-automation-action-editor-link-ready = リンクは利用可能です。
ios-automation-action-editor-link-not-ready = リンクはまだ利用できません。
ios-automation-action-editor-if-not-ready = 10分後にリンクが利用できない場合
ios-automation-action-editor-several-drop = 複数が同時に配布されたとき
ios-automation-action-editor-several-drop-hint = まとめて1件のメッセージを投稿します。1つだけ配布されたときは、「メッセージを投稿」の行が使われます。
ios-automation-action-editor-several-drop-sample = Twitchの新しいバッジが { $count } 個登場しました: { $badges }
ios-automation-p2-editors-sender = 送信者
ios-automation-p2-editors-color-blue = 青
ios-automation-p2-editors-color-green = 緑
ios-automation-p2-editors-color-orange = オレンジ
ios-automation-p2-editors-color-purple = 紫
ios-automation-p2-editors-words = 語句
ios-automation-p2-editors-words-hint = 空のままにすると、これまでウィスパーしたことのある相手からのウィスパーすべてに返信します。
ios-automation-p2-editors-any-whisper = すべてのウィスパー
ios-automation-p2-editors-whispers-note = 以前にウィスパーしたことのある相手からのウィスパーのみ対象です。ここでメインアカウントにサインインしている間に動作します。
ios-automation-p2-editors-every = 間隔
ios-automation-p2-editors-minutes = 分
ios-automation-p2-editors-unit-minutes = 分
ios-automation-p2-editors-only-after = 実行に必要なメッセージ数
ios-automation-p2-editors-only-after-hint = 前回の実行以降に、他の人のメッセージがこの件数に達するまでスキップされます。
ios-automation-p2-editors-unit-messages = 件
ios-automation-p2-editors-at = 時刻
ios-automation-p2-editors-days = 曜日
ios-automation-p2-editors-days-hint = すべてオフにすると毎日実行されます。
ios-automation-p2-editors-stream-reaches = 配信がこの時間に達したとき
ios-automation-p2-editors-uptime-note = 配信ごとに1回、その時点から2分以内に実行されます。
ios-automation-p2-editors-after-chat-opens = チャットを開いてから
ios-automation-p2-editors-unit-seconds = 秒
ios-automation-p2-editors-to = 宛先
ios-automation-p2-editors-to-hint = ウィスパーしたことのある相手です。ウィスパーに返信するには「送信者」のままにしてください。
ios-automation-p2-editors-no-people = まだ誰もいません。自分で一度ウィスパーを送ると、その相手がここに表示されます。
ios-automation-p2-editors-for = 期間
ios-automation-p2-editors-timeout-hint = 1秒から14日まで。永久BANにはなりません。
ios-automation-p2-editors-reason = 理由
ios-automation-p2-editors-delete-note = このルールのきっかけになったメッセージを削除します。
ios-automation-p2-editors-shoutout-note = このルールのきっかけになった人（レイドの場合はレイドした人）にシャウトアウトします。
ios-automation-p2-editors-unpin-later = しばらくしてピン留めを外す
ios-automation-p2-editors-unpin-later-detail = オフのままにすると、配信が終わるまでピン留めされます。
ios-automation-p2-editors-announcement = お知らせ
ios-automation-p2-editors-wait = 待機
ios-automation-p2-editors-log-to-file = ファイルにも書き込む
ios-automation-p2-editors-log-to-file-detail = 1日1ファイル、最大5 MBで、14日間保存されます。サポート用のzipには含まれません。
ios-automation-p2-editors-share-log = ログを共有
ios-automation-p2-editors-command = コマンド
ios-automation-p2-editors-duration = 長さ
ios-automation-p2-editors-duration-hint = 「10m」「2h」「1d」のように入力します。空欄の場合はフォロワーなら誰でも発言できます。
ios-automation-p2-editors-seconds-hint = 3〜120。空欄の場合は30です。
ios-automation-p2-editors-argument = 引数
ios-automation-p2-editors-own-timed-note = タイマーまたは時刻で動作し、自分のチャンネルでチャンネルの所有者として実行されます。
ios-reminder-editor-name-placeholder = リマインダー名（任意）
ios-reminder-editor-message-to-post = 投稿するメッセージ
ios-reminder-editor-message-placeholder = チャットに投稿する内容です。{ $channel }、{ $uptime }、{ $title } が使えます。
ios-reminder-editor-trigger = トリガー
ios-reminder-editor-when = タイミング
ios-reminder-editor-repeat =
    { $count ->
       *[other] { $count } 回繰り返す
    }
ios-reminder-editor-delete-reminder = リマインダーを削除
ios-reminder-editor-discard = 変更を破棄
ios-reminder-editor-post-every = 投稿間隔
ios-reminder-editor-post-once = 1回だけ投稿、
ios-reminder-editor-after-join = 参加した後
ios-reminder-editor-post-at = 投稿時刻
ios-reminder-editor-post-at-hint = 毎日（24時間表記、現地時間）。
ios-reminder-editor-post-when-live = 配信時間が次に達したら投稿
ios-reminder-editor-keyword-placeholder = 監視する単語またはフレーズ
ios-reminder-editor-match-contains = 含む
ios-reminder-editor-match-word = 単語として完全一致
ios-reminder-editor-match-exact = メッセージ全体が一致
ios-reminder-editor-from-anyone = 誰でも
ios-reminder-editor-from-streamer = 配信者
ios-reminder-editor-from-mods = モデレーターまたは配信者
ios-reminder-editor-at-most-once = 最短の間隔
ios-reminder-editor-unit = 単位
ios-reminder-editor-unit-hours = 時間
ios-reminders-section-empty = リマインダーはまだありません。
ios-reminders-section-count-set = { $count } 件設定済み
ios-reminders-section-add = リマインダーを追加
ios-reminders-section-add-another = リマインダーをもう1つ追加
ios-reminders-section-footer = リマインダーはそれぞれ独自のスイッチで動作します。
ios-reminders-section-open-in-automations = オートメーションで開く
ios-reminders-section-open-in-automations-detail = ルール、アクティビティ、メッセージをテスト
ios-reminders-section-untitled = 名称未設定のリマインダー
ios-reminders-section-options = { $name } のオプション
ios-reminders-section-turn-off = リマインダーをオフにする
ios-reminders-section-turn-on = リマインダーをオンにする
ios-reminders-section-schedule-in-channel = { $channel } で { $schedule }
ios-reminders-section-schedule-in-current = 現在のチャンネルで { $schedule }

# Settings: Command Palette, Compact View, credential storage notice, custom sounds, highlights and ignored phrases, image uploads, Integrations, Interface, Shortcuts, language picker, linked accounts
command-palette-settings-title = コマンドパレット
command-palette-settings-subtitle = Ctrl+K のクイック検索パネルと、そのセクション、定型文ライブラリです。
command-palette-settings-intro = StreamNook のどこでも (メインアプリでも MultiChat のポップアウトでも) <kbd>Ctrl</kbd> + <kbd>K</kbd> を押すと、クイック検索パネルが開きます。設定への移動、配信者の検索、コピペのコピーなど、30 以上の操作をキー 1 つで実行できます。
command-palette-settings-try-it-now = 今すぐ試す
command-palette-settings-palette-shortcuts = パレットのショートカット
command-palette-settings-shortcut-toggle = コマンドパレットを開く/閉じる (macOS では Cmd+K も使えます)
command-palette-settings-shortcut-up = 選択を上へ移動
command-palette-settings-shortcut-down = 選択を下へ移動
command-palette-settings-shortcut-run = 選択した行を実行
command-palette-settings-shortcut-close = パレットを閉じる
command-palette-settings-shortcut-first = 最初の結果へ移動
command-palette-settings-shortcut-last = 最後の結果へ移動
command-palette-settings-section-quick-actions-desc = いつでも使える操作です。ドロップ・バッジ・ウィスパーを開く、おまかせ、フォロー更新、スリープタイマー、フィードバックのリンクなど。
command-palette-settings-section-current-stream-desc = 配信を見ている間だけ使える操作です。チャットのポップアウト、シアターモード、再起動/停止、フォロー/フォロー解除、このゲームのドロップを見る、このゲームの他の配信を探すなど。
command-palette-settings-section-share-desc = 配信の URL、Markdown リンク、共有用テキスト、埋め込み iframe をコピーします。twitch.tv の VOD・クリップ・スケジュール・概要も開けます。
command-palette-settings-section-settings-desc = すべての設定タブとセクションを検索できます。「広告ブロック」と入力すると、連携の広告ブロック設定へ直接移動します。
command-palette-settings-section-categories-desc = ゲーム名を入力します。一致したゲームごとに「探す」と「ドロップを見る」が表示されます。
command-palette-settings-section-followed-desc = フォロー中リストのライブ状況です。選ぶと視聴を始めます。
command-palette-settings-section-chatters-desc = 現在のチャットで発言した人です。選ぶとその人とのウィスパーを開きます。
command-palette-settings-section-streamers-desc = 入力した内容に一致する Twitch のライブ中とオフラインのチャンネルです。2 文字以上入力すると結果が表示されます。
command-palette-settings-section-snippets-desc = コピペと Twitch のスラッシュコマンドの定型文です。選ぶと本文がクリップボードにコピーされます。星でお気に入りに追加でき、エイリアスを付けるとすぐ呼び出せます。
command-palette-settings-section-recent-desc = 直近の 6 件です。パレットが空のときに表示されます。
command-palette-settings-snippet-manager = 定型文の管理
command-palette-settings-snippet-manager-desc = よく使う定型文に星を付けたり、すぐ呼び出せるエイリアスを付けたり、自分用の定型文を追加したりできます。
command-palette-settings-hide-form = フォームを閉じる
command-palette-settings-add-custom = 自分用を追加
command-palette-settings-search-snippets-placeholder = 定型文を検索…
command-palette-settings-search-snippets = 定型文を検索
command-palette-settings-filter-favorites = ★ お気に入り
command-palette-settings-counts = { $total } 件中 { $shown } 件 · お気に入り { $favorites } 件 · エイリアス付き { $aliased } 件 · 自分用 { $custom } 件
command-palette-settings-no-match = 条件に合う定型文がありません。
command-palette-settings-unfavorite = お気に入りを解除
command-palette-settings-field-title = タイトル
command-palette-settings-field-content = 内容
command-palette-settings-alias = エイリアス:
command-palette-settings-alias-none = (なし)
command-palette-settings-alias-boost = パレットで「{ $alias }」と入力すると、この定型文が一番上に表示されます。
command-palette-settings-alias-bind = 呼び出し用の入力ショートカットを設定します。
command-palette-settings-copied = 「{ $title }」をコピーしました
command-palette-settings-delete-confirm = 「{ $title }」を削除しますか?
command-palette-settings-required = タイトルと内容は必須です
command-palette-settings-added = 「{ $title }」を追加しました
command-palette-settings-new-snippet = 新しい自分用の定型文
command-palette-settings-title-placeholder = パレットに表示されます
command-palette-settings-field-category = カテゴリー
command-palette-settings-category-aria = 定型文のカテゴリー
command-palette-settings-content-placeholder = この定型文を選んだときにクリップボードにコピーされる内容
command-palette-settings-alias-optional = エイリアス (任意):
command-palette-settings-alias-example = 例: greet
command-palette-settings-alias-hint = パレットでこれを入力すると、この定型文がすぐに見つかります。
command-palette-settings-add-snippet = 定型文を追加
command-palette-settings-category-classic = 定番
command-palette-settings-category-hype = ハイプ
command-palette-settings-category-reaction = リアクション
command-palette-settings-category-f-rip = F / RIP
command-palette-settings-category-forsen-lore = Forsen 語録
command-palette-settings-category-long-classic = 長文の定番
command-palette-settings-category-meme = ミーム
command-palette-settings-category-chat-commands = チャットコマンド
# { $width } and { $height } are pixels, for example "Custom 1280x720"
compact-view-settings-custom-name = カスタム { $width }x{ $height }
credential-storage-notice-unprotected = この端末のサインイン情報はキーリングで保護されていません。
# { $store } is the name of this computer's keyring, for example "Secret Service"
credential-storage-notice-explain = StreamNook は { $store } に接続できなかったため、サインイン情報を暗号化する鍵がサインイン情報のすぐ隣に保存されています。ファイルを読めるものなら誰でもその鍵を使えてしまいます。{ $store } が起動してロック解除されたら、StreamNook を再起動してください。サインイン情報は自動的にそちらへ移ります。
credential-storage-notice-why = サインインが保護されていない理由
# The file type shown in the "add a sound" file dialog
custom-sounds-settings-audio-files = オーディオ
custom-sounds-settings-add-failed = そのサウンドを追加できませんでした。
custom-sounds-settings-sound-name = サウンド名
custom-sounds-settings-play = 再生
custom-sounds-settings-play-sound = サウンドを再生
custom-sounds-settings-remove-sound = サウンドを削除
custom-sounds-settings-add-file = サウンドファイルを追加
highlight-appearance-settings-hint-standard = 行の背景に色が付き、左端に色付きの線が入ります。
highlight-appearance-settings-hint-solid = 行全体の背景が暗めに塗られ、左端に色付きの線が入ります。
highlight-appearance-settings-hint-minimal = 左端の色付きの線のみで、行に色は付きません。
highlight-appearance-settings-hint-none = 何も表示しません。サウンドとタイトルの点滅は動作します。
highlight-appearance-settings-hint-none-phone = 行には何も表示しません。
highlight-appearance-settings-tint-opacity = ハイライトの色の濃さ
highlight-phrases-settings-empty = ハイライトするフレーズはまだありません。
highlight-phrases-settings-add-first = 最初のフレーズを追加
highlight-phrases-settings-disable = フレーズを無効にする
highlight-phrases-settings-enable = フレーズを有効にする
highlight-phrases-settings-regex = 正規表現
highlight-phrases-settings-word-or-phrase = 単語またはフレーズ
highlight-phrases-settings-color = ハイライトの色
highlight-phrases-settings-delete = フレーズを削除
highlight-phrases-settings-case-sensitive = 大文字と小文字を区別
highlight-phrases-settings-whole-word = 単語全体
highlight-phrases-settings-keep-tinted = 色を残す
# Names the row for screen readers, for example "Phrase highlight sound"
highlight-phrases-settings-label-prefix = フレーズのハイライト
highlight-phrases-settings-add-another = フレーズを追加
highlight-sound-row-sound = サウンド
# { $prefix } names the row, for example "Phrase highlight"
highlight-sound-row-sound-aria = { $prefix }のサウンド
highlight-sound-row-muted = 0% のためミュート中
highlight-sound-row-preview-sound = サウンドを試聴
highlight-sound-row-cooldown = クールダウン
# Short unit after the cooldown number: seconds
highlight-sound-row-seconds-unit = 秒
# { $prefix } names the row, for example "Phrase highlight"
highlight-sound-row-volume-aria = { $prefix }のサウンド音量
ignored-phrases-settings-disable = フレーズを無効にする
ignored-phrases-settings-enable = フレーズを有効にする
ignored-phrases-settings-regex = 正規表現
ignored-phrases-settings-word-to-hide = 非表示にする単語またはフレーズ
# Short chip: treat the phrase as a regular expression
ignored-phrases-settings-chip-regex = 正規表現
ignored-phrases-settings-chip-regex-title = 正規表現として扱う
# Short chip: match whole words only
ignored-phrases-settings-chip-word = 単語
ignored-phrases-settings-chip-word-title = 単語全体だけに一致させる
ignored-phrases-settings-chip-case-title = 大文字と小文字を区別
ignored-phrases-settings-remove = フレーズを削除
ignored-phrases-settings-add = フレーズを追加
image-upload-settings-upload-failed = アップロードに失敗しました
image-upload-settings-own-host = 自分のホスト
image-upload-settings-own-host-note = マルチパートのアップロードを受け付け、リンクを返すホストなら何でも使えます。
# { $mb } is the largest file size in megabytes
image-upload-settings-max-size = 最大 { $mb } MB
image-upload-settings-address = アップロード先アドレス (https)
image-upload-settings-field-name = ファイルのフィールド名
image-upload-settings-extra-fields = 追加のフォーム項目 (任意)
image-upload-settings-extra-fields-example = 例: reqtype=fileupload&time=72h
image-upload-settings-link-path-tip = ホストのアップローダー設定にある画像リンクをそのまま貼り付けてください。空の場合は、返信そのものがリンクとして扱われます。
image-upload-settings-link-path = 返信の中でリンクがある場所 (任意)
# The curly-brace words are literal placeholders the upload host understands, so they stay as they are
image-upload-settings-link-path-example = 例: { "{url}" }、{ "{link}" }{ "{ext}" }、data.link
image-upload-settings-send-test = テスト画像を送信
image-upload-settings-worked = 成功しました。ホストの返信:
integrations-settings-title = 連携
integrations-settings-subtitle = いつも使っているアプリと StreamNook をつなぎます。
integrations-settings-discord-title = Discord Rich Presence
integrations-settings-discord-desc = 視聴中の内容を Discord のプロフィールに表示します。
integrations-settings-customize = カスタマイズ
interface-settings-block-failed = Twitch がその変更を受け付けませんでした
interface-settings-show-failed = そのチャンネルを再表示できませんでした
keybindings-settings-category-application = アプリ全体
keybindings-settings-category-navigation = 移動
keybindings-settings-category-player = プレーヤー
keybindings-settings-category-moderation = モデレーション
keybindings-settings-category-chat = チャット
keybindings-settings-category-multi-view = マルチビュー
keybindings-settings-search-placeholder = 名前、操作、カテゴリー、キーでショートカットを検索…
keybindings-settings-search = ショートカットを検索
# { $query } is what the person typed in the search box
keybindings-settings-no-match = 「{ $query }」に一致するショートカットはありません。
keybindings-settings-intro = 下の操作はすべて、キーボードショートカット、<kbd>Ctrl</kbd> + <kbd>K</kbd> のコマンドパレット、またはその両方で実行できます。行の<b>追加</b>をクリックして新しいキーの組み合わせを記録し、チップを削除して組み合わせを消し、行を初期設定に戻すこともできます。プレーヤーのショートカットは配信の再生中に使えます。1 キーだけのショートカットは、チャットに入力している間は動作しません。
keybindings-settings-reset-confirm = すべてのキーボードショートカットを初期設定に戻しますか?
keybindings-settings-reset-all = すべて初期設定に戻す
keybindings-settings-customized = { $count } 件のショートカットをカスタマイズ済み
keybindings-settings-reserved = 予約済み
keybindings-settings-not-bound = 未割り当て
# { $key } is the key combination, for example "Ctrl+Shift+P"
keybindings-settings-remove-aria = { $key } を削除
keybindings-settings-reset-to-default = 初期設定に戻す
keybindings-settings-press-keys = キーを押してください…
# { $names } is a list of other shortcut names, for example "Mute and Pause"
keybindings-settings-conflict = { $names }でも使われています。両方が実行されます。
keybindings-settings-discouraged = このキーはアプリのウィンドウに横取りされることがあり、確実に動作しない場合があります。
language-picker-add = 言語を追加
language-picker-search = 言語を検索
language-picker-loading = 言語を読み込み中
language-picker-none-called = 「{ $name }」という言語はありません
language-picker-all-added = すべて追加済みです
# { $login } is the account's username
linked-accounts-section-linked = @{ $login } を連携しました
linked-accounts-section-link-failed = アカウントを連携できませんでした
linked-accounts-section-unlinked = @{ $login } の連携を解除しました
linked-accounts-section-unlink-failed = アカウントの連携を解除できませんでした
linked-accounts-section-title = アカウント
linked-accounts-section-subtitle = 視聴、チャット、連携したプラットフォーム
linked-accounts-section-waiting = サインインを待っています…
linked-accounts-section-add-account = アカウントを追加
linked-accounts-section-browser-opened = ブラウザーのウィンドウが開きました。追加したいアカウントでサインインしてから、ここに戻ってください。
linked-accounts-section-watching-as = 視聴と配信に使うアカウント
linked-accounts-section-main-note = StreamNook がサインインしているアカウントです。視聴と配信はすべてこのアカウントを通して行われます。
# "Make main" must match the button label linked-accounts-section-make-main
linked-accounts-section-main-note-switch = StreamNook がサインインしているアカウントです。視聴と配信はすべてこのアカウントを通して行われます。切り替えるには、下の「メインにする」を使ってください。
linked-accounts-section-send-as = チャット送信に使うアカウント
# Badge on the account you watch and stream as
linked-accounts-section-main = メイン
linked-accounts-section-set-default = 既定にする
linked-accounts-section-make-main-tip = このアカウントを視聴と配信に使うアカウントにします
# { $login } is the account's username
linked-accounts-section-make-main-aria = @{ $login } をメインにする
linked-accounts-section-make-main = メインにする
linked-accounts-section-edit-identity-tip = アイデンティティを編集 (7TV コスメ + バッジ)
linked-accounts-section-edit-identity-aria = @{ $login } のアイデンティティを編集
linked-accounts-section-unlink-aria = @{ $login } の連携を解除
linked-accounts-section-send-as-note = チャットメッセージを送るアカウントを選びます。チャット欄からメッセージごとに切り替えることもできます。視聴に使うアカウントは変わりません。
linked-accounts-section-add-another = アカウントを追加すると、そのアカウントでチャットを送ったり、視聴に使うアカウントを切り替えたりできます。

# Settings > Chat, Chat Translation and Badge order
badge-order-settings-aria = バッジの並び順
chat-settings-pin-until-closed = 閉じるまで
chat-settings-pin-minutes =
    { $count ->
       *[other] { $count }分
    }
chat-settings-pins-fewer = 同時に表示するピンを減らす
chat-settings-pins-more = 同時に表示するピンを増やす
# A sample chat line shown next to the sample name
chat-settings-name-preview-sample = gg きれいに決まった
chat-settings-hover-the-emote = エモートにカーソルを合わせてください
chat-settings-save-failed = 変更を保存できませんでした。
chat-settings-trust-site-label = 信頼するサイト
chat-settings-trust-site-placeholder = example.com
chat-settings-trust-site-remove = { $host } の信頼を解除
chat-settings-trust-site-empty = 信頼するサイトはまだ追加されていません。YouTube、Twitch、Discord、Steam、Spotify、imgur、Tenor などの主要なサイトは、初期状態で展開されます。
chat-settings-hide-name-label = 非表示にするユーザー名
chat-settings-hide-name-placeholder = ユーザー名を入力
chat-settings-hide-name-remove = { $name } を再表示
# { $channel } is the channel the name is hidden in
chat-settings-hide-name-remove-in = { $channel } で { $name } を再表示
chat-settings-no-sound = サウンドなし
chat-settings-outline-color = 枠線の色
chat-settings-event-glint = イベントの輝き
chat-settings-glint-sheen = 光沢
chat-settings-glint-pulse = パルス
chat-settings-glint-chase = チェイス
chat-settings-redemption-color = 引き換えの色
chat-settings-fullscreen-background = 全画面チャットの背景
chat-settings-fullscreen-width = 全画面チャットの幅
chat-settings-landscape-background = 横向きチャットの背景
chat-settings-landscape-width = 横向きチャットの幅
# { $name } is a platform such as YouTube
chat-settings-include-in-combined = 統合チャットに { $name } を含める
chat-settings-superchat-currency = Super Chat の通貨
# Super Chat amounts left in the currency they were paid in
chat-settings-currency-as-sent = 送信時のまま
chat-settings-pinned-collapsed-help = バーをクリックすると展開します。オフにすると、ピンは常に完全に展開した状態で開きます。スタイルでは、折りたたんだピンを送信者とメッセージの冒頭だけの細いバーに縮めるか、完全に隠すかを選べます。「非表示」にすると、チャットヘッダーのピンから開くまでチャットに表示されません。
chat-settings-pinned-collapsed-help-mobile = バーをタップすると展開します。オフにすると、ピンは常に完全に展開した状態で開きます。スタイルでは、折りたたんだピンを送信者とメッセージの冒頭だけの細いバーに縮めるか、完全に隠すかを選べます。「非表示」にすると、チャットメニューから開くまでチャットに表示されません。
chat-settings-confetti-rest = 紙吹雪が消えるまでの秒数
chat-settings-confetti-no-landing = 0秒（降り積もらない）
chat-settings-font-weight = フォントの太さ
chat-settings-name-preview-caption = チャットでの名前の見え方
chat-settings-name-style-plain = シンプル
chat-settings-name-style-bar = アクセントバー
chat-settings-name-style-chip = チップ / タグ
chat-settings-name-style-brackets = 角かっこ   [name]
chat-settings-name-style-dot = カラードット
chat-settings-name-separator = 名前の区切り
chat-settings-separator-colon = コロン   name:
chat-settings-separator-dot = ドット   name ·
chat-settings-separator-arrow = 矢印   name ›
chat-settings-separator-pipe = 縦線   name |
chat-settings-separator-dash = ダッシュ   name –
chat-settings-badge-size = バッジのサイズ
chat-settings-mention-sound = メンションのサウンド
chat-settings-mention-sound-volume = メンションのサウンドの音量
chat-settings-reply-sound = 返信のサウンド
chat-settings-reply-sound-same = メンションと同じ
chat-settings-reply-sound-volume = 返信のサウンドの音量
chat-settings-at-mention-color = @メンションの色
chat-settings-mention-color = メンションの色
chat-settings-pin-duration = メンションをピン留めしておく時間
chat-settings-pins-caption = チャット上部にピン留めされたメンション
chat-settings-reply-thread-color = 返信スレッドの色
chat-settings-link-color = リンクの色
chat-settings-emoji-style = 絵文字のスタイル
# The emoji drawn by the device itself
chat-settings-emoji-system = システム
chat-settings-emote-word-size = エモートの文字サイズ
chat-settings-gif-size = GIFのサイズ
chat-settings-hover-size-title = ホバー時のサイズ: { $size }
chat-settings-default-emote-tab = 既定のエモートタブ
chat-settings-emote-tab-auto = プラットフォーム既定
chat-settings-emote-tab-recent = 最近
chat-settings-emote-tab-favorites = お気に入り
chat-settings-emote-tab-emoji = 絵文字
chat-settings-suggestions = 候補
chat-settings-drops-caption = メッセージ欄の上
# Sample text in a mock message box
chat-settings-send-message-sample = メッセージを送信
chat-settings-deleted-messages = 削除されたメッセージ
chat-settings-message-history-title =
    { $count ->
       *[other] メッセージ履歴: { $count }件
    }
chat-settings-message-batching-title = メッセージのまとめ表示: { $label }
chat-settings-batch-instant = 即時（毎フレーム）
chat-settings-show-header-bar = チャット上部のバーを表示
chat-settings-repeat-copies-label = カウンターを表示するまでの件数
chat-settings-repeat-copies =
    { $count ->
       *[other] { $count }件
    }
chat-settings-repeat-window-label = 連続投稿を受け付ける秒数
chat-settings-repeat-color-tooltip = カウンターの色を選ぶ
chat-settings-command-default = 既定を使用中: ! で始まるものすべて
chat-settings-pattern-exact = 完全一致
chat-settings-pattern-prefix = 前方一致
chat-settings-log-browse = 参照
chat-translation-settings-blended-chat = 統合チャット
chat-translation-settings-get-failed = { $name } を取得できませんでした
chat-translation-settings-stop-failed = { $name } を停止できませんでした
chat-translation-settings-remove-failed = { $name } を削除できませんでした
chat-translation-settings-downloading = ダウンロード中 { $percent }%
chat-translation-settings-download-again = { $name } をもう一度ダウンロード
chat-translation-settings-remove-from-device = このデバイスから削除
chat-translation-settings-stop-downloading = { $name } のダウンロードを停止
chat-translation-settings-remove-language = { $name } を削除
chat-translation-settings-take-out = { $name } を外す
chat-translation-settings-stop-translating = { $name } の翻訳を停止
chat-translation-settings-chats-on = オンにしたチャット:
chat-translation-settings-target-device = チャットを読む言語です。このデバイスでは { $name } です。
chat-translation-settings-save-failed = 翻訳の設定を保存できませんでした
chat-translation-settings-channels-failed = 自動翻訳するチャンネルを更新できませんでした
settings-row-colon-suggestion-matching = コロンと候補の一致方法
settings-row-live-picker-search = ピッカーのライブ検索
settings-row-show-the-bar = バーを表示
settings-section-chat-header = チャットヘッダー
settings-sub-emote-matching = エモートの一致方法
settings-sub-hide-bits-balance = ビッツ残高を非表示
settings-desc-animates-the-scroll-back-to-848b = 「再開」をクリックしたときやホバー一時停止が終わったときに、最下部へ戻るスクロールをアニメーションで表示します。新しいメッセージの自動スクロールは即時のままです。
settings-desc-blur-7tv-emotes-not-approved-ff44 = 7tv.app への掲載が承認されていない 7TV エモートをぼかします。ぼかされたエモートを選ぶと表示されます。
settings-desc-chats-you-translate-change-every-d0b3 = 翻訳するチャットでは、あなたの言語以外のメッセージがすべて翻訳されます。
settings-desc-chats-you-translate-only-change-2f7c = 翻訳するチャットでは、ここで追加した言語のメッセージだけが翻訳されます。
settings-desc-filters-the-open-emote-picker-cd23 = メッセージ欄に入力するのに合わせて、開いているエモートピッカーを絞り込みます。エモートを選ぶと、入力中の単語が置き換わります。
settings-desc-for-languages-you-already-read-2a07 = すでに読める言語向けです。翻訳するチャットでも、これらはそのまま表示されます。
settings-desc-hidden-so-chat-starts-at-a9a5 = 非表示なので、チャットが一番上から始まります。
settings-desc-how-much-room-each-message-36d4 = 各メッセージの余白の広さです。「ゆったり」が既定で、「コンパクト」は画面に表示できる行数が増え、「Twitch」は左右の余白が広くなります。
settings-desc-only-after-a-colon-a-103a = コロンの後だけ: 普通の単語では候補は出ません。:lul のようにコロンで始めると一致するエモートが、@ で始めるとチャット参加者が表示されます。エモートの一致方法: 「先頭一致」は入力した文字で始まるエモートだけ、「含む」は名前のどこかに含まれるエモートも対象にします。
settings-desc-starts-with-needs-the-emote-3601 = 「先頭一致」は入力した文字で始まるエモートだけ、「含む」は名前のどこかに含まれるエモートも対象にします。
settings-desc-style-carousel-puts-the-best-3e38 = スタイル: 「カルーセル」は最も一致するエモートをそのままメッセージに入れ、続けて Tab を押すと次の候補に切り替わります（Shift+Tab で戻ります。何も入力していない位置では、お気に入りとこのチャンネルのエモートから始まります）。「リスト」は使えるすべてのエモートを提供元つきで開きます。矢印キーで移動、Tab か Enter で挿入、Esc で閉じます。一致方法: 「先頭一致」は入力した文字で始まるエモートだけ、「含む」は名前のどこかに含まれるエモートも対象にします。
settings-desc-switch-on-what-you-want-abac = 表示したい項目をオンにします。ハンドルをドラッグして並べ替えられます。
settings-desc-the-bar-above-chat-and-c563 = チャット上部のバーと、そこに表示する内容です。
settings-desc-the-language-you-read-chat-a1e0 = チャットを読む言語です。
settings-desc-in-a-busy-chat-lines-706c = にぎやかなチャットでは、読みやすいようにまとまった形で届くよう、最大でこの時間だけ表示が遅れることがあります。落ち着いたチャットでは、すべての行がすぐに表示されます。自分のメッセージとモデレーションによる削除は、常にすぐに反映されます。

# Plugins: game picker, consent, detail, off notices, updates, settings kit; Discord status editor; Closet; profile chat preview
drop-progress-controller-offline-paused = { $name } がオフラインになったため、Drops の獲得を一時停止しました。別の配信を選ぶと再開できます。
game-picker-not-on-twitch = Twitch にありません
game-picker-drops-now =
    { $count ->
       *[other] 現在 { $count } 件の Drops
    }
game-picker-no-drops-now = 現在 Drops はありません
game-picker-reorder = { $name } を並べ替え
game-picker-remove = { $name } を削除
game-picker-move-earlier = { $name } を前へ移動
game-picker-move-later = { $name } を後ろへ移動
game-picker-search-placeholder = ゲームを検索
game-picker-add-label = ゲームを追加
game-picker-heading-searching = 検索中
game-picker-heading-matches = 一致したゲーム
game-picker-heading-running = 現在 Drops 開催中
game-picker-searching = 検索中...
game-picker-type-a-name = ゲーム名を入力
game-picker-no-match = その名前のゲームは Twitch にありません
game-picker-removed = <name>{ $name }</name> を削除しました
plugin-installed = インストール済み
official-badge-tooltip = StreamNook が開発した公式プラグイン
panel-channel-list-search-placeholder = チャンネルを検索...
panel-channel-list-searching = 検索中...
panel-channel-list-no-channels = チャンネルが見つかりません。
plugin-changes-loading = 変更内容を読み込み中...
plugin-changes-load-failed = 変更内容を読み込めませんでした。
plugin-changes-unlisted = このプラグインはどのソースにも掲載されなくなったため、表示できるノートがありません。
plugin-changes-no-notes = このプラグインのノートはまだ公開されていません。
plugin-changes-notes-pending = { $version } のノートはまだ公開されていません。
plugin-changes-latest = 最新バージョンです。
plugin-changes-no-releases = リリースはまだ掲載されていません。
plugin-changes-new-since = お使いのバージョン以降の新機能
plugin-changes-earlier = 以前
plugin-consent-title-install = { $name } をインストールしますか?
plugin-consent-title-enable = { $name } を有効にしますか?
plugin-consent-title-update = { $name } を更新しますか?
plugin-consent-confirm-install = インストールしてオンにする
plugin-consent-confirm-enable = 有効にする
plugin-consent-confirm-update = 更新
# The plugin's author: "by Name"
plugin-by-author = 作者: { $author }
plugin-consent-can-do = このプラグインにできること:
# A small tag on a permission the update newly asks for
plugin-consent-new = 新規
plugin-consent-requests-nothing = このプラグインは StreamNook に何も要求しません。
plugin-consent-source-changed = このアップデートは、インストール元ではなく { $source } から提供されています。
plugin-consent-community-warning = コミュニティソースは StreamNook による審査を受けていません。信頼できるソースのプラグインだけをインストールしてください。
# { $version } is a StreamNook version number
plugin-needs-app = StreamNook { $version } が必要です
plugin-detail-update = 更新
plugin-detail-install = インストール
plugin-detail-identity-verified = { $source } により本人確認済み
plugin-detail-open-homepage = ホームページを開く
plugin-detail-tab-about = 概要
plugin-detail-tab-changes = 変更点
plugin-detail-loading-description = 説明を読み込み中...
plugin-detail-stat-downloads = ダウンロード数
plugin-detail-stat-created = 作成日
plugin-detail-stat-updated = 更新日
plugin-detail-stat-version = バージョン
plugin-off-title = { $name } はオフです
plugin-off-title-unnamed = オフになっています
plugin-off-body-you = あなたがオフにしました。
# { $when } is a time phrase such as "at 11:42" or "yesterday at 11:42"
plugin-off-body-crashed-again = { $when }に再びクラッシュしたため停止しました。
plugin-off-body-crashed = { $when }に { $count } 回クラッシュしたため停止しました。StreamNook は起動時にもう一度試します。
plugin-off-body-needs-app = StreamNook { $version } 以降が必要です。
# { $what } is the thing the plugin asks to use, such as "Twitch login"
plugin-off-body-permission = { $what }の使用にはあなたの許可が必要です。
plugin-off-body-couldnt-start = 起動できませんでした。
plugin-turn-on-failed = { $name } をオンにできませんでした。
plugin-turning-on = オンにしています...
# { $extra } is the name of a feature, such as "Collect"
plugin-off-strip = { $name } がオフのため、{ $extra }は非表示です。
plugin-turn-off = { $name } をオフにする
plugin-panel-couldnt-start = パネルを起動できませんでした
plugin-starting = 起動中
plugin-panel-not-registered = このプラグインはまだ設定パネルを登録していません。パネルはプラグインの起動後に表示されます。
plugin-login-prompt-deny = 拒否
plugin-login-prompt-allow-once = 今回だけ許可
plugin-login-prompt-always-allow = 常に許可
plugin-stopped-after-crashing = { $name } はクラッシュして停止しました
plugin-login-prompt-title = { $name } があなたの Twitch ログインの使用を求めています。
plugin-login-prompt-body = 許可すると、プラグインはあなたの Twitch アカウントとして動作できるトークンを受け取ります。視聴や受け取りなど、そのログインでできることはすべて可能です。StreamNook は、認証情報がプラグインに渡されるたびに記録します。マーケットプレイス > インストール済み から取り消せます。
plugin-update-ready = バージョン { $version } の準備ができました
plugin-update-whats-new = 新機能
plugin-updating = 更新中...
plugin-updates-whats-new-in = { $name } の新機能
tier-badge-label-a = 標準
tier-badge-label-b = 拡張
tier-badge-label-c = 上級
tier-badge-hint-a = 公式 API とローカル機能
tier-badge-hint-b = Twitch やサードパーティの追加インターフェースを使用します
tier-badge-hint-c = 独自のプロセスで動作し、あなたのログインを使用できる上級者向けの拡張機能
# Fits after a status such as "Stopped after crashing 2 times": "at 11:42"
plugin-when-today = { $time }
plugin-when-yesterday = 昨日 { $time }
# { $date } is a short date such as "Dec 3"
plugin-when-date = { $date } { $time }
# What a plugin asks to use; fits into "...use your { $what }"
plugin-what-twitch-login = Twitch ログイン
plugin-detail-you-turned-off = あなたがオフにしました
plugin-detail-crashed = { $when }に { $count } 回クラッシュして停止
plugin-detail-needs-ok = { $what }の使用に許可が必要
plugin-couldnt-start = 起動できませんでした
# { $detail } is the reason, such as "You turned it off"
plugin-status-off-detail = オフ · { $detail }
plugin-status-restarting = { $seconds } 秒後に再起動
# { $summary } is a short status text the plugin reports
plugin-status-on-summary = オン · { $summary }
plugin-uninstall-keeps-settings = { $name } をアンインストールしますか？再インストールすると設定はそのまま使えます。
plugin-uninstall-removes-data-keeps-drops = { $name } をアンインストールしますか？プラグイン自身の保存データは削除されます。Drops の設定は残ります。
plugin-uninstall-removes-data = { $name } をアンインストールしますか？プラグイン自身の保存データは削除されます。
plugin-allow-login-turn-on = Twitch ログインを許可してオンにする
# { $place } is where the plugin lives, such as "Drops"
plugin-open-in = { $place } で開く
plugin-remove-item = { $name } を削除
plugin-kit-start = 開始
plugin-kit-update-autopilot = マーケットプレイスで Autopilot を更新すると、ここに設定が表示されます。
ui-kit-none-added = まだ追加されていません。
ui-kit-add-placeholder = 追加...
# A button that opens a folder chooser
ui-kit-browse = 参照
discord-status-tab-replay = VOD とクリップ
discord-status-tab-grid = MultiNook
# The preview tab for what Discord shows while you browse
discord-status-tab-browsing = 閲覧中
# A tier name: the paid StreamNook level
discord-status-subscriber = Subscriber
discord-status-subscribe-tooltip = streamnook.app でサブスクライブするとロックが解除されます
discord-status-subscribe = サブスクライブ
discord-status-token-now = 現在: { $value }
discord-status-save-retrying = 保存できませんでした。再試行しています
discord-status-connection-off = Discord Rich Presence はオフです
discord-status-connection-waiting = Discord を開くと、これがプロフィールに表示されます
discord-status-connection-connecting = Discord のステータスを更新しています
discord-status-showing-as = Discord に { $name } として表示中
discord-status-showing = Discord に表示中
discord-status-title = Discord ステータス
discord-status-show-on-discord = Discord に表示
# { $tab } is the name of the preview tab being edited, such as "Live"
discord-status-text-description = プレビューのタブ「{ $tab }」用です。
discord-status-bottom-line-placeholder = 空にすると 1 行になります
discord-status-browsing-text = 閲覧中のテキスト
discord-status-watch-button-label = 視聴ボタンのラベル
discord-status-showing-now = 現在 Discord に表示中
discord-status-sample-note = サンプルです。視聴中の内容に合うとき、Discord はこのタブを表示します。
discord-status-buttons-note = ボタンは友だちに表示されます。自分のプロフィールでは Discord が非表示にします。
# The name shown on the sample Discord card when your account name is unknown
discord-status-preview-you = あなた
discord-status-preview-no-status-browsing = 閲覧中はステータスなし
closet-section-limit =
    { $count ->
       *[other] ルックは最大 { $count } 件まで保存できます。
    }
closet-section-updated = ルックを更新しました。
closet-section-title = クローゼット
closet-section-intro = バッジ、ペイント、名前の色をルックとして保存し、ワンタップで切り替えられます。
closet-section-name-aria = 現在のルックを保存する名前
closet-section-empty = 保存したルックはまだありません。下でお気に入りのバッジ、ペイント、色を選んで、ここに保存しましょう。
closet-section-slot-twitch = Twitch: { $value }
closet-section-slot-paint = 7TV ペイント: { $value }
closet-section-slot-badge = 7TV バッジ: { $value }
closet-section-slot-color = 色: { $value }
# The button that puts a saved look on (verb)
closet-section-wear = 着用
closet-section-edit-look = ルックを編集
closet-section-edit-aria = { $name } を編集
closet-section-duplicate-look = ルックを複製
closet-section-duplicate-aria = { $name } を複製
closet-section-move-up-aria = { $name } を上へ移動
closet-section-move-down-aria = { $name } を下へ移動
closet-section-delete-look = ルックを削除
closet-section-look-name = ルックの名前
closet-section-field-twitch-badge = Twitch バッジ
closet-section-keep-current = 現在のまま
closet-section-unavailable = { $name }(利用不可)
closet-section-field-paint = 7TV ペイント
closet-section-clear-none = クリア(なし)
closet-section-field-badge = 7TV バッジ
closet-section-field-chat-color = Twitch チャットの色
closet-section-custom-color = カスタム({ $color })
closet-section-field-streamnook-badge = StreamNook バッジ
closet-section-save-changes = 変更を保存
# Shown for a part of a look that is left as it is
closet-section-slot-keep = 変更なし
customize-parts-search-placeholder = バッジとペイントを検索
customize-parts-search-aria = 自分のバッジとペイントを検索
customize-parts-clear-search = 検索をクリア
customize-parts-wearing = · 着用中: <name>{ $name }</name>
profile-chat-preview-title = チャットのプレビュー
profile-chat-preview-get-supporter = Supporter になる
profile-chat-preview-get-subscriber = Subscriber になる
profile-chat-preview-reset-tooltip = ランダムなサンプルメッセージに戻す
profile-chat-preview-reset-aria = チャットプレビューの文章をリセット
profile-chat-preview-hide-custom = カスタムテキスト入力を隠す
profile-chat-preview-customize = プレビューメッセージをカスタマイズ
profile-chat-preview-input-placeholder = プレビュー用のメッセージを入力(7TV グローバルエモートも使えます)...
profile-chat-preview-input-aria = カスタムのチャットプレビューメッセージ

# Automations: step editor, badge drops, own events, whisper and timed fields, reminders
action-editor-pick-random = ランダムな1行
action-editor-pick-shuffle = 全行を1回ずつ、そのあと繰り返し
action-editor-pick-in-order = 順番に
action-editor-messages = メッセージ
action-editor-message = メッセージ
action-editor-messages-hint = 実行のたびに1つが選ばれます。
action-editor-message-n = メッセージ { $number }
action-editor-line-placeholder-reply = @{ $user } 来てくれてありがとう！
action-editor-line-placeholder-send = みなさん、ようこそ！
action-editor-remove-line = この行を削除
action-editor-add-line = 選択肢の行を追加
action-editor-where = 送信先
action-editor-where-here = 発生したチャット
action-editor-where-other = 別のチャット
action-editor-choose-chat = チャットを選択
action-editor-title = タイトル
action-editor-title-placeholder = { $user } さんがあなたをメンションしました
action-editor-text = テキスト
action-editor-in-app = アプリ内
action-editor-in-app-desc = StreamNook内のカードで、サウンド付きです。
action-editor-system-notification = システム通知
action-editor-system-notification-desc = StreamNookが画面に表示されていないとき、アプリの外に表示されます。
action-editor-mac-notifications-off = macOSの設定でStreamNookの通知がオフになっているため、そこで許可するまで、StreamNookの外では通知が届きません。
action-editor-open-mac-settings = macOSの設定を開く
action-editor-sound = サウンド
action-editor-custom-sound = カスタムサウンド
action-editor-play = 再生
action-editor-volume = 音量
action-editor-say = 読み上げ
action-editor-say-hint = このデバイスで読み上げます。チャットには投稿されません。
action-editor-say-placeholder = { $user } さんがフォローしました
action-editor-speak-in-streamer-mode = 配信者モード中も実行
action-editor-speak-in-streamer-mode-desc = 配信者モードでは、これをオンにしない限り読み上げません。
action-editor-color = 色
action-editor-color-hint = このルールに一致するメッセージに色を付けます。
action-editor-color-swatch = 色 { $color }
action-editor-custom-color = カスタムカラー
action-editor-remove-step = このステップを削除
action-editor-step-options = ステップ { $number } のオプション
action-editor-pick = 選び方
action-editor-reply-in-thread = スレッドで返信
action-editor-reply-in-thread-desc = 相手のメッセージへの返信として表示されます。
action-editor-insert-variable = 変数を挿入
action-editor-variable-hint = 変数にカーソルを合わせると、何が入るか、どこに使えるかが表示されます。
badge-drop-fields-leg-announced = Twitchが新しいバッジを初めて表示したときに投稿します。
badge-drop-fields-leg-earnable = バッジを獲得できるようになったときに投稿します。
badge-drop-fields-leg-both = 告知されたときと、獲得できるようになったときの2回投稿します。
badge-drop-fields-preset-streamnook = StreamNookのバッジページ
badge-drop-fields-preset-streamdatabase = Stream Database
badge-drop-fields-preset-custom = 自分のリンク
badge-drop-fields-preset-none = リンクなし
badge-drop-fields-posts-when = 投稿するタイミング
badge-drop-fields-link = リンク
badge-drop-fields-your-link = あなたのリンク
badge-drop-fields-custom-hint = { $id } と { $version } でバッジの情報が入ります。
badge-drop-fields-newest-badge = 最新のバッジの場合
badge-drop-fields-checking = 確認中
badge-drop-fields-check-it = 確認する
badge-drop-fields-not-ready = 10分たってもリンクが準備できていない場合
badge-drop-fields-not-ready-streamnook = StreamNookのリンクを投稿
badge-drop-fields-not-ready-no-link = リンクなしで投稿
badge-drop-fields-batch = 複数が同時に配布されたとき
badge-drop-fields-batch-hint = まとめて1件のメッセージを投稿します。1つだけの場合は、「メッセージを投稿」の行が使われます。
badge-drop-fields-batch-placeholder = Twitchの新しいバッジが { $count } 個配布されました：{ $badges }！
drops-automation-link-title = Dropsとポイント：{ $name }
own-event-fields-hint-follow = チャンネルに新しいフォロワーが来るたびに動作します。
own-event-fields-hint-poll-started = チャンネルで投票を開始したときに動作します。
own-event-fields-hint-prediction-started = チャンネルで予想を開始したときに動作します。
own-event-fields-reward = 報酬
own-event-fields-reward-hint-none = まだ報酬がありません。どの報酬でも動作します。
own-event-fields-reward-hint = 特定の報酬、またはどの報酬でも。
own-event-fields-reward-loading = 報酬を読み込み中
own-event-fields-reward-any = すべての報酬
own-event-fields-reward-missing = 一覧にない報酬
own-event-fields-reward-chosen = 選択した報酬
own-event-fields-when-it = タイミング
own-event-fields-goes-live = 配信を開始
own-event-fields-goes-offline = 配信を終了
own-event-fields-own-channel = チャンネルで、発生したその場で動作します。
own-event-fields-only-live = ライブ中のみ
own-event-fields-only-live-desc = 配信中のみ動作します。
own-event-fields-more-conditions = その他の条件
own-event-fields-skip-people = この人たちを除外
own-event-fields-names-hint = 名前をカンマで区切ります。
own-event-fields-only-people = この人たちのみ
own-event-fields-only-people-hint = 空欄にすると誰にでも応答します。
own-event-fields-channels = チャンネル
own-event-fields-channels-hint = 追加した各チャンネルの配信ごとに1回動作します。
own-event-fields-remove-channel = { $name } を削除
own-event-fields-add-channel = チャンネルを追加
p2-fields-words = キーワード
p2-fields-words-hint = 空欄にすると、やり取りしたことのある相手からのウィスパーすべてに応答します。
p2-fields-whisper-note = 以前にウィスパーをやり取りした相手からのウィスパーのみが対象です。ここでメインアカウントにサインインしている間に動作します。
p2-fields-every = 間隔
p2-fields-minutes = 分
p2-fields-minutes-unit = 分
p2-fields-only-after = 実行の条件
p2-fields-only-after-hint = 前回の実行以降、他の人のメッセージがこの件数に達するまでスキップされます。
p2-fields-messages = メッセージ
p2-fields-messages-unit = 件
p2-fields-at = 時刻
p2-fields-days = 曜日
p2-fields-days-hint = すべてオフのままにすると毎日動作します。
p2-fields-stream-reaches = 配信時間
p2-fields-uptime-note = 配信ごとに1回、その時点から2分以内に実行されます。
p2-fields-after-chat-opens = チャットを開いてから
p2-fields-seconds = 秒
p2-fields-seconds-unit = 秒
p2-fields-expression = 条件式
p2-fields-expression-hint = 保存済みのチャットフィルターと同じ書式です。例：{ $example }
p2-fields-command = コマンド
p2-fields-duration = 期間
p2-fields-category = カテゴリー
p2-fields-title = タイトル
p2-fields-description = 説明
p2-fields-duration-hint = 10m、2h、1dのように入力します。空欄の場合、フォローしている人なら誰でも発言できます。
p2-fields-seconds-hint = 3〜120。空欄は30です。
p2-fields-argument = 引数
p2-fields-own-timed-note = 自分のチャンネルでのタイマーまたは時刻指定のときに使え、チャンネルの所有者として実行されます。
p2-fields-to = 宛先
p2-fields-to-hint = ウィスパーをやり取りしたことのある相手です。ウィスパーに返信するには「送信者」のままにします。
p2-fields-to-hint-empty = ウィスパーをやり取りしたことのある相手です。ウィスパーに返信するには「送信者」のままにします。まだ誰もいません。自分で一度誰かにウィスパーを送ると、ここに表示されます。
p2-fields-sender = 送信者
p2-fields-message = メッセージ
p2-fields-for = 期間
p2-fields-timeout-hint = 1秒〜14日。永久BANにはなりません。
p2-fields-shorter = 短くする
p2-fields-longer = 長くする
p2-fields-reason = 理由
p2-fields-delete-note = このルールを発動させたメッセージを削除します。
p2-fields-shoutout-note = このルールを発動させた人（レイドの場合はレイドした人）にシャウトアウトを送ります。
p2-fields-pin-hint = オフのままにすると、配信が終わるまでピン留めされます。
p2-fields-unpin-after = しばらくしたらピン留めを外す
p2-fields-announcement = お知らせ
p2-fields-color = 色
p2-fields-chat = チャット
p2-fields-choose-chat = チャットを選択
p2-fields-wait = 待機
p2-fields-log-to-file = ファイルにも書き込む
p2-fields-log-to-file-desc = 1日1ファイル、最大5 MB、14日間保存されます。サポート用のzipには含まれません。
p2-fields-share-log = ログを共有
p2-fields-open-folder = フォルダーを開く
reminder-rule-actions-make-rule-tip = このリマインダーからテストモードのルールを作成します。リマインダーはオフになりますが、あとで再びオンにできます。
reminders-group-in-channel = { $channel } で
reminders-group-in-current-channel = 現在のチャンネルで
reminders-group-options = { $name } のオプション
reminders-group-turn-off = { $name } をオフにする
reminders-group-turn-on = { $name } をオンにする

# Settings: profile, reminders, chat preview composer
preview-composer-emote-deck-label = エモート、GIF、コマンド
profile-picture-preview-caption-always = リストも含め、すべての画像が動きます
profile-picture-preview-caption-hover = カードは動き、リストの画像は行にポインターを合わせている間だけ動きます
profile-picture-preview-caption-never = すべての画像が静止します
profile-picture-preview-caption-platform = 全員がそれぞれのプラットフォームの画像を表示します
profile-picture-preview-in-a-list = リスト内
profile-picture-preview-on-a-card = プロフィールカード上
profile-overview-age-years = { $years }年
profile-overview-age-months = { $months }か月
profile-overview-cake-today = 今日はケーキの日です。願いごとをどうぞ。
profile-overview-cake-tomorrow = ケーキの日は明日
profile-overview-cake-in-days = ケーキの日まであと{ $days }日
profile-overview-your-twitch = あなたの Twitch
profile-overview-their-twitch = { $name }のTwitch
profile-overview-hours-watched = 視聴時間
# Short unit after the number of hours watched
profile-overview-hours-unit = 時間
profile-overview-tap-for-another = タップで別の一言
profile-overview-account-recap = アカウントとまとめ
profile-overview-twitch-account = Twitch アカウント
profile-overview-twitch-age = Twitch 歴
profile-overview-joined = 登録日: { $date }
profile-overview-unknown = 不明
profile-overview-followers = フォロワー
profile-overview-account-type = アカウント種別
profile-overview-account-staff = Twitch スタッフ
profile-overview-account-partner = パートナー
profile-overview-account-affiliate = アフィリエイト
profile-overview-account-viewer = 視聴者
profile-overview-lifetime = StreamNook でのこれまで
profile-overview-all-time-activity = 通算の活動
profile-overview-channel-points = チャンネルポイント
profile-overview-across-channels = { $count }チャンネル分
profile-overview-start-tracking = 配信を見ると集計が始まります
profile-overview-messages-sent = 送信メッセージ
profile-overview-into-the-void = 虚空へ
profile-overview-streams-watched = 視聴した配信
profile-overview-subs-gifted = ギフトしたサブスク
profile-overview-drops-claimed = 受け取ったDrops
profile-overview-cosmetics = コスメ
profile-overview-cosmetics-caption = ペイント{ $paints }、バッジ{ $badges }、StreamNook { $owned }
profile-overview-favorite-channel = お気に入りチャンネル
profile-overview-favorite-hours = { $hours }時間視聴
profile-overview-most-points = 最多ポイント
profile-overview-points-banked = チャンネルポイントを貯蓄中
profile-overview-member-rank = メンバー番号
profile-overview-member = StreamNook メンバー
profile-overview-accolades = アコレード
profile-overview-accolades-unlocked = { $earned } / { $total } 解除済み
profile-overview-show-fewer = 表示を減らす
profile-overview-show-all = { $total }件すべて表示（未解除{ $locked }件）
profile-settings-chat-color-failed = チャットの色を変更できませんでした: { $error }
profile-settings-capture-stats = ({ $frames }フレーム、{ $fps } fps)
# { $stats } is a short note such as "(120 frames, 30 fps)", or empty
profile-settings-copied-gif = プロフィールのGIFをクリップボードにコピーしました{ $stats }
profile-settings-copied-image = プロフィール画像をクリップボードにコピーしました{ $stats }
profile-settings-saved-gif = プロフィールのGIFをダウンロードに保存しました{ $stats }
profile-settings-saved-image = プロフィール画像をダウンロードに保存しました{ $stats }
profile-settings-capture-failed = プロフィールをキャプチャできませんでした
profile-settings-tier-aura = ティアオーラ
profile-settings-7tv-paint = 7TV ペイント
profile-settings-unlocked-by-named = アコレード「{ $name }」で獲得
profile-settings-unlocked-by-accolade = アコレードで獲得
profile-settings-subscriber-atmosphere = サブスク限定アトモスフィア
profile-settings-waiting = Twitch から応答があり次第、プロフィールが表示されます。
profile-settings-sign-in-prompt = サインインすると、Twitch バッジ、7TV コスメ、StreamNook のアイデンティティを管理できます。
profile-settings-sign-in-twitch = Twitch でサインイン
profile-settings-copy-still = 静止画としてコピー
profile-settings-copy-animated = アニメーション WebP としてコピー
profile-settings-nothing-animated = このカードには動くものがありません
profile-settings-tab-overview = 概要
profile-settings-tab-customize = カスタマイズ
profile-settings-go-to-channel = 自分のチャンネルへ
profile-settings-your-chat = あなたのチャット
profile-settings-avatar-alt = プロフィール画像
profile-settings-paint-tooltip = ペイント: { $name }
# Abbreviation for "number" printed before the member number on the profile card
profile-settings-number-sign = No.
profile-settings-customize-intro = アイデンティティをカスタマイズします。チャットで名前の横に表示するものを選べます。
profile-settings-show-live-preview = ライブプレビューを表示
profile-settings-recording = プロフィールを録画中…
profile-settings-finalizing = 仕上げ中…
profile-settings-keep-visible = このウィンドウを表示したままにしてください。アプリを切り替えたりカードを隠したりすると、キャプチャに映ります。
profile-settings-private-view = これはあなただけが見るビューです。非表示にしたセクションもここでは表示されます。他のメンバーに見える内容をそのまま確認するには、ライブプレビューを開いてください。
profile-settings-badges-and-paints = バッジとペイント
profile-settings-badges-and-paints-note = チャットで名前の横に表示するものを選びます。
profile-settings-no-matches = 「{ $query }」に一致するものはありません。
profile-settings-open-sn-badges = StreamNook バッジを開く
profile-settings-badges = バッジ
profile-settings-wear-no-sn-badge = StreamNook バッジを付けない
profile-settings-how-subscription = StreamNook のサブスクに含まれます。
profile-settings-how-donation = StreamNook への寄付に含まれます。
profile-settings-how-not-earned = まだ獲得していません。
profile-settings-fund-prompt = バッジ集めやステータス自慢が好きですか？
profile-settings-fund-button = カオスを応援する
profile-settings-chat-clients = チャットクライアント
profile-settings-open-twitch-profile = Twitch プロフィールを開く
profile-settings-refresh-twitch-badges = Twitch バッジを更新
profile-settings-global-badges = グローバルバッジ
profile-settings-loading-badges = バッジを読み込み中…
profile-settings-no-badges = 利用できるバッジはありません
profile-settings-chat-color = チャットの色
# { $color } is a hex color code such as #FF4500
profile-settings-custom-color = カスタム { $color }
profile-settings-edit-7tv = 7TV コスメを編集
profile-settings-connected = 接続済み
profile-settings-connecting = 接続中…
profile-settings-connect-to-edit = 接続して編集
profile-settings-paints = ペイント
profile-settings-paint-connect = { $name } - 接続して編集
profile-settings-your-look = 見た目
profile-settings-your-look-note = プロフィールの背景と、プロフィールとチャットを彩るアトモスフィアを設定します。
profile-settings-background = プロフィール背景
profile-settings-background-desc = プロフィールの背景だけを変えます。ティアオーラは無料で、装備中の 7TV ペイントを使えるのはサポーター特典です。ペイントが変わるのは背景のみで、チャットには影響しません。
profile-settings-get-subscriber = サブスクに登録
profile-settings-get-supporter = サポーターになる
profile-settings-atmospheres = アトモスフィア
profile-settings-atmospheres-desc = サブスク特典で、セットで楽しめます。アトモスフィアはプロフィールを彩り、同じアニメーションでチャットメッセージも飾ります。使用中のものをタップすると外せます。
profile-settings-hidden-challenge = 隠しチャレンジ
profile-settings-accolade = アコレード
profile-settings-active = 使用中
profile-settings-major-medallion = メジャーメダリオン
profile-settings-gilded-plaque = 金のプレート
profile-settings-enable-option = { $name }をオンにする
profile-settings-disable-option = { $name }をオフにする
profile-settings-tier-subscriber = サブスク
profile-settings-tier-supporter = サポーター
profile-settings-show-in-chat = 自分のチャットメッセージに表示
profile-settings-show-in-chat-desc = オフにすると、アトモスフィアはプロフィールとホバーカードにのみ表示されます。
profile-settings-hide-atmosphere = チャットでアトモスフィアを非表示にする
profile-settings-show-atmosphere = チャットでアトモスフィアを表示する
profile-settings-privacy = プライバシー
profile-settings-visibility = プロフィールの公開範囲
profile-settings-visibility-desc = アプリと streamnook.app の公開プロフィールに表示する項目を選びます。チャンネルポイント、Drops、サブスク、利用額は常に非公開です。
profile-settings-hide-stat = { $name }を非表示にする
profile-settings-show-stat = { $name }を表示する
reminders-settings-unit-seconds = 秒
reminders-settings-unit-minutes = 分
reminders-settings-unit-hours = 時間
reminders-settings-fewer-times = 回数を減らす
reminders-settings-more-times = 回数を増やす
reminders-settings-hide-reference = ヘルプを隠す
reminders-settings-show-reference = ヘルプを表示
reminders-settings-intro = あなたの名前で配信者のチャットにメッセージを投稿し、何かを知らせます。繰り返しタイマー、一定時間後、決まった時刻、配信が一定時間続いたとき、チャットにキーワードが出たときに投稿できます。<tag>/remind now <メッセージ></tag> で今すぐ投稿することもできます。
reminders-settings-open-automations = オートメーションで開く
reminders-settings-triggers-heading = 5つのトリガー
reminders-settings-trigger-interval-desc = そのチャットにいる間、繰り返しタイマーで投稿します（秒単位まで自由に設定できます）。
reminders-settings-trigger-delay-desc = チャットに参加してから決めた時間（秒、分、時間）がたつと、1回だけ投稿します。
reminders-settings-trigger-time-desc = 決めた時刻（24時間表記、現地時間）に、1日1回投稿します。
reminders-settings-trigger-uptime-desc = 視聴中の配信が決めた時間ライブを続けたとき、1回だけ投稿します。
reminders-settings-trigger-keyword-desc = 設定した単語やフレーズにチャットメッセージが一致したときに投稿します。
reminders-settings-repeat-heading = 複数回投稿する
# The bold word is the name of the Repeat control below, so it must match reminders-settings-repeat
reminders-settings-repeat-body = <b>繰り返し</b>を増やすと、同じ行を続けて何度も投稿し、配信者に気づいてもらいやすくなります。コピーには見えない文字が入っているため、Twitch に重複として拒否されず、チャット上では同じに見えます。
reminders-settings-placeholders-heading = メッセージに自動で入る部分
reminders-settings-placeholders-intro = カスタムコマンドと同じプレースホルダーです。配信者に @ でメンションするときに便利です:
reminders-settings-placeholder-channel = 配信者の名前
reminders-settings-placeholder-uptime = ライブ配信の経過時間（例: <b>2h 14m</b>）
reminders-settings-placeholder-title = 現在のタイトル
reminders-settings-placeholders-note = 視聴していない固定チャンネルでは、配信のプレースホルダーは空になります。
reminders-settings-chat-heading = チャットから設定する
# The words inside the tags are command syntax typed into chat and stay as they are; only the sample message and the <word> stand-in are translated
reminders-settings-chat-body = <tag>/remind every 20m Discord に遊びに来てね</tag> と入力すると、設定を開かずに作成できます。<tag>in 30m</tag>、<tag>at 21:00</tag>、<tag>uptime 2h</tag>、<tag>on <単語></tag>、<tag>now</tag> も使えます。どこかに <tag>x3</tag> を付けると3回投稿します。
reminders-settings-empty = リマインダーはまだありません。
reminders-settings-add-first = 最初のリマインダーを追加
reminders-settings-add-another = リマインダーを追加
reminders-settings-disable = リマインダーをオフにする
reminders-settings-enable = リマインダーをオンにする
reminders-settings-name-placeholder = リマインダー名（任意）
reminders-settings-name-label = リマインダー名
reminders-settings-delete = リマインダーを削除
reminders-settings-message-label = 投稿するメッセージ
# The three values are placeholders written in curly braces that the app fills in when it posts; they stay as given
reminders-settings-message-placeholder = チャットに投稿する内容。{ $channel }、{ $uptime }、{ $title } が使えます。
reminders-settings-post-every = 投稿の間隔:
reminders-settings-post-once = 参加してから
# Follows a number and a unit (seconds, minutes or hours): "Post once, 30 minutes after I join"
reminders-settings-after-join = 後に1回投稿
reminders-settings-post-at = 投稿する時刻:
reminders-settings-each-day = 毎日（24時間表記、現地時間）
reminders-settings-post-when-live = ライブ配信がこの時間続いたら投稿:
reminders-settings-keyword-placeholder = 監視する単語やフレーズ
reminders-settings-match = 一致の条件:
reminders-settings-match-contains = 含まれている
reminders-settings-match-word = 単語として一致
reminders-settings-match-exact = メッセージ全体が一致
reminders-settings-from = 送信者:
reminders-settings-from-anyone = 誰でも
reminders-settings-from-streamer = 配信者
reminders-settings-from-mods = モデレーターまたは配信者
reminders-settings-at-most-once = 再投稿までの最短間隔:
reminders-settings-repeat = 繰り返し
# Follows the repeat count: "Repeat 3 times"
reminders-settings-repeat-times = { $count ->
       *[other] 回
    }

# Settings: reorder lists, saved filters, themes, user lists, support, subscriptions and small pickers
reorder-list-how-to-click = スペースキーで持ち上げ、矢印キーで移動、スペースキーで置き、Esc でキャンセルします。2つのハンドルをクリックすると入れ替わります。
reorder-list-how-to-tap = スペースキーで持ち上げ、矢印キーで移動、スペースキーで置き、Esc でキャンセルします。2つのハンドルをタップすると入れ替わります。
reorder-list-grip-tooltip = ドラッグ、またはクリックで入れ替え
reorder-list-grip-swap-with = { $name } と入れ替える
reorder-list-grip-move = { $name } を移動（{ $total }件中{ $position }番目）
reorder-state-picked = { $name } を持ち上げました（{ $total }件中{ $position }番目）。
reorder-state-moved = { $name } を{ $total }件中{ $position }番目に移動しました。
reorder-state-dropped = { $name } を{ $total }件中{ $position }番目に置きました。
reorder-state-restored = 移動をキャンセルしました。{ $name } は{ $total }件中{ $position }番目に戻りました。
reorder-state-selected = { $name } を選択しました。入れ替える相手の行を選んでください。
reorder-state-swapped = { $name } と { $other } を入れ替えました。{ $name } は{ $total }件中{ $position }番目です。
reorder-state-swap-canceled = 入れ替えをキャンセルしました。
saved-filters-preset-mods-only = モデレーターのみ
saved-filters-preset-subs-only = サブスクライバーのみ
saved-filters-preset-vips-and-mods = VIP とモデレーター
saved-filters-preset-mentions-and-highlights = メンションとハイライト
saved-filters-preset-redemptions = 引き換え
saved-filters-preset-links = リンク
saved-filters-preset-events-only = イベントのみ
saved-filters-preset-no-commands = コマンドなし
saved-filters-empty = フィルターはまだありません。プリセットから始めるか、短い式で自分で書いてください。例: <code>{ $example1 }</code>、<code>{ $example2 }</code>、<code>{ $example3 }</code>
saved-filters-disable = フィルターを無効にする
saved-filters-enable = フィルターを有効にする
saved-filters-name-placeholder = フィルター名
saved-filters-remove = フィルターを削除
saved-filters-unsupported = StreamNook には { $fields } のデータがまだないため、空として扱われます。
saved-filters-new = 新しいフィルター
saved-filters-presets = プリセット:
section-nav-settings-sections = 設定のセクション
section-nav-page-sections = このページのセクション
smiley-style-picker-label = 顔文字スタイル
smiley-style-faces-of = { $name } の顔文字
smiley-style-faces = 顔文字
smiley-style-set-fallback = 顔文字セット
smiley-style-tile-prime = { $name }、Twitch Prime を開きます
smiley-style-open-failed = ブラウザーを開けませんでした。
smiley-style-switch-failed = Twitch で顔文字スタイルを変更できませんでした。しばらくしてからもう一度お試しください。
spellcheck-dictionary-update-failed = 辞書を更新できませんでした。
spellcheck-dictionary-intro = スペルチェックに教えた単語です。チャットの単語で「辞書に追加」を選ぶと自動で追加されます。
spellcheck-dictionary-add-placeholder = 単語を追加
spellcheck-dictionary-add-word = 単語を追加
spellcheck-dictionary-remove-word = { $word } を削除
badge-order-sync-stale = バッジの順番が別のウィンドウで変更されました。
badge-order-sync-order-error = バッジの順番を保存できませんでした。
badge-order-sync-hidden-error = バッジサービスの設定を保存できませんでした。
badge-order-editor-platform-badges = プラットフォームバッジ
badge-order-editor-reset = バッジの順番をリセットしました。
settings-opt-dynamic-island = Dynamic Island
settings-opt-toast = トースト
settings-opt-toast-sound = トースト + サウンド
settings-desc-highlights-for-streamnook-members-in-3982 = チャットで StreamNook メンバーをハイライトし、開いている他のチャンネルで発言したときに通知します。
settings-desc-tells-you-when-another-streamnook-b052 = 開いているけれど見ていないチャンネルで他の StreamNook メンバーが発言したときにお知らせし、すぐそこへ移動できます。
settings-row-chat-translation = チャット翻訳
settings-desc-chat-is-translated-on-this-e541 = チャットはこの端末上で翻訳されるため、チャットの内容がどこかに送られることはありません。ダウンロードされるのは言語ファイルだけで、StreamNook のサーバーから取得します。
settings-desc-a-language-downloads-the-first-3da5 = 言語は初めて必要になったときにダウンロードされ、読んでいる内容はリクエストに含まれません。ダウンロード済みの言語は、チャット > チャット翻訳で確認・削除できます。
subscriptions-section-gift = ギフト
subscriptions-section-tier = ティア { $tier }
subscriptions-section-title = サブスクリプション
subscriptions-section-channel-count = { $count }チャンネル
subscriptions-section-twitch-subscriptions = twitch サブスクリプション
subscriptions-section-loading = サブスクリプションを読み込み中…
subscriptions-section-none = サブスクリプションが見つかりません。
subscriptions-section-poured = Twitch への支出
subscriptions-section-estimated = 合計{ $count ->
   *[other] { $shown }
}か月分の推定額
subscriptions-section-estimate-note = ティアの価格に、各チャンネルでのサブスク累計月数を掛けた金額です。現在の Prime とギフトは除外され、過去のサブスクはティアの価格で計算されます（Prime やギフトだったかは取得できません）。米国の価格を前提にしているため、目安としてご覧ください。
subscriptions-section-paid = 有料 { $count }件
subscriptions-section-gifted = ギフト { $count }件
subscriptions-section-past = 過去 { $count }件
subscriptions-section-hide = チャンネルを隠す
subscriptions-section-show-all = 全{ $count }チャンネルを表示
subscriptions-section-ended = { $label }（終了）
# Short for months, after a number
subscriptions-section-months-short = { $count }か月
support-settings-community = コミュニティ
support-settings-join-title = コミュニティに参加しよう
support-settings-join-copy = ヘルプの相談、機能のリクエスト、アップデート情報のチェック、他の StreamNook ユーザーとの交流ができます。
support-settings-online = オンライン <n>{ $count }</n>人
support-settings-members = メンバー <n>{ $count }</n>人
support-settings-join-discord = Discord に参加
support-settings-device-version = { $name } · バージョン { $version }
support-settings-logs-saved = ダウンロードフォルダに保存しました。
support-settings-logs-empty = まだ何も記録されていません。
support-settings-logs-failed = ログを取得できませんでした。もう一度お試しください。
support-settings-save-to-downloads = ダウンロードに保存
support-settings-open-logs-folder = ログフォルダを開く
support-settings-read-it = 読む
theme-creator-edit-title = テーマを編集
theme-creator-create-title = カスタムテーマを作成
theme-creator-subtitle = すべての色を調整して、理想の見た目を作りましょう
theme-creator-name = テーマ名
theme-creator-name-placeholder = マイカスタムテーマ
theme-creator-base = ベースのテーマから始める
theme-creator-base-label = ベースのテーマ
theme-creator-reset-tooltip = ベースのテーマに戻す
theme-creator-glass-effect = ガラス効果
# { $value } is a percentage
theme-creator-glass-opacity = ガラスの不透明度: { $value }
theme-creator-glass-hover-opacity = ガラスの不透明度（ホバー時）: { $value }
theme-creator-glass-active-opacity = ガラスの不透明度（選択時）: { $value }
theme-creator-delete = テーマを削除
theme-creator-update = テーマを更新
theme-creator-save = テーマを保存
theme-creator-preview-note = ✨ 変更はリアルタイムでプレビューされます。保存するとテーマが残ります。
theme-creator-section-core = 基本の色
theme-creator-section-surface = サーフェスの色
theme-creator-section-text = 文字の色
theme-creator-section-accent = アクセントカラー
theme-creator-section-border = 枠線の色
theme-creator-section-semantic = 状態の色
theme-creator-section-scrollbar = スクロールバー
theme-creator-section-highlight = ハイライトの色
theme-creator-color-background = 背景
theme-creator-color-background-secondary = 背景（2番目）
theme-creator-color-background-tertiary = 背景（3番目）
theme-creator-color-surface = サーフェス
theme-creator-color-surface-hover = サーフェス（ホバー）
theme-creator-color-surface-active = サーフェス（選択中）
theme-creator-color-text-primary = 文字（メイン）
theme-creator-color-text-secondary = 文字（サブ）
theme-creator-color-text-muted = 文字（控えめ）
theme-creator-color-accent = アクセント
theme-creator-color-accent-hover = アクセント（ホバー）
theme-creator-color-accent-muted = アクセント（控えめ）
theme-creator-color-border = 枠線
theme-creator-color-border-light = 枠線（明）
theme-creator-color-border-subtle = 枠線（淡）
theme-creator-color-success = 成功
theme-creator-color-warning = 警告
theme-creator-color-error = エラー
theme-creator-color-info = 情報
theme-creator-color-scrollbar-thumb = スクロールバー（つまみ）
theme-creator-color-scrollbar-track = スクロールバー（トラック）
theme-creator-color-pink = ピンク
theme-creator-color-purple = パープル
theme-creator-color-blue = ブルー
theme-creator-color-cyan = シアン
theme-creator-color-green = グリーン
theme-creator-color-yellow = イエロー
theme-creator-color-orange = オレンジ
theme-creator-color-red = レッド
theme-settings-font-loading = { $family } を読み込み中…
theme-settings-font-not-found = { $family } という名前の Google フォントはありません
theme-settings-font-unreachable = Google Fonts に接続できませんでした。オンラインになってからもう一度お試しください。
theme-settings-edit-named = { $name } を編集
theme-settings-edit-theme = テーマを編集
theme-settings-custom-font-tip-phone = Google Fonts の無料フォントなら何でも入力できます。
theme-settings-custom-font-tip-desktop = フォント名を入力してください。無料フォントは自動で読み込まれ、この PC にインストール済みのフォントも使えます。
theme-settings-font-name = フォント名
theme-settings-font-placeholder = 例: Poppins
theme-settings-font-aria = カスタムフォント名
theme-settings-font-help-phone = fonts.google.com の無料フォントなら、正確な名前を入力するだけで使えます。一度読み込むと、この端末に保存されます。
theme-settings-font-help-desktop = fonts.google.com の無料フォントなら、正確な名前を入力するだけで使えます。この PC にインストール済みのフォントも、ダウンロードなしで使えます。
theme-settings-custom-color = カスタムカラー
title-bar-tuck-preview-caption = ポインターが上端に届くと、バーが戻ります
top-emotes-section-title = よく使うエモート
top-emotes-section-summary = { $unique ->
   *[other] エモート{ $uniqueShown }種類
} · 使用{ $totalShown }回
top-emotes-section-most-used = チャットでよく使われています
top-emotes-section-empty = チャットに参加すると、よく使うエモートが記録されます。
user-commands-settings-hide-reference = リファレンスを隠す
user-commands-settings-show-reference = リファレンスを表示
user-commands-settings-intro-phone = 自分だけのコマンドを作れます。トリガー「lurk」にテキスト「ROM中です、すぐ戻ります」を設定すると、/lurk と入力したときにそのテキストが代わりに送信されます。
user-commands-settings-intro = 自分だけのコマンドを作れます。トリガー <code>lurk</code> に展開テキスト <code>ROM中です、すぐ戻ります</code> を設定すると、<code>/lurk</code> と入力したときにそのメッセージが代わりに送信されます。
user-commands-settings-words-title = 入力された言葉の取り出し
user-commands-settings-words-numbered = コマンドの後ろに入力された言葉には番号が付きます。コマンド <tag>so</tag> を作り、誰かが <tag>/so jane は 最高</tag> と入力すると、<tag>{ $one }</tag> は <b>jane</b>、<tag>{ $two }</tag> は <b>は</b>、<tag>{ $three }</tag> は <b>最高</b> になります。
user-commands-settings-words-onward = ある言葉から後ろをすべて使うには、<tag>{ $twoPlus }</tag>（<b>は 最高</b> になります）または <tag>{ $star }</tag>（<b>jane は 最高</b> になります。<tag>{ $onePlus }</tag> と同じです）を使います。
user-commands-settings-auto-title = 自動で入る情報
user-commands-settings-auto-note = 自動的に置き換えられます。入力する必要はありません。
user-commands-settings-token-user = あなたの表示名
user-commands-settings-token-user-id = あなたの Twitch 数値 ID
user-commands-settings-token-channel = 視聴中のチャンネル
user-commands-settings-token-channel-id = そのチャンネルの Twitch 数値 ID
user-commands-settings-token-stream-title = 配信者の配信タイトル
user-commands-settings-token-stream-game = 配信者のカテゴリー
user-commands-settings-token-stream-uptime = 配信を始めてからの時間（例: <b>2時間14分</b>）
user-commands-settings-auto-offline = チャンネルがオフラインのとき、配信に関する項目は空になります。
user-commands-settings-literal-title = { $open } や { $close } をそのまま送る
user-commands-settings-literal-body = 2つ重ねて入力します。<tag>{ $openTwice }</tag> は <tag>{ $open }</tag> を1つ、<tag>{ $closeTwice }</tag> は <tag>{ $close }</tag> を1つ送信します。
user-commands-settings-examples-title = 使用例
user-commands-settings-example-shoutout = トリガー <tag>so</tag> に展開テキスト <tag>@{ $one } さんを紹介します。twitch.tv/{ $one } でフォローしてね</tag> を設定した場合。
user-commands-settings-example-shoutout-result = <tag>/so jane</tag> と入力すると、<b>@jane さんを紹介します。twitch.tv/jane でフォローしてね</b> が送信されます。
user-commands-settings-example-title = トリガー <tag>title</tag> に展開テキスト <tag>{ $title }（{ $game } をプレイ中、配信時間 { $uptime }）</tag> を設定した場合。
user-commands-settings-example-title-result = <tag>/title</tag> と入力すると、現在のタイトル、ゲーム、配信時間が送信されます。トリガーの後ろに言葉は不要です。
user-commands-settings-example-day = トリガー <tag>day</tag> に展開テキスト <tag>{ $onePlus }一日を！</tag> を設定した場合。
user-commands-settings-example-day-result = <tag>/day とても素敵な</tag> と入力すると、<b>とても素敵な一日を！</b> が送信されます。
user-commands-settings-checkboxes-title = 各コマンドの2つのチェックボックス
user-commands-settings-checkbox-slash = <b>先頭に / が必要</b> は初期状態でオンです。オフにすると、スラッシュなしの普通のメッセージでもトリガーが働きます。トリガー <tag>lurk</tag> でオフにすると、<b>lurk</b> と入力するだけでメッセージが送信されます。
user-commands-settings-checkbox-suffix = <b>メッセージの末尾でも反応</b> をオンにすると、トリガーがメッセージの最後の言葉のときにも働きます。発言の最後に決まり文句を付けるショートカットに便利です。
user-commands-settings-empty = カスタムコマンドはまだありません。
user-commands-settings-add-first = 最初のコマンドを追加
user-commands-settings-warn-overrides = 「/{ $trigger }」は組み込みコマンドでもあります。あなたのコマンドが優先されます。
user-commands-settings-warn-built-in = トリガー「/{ $trigger }」は組み込みコマンドのため、実行されません。
user-commands-settings-warn-duplicate = 別のコマンドがすでに「/{ $trigger }」を使っています。最初のものだけが実行されます。
user-commands-settings-disable = コマンドを無効にする
user-commands-settings-enable = コマンドを有効にする
user-commands-settings-trigger = トリガー
user-commands-settings-delete = コマンドを削除
user-commands-settings-message-label = 送信するメッセージ
user-commands-settings-message-placeholder = このコマンドがチャットに送る内容です。{ $tokens } が使えます。
user-commands-settings-description-label = 説明（任意）
user-commands-settings-description-placeholder = 選択リストでコマンドの横に表示されます
user-commands-settings-require-slash = 先頭に <code>/</code> が必要
user-commands-settings-also-match-end = メッセージの末尾でも反応
user-commands-settings-add-another = コマンドをもう1つ追加
user-highlights-settings-empty = ユーザーのハイライトはまだありません。
user-highlights-settings-add-first = 最初のユーザーを追加
user-highlights-settings-disable = ユーザーのハイライトを無効にする
user-highlights-settings-enable = ユーザーのハイライトを有効にする
user-highlights-settings-color = ハイライトの色
user-highlights-settings-delete = ユーザーのハイライトを削除
user-highlights-settings-keep-tinted = 色を残す
user-highlights-settings-label-prefix = ユーザーのハイライト
user-highlights-settings-add-another = ユーザーをもう1人追加
user-overrides-settings-empty-click = ニックネームはまだありません。チャットでユーザー名をクリックしてプロフィールカードを開き、ニックネームを設定してください。
user-overrides-settings-empty-tap = ニックネームはまだありません。チャットでユーザー名をタップしてプロフィールカードを開き、ニックネームを設定してください。
user-overrides-settings-no-nickname = （ニックネームなし）
user-overrides-settings-clear = { $name } のニックネームを解除

# Settings > Automations: rule editor, rules list, Try a message
labels-section-in-chat = チャット内
labels-section-moderate = モデレート
labels-section-just-for-you = 自分だけに
labels-help-reply = きっかけのメッセージに返信
labels-help-send = このチャットまたは別のチャットに1行投稿
labels-help-whisper = 非公開のメッセージ
labels-help-announce = 色付きのお知らせ
labels-help-command = タイトル、カテゴリー、マーカーなど
labels-help-shoutout = きっかけの人にシャウトアウト
labels-help-pin = メッセージをピン留め
labels-help-timeout = 送信者をタイムアウト
labels-help-delete = メッセージを削除
labels-help-notify = ここにカード、またはシステム通知
labels-help-speak = このデバイスで読み上げ
labels-help-highlight = チャット内のメッセージに色を付ける
labels-help-log = アクティビティまたはファイルに書き込む
labels-help-wait = 次のステップの前に一時停止
labels-help-join-chat = ルールのためにチャットに参加したままにする
labels-help-leave-chat = チャットの参加維持をやめる
labels-role-broadcaster = 配信者
labels-role-moderator = モデレーター
labels-role-vip = VIP
labels-role-subscriber = サブスクライバー
labels-role-viewer = その他の全員
labels-event-sub = 新規サブスク
labels-event-resub = サブスク継続
labels-event-gift = サブスクギフト
labels-event-gift-bomb = まとめてサブスクギフト
labels-event-raid = レイド
labels-event-cheer = チアー
labels-event-announcement = お知らせ
labels-event-super-chat = Super Chat
labels-event-super-sticker = スーパーステッカー
labels-event-membership = 新規メンバー
labels-event-member-gift = ギフトメンバーシップ
labels-event-tiktok-gift = ギフト
labels-event-tiktok-follow = フォロー
labels-event-tiktok-share = シェア
labels-action-name-reply = 返信する
labels-action-name-send = メッセージを投稿する
labels-action-name-notify = 通知する
labels-action-name-speak = 音声で読み上げる
labels-action-name-highlight = メッセージをハイライトする
labels-action-name-command = コマンドを実行する
labels-action-name-whisper = ウィスパーを送る
labels-action-name-timeout = タイムアウトにする
labels-action-name-delete = メッセージを削除する
labels-action-name-pin = メッセージをピン留めする
labels-action-name-announce = お知らせを投稿する
labels-action-name-shoutout = シャウトアウトする
labels-action-name-join-chat = チャットに参加したままにする
labels-action-name-leave-chat = チャットの参加を解除する
labels-action-name-wait = 待つ
labels-action-name-log = 記録する
labels-action-word-reply = 返信
labels-action-word-send = 投稿
labels-action-word-notify = 通知
labels-action-word-speak = 読み上げ
labels-action-word-highlight = ハイライト
labels-action-word-command = 実行
labels-action-word-whisper = ウィスパー
labels-action-word-timeout = タイムアウト
labels-action-word-delete = 削除
labels-action-word-pin = ピン留め
labels-action-word-announce = お知らせ
labels-action-word-shoutout = シャウトアウト
labels-action-word-join = 参加
labels-action-word-leave = 退出
labels-action-word-wait = 待機
labels-action-word-log = 記録
labels-trigger-whisper = ウィスパーを受け取ったとき
labels-trigger-timer = 一定の間隔で
labels-trigger-clock = 指定した時刻に
labels-trigger-uptime = 配信が一定時間に達したとき
labels-trigger-delay = チャットを開いた後
labels-color-blue = 青
labels-color-green = 緑
labels-color-orange = オレンジ
labels-color-purple = 紫
rule-editor-trigger-mention = 誰かにメンションされたとき
rule-editor-trigger-message = 誰かが特定の言葉を書いたとき
rule-editor-trigger-first-message = 誰かが初めてチャットしたとき
rule-editor-trigger-channel-event = 誰かがサブスク、ギフト、レイド、チアーをしたとき
rule-editor-trigger-badge-drop = 新しいTwitchバッジが登場したとき
rule-editor-trigger-follow = 誰かにフォローされたとき
rule-editor-trigger-reward = 誰かが報酬を引き換えたとき
rule-editor-trigger-poll = 自分が投票を開始したとき
rule-editor-trigger-prediction = 自分が予想を開始したとき
rule-editor-trigger-live-change = チャンネルが配信を開始または終了したとき
rule-editor-mode-contains = これを含む
rule-editor-mode-any-word = これらのいずれかの単語
rule-editor-mode-all-words = これらすべての単語
rule-editor-mode-phrase = このフレーズ
rule-editor-mode-starts-with = これで始まる
rule-editor-mode-exact = メッセージ全体
rule-editor-mode-regex = 正規表現
rule-editor-scope-own = 自分のチャンネル
rule-editor-scope-these = 指定したチャンネル
rule-editor-scope-any-open = 開いているすべてのチャット
rule-editor-scope-watching = 視聴中の配信
rule-editor-min-resub-label = 継続月数
rule-editor-min-resub-suffix = か月以上
rule-editor-min-gift-bomb-label = まとめギフトの数
rule-editor-min-gift-bomb-suffix = 個以上
rule-editor-min-raid-label = レイドの人数
rule-editor-min-raid-suffix = 人以上
rule-editor-min-cheer-label = チアーの量
rule-editor-min-cheer-suffix = ビッツ以上
rule-editor-platforms-hint-social = YouTubeとTikTokのルールは、通知、記録、読み上げができます。
rule-editor-platforms-hint-posts = 投稿するルールは1つのプラットフォームで動作します。
rule-editor-platforms-hint-many = 監視するプラットフォームをすべて選びます。
rule-editor-fix-fields = 保存するには、マークされた項目を修正してください。
rule-editor-scope-hint-other = 自分以外のチャットへの投稿は、「他チャンネルへの投稿」がオンのときだけ行われます。
rule-editor-scope-hint-tray = ウィンドウをトレイに閉じても、開いていたチャットで応答し続けます。
rule-editor-summary-skips = { $count }人をスキップ
rule-editor-summary-only =
    { $count ->
       *[other] { $count }人のみ
    }
rule-editor-summary-hours = { $from }～{ $to }
rule-editor-summary-people-hours-chat = スキップまたは応答する人、共有チャット、時間帯
rule-editor-summary-people-hours = スキップまたは応答する人、時間帯
rule-editor-shared-chat = 共有チャット
rule-editor-shared-chat-desc = 共有チャットに参加している他のチャンネルのメッセージにも応答します。
rule-editor-pace-per-chat = チャットごとに{ $time }
rule-editor-pace-per-person = 1人につき{ $time }
rule-editor-pace-per-hour = 1時間に最大{ $count }回
rule-editor-back = オートメーション
rule-editor-name = 名前
rule-editor-name-placeholder = ルールに名前を付ける
rule-editor-new-rule-note = 新しいルールはテストで始まるので、まず動作を確認できます。
rule-editor-use-saved = 保存済みのバージョンを使う
rule-editor-block-when = いつ
rule-editor-trigger = きっかけ
rule-editor-match = 一致条件
rule-editor-words = 単語
rule-editor-match-case = 大文字と小文字を区別
rule-editor-match-case-desc = 大文字も一致する必要があります。
rule-editor-replies-count = 返信も対象
rule-editor-replies-count-desc = 自分のメッセージへの返信もメンションとして扱います。
rule-editor-first-message-note = チャットでの各ユーザーの最初のメッセージに反応します。
rule-editor-events = イベント
rule-editor-block-only-if = 条件
rule-editor-badge-note = 自分のチャンネルで、配信中のみ。バッジのルールは常にこの動作です。
rule-editor-platforms = プラットフォーム
rule-editor-where = 場所
rule-editor-remove-chat = { $name } を削除
rule-editor-add-channel = チャンネルを追加
# Who sent the message: the roles the rule answers to
rule-editor-from-roles = 送信者
rule-editor-from-roles-hint = すべてオフにすると、誰にでも応答します。
rule-editor-only-live = 配信中のみ
rule-editor-only-live-desc = そのチャットの配信が配信中のときだけ。
rule-editor-only-away = 離席中のみ
rule-editor-only-away-desc-mobile = 離席の設定は、オートメーションのページか /afk で行います。
rule-editor-only-away-desc = 離席の設定は、オートメーションのページ、/afk、またはトレイから行います。
rule-editor-only-open = 開いているチャットのみ
rule-editor-only-open-desc = ルールのためだけに StreamNook が開いているチャットは対象外です。リマインダーも同じ動作です。
rule-editor-more-conditions = その他の条件
rule-editor-skip-people = スキップする人
rule-editor-skip-people-hint = 名前をカンマで区切ります。
rule-editor-only-people = 対象にする人
rule-editor-only-people-hint = 空のままにすると、誰にでも応答します。
rule-editor-hours-toggle = 特定の時間帯のみ
rule-editor-hours-toggle-desc = お使いの現地時間です。
# The time the hours window starts
rule-editor-hours-from = 開始
# The time the hours window ends
rule-editor-hours-to = 終了
rule-editor-days = 曜日
rule-editor-days-hint = すべてオフにすると毎日になります。終了が開始より前の場合は、日付をまたいで動作します。
rule-editor-pace = ペースとクールダウン
rule-editor-chat-cooldown = チャットごとのクールダウン
rule-editor-chat-cooldown-hint = 同じチャットで2回応答するまでの間隔です。
rule-editor-person-cooldown = 人ごとのクールダウン
rule-editor-person-cooldown-hint = 同じ人に再び応答するまでの間隔です。
rule-editor-most-an-hour = 1時間あたりの上限
rule-editor-longest-wait = 最長の待ち時間
rule-editor-longest-wait-hint = 送信できる空きを待つ最長時間です。超えるとスキップします。
rule-editor-unit-seconds = 秒
rule-editor-unit-times = 回
rule-editor-vary = 繰り返しを変える
rule-editor-vary-desc = 見えないマークを加えて、Twitchが同じ行を2回続けて受け付けるようにします。
rule-editor-filter-expression = フィルター式
rule-editor-filter-expression-summary = 保存したチャットフィルターの記述言語
rule-editor-block-do = 実行内容
rule-editor-actions-count = { $count }/{ $max }
rule-editor-add-step = ステップを追加
rule-editor-block-send-as = 送信アカウント
rule-editor-kick-connected = 連携済みのKickアカウントです。ペースとクールダウンはこのアカウントで数えます。
rule-editor-kick-connect = このルールを実行するには、設定でKickアカウントを連携してください。
rule-editor-send-as-note = ペースとクールダウンは、発言するアカウントで数えます。
rule-editor-account-main = { $login }（メインアカウント）
rule-editor-account-signed-out = { $name }（サインアウト中）
rule-editor-delete-rule = ルールを削除
rule-editor-keep-it = 残す
rule-editor-saving = 保存中
rule-list-edit = { $name } を編集
rule-list-edit-unnamed = このルールを編集
rule-list-options = { $name } のオプション
rule-list-options-unnamed = ルールのオプション
rule-list-turn-off = { $name } をオフにする
rule-list-turn-on = { $name } をオンにする
try-it-event-sub = 新規サブスク
try-it-event-resub = サブスク継続
try-it-event-gift = サブスクギフト
try-it-event-gift-bomb = まとめてサブスクギフト
try-it-event-raid = レイド
try-it-event-cheer = チアー
try-it-event-announcement = お知らせ
try-it-amount-months = 月数
try-it-amount-gifts = ギフト数
try-it-amount-viewers = 視聴者数
try-it-amount-bits = ビッツ数
try-it-message = メッセージ
try-it-message-placeholder-mention = @{ $name } いますか？
try-it-message-placeholder = こんにちは
try-it-chat = チャット
try-it-chat-placeholder = チャンネル
try-it-sent-by = 送信者
try-it-sender-placeholder = 視聴者
try-it-roles = 相手のロール
try-it-roles-hint = すべてオフにすると、一般の視聴者になります。
try-it-first-message = ここでの最初のメッセージ
try-it-first-message-desc = これまでここでチャットしたことがないかのように扱います。
try-it-event = イベント
try-it-try-with = 試すバッジ
try-it-try-with-hint = 最近のバッジドロップです。バッジのルール用です。
try-it-no-badge = バッジなし
try-it-badge-earnable = { $name }（獲得可能）
try-it-badge-announced = { $name }（告知済み）
try-it-run = 試す
try-it-running = 試行中
try-it-nothing-sent = 送信、カウント、受け取りは行われません。
try-it-no-rules = 試せるルールはまだありません。
try-it-would-act = 動作する
try-it-wouldnt-act = 動作しない
what-changes-title = 変更点
what-changes-intro = このルールはリマインダーから作成され、テストで始まります。次の点が以前と異なります。
what-changes-got-it = 了解

# iPhone Chat: composer, emote picker, image upload, replies
ios-chat-composer-write-message = メッセージを書く
ios-chat-composer-finish-message = メッセージを書き終える
# $name is the person being replied to, with an @ in front
ios-chat-composer-replying-to = { $name } に返信中
# $text is the text kept aside while a command chip fills the message box
ios-chat-composer-kept = 保存中: { $text }
ios-chat-composer-kept-hint = 入力欄に戻します
ios-chat-composer-kept-discard = 保存したテキストを破棄
ios-chat-composer-may-not-have-posted = 投稿されていない可能性があります
ios-chat-composer-checking-posted = 投稿を確認中…
ios-chat-composer-restore = 元に戻す
ios-chat-composer-put-in-box = 入力欄に戻す
# $seconds is how long slow mode still holds the next message back
ios-chat-composer-slow-mode-wait = スローモード：{ $seconds }秒後に再送信できます
ios-chat-composer-chat-options = チャットのオプション
ios-chat-composer-send-again-in =
    { $seconds ->
       *[other] { $seconds }秒後に再送信できます
    }
# $count is the number of bits, $amount the same number written for the reader
ios-chat-composer-cheer-bits =
    { $count ->
       *[other] { $amount }ビッツをチアー
    }
ios-chat-composer-send = 送信
ios-chat-composer-show-keyboard = キーボードを表示
ios-chat-composer-hide-keyboard = キーボードを隠す
ios-chat-composer-inbox-close = 受信ボックスを閉じる
ios-chat-composer-inbox-new = 受信ボックス、新着{ $count }件
ios-chat-composer-inbox = 受信ボックス
ios-chat-composer-options-new = チャットのオプション、受信ボックスに新着{ $count }件
ios-chat-composer-kick-waiting = サインインをお待ちしています
ios-chat-composer-kick-sign-in = Kickにサインインしてチャット
# $count is how many characters are typed, $limit the most one message can hold
ios-chat-composer-characters = { $limit }文字中{ $count }文字
ios-chat-composer-emote-button-gifs = エモート、絵文字、GIF
ios-chat-composer-emote-button = エモートと絵文字
ios-chat-composer-emote-button-gif-link = エモートとGIF、メッセージにGIFリンクあり
# $name is an emote that is trending in this chat
ios-chat-composer-emote-button-gifs-trending = エモート、絵文字、GIF、トレンド：{ $name }
ios-chat-composer-emote-button-trending = エモートと絵文字、トレンド：{ $name }
# Names a suggestion that is a person in the chat, not an emote
ios-chat-composer-chatter = チャッター
ios-chat-composer-swipe-more = スワイプでさらに表示、タップで使用
ios-chat-composer-tap-to-use = タップで使用
ios-chat-composer-model-restricted = チャットが制限されています
# $name is the room the message box writes to
ios-chat-composer-model-message-target = { $name } へメッセージ
ios-chat-composer-model-sent-pinned = 送信してピン留めしました
# $command is a slash command such as /ban, $why says what went wrong
ios-chat-composer-model-command-failed = { $command } は実行されませんでした: { $why }
ios-chat-composer-model-not-a-command = { $command } はここでは使えないコマンドです
ios-chat-composer-model-twitch-only = コマンドはTwitchのチャットでのみ使えます
# Said when a command got no answer at all, after "That command didn't run:"
ios-chat-composer-model-no-answer = 応答なし
ios-chat-composer-model-command-no-run = そのコマンドは実行されませんでした: { $why }
ios-chat-composer-model-not-on-iphone = { $command } はまだiPhoneでは使えません
ios-chat-composer-model-reload-no-stream = /reload: 視聴中のライブ配信がありません
ios-chat-composer-model-reloading = 配信とチャットを再読み込み中...
ios-chat-composer-model-send-or-clear = 先に { $command } を送信するか消してください
ios-chat-emote-picker-favorite-removed = { $name } をお気に入りから外しました
ios-chat-emote-picker-favorite-added = { $name } をお気に入りに追加しました
ios-chat-emote-picker-favorite-failed = お気に入りを更新できませんでした
ios-chat-emote-picker-section-emotes = エモート
ios-chat-emote-picker-section-images = 画像
ios-chat-emote-picker-gifs-still-show = 他の人が投稿したGIFは、これまでどおりチャットに表示されます。
ios-chat-emote-picker-gifs-load-failed = GIFを読み込めませんでした。
ios-chat-emote-picker-no-gifs = GIFが見つかりません
ios-chat-emote-picker-giphy-credit = Powered by GIPHY。GIFを選ぶとそのままチャットに投稿されます。
ios-chat-emote-picker-loading-gifs = GIFを読み込み中...
ios-chat-emote-picker-sending = 送信中...
ios-chat-emote-picker-loading-emotes = エモートを読み込み中...
ios-chat-emote-picker-no-emotes = エモートが見つかりません
ios-chat-emote-picker-no-emojis = 絵文字が見つかりません
ios-chat-emote-picker-searching = 検索中...
ios-chat-emote-picker-no-emoji = 絵文字が見つかりません
# $query is what the person typed in the search box
ios-chat-emote-picker-no-match = 「{ $query }」に一致するエモートが見つかりません
# $shown is how many results are drawn, $total how many matched
ios-chat-emote-picker-best-of = { $total }件中、上位{ $shown }件を表示しています。続けて入力すると絞り込めます。
ios-chat-emote-picker-show-all-emoji = 絵文字{ $count }件をすべて表示
ios-chat-emote-picker-empty-recent = 最近使ったエモートはまだありません。チャットで送ったエモートがここに表示されます。
ios-chat-emote-picker-empty-favorites = お気に入りはまだありません。エモートを長押しして追加できます。
ios-chat-emote-picker-unfavorite = お気に入りから外す
ios-chat-emote-picker-favorite = お気に入りに追加
ios-chat-emote-picker-insert = 挿入
ios-chat-image-upload-change-host = アップロード先を変更
ios-chat-image-upload-unreadable = その画像を開けませんでした。
ios-chat-restriction-timed-out = このチャットでタイムアウト中です
ios-chat-restriction-banned = このチャットではBANされています
# $time is a countdown such as 4:32
ios-chat-restriction-countdown = タイムアウト · { $time }後にチャットできます
# $reason is the moderator's reason, written by them
ios-chat-restriction-reason = 理由: { $reason }
# $name is the moderator who issued the timeout
ios-chat-restriction-by = タイムアウトを実行: { $name }
# $count is the number of bits, $amount the same number written for the reader
ios-cheer-bar-cheer-bits =
    { $count ->
       *[other] { $amount }ビッツをチアー
    }
ios-cheer-not-sent = { $amount }ビッツのチアーは送信されませんでした。
# $why is the reason the room gave
ios-composer-not-sent-line = メッセージは送信されませんでした: { $why }
ios-composer-no-room-toast = このチャンネルの配信を開くと、ここでコマンドを実行できます
ios-composer-emote-modifier-next = モディファイア：次のエモートに適用されます
ios-composer-emote-modifier-previous = モディファイア：前のエモートに適用されます
ios-composer-emote-zero-width = ゼロ幅
ios-composer-emote-locked = FFZサブスクライバー効果：ロック中
ios-composer-emote-unlisted = 非公開の7TVエモート
# $name is the emote the viewer's own personal emote stands in for
ios-composer-emote-replaced = 代わりにあなた専用の { $name } が表示されます
ios-composer-tab-all = すべて
ios-composer-tab-recent = 最近
ios-composer-tab-favorites = お気に入り
ios-gif-picker-tier-line = ティア2とティア3のサブスクライバーは、このチャンネルでGIFを投稿できます。
ios-gif-picker-unavailable = GIFを送信できませんでした。しばらくしてからもう一度お試しください。
# $seconds is how long until the next GIF can be sent
ios-gif-picker-slow-down = 少し待ってください。次のGIFは{ $seconds }秒後に送信できます。
ios-gif-picker-not-sent = そのGIFを送信できませんでした。
ios-own-line-held = モデレーターの確認待ちです
ios-own-line-unconfirmed = Twitchから応答がなかったため、投稿されている可能性があります
# Said after "Not sent:" when slow mode is why the message did not go
ios-own-line-slow-mode-on = スローモードがオンです
ios-own-line-messages-held = { $count }件のメッセージが保留中
ios-reply-swipe-hint = メッセージを左にスワイプして返信
ios-reply-swipe-hint-short = 左にスワイプして返信
ios-reply-swipe-hint-flipped = メッセージを右にスワイプして返信
ios-reply-swipe-hint-short-flipped = 右にスワイプして返信
ios-reply-thread-original-message = 元のメッセージ
ios-reply-thread-scrolled-out-body = （メッセージはチャット履歴から流れました）
ios-reply-thread-sheet-title = 返信スレッド
ios-reply-thread-sheet-no-replies = チャット履歴に返信はまだありません
ios-reply-thread-sheet-jump-hint = チャット内のこのメッセージへ移動します
ios-reply-thread-sheet-scrolled-out = 履歴の外
# $name wrote the message and $text is what it says
ios-reply-thread-sheet-label-scrolled-out = { $name }: { $text }、履歴の外

# iPhone Chat: room, rows, banners, tabs, filters
ios-chat-filters-no-commands-detail = コマンドのプレフィックスで始まるメッセージ
ios-chat-room-buffer-a-user = ユーザー
ios-chat-room-buffer-a-user-capital = ユーザー
ios-chat-room-buffer-message-deleted-reason = { $name } さんのメッセージが削除されました（{ $reason }）。
ios-chat-room-buffer-message-deleted = { $name } さんのメッセージがモデレーターによって削除されました。
ios-chat-room-buffer-timed-out-for = { $name } さんが { $length } のタイムアウトになりました。
ios-chat-room-buffer-banned = { $name } さんがBANされました。
ios-chat-room-buffer-chat-cleared = チャットがモデレーターによって消去されました。
ios-chat-rooms-models-streak-label = { $count }配信連続視聴
ios-chat-rooms-models-streak-milestone = 視聴ストリークの節目
ios-chat-rooms-models-gift-sub-from = { $name }さんからのギフトサブ
ios-chat-rooms-models-months-subscribed = サブスク{ $count }か月
ios-offline-room-last-live = 最終配信: { $when }
ios-offline-room-ago-years = { $count }年前
ios-offline-room-ago-weeks = { $count }週間前
ios-offline-room-ago-days = { $count }日前
ios-offline-room-ago-hours = { $count }時間前
ios-offline-room-ago-minutes = { $count }分前
ios-offline-room-today = 今日
ios-offline-room-next-stream = 次の配信 { $day } { $time }
ios-offline-room-waiting = { $shown }人がチャットで待機中
ios-streamnook-highlights-toast = #{ $channel } の { $name } (StreamNook)
ios-add-chat-sheet-shows-chat = このチャットを表示します
ios-add-chat-sheet-opens-chat = このチャットを開きます
ios-chat-banners-pinned-label = ピン留め: { $name }: { $text }
ios-chat-banners-pinned-collapse = ピン留めメッセージを折りたたみます
ios-chat-banners-pinned-show = ピン留めメッセージを表示します
# { $what } is a count of folded badges, such as "3 more badges"
ios-chat-list-view-show-badges = { $what }を表示
ios-chat-panel-replay = リプレイ
# { $time } is the point in the video the replayed chat is at
ios-chat-panel-chat-at = { $time } 時点のチャット
ios-chat-panel-held-moving = 押した瞬間にチャットが動いたため、一時停止しました。もう一度タップして選んでください。
ios-chat-panel-allow-failed = メッセージを許可できませんでした: { $error }
ios-chat-panel-deny-failed = メッセージを拒否できませんでした: { $error }
ios-chat-panel-badge-action = バッジ: { $name }
ios-chat-panel-fewer-recipients = 受取人の表示を減らす
ios-chat-panel-translate-again = もう一度翻訳する
ios-chat-panel-dismiss-translation = 翻訳のお知らせを閉じる
ios-chat-profile-sheet-inactive = 無効
ios-chat-profile-sheet-footer = プロフィールは、基本設定を変えずに表示とビューのフィルターを調整します。
ios-chat-rooms-older-than-buffer = メッセージがチャットのバッファより古いため表示できません
ios-chat-rooms-collapsed-or-hidden = メッセージは折りたたまれているか、表示設定により非表示です
ios-chat-rooms-hidden-by-both = メッセージはフィルターとアクティブなプロフィールにより非表示です
ios-chat-rooms-clear-and-default = クリアしてデフォルトに
ios-chat-rooms-hidden-by-filters = メッセージはアクティブなフィルターにより非表示です
ios-chat-rooms-active-profile = アクティブなプロフィール
# { $name } is the name of a chat profile
ios-chat-rooms-hidden-by-profile = メッセージは { $name } により非表示です
ios-chat-row-layout-not-sent = 送信されませんでした
# Follows the chatter's name in a row, so it starts with a verb
ios-chat-row-layout-cheered =
    が { $shown } { $count ->
       *[other] ビッツ
    }をチアーしました
# Follows the raider's name in a row
ios-chat-row-layout-raiding-with =
    が { $shown } { $count ->
       *[other] 人
    }の視聴者でレイドしています！
# Follows the raider's name in a row
ios-chat-row-layout-raiding = がレイドしています！
# Spoken after a list of gift recipients
ios-chat-row-layout-and-more = ほか { $count } 人
# Spoken after a chat message that was sent several times in a row
ios-chat-row-layout-repeated = { $count } 回繰り返し
ios-chat-row-layout-image = 画像
# Label under a Discord server's invite card, next to the number of people online
ios-chat-row-layout-online = オンライン
# Label under a Discord server's invite card, next to the number of members
ios-chat-row-layout-members = メンバー
ios-chat-row-layout-tally-online = オンライン { $shown } 人
ios-chat-row-layout-tally-members =
    { $count ->
       *[other] メンバー { $shown } 人
    }
ios-chat-row-layout-discord-server = Discordサーバー { $name }
ios-chat-row-text-timed-out-for = タイムアウト · { $length }
ios-chat-session-auto-translate-failed = 自動翻訳の設定を更新できませんでした
ios-chats-screen-sign-in = Twitchにサインインすると、チャットの閲覧と送信ができます。
ios-chats-screen-close = チャットを閉じる
ios-chats-screen-open-channel = { $name }のチャンネルを開く
ios-mention-jump-gone = そのメンションはメンションの一覧にもうありません。
ios-two-chats-switch-chat = チャットを切り替え
ios-two-chats-watch-stream = この配信を視聴
ios-two-chats-second-options = 2つ目のチャットのオプション
ios-two-chats-split = チャットの分割
ios-two-chats-split-value = 上のチャットが { $percent } パーセント
ios-two-chats-typing-in-named = { $name }、ここに入力中
ios-two-chats-type-in = { $name } に入力
ios-two-chats-typing-here = ここに入力中
ios-two-chats-live-watching = ライブ · 視聴者 { $shown } 人

# Legendary Emotes: the Emote Collection, Emote Chests and their notices.
legendary-collection-title = エモートコレクション
legendary-earlier-title = 以前のコレクションから
legendary-how-to-earn-title = エモートチェストの入手方法
legendary-open = 開ける
legendary-done = 完了
legendary-back = 戻る
legendary-new = 新規
legendary-duplicate = 重複
legendary-not-collected = 未獲得
legendary-share = シェア
legendary-strip-dismiss = 閉じる
legendary-intro-chest = ウェルカムエモートチェスト
legendary-entry-owned = エモートコレクション、{ $total }個中{ $owned }個
legendary-entry-chests =
    { $count ->
       *[other] エモートチェスト{ $count }個
    }
legendary-entry-results = 開けたエモートチェストが待っています
legendary-chests-line =
    { $count ->
       *[other] エモートチェスト{ $count }個を開けられます
    }
legendary-bonus-line = ボーナスエモートチェストまで重複 { $count }/{ $goal }
legendary-ends-days =
    { $count ->
       *[other] 残り{ $count }日で終了
    }
legendary-ends-hours =
    { $count ->
       *[other] 残り{ $count }時間で終了
    }
legendary-earn-subs = チャンネルをサブスクライブ: Tier 1 または Prime で1個、Tier 2 で2個、Tier 3 で5個のエモートチェスト。
legendary-earn-gifts = ギフトサブ: ギフトしたサブ1件ごとにエモートチェスト1個。
legendary-earn-streak = 5日間の視聴ストリークで無料のエモートチェスト1個、30日に1回。
legendary-earn-open = レジェンダリーエモートがあるチャンネルでエモートチェストを開けましょう。
legendary-empty-signed-out = エモートコレクションを見るには Twitch にサインインしてください。
legendary-empty-loading = エモートコレクションを集めています
legendary-empty-none = まだレジェンダリーエモートを持っていません。
legendary-wrong-account = Twitch のウェブサインインが別のアカウントのものです。エモートチェストを開けるには、もう一度サインインしてください。
legendary-notice-title = エモートチェスト
legendary-notice-chests =
    { $count ->
       *[other] エモートチェストを{ $count }個獲得しました
    }
legendary-notice-premium =
    { $count ->
       *[other] プレミアムエモートチェストを{ $count }個獲得しました
    }
alert-type-legendary_chests-title = エモートチェスト
alert-type-legendary_chests-detail = 開けられるエモートチェストを獲得したとき
settings-row-emote-chests = エモートチェスト
settings-desc-the-strip-above-the-chat-7350 = エモートチェストが待っているときにチャット欄の上に出る帯
settings-desc-within-a-few-minutes-of-0949 = 獲得から数分以内に、どの端末でも。クリックするとエモートコレクションが開きます。
legendary-open-error-signed-out = エモートチェストを開けるには、Twitchにもう一度サインインしてください。
legendary-open-error-no-channel = エモートチェストを開けるには、Twitchのチャットを開いてください。
legendary-open-error-already-opening = エモートチェストはすでに開封中です。
legendary-open-error-results-waiting = まず、開けたばかりのエモートチェストを確認してください。
legendary-open-error-none = 開けられるエモートチェストはありません
legendary-open-error-unavailable = ここではエモートチェストを利用できません。
legendary-open-error-other = エモートチェストを開けられませんでした。もう一度お試しください。
legendary-open-error-offline = オフラインです。何も開封されていません。
legendary-open-error-integrity = Twitchのセキュリティチェックで止められました。少し待ってからもう一度お試しください。
legendary-open-error-busy = Twitchが混み合っています。少し待ってからもう一度お試しください。
legendary-open-error-cannot-open-now = これらのエモートチェストは今は開けられません。
legendary-open-error-nothing-opened = 何も開封されませんでした。もう一度お試しください。
legendary-result-summary =
    { $count ->
       *[other] エモートチェストを{ $count }個開けました
    }
legendary-result-summary-with-duplicates =
    { $count ->
       *[other] { $summary }（重複は少なくとも{ $count }個）
    }
legendary-result-bonus-opened =
    { $count ->
       *[other] ボーナスエモートチェストを{ $count }個開けました
    }
legendary-result-bonus-progress =
    { $goal ->
       *[other] ボーナスエモートチェストまで重複 { $count }/{ $goal }
    }
legendary-result-late = エモートは準備中です。まもなくコレクションに表示されます。
legendary-share-in-channel = { $channel } のチャットでシェア
legendary-share-in-chat = チャットでシェア
legendary-share-error-gone = これらのエモートはもうシェアできません。
legendary-share-error-retry = チャットにシェアできませんでした。もう一度お試しください。
legendary-share-error-signed-out = チャットにシェアするには、Twitchにもう一度サインインしてください。
legendary-reel-stage-label = エモートチェスト開封
legendary-reel-opening = エモートチェストを開封中…
legendary-reel-chest-of = チェスト { $index }/{ $total }
legendary-reel-waiting = Twitchの応答を待っています…
legendary-reel-skip = スキップ
legendary-reel-skip-more = スキップ (残り{ $count })
legendary-reel-mute = 開封音をミュート
legendary-reel-unmute = 開封音のミュート解除
legendary-reel-use-in-chat = チャットで使う

## Emote catalog (Rust services/emote_standing.rs, services/emote_alerts.rs)

emote-catalog-strip-title = 今もらえるエモート
emote-catalog-earned-title = 最近もらったエモート
emote-catalog-progress = { $total }分中{ $done }分視聴
emote-catalog-legendary-progress = { $total }個中{ $owned }個収集
emote-catalog-open-campaign = キャンペーンを開く
emote-catalog-open-legendary = エモートコレクションを開く
emote-catalog-group-drops = Drops
emote-catalog-group-legendary = レジェンダリーエモート
emote-catalog-group-hype-train = ハイプトレイン
emote-catalog-group-events = Twitchイベント
emote-catalog-group-two-factor = 二段階認証
emote-catalog-group-prime = Prime Gaming
emote-catalog-group-turbo = Turbo
emote-catalog-group-channel = チャンネルエモート
emote-catalog-how-drops = 終了前にキャンペーンのチャンネルを視聴すると、そのエモートがもらえます。
emote-catalog-how-legendary = エモートチェストを開けて集めましょう。
emote-catalog-how-hype-train = ハイプトレインに参加すると、そのたびに新しいエモートが解放されることがあります。
emote-catalog-how-events = Twitchのイベントやお祝いの期間中に配布されます。
emote-catalog-how-two-factor = Twitchアカウントで二段階認証をオンにしてください。
emote-catalog-how-prime = PrimeをTwitchアカウントにリンクしてください。
emote-catalog-how-turbo = Twitch Turboに含まれます。
emote-catalog-how-channel = チャンネルをサブスクすると、そのエモートをどのチャットでも使えます。フォロワーエモートはそのチャンネルのチャットで使えます。
emote-catalog-owned-count =
    { $count ->
       *[other] { $count }個所持
    }
emote-catalog-owned-total =
    { $count ->
       *[other] エモート{ $count }個所持
    }
emote-catalog-channel-unknown = チャンネル
emote-catalog-catch-up = 残りの視聴時間
emote-catalog-catch-up-watching = 視聴
emote-catalog-catch-up-note = 始めたDropsだけを数えます。視聴時間はチャンネルが配信中の間だけ進みます。
emote-catalog-stale-note = エモートを更新できなかったため、前回の内容を表示しています。
emote-catalog-signed-out = もらえるエモートを見るにはTwitchにサインインしてください。
emote-catalog-connect-drops = エモートのDropsと進行状況を見るにはDropsにサインインしてください。
emote-catalog-none = 今もらえるものはありません。キャンペーンが始まると新しいエモートがここに表示されます。
emote-catalog-alert-ends-today = { $time }に終了
emote-catalog-alert-ends-days =
    { $days ->
       *[other] 残り{ $days }日で終了
    }
emote-catalog-alert-new-title = 新しくもらえるエモート
emote-catalog-alert-new-body = { $game }の{ $emote }、{ $ends }。
emote-catalog-alert-closing-title = エモートのDropsがまもなく終了
emote-catalog-alert-closing-body = { $game }の{ $emote }：{ $total }分中{ $done }分、{ $ends }。
emote-catalog-alert-open = エモートを開く
emote-catalog-search = エモートを検索
emote-catalog-show-prefix = 表示
emote-catalog-show-aria = エモートを絞り込む
emote-catalog-show-all = すべてのグローバル
emote-catalog-show-yours = 所持済み
emote-catalog-show-not-yours = 未所持
emote-catalog-show-channel = チャンネルエモート
emote-catalog-refresh = エモートを更新
emote-catalog-refreshing = Twitch を確認中…
emote-catalog-sign-in-cta = Twitch にサインイン
emote-catalog-connect-drops-cta = Drops を連携
emote-catalog-empty-title = 現在開催中のエモートドロップやイベントはありません
emote-catalog-empty-will-tell = 新しいエモートキャンペーンが始まるとすぐにお知らせします。
emote-catalog-empty-while-open = StreamNook を開いている間に新しいエモートキャンペーンが始まるとお知らせします。
emote-catalog-empty-turn-on = エモートドロップの通知をオンにする
emote-catalog-empty-turn-on-system = バックグラウンド通知のためにシステム通知をオンにする
emote-catalog-no-match = 一致するエモートがありません
emote-catalog-open-collection = コレクションを開く
emote-catalog-open-chests = チェストを開く
emote-catalog-open-chest = チェストを開封
emote-catalog-view-results = 結果を見る
emote-catalog-view-collection = コレクションを見る
emote-catalog-legendary-chests-breakdown = 無料 { $free } · 有料 { $paid }
emote-catalog-channel-fold-hint = いつでも入手できるためここにまとめています
emote-catalog-picker-more = 他の Twitch エモートを探す
emote-catalog-picker-search-more = Twitch エモートで「{ $query }」を探す
emote-catalog-tile-yours = { $name }（所持済み）
emote-catalog-tile-earnable = { $name }（今すぐ獲得可能）
emote-catalog-tile-locked = { $name }（未所持）
emote-catalog-island-pill = エモートドロップ
notifications-settings-help-emote-drops = Drops へのサインインが必要です。トレイ常駐中に通知を受け取るにはシステム通知をオンにしてください。オフの場合はウィンドウを開いたときに届きます。
alert-type-emote_drops-title = エモートのDrops
alert-type-emote_drops-detail = 新しくもらえるエモートが出たとき、始めたものが終わる前
settings-row-emote-drops = エモートのDrops
settings-desc-when-a-new-emote-you-b8fe = 新しくもらえるエモートが出たとき、始めたものが終わる前

# MultiNook（タイル、レイアウト選択、プリセット、分割ハンドル、タイルメニュー、ツールバー、チュートリアル）

multi-nook-channel-result-row-live = ライブ

multi-nook-cell-pick-another-quality = 歯車から別の画質を選んでください
multi-nook-cell-raided = { $name } がレイドしました
multi-nook-cell-in-multinook = MultiNook に表示中
multi-nook-cell-add-to-multinook = MultiNook に追加
multi-nook-cell-show-stream-again = このタイルの配信を再表示
multi-nook-cell-drag-reposition = ドラッグして配信を移動
multi-nook-cell-pip-move-tip = ドラッグで移動 · ダブルクリックでリセット
multi-nook-cell-pip-move-aria = ドラッグしてオーバーレイを移動
multi-nook-cell-focused-stream = フォーカス中の配信
multi-nook-cell-follow-checking = フォロー状況を確認中...
multi-nook-cell-follow-processing = 処理中...
multi-nook-cell-unfollow-armed = もう一度押すと { $name } のフォローを解除します
multi-nook-cell-unfollow = { $name } のフォローを解除
multi-nook-cell-follow = { $name } をフォロー
multi-nook-cell-gift-sub = { $name } のコミュニティにサブスクをギフト
multi-nook-cell-resub =
    { $name } のサブスクを再開（{ $months ->
       *[other] { $months }か月
    }）
multi-nook-cell-sub = { $name } をサブスク
multi-nook-cell-sub-badge = サブスクバッジ
multi-nook-cell-make-main = メインにする
multi-nook-cell-pop-out = 別ウィンドウにポップアウト
multi-nook-cell-back-to-grid-tip = グリッドに戻る · ダブルクリックまたは Esc
multi-nook-cell-spotlight-tip = スポットライト · ダブルクリック
multi-nook-cell-dock-tip = タブとしてドッキング（上部で再生継続）
multi-nook-cell-close-stream = 配信を閉じる
multi-nook-cell-boost-own = この配信のみに設定されています。
multi-nook-cell-boost-matching = メインプレーヤーと同じ設定です。ここでの変更はこの配信のみに適用されます。
multi-nook-cell-boost-match-main = メインプレーヤーに合わせる
multi-nook-cell-pip-resize-tip = ドラッグでサイズ変更 · ダブルクリックでリセット
multi-nook-cell-pip-resize-aria = オーバーレイのサイズを変更

multi-nook-layout-picker-mode-grid = グリッド
multi-nook-layout-picker-mode-grid-detail = すべての配信を同じサイズで表示
multi-nook-layout-picker-mode-main-row = メイン＋下段
multi-nook-layout-picker-mode-main-row-detail = 大きな配信を1つ、残りを下に配置
multi-nook-layout-picker-mode-main-column = メイン＋横列
multi-nook-layout-picker-mode-main-column-detail = 大きな配信を1つ、残りを横に配置
multi-nook-layout-picker-mode-sliced = 分割
multi-nook-layout-picker-mode-sliced-detail = 横並びで、各配信に専用のチャットを表示
multi-nook-layout-picker-mode-pip = PiP オーバーレイ
multi-nook-layout-picker-mode-pip-detail = メイン配信1つ、残りを上に重ねて表示
multi-nook-layout-picker-cap-same = そのまま
multi-nook-layout-picker-layout = レイアウト
multi-nook-layout-picker-reset-sizes = サイズをリセット
multi-nook-layout-picker-stream-count =
    { $count ->
       *[other] { $count } 件の配信
    }
multi-nook-layout-picker-mode-aria = { $label }：{ $detail }
multi-nook-layout-picker-small-streams = サブ配信
multi-nook-layout-picker-space-percent = スペースの { $percent }%
multi-nook-layout-picker-smaller = 小さく
multi-nook-layout-picker-larger = 大きく
multi-nook-layout-picker-small-play-at = サブ配信の再生画質
multi-nook-layout-picker-cap-hint-on = 帯域幅と CPU の消費を抑えます。サブ配信をメインにすると元の画質に戻ります。
multi-nook-layout-picker-cap-hint-off = 各配信がそれぞれの画質を保ちます。

multi-nook-presets-title = プリセット
multi-nook-presets-active-tip = プリセット: { $name }
multi-nook-presets-header-count = プリセット · { $count }
multi-nook-presets-new-preset = 新しいプリセット
multi-nook-presets-edit-preset = プリセットを編集
multi-nook-presets-now-playing = 再生中
multi-nook-presets-stop-tip = プリセットを停止（配信をすべて閉じ、プリセットは保存したままにします）
multi-nook-presets-empty-title = プリセットはまだありません
multi-nook-presets-empty-desc = よく一緒に見る配信者をまとめて保存し、ワンクリックで開けます。
multi-nook-presets-save-current-tip = 現在のグリッドをプリセットとして保存
multi-nook-presets-add-streams-first = 先に配信を追加してください
multi-nook-presets-save-current = 現在のグリッドを保存
multi-nook-presets-playing-now = 再生中
multi-nook-presets-stream-count =
    { $count ->
       *[other] { $count } 件の配信
    }
multi-nook-presets-delete-confirm-prompt = 削除？
multi-nook-presets-confirm-delete = 削除を確定
multi-nook-presets-load-replace = 読み込む（グリッドを置き換え）
multi-nook-presets-load-append = 現在のグリッドに追加
multi-nook-presets-duplicate = 複製
multi-nook-presets-set-icon = プリセットアイコンを設定
multi-nook-presets-name-placeholder = プリセット名（例: FNCS、ALGS）
multi-nook-presets-add-streamers-placeholder = 配信者を追加...
multi-nook-presets-following-live = フォロー中 · ライブ
multi-nook-presets-live-now = 配信中
multi-nook-presets-all-channels = すべてのチャンネル
multi-nook-presets-direct-add = <name>{ $channel }</name> を追加
multi-nook-presets-direct-add-provider = <name>{ $channel }</name>（{ $provider }）を追加
multi-nook-presets-searching-twitch = Twitch を検索中...
multi-nook-presets-no-channels-found = 「{ $query }」に一致するチャンネルはありません
multi-nook-presets-no-followed-live = フォロー中の配信者はオフラインです。入力して検索できます。
multi-nook-presets-type-to-search = 入力して任意のチャンネルを検索
multi-nook-presets-in-preset = このプリセット内
multi-nook-presets-in-preset-count = このプリセット内 · { $count }
multi-nook-presets-search-above-hint = 上から検索して配信者を追加してください。
multi-nook-presets-create = 作成
multi-nook-presets-choose-icon = アイコンを選択
multi-nook-presets-use-default = デフォルトを使う
multi-nook-presets-tab-game = ゲーム
multi-nook-presets-tab-channel = チャンネル
multi-nook-presets-search-categories-placeholder = ゲームカテゴリーを検索...
multi-nook-presets-searching = 検索中...
multi-nook-presets-no-categories = 「{ $query }」のカテゴリーはありません
multi-nook-presets-search-game-hint = ゲームを検索してカバー画像をアイコンに使えます。
multi-nook-presets-add-channels-first = 先にプリセットへチャンネルを追加してから、アイコンを選んでください。

multi-nook-split-gutters-resize-main-strip = メイン配信とサブ列のサイズを変更
multi-nook-split-gutters-resize-columns = { $first } 列目と { $second } 列目のサイズを変更
multi-nook-split-gutters-resize-rows = { $first } 行目と { $second } 行目のサイズを変更
multi-nook-split-gutters-resize-video-chat = 映像とチャットの高さを変更
multi-nook-split-gutters-resize-tip = ドラッグでサイズ変更 · ダブルクリックでリセット

multi-nook-tile-menu-pip-failed = この配信のピクチャーインピクチャーを切り替えられませんでした
multi-nook-tile-menu-view-profile = プロフィールを見る
multi-nook-tile-menu-watch-only-this = この配信だけを見る
multi-nook-tile-menu-leave-grid-keep-watching = グリッドを閉じて視聴を続ける
multi-nook-tile-menu-closes-others = 他の配信を閉じ、このまま再生を続けます
multi-nook-tile-menu-keeps-playing = 再読み込みなしで再生を続けます
multi-nook-tile-menu-make-main = メインにする
multi-nook-tile-menu-back-to-grid = グリッドに戻る
multi-nook-tile-menu-spotlight = スポットライト
multi-nook-tile-menu-exit-pip = ピクチャーインピクチャーを終了
multi-nook-tile-menu-pip = ピクチャーインピクチャー
multi-nook-tile-menu-focus-audio-chat = 音声とチャットをフォーカス
multi-nook-tile-menu-dock-as-tab = タブとしてドッキング
multi-nook-tile-menu-put-back = グリッドに戻す
multi-nook-tile-menu-pop-out-stream = 配信をポップアウト
multi-nook-tile-menu-pop-out-chat = チャットをポップアウト
multi-nook-tile-menu-link-copied = リンクをコピーしました
multi-nook-tile-menu-checking = 確認中...
multi-nook-tile-menu-unfollow = フォロー解除
multi-nook-tile-menu-follow = フォロー
multi-nook-tile-menu-close-stream = 配信を閉じる

multi-nook-toolbar-not-a-channel = 「{ $input }」はチャンネル名ではありません
multi-nook-toolbar-browse-tip = 配信を止めずに探す
multi-nook-toolbar-browse = 探す
multi-nook-toolbar-exit-stop-tip = MultiNook を終了してすべての配信を停止
multi-nook-toolbar-leave-tip = MultiNook を終了
multi-nook-toolbar-exit = 終了
multi-nook-toolbar-search-placeholder = ライブ配信を検索または選択...
multi-nook-toolbar-grid-full = グリッドがいっぱいです（最大 25 件）
multi-nook-toolbar-add-stream = 配信を追加
multi-nook-toolbar-following-live = フォロー中 · ライブ
multi-nook-toolbar-live-now = 配信中
multi-nook-toolbar-offline = オフライン
multi-nook-toolbar-all-channels = すべてのチャンネル
multi-nook-toolbar-direct-restore = <name>{ $channel }</name> を復元
multi-nook-toolbar-direct-restore-provider = <name>{ $channel }</name>（{ $provider }）を復元
multi-nook-toolbar-direct-focus-popout = <name>{ $channel }</name> のポップアウトにフォーカス
multi-nook-toolbar-direct-focus-popout-provider = <name>{ $channel }</name>（{ $provider }）のポップアウトにフォーカス
multi-nook-toolbar-direct-add = <name>{ $channel }</name> を追加
multi-nook-toolbar-direct-add-provider = <name>{ $channel }</name>（{ $provider }）を追加
multi-nook-toolbar-searching = 検索中...
multi-nook-toolbar-already-in-grid = { $channel } はすでにグリッドにあります
multi-nook-toolbar-no-channels-found = 「{ $query }」に一致するチャンネルはありません
multi-nook-toolbar-no-followed-live = フォロー中の配信者はオフラインです。入力して検索できます。
multi-nook-toolbar-type-to-search = 入力して任意のチャンネルを検索
multi-nook-toolbar-show-floating = フロート配信を表示
multi-nook-toolbar-hide-floating = フロート配信を隠す
multi-nook-toolbar-resync-tip = すべての配信を同期
multi-nook-toolbar-unmute-all = すべての配信のミュートを解除
multi-nook-toolbar-mute-all = すべての配信をミュート
multi-nook-toolbar-hide-mod-logs = モデレーションログを非表示
multi-nook-toolbar-show-mod-logs = モデレーションログを表示
multi-nook-toolbar-chat-sliced-tip = 分割レイアウトでは各配信に専用のチャットが表示されます
multi-nook-toolbar-show-chat = チャットを表示
multi-nook-toolbar-hide-chat = チャットを非表示
multi-nook-toolbar-release-to-dock = 放すとドッキング
multi-nook-toolbar-drop-to-dock = ここにドロップしてタブとしてドッキング
multi-nook-toolbar-tutorial-drag-restore = グリッドにドラッグして戻す
multi-nook-toolbar-tutorial-pill-label = ドッキング体験
multi-nook-toolbar-tutorial-restore = グリッドに戻す

multi-nook-tutorial-add-title = 配信を追加
multi-nook-tutorial-add-desc = 右上の <b>+</b> ボタンを使うか、配信を右クリック、または配信カード右上の<b>矢印</b>をクリックしてグリッドに追加できます。
multi-nook-tutorial-focus-title = スマート音声フォーカス
multi-nook-tutorial-focus-desc = 配信をクリックして<b>フォーカス</b>すると、その配信だけの音声が聞こえ、枠が淡く光ります。もう一度クリックすると、すべての配信の音声を同時に聴けます。
multi-nook-tutorial-drag-title = ドラッグで並び替え
multi-nook-tutorial-drag-desc = 配信の上部にあるハンドルをつかんで別の位置にドラッグします。他の配信は自動で場所を譲ります。
multi-nook-tutorial-dock-title = ドッキング
multi-nook-tutorial-dock-desc = ここで試してみましょう。このカードを上のツールバーへドラッグします。ドッキングした配信はタブとして再生され続けます。タブをクリックして戻すか、グリッドへドラッグして復元できます。
multi-nook-tutorial-chat-title = チャット操作
multi-nook-tutorial-chat-desc = チャットはフォーカス中の配信に連動します。チャット上部で別の配信を選んだり、ピン留めして固定したり、チャットを隠してグリッドを広くしたりできます。
multi-nook-tutorial-layout-title = レイアウト
multi-nook-tutorial-layout-desc = ツールバーのレイアウトボタンから、均等なグリッドや、メイン配信1つと残りを横・縦に並べる配置に切り替えられます。
multi-nook-tutorial-spotlight-title = スポットライト
multi-nook-tutorial-spotlight-desc = 配信をダブルクリックすると、グリッドいっぱいに拡大表示します。もう一度ダブルクリックするか Esc を押すと元に戻ります。
multi-nook-tutorial-presets-title = プリセット
multi-nook-tutorial-presets-desc = よく一緒に見る配信をブックマークボタンからプリセットとして保存しておけば、ワンクリックでまとめて開けます。
multi-nook-tutorial-sync-title = 配信の再同期
multi-nook-tutorial-sync-desc = ツールバーの円形矢印をクリックすると、すべての配信をライブからの同じ遅延にそろえます。MultiNook を閉じるまで同期した状態を保ちます。
multi-nook-tutorial-release-restore = 放すと復元
multi-nook-tutorial-drop-restore = ここにドロップしてグリッドに戻す
multi-nook-tutorial-drag-rearrange = ドラッグで並び替え
multi-nook-tutorial-welcome = MultiNook へようこそ
multi-nook-tutorial-intro-open = 複数の配信を並べて視聴できます。右上の + ボタンから追加するか、上の<icon>アイコン</icon>をクリックして使い方を試してみてください。
multi-nook-tutorial-intro-close = 複数の配信を並べて視聴できます。右上の + ボタンから追加するか、点灯中の<icon>アイコン</icon>をクリックしてサンドボックスを閉じられます。
multi-nook-tutorial-sandbox = チュートリアル用サンドボックス

# キーバインド、型、エントリーポイント、プラグインUI、フック、テーマ

commands-no-live-followed = 現在ライブ中のフォローチャンネルはありません
commands-open-command-palette = コマンドパレットを開く
commands-open-command-palette-desc = 配信者、設定、スニペット、アクションを検索します。
commands-open-settings = 設定を開く
commands-show-shortcuts = キーボードショートカットを表示
commands-show-shortcuts-desc = このショートカット設定ページを開きます。
commands-theater-mode = シアターモード
commands-theater-mode-desc-mac = アプリを画面いっぱいに表示します。視聴中は配信とドッキングされたチャットのみが表示されます。
commands-theater-mode-desc = アプリをタスクバーの上まで画面いっぱいに表示します。視聴中は配信とドッキングされたチャットのみが表示されます。
commands-keep-compact-on-top = コンパクトプレーヤーを最前面に表示
commands-keep-compact-on-top-desc = コンパクト表示中、小さなプレーヤーを他のアプリの手前に固定し、ブラウザーをクリックしても隠れないようにします。
commands-go-home = ホームへ移動
commands-open-drops = Drops センターを開く
commands-open-badges = バッジとペイントを開く
commands-open-whispers = ウィスパーを開く
commands-open-stream-queue = 配信キューを開く
commands-play-next-in-queue = キューの次の配信を再生
commands-stream-queue-empty = 配信キューは空です
commands-clear-stream-queue = 配信キューをクリア
commands-stream-queue-already-empty = 配信キューはすでに空です
commands-stream-queue-cleared = 配信キューをクリアしました
commands-refresh-followed = フォロー中の配信を更新
commands-next-followed-stream = 次のフォロー配信
commands-next-followed-stream-desc = フォロー中の次のライブチャンネルに切り替えます。
commands-prev-followed-stream = 前のフォロー配信
commands-prev-followed-stream-desc = フォロー中の前のライブチャンネルに切り替えます。
commands-next-platform = 次のプラットフォーム
commands-next-platform-desc = すべてのプラットフォーム表示と各プラットフォーム単独表示を順に切り替えます。
commands-play-pause = 再生 / 一時停止
commands-mute-unmute = ミュート / 解除
commands-full-screen = フルスクリーン
commands-full-screen-desc = 映像を画面いっぱいに表示します。チャットボタンまたは C キーでチャットを重ねて表示できます。
commands-full-screen-chat = フルスクリーンチャット
commands-full-screen-chat-desc = フルスクリーンを終了せずに、プレーヤー上へのチャット表示を切り替えます。
commands-exit-full-screen = フルスクリーンを終了
commands-exit-full-screen-desc = プレーヤーのフルスクリーンを終了します。メニュー・ダイアログ・入力欄が開いているときは Esc はそちらが優先されます。
commands-compact-view = コンパクト表示
commands-compact-view-desc = チャットなしで、コンパクト表示サイズの小さなプレーヤーにウィンドウを縮小します。
commands-create-clip = クリップを作成
commands-create-clip-desc = 視聴中の映像から約30秒のクリップを作成します（ライブ配信または VOD の現在位置）。
commands-volume-up = 音量を上げる
commands-volume-down = 音量を下げる
commands-seek-forward = 10秒早送り
commands-seek-backward = 10秒巻き戻し
commands-pip = ピクチャーインピクチャー
commands-speed-up = 再生速度を上げる
commands-speed-down = 再生速度を下げる
commands-restart-stream = 現在の配信を再起動
commands-jump-to-live = ライブ最新位置へ移動
commands-stop-stream = 現在の配信を停止 / 閉じる
commands-mod-focus-newer = 新しいメッセージにフォーカス
commands-mod-focus-newer-desc = モデレーションを開始（最新にフォーカス）するか、より新しいメッセージへ移動します。
commands-mod-focus-older = 古いメッセージにフォーカス
commands-mod-focus-older-desc = モデレーションのフォーカスをより古いメッセージへ移動します。
commands-mod-clear-focus = メッセージのフォーカスを解除
commands-mod-user-card = フォーカス中のユーザーカードを開く
commands-mod-delete = フォーカス中のメッセージを削除
commands-mod-timeout-1s = フォーカス中のユーザーをタイムアウト（1秒・発言削除）
commands-mod-timeout-10m = フォーカス中のユーザーをタイムアウト（10分）
commands-mod-timeout-1h = フォーカス中のユーザーをタイムアウト（1時間）
commands-mod-ban = フォーカス中のユーザーを BAN
commands-mod-unban = フォーカス中のユーザーの BAN を解除
commands-chat-search = チャットを検索
commands-chat-search-desc = このチャットのメッセージを検索します。from:、is:、badge:、has:link、regex:、否定の ! に対応しています。
commands-chat-search-all = 開いている全チャットを検索
commands-chat-search-all-desc = このウィンドウで現在開いているすべてのチャットからメッセージを検索します。
commands-focus-next-pane = 次のペインにフォーカス
commands-focus-next-pane-desc = MultiChat ウィンドウの次の分割ペインへキーボードフォーカスを移動します。
commands-focus-prev-pane = 前のペインにフォーカス
commands-focus-prev-pane-desc = MultiChat ウィンドウの前の分割ペインへキーボードフォーカスを移動します。
commands-overlay-click-through = チャットオーバーレイ：クリックスルー切り替え
commands-overlay-click-through-desc = フローティングチャットオーバーレイ越しのクリックを背後のアプリに通すかどうかを切り替えます。
commands-chat-toggle-dock-list = チャット一覧を開く
commands-chat-toggle-dock-list-desc = 視聴中の配信の横にドッキングしたチャット一覧の表示を切り替えます。
commands-chat-next-docked = 次のドッキングチャット
commands-chat-next-docked-desc = チャット一覧の次のチャットを表示します。
commands-chat-prev-docked = 前のドッキングチャット
commands-chat-prev-docked-desc = チャット一覧の前のチャットを表示します。
commands-chat-send = メッセージを送信
commands-chat-send-keep = 送信して入力を残す（クイック送信）
commands-chat-newline = 改行を挿入
commands-chat-autocomplete = エモート / ユーザー名の補完
commands-mc-new-tab = 新しいチャットタブ
commands-mc-close-tab = チャットタブを閉じる
commands-mc-next-tab = 次のチャットタブ
commands-mc-prev-tab = 前のチャットタブ
commands-mc-jump-tab = チャットタブ 1〜9 へ移動

# プラグインの同意と権限の説明
plugins-home-drops = { $place } に設定タブを追加します
plugins-home-integrations = 設定 > 連携 にカードを追加します
plugins-consent-install = インストールして有効化
plugins-consent-enable = 有効化
plugins-consent-update = 更新
plugins-cap-watching = 視聴中のチャンネルを把握します
plugins-cap-followed-live = フォロー中のどのチャンネルがライブ中かを確認します
plugins-cap-chat-messages = 開いているチャンネルのチャットメッセージを読み取ります
plugins-cap-settings-change = 一部のアプリ設定が変更されたときに通知を受け取ります
plugins-cap-ask-followed-live = ライブ中のフォローチャンネル一覧を取得できます
plugins-cap-video-source = プレーヤーが使用する映像ソースを提供できます
plugins-cap-notify = 通知を表示できます
plugins-cap-settings-panel = StreamNook 内に設定パネルを追加します
plugins-cap-twitch-login = Twitch のログイン情報を使い、アカウント操作（視聴や報酬の受け取りなど）を行えます
plugins-cap-network-external = 独自のネットワーク接続を行います。StreamNook はこの通信を経由しません
plugins-cap-network-none = 独自のネットワーク接続は行いません
plugins-cap-built-in-controls = アプリの一部内蔵機能を動かします
plugins-tier-standard = 標準
plugins-tier-extended = 拡張
plugins-tier-advanced = 高度

providers-grid-refusal = { $provider } の配信はまだグリッドに追加できません。

main-load-failed-title = StreamNook の読み込みを完了できませんでした
main-load-failed-chunk = 再読み込みして最新のファイルを反映してください。
main-load-failed-generic = 読み込み中にエラーが発生しました。再読み込みしてもう一度お試しください。
main-reload = 再読み込み

app-reserved-stream-offline = 予約していた配信がオフラインになりました。トークンをローテーションに戻しました
app-relogin-new-features = 新機能（ウィスパー取り込み、フォロー/解除）を使うには再ログインしてください
app-relogin-continue = StreamNook を引き続き利用するには再ログインしてください
app-title-bar-error = タイトルバーのエラー
app-reload-bar = バーを再読み込み
app-error-boundary-body = メイン画面で予期しないエラーが発生しました。セッションを失わずに復帰できます。
app-reload-app = アプリを再読み込み
app-return-to-streams = 配信一覧に戻る
app-nookmas-peek-hint = スクロールまたはクリックで配信一覧へ戻る
app-drag-resize-fs-chat = ドラッグしてフルスクリーンチャットの幅を変更
app-drag-resize-chat-width = ドラッグしてチャットの幅を変更
app-drag-resize-chat-height = ドラッグしてチャットの高さを変更
app-drag-resize-mod-logs-height = ドラッグしてモデレーションログの高さを変更
app-drag-resize-mod-logs-width = ドラッグしてモデレーションログの幅を変更
app-loading-streamnook = StreamNook を読み込み中

plugin-window-host-default-title = プラグイン
plugin-window-host-no-surface = このプラグインにはウィンドウ表示がありません。
plugin-window-host-load-failed = プラグインの読み込みに失敗しました。
plugin-window-host-unpin = 最前面の固定を解除
plugin-window-host-keep-on-top = 最前面に表示
plugin-window-host-minimize = 最小化

loader-plugin-load-failed = プラグイン「{ $name }」の読み込みに失敗しました

use-channel-social-follow-error = { $name } をフォローできませんでした。もう一度お試しください。
use-channel-social-unfollow-error = { $name } のフォローを解除できませんでした。もう一度お試しください。
use-channel-social-sub-gift-success = サブスク完了！ギフトを贈りました！
use-channel-social-sub-success = サブスク完了！ご登録ありがとうございます！
use-channel-social-subscribe-window-title = { $name } にサブスクライブ
use-channel-social-donate-error = Twitch の寄付ページを開けませんでした。もう一度お試しください。

use-chat-dock-stream-chat = 配信チャット

use-chat-restriction-timed-out = このチャットでタイムアウト中です
use-chat-restriction-banned = このチャットでは BAN されています
use-chat-restriction-countdown = タイムアウト · { $time }後にチャットできます

use-platform-account-sync-reconnect = 再接続
use-platform-account-sync-session-expired = { $provider } のセッションが期限切れです。

use-reward-granted-toast-nookmas = NookMas 2026 を獲得しました：テーマ「ASCII Eve」（設定 > テーマ）とアトモスフィア「Snowfall」（設定 > プロフィール）。
use-reward-granted-toast-achievement = 実績を解除しました：{ $title }。プロフィールのカスタマイズから適用できます。
use-reward-granted-toast-achievement-default = 実績を解除しました：イベント報酬。プロフィールのカスタマイズから適用できます。

use-sound-options-with-default = { $name }（デフォルト）
use-sound-options-custom-sound = カスタムサウンド

chat-background-strength-faint = このテーマでは薄め

themes-oled-accent-purple = パープル
themes-oled-accent-orange = オレンジ
themes-oled-accent-blue = ブルー
themes-oled-accent-cyan = シアン
themes-oled-accent-green = グリーン
themes-oled-accent-pink = ピンク
themes-oled-accent-red = レッド
themes-oled-accent-gold = ゴールド
themes-custom-theme-created = カスタムテーマ（作成日：{ $date }）
themes-font-satoshi-desc = StreamNook の標準フォント。すっきりしたジオメトリック・サンセリフです。
themes-font-twitch-desc = Twitch のチャットで使われている書体 Inter です。
themes-font-geist-desc = クリーンでモダンなジオメトリック・サンセリフ。どのサイズでも軽快です。
themes-font-manrope-desc = やや細身のモダンなジオメトリック・サンセリフ。情報量の多い画面でもすっきり見えます。
themes-font-outfit-desc = 均一でミニマルなジオメトリック・サンセリフ。最もシンプルな書体です。
themes-font-space-grotesk-desc = 少し個性を加えた、軽快なジオメトリック・サンセリフです。
themes-font-serif = セリフ
themes-font-serif-desc = Fraunces — やわらかく表情豊かな、エディトリアル風のセリフ体です。
themes-font-system = システム
themes-font-system-desc = お使いのデバイスの標準フォント。軽快で見慣れた表示です。

theme-unlocks-nookmas-applied = ハッピー NookMas！期間限定テーマ「ASCII Eve」に切り替えました（永久に利用可能。プロフィール > カスタマイズに Snowfall も追加）。
theme-unlocks-switch-back = 元に戻す

# Core stores (AppStore, chat, cosmetics closet, MultiNook, platform accounts, plugins, queue, replay, drops)

# AppStore
app-store-raid-starting = レイド開始！{ $channel } へ移動します...
app-store-mod-logs-failed-detail = モデレーションログを開始できませんでした: { $error } (HTTP { $status })
app-store-mod-logs-failed = モデレーションログを開始できませんでした (HTTP { $status })
app-store-auto-switch-failed = 自動切り替えに失敗しました。別の配信を手動で選択してください。
app-store-stream-chat-only = この配信を再生できないため、チャットのみ表示しています
app-store-offline-chat-running = { $name } はオフラインです。チャットは継続中です。
app-store-reason-chat-running = { $reason } チャットは継続中です。
app-store-failed-chat-running = この配信を再生できませんでした。チャットは継続中です。
app-store-start-stream-failed = 配信を開始できませんでした: { $error }
app-store-login-for-followed = フォロー中の配信を表示するには Twitch にログインしてください
app-store-load-clip-failed = クリップを読み込めませんでした: { $error }
app-store-load-video-failed = 動画を読み込めませんでした: { $error }
app-store-rewind-vods-off = { $name } はアーカイブをオフにしているため、この配信は巻き戻せません
app-store-rewind-failed = 巻き戻せませんでした: { $error }
app-store-broadcast-ended = 配信が終了しました
app-store-stream-restarted = 新しい設定で配信を再起動しました
app-store-restart-stream-failed = 配信を再起動できませんでした
app-store-quality-changed = 画質を { $quality } に変更しました
app-store-quality-fallback = 「{ $actual }」に切り替えました: この配信には「{ $requested }」がありません
app-store-quality-failed = 画質を変更できませんでした: { $error }
app-store-switch-view-failed = 表示を切り替えられませんでした
app-store-open-chat-failed = { $channel } のチャットを開けませんでした
app-store-latest-broadcast-failed = 最新の配信を再生できませんでした
app-store-activate-code = twitch.tv/activate でコード { $code } を入力してください
app-store-visit-and-enter-code = { $url } を開き、次のコードを入力してください: { $code }
app-store-login-success = ログインしました！Twitch との認証が完了しました。
app-store-login-failed = ログインに失敗しました: { $error }
app-store-login-failed-retry = ログインに失敗しました: { $error }。もう一度お試しください。
app-store-logout-success = Twitch からログアウトしました
app-store-logout-failed = ログアウトできませんでした。もう一度お試しください。
app-store-watching-as = @{ $login } として視聴中です
app-store-switch-account-failed = メインアカウントを切り替えられませんでした
app-store-signed-out-watching-as = サインアウトしました。@{ $login } として視聴中です
app-store-sign-out-success = Twitch からサインアウトしました
app-store-sign-out-failed = サインアウトできませんでした。もう一度お試しください。
app-store-welcome-back = おかえりなさい、{ $name } さん！
app-store-session-expired = セッションの有効期限が切れました。続けるには再ログインしてください。
app-store-session-expired-away = 離席中にログインセッションの有効期限が切れました。再ログインしてください。
app-store-log-in = ログイン
app-store-loading-category-streams = { $category } の配信を読み込んでいます...

# AutoMod store
automod-store-request-failed = AutoMod のリクエストに失敗しました

# Chat connection store
chat-connection-store-stale-warning = 接続が途切れている可能性があります（{ $seconds }秒間データなし）
chat-connection-store-reconnect-failed = 再接続に失敗しました
chat-connection-store-session-expired = Twitch のセッション期限が切れました。チャットを再接続するには再サインインしてください。
chat-connection-store-reconnect-reload = Twitch チャットに再接続できませんでした。「再読み込み」をタップしてもう一度お試しください。
chat-connection-store-connection-error = 接続エラー
chat-connection-store-reconnecting-in = 接続が切れました — { $seconds }秒後に再接続します
chat-connection-store-reconnecting-attempt = チャットに再接続中…（{ $attempt }回目）
chat-connection-store-lost-reconnecting = チャット接続が切れました。再接続しています...
chat-connection-store-reconnecting = チャットに再接続しています...
chat-connection-store-unable-reconnect = チャットに再接続できません。更新してください。
chat-connection-store-connection-stopped = 接続を停止しました
chat-connection-store-warning = 警告: { $warning }
chat-connection-store-a-user = ユーザー
chat-connection-store-timed-out-days = { $user } は { $count } 日間タイムアウトされました。
chat-connection-store-timed-out-hours = { $user } は { $count } 時間タイムアウトされました。
chat-connection-store-timed-out-minutes = { $user } は { $count } 分間タイムアウトされました。
chat-connection-store-timed-out-seconds = { $user } は { $count } 秒間タイムアウトされました。
chat-connection-store-banned = { $user } は BAN されました。
chat-connection-store-cleared = モデレーターによってチャットが消去されました。
chat-connection-store-not-connected = チャットに接続されていません
chat-connection-store-could-not-send = 送信できませんでした
chat-connection-store-not-sent-with-text = メッセージを送信できませんでした: { $reason }。内容: { $text }
chat-connection-store-twitch-did-not-post = Twitch に投稿されませんでした
chat-connection-store-slow-mode-active = スローモードが有効です。
chat-connection-store-not-sent-waiting = メッセージを送信できませんでした: { $reason }。入力欄に残してあります。
chat-connection-store-not-sent = メッセージを送信できませんでした: { $reason }

# Chat slow mode store
chat-slow-mode-store-active = スローモードが有効です。

# Cheer prompt store
cheer-prompt-store-send-failed = チアーを送信できませんでした。ビッツは消費されていません。

# Clip session store
clip-session-store-make-failed = Twitch でクリップを作成できませんでした。もう一度お試しください。

# Context menu store
context-menu-store-follow-failed = { $name } をフォローできませんでした。もう一度お試しください。
context-menu-store-unfollow-failed = { $name } のフォローを解除できませんでした。もう一度お試しください。

# Cosmetics closet store
cosmetics-closet-store-color-blue = ブルー
cosmetics-closet-store-color-blue-violet = ブルーバイオレット
cosmetics-closet-store-color-cadet-blue = カデットブルー
cosmetics-closet-store-color-chocolate = チョコレート
cosmetics-closet-store-color-coral = コーラル
cosmetics-closet-store-color-dodger-blue = ドジャーブルー
cosmetics-closet-store-color-firebrick = ファイアーブリック
cosmetics-closet-store-color-golden-rod = ゴールデンロッド
cosmetics-closet-store-color-green = グリーン
cosmetics-closet-store-color-hot-pink = ホットピンク
cosmetics-closet-store-color-orange-red = オレンジレッド
cosmetics-closet-store-color-red = レッド
cosmetics-closet-store-color-sea-green = シーグリーン
cosmetics-closet-store-color-spring-green = スプリンググリーン
cosmetics-closet-store-color-yellow-green = イエローグリーン
cosmetics-closet-store-issue-connect-seventv = 7TV に連携
cosmetics-closet-store-issue-no-longer-owned = 所有していません
cosmetics-closet-store-issue-seventv-sub-required = 7TV サブスクが必要
cosmetics-closet-store-issue-drops-sign-in = Drops へのサインインが必要
cosmetics-closet-store-issue-membership-required = メンバーシップが必要
# Default name suggested when saving a cosmetic look without typing a name
cosmetics-closet-store-default-look-name = マイルック
cosmetics-closet-store-apply-nothing = 「{ $name }」には変更する項目がありませんでした。
cosmetics-closet-store-apply-success = 「{ $name }」を適用しました。
cosmetics-closet-store-apply-partial = 「{ $name }」を一部適用しました。{ $reasons }
cosmetics-closet-store-apply-failed = 「{ $name }」を適用できませんでした。{ $reasons }

# Local chat view store
local-chat-view-store-mods-only = モデレーター限定
local-chat-view-store-subs-only = サブスク限定
local-chat-view-store-hide-bots = ボットを非表示
local-chat-view-store-hide-commands = コマンドを非表示
local-chat-view-store-ascii-only = ASCII のみ

# MultiNook presets store
multi-nook-presets-store-new-preset = 新しいプリセット
multi-nook-presets-store-copy-name = { $name } (コピー)

# MultiNook store
multi-nook-store-preset-channels-skipped =
    { $count ->
       *[other] このプリセットの { $count } チャンネルはグリッドで再生できないためスキップしました
    }
multi-nook-store-preset-capped = プリセットに { $total } チャンネルありますが、最初の { $max } 件を読み込みました
multi-nook-store-already-in-view = { $channel } はすでに表示されています
multi-nook-store-max-streams = 最大 25 配信に達しました
multi-nook-store-max-popouts = 同時にポップアウトできる配信は最大 8 件です
multi-nook-store-popout-failed = 配信ウィンドウを開けませんでした
multi-nook-store-grid-full = MultiNook グリッドがいっぱいです

# Platform account store
platform-account-store-signin-incomplete = サインインが完了しませんでした
platform-account-store-signin-cancelled = サインインがキャンセルされました
platform-account-store-waiting-sign-in = サインインを待っています…
platform-account-store-getting-channels = チャンネルを取得しています…
platform-account-store-no-channels = サインインしましたが、チャンネルが見つかりませんでした
platform-account-store-checking-channels = チャンネルを確認しています…
platform-account-store-channels-imported =
    { $count ->
       *[other] { $count } チャンネル
    }
platform-account-store-channels-failed = チャンネルを読み込めませんでした

# Plugin updates store
plugin-updates-store-waiting = 操作待ち
plugin-updates-store-downloading = ダウンロード中
plugin-updates-store-downloading-percent = ダウンロード中 { $percent }%
plugin-updates-store-checking = 確認中
plugin-updates-store-installing = インストール中
plugin-updates-store-updated-revived = { $name } を { $version } に更新して再び有効にしました。
plugin-updates-store-updated = { $name } を { $version } に更新しました
plugin-updates-store-whats-new = 新機能
plugin-updates-store-plugin-on = { $name } が有効になりました
plugin-updates-store-open-in = { $place } で開く
plugin-updates-store-open-settings = 設定を開く
plugin-updates-store-marketplace = マーケットプレイス
plugin-updates-store-updates-ready =
    { $count ->
       *[other] { $items } の準備ができました
    }

# Snippet store
snippet-store-untitled = 無題

# Stream queue store
stream-queue-store-add-failed = チャンネルをキューに追加できませんでした
stream-queue-store-not-in-queue = この配信はキューにありません
stream-queue-store-start-failed = キューの配信を開始できませんでした
stream-queue-store-no-live-streams = キューにライブ中の配信がありません
stream-queue-store-advance-failed = 配信キューを次に進められませんでした

# VOD replay store
vod-replay-store-load-failed = チャットリプレイを読み込めませんでした

# Watch drops store
watch-drops-store-watched-link-to-claim = 視聴済み · 連携して受け取る

# Core utilities (activity, ad note, audio boost, automations, badges, chat profiles/translation, accolades, slash commands, snippets)

activity-categories-money = ビッツ・スーパーチャット・Rant
activity-categories-sub = サブスク・メンバー
activity-categories-gift = ギフト・いいね
activity-categories-raid = レイド・ホスト
activity-categories-community = フォロー・参加・シェア
activity-categories-channel = チャンネルポイント・ハイプ
activity-categories-stream = 配信ステータス
activity-categories-other = その他
activity-categories-kind-follow = フォローしました
activity-categories-kind-sub = サブスクライブしました
activity-categories-kind-resub = サブスクを継続しました
activity-categories-kind-subgift = サブスクギフトを贈りました
activity-categories-kind-giftbomb = サブスクギフトをまとめて贈りました
activity-categories-kind-raid = レイドしました
activity-categories-kind-bits = チアーしました
activity-categories-kind-superchat = スーパーチャット
activity-categories-kind-supersticker = スーパーステッカー
activity-categories-kind-membership = メンバーになりました
activity-categories-kind-member-milestone = メンバー継続マイルストーン
activity-categories-kind-gift = ギフトを贈りました
activity-categories-kind-like = いいねを送りました
activity-categories-kind-share = 配信をシェアしました
activity-categories-kind-join = 参加しました
activity-categories-kind-host = ホストしました
activity-categories-kind-rant = Rant
activity-categories-kind-channelpoints = 引き換えました
activity-categories-kind-hypetrain = ハイプトレイン
activity-categories-kind-stream-online = 配信を開始しました
activity-categories-kind-stream-offline = 配信を終了しました
activity-categories-kind-other = イベント

ad-note-no-source = 広告ブロックはこの配信のクリーンなソースに接続できませんでした。
ad-note-quality-fallback = { $active } で再生中です。この配信では { $preferred } が提供されていません。
ad-note-turbo-title = Twitch Turbo で広告なし
ad-note-sub-title = サブスク特典で広告なし
ad-note-direct-twitch-body = Twitch から直接再生しています。
ad-note-direct-title = 直接再生
ad-note-direct-off-body = 広告ブロックがオフのため、広告が表示されることがあります。
ad-note-direct-ads-body = この配信では広告が表示されることがあります。
ad-note-ads-may-show = 広告が表示される可能性あり
ad-note-ad-got-through = この広告枠で広告が通過しました。
ad-note-ad-free = 広告ブロック
ad-note-break-skipped = 広告枠をスキップしました。
ad-note-own-proxy-body = 自分のプロキシ経由で広告をブロックしています。
ad-note-blocked-body = この配信の広告をブロックしています。
ad-note-stats-turbo = Turbo（直接）
ad-note-stats-sub = サブスク（直接）
ad-note-stats-direct-ads = 直接（広告あり）
ad-note-stats-ad-free-backup = 広告ブロック（予備）

audio-boost-macos-refusal = macOS では利用できません。システムの動画エンジンが配信音声をアプリに渡さない仕様です。
audio-boost-capture-failed = 配信音声を取得できませんでした。
audio-boost-gain-label = ブースト
audio-boost-gain-hint = コンプレッサー適用後に配信音量をどれだけ上げるかを指定します。100% で追加ブーストなし、数値が高いほど大きくなります。
audio-boost-threshold-label = スレッショルド
audio-boost-threshold-hint = 圧縮がかかり始める音量レベルです。低いほど多くの音にかかります。
audio-boost-ratio-label = レシオ
audio-boost-ratio-hint = スレッショルドを超えた音をどれだけ強く圧縮するかです。高いほど音量を強く整えます。
audio-boost-knee-label = ニー
audio-boost-knee-hint = スレッショルド付近でどれだけ滑らかに圧縮をかけるかです。高いほど自然につながります。
audio-boost-attack-label = アタック
audio-boost-attack-hint = 急な大きな音にどれだけ素早く反応して抑えるかです。
audio-boost-release-label = リリース
audio-boost-release-hint = 音が静かになった後、どれだけ素早く圧縮を戻すかです。
audio-boost-title = オーディオ・ブースト
audio-boost-tooltip-on = オーディオ・ブースト：オン
audio-boost-tooltip-off = オーディオ・ブースト：オフ

automations-untitled-reward = 無題の報酬
automations-reward-label = { $title }（{ $count ->
       *[other] { $points } ポイント
    }）
automations-reward-label-off = { $title }（{ $count ->
       *[other] { $points } ポイント
    }・オフ）
automations-link-ready = リンクの準備ができています。
automations-link-not-ready = リンクはまだ準備できていません。
automations-error-generic = 処理できませんでした。もう一度お試しください。
automations-cmd-slow = スローモードをオン
automations-cmd-slowoff = スローモードをオフ
automations-cmd-followers = フォロワー限定をオン
automations-cmd-followersoff = フォロワー限定をオフ
automations-cmd-subscribers = サブスク限定をオン
automations-cmd-subscribersoff = サブスク限定をオフ
automations-cmd-uniquechat = ユニークチャットをオン
automations-cmd-uniquechatoff = ユニークチャットをオフ
automations-cmd-emoteonly = エモート限定をオン
automations-cmd-emoteonlyoff = エモート限定をオフ
automations-cmd-marker = 配信マーカーを追加
automations-cmd-settitle = 配信タイトルを設定
automations-cmd-setgame = カテゴリーを設定
automations-no-category-named = 「{ $name }」というカテゴリーは見つかりません
automations-category-lookup-failed = カテゴリーを検索できませんでした：{ $error }
automations-rule-copy-name = { $name } のコピー
automations-preview-hello = こんにちは
automations-preview-mention = @{ $user } いまいますか？
automations-preview-first-message = みなさんこんにちは！
automations-preview-whisper = こんにちは
automations-amount-months = か月
automations-amount-gifts = ギフト数
automations-amount-viewers = 視聴者数
automations-amount-bits = ビッツ
automations-duration-seconds = { $count } 秒
automations-duration-minutes = { $count } 分
automations-timeout-days = { $count ->
       *[other] { $count } 日
    }
automations-timeout-hours = { $count ->
       *[other] { $count } 時間
    }

badge-link-open-not-found = このバッジはまだ見つかりません
badge-link-open-load-failed = このバッジを読み込めませんでした

badge-spotlight-seventv-badge = 7TV バッジ

batch-duration-label-instant = 即時（毎フレーム）
batch-duration-label-seconds = { $count } 秒

channel-badges-cache-connect-drops = チャンネルバッジを変更するには Twitch Drops を連携してください。
channel-badges-cache-error-detail = { $prefix }：{ $error }

chat-background-soft-glow = ソフトグロー
chat-background-dot-grid = ドットグリッド
chat-background-fine-grid = ファイングリッド
chat-background-aurora-mesh = オーロラメッシュ
chat-background-vignette = ビネット

chat-overlay-window-limit-reached = チャットオーバーレイはすでに 4 つ開いています。新しく開くには 1 つ閉じてください。

chat-profiles-builtin-watching = 視聴中
chat-profiles-builtin-streaming = 配信中
chat-profiles-builtin-modding = モデレーション
chat-profiles-builtin-fast = 高速チャット
chat-profiles-summary-font-size = 文字 { $size }px
chat-profiles-summary-spacing = 行間 { $size }px
chat-profiles-summary-timestamps = タイムスタンプ
chat-profiles-summary-no-timestamps = タイムスタンプなし
chat-profiles-summary-hide-badges = バッジ非表示
chat-profiles-summary-show-badges = バッジ表示
chat-profiles-summary-hide-bots = Bot を非表示
chat-profiles-summary-hide-commands = コマンド非表示
chat-profiles-summary-collapse-repeats = 重複をまとめる
chat-profiles-summary-label-repeats = 重複にラベル表示
chat-profiles-summary-no-repeat-collapse = 重複をまとめない
chat-profiles-summary-hide-deleted = 削除済みを非表示
chat-profiles-summary-strikethrough-deleted = 削除済みに取り消し線
chat-profiles-summary-deleted-dimmed = 削除済み：薄く表示
chat-profiles-summary-deleted-italic = 削除済み：斜体
chat-profiles-summary-deleted-keep = 削除済み：そのまま表示
chat-profiles-summary-deleted-style = 削除済み：{ $style }
chat-profiles-summary-still-emotes = 静止エモート
chat-profiles-summary-hover-emotes = ホバーで動くエモート
chat-profiles-summary-no-hype-train = ハイプトレイン非表示
chat-profiles-summary-mod-notices = モデレーション通知
chat-profiles-summary-hide-mod-notices = モデレーション通知を非表示
chat-profiles-summary-mod-buttons = モデレーションボタン
chat-profiles-summary-mute-pings = 通知音をミュート
chat-profiles-summary-hide-shared-chat = 共有チャット非表示
chat-profiles-summary-highlights-standard = ハイライト：標準
chat-profiles-summary-highlights-solid = ハイライト：ベタ塗り
chat-profiles-summary-highlights-minimal = ハイライト：ミニマル
chat-profiles-summary-highlights-none = ハイライト：なし
chat-profiles-summary-highlights = ハイライト：{ $style }
chat-profiles-summary-filter-mod = フィルター：モデレーター
chat-profiles-summary-filter-sub = フィルター：サブスク
chat-profiles-summary-filter-ascii = フィルター：ASCII
chat-profiles-summary-filter = フィルター：{ $filter }
chat-profiles-summary-default = 通常設定と同じ

chat-translation-lang-en = 英語
chat-translation-lang-auto = このデバイスと同じ
chat-translation-lang-es = スペイン語
chat-translation-lang-fr = フランス語
chat-translation-lang-de = ドイツ語
chat-translation-lang-pt = ポルトガル語
chat-translation-lang-it = イタリア語
chat-translation-lang-ja = 日本語
chat-translation-lang-ko = 韓国語
chat-translation-lang-zh-cn = 中国語（簡体字）
chat-translation-lang-zh-tw = 中国語（繁体字）
chat-translation-lang-ru = ロシア語
chat-translation-lang-ar = アラビア語
chat-translation-lang-hi = ヒンディー語
chat-translation-lang-tr = トルコ語
chat-translation-lang-pl = ポーランド語
chat-translation-lang-nl = オランダ語
chat-translation-lang-sv = スウェーデン語
chat-translation-lang-th = タイ語
chat-translation-lang-vi = ベトナム語
chat-translation-lang-id = インドネシア語
chat-translation-lang-uk = ウクライナ語
chat-translation-another-language = 別の言語

client-accolades-unlocked-restless = 実績解除：眠らぬ者。ミッドナイトのアトモスフィアを獲得しました。
client-accolades-unlocked-perfect-corner = 実績解除：完璧な角ヒット。
client-accolades-unlocked-shiny = 実績解除：色違い。
client-accolades-unlocked-worth-the-wait = 実績解除：待った甲斐あり。

closet-actions-deleted = 「{ $name }」を削除しました

codec-preference-missing-codecs = このビルドの動画エンジンは Twitch 動画に必要な { $codecs } をデコードできないため、配信画面が真っ黒のままになります。ソースからビルドする場合は、プロプライエタリ・コーデック対応の CEF が必要です（README をご覧ください）。

command-handler-pin-sign-in = /pin：メッセージを送信するにはサインインしてください
command-handler-reply-sign-in = 返信するには Twitch にサインインしてください
command-handler-pin-not-connected = /pin：チャットに接続されていません
command-handler-not-connected = チャットに接続されていません
command-handler-pin-unconfirmed = Twitch がまだメッセージを確認していないため、固定できませんでした
command-handler-pin-automod-held = AutoMod が審査のためメッセージを保留しているため、固定できませんでした
command-handler-not-sent = 送信できませんでした：{ $reason }
command-handler-pin-not-sent = メッセージが送信されなかったため、固定できませんでした
command-handler-pin-sent = 送信して固定しました
command-handler-pin-failed = /pin に失敗しました
command-handler-reply-failed = 返信を送信できませんでした
command-handler-command-failed = コマンドに失敗しました：{ $error }

command-palette-copypastas-doritos-pope = ドリトス＆マウンテンデュー
command-palette-copypastas-guy-fieri = フレーバータウンへようこそ
command-palette-copypastas-low-tier-god = このチャットの元凶コピペ
command-palette-copypastas-ok-boomer = OK Boomer（了解おじさん）
command-palette-copypastas-thanks-doc = ありがとう Doc
command-palette-copypastas-doctor-says = 医者から重度のヤバいと診断された
command-palette-copypastas-salt-supreme = 塩ニュースレター登録
command-palette-copypastas-i-have-questions = 質問がありすぎる
command-palette-copypastas-lets-go = いけえええええ
command-palette-copypastas-pog-spam = POGGERS 連打
command-palette-copypastas-w-stream = 神配信（W stream）
command-palette-copypastas-l-stream = 負け配信（L stream）
command-palette-copypastas-absolute-cinema = 圧倒的シネマ
command-palette-copypastas-tuned-in = 視聴準備完了・全集中
command-palette-copypastas-clip-it = クリップ撮って
command-palette-copypastas-goated = 最強すぎる（GOATED）
command-palette-copypastas-cooking = 神プレイ量産中（COOKING）
command-palette-copypastas-every-time = 毎回これ
command-palette-copypastas-oh-my-god = うそだろ本当にやってる
command-palette-copypastas-standing-ovation = スタンディングオベーション
command-palette-copypastas-chefs-kiss = 絶品（Chef's kiss）
command-palette-copypastas-lock-the-thread = スレ閉鎖レベル
command-palette-copypastas-down-bad = 沼落ち（Down bad）
command-palette-copypastas-no-way = マジかよ
command-palette-copypastas-plot-twist = まさかの展開
command-palette-copypastas-my-honest-reaction = 素直な反応
command-palette-copypastas-skill-issue = スキル不足（Skill issue）
command-palette-copypastas-cope-seethe = 効いてる効いてる（Cope seethe mald）
command-palette-copypastas-ratio = 論破（Ratio）
command-palette-copypastas-real-this-time = 今度こそマジかよ
command-palette-copypastas-i-am-here = 火曜の夜にこのチャットにいる私
command-palette-copypastas-press-f = F を押して敬意を表す
command-palette-copypastas-rip-chat = チャット安らかに（RIP）
command-palette-copypastas-rip-bozo = ざまぁ（RIP bozo）
command-palette-copypastas-gn-king = おやすみ、愛しき王子
command-palette-copypastas-we-lost-him = 彼を失った
command-palette-copypastas-bald-spot = ハゲ疑惑
command-palette-copypastas-last-name-eee = 名字 eee、名前 V
command-palette-copypastas-forsen-cake = その瞬間、彼は悟った
command-palette-copypastas-forsen-aware = すべてを悟った（aware）
command-palette-copypastas-tea-baggers = ティーバッガー
command-palette-copypastas-doritos-detective = ドリトス探偵
command-palette-copypastas-navy-seal = ネイビーシールズ・コピペ（マイルド版）
command-palette-copypastas-andy-bernard = 良き日々は過ぎ去ってから気づく
command-palette-copypastas-be-water = 水になれ、友よ
command-palette-copypastas-totinos-line = Totinos の列で配信を見る私
command-palette-copypastas-comrade-pasta = 同志、反革命分子を発見した
command-palette-copypastas-fast-food-worker = ファストフード店員コピペ
command-palette-copypastas-i-am-12 = 12歳だけどこれ何
command-palette-copypastas-gamer-girl-water = ゲーマーガール水コピペ
command-palette-copypastas-chilis-greeter = Chili's へようこそ
command-palette-copypastas-aware-aware-aware = AWARE 構文コピペ
command-palette-copypastas-mom-said-its-my-turn = ママが次は私の Twitch の番だって
command-palette-copypastas-water-bottle-orange-juice = 机の上のぬるいオレンジジュース
command-palette-copypastas-who-up-watching = この時間に配信見てる人
command-palette-copypastas-mom-gets-home = 5分でママが帰ってくる
command-palette-copypastas-dad-card-pasta = パパのカードでビッツ買った
command-palette-copypastas-shrug = 肩をすくめる
command-palette-copypastas-flip-table = ちゃぶ台返し
command-palette-copypastas-put-table-back = ちゃぶ台を戻す
command-palette-copypastas-lenny = レニー顔
command-palette-copypastas-this-is-fine = 大丈夫だ問題ない（This is fine）
command-palette-copypastas-why-no-talk = なんで黙ってるの
command-palette-copypastas-first = 1コメ（First）
command-palette-copypastas-subbed = サブスクしました！
command-palette-copypastas-no-thoughts = 頭からっぽ
command-palette-copypastas-rent-free = 頭から離れない（Rent free）
command-palette-copypastas-touch-grass = 外に出なよ（Touch grass）
command-palette-copypastas-ratio-fell-off = オワコン（You fell off）
command-palette-copypastas-cinemax = 映画館クオリティ
command-palette-copypastas-tax-fraud = 脱税ネタ
command-palette-copypastas-i-fear-no-man = 何者も恐れぬが…
command-palette-copypastas-ad-block = ブロック推奨
command-palette-copypastas-reading-comprehension = 読解力ゼロ
command-palette-copypastas-modern-problems = 現代の問題には現代の解決策
command-palette-copypastas-thanks-i-hate-it = ありがとう、最悪だ

# チャットコマンド
chat-commands-category-everyone = 全員
chat-commands-category-moderator = モデレーター
chat-commands-category-chat-flow = チャットフロー
chat-commands-category-engagement = エンゲージメント
chat-commands-category-broadcaster = 配信者
chat-commands-category-channel = チャンネル
chat-commands-category-7tv-editor = 7TV エディター
chat-commands-category-custom = カスタム

# 配信時間の短縮表示（分のみ、例：「12分」）
chat-commands-uptime-minutes = { $minutes }分
# 配信時間の短縮表示（時間と分、例：「2時間15分」）
chat-commands-uptime-hours-minutes = { $hours }時間{ $minutes }分

chat-commands-mods-desc = チャットのモデレーター一覧を表示
chat-commands-vips-desc = このチャンネルの VIP 一覧を表示
chat-commands-color-desc = ユーザー名の色を変更
chat-commands-color-details = Twitch の既定カラー名を使えます。Turbo または Prime 会員は任意の 16 進カラーコードも指定できます。
chat-commands-block-desc = 指定ユーザーのメッセージをすべてブロック
chat-commands-block-details = Twitch のブロックとして登録されるため twitch.tv にも反映されます。StreamNook 内だけで非表示にするには /ignore を使ってください。
chat-commands-unblock-desc = ブロックリストからユーザーを解除
chat-commands-disconnect-desc = チャットサーバーから切断
chat-commands-w-desc = プライベートウィスパーを送信
chat-commands-w-details = ウィスパーは Twitch 経由で相手のウィスパー受信箱に届きます。相手が見知らぬ人からのウィスパーを許可している必要があります。
chat-commands-gift-desc = このコミュニティにサブスクをギフト
chat-commands-gift-details = このチャンネルのサブスクページを開きます。そこで「サブスクをギフト」を選べます。支払いは Twitch 上で行われ、StreamNook では課金されません。
chat-commands-vote-desc = 実施中の投票に参加
chat-commands-vote-details = 番号または選択肢名で選べます。チャットの上に投票が表示されると使えます。
chat-commands-ban-desc = ユーザーを永久 BAN
chat-commands-ban-details = モデレーターが /unban で解除するまで有効です。理由はモデレーターチームにのみ表示されます。このチャットではなく、他の担当チャットで BAN するには --channel を付けます（--channel a,b または --channel a --channel b、最大 10 件）。
chat-commands-timeout-desc = ユーザーを一時的に発言禁止（タイムアウト）
chat-commands-timeout-details = 秒数の既定値は 600 秒（10 分）です。Twitch で指定できる最長時間は 2 週間（1209600 秒）です。他の担当チャットでタイムアウトするには --channel を付けます。
chat-commands-unban-desc = 永久 BAN またはタイムアウトを解除
chat-commands-unban-details = 永久 BAN と実行中のタイムアウトの両方を解除します。他の担当チャットで解除するには --channel を付けます。
chat-commands-monitor-desc = ユーザーのメッセージ監視を開始
chat-commands-monitor-details = 監視は Twitch のモデレーション機能です。ユーザーは通常通りチャットできますが、発言がモデレーターチーム向けにフラグ付けされます。
chat-commands-unmonitor-desc = ユーザーのメッセージ監視を終了
chat-commands-restrict-desc = ユーザーのメッセージ制限を開始
chat-commands-restrict-details = 制限されたユーザーにはチャットが通常通り見えますが、発言は誰かが承認するまでモデレーターにしか届きません。
chat-commands-unrestrict-desc = ユーザーのメッセージ制限を終了
chat-commands-clear-desc = チャット履歴をすべて消去
chat-commands-slow-desc = 発言の間隔を制限
chat-commands-slow-details = モデレーターと VIP 以外の全員は、次のメッセージまで指定秒数待つ必要があります。解除するには /slowoff を使います。
chat-commands-slowoff-desc = スローモードをオフにする
chat-commands-followers-desc = チャットをフォロワー限定にする
chat-commands-followers-details = 期間を指定しない場合、フォローしていれば誰でも発言できます。期間を指定すると、その期間以上フォローしている必要があります。解除は /followersoff です。
chat-commands-followersoff-desc = フォロワー限定モードをオフにする
chat-commands-subscribers-desc = チャットをサブスクライバー限定にする
chat-commands-subscribersoff-desc = サブスクライバー限定モードをオフにする
chat-commands-uniquechat-desc = 重複メッセージを禁止（r9k）
chat-commands-uniquechatoff-desc = ユニークチャットモードをオフにする
chat-commands-emoteonly-desc = チャットをエモート限定にする
chat-commands-emoteonlyoff-desc = エモート限定モードをオフにする
chat-commands-announce-desc = チャットの注目を引くお知らせメッセージを強調表示
chat-commands-announce-details = Twitch の /announce と同じく、すべての視聴者のチャットにカラー帯付きで表示されます。
chat-commands-shoutout-desc = 別の配信者のチャンネルを紹介（シャウトアウト）
chat-commands-shoutout-details = チャンネルカード付きの公式 Twitch シャウトアウトを投稿します。2 分に 1 回、同じ相手には 1 時間に 1 回まで使えます。
chat-commands-poll-desc = 投票作成画面を開く（配信者・エディター・モデレーター）
chat-commands-commercial-desc = 全視聴者向けに広告を再生（30〜180 秒）
chat-commands-commercial-details = 広告非表示の対象外の視聴者に広告を流します。長さは 30、60、90、120、150、180 秒のいずれかです。
chat-commands-goal-desc = サブスクまたはフォロワーの目標を作成・編集
chat-commands-goal-details = Twitch のクリエイターゴールページを開きます。目標の作成や変更はそこでのみ行えます。
chat-commands-prediction-desc = 予想作成画面を開く（配信者・エディター・モデレーター）
chat-commands-raid-desc = 視聴者を別のライブ配信チャンネルへレイド
chat-commands-raid-details = レイドのカウントダウンを開始します。発動すると視聴者全員が対象チャンネルへ移動します。中止するには /unraid を使います。
chat-commands-unraid-desc = 進行中のレイドをキャンセル
chat-commands-marker-desc = ストリームマーカーを追加
chat-commands-marker-details = VOD の現在位置にマーカーを付け、後でハイライターからその瞬間を見つけやすくします。
chat-commands-clearmessages-desc = このチャットに表示中のメッセージを非表示にする（見た目のみ、モデレーターの /clear とは別）
chat-commands-clearmessages-details = このペインの表示だけをクリアします。他の人のチャットからは何も削除されません。
chat-commands-openurl-desc = 既定のブラウザーでリンクを開く
chat-commands-popout-desc = このチャンネル（または別チャンネル）のポップアウトチャットをブラウザーで開く
chat-commands-popup-desc = このチャンネル（または別チャンネル）を新しい StreamNook MultiChat ウィンドウで開く
chat-commands-popup-details = ブラウザーを使わずに、そのチャンネルの MultiChat ウィンドウを開きます。
chat-commands-r-desc = 最後に届いたウィスパーに返信
chat-commands-r-details = 一番最近ウィスパーを送ってきた相手にそのまま返信できるので、名前を入力せずに済みます。
chat-commands-clip-desc = 視聴中の配信または動画からクリップを作成
chat-commands-clip-details = クリップエディターを開き、範囲（5〜60 秒）を切り取ってタイトルを付けられます。別チャンネルのチャットではそのチャンネルのライブ配信をクリップします。
chat-commands-chatters-desc = 現在接続中のチャット参加者数を表示
chat-commands-ignore-desc = ユーザーを自分のすべてのチャットから非表示にする（ローカルのみ）
chat-commands-ignore-details = StreamNook 内のすべてのチャットでその相手を非表示にします。Twitch には伝わりません。解除するには /unignore を使います。
chat-commands-settitle-desc = 配信タイトルを設定（配信者・エディター）
chat-commands-setgame-desc = 名前で配信カテゴリーを設定（配信者・エディター）
chat-commands-setgame-details = 大文字・小文字を問わず Twitch のカテゴリー名と一致する必要があります。近い名前がある場合は候補が表示されます。
chat-commands-overlay-desc = このチャンネル（または別チャンネル）を半透明・最前面のチャットウィンドウで表示
chat-commands-overlay-details = ゲームの上に重ねて置ける半透明・最前面チャットです。Ctrl+Alt+N ですべてのオーバーレイのクリック透過を切り替えられます。
chat-commands-uptime-desc = このチャンネルの現在の配信時間を表示
chat-commands-song-desc = 配信で現在流れている曲を識別
chat-commands-song-details = 配信の音声を数秒間聴き取って曲名を検索します。結果を自分で貼り付けない限りチャットには投稿されません。
chat-commands-songs-desc = 「識別した曲」を開く（これまでに識別したすべての曲）
chat-commands-songs-details = /song やプレーヤーの音符ボタンで見つけた曲を新しい順に表示し、各リンクや聴いた配信も確認できます。
chat-commands-remind-desc = チャットにリマインダーを自動投稿（N 分ごと、遅延後、時刻指定、配信時間指定、キーワード反応）。/remind list, remove, enable, disable, clear で管理。x3 で繰り返し指定。
chat-commands-remind-details = アプリが開いている間、StreamNook がリマインダーを投稿します。/remind list, remove, enable, disable, clear で管理できます。
chat-commands-usercard-desc = ユーザーの StreamNook プロフィールカードを開く
chat-commands-user-desc = ユーザーの StreamNook プロフィールカードを開く
chat-commands-banid-desc = Twitch ユーザー ID で BAN（/ban が届かない凍結アカウントにも有効）
chat-commands-nuke-desc = フレーズや /regex/ で一括対処。action = delete | ban | duration。例: /nuke spam ban 5m:1m。実行中の監視は /nuke stop で途中終了。
chat-commands-nuke-details = 過去ウィンドウをさかのぼって一致するすべてのメッセージに実行します。未来ウィンドウを指定すると、その時間だけ新しい一致も捕捉し続けます。入力欄の上のプレビューで、Enter を押す前に対象メッセージ数と人数を確認できます。
chat-commands-undo-desc = このチャンネルで直前の /nuke を取り消す（BAN とタイムアウトのみ。削除は元に戻せません）
chat-commands-undo-details = 直前の /nuke で対象になった全員の BAN やタイムアウトを解除します。削除されたメッセージは復元できません。
chat-commands-endpoll-desc = 実施中の投票を終了して結果を画面に残す（配信者・エディター・モデレーター）
chat-commands-cancelpoll-desc = 実施中の投票をキャンセルして完全に非表示にする（配信者・エディター・モデレーター）
chat-commands-lockprediction-desc = 実施中の予想のベット受付を締め切る（配信者・エディター・モデレーター）
chat-commands-cancelprediction-desc = 実施中の予想をキャンセルして全員に払い戻す（配信者・エディター・モデレーター）
chat-commands-completeprediction-desc = 番号または名前で勝者を選び、実施中の予想の配当を確定する（配信者・エディター・モデレーター）
chat-commands-pin-desc = ID でメッセージをピン留め、相手の最新メッセージをピン留め、または送信してピン留め。ID・ユーザー指定は 30s〜30m（省略すると配信終了までピン留め）
chat-commands-pin-details = ピン留めされたメッセージは、タイマー終了かモデレーターの /unpin まで全員のチャット上部に表示されます。/pin で送信したメッセージは配信終了まで固定されます。
chat-commands-unpin-desc = 現在ピン留めされているメッセージを外す
chat-commands-blockterm-desc = チャンネルの AutoMod ブロック用語にフレーズを追加
chat-commands-blockterm-details = そのフレーズを含むメッセージは AutoMod が保留し、モデレーターの確認待ちになります。
chat-commands-unblockterm-desc = チャンネルの AutoMod ブロック用語からフレーズを削除
chat-commands-refresh-desc = このチャンネルのエモートを強制再取得（ローカルキャッシュを破棄）
chat-commands-refresh-details = このチャンネルの Twitch、7TV、BTTV、FFZ エモートを再取得します。新しいエモートが表示されないときに使ってください。
chat-commands-reload-desc = ハードリフレッシュ：配信を再起動し、チャットを再接続・再読み込み（エモート以外も含む）
chat-commands-spam-desc = メッセージを連続送信（最大 1000 回）。/spam stop で途中停止。
chat-commands-spam-details = 1 秒間隔、または「設定 > チャット > スパムとピラミッド」の速度で送信します。1 回だけ変えるには末尾に --delay <ms> を付けます。あなたの権限で Twitch が許可する速度を超えると送信が弾かれたり 1 時間発言できなくなったりするほか、モデレーターにスパムでタイムアウトされる場合があります。チャンネルごとに同時実行は 1 件です。
chat-commands-pyramid-desc = 単語やエモートを 1, 2, 3… と指定の高さまで積んで戻す（高さ最大 100）。/pyramid stop で途中停止。
chat-commands-pyramid-details = 高さ N で 2N-1 行送信します（/pyramid 5 Kappa は 5 段まで上がって戻る 9 行）。送信間隔は /spam と同じで、「設定 > チャット > スパムとピラミッド」の設定または末尾の --delay <ms> に従います。一番長い行は 1 メッセージ 500 文字以内に収める必要があります。権限の上限速度を超えると送信が弾かれたり 1 時間発言できなくなったりし、モデレーターにタイムアウトされる場合があります。
chat-commands-me-desc = ユーザー名の色でアクションメッセージとして送信
chat-commands-help-desc = コマンドの使い方を表示、または一覧表示
chat-commands-untimeout-desc = タイムアウトを途中で解除
chat-commands-untimeout-details = 他の担当チャットで解除するには --channel を付けます。
chat-commands-warn-desc = 再びチャットする前に確認が必要な警告を送信
chat-commands-warn-details = 相手はあなたの理由を見て同意するまで入力できなくなります。それ以外の処分は行われません。
chat-commands-shield-desc = シールドモードをオンにする
chat-commands-shield-details = レイドや荒らし対策として設定しておいた厳格なチャット設定を一括で適用します。
chat-commands-shieldoff-desc = シールドモードをオフにする
chat-commands-announceblue-desc = 青い帯付きのお知らせを送信
chat-commands-announcegreen-desc = 緑の帯付きのお知らせを送信
chat-commands-announceorange-desc = オレンジの帯付きのお知らせを送信
chat-commands-announcepurple-desc = 紫の帯付きのお知らせを送信
chat-commands-mod-desc = ユーザーをモデレーターに任命
chat-commands-unmod-desc = モデレーターを解除
chat-commands-vip-desc = ユーザーを VIP に任命
chat-commands-unvip-desc = VIP を解除
chat-commands-rules-desc = チャンネルのチャットルールを表示
chat-commands-followage-desc = 自分（または指定ユーザー）がこのチャンネルをフォローしている期間を表示
chat-commands-follows-desc = チャンネルのフォロワー数を表示
chat-commands-accountage-desc = 自分（または指定ユーザー）の Twitch アカウント作成からの経過期間を表示
chat-commands-viewers-desc = 現在の視聴者数を表示
chat-commands-founders-desc = チャンネルのファウンダー一覧を表示
chat-commands-founders-details = ファウンダーは、パートナーまたはアフィリエイトになったチャンネルの初期サブスクライバーです。
chat-commands-namehistory-desc = ユーザーが以前使っていた名前を表示
chat-commands-namehistory-details = 過去の名前は公開の履歴サービスから取得するため、ごく最近の改名は反映されていない場合があります。
chat-commands-logs-desc = このチャットでのユーザーの最新メッセージを表示
chat-commands-sharedchat-desc = このチャットが誰と共有されているか確認
chat-commands-sharedchat-details = 配信者の場合は、共有チャットを開始できる配信マネージャーも開きます。
chat-commands-reply-desc = ユーザーの最新メッセージに返信
chat-commands-say-desc = カスタムコマンドをスキップして入力した文字をそのまま送信
chat-commands-shrug-desc = メッセージの末尾に ¯\_(ツ)_/¯ を付けて送信
chat-commands-lurk-desc = 毎回ランダムな一言でチャットにロム専（lurk）を伝える
chat-commands-squishy-desc = notsquishY コピペを投稿
chat-commands-redeem-desc = このチャンネルの報酬を開く
chat-commands-reconnect-desc = 配信を再起動せずにこのチャットだけ再接続
chat-commands-unignore-desc = /ignore で非表示にしたユーザーを再び表示
chat-commands-setcolor-desc = 指定ユーザーの名前を好きな色で表示（自分だけに表示）
chat-commands-setname-desc = 自分だけに表示されるニックネームを相手に付ける
chat-commands-localmod-desc = このチャットでモデレーターと配信者のみ表示（自分だけ）
chat-commands-localmod-details = /localmodoff で解除できます。StreamNook を閉じるまで有効です。
chat-commands-localmodoff-desc = モデレーター限定表示をオフにする
chat-commands-localsub-desc = このチャットでサブスクライバーとスタッフのみ表示（自分だけ）
chat-commands-localsub-details = /localsuboff で解除できます。StreamNook を閉じるまで有効です。
chat-commands-localsuboff-desc = サブスクライバー限定表示をオフにする
chat-commands-localascii-desc = 通常の ASCII テキストのメッセージのみ表示（自分だけ）
chat-commands-localascii-details = 絵文字や非ラテン文字を含むメッセージを隠します。/localasciioff で解除できます。
chat-commands-localasciioff-desc = ASCII 限定表示をオフにする
chat-commands-localr9k-desc = このチャットで同じ内容の連続メッセージを折りたたむ（自分だけ）
chat-commands-localr9k-details = /localr9koff で解除できます。すでに表示中のメッセージにもすぐ反映され、StreamNook を閉じるまで有効です。
chat-commands-localr9koff-desc = このチャットのローカル重複折りたたみをオフにする
chat-commands-search-desc = このチャットを検索（Ctrl+F と同じ）
chat-commands-favorite-desc = このチャンネル（または別チャンネル）をお気に入りに追加
chat-commands-unfavorite-desc = お気に入りからチャンネルを削除
chat-commands-join-desc = チャンネルのチャットをチャットドックに追加
chat-commands-part-desc = チャットドックからチャットを削除
chat-commands-echo-desc = 自分だけに見える行をこのチャットに表示
chat-commands-copy-desc = テキストをクリップボードにコピー
chat-commands-copy-details = よく使うリンクをコピーするなど、自分のカスタムコマンド内で便利です。
chat-commands-tts-desc = このデバイスでテキストを読み上げ
chat-commands-screenshot-desc = 現在の配信画面を Pictures\StreamNook に保存
chat-commands-addstreamhighlight-desc = 配信のこの瞬間をハイライトファイルに記録
chat-commands-addstreamhighlight-details = 時刻、配信時間、タイトル、メモを保存します。/openstreamhighlights で一覧を開けます。
chat-commands-openstreamhighlights-desc = 配信ハイライトファイルを開く
chat-commands-emoteinfo-desc = このチャンネルで読み込み済みのエモート数をプロバイダー別に集計
chat-commands-emoteinfo-details = /ffz、/bttv、/seventv はそれぞれのプロバイダーだけを表示します。
chat-commands-7tv-desc = 7TV エモートを検索、または 7TV エディターならこのチャンネルのセットを編集
chat-commands-7tv-details = 追加・削除・名前変更には、このチャンネルを編集できる 7TV アカウントが必要です。
chat-commands-add-desc = このチャンネルのセットに 7TV エモートを追加
chat-commands-add-details = /7tv add の短縮コマンドです。このチャンネルのエモートを編集できる 7TV アカウントで利用できます。
chat-commands-remove-desc = このチャンネルのセットから 7TV エモートを削除
chat-commands-remove-details = /7tv remove の短縮コマンドです。このチャンネルのエモートを編集できる 7TV アカウントで利用できます。
chat-commands-alias-desc = このチャンネルのセット内の 7TV エモート名を変更
chat-commands-alias-details = /7tv alias の短縮コマンドです。このチャンネルのエモートを編集できる 7TV アカウントで利用できます。
chat-commands-streamlink-desc = この配信を Streamlink で開く
chat-commands-streamlink-details = Streamlink がインストールされ、PATH に通っている必要があります。
chat-commands-exporttext-desc = StreamNook のエクスポートフォルダー内のファイルに 1 行追記
chat-commands-exporttext-details = テキストファイルのみ対応します（拡張子は .txt、.csv、.log、.md、.json。省略時は .txt）。
chat-commands-openfile-desc = エクスポートフォルダー内のファイルを表示、またはフォルダーを開く
chat-commands-openfile-details = ファイルはフォルダー内で選択表示されるだけで、実行はされません。
chat-commands-proc-desc = 確認後にこのコンピューター上のプログラムを実行
chat-commands-proc-details = 最初にシステムダイアログで実行対象のプログラムが表示されます。自分で入力したものだけを実行してください。
chat-commands-setting-desc = 設定名を指定して値を参照または変更
chat-commands-timer-desc = 指定時間後にコマンドを実行またはメッセージを送信
chat-commands-timer-details = 遅延時間は 30s、5m、1h30m のように指定します。/timer stop でここにある待機中タイマーをすべてキャンセルします。
chat-commands-runin-desc = 開いている別のチャットでコマンドを実行またはメッセージを送信
chat-commands-foreach-desc = リストの各項目に対して 1 つのコマンドを実行
chat-commands-foreach-details = 最大 20 件です。メッセージは Twitch の制限内に収まるよう間隔を空けて送信されます。
chat-commands-chain-desc = 複数のコマンドを順番に実行
chat-commands-barrelroll-desc = バレルロールする
chat-commands-party-desc = アプリ全体を数秒間パーティーカラーで点滅させる
chat-commands-raw-desc = チャット接続に生の IRC 行を送信
chat-commands-raw-details = Twitch IRC に詳しい方向けです。2023 年以降、Twitch はほとんどの生コマンドを無視します。JOIN と PART は拒否されるため /join と /part を使ってください。
chat-commands-fakemsg-desc = 自分だけに見える仮想のチャットメッセージを表示（開発ビルド用）
chat-commands-debug-env-desc = アプリのバージョン、システム情報、データフォルダーを表示
chat-commands-debug-chat-desc = 最近のチャット接続イベントを表示
chat-commands-debug-eventsub-desc = EventSub の接続状態を表示
chat-commands-debug-logs-desc = ログフォルダーを開く
chat-commands-debug-logging-desc = 詳細ログのオン／オフを切り替え
chat-commands-debug-limits-desc = このチャットでのメッセージ送信上限を表示
chat-commands-automations-desc = オートメーションルールをオフ・オン・テストに切り替え、または現在の状態を表示
chat-commands-automations-details = Off はすべてのルールを停止、Test は送信せずに各ルールの動作を確認、On は返信・通知・モデレーションを実行します。引数なしでは現在の状態を表示します。
chat-commands-afk-desc = このデバイスで自分を離席中に設定
chat-commands-afk-details = 離席中は、離席ルールがメンションに対してあなたのメッセージで応答します。離席設定はこのデバイスのみ有効です。/back で解除できます。
chat-commands-back-desc = このデバイスの離席状態を解除
chat-commands-purge-desc = 1 秒間のタイムアウトで相手のメッセージを消去
chat-commands-delete-desc = 1 件のメッセージ、または相手の最新メッセージを削除
chat-commands-automod-desc = AutoMod が保留した最新のメッセージを許可または拒否
chat-commands-lowtrust-desc = このチャンネルの監視中・制限中ユーザーと発言を一覧表示
chat-commands-modlogs-desc = モデレーションログを表示または非表示
chat-commands-requests-desc = 報酬リクエストのキューを開く
chat-commands-requests-details = このチャンネルの Twitch 報酬キューをブラウザーで開きます。
chat-commands-raidbrowser-desc = レイド先としてフォロー中のライブ配信チャンネルを一覧表示
chat-commands-raidsend-desc = カウントダウンを待たずに今すぐレイドを実行
chat-commands-massunban-desc = チャンネル内の全員の BAN を解除
chat-commands-massunban-details = 秒間約 3 件ペースで永久 BAN をすべて解除します（開始前に確認があります）。/massunban stop で中断できます。タイムアウトは時間経過で自動解除されます。
chat-commands-leadmod-desc = モデレーターをリードモデレーターに昇格
chat-commands-unleadmod-desc = リードモデレーターを解除
chat-commands-editor-desc = チャンネルのエディターに任命
chat-commands-editor-details = エディターはタイトル、カテゴリー、広告などを変更できるため、実行前に確認が求められます。
chat-commands-uneditor-desc = エディターを解除

# Command Palette sources (quick actions, settings catalog, dynamic providers)

command-palette-sources-chat-profile-default-title = チャットプロファイルを切替: デフォルト
command-palette-sources-chat-profile-default-subtitle = 通常のチャット設定をそのまま使います
command-palette-sources-chat-profile-title = チャットプロファイルを切替: { $name }
command-palette-sources-wear-look-title = ルックを適用: { $name }
command-palette-sources-wear-look-subtitle = クローゼットのバッジ、ペイント、名前の色

command-palette-sources-copied-clipboard = クリップボードにコピーしました
command-palette-sources-copy-failed = コピーに失敗しました
command-palette-sources-open-browser-failed = ブラウザーでリンクを開けませんでした

command-palette-sources-sleep-fired = スリープタイマーが終了し、配信を停止しました
command-palette-sources-sleep-set = スリープタイマーを{ $count }分に設定しました
command-palette-sources-sleep-none-active = 作動中のスリープタイマーはありません
command-palette-sources-sleep-cancelled = スリープタイマーを解除しました
command-palette-sources-sleep-subtitle-idle = { $count }分後に配信を自動停止
command-palette-sources-sleep-subtitle-active = 残り{ $remaining }分 · クリックで{ $minutes }分に再設定

command-palette-sources-no-active-stream = 再生中の配信はありません

command-palette-sources-all-platforms = すべてのプラットフォーム
command-palette-sources-switch-platform-title = { $platform }に切替
# Count of followed channels currently live on the selected platform
command-palette-sources-switch-platform-subtitle = フォロー中の配信 { $count }件がライブ中

command-palette-sources-open-your-songs-title = 識別した曲を開く
command-palette-sources-open-your-songs-subtitle = 識別した曲と各サービスのリンク一覧

command-palette-sources-search-all-chats-title = 開いている全チャットを検索
command-palette-sources-search-all-chats-subtitle = このウィンドウ内の開いているチャットからメッセージを検索
command-palette-sources-open-multichat-title = MultiChat を開く
command-palette-sources-open-multichat-subtitle = チャット専用のポップアウトウィンドウを新規作成
command-palette-sources-open-stream-queue-title = 配信キューを開く
command-palette-sources-open-stream-queue-subtitle = 次に再生するチャンネルの確認と並べ替え
command-palette-sources-play-next-queue-title = 配信キューの次を再生
command-palette-sources-play-next-queue-subtitle = キュー内の次のライブ配信チャンネルへすぐ切替
command-palette-sources-clear-stream-queue-title = 配信キューをクリア
command-palette-sources-clear-stream-queue-subtitle = キュー内のチャンネルをすべて削除
command-palette-sources-stream-queue-cleared = 配信キューをクリアしました
command-palette-sources-open-drops-title = Drops を開く
command-palette-sources-open-drops-subtitle = 実施中のキャンペーン、獲得済みの報酬、自動化の状態
command-palette-sources-open-badges-title = バッジとペイントを開く
command-palette-sources-open-badges-subtitle = Twitch と 7TV のコスメティック一覧を見る
command-palette-sources-open-7tv-emotes-title = 7TV エモートを開く
command-palette-sources-open-7tv-emotes-subtitle = 編集権限があるチャンネルの 7TV エモート、セット、編集者を管理
command-palette-sources-open-streamnook-badge-title = StreamNook バッジタブを開く
command-palette-sources-open-streamnook-badge-subtitle = ランク、ティア、アイデンティティを確認
command-palette-sources-open-whispers-title = ウィスパーを開く
command-palette-sources-open-whispers-subtitle = Twitch から取り込んだダイレクトメッセージ
command-palette-sources-open-profile-title = プロフィールを開く
command-palette-sources-open-profile-subtitle = アカウント、バッジ、StreamNook アイデンティティ
command-palette-sources-clear-search-history-title = 検索履歴を消去
command-palette-sources-clear-search-history-subtitle = すべての画面で保存された検索履歴を削除
command-palette-sources-search-history-cleared = 検索履歴を消去しました
command-palette-sources-theater-mode-subtitle = タスクバーを含め画面いっぱいに配信とチャットを表示
command-palette-sources-keep-compact-on-top-title = コンパクトプレーヤーを最前面に表示
command-palette-sources-keep-compact-on-top-subtitle = コンパクト表示のプレーヤーを他のアプリより前面に固定
command-palette-sources-enter-compact-first = 先にコンパクト表示へ切り替えてください
command-palette-sources-go-home-title = ホームへ移動
command-palette-sources-go-home-subtitle = フォロー中、おすすめ、探す、検索
command-palette-sources-open-settings-title = 設定を開く
command-palette-sources-open-settings-subtitle = すべての設定
command-palette-sources-changelog-title = 更新履歴
command-palette-sources-changelog-subtitle = 各バージョンのリリースノートとアップデート
command-palette-sources-palette-wiki-title = コマンドパレット · ガイドと定型文の管理
command-palette-sources-palette-wiki-subtitle = 機能一覧や、お気に入り・カスタム定型文・エイリアスの管理
command-palette-sources-refresh-follows-title = フォロー中の配信を更新
command-palette-sources-refresh-follows-subtitle = Twitch からライブ中のフォロー一覧を再取得
command-palette-sources-surprise-me-title = フォロー中からランダムに再生
command-palette-sources-surprise-me-subtitle = フォロー中のライブチャンネルからランダムに移動
command-palette-sources-no-live-channels = 選択できるライブチャンネルがありません
command-palette-sources-top-follow-title = 視聴者最多のフォロー配信を見る
command-palette-sources-top-follow-subtitle = フォロー中で現在もっとも視聴者数が多いチャンネル
command-palette-sources-no-live-follows = 現在ライブ中のフォローチャンネルはありません

command-palette-sources-popout-chat-title = 現在のチャットを MultiChat にポップアウト
command-palette-sources-popout-chat-subtitle = この配信のチャットを別ウィンドウに移動
command-palette-sources-compact-view-subtitle = チャットを隠し、小型プレーヤーサイズに縮小
command-palette-sources-restart-stream-title = 現在の配信を再読み込み
command-palette-sources-restart-stream-subtitle = 再生中の配信を停止して再接続
command-palette-sources-stop-stream-title = 現在の配信を停止
command-palette-sources-stop-stream-subtitle = 配信を終了してホームへ戻る
command-palette-sources-toggle-favorite-title = お気に入り配信者を切替
command-palette-sources-toggle-favorite-subtitle = フォローの有無にかかわらずお気に入りに登録
command-palette-sources-follow-current-title = 現在のチャンネルをフォロー
command-palette-sources-follow-current-subtitle = このチャンネルを Twitch のフォローに追加
command-palette-sources-following-toast = { $name } をフォローしました
command-palette-sources-follow-failed = { $name } をフォローできませんでした。もう一度お試しください。
command-palette-sources-unfollow-current-title = 現在のチャンネルのフォロー解除
command-palette-sources-unfollow-current-subtitle = このチャンネルを Twitch のフォローから削除
command-palette-sources-unfollowed-toast = { $name } のフォローを解除しました
command-palette-sources-unfollow-failed = { $name } のフォローを解除できませんでした。もう一度お試しください。
command-palette-sources-drops-current-game-title = 現在のゲームの Drops を見る
command-palette-sources-drops-current-game-subtitle = この配信のゲームで絞り込んで Drops を開く
command-palette-sources-no-game-category = 現在の配信にはゲームカテゴリーがありません
command-palette-sources-browse-current-game-title = このゲームの他の配信を探す
command-palette-sources-browse-current-game-subtitle = ホームでこの配信のゲームカテゴリーページを開く
command-palette-sources-open-streamer-profile-title = この配信者のプロフィールを開く
command-palette-sources-open-streamer-profile-subtitle = アプリ内モーダル: 自己紹介、パネル、SNS、フォロワー数
command-palette-sources-create-clip-title = クリップを作成
command-palette-sources-create-clip-subtitle = 視聴中の約30秒をクリップ（ライブ配信または VOD の現在位置）
command-palette-sources-watch-latest-vod-title = この配信者の最新 VOD を見る
command-palette-sources-watch-latest-vod-subtitle = 最新のアーカイブを取得してアプリ内で再生
command-palette-sources-no-archived-vods = { $name } にはアーカイブ済みの VOD がありません
command-palette-sources-load-vods-failed = VOD を読み込めませんでした
command-palette-sources-watch-top-clip-title = この配信者の人気クリップを見る
command-palette-sources-watch-top-clip-subtitle = 最も再生されたクリップを取得してアプリ内で再生
command-palette-sources-no-clips-yet = { $name } にはまだクリップがありません
command-palette-sources-load-clips-failed = クリップを読み込めませんでした

command-palette-sources-copy-url-title = 配信 URL をコピー
command-palette-sources-copied-url = twitch.tv/{ $channel } をコピーしました
command-palette-sources-copy-markdown-title = Markdown リンクとしてコピー
command-palette-sources-copied-markdown = Markdown リンクをコピーしました
command-palette-sources-copy-share-text-title = 共有テキストをコピー
command-palette-sources-copy-share-text-subtitle = 「twitch.tv/X で X の Y 配信を視聴中」
command-palette-sources-share-text-with-game = Twitch で { $name } の { $game } 配信を視聴中: { $url }
command-palette-sources-share-text = Twitch で { $name } の配信を視聴中: { $url }
command-palette-sources-copied-share-text = 共有テキストをコピーしました
command-palette-sources-copy-embed-title = 埋め込み iframe HTML をコピー
command-palette-sources-copy-embed-subtitle = Web サイトやフォーラムへの貼り付け用
command-palette-sources-copied-embed = iframe HTML をコピーしました（parent= を変更してください）
command-palette-sources-open-twitch-title = 現在の配信を twitch.tv で開く
command-palette-sources-open-twitch-subtitle = 既定のブラウザーで開きます（外部リンク）
command-palette-sources-open-schedule-title = この配信者のスケジュールを twitch.tv で開く
command-palette-sources-open-schedule-subtitle = ブラウザーでスケジュールを開く

command-palette-sources-sleep-minutes-title = スリープタイマー · { $count }分
command-palette-sources-sleep-hours-title = スリープタイマー · { $count }時間
command-palette-sources-sleep-cancel-title = スリープタイマーを解除
command-palette-sources-sleep-cancel-subtitle = 予定された自動停止をすべて解除

command-palette-sources-automations-pause-title = オートメーションを一時停止
command-palette-sources-automations-pause-subtitle = 再開するまでルールを停止します
command-palette-sources-automations-paused = オートメーションを一時停止しました
command-palette-sources-automations-resume-title = オートメーションを再開
command-palette-sources-automations-resume-subtitle = ルールを元のテストまたはオン状態に戻します
command-palette-sources-automations-resumed = オートメーションを再開しました
command-palette-sources-automations-away-title = 離席中に設定
command-palette-sources-automations-away-subtitle = 前回の離席メッセージでこの端末を離席中に設定
command-palette-sources-automations-away-set = この端末を離席中に設定しました
command-palette-sources-automations-back-title = 戻りました
command-palette-sources-automations-back-subtitle = この端末の離席状態を解除
command-palette-sources-automations-away-cleared = 離席状態を解除しました

command-palette-sources-github-issue-title = GitHub で問題を報告
command-palette-sources-github-issue-subtitle = ブラウザーで StreamNook の Issue ページを開く
command-palette-sources-github-repo-title = GitHub で StreamNook を開く
command-palette-sources-github-repo-subtitle = ソースコード、リリース、ディスカッション

command-palette-sources-settings-chat-layout = チャット · 外観とレイアウト
command-palette-sources-settings-chat-events = チャット · イベントとカード
command-palette-sources-settings-chat-highlights = チャット · ハイライトとフィルター
command-palette-sources-settings-chat-input = チャット · 入力欄とツール
command-palette-sources-settings-youtube-chat-feed = YouTube チャットフィード
command-palette-sources-settings-poll-prediction-order = 投票と予想の表示順
command-palette-sources-settings-channel-point-redemptions = チャンネルポイント交換
command-palette-sources-settings-spellcheck-dictionary = スペルチェック辞書
command-palette-sources-settings-points-balance = ポイント残高
command-palette-sources-settings-start-poll-prediction = 投票または予想を開始
command-palette-sources-settings-repeat-counter-options = 連投カウンターの色としきい値
command-palette-sources-settings-user-card-details = ユーザーカードの詳細
command-palette-sources-settings-7tv-paint-shadows = 7TV ペイントの影
command-palette-sources-settings-ban-nuke-reasons = BAN・/nuke の理由
command-palette-sources-settings-text-style = テキストスタイル
command-palette-sources-settings-giant-emote-placement = 巨大エモートの配置
command-palette-sources-settings-7tv-personal-emotes = 7TV パーソナルエモート
command-palette-sources-settings-event-wording = イベントの文言
command-palette-sources-settings-first-time-fill = 初見チャットの塗りつぶし
command-palette-sources-settings-first-time-highlight-animation = 初見ハイライトのアニメーション
command-palette-sources-settings-outline-fill = 枠線の塗りつぶし
command-palette-sources-settings-first-time-color = 初見チャットの色
# Stream Overlay setting: how long messages stay visible before disappearing
command-palette-sources-settings-message-lifetime = 表示時間
command-palette-sources-settings-hidden-phrases = 非表示フレーズ
command-palette-sources-settings-event-outline-animation = イベント枠線のアニメーション
command-palette-sources-settings-personalized-recommendations = パーソナライズされたおすすめ
command-palette-sources-settings-platform-accounts = プラットフォームアカウント
command-palette-sources-settings-discord-rich-presence = Discord Rich Presence
command-palette-sources-settings-discord-status = Discord ステータス
command-palette-sources-settings-command-palette = コマンドパレット
command-palette-sources-settings-snippet-manager = 定型文の管理
command-palette-sources-settings-keybindings = キー割り当て
command-palette-sources-settings-keybindings-application = アプリ全体
command-palette-sources-settings-keybindings-navigation = 移動
command-palette-sources-settings-keybindings-multi-view = マルチビュー
command-palette-sources-settings-community-discord = コミュニティ Discord
command-palette-sources-settings-analytics = アナリティクス

command-palette-sources-snippet-category-classic = 定番
command-palette-sources-snippet-category-hype = ハイプ
command-palette-sources-snippet-category-reaction = リアクション
command-palette-sources-snippet-category-f-rip = F / RIP
command-palette-sources-snippet-category-forsen-lore = Forsen 語録
command-palette-sources-snippet-category-long-classic = 長文の定番
command-palette-sources-snippet-category-meme = ミーム
command-palette-sources-snippet-category-chat-commands = チャットコマンド
command-palette-sources-copied-snippet = 「{ $title }」をコピーしました

command-palette-sources-play-pause = 再生 / 一時停止
command-palette-sources-mute-unmute = ミュート / ミュート解除
command-palette-sources-full-screen = フルスクリーン
command-palette-sources-volume-up = 音量を上げる
command-palette-sources-volume-down = 音量を下げる
command-palette-sources-next-followed-title = 次のフォロー中の配信
command-palette-sources-next-followed-subtitle = フォロー中の次のライブチャンネルへ切替
command-palette-sources-prev-followed-title = 前のフォロー中の配信
command-palette-sources-prev-followed-subtitle = フォロー中の前のライブチャンネルへ切替

command-palette-sources-your-channel-title = あなたのチャンネル
command-palette-sources-your-channel-subtitle = ライブ中・オフライン問わず自分のチャットを開く

command-palette-sources-open-marketplace-title = マーケットプレイスを開く
command-palette-sources-open-marketplace-subtitle = プラグインの検索、インストール、更新
command-palette-sources-plugin-updates-title = プラグインの更新（{ $count }）
command-palette-sources-plugin-updates-subtitle = インストール済みプラグインを更新

# Channel status subtitle when no game or viewer count is shown
command-palette-sources-live = ライブ
# Channel status badge in search results
command-palette-sources-live-badge = ライブ
# Channel status when not streaming
command-palette-sources-offline = オフライン
command-palette-sources-viewers-live = 視聴者{ $count }人 · ライブ
command-palette-sources-open-social = { $platform } で { $name } を開く
command-palette-sources-open-direct = { $platform } で { $channel } を開く

command-palette-sources-browse-category-title = { $category } を探す
command-palette-sources-browse-category-subtitle = ホームのカテゴリーページを開く
command-palette-sources-view-drops-title = { $category } の Drops を見る
command-palette-sources-view-drops-subtitle = このゲームで絞り込んで Drops を開く
command-palette-sources-streams-tagged-title = タグ「{ $tag }」の配信
command-palette-sources-streams-tagged-subtitle = タグページを開く

# Core utility helpers (R38)

day-label-today = 今日
day-label-yesterday = 昨日

discovery-languages-any = すべての言語
discovery-languages-other = その他
discovery-languages-device = デバイスの言語

# Button label to claim an earned Twitch drop
drop-requirement-claim = 受け取る
drop-requirement-subs =
    { $count ->
       *[other] { $count }件のサブスクまたはサブスクギフト
    }
drop-requirement-hours-per-day =
    { $days ->
       *[other] 1日 { $hours }時間 · { $days }日間
    }
drop-requirement-minutes-per-day =
    { $days ->
       *[other] 1日 { $minutes }分 · { $days }日間
    }
drop-requirement-soon = まもなく
drop-requirement-in-hours = { $count }時間後
drop-requirement-in-minutes = { $count }分後
drop-requirement-you-got = { $name } を獲得しました
drop-requirement-claimed = 受け取り済み
drop-requirement-ready-open = 開封可能
drop-requirement-named-ready-claim = { $name } を受け取り可能
drop-requirement-ready-claim = 受け取り可能
drop-requirement-subs-progress =
    { $count ->
       *[other] サブスク { $done }/{ $count }件
    }
drop-requirement-day-of = { $day }/{ $total }日目
drop-requirement-done-today = 本日分完了
drop-requirement-next-day-soon = まもなく次の日
drop-requirement-next-day-hours = 次の日まであと { $count }時間
drop-requirement-next-day-minutes = 次の日まであと { $count }分
drop-requirement-min-today = 本日 { $done }/{ $total }分
drop-requirement-resets-soon = まもなくリセット
drop-requirement-resets-hours = あと { $count }時間でリセット
drop-requirement-resets-minutes = あと { $count }分でリセット

drops-stop-autopilot-paused = Autopilot を一時停止しました。続けるには「現在進行中」カードの「再開」を押してください。
drops-stop-autopilot-stopped = Autopilot を停止しました。
drops-stop-stopped-collecting = { $game } の Drops 収集を停止しました。

emote-text-unlisted-tooltip = { $name } · 非公開の 7TV エモート · クリックで表示
emote-text-reveal-one = 非公開の 7TV エモート { $name } を表示
emote-text-reveal-many = 非公開の 7TV エモートを表示

favorite-door-unnamed = どのチャンネルか特定できませんでした

fullscreen-chat-button-hide = チャットを隠す
fullscreen-chat-button-show = チャット
fullscreen-chat-button-hide-shortcut = チャットを隠す ({ $key })
fullscreen-chat-button-show-shortcut = チャット ({ $key })

gpu-recovery-toast-body = グラフィックドライバーのリセットにより GPU が使えなくなりました。再起動すると元に戻り、配信も自動で開き直されます。
gpu-recovery-restart = 再起動
gpu-recovery-toast-title = 映像とチャットがカクついています

# Hours-watched profile roast lines (shown on member profile stats)
hours-watched-roasts-low-0 = 視聴時間はまだほとんどありません。始めたばかりか、妙に健康的な生活を送っていますか？
hours-watched-roasts-low-1 = 視聴記録がほぼゼロです。もう外で日光浴中ですか？見事です。
hours-watched-roasts-low-2 = まだイジるほど時間が足りません。もう少し怪しい選択を重ねてから戻ってきてください。
hours-watched-roasts-pool-0 = 丸々およそ { $count }日分です。ちなみに外の空気もまだおいしいですよ。
hours-watched-roasts-pool-1 = その椅子に丸々 { $count }日座りっぱなし。腰がしっかりツケを数えています。
hours-watched-roasts-pool-2 = { $count }日連続で外に出られたはずなのに、配信を選びましたね。
hours-watched-roasts-pool-3 = 週40時間労働の無給 { $count }週分です。配信者たちも感謝しています。
hours-watched-roasts-pool-4 = 「あと1枠だけ」を { $count }日分。お互いそれが嘘だと知っています。
hours-watched-roasts-pool-5 = どこかであなたのビタミンDが捜索願を出しています。
hours-watched-roasts-pool-6 = 太陽がもうあなたを待つのを諦めるほどの長さです。
hours-watched-roasts-pool-7 = Twitch に { $count }日捧げて見返りはゼロ。もはや伝説です。
hours-watched-roasts-pool-8 = 「これを見たら寝る」という宣言がとっくに賞味期限切れです。
hours-watched-roasts-pool-9 = { $count }日分。それより短い時間で国を丸ごと踏破した人もいます。
hours-watched-roasts-pool-10 = 誰かが何かするのを見続けて労働 { $count }週分。ある意味すごいです。
hours-watched-roasts-pool-11 = 椅子があなたの体型を完全に記憶しました。おめでとうございます？
hours-watched-roasts-pool-12 = 室内で { $count }日。コウモリのほうがまだ健康的な生活リズムです。
hours-watched-roasts-pool-13 = 自分の名前より「これで最後」と言った回数のほうが多いはずです。
hours-watched-roasts-pool-14 = 映画 { $count }本分の時間があったのに、1本も観ていません。
hours-watched-roasts-pool-15 = { $count }日分。立派な懲役期間を、自ら進んで全うしています。
hours-watched-roasts-pool-16 = 水分補給という概念は、一応聞いたことがあるそうです。
hours-watched-roasts-pool-17 = ドラマ丸ごと { $count }シーズン分をチャット欄のスクロールに交換。大胆です。
hours-watched-roasts-pool-18 = 外の空気？草の色すらもう覚えていないのでは。
hours-watched-roasts-pool-19 = { $count }日経過。あなたの歩数はもはや誤差の範囲です。
hours-watched-roasts-pool-20 = 「まだ視聴していますか？」の確認画面のほうがあなたを恐れています。
hours-watched-roasts-pool-21 = 映画 { $count }本分の可能性を、ロード画面とチャット欄に注ぎ込みました。
hours-watched-roasts-pool-22 = 労働 { $count }週分。これで自分を雇えていたレベルです。
hours-watched-roasts-pool-23 = トイレ休憩なしで映画 { $count }本ぶっ通しと同じ長さです。
hours-watched-roasts-pool-24 = 他の何かを観ていれば、およそ { $count }シーズン完走できていました。
hours-watched-roasts-pool-25 = 大陸横断フライト { $count }回分の時間。なのに一歩も動いていません。
hours-watched-roasts-pool-26 = { $count }日分。車で国内を2往復できる長さです。
hours-watched-roasts-pool-27 = およそ { $count }日。天然酵母の一生のかなりの割合に匹敵します。
hours-watched-roasts-pool-28 = 労働 { $count }週分。どこかの人事部が静かに困惑しています。
hours-watched-roasts-pool-29 = 長編映画 { $count }本分の再生時間。ポップコーン代が大変なことになりそうです。
hours-watched-roasts-pool-30 = { $count }日あれば立派なトマトが育つくらいです。ただの豆知識ですが。
hours-watched-roasts-pool-31 = ぐっすり眠れたはずのフライト { $count }回分。代わりにチャット欄でした。
hours-watched-roasts-pool-32 = { $count }シーズン分。動画配信サービスならヘビーユーザー認定されます。
hours-watched-roasts-pool-33 = { $count }日分。あなたがじっとしている間に宇宙ステーションが地球を何百周もしました。
hours-watched-roasts-pool-34 = 率直に言って常軌を逸した時間ですが、その情熱には敬意を表します。
hours-watched-roasts-pool-35 = 居心地のいい配信がたっぷり { $count }日分。文句なしです。
hours-watched-roasts-pool-36 = とことん一途ですね。正直ほほえましいです。
hours-watched-roasts-pool-37 = 推したちに会い続けた { $count }日間。なんだか素敵ですね。
hours-watched-roasts-pool-38 = 毎日の暮らしに寄り添う BGM。とてもいいと思います。
hours-watched-roasts-pool-39 = 楽しい空気と少しの寝不足が { $count }日分。きっとその価値はありました。
hours-watched-roasts-pool-40 = お気に入りのネットの居場所で過ごした { $count }週間。
hours-watched-roasts-pool-41 = 落ち着く配信って特別ですよね。あなたも間違いなく賛成のはず。
hours-watched-roasts-pool-42 = 居場所を見つけて、ずっとそばに居続けました。なんだか温かいです。

hover-pause-taking-action = 操作中
hover-pause-paused = ホバーで一時停止中

ivr-format-date-with-relative = { $date } ({ $relative })
ivr-format-months =
    { $count ->
       *[other] { $count }か月
    }
ivr-format-months-cumulative =
    { $count ->
       *[other] { $count }か月 (累計 { $cumulative }か月)
    }

last-live-now = 今すぐ
last-live-today-at = 今日 { $time }
last-live-tomorrow-at = 明日 { $time }
last-live-weekday-at = { $weekday } { $time }
last-live-duration-hm = { $hours }時間{ $minutes }分
last-live-duration-h = { $hours }時間
last-live-duration-m = { $minutes }分
last-live-under-minute = 1分未満

# Streamer activity line in live notifications
live-activity-just-chatting = 雑談中
live-activity-irl = IRL 配信中
live-activity-travel = お出かけ配信中
live-activity-music = 音楽配信中
live-activity-asmr = ASMR 配信中
live-activity-art = お絵描き・制作中
live-activity-makers = ものづくり配信中
live-activity-food = 料理・食事配信中
live-activity-beauty = ビューティー配信中
live-activity-fitness = フィットネス配信中
live-activity-talk = トーク配信中
live-activity-special-events = スペシャルイベント配信中
live-activity-watch-party = ウォッチパーティ開催中
live-activity-sports = スポーツ観戦中
live-activity-tech = テック系トーク中
live-activity-coding = コーディング中
live-activity-coworking = 作業配信中
live-activity-politics = 政治トーク中
live-activity-animals = 動物と配信中
live-activity-playing = { $game } をプレイ中

live-alerts-everything = フォロー中のすべて
live-alerts-everything-except = フォロー中のすべて ({ $count }件を除く)
live-alerts-channels-muted =
    { $count ->
       *[other] { $shown }チャンネルをミュート中
    }
live-alerts-intro-all = フォロー中のすべてのチャンネルの配信開始を通知します。通知が不要なチャンネルはオフにしてください。
live-alerts-intro-except = フォロー中のすべてのチャンネルの配信開始を通知します ({ $count }件を除く)。
live-alerts-intro-muted =
    { $count ->
       *[other] { $shown }チャンネルがミュートされています。
    }
live-alerts-copy-muted =
    { $count ->
       *[other] Twitch のベルがオフの { $shown }チャンネルをミュートしました。
    }
live-alerts-copy-muted-truncated =
    { $count ->
       *[other] Twitch のベルがオフの { $shown }チャンネルをミュートしました。確認したのはフォロー先の最初の 2,000 件のみです。
    }
live-alerts-copy-nothing = コピーする新しい項目はありません。Twitch のベルがオフのチャンネルはすべてミュート済みです。
live-alerts-copy-nothing-truncated = コピーする新しい項目はありません。Twitch のベルがオフのチャンネルはすべてミュート済みです。確認したのはフォロー先の最初の 2,000 件のみです。
live-alerts-error-signed-out = ベルの設定をコピーするには Twitch にサインインしてください。
live-alerts-error-wrong-account = ここでは Twitch が別のアカウントでサインインされています。ベルの設定をコピーするには元のアカウントに切り替えてください。
live-alerts-error-twitch = Twitch から応答がありませんでした。しばらくしてからもう一度お試しください。
live-alerts-error-busy = ベルの設定をすでにコピー中です。
live-alerts-error-stale = このコピーはもう元に戻せません。
live-alerts-error-save-failed = 保存できませんでした。もう一度お試しください。
live-alerts-undo-back-on =
    { $count ->
       *[other] { $shown }チャンネルの通知をオンに戻しました。
    }
live-alerts-undo-nothing = 元に戻すものはありません。

live-button-live = ライブ視聴中
live-button-behind = ライブから遅延中 · クリックで追いつく
live-button-catching-up = 追いつき中…

settings-row-log-highlights-bans = BAN
settings-row-log-highlights-timeouts = タイムアウト
settings-row-log-highlights-message-deletions = メッセージ削除
settings-row-log-highlights-warnings = 警告
settings-row-log-highlights-unbans-reversals = BAN解除・取り消し
settings-row-log-highlights-roles-mod-vip = ロール (モデレーター / VIP)
settings-row-log-highlights-chat-modes-clear = チャットモード・クリア
settings-row-log-highlights-everything-else = その他すべて
# Highlight style options for mod log entries
mod-log-categories-style-box = ボックス
mod-log-categories-style-bar = バー
mod-log-categories-style-dot = ドット

multichat-window-title-count =
    { $count ->
       *[other] StreamNook MultiChat — { $count }チャンネル
    }

open-badges-in-main-profile-title = { $name }のプロフィール
open-profile-popup-title = { $name }のプロフィール

own-sub-watch-success = サブスク登録が完了しました！ありがとうございます！

# Platform-specific relationship vocabulary (Twitch/Kick vs YouTube)
platform-terms-twitch-follow = フォロー
platform-terms-twitch-following = フォロー中
platform-terms-twitch-unfollow = フォロー解除
platform-terms-twitch-paid = サブスクライブ
platform-terms-twitch-paid-again = 再サブスクライブ
platform-terms-twitch-paid-gift = サブスクギフト
platform-terms-twitch-paid-holder = サブスクライバー
platform-terms-youtube-follow = チャンネル登録
platform-terms-youtube-following = 登録済み
platform-terms-youtube-unfollow = 登録解除
platform-terms-youtube-paid = メンバーになる
platform-terms-youtube-paid-again = 再登録
platform-terms-youtube-paid-gift = メンバーシップギフト
platform-terms-youtube-paid-holder = メンバー

plugin-search-open-in = { $place }で開く
plugin-search-open-marketplace = マーケットプレイスで開く
plugin-search-subtitle-off = プラグイン · オフ · { $action }
plugin-search-subtitle-on = プラグイン · { $action }
plugin-search-not-installed = プラグイン · 未インストール · マーケットプレイスで表示
plugin-search-view-marketplace = マーケットプレイスで表示
plugin-search-automation-desc = ポイントと Drops の自動化は { $name } プラグインです。{ $action }
plugin-search-automation-title = ポイントと Drops の自動化

# Sample chat lines for the profile cosmetics preview
preview-chat-msg-0 = うわーすごい神プレイ、こんなの正直今まで見たことないよ
preview-chat-msg-1 = はいはいそうだね、間違いなく今年のベストプレイだったよ
preview-chat-msg-2 = ヤバすぎる、言葉が出ないから誰かこれで本を書いてくれ
preview-chat-msg-3 = ひどいプレイだなあ、沼ってるのにチャット欄で一番しゃべってるの草
preview-chat-msg-4 = 今世紀最大のトロールだろこれ、マジで研究対象レベル
preview-chat-msg-5 = 試合中ずっとキャリーされてたのに一番声がデカいの面白すぎ
preview-chat-msg-6 = 7TV がこのチャット欄を支えてる、エモート最高すぎて戻れない
preview-chat-msg-7 = 7TV エモートなしのチャットとか無理、これぞネット文化の頂点
preview-chat-msg-8 = マジで Twitch で一番面白い配信、チャット欄が最高だからここが好き
preview-chat-msg-9 = 相変わらずカオスな Twitch チャットだけど、結局それが配信の一番の魅力なんだよな

provider-slash-command-no-mod = このチャンネルのモデレーター権限がありません。
provider-slash-command-not-found = 最近のチャットで「{ $name }」が見つかりませんでした。代わりにそのメッセージからモデレートしてください。
provider-slash-command-twitch-only = /{ $cmd } は Twitch のチャットでのみ使えます。

quality-auto = 自動
quality-auto-playing = 自動 ({ $quality })
quality-source = ソース
quality-resolution-source = { $quality } (ソース)
quality-audio-only = 音声のみ

# /remind slash-command autocomplete hints and badges
reminder-engine-trigger-every = { $duration }ごと
reminder-engine-trigger-in = { $duration }後
reminder-engine-trigger-at = { $time }に
reminder-engine-trigger-uptime = 配信時間 { $duration }で
reminder-engine-trigger-keyword = 「{ $keyword }」で
reminder-engine-badge-step = ステップ
reminder-engine-badge-create = 作成
reminder-engine-badge-manage = 管理
reminder-engine-badge-when = タイミング
reminder-engine-duration-every = { $duration }ごとに繰り返す
reminder-engine-duration-in = 1回のみ、{ $duration }後
reminder-engine-duration-uptime = 1回のみ、配信時間 { $duration }
reminder-engine-repeat-preset = 連続で { $count }回送信
reminder-engine-repeat-max = 最大 { $max }回まで送信 (例: x4)
reminder-engine-verb-every = タイマーで繰り返す
reminder-engine-verb-in = 遅延後に1回だけ実行
reminder-engine-verb-at = 毎日指定時刻に1回実行
reminder-engine-verb-uptime = 配信経過時間で1回実行
reminder-engine-verb-on = キーワード出現時に実行
reminder-engine-verb-now = 今すぐ投稿
reminder-engine-verb-list = リマインダー一覧を表示
reminder-engine-verb-remove = 1件削除
reminder-engine-verb-enable = 1件オンにする
reminder-engine-verb-disable = 1件オフにする
reminder-engine-verb-clear = すべて削除
reminder-engine-verb-help = コマンドリファレンス
reminder-engine-hint-duration = 任意の長さを入力 (30s、90s、20m、1h30m など) してからメッセージを入力
reminder-engine-at-preset = 毎日この時刻に1回実行されます
reminder-engine-hint-clock = 21:00 のような24時間表記の時刻を入力してからメッセージを入力
reminder-engine-hint-keyword = 監視する単語やフレーズを入力してからメッセージを入力
reminder-engine-hint-empty = リマインダーがまだありません — まず作成してください
reminder-engine-hint-message = 投稿するメッセージを入力
reminder-engine-hint-message-or-repeat = メッセージを入力 — または送信回数を選択

reminder-rules-own-switches = リマインダーは上のステータスではなく、それぞれのスイッチに従います。

send-to-source-sign-in-twitch = メッセージを送信するには Twitch にサインインしてください。
send-to-source-not-connected = チャットに接続されていません。
send-to-source-not-sent = メッセージを送信できませんでした
send-to-source-refused = メッセージは送信されませんでした: { $reason }。
send-to-source-refused-with-text = メッセージは送信されませんでした: { $reason }。内容: { $text }

slash-ui-clip-failed = Twitch でクリップを作成できませんでした。もう一度お試しください。
slash-ui-reload-no-stream = /reload: 再生中のライブ配信がありません
slash-ui-reloading = 配信とチャットを再読み込みしています...
slash-ui-overlay-failed = チャットオーバーレイを開けませんでした
slash-ui-multichat-failed = MultiChat ウィンドウを開けませんでした
slash-ui-search-unavailable = ここではチャット検索を利用できません
slash-ui-not-in-dock = { $channel } はチャットドックに入っていません
slash-ui-chat-not-in-dock = そのチャットはチャットドックに入っていません
slash-ui-left-chat = { $channel } のチャットから退出しました
slash-ui-tts-unavailable = このシステムでは音声読み上げを利用できません
slash-ui-reduced-motion = スキップしました: 視差効果を減らす設定がオンです
slash-ui-no-stream-screenshot = スクリーンショットを撮る配信が再生されていません
slash-ui-screenshot-saved = スクリーンショットを保存しました: { $path }

song-id-no-stream = 配信が再生されていません。
song-id-play-unmuted = 先に配信を再生 (ミュート解除) してください。
song-id-capture-failed = 配信の音声をキャプチャできませんでした。
song-id-not-enough-audio = 十分な音声をキャプチャできませんでした。
song-id-match = ♪ { $title } / { $artist }
song-id-no-match = 曲を特定できませんでした。音楽がはっきり聞こえるときにもう一度お試しください。
song-id-error = 曲認識: { $message }

song-links-open-failed = リンクを開けませんでした
song-links-opens-in = { $app } で開く

song-listening-no-stream = 配信が再生されていません。

song-words-vod = VOD
song-words-clip = クリップ
song-words-at-time = { $time } の時点
song-words-at-start = 冒頭
song-words-minutes-in = 開始から { $minutes }分
song-words-hours-minutes-in = 開始から { $hours }時間{ $minutes }分
song-words-hours-in = 開始から { $hours }時間
song-words-just-now = たった今
song-words-minutes-ago = { $count }分前
song-words-hours-ago = { $count }時間前
song-words-days-ago = { $count }日前
song-words-today = 今日
song-words-yesterday = 昨日

streak-wording-watch-streak =
    { $count ->
       *[other] { $count }配信連続視聴
    }

stream-bar-latency-paused = 一時停止中
# Short label inside the player control bar pill while buffering with unknown latency
stream-bar-latency-buf = 読込
stream-bar-latency-seconds = { $seconds }秒
stream-bar-latency-min-sec = { $minutes }分{ $seconds }秒
stream-bar-latency-buffering = バッファリング中
stream-bar-latency-buffering-behind = バッファリング中 · { $time }遅れ
stream-bar-latency-behind-live = ライブから { $time }遅れ
stream-bar-latency-loaded-ahead = 先読み { $seconds }秒
stream-bar-latency-aiming-for = 目標 { $seconds }秒
stream-bar-latency-click-resume = クリックで再開
stream-bar-latency-click-live = クリックでライブに追いつく
stream-bar-latency-right-click-hide-stats = 右クリックで統計を非表示
stream-bar-latency-right-click-stats = 右クリックで統計を表示
stream-bar-latency-aria = ライブ遅延 { $status }。{ $hint }

stream-category-no-clips-anon = このカテゴリーのクリップはまだ作成されていません。
stream-category-no-videos-anon = このカテゴリーの動画はありません。
stream-category-no-live-anon = 現在このカテゴリーで配信中のチャンネルはありません。
stream-category-no-clips = { $name } のクリップはまだ作成されていません。
stream-category-no-videos = { $name } の動画はありません。
stream-category-no-tags =
    { $count ->
       *[other] { $name } で選択中のタグに一致するライブ配信はありません。
    }
stream-category-no-live = 現在 { $name } を配信しているチャンネルはありません。

stream-provider-open-on = { $provider } で開く

stream-tags-page-title = タグ付き配信
stream-tags-screen-title = タグ
stream-tags-add-tag = タグを追加
stream-tags-search-tags = タグを検索
stream-tags-on-screen = 表示中の配信のタグ
stream-tags-too-many = タグは最大5個まで
stream-tags-fail-title = 配信を読み込めませんでした
stream-tags-fail-body = Twitch から応答がありませんでした。しばらくしてからもう一度お試しください。
stream-tags-fail-more = 追加の読み込みに失敗しました
stream-tags-empty-one = このタグで配信中のチャンネルは現在ありません。
stream-tags-empty-many = これらのタグをすべて含む配信は現在ありません。タグを1つ外してみてください。
stream-tags-end = これらのタグの配信は以上です
stream-tags-suggest-failed = タグ候補を取得するため Twitch に接続できませんでした
stream-tags-hint-invalid = タグは25文字以内の英数字で入力してください
stream-tags-show-tagged = 「{ $tag }」タグの配信を表示
stream-tags-show-tagged-quoted = 「{ $tag }」タグの配信を表示

translate-whole-chat-change-failed = このチャットの翻訳設定を変更できませんでした
translate-whole-chat-turn-off-failed = 翻訳をオフにできませんでした
translate-whole-chat-every-language = すべての言語
translate-whole-chat-language-count =
    { $count ->
       *[other] { $count }言語
    }
translate-whole-chat-all-except = { $languages }を除くすべて
translate-whole-chat-offer-toast = このチャットをすべて翻訳しますか？
translate-whole-chat-offer-action = チャットを翻訳

translation-copy-this-language = この言語
translation-copy-unknown-short = 言語を判定できません
translation-copy-unknown-full = このメッセージは短すぎて言語を判定できません。
translation-copy-unsupported-short = { $language }は未対応
translation-copy-unsupported-full = StreamNook はまだ { $language } の翻訳に対応していません。
translation-copy-offline-short = { $language }を取得できませんでした
translation-copy-offline-full = { $language } をダウンロードできませんでした。接続を確認してからもう一度お試しください。
translation-copy-disk-full-short = 空き容量不足
translation-copy-disk-full-full = このデバイスに { $language } 用の空き容量が足りません。容量を空けてからもう一度お試しください。
translation-copy-disk-refused-short = { $language }を保存できませんでした
translation-copy-disk-refused-full = { $language } をこのデバイスに保存できませんでした。もう一度お試しください。
translation-copy-bad-file-short = { $language }を取得できませんでした
translation-copy-bad-file-full = { $language } が正しくダウンロードされませんでした。もう一度お試しください。
translation-copy-failed-short = 翻訳できませんでした
translation-copy-failed-full = このメッセージを翻訳できませんでした。もう一度お試しください。
translation-copy-size-mb = { $size } MB

twitch-sign-in-new-permissions-sentence = 新機能を使うため、Twitch への再サインインが必要です。
twitch-sign-in-new-permissions-short = 新機能のため再サインイン
twitch-sign-in-session-expired-sentence = Twitch のセッションが期限切れです。チャットに再接続するにはもう一度サインインしてください。
twitch-sign-in-session-expired-short = セッション期限切れ、再サインイン

ulid-unknown = 不明

vod-progress-watched = 視聴済み
vod-progress-resume-at = { $time } から再開
vod-progress-under-minute-left = 残り1分未満
vod-progress-hm-left = 残り { $hours }時間{ $minutes }分
vod-progress-h-left = 残り { $hours }時間
vod-progress-m-left = 残り { $minutes }分
vod-progress-s-ago = { $seconds }秒前
vod-progress-hm-ago = { $hours }時間{ $minutes }分前
vod-progress-m-ago = { $minutes }分前

whisper-delivery-sending = 送信中...
whisper-delivery-sent = 送信済み
whisper-delivery-checking = 確認中...
whisper-delivery-delivered = 配信済み
whisper-delivery-not-delivered = 未配信
whisper-delivery-cut =
    { $count ->
       *[other] Twitch によりこのウィスパーは { $count } 文字に短縮されました。
    }
whisper-delivery-reply-refused = このウィスパーは { $name } 宛てに届きました。返信するにはそのアカウントに切り替えてください。
whisper-delivery-session-problem = ウィスパーを読み込むには twitch.tv にもう一度サインインしてください

window-fullscreen-enter = フルスクリーン
window-fullscreen-exit = フルスクリーンを終了

# iPhone Chat: cards over chat, inbox, mentions, whispers, drops lip, search

ios-mention-models-kind-word = ハイライト
ios-mention-models-whisper-lead = ウィスパー
ios-mention-models-channel-on-platform = { $platform } の { $channel }
ios-mention-models-subtitle-reply = { $channel } であなたに返信しました
ios-mention-models-subtitle-mention = { $channel } であなたをメンションしました
ios-mention-models-subtitle-word = { $channel } で
ios-mention-models-subtitle-gift = { $channel } でサブスクをギフトしました
ios-mention-models-empty-whispers-hint = あなた宛てのウィスパーがここに表示されます。
ios-mention-models-empty-all-hint = メンション、返信、ハイライト語句に一致したメッセージがここに表示されます。

ios-whisper-models-empty-hint = Twitch でウィスパーが届くと、会話がここに表示されます。
ios-whisper-models-failed = ウィスパーを読み込めませんでした。
ios-whisper-models-failed-hint = 下に引っ張って再試行してください。
ios-whisper-models-older-on-twitch = これより前のメッセージは Twitch にあります。
ios-whisper-models-load-older = 古いメッセージを読み込む
ios-whisper-models-syncing = ウィスパーを同期中...
ios-whisper-models-live-watch = ライブ · 視聴
ios-whisper-models-live-watch-spoken = ライブ配信中。{ $name } を視聴
ios-whisper-models-live-watch-spoken-category = { $category } をライブ配信中。{ $name } を視聴
ios-whisper-models-reply-failed-title = { $name } への返信を送信できませんでした
ios-whisper-models-reply-refused = このウィスパーは { $name } 宛てです。返信するにはそのアカウントに切り替えてください。

ios-chat-filter-sheet-selected = 選択中
ios-chat-filter-sheet-not-selected = 未選択
ios-chat-filter-sheet-saved-filter = 保存済みフィルター
ios-chat-filter-sheet-clear-all = すべてのフィルターを解除
ios-chat-filter-sheet-profile-picker-hint = チャットプロファイル選択を開きます
ios-chat-filter-sheet-switch-default = デフォルトプロファイルに切り替え
ios-chat-filter-sheet-removed-download = この端末から { $name } を削除したため、このチャットは翻訳されません。もう一度ダウンロード

ios-chat-search-sheet-placeholder-this = メッセージを検索 (from:、is:sub、has:link)
ios-chat-search-sheet-insert-filter = フィルター { $token } を挿入
ios-chat-search-sheet-hint = 単語、ユーザー名、または from:ユーザー や is:sub などの検索条件を入力してください。
ios-chat-search-sheet-deleted = 削除されたメッセージ

ios-drops-lip-hint = ここで獲得できる報酬をすべて表示します
ios-drops-lip-tuck-away = しまう
ios-drops-lip-hairline-label = { $spoken }。Dropsバーを表示
ios-drops-lip-tuck-label = Dropsバーをしまう

ios-drops-sheet-connect-hint = アカウントをリンクするためのゲームページを開きます

ios-hype-train-bar-level-announcement = ハイプトレイン レベル { $level }！
ios-hype-train-bar-spoken-ath = 過去最高記録
ios-hype-train-bar-spoken-percent = { $percent } パーセント
ios-hype-train-bar-level-short = Lv.<n></n>

ios-inbox-hint-mention = このメッセージのチャットを開きます
ios-inbox-hint-whisper = 会話を開きます
ios-inbox-spoken-mention = { $name } が { $channel } であなたをメンションしました: { $text }
ios-inbox-spoken-reply = { $name } が { $channel } であなたに返信しました: { $text }
ios-inbox-spoken-word = { $name } が { $channel } でハイライトに一致しました: { $text }
ios-inbox-spoken-gift = { $name } が { $channel } でサブスクをギフトしました: { $text }
ios-inbox-spoken-unread = 未読。{ $summary }
ios-inbox-whisper-spoken-unread-live = 未読。ライブ中。{ $name } からのウィスパー: { $preview }
ios-inbox-whisper-spoken-unread = 未読。{ $name } からのウィスパー: { $preview }
ios-inbox-whisper-spoken-live = ライブ中。{ $name } からのウィスパー: { $preview }
ios-inbox-whisper-arrival-spoken = { $name } からウィスパー: { $text }
ios-inbox-arrival-in = { $channel } で
ios-inbox-arrival-gift-in = { $channel } でサブスクをギフトしました

ios-live-vote-cards-folds = { $label } を折りたたみます
ios-live-vote-cards-opens = { $label } を開きます

ios-pin-stack-view-hint-chat = チャット内の該当メッセージへスクロールします
ios-pin-stack-view-hint-mentions = メンション一覧で表示します
ios-pin-stack-view-clear-all-label =
    { $count ->
       *[other] ピン留めされた { $count } 件のメンションをすべて消去
    }
ios-pin-stack-view-spoken-mention = { $name } があなたをメンションしました: { $text }
ios-pin-stack-view-spoken-reply = { $name } があなたに返信しました: { $text }
ios-pin-stack-view-spoken-word = { $name } がハイライトに一致しました: { $text }
ios-pin-stack-view-spoken-gift = { $name } がサブスクをギフトしました: { $text }
ios-pin-stack-view-count = ピン留め { $count } 件
ios-pin-stack-view-count-more =
    { $more ->
       *[other] ピン留め { $count } 件 · 他 { $more } 件のカード
    }

ios-poll-card-choice-label = { $title }、{ $percent } パーセント、{ $votes } 票

ios-prediction-card-outcome-label = { $title }、{ $percent } パーセント、倍率 { $ratio }、{ $people } 人
ios-prediction-card-your-points = 所持ポイント

# iPhone Watch stats (Cosmetics > Watch section, AccoladeWall, RelicShowcase, MemberSections)
ios-accolade-wall-progress =
    { $total ->
       *[other] { $total } 件中 { $earned } 件のアコレードを解除済み
    }
ios-accolade-wall-unlocked-state = 解除済み
ios-accolade-wall-locked-state = ロック中
ios-member-sections-emote-used =
    { $count ->
       *[other] { $name }、使用回数 { $shown } 回
    }
ios-watch-section-view-aria-peak-at = ピークは { $time }
ios-watch-section-view-aria-hour-active = { $from }から{ $to }、{ $part }、ピークの { $pct } パーセント
ios-watch-section-view-aria-hour-quiet = { $from }から{ $to }、{ $part }、静か
ios-watch-section-view-aria-dial-hour = { $time }、ピークの { $pct } パーセント
ios-watch-section-view-aria-day-pct = { $day }、{ $pct } パーセント
ios-watch-section-view-aria-day-top = { $day }、{ $pct } パーセント、最多の日
ios-watch-section-view-aria-streak-day-active = { $day }、{ $level }、現在の連続記録中
ios-watch-section-view-aria-streak-day = { $day }、{ $level }
ios-watch-section-view-aria-streak-summary =
    最長の連続記録 { $longest ->
       *[other] { $longest } 日
    }、現在の連続記録 { $current ->
       *[other] { $current } 日
    }

# iPhone You tab, cosmetics, and profile (i13)

ios-cosmetic-closet-color-blue-violet = ブルーバイオレット
ios-cosmetic-closet-color-cadet-blue = カデットブルー
ios-cosmetic-closet-color-chocolate = チョコレート
ios-cosmetic-closet-color-coral = コーラル
ios-cosmetic-closet-color-dodger-blue = ドジャーブルー
ios-cosmetic-closet-color-firebrick = レンガ色
ios-cosmetic-closet-color-golden-rod = ゴールデンロッド
ios-cosmetic-closet-color-hot-pink = ホットピンク
ios-cosmetic-closet-color-orange-red = オレンジレッド
ios-cosmetic-closet-color-sea-green = シーグリーン
ios-cosmetic-closet-color-spring-green = スプリンググリーン
ios-cosmetic-closet-color-yellow-green = 黄緑
ios-cosmetic-closet-default-look-name = マイルック
ios-cosmetic-closet-seventv-sub-required = 7TV のサブスクが必要
ios-cosmetic-closet-no-longer-owned = 未所持
ios-cosmetic-closet-membership-required = メンバーシップが必要
ios-cosmetic-closet-apply-nothing = 「{ $name }」には変更する項目がありませんでした。
ios-cosmetic-closet-apply-success = 「{ $name }」を適用しました。
ios-cosmetic-closet-apply-partial = 「{ $name }」を一部適用しました。{ $reasons }
ios-cosmetic-closet-apply-failed = 「{ $name }」を適用できませんでした。{ $reasons }

ios-chatter-tools-ban-confirm-title = { $name } をBANしますか？
ios-chatter-tools-ban-confirm-message = モデレーターがBANを解除するまで、このチャットに投稿できません。
ios-chatter-tools-warn-title = { $name } に警告
ios-chatter-tools-warn-message = 入力した理由が相手に届き、確認するまでこのチャットに再投稿できなくなります。
ios-chatter-tools-more-colors = その他の色

ios-cosmetics-screen-model-save-look-failed = そのルックを保存できませんでした。
ios-cosmetics-screen-model-deleted-look = 「{ $name }」を削除しました
ios-cosmetics-screen-model-delete-look-failed = そのルックを削除できませんでした。
ios-cosmetics-screen-model-reorder-looks-failed = ルックの並び替えができませんでした。
ios-cosmetics-screen-model-apply-look-failed = そのルックを適用できませんでした。
ios-cosmetics-screen-model-paint-sub-required = このペイントを使うには 7TV のサブスクが必要です
ios-cosmetics-screen-model-badge-sub-required = このバッジを使うには 7TV のサブスクが必要です
ios-cosmetics-screen-model-seventv-expired = 7TV のサインインの有効期限が切れました。もう一度タップしてサインインし直してください。
ios-cosmetics-screen-model-drops-auth = Twitch バッジを変更するには Drops にサインインしてください。

ios-cosmetics-screen-close-save-look = ルック保存フォームを閉じる
ios-cosmetics-screen-wear-look-warnings = { $name } を着用、{ $warnings }
ios-cosmetics-screen-wear-look-hint = 保存したクローゼットのルックを適用します。長押しでその他の操作を表示します。
ios-cosmetics-screen-new-look-name = 新しいクローゼットのルック名
ios-cosmetics-screen-progress-value = { $percent } パーセント、{ $label }、{ $detail }
ios-cosmetics-screen-needs-seventv-sub = 着用するには 7TV のサブスクが必要です
ios-cosmetics-screen-drops-choose-badge = 着用するバッジを選ぶには Drops にサインインしてください。

ios-identity-views-picture-hint = どの画像がどこに表示されるかを説明
ios-identity-views-member-number-caption = StreamNookメンバー番号{ $number }、{ $label }、{ $caption }

ios-mentions-screen-unread =
    { $count ->
       *[other] 未読 { $count } 件
    }

ios-own-identity-header-edit-hint = アトモスフィア、バッジ、ペイント、色
ios-twitch-profile-section-seventv-expired = 7TV のサインインの有効期限が切れました。サインインし直してから、画像を選び直してください。
ios-you-screen-sign-in-kick = Kickでサインイン

# iPhone Watch widget dock (i14)

ios-split-handle-label = 分割
ios-split-handle-percent-chat = チャット { $percent } パーセント

ios-layout-picker-intro = 映像とチャットをこの画面でどう並べるか選びます。「設定」の「プレーヤー」からも変更できます。
ios-layout-picker-half-folded = 半開き（90° テーブルトップ）
ios-layout-picker-half-folded-desc = iPhone Duo をノート PC のように半開きにすると、上の画面いっぱいに映像が映り、下の画面にコントロールが表示されます。
settings-section-large-screens = 大画面
settings-desc-how-the-picture-chat-and-a748 = 開いた iPhone Duo や iPad のような大きな画面で、映像・チャット・ウィジェットをどう配置するか設定します。
settings-row-divider = 仕切りハンドル
settings-desc-a-small-handle-on-the-ec1e = 映像とチャットの境目にある小さなハンドルです。ドラッグでどちらかを広げられ、タップすると元に戻ります。
settings-row-live-cards = ライブカード
settings-opt-in-the-dock = ドック内
settings-opt-over-chat = チャットの上
settings-desc-where-a-prediction-or-poll-df66 = 進行中の予想や投票を表示する場所です。ウィジェット内に大きく出すか、チャットの上部に出すか選べます。

ios-dock-rule-drops-line = このチャンネルでの Drops 進捗を報酬ごとに確認できます。
ios-dock-rule-points-line = ここでの所持ポイントと、受け取れるボーナスを表示します。
ios-dock-rule-hype-train-line = 現在のレベル、次のレベルまでの進捗、残り時間を表示します。
ios-dock-rule-streamer-line = 配信中のチャンネル、視聴者数、あなたの視聴履歴、コラボ相手を表示します。
ios-dock-rule-emote-board-name = エモートボード
ios-dock-rule-emote-board-line = 今チャットで最も使われているエモートと、チャットの勢いを表示します。
ios-dock-rule-second-chat-name = セカンドチャット
ios-dock-rule-second-chat-line = 今のチャットの隣に、もうひとつのチャットをドック内で開きます。
ios-dock-rule-mentions-name = あなたへのメンション
ios-dock-rule-mentions-line = 最近あなたの名前が呼ばれたメッセージを表示します。
ios-dock-rule-clips-name = この配信のクリップ
ios-dock-rule-clips-line = この配信で作られた最新クリップを表示します。
ios-dock-rule-sound-name = サウンドとスリープ
ios-dock-rule-sound-line = 音量調整・ミュート・スリープタイマーを配信のすぐ横で使えます。
ios-dock-rule-channel-line = タイトルやカテゴリー、広告、投票、予想、レイドをまとめて操作できます。
ios-dock-rule-channel-empty = 今ここで管理できる項目はありません。
ios-dock-rule-moderation-line = チャットモード、AutoMod の保留メッセージ、最新のモデレーター操作を表示します。
ios-dock-rule-moderation-empty = チャットは落ち着いています。保留中のメッセージはありません。
ios-dock-rule-commands-line = よく使うチャットコマンドをワンタップで実行できます。
ios-dock-rule-commands-empty = よく使うコマンドをピン留めしましょう。

ios-dock-cards-nuke-running = Nuke 実行中

ios-dock-view-remove-widget = { $name } を削除
ios-dock-view-edit-widgets = ウィジェットを編集
ios-dock-view-move-earlier = 前へ移動
ios-dock-view-move-later = 後ろへ移動
ios-dock-view-change-size = サイズを変更
ios-dock-view-hide-until-result = 結果が出るまで隠す
ios-dock-view-poll-waiting = 投票 · 結果を待っています
ios-dock-view-prediction-waiting = 予想 · 結果を待っています
ios-dock-view-more-widgets =
    { $count ->
       *[other] 他に { $count } 件のウィジェット
    }
ios-dock-view-add-widget = ウィジェットを追加
ios-dock-view-widgets = ウィジェット
ios-dock-view-gallery-empty = すべてのウィジェットがドックに追加済みです。
ios-dock-view-gallery-hint = タップしてドックに追加します。

ios-dock-widgets-no-drops = このチャンネルに Drops はありません
ios-dock-widgets-redeem = 引き換え
ios-dock-widgets-claim-bonus = ボーナス受取
ios-dock-widgets-no-hype-train = まだハイプトレインは始まっていません
ios-dock-widgets-drops-percent = Drops { $percent }%
ios-dock-widgets-hype-pill = Lv.{ $level } · { $percent }%

ios-dock-widgets-more-opens-profile = プロフィールを開きます
ios-dock-widgets-more-taking-pulse = 配信の勢いを計測中
ios-dock-widgets-more-sign-in-time = ログインするとここでの視聴履歴が見られます
ios-dock-widgets-more-shows-together = 一緒に配信している相手を表示します
ios-dock-widgets-more-live-uptime = ライブ { $uptime }
ios-dock-widgets-more-no-emotes = チャットにはまだエモートが投稿されていません
ios-dock-widgets-more-adds-to-message = メッセージに入力します
ios-dock-widgets-more-no-mentions = まだ誰にもメンションされていません
ios-dock-widgets-more-no-clips = この配信のクリップはまだありません
# Short label for the sleep timer row in the compact Sound and sleep widget
ios-dock-widgets-more-sleep = スリープ
# Verb button to pick a sleep timer duration from a menu
ios-dock-widgets-more-sleep-set = 設定
ios-dock-widgets-more-set-sleep-timer = スリープタイマーを設定
# Sleep timer phase while volume is fading out
ios-dock-widgets-more-fading = フェード中
ios-dock-widgets-more-turn-off-sleep = スリープタイマーをオフにする
ios-dock-widgets-more-second-chat-none = 別のチャットを開くとここに並べられます
ios-dock-widgets-more-second-chat-empty = 2つ目のチャットをここに表示
ios-dock-widgets-more-choose-chat = チャットを選ぶ
ios-dock-widgets-more-top-emote = 人気エモート
# Unread mentions count badge on the Mentions dock pill
ios-dock-widgets-more-mentions-new =
    { $count ->
       *[other] 新着 { $count } 件
    }

# VoiceOver hint for hold-to-run destructive controls that show a confirmation dialog
ios-dock-widgets-work-asks-first = 実行前に確認します
ios-dock-widgets-work-no-category = カテゴリーなし
ios-dock-widgets-work-edit-title-category = タイトルとカテゴリーを編集
ios-dock-widgets-work-raiding-countdown = { $name } をレイド中 · { $time }
ios-dock-widgets-work-more-in-manage = 「チャンネルを管理」に他 { $count } 件
ios-dock-widgets-work-one-min = 1分
# Button to snooze the next scheduled ad break
ios-dock-widgets-work-snooze = 延期
ios-dock-widgets-work-run-ad = { $length } 広告を流す
ios-dock-widgets-work-hold-run-ad = 長押しで広告を流す
ios-dock-widgets-work-confirm-run-ad = { $channel } で { $length } の広告を流しますか？
ios-dock-widgets-work-hold-raid-now = 長押しで今すぐレイド
ios-dock-widgets-work-confirm-raid-now = 今すぐレイドしますか？
ios-dock-widgets-work-ads = 広告
ios-dock-widgets-work-redemptions = 引き換え: { $count }
ios-dock-widgets-work-failed-detail = 実行できませんでした: { $error }
ios-dock-widgets-work-moderation-in = { $channel } のモデレーション
# Additional AutoMod held messages waiting in the queue
ios-dock-widgets-work-held-more = 他 { $count } 件
ios-dock-widgets-work-hold-shield-mode = 長押しでシールドモードをオン
ios-dock-widgets-work-confirm-shield-mode = { $channel } でシールドモードをオンにしますか？
# Accessibility label for choosing the duration of a chat mode (e.g. Slow mode length)
ios-dock-widgets-work-mode-length = { $mode } の時間
ios-dock-widgets-work-no-recent-actions = 最近の BAN やタイムアウトはありません
ios-dock-widgets-work-commands-in = { $channel } のコマンド
ios-dock-widgets-work-more-pinned = 他に { $count } 件ピン留め中
ios-dock-widgets-work-choose-commands = コマンドを選ぶ
ios-dock-widgets-work-pin-more-commands = さらにコマンドをピン留め
ios-dock-widgets-work-hold-run-command = 長押しで { $command } を実行
ios-dock-widgets-work-confirm-run-command = { $channel } で { $command } を実行しますか？
ios-dock-widgets-work-open-chat-run = コマンドを実行するにはチャットを開いてください
ios-dock-widgets-work-open-chat-type = コマンドを入力するにはチャットを開いてください
ios-dock-widgets-work-slow-mode-wait =
    { $count ->
       *[other] スローモード、残り { $count } 秒
    }
ios-dock-widgets-work-arrange-pinned = ピン留め中の { $count } 件を並べ替え
ios-dock-widgets-work-no-commands-match = 「{ $query }」に一致するコマンドはありません
ios-dock-widgets-work-runs-instead = 代わりにあなたの { $command } が実行されます
ios-dock-widgets-work-arrange = 並べ替え

# iPhone Watch and player chrome (lane i15)
ios-clip-trim-selection = { $start }〜{ $end } · { $seconds }秒
ios-playback-recovery-reloading-stream = ストリームを再読み込み中
ios-playback-recovery-reload-stream = ストリームを再読み込み
ios-stream-pulse-chat-quiet = チャットは静かです
ios-watch-frames-layout-side-by-side = 左右に並べる
ios-watch-frames-layout-cinema = シネマ
ios-watch-frames-layout-chat-over-video = 映像の上にチャット
ios-watch-frames-layout-stacked = 上下に並べる
ios-watch-frames-layout-auto-desc = ウィンドウが横長のときは左右に、縦長のときは上下に並べます。
ios-watch-frames-layout-side-by-side-desc = 映像の下にウィジェットを置き、その横にチャットを表示します。
ios-watch-frames-layout-cinema-desc = 映像を単独で表示し、下のバーにウィジェット、横にチャットを配置します。
ios-watch-frames-layout-chat-over-video-desc = 映像を最大サイズで表示し、端にチャットを重ねます。
ios-watch-frames-layout-stacked-desc = 横向きでも、上に映像、間にウィジェット、下にチャットを配置します。
ios-watch-frames-tabletop-chat = 操作 + チャット
ios-watch-frames-tabletop-widgets = 操作 + ウィジェット
ios-watch-frames-tabletop-chat-desc = 上半分に映像、平らな下半分にプレーヤー操作とチャットを表示します。
ios-watch-frames-tabletop-widgets-desc = 上半分に映像、下半分にプレーヤー操作とウィジェットドックを表示します。
ios-watch-frames-tabletop-off-desc = 画面を半分折り曲げたときも通常のフラットレイアウトを維持します。
ios-landscape-chrome-width-points = { $points }ポイント
ios-player-chrome-viewers =
    { $count ->
       *[other] { $shown }人が視聴中
    }
ios-player-chrome-share-broadcast = { $name }の配信
ios-player-chrome-share-video = ビデオを共有
ios-player-chrome-live-behind = ライブ、{ $behind }
ios-player-chrome-matches-screen = 画面に合わせます
ios-player-chrome-queue-empty-aria = 配信キュー、空
ios-player-chrome-close-video-hint = 配信を停止して、チャットタブでこのチャットを開きます
ios-setup-wizard-drops-title = Dropsとインベントリ
ios-setup-wizard-kick-subtitle = Kick にサインインすると、フォロー中のチャンネルを読み込んで Kick のチャットに参加できます。
ios-setup-wizard-drops-connected = Drops連携済み
ios-setup-wizard-sign-in-drops = Drops用にサインイン
ios-setup-wizard-signed-in-as = { $name } としてサインイン済み
ios-setup-wizard-kick-connected = Kick連携済み
ios-setup-wizard-sign-in-kick = Kick でサインイン
ios-setup-wizard-notif-iphone-refused = iPhone の設定で StreamNook の通知がオフになっています。許可するまで通知は届きません。
ios-stream-queue-sheet-play-now = 今すぐ再生
ios-stream-queue-sheet-up-next = 次に再生 ({ $count })
ios-stream-queue-sheet-options = オプション
ios-stream-queue-sheet-clear-aria = 配信キューをクリア
ios-stream-queue-sheet-provider-desktop-only = { $provider } · デスクトップのみ
ios-stream-queue-sheet-provider-desktop-only-aria = { $provider }、デスクトップのみ
ios-channel-sheet-pull-to-retry = 下に引いて再読み込みしてください。
ios-create-clip-sheet-making-note = 閉じても大丈夫です。Twitch が作成できれば、自分のクリップに表示されます。
ios-create-clip-sheet-selection = クリップの選択範囲
ios-offline-room-view-latest-broadcast = 最新の配信
ios-together-sheet-watching-aria = { $name }、視聴中
ios-watch-vertical-view = 縦画面表示
ios-watch-landscape-view = 横画面表示
ios-watch-could-not-play-video = このビデオを再生できませんでした
ios-watch-could-not-play-latest-broadcast = 最新の配信を再生できませんでした
ios-watch-went-offline-chat-running = { $name } がオフラインになりました。チャットは続きます。
ios-watch-is-offline-chat-running = { $name } はオフラインです。チャットは続きます。
ios-watch-couldnt-play-chat-running = この配信を再生できませんでした。チャットは続きます。
ios-watch-couldnt-play-chat-only = この配信を再生できないため、チャットのみ表示しています

# iPhone Rewards, wallet, badges
# The Homies custom badge tier in Badge order, separate from Homies role badges
ios-badge-order-homies-custom = Homies カスタム
ios-badge-sheet-loading = バッジを読み込み中...
ios-badge-sheet-not-found = バッジが見つかりません
ios-badge-sheet-link-missing = このバッジのリンクは古いか、Twitch で公開終了している可能性があります。
ios-badge-sheet-load-failed = このバッジを読み込めませんでした
ios-badges-segment-hide-failed = 非表示にできませんでした。しばらくしてからもう一度お試しください。
ios-campaign-sheet-shows-how-to-earn = 獲得方法を表示します
# Accessibility value for an expanded collapsible section (game campaigns or channel list)
ios-drops-segment-expanded = 展開済み
# Accessibility value for a collapsed collapsible section (game campaigns or channel list)
ios-drops-segment-collapsed = 折りたたみ済み
ios-drops-segment-stale-progress = 保存済みの進行状況を表示中（Twitch の同期が遅延しています）
ios-drops-segment-collapse-game = ゲームを折りたたみます
ios-drops-segment-show-campaigns = ゲームのキャンペーンを表示します
ios-drops-segment-connect-desc = Drops を連携してキャンペーンの進行状況を追跡し、視聴しながら報酬を獲得できます。
ios-drops-segment-approve-twitch = Twitch で承認…
ios-drops-segment-connect-drops = Drops を連携
ios-rewards-screen-signed-out-title = Drops とバッジ
ios-rewards-screen-signed-out-desc = Twitch でサインインすると、Drops キャンペーンの進行状況を追跡し、まだ獲得できるバッジを確認できます。
ios-rewards-store-signin-closed = Twitch が Drops を承認する前にサインイン画面が閉じられました。
ios-rewards-store-drops-connected = Drops を連携しました！
ios-bits-pane-unavailable = ここでは現在ビッツを利用できません。
ios-wallet-button-hint-chest = ボーナスチェストを受け取ってウォレットを開きます
ios-wallet-button-hint = ウォレットを開きます
# $count is the raw point cost for plural selection, $amount is the formatted number
ios-wallet-sheet-cost-points =
    { $count ->
       *[other] { $amount } ポイント
    }
# Accessibility hint on the unlocked-emote celebration overlay (tapping closes it)
ios-wallet-sheet-dismisses = 閉じます
ios-badge-order-row-preview-aria = プレビュー。{ $caption }
ios-badge-order-row-handle-hint = 2つのハンドルをタップすると入れ替わります。アクションで上下に移動できます。
ios-badge-order-row-move-top = 一番上へ移動
ios-badge-order-row-move-bottom = 一番下へ移動
settings-row-my-badge = 自分のバッジ
settings-desc-badge-order-below-turns-single-1728 = 下の「バッジの並び順」でサービスごとにオン・オフを切り替えられます。
settings-desc-takes-your-streamnook-badge-off-ac9a = きれいなスクリーンショット用に、自分の画面でだけ自分の名前から StreamNook バッジを外せます。

# iPhone Browse, Recap, app shell, sign-in, and shared design

ios-core-bridge-start-failed = コアを起動できませんでした: { $error }
ios-integrity-mint-replaced = 新しいセキュリティ確認に置き換わりました
ios-integrity-mint-not-active = Twitchのセキュリティ確認はアプリが開かれるのを待っています
ios-integrity-mint-timed-out = Twitchのセキュリティ確認が{ $seconds }秒以内に応答しませんでした
ios-kick-models-waiting = サインインを待っています…
ios-kick-models-sign-in-incomplete = サインインが完了しませんでした
ios-kick-models-sign-in-cancelled = サインインがキャンセルされました
# Short uppercase Hype Train level badge shown over a stream preview thumbnail.
ios-shell-hype-level-chip = LV { $level }
ios-stream-tags-too-many = タグは最大5個まで
ios-stream-tags-fail-title = これらの配信を読み込めませんでした
ios-stream-tags-fail-more = これ以上読み込めませんでした
ios-stream-tags-empty-one = 現在このタグでライブ配信中のチャンネルはありません。
ios-stream-tags-empty-many = これらのタグをすべて含むライブ配信は現在ありません。1つ外すとさらに表示されます。
ios-stream-tags-suggest-failed = タグ候補を取得するためTwitchに接続できませんでした
ios-stream-tags-enter-invalid = タグは25文字以内の英数字で入力してください
ios-stream-tags-chip-label = 「{ $tag }」タグの配信を表示
ios-stream-tags-typed-row = 「{ $tag }」タグの配信を表示
ios-stream-tags-count =
    { $count ->
       *[other] タグ { $count }件
    }
ios-app-model-quality-changed = 画質を{ $quality }に変更しました
ios-app-model-quality-fallback = 「{ $actual }」に切り替えました: この配信には「{ $requested }」がありません
ios-app-model-quality-failed = 画質を変更できませんでした: { $error }
ios-app-model-vertical-failed = 縦向きに切り替えられませんでした。しばらくしてからもう一度お試しください。
ios-app-model-landscape-failed = 横向きに切り替えられませんでした。しばらくしてからもう一度お試しください。
ios-app-model-stream-restarted = 新しい設定で配信を再起動しました
ios-app-model-restart-failed = 配信を再起動できませんでした
ios-app-model-clip-editor-closed = このクリップエディターは閉じました。もう一度開いてください。
ios-app-model-sign-out-failed = サインアウトに失敗しました。もう一度お試しください。
# Fallback reward name when a reward-granted event omits a title.
ios-app-model-event-reward = イベント報酬
ios-app-model-achievement-unlocked = 実績を解除しました: { $title }
# Accolade name earned when waiting in an offline room until the streamer goes live.
ios-app-model-accolade-worth-the-wait = 待った甲斐あり
ios-app-model-raid-joining = レイド開始！{ $channel }に移動中…
ios-app-model-auto-switch-failed = 自動切り替えに失敗しました。別の配信を手動で選んでください。
ios-app-model-queue-added = { $name }を配信キューに追加しました
ios-app-model-queue-add-failed = 配信キューにチャンネルを追加できませんでした
ios-app-model-queue-missing = この配信はキューにもうありません
ios-app-model-queue-start-failed = キューの配信を開始できませんでした
ios-kick-account-session-expired = Kickのセッションが期限切れです。
ios-category-screen-name-failed = カテゴリー名を読み込めませんでした
ios-category-screen-missing = このカテゴリーはTwitchにもうありません。
ios-category-tags-none = タグなし
ios-category-tags-list = タグ: { $tags }
ios-category-tags-filter-by = { $tag }で絞り込む
ios-category-tags-filter-by-quoted = タグ「{ $tag }」で絞り込む
ios-stream-card-opens-stream = 配信を開く
ios-stream-card-open-category = { $category }を開く
ios-stream-card-share-channel = チャンネルを共有
ios-stream-card-copy-channel-link = チャンネルリンクをコピー
ios-favorite-door-unknown-channel = どのチャンネルか判別できませんでした
# VoiceOver label for a Following tab shelf header (e.g. "Favorites, 3 live").
ios-following-screen-shelf-live = { $title }、{ $count }件ライブ中
ios-recap-story-rewinding = Twitchでの1年を振り返っています
ios-recap-story-card-of = カード { $current } / { $total }
ios-recap-story-picture-aria = { $year }年のRecap画像
ios-sign-in-invalid-url = Twitchのサインインページが有効なリンクではありません
ios-platform-chooser-platform-aria = プラットフォーム: { $platform }
ios-platform-chooser-hint = 表示するプラットフォームを選択

# 配信オーバーレイビルダー、レンダラー、ライブプレビュー

## Settings primitives (descriptions & option labels)
settings-desc-blur-7tv-emotes-not-approved-dfee = 7tv.app で公開承認されていない 7TV エモートを配信オーバーレイ上でぼかします。
settings-opt-event-card = イベントカード
settings-opt-accent = アクセント
settings-opt-body-text = 本文
settings-opt-drift = ドリフト
settings-opt-pop = ポップ
settings-opt-stamp = スタンプ
settings-opt-semibold = セミボールド
settings-opt-inline = インライン
settings-opt-rounded = 角丸
settings-opt-speech = 吹き出し
settings-opt-subscriber = サブスクライバー
settings-opt-gifted-subs = サブスクギフト
settings-opt-blossom = ブロッサム
settings-opt-bloom = ブルーム
settings-opt-authority-roles = 権限ロール
settings-opt-everything-else = その他
settings-opt-homies-custom = Homies カスタム

## LiveOverlayFeed
live-overlay-feed-add-source = ライブチャットを表示するにはソースを追加してください。
live-overlay-feed-waiting = 接続済み — メッセージを待っています…
live-overlay-feed-connecting = { $channels } に接続中…

## OverlayChat
overlay-chat-seventv-added-label = エモート追加
overlay-chat-seventv-removed-label = エモート削除
overlay-chat-seventv-renamed-label = エモート名変更
overlay-chat-seventv-header = <actor>{ $actor }</actor><by>が</by><action>{ $action }</action>
overlay-chat-seventv-renamed = <b>{ $old }</b> が <b>{ $name }</b> に変更されました
overlay-chat-seventv-removed = <b>{ $name }</b> がセットから削除されました
overlay-chat-seventv-added = <b>{ $name }</b> がセットに追加されました
overlay-chat-seventv-badge-alt = 7TV バッジ
overlay-chat-badge-alt = バッジ
overlay-chat-event-sub = { $name } がサブスクライブしました！
overlay-chat-event-gift = { $name } がサブスクを贈りました！
overlay-chat-event-raid = { $name } がレイドしています！
overlay-chat-event-cheer = { $name } がチアーしました！
overlay-chat-event-milestone = { $name } がマイルストーンを達成しました！
overlay-chat-event-redemption = { $name } が報酬を引き換えました
overlay-chat-event-follow = { $name } がフォローしました！
overlay-chat-event-generic = { $name } — イベント
overlay-chat-event-cheered-bits = { $count ->
   *[other] { $shown } ビッツをチアーしました
}
overlay-chat-event-redeemed-plain = { $reward } を引き換えました
overlay-chat-event-redeemed = <b>{ $reward }</b> を引き換えました
overlay-chat-sub-prime = Prime でサブスクライブしました
overlay-chat-sub-prime-months = Prime で { $months } か月間サブスクライブしました
overlay-chat-sub-tier = ティア { $tier } でサブスクライブしました
overlay-chat-sub-tier-months = ティア { $tier } で { $months } か月間サブスクライブしました
overlay-chat-event-watch-streak = { $count } 回連続で視聴し、連続視聴記録を達成しました！
overlay-chat-event-opened-chest = エモートチェストを開けました
overlay-chat-first-time-twitch = 初回チャット
overlay-chat-replying-to = <name>{ $name }</name> への返信:

## profileSync
profile-sync-overlay-numbered = オーバーレイ { $count }
profile-sync-default-import-name = インポートしたオーバーレイ
profile-sync-file-too-large = ファイルが大きすぎるためオーバーレイファイルとして読み込めません。
profile-sync-file-not-overlay = このファイルは StreamNook のオーバーレイファイルではありません。
profile-sync-file-no-version = このオーバーレイファイルにはバージョン情報がありません。
profile-sync-file-newer-version = このオーバーレイファイルは新しいバージョンの StreamNook で作成されています。開くには StreamNook を更新してください。
profile-sync-file-no-settings = このオーバーレイファイルに設定が含まれていません。

## OverlayBuilder
overlay-builder-only-affects = { $platforms } にのみ適用
overlay-builder-preset-standard = 標準
overlay-builder-preset-tall = 縦長
overlay-builder-preset-wide = 横長
overlay-builder-preset-full-column = フル縦列
overlay-builder-preset-banner = バナー
overlay-builder-placeholder-twitch = Twitch ログイン名（例: sodapoppin）
overlay-builder-placeholder-kick = Kick チャンネル（例: trainwreckstv）
overlay-builder-placeholder-youtube = YouTube チャンネルまたはリンク（例: mrbeast）
overlay-builder-placeholder-tiktok = TikTok @ハンドルまたは LIVE リンク
overlay-builder-placeholder-rumble = Rumble チャンネル
overlay-builder-placeholder-x = X ハンドル
overlay-builder-slider-value-aria = 値
overlay-builder-tokens-hide = トークン一覧と変換例を隠す
overlay-builder-tokens-show = トークン一覧と変換例を表示
overlay-builder-token-becomes = <code>{ $token }</code> <muted>→</muted> <example>{ $example }</example>
overlay-builder-tokens-fallback-note = すべてのイベントにすべての値が含まれるわけではありません。指定した値が欠けているイベントでは、不自然な空白が出ないようプラットフォーム標準のメッセージがそのまま表示されます。
overlay-builder-unknown-token = 存在しないトークン: { $tokens }
overlay-builder-foreign-token = { $count ->
   *[other] { $tokens } はこのイベントに含まれないため、常に標準メッセージが使われます
}
overlay-builder-shows-as = <muted>表示例:</muted> <value>{ $text }</value>
overlay-builder-token-tooltip = { $label }（例: 「{ $example }」）
overlay-builder-hide-user-label = 非表示にするユーザー名または表示名
overlay-builder-hide-user-placeholder = 名前を入力
overlay-builder-command-prefix-label = 接頭辞の文字
overlay-builder-command-exact-label = 非表示にするコマンド
overlay-builder-command-prefix-placeholder = ! または #
overlay-builder-command-all-tag = 全コマンド
overlay-builder-command-exact-tag = 完全一致
overlay-builder-command-help = <b>プレフィックス</b>はその文字で始まるコマンドをすべて非表示にします。<b>完全一致コマンド</b>はそのコマンドだけを非表示にします。
overlay-builder-phrase-placeholder = 非表示にする単語やフレーズ
overlay-builder-error-youtube = YouTube の @ハンドル、チャンネルリンク、またはライブ配信リンクを入力してください。
overlay-builder-error-tiktok = TikTok の @ハンドルまたは LIVE リンクを入力してください。
overlay-builder-error-kick = Kick のチャンネル名またはリンクを入力してください。
overlay-builder-error-twitch = Twitch のチャンネル名またはリンクを入力してください。
overlay-builder-too-large-to-save = オーバーレイのデータが大きすぎて保存できません。非表示フレーズやコマンドフィルターを減らしてください。
overlay-builder-err-unauthenticated = オーバーレイを公開するには Twitch でサインインしてください。
overlay-builder-err-no-channels = 先にソースを1つ以上追加してください。
overlay-builder-err-limit = オーバーレイの上限（1アカウント10件）に達しました。不要なものを削除してからお試しください。
overlay-builder-err-publish-detail = 公開に失敗しました（{ $detail }）。
overlay-builder-err-bad-reply = 公開に失敗しました（不正な応答）。
overlay-builder-err-publish-generic = 公開に失敗しました。
overlay-builder-notice-conflict = このオーバーレイは別のデバイスで変更されたため、その最新バージョンを表示しています。
overlay-builder-notice-deleted-elsewhere = 「{ $name }」は別のデバイスで削除されました。
overlay-builder-notice-autosave-failed = 最新の変更を OBS リンクへ反映できませんでした。{ $message }
overlay-builder-profile-copy = { $name } のコピー
overlay-builder-overlay-label = オーバーレイ
overlay-builder-notice-saved = 「{ $name }」を { $path } に保存しました。インポートから誰でも開けます。
overlay-builder-notice-imported = 「{ $name }」を新しいオーバーレイとしてインポートしました。
overlay-builder-notice-imported-skipped = ファイル内の { $count } 件の設定は使用できませんでした。
overlay-builder-notice-imported-too-large = このままでは大きすぎて公開できません。先に非表示フレーズやコマンドフィルターを減らしてください。
overlay-builder-notice-dropped-one = 「{ $name }」はアカウントから削除されたため、この一覧から外しました。
overlay-builder-notice-dropped-many = { $count } 件のオーバーレイはアカウントから削除されたため、この一覧から外しました。
overlay-builder-font-custom = カスタム…
overlay-builder-currency-as-sent = 送信時の通貨のまま
overlay-builder-save-name = 名前を保存
overlay-builder-rename = 名前を変更
overlay-builder-new-overlay = 新規オーバーレイ
overlay-builder-duplicate = 複製
overlay-builder-export-tip = 共有できるファイルとしてエクスポート
overlay-builder-import-tip = 共有ファイルを新しいオーバーレイとしてインポート
overlay-builder-delete-confirm-tip = もう一度クリックして削除し、リンクを無効化
overlay-builder-undo-tip = 元に戻す（{ $mod }+Z）
overlay-builder-redo-tip = やり直す（{ $mod }+Shift+Z）
overlay-builder-reset-confirm-tip = このオーバーレイの設定をすべて初期化します
overlay-builder-reset-tip = このオーバーレイを初期設定に戻す
overlay-builder-reset-confirm = すべてリセット？
overlay-builder-publish-signin-tip = OBS ブラウザソース用リンクを発行するには Twitch でサインインしてください。作成中のオーバーレイはそのまま残ります。
overlay-builder-publish-add-source-tip = 先にソースを追加してください
overlay-builder-publish-copy-tip = OBS リンクを再コピーします。調整内容は自動同期されるため、貼り直す必要はありません。
overlay-builder-publish-multi-tip = 一度公開すると、このオーバーレイ専用の OBS ブラウザソース用リンクが発行されます。
overlay-builder-publish-single-tip = 一度公開すると、固定の OBS ブラウザソース用リンクが発行されます。
overlay-builder-sign-in-to-publish = サインインして公開
overlay-builder-publishing = 公開中…
overlay-builder-copy-url = オーバーレイ URL をコピー
overlay-builder-publish-url = オーバーレイ URL を公開
overlay-builder-obs-size-tip = OBS はブラウザソースのサイズで切り抜き、自動拡張しません。レイアウトのサイズと完全に一致させてください。
overlay-builder-obs-size = OBS ブラウザソースのサイズ: <size>{ $width } × { $height }</size>
overlay-builder-add-channel = チャンネルを追加
overlay-builder-no-sources = まだソースがありません。チャンネルを追加してライブチャットをプレビューしましょう。
overlay-builder-paste-link-hint = どのプラットフォームのチャンネルリンクでも貼り付けるだけで自動的に追加されます。
overlay-builder-custom-font-placeholder = 例: Poppins
overlay-builder-custom-font-hint = fonts.google.com の無料フォントは正確な名前を入力するだけで使えます。配信 PC にインストール済みのフォントも利用できます。
overlay-builder-paints = ペイント
overlay-builder-atmospheres = アトモスフィア
overlay-builder-no-limit = 無制限
overlay-builder-never = しない
overlay-builder-hidden-accounts-empty = 先にソースを追加してから、非表示にするアカウントを設定してください。
overlay-builder-emote-changes = エモート変更
overlay-builder-flow-pause-tip = デモチャットを一時停止
overlay-builder-flow-play-tip = リアルなデモチャットを再生
overlay-builder-flowing = 再生中
overlay-builder-flow = 再生
overlay-builder-backdrop-tip = プレビュー専用です。さまざまな配信画面での見え方を確認するための背景で、公開オーバーレイのレイアウト背景は変わりません。
overlay-builder-backdrop = 背景
overlay-builder-preview-caption-sample = 実際のオーバーレイレンダラーでサンプルチャットを表示しています。背景はこのプレビューのみに反映されます。
overlay-builder-preview-caption-live = 実際のオーバーレイレンダラーでライブチャットを表示しています。背景はこのプレビューのみに反映されます。

## overlayConfig event template tokens & examples
overlay-config-group-who = ユーザー
overlay-config-group-subscription = サブスク
overlay-config-group-gifts = ギフト
overlay-config-group-money = 金額
overlay-config-group-raid = レイド
overlay-config-group-milestones = マイルストーン
overlay-config-group-channel-points = チャンネルポイント
overlay-config-group-emote-chests = エモートチェスト
overlay-config-group-context = コンテキスト
overlay-config-token-username = イベントを起こしたユーザー
overlay-config-token-user-login = 同じ名前（すべて小文字）
overlay-config-token-tier = プラットフォーム表記のサブスクティア
overlay-config-token-tier-number = ティアの数字のみ（Prime はなし）
overlay-config-token-plan-name = チャンネル独自のサブスクプラン名
overlay-config-token-months = 累計サブスク月数
overlay-config-token-years = 満サブスク年数（12か月未満は非表示）
overlay-config-token-streak = 連続サブスク月数、または連続視聴日数
overlay-config-token-gift-months = ギフトに含まれる月数
overlay-config-token-multimonth = まとめて購入した月数
overlay-config-token-prior-gifter = 継続元サブスクを贈ったユーザー
overlay-config-token-recipient = ギフトを受け取ったユーザー
overlay-config-token-recipient-login = 同じ名前（すべて小文字）
overlay-config-token-count = 一度に贈られたサブスク数
overlay-config-token-gifter-total = このチャンネルでの累計ギフト数
overlay-config-token-bits = チアーしたビッツ数、またはスーパーチャット額
overlay-config-token-charity = 寄付先のチャリティー団体名
overlay-config-token-amount = 通貨記号付きの寄付金額
overlay-config-token-viewers = レイドで参加した視聴者数
overlay-config-token-points = 連続視聴で獲得したチャンネルポイント
overlay-config-token-reward = ポイントで引き換えた報酬名
overlay-config-token-cost = 報酬の消費ポイント数
overlay-config-token-emotes = エモートチェストから出たエモート
overlay-config-token-channel = 発生したチャンネル名
overlay-config-token-platform = 元のプラットフォーム名
overlay-config-token-time = 発生時刻
overlay-config-token-default = プラットフォーム標準のメッセージ本文
overlay-config-default-example-subscription = ティア 1 で 94 か月間サブスクライブしました
overlay-config-default-example-gift = コミュニティに 50 件のサブスクを贈っています
overlay-config-default-example-raid = 237 人の視聴者とレイドしています
overlay-config-default-example-cheer = 1000 ビッツをチアーしました
overlay-config-default-example-milestone = 12 回連続で配信を視聴しました
overlay-config-default-example-redemption = 水分補給を引き換えました
overlay-config-default-example-follow = フォローしました
overlay-config-default-example-announcement = 明日は1時間早く配信を始めます
overlay-config-default-example-legendary = チェストを開けてエモートを2個手に入れました！
overlay-config-template-example-subscription = { "{" }username{ "}" } が { "{" }months{ "}" } か月目のサブスクを更新しました！
overlay-config-template-example-gift = { "{" }username{ "}" } がチャンネルに { "{" }count{ "}" } 件のサブスクを贈りました！
overlay-config-template-example-raid = { "{" }username{ "}" } が { "{" }viewers{ "}" } 人でレイドしてくれました！
overlay-config-template-example-cheer = { "{" }username{ "}" } が { "{" }bits{ "}" } ビッツをチアーしました！
overlay-config-template-example-milestone = { "{" }username{ "}" } が { "{" }streak{ "}" } 回連続視聴中！
overlay-config-template-example-redemption = { "{" }username{ "}" } が { "{" }cost{ "}" } ポイントで { "{" }reward{ "}" } を引き換えました
overlay-config-template-example-follow = ようこそ、{ "{" }username{ "}" } さん！
overlay-config-template-example-announcement = { "{" }username{ "}" } のお知らせ: { "{" }default{ "}" }
overlay-config-template-example-legendary = { "{" }username{ "}" } がエモートチェストを開封: { "{" }emotes{ "}" }

## sampleMessages preview chat
sample-messages-badge-no-audio = ミュートで視聴中
sample-messages-badge-ffz-supporter = FFZ サポーター
sample-messages-badge-chatterino-supporter = Chatterino サポーター
sample-messages-badge-7tv-1m = 7TV サブスクライバー（1か月）
sample-messages-badge-7tv-6m = 7TV サブスクライバー（6か月）
sample-messages-badge-7tv-1y = 7TV サブスクライバー（1年）
sample-messages-badge-7tv-contributor = 7TV コントリビューター
sample-messages-gift-rose = バラ
sample-messages-gift-finger-heart = 指ハート
sample-messages-gift-galaxy = ギャラクシー
sample-messages-gift-unicorn-fantasy = ユニコーンファンタジー
sample-messages-gift-rocket = ロケット
sample-messages-gift-lion = ライオン
sample-messages-reward-hydrate = 水分補給
sample-messages-reward-next-map = 次のマップを選ぶ
sample-messages-reward-posture = 姿勢チェック
sample-messages-event-followed = { $name } がフォローしました！
sample-messages-event-became-member = { $name } がメンバーになりました！
sample-messages-event-member-months = { $name } が { $months } か月間メンバーです！
sample-messages-event-sub-months = { $name } が { $months } か月間サブスクライブしました！
sample-messages-event-gifted-subs = { $name } が { $count } 件のサブスクを贈りました！
sample-messages-event-gifted-memberships = { $name } が { $count } 件のメンバーシップを贈りました！
sample-messages-event-gifting-community = { $name } がコミュニティに { $tier } サブスクを { $count } 件贈っています！
sample-messages-event-raiders-joined = { $name } から { $count } 人のレイダーが参加しました！
sample-messages-event-super-sticker = { $name } が { $amount } のスーパーステッカーを送りました！
sample-messages-event-super-chat = { $name } が { $amount } のスーパーチャットを送りました: { $message }
sample-messages-event-tiktok-gift = { $name } が { $gift } を贈りました
sample-messages-event-tiktok-gift-combo = { $name } が { $gift } x{ $count } を贈りました
sample-messages-static-yt-hello = YouTube 側からこんちゃ 👋
sample-messages-static-final-boss = みんなこれラスボス？
sample-messages-static-this-is-the-one = よし今回いける気がする
sample-messages-static-locked-in = ガチ集中モード入ってる
sample-messages-static-heart-cant-take = 心臓もたないって
sample-messages-static-tt-hello = TikTok からも見に来たよー 💗
sample-messages-static-here-every-night = 毎晩来てるわｗ
sample-messages-static-earned-this = これは文句なし
sample-messages-static-so-clean = 今のきれいすぎ
sample-messages-static-kettle-crew = ケトル勢おじゃまします
sample-messages-static-what-did-i-miss = 待って何か見逃した？
sample-messages-static-first-try = 初見一発クリアすご
sample-messages-static-first-stream = こんにちは！ライブで見るの初めてです
sample-messages-static-skips-chest = 相変わらず宝箱スルーするなｗ
sample-messages-static-finally = ついに来た！！
sample-messages-static-pink-believers = ピンク信者大勝利
sample-messages-line-true = それな
sample-messages-line-clean = うますぎ
sample-messages-line-no-shot = うそでしょ
sample-messages-line-real = ガチ
sample-messages-line-no-way-caps = マジかよ
sample-messages-line-wait-what = えっ待って
sample-messages-line-whos-winning = いまどっち勝ってる？
sample-messages-line-chat-is-this-real = これマジ？
sample-messages-line-actually-insane = やばすぎ
sample-messages-line-so-locked-in = 完全に仕上がってる
sample-messages-line-mods-where = モデレーターどこ
sample-messages-line-clip-it = クリップ撮って
sample-messages-line-unlucky = 惜しい
sample-messages-line-so-back = 完全に流れ来た
sample-messages-line-so-over = 終わったわ
sample-messages-line-run-it-back = もう1回いこう
sample-messages-line-one-more = あと1戦
sample-messages-line-music-slaps = BGM 最高すぎ何の曲？
sample-messages-line-hi-work = 仕事中だけど見に来た
sample-messages-line-hi-class = 授業中だけどこんちゃ
sample-messages-line-how-so-good = なんでそんなうまいの
sample-messages-line-that-timing = タイミング神すぎ
sample-messages-line-he-cooked = 神プレイ出た
sample-messages-line-let-him-cook = そのまま行け
sample-messages-line-did-bro-really = マジでやったのか
sample-messages-line-this-the-one = これが本番回
sample-messages-line-bg-noise = 作業用BGMにしてる
sample-messages-line-chat-be-nice = みんな仲良くね
sample-messages-line-context = 何があった？
sample-messages-line-brb-cat = 猫にご飯あげてくる
sample-messages-line-i-was-here = 歴史に立ち会った
sample-messages-line-how-long-live = 配信始まってどのくらい？
sample-messages-line-song-name = 曲名なに？
sample-messages-line-so-close = あとちょっとだった
sample-messages-line-gn-chat = おやすみみんな
sample-messages-line-hydrate = 水飲んでね
sample-messages-answer-called-it = 予言的中じゃん
sample-messages-answer-lol-same = わかるｗ
sample-messages-answer-hi = こんちゃ！
sample-messages-answer-first-try = 1回目だったよ
sample-messages-answer-in-panels = 概要欄にあるよ
sample-messages-first-time-here = 初見です！
sample-messages-first-just-found = さっきこの配信見つけました
sample-messages-first-front-page = トップページから来ました
sample-messages-first-caught-live = 生配信で見るの初めて
sample-messages-cheer-clutch-tax = クラッチお祝い
sample-messages-cheer-for-the-play = ナイスプレイ代
sample-messages-link-clip = クリップ
sample-messages-link-this-one = これ
sample-messages-gif-this-stream = 今の配信これ
sample-messages-gif-chat-rn = 今のチャット欄
sample-messages-gif-me-watching = それ見てる俺
sample-messages-giant-he-did-it = やったぞ！！
sample-messages-giant-lets-go = よっしゃー！
sample-messages-giant-no-way = うそだろ

# Wave 2: settings search index, settings tree, and chat hover moderation
hover-mod-buttons-10m = 10分
settings-tree-palette-subtitle-page = 設定 · { $page }
settings-tree-palette-subtitle-chat = 設定 · チャット › { $subpage }
settings-page-appearance-layout = 外観とレイアウト
settings-page-events-cards = イベントとカード
settings-page-highlights-filters = ハイライトとフィルター
settings-page-input-tools = 入力欄とツール
settings-page-stream-overlay = 配信オーバーレイ
settings-page-storage-backup = ストレージとバックアップ
settings-row-starting-a-poll-or-prediction = 投票や予想を開始する
settings-row-auto-message-timer = 自動メッセージタイマー
settings-row-custom-highlight-sounds = カスタムハイライト音
settings-row-automod-held-messages = AutoMod で保留中のメッセージ
settings-row-stream-overlay = 配信オーバーレイ
settings-row-overlay-profiles = オーバーレイプロファイル
settings-row-undo-and-redo = 元に戻す・やり直す
settings-row-paints = ペイント
settings-row-emote-changes = エモートの変更
settings-row-platform-accounts = プラットフォームアカウント
settings-row-discord-rich-presence = Discord Rich Presence
settings-row-live-channels = ライブ中のチャンネル
settings-row-favorite-channels-live = お気に入りの配信開始
settings-row-favorite-category-changes = お気に入り配信者のカテゴリー変更
settings-row-mentions-and-replies = メンションと返信
settings-row-whispers = ウィスパー
settings-row-new-badges = 新しいバッジ
settings-row-gift-subs = サブスクギフト
settings-row-earned-rewards = 獲得した報酬
settings-row-app-updates = アプリの更新
settings-row-update-straight-from-the-toast = 通知から直接アップデート
settings-row-streamers = 配信者
settings-row-snippet-manager = 定型文の管理
settings-row-application = アプリ全体
settings-row-navigation = 移動
settings-row-player-shortcuts = プレーヤーのショートカット
settings-row-moderation-shortcuts = モデレーションのショートカット
settings-row-chat-shortcuts = チャットのショートカット
settings-row-multi-view-shortcuts = マルチビューのショートカット
settings-row-community-discord = コミュニティ Discord
settings-row-join-the-discord = Discord に参加
settings-desc-choose-which-action-buttons-follow-7ac1 = ビデオプレーヤーの右上に表示するアクションボタン（フォロー、サブスク、クリップ作成、曲、共有、クリップとVOD、MultiNookに追加、更新、閉じる）を選びます。「曲」は再生中の曲を認識して曲一覧を開きます。旧名称「プレーヤーオーバーレイボタン」。
settings-desc-scroll-the-mouse-wheel-over-1dd4 = 動画の上でマウスホイールを回して音量を上げ下げできます。片手のマウス操作だけで調整できます。旧名称「スクロールで音量変更」。
settings-desc-scroll-down-over-the-player-fbe9 = プレーヤー上で下にスクロール（ホイールが音量設定のときは Shift を押しながら）すると、チャンネルの概要パネルが配信上にスライド表示されます。旧名称「スクロールでチャンネル概要を開く」。
settings-desc-click-the-video-to-pause-f233 = 動画をクリックして配信を一時停止・再生します。オフにするとクリックでチャット入力欄からフォーカスを外すだけになり、Space や M などのプレーヤーキーが一時停止せずに使えます。
settings-desc-click-the-scroll-wheel-or-9819 = プレーヤー上でマウスホイール（中ボタン）をクリックして、キーボードを使わずに配信をミュート・解除します。旧名称「中クリックでミュート」。
settings-desc-click-the-scroll-wheel-or-36c9 = ホームの配信カードやサイドバーのチャンネルをマウスホイール（中ボタン）でクリックすると、視聴中の配信と並べて MultiNook（マルチビュー）で開きます。
settings-desc-how-much-one-mouse-wheel-f67c = マウスホイール1目盛りで変わる音量幅（1〜25%）を設定します。音量アップ・ダウンのショートカットキーにも適用されます。旧名称「音量ステップ」。
settings-desc-where-a-paused-live-stream-e6e8 = 一時停止したライブ配信の再開位置を選びます。止めた位置から続けるか、最新のライブ位置へジャンプします。
settings-desc-reopening-a-past-broadcast-picks-054e = 過去の配信を開き直すと前回の続きから再生され、ホームに「視聴を続ける」行が表示されます。旧名称「VODを前回の続きから再生」。
settings-desc-keep-continue-watching-and-your-be01 = サインインしているすべての StreamNook と Twitch アプリ間で、「視聴を続ける」と各 VOD の再生位置を同期します。
settings-desc-continue-watching-also-shows-live-2bb3 = 「視聴を続ける」に途中で離れたライブ配信も表示し、それぞれのアーカイブを離れた位置から開きます。
settings-desc-when-a-stream-goes-offline-d2e8 = 配信がオフラインになったとき、自動で別の配信へ切り替えます。
settings-desc-when-the-channel-you-are-b342 = 視聴中のチャンネルがオフラインになると、StreamNook が別のライブ配信を選んで自動で再生します。旧名称「配信終了時に別の配信へ移動」。
settings-desc-the-most-watched-live-stream-b2df = 同じカテゴリーで最も視聴者の多いライブ配信、または現在ライブ中のフォロー中チャンネルを選びます。旧名称「次の移動先」。
settings-desc-a-toast-names-the-new-a75c = StreamNook が自動で切り替えるたびに、新しいチャンネル名をトースト通知でお知らせします。旧名称「切り替え時に通知する」。
settings-desc-when-the-streamer-raids-another-ab9c = 配信者が別のチャンネルへレイドしたとき、StreamNook も一緒に移動します（サインインが必要です）。旧名称「レイドに自動で参加」。
settings-desc-automatically-load-the-next-channel-caf5 = 現在の配信がオフラインになったら、配信キューの次のチャンネルを自動で読み込みます。
settings-desc-automatically-advance-to-the-next-2925 = 配信者が別のゲームやカテゴリーに切り替えた場合、配信キューの次のチャンネルへ自動で進みます。Drops 収集に便利です。
settings-desc-pass-over-offline-channels-in-594e = 配信キュー内のオフラインチャンネルをスキップしてライブ中の配信を探します。オフラインの項目はキューに残ります。
settings-desc-a-channels-chat-while-it-7572 = 配信していないチャンネルのチャット設定です。オフライン画面、最新アーカイブ、配信開始時の動作を設定します。
settings-desc-when-the-stream-you-are-796f = 視聴中の配信が終了しても別の配信へ移動せず、そのチャンネルのチャットにとどまります。旧名称「配信終了後もチャットに残る」。
settings-desc-codec-preferences-and-stream-resolve-5c47 = コーデック設定と配信解決タイミング（接続タイムアウトと自動リトライ間隔）。旧名称「ストリーミング」。
settings-desc-asks-twitch-for-av1-and-0e69 = h264 に加えて AV1 および h265（HEVC）形式の配信を Twitch に要求します。対応チャンネルでは同じ帯域幅でより高画質になります。旧名称「AV1 & h265」「AV1 と h265 配信を許可」。
settings-desc-how-long-streamnook-keeps-trying-8b24 = StreamNook が配信を開き続ける最大試行時間です。チャンネルがライブ開始直後のときに役立ちます。旧名称「指定時間リトライし続ける」。
settings-desc-how-long-to-wait-between-fb58 = 配信がまだ始まっていないときの再試行間隔です（0 は1回のみ試行）。旧名称「試行間の待機時間」。
settings-desc-playback-behavior-autoplay-live-edge-56b5 = 再生動作の設定：自動再生、ライブ遅延、低遅延、バッファ、画質、音量、アスペクト比、ミュート。旧名称「ビデオプレーヤー」。
settings-desc-the-stream-starts-playing-the-5522 = 配信が読み込まれた瞬間に再生ボタンを押さず自動再生します。旧名称「配信を開いたらすぐ再生」。
settings-desc-the-keyboard-play-pause-key-fb80 = キーボードの再生／一時停止キーで配信を操作します。オフにするとメディアキーが音楽プレーヤーに送られます（再起動後に適用）。
settings-desc-how-far-behind-the-live-ad5f = プレーヤーがライブ先端からどれだけ遅れて再生するかを設定します。小さいほどライブに近づきます（配信を開き直すと反映）。旧名称「ライブにどれだけ近づけるか」。
settings-desc-uses-the-low-latency-engine-5734 = 低遅延エンジンを使い、対応チャンネルでライブとの遅延を少なく滑らかに維持します。旧名称「低遅延」。
settings-desc-shows-live-latency-beside-the-9149 = プレーヤーバーの LIVE ボタンの横に、状態つきでライブの遅延を表示し、クリックでライブに戻れます。ライブ遅延、遅延の表示、配信バーの統計。
settings-desc-how-much-video-the-player-c967 = プレーヤーが先読みして保持する動画の量です。多いほど不安定な回線で安定しますが、遅延が増えます。旧名称「指定秒数までバッファ」。
settings-desc-every-stream-opens-at-this-27e9 = すべての配信がこの画質で開かれ、プレーヤー操作からいつでも変更できます。「自動」は回線が不安定なときに画質を下げて再生を維持し、回復すると戻します。旧名称「開始画質」「自動（ソース）」。
settings-desc-resizing-the-window-snaps-to-2e5e = ウィンドウサイズ変更時に動画のアスペクト比に自動で合わせ、周囲に黒帯が出ないようにします。旧名称「ウィンドウを16:9に保つ」。
settings-desc-letterbox-bar-color-cinema-mode-50b4 = レターボックス帯の色を設定します。シアターモードは定番の黒帯、オフにするとテーマ背景色になじんで動画が浮き上がります。旧名称「シアターモード」。
settings-desc-the-title-bar-slides-away-dd4f = 配信の再生中はタイトルバーが隠れて映像がウィンドウいっぱいに広がります。上端にマウスを動かすと再表示されます。
settings-desc-every-stream-opens-silent-until-5fd2 = ミュートを解除するまで、すべての配信が消音で開きます。旧名称「配信をミュートで開始」。
settings-desc-the-volume-every-stream-opens-c43b = 調整前に各配信が開くときの初期音量です。旧名称「開始音量」。
settings-desc-compressor-and-makeup-gain-to-dd65 = コンプレッサーとメイクアップゲインで音量の大小をならし、音割れせずに配信を聞きやすく大きくします。
settings-desc-evens-out-the-streams-loudness-96be = 配信の音量を均一化し、通常の音量スライダー以上に引き上げます。旧名称「レベリング」「オーディオ強化をオン」。
settings-desc-how-much-louder-to-make-ac4b = コンプレッサー処理後に配信の音量をどれだけ上げるか（音量ブースト／ゲイン）。
settings-desc-threshold-ratio-knee-attack-and-78f8 = オーディオコンプレッサーのスレッショルド、レシオ、ニー、アタック、リリースの詳細設定。旧名称「高度なコンプレッサー設定」。
settings-desc-identify-the-music-playing-in-22f0 = 配信で流れている曲を認識します。/song コマンドやプレーヤーの曲ボタンで動作し、曲名と Spotify・Apple Music・YouTube Music・Deezer・Tidal などのリンクを表示します。
settings-desc-every-song-you-identified-newest-5d22 = 認識したすべての曲を新しい順に表示し、各リンクと聴いたチャンネルを確認できます。
settings-desc-how-many-seconds-of-audio-96e9 = 音声フィンガープリントを取得する秒数です。長くすると話し声やノイズの中でも正確に一致しやすくなりますが、結果の表示まで少し時間がかかります。
settings-desc-if-the-first-listen-finds-6f53 = 最初の認識で一致しなかった場合、StreamNook がこの回数だけ再試行します。旧名称「一致しない場合の再試行回数」。
settings-desc-the-player-glows-with-the-ca52 = プレーヤーが画面の色に合わせてほのかに発光し、ネオン調のゲームや雑談配信それぞれの雰囲気を引き立てます。
settings-desc-how-close-to-live-the-abf6 = ライブへの近さ、低遅延モード、先読みする動画バッファ量をまとめて設定します。
settings-desc-the-window-shape-and-what-91b5 = ウィンドウの比率と動画の周囲の見た目（16:9 ウィンドウ、シアターモードの帯、アンビエントグロー）。
settings-desc-pick-a-color-theme-or-1749 = カラーテーマを選ぶか、自分で作成します。テーマは配色のみを決め、フォントとガラス質感は別々に組み合わせられます。代表テーマ：Frosted Glass、Standard Issue、OLED、Prism。
settings-desc-how-see-through-and-frosted-b6a2 = すべてのテーマに共通するガラスの透け感とすりガラス具合を調整します。100% で標準のガラス表示、0% で透過とぼかしをなくした完全不透明になります。
settings-desc-interface-font-independent-of-the-604e = テーマとは独立して設定できる UI フォントです。Satoshi、Twitch（Inter）、Geist、Manrope、Outfit、Space Grotesk、Serif、システム、または任意のフォントを選べます。
settings-desc-use-any-font-you-want-0bf1 = アプリで好きなフォントを使えます。Poppins、Bebas Neue、Rubik などの名前を入力すると自動で読み込まれます。
settings-desc-use-any-font-you-want-7dd1 = アプリで好きなフォントを使えます。Poppins、Bebas Neue、Rubik などを入力して自動読み込みするか、この PC にインストール済みのフォント名を入力してください。
settings-desc-saved-ways-for-chat-to-0c4f = 視聴用、配信用、モデレーター用、高速チャット用など、チャットの見た目とフィルターをプリセットとして保存・切り替えできます。
settings-desc-automatically-switch-to-a-chat-2b7a = 配信者モードがオフでも、OBS、Streamlabs、Prism Live Studio の起動中は自動で指定のチャットプロファイルに切り替えます。
settings-desc-show-or-hide-the-bar-dbdf = チャット上部のヘッダーバーの表示・非表示や項目の並び順をドラッグで調整します（連携チャット、見た目とフィルター、プロファイル、クローゼット、視聴者、ピン留め、翻訳、検索、ポップアウト）。
settings-desc-show-a-translate-action-on-4541 = チャットメッセージに「翻訳」アクションを表示し、エモート・メンション・リンクを保ったまま必要な行だけ翻訳できるようにします。
settings-desc-choose-the-language-chat-messages-d445 = チャットメッセージの翻訳先言語を選びます。アプリや端末の言語に自動で合わせることもできます。
settings-desc-automatically-translate-auto-translate-new-a09c = 開いているすべてのチャットで新着メッセージを自動翻訳し、個別にオンにしたチャット一覧も確認できます。
settings-desc-translate-every-language-only-the-d8ea = すべての言語を翻訳するか、指定した言語のみ、または自分が読める言語以外を翻訳するかを選びます。
settings-desc-the-languages-downloaded-for-translating-51e1 = チャット翻訳用にダウンロード済みの言語と容量を管理し、追加ダウンロードや削除ができます。翻訳は端末内でプライベートにオフライン動作します。
settings-desc-merge-the-twitch-youtube-kick-d811 = 同じ配信者の Twitch・YouTube・Kick・TikTok のチャットを1つのタイムラインに統合します。旧名称「プラットフォーム横断チャット統合」。
settings-desc-look-for-a-kick-or-382b = 配信を開いたとき同名の Kick や YouTube チャンネルを探し、見つかればチャットヘッダーの「+」に候補を表示します。旧名称「リンク候補を提案」。
settings-desc-show-a-small-platform-logo-34b2 = 他プラットフォームから届いたメッセージに小さなプラットフォームアイコンを表示します。旧名称「メッセージの送信元を表示」。
settings-desc-choose-which-platforms-may-join-06b6 = 統合チャットに含めるプラットフォーム（Twitch、YouTube、Kick、TikTok）を選びます。旧名称「含めるプラットフォーム」。
settings-desc-choose-where-to-display-the-8b4f = チャットウィンドウの表示位置（右・下）を選ぶか、完全に非表示にします。
settings-desc-dock-chat-to-the-left-085a = チャットをプレーヤーの左・右・下にドッキングするか、非表示にして動画にウィンドウ全体を使わせます。旧名称「チャットの配置場所」。
settings-desc-auto-claim-the-bonus-chest-a84a = 視聴中の配信でチャンネルポイントのボーナスチェストを自動回収します。
settings-desc-collects-the-bonus-chest-on-7bf4 = 視聴中の配信にボーナスチェストが出現した瞬間に自動で受け取ります。旧名称「ボーナスチェストを自動取得」。
settings-desc-your-progress-toward-drops-on-c435 = 視聴中チャンネルの Drops の進捗をチャット内に表示します。
settings-desc-live-chat-shows-everything-while-e6db = ライブチャットはすべてを表示し、上位チャットは流れの速いチャットを読みやすくする YouTube のフィルター表示です。旧名称「表示するチャット」。
settings-desc-what-live-channel-activity-shows-4b7d = 視聴中に表示するチャンネルのライブ活動（投票、予想、チャンネルポイント引き換え）を選びます。不要なものをオフにしてチャットをすっきり保てます。
settings-desc-show-a-live-poll-card-c7ea = 配信者が投票を開始したとき、現在の票数付きのライブ投票カードをチャット上部に表示します。
settings-desc-show-a-live-prediction-card-c26b = チャット上部にライブ予想カードを表示し、選択肢とポイントの集まり具合を確認できます。
settings-desc-on-your-own-channel-the-7af6 = 自分のチャンネルでは、入力欄横のツールボタンから「投票を開始」「予想を開始」を開き、選択肢・時間・チャンネルポイント投票・ライブプレビュー付きで作成できます。/poll と /prediction でも開けます（旧グラフボタン）。
settings-desc-pick-which-card-sits-on-0955 = 投票と予想が同時に開催されているとき、どちらのカードを上に表示するか選びます。旧名称「両方実行中のとき」。
settings-desc-show-the-hype-train-progress-e20d = ハイプトレイン開催中、チャット上部に進行バーを表示します。
settings-desc-throws-confetti-down-chat-whenever-243d = ハイプトレインがレベルアップするたびにチャットへ紙吹雪を降らせます。オフにすると紙吹雪を完全に無効化します。
settings-desc-hype-train-confetti-that-lands-2a0a = メッセージ入力欄に積もったハイプトレインの紙吹雪を数秒後に自動で消します。オフにすると手で払うまで残ります。
settings-desc-how-many-seconds-landed-confetti-fdd3 = 積もった紙吹雪が消え始めるまでの秒数（0〜15秒。0秒にすると入力欄に積もりません）。
settings-desc-a-card-at-the-top-95ab = チャンネルが Twitch でチャリティー募金を行っている間、団体名・募金額・寄付ボタン付きのカードをチャット上部に表示します。
settings-desc-shows-a-chat-row-when-3cc1 = テキスト入力なしの報酬など、独自のメッセージが投稿されないチャンネルポイント引き換えでもチャットに行を表示します。旧名称「チャンネルポイント引き換え」。
settings-desc-how-channel-points-messages-like-6048 = 「メッセージを強調表示」などのチャンネルポイントメッセージの目立たせ方（グラデーション、単色背景、左端バー）を選びます。
settings-desc-the-tint-behind-channel-points-4422 = 「メッセージを強調表示」などのチャンネルポイントメッセージの背景色を設定します。
settings-desc-shows-one-gifting-n-subs-025f = サブスクギフトが一括で贈られたとき、1件ずつ並べずに受取人付きの「N件のサブスクをギフト」の1行にまとめます。旧名称「ギフトサブの連投を折りたたむ」。
settings-desc-lists-every-gifted-viewer-in-138e = まとめられたギフトサブの受取人を「+N人」で隠さず最初から全員表示します。自分の名前は常に強調表示されます。
settings-desc-shows-the-chat-that-was-4e39 = クリップ録画時のライブチャットをクリップの横に表示します。旧名称「クリップのチャット再生」。
settings-desc-save-chat-to-plain-text-78b0 = 視聴中のチャットをプレーンテキストに保存します（チャンネルごとにフォルダ、日ごとにファイル）。保存先、チャンネル絞り込み、タイムスタンプ、イベント・モデレーションを含められます。
settings-desc-writes-chat-to-plain-text-9465 = 視聴中のチャットをプレーンテキストファイルに書き出します（チャンネルごとにフォルダ、日ごとにファイル）。旧名称「チャットログを保存」。
settings-desc-where-the-files-are-written-1c72 = ログファイルの保存先です。「参照」で任意のフォルダを選び、「リセット」で既定に戻せます。旧名称「ログフォルダ」。
settings-desc-restrict-logging-to-specific-channels-4bbe = ログを記録するチャンネルを限定します。空欄にすると開いたすべてのチャンネルを記録します。旧名称「これらのチャンネルのみ記録」。
settings-desc-also-log-subscriptions-raids-announcements-3c51 = サブスク、レイド、アナウンス、タイムアウト、削除済みメッセージもログに記録します。旧名称「イベントとモデレーション」。
settings-desc-how-chat-messages-are-laid-87f8 = チャットメッセージのレイアウト設定：区切り線、交互の背景色、余白、文字サイズと太さ、タイムスタンプ、アニメーション、履歴の不透明度。
settings-desc-how-a-pinned-message-shows-6cb4 = チャット上部のピン留めメッセージの表示方法（入室時に展開するか折りたたむか、折りたたみ時に細いバーにするか非表示にするか）を設定します。
settings-desc-how-chatter-names-look-name-4fed = チャットユーザー名の表示設定：接頭辞とスタイル、見やすい色補正、バッジ・追加バッジ、プロフィール画像、名前の前の @、7TV ペイントと装飾。
settings-desc-hold-the-mention-or-reply-5ace = メンションや返信の背景色を一瞬の点滅にとどめず、画面上に表示されている間ずっとメッセージ全体に残します。
settings-desc-choose-whether-a-tinted-mention-535f = 色付きのメンション・返信をフェードするグラデーションにするか、行全体の落ち着いた単色背景にするかを選びます。
settings-desc-how-a-message-that-mentions-46d3 = 自分へのメンションや返信の強調方法、色、通知音、@メンションの見た目（太さ・斜体・ピル・色）、インラインペイント、返信元の表示方法を設定します。
settings-desc-a-mention-a-reply-to-2049 = メンション、自分への返信、ハイライト語句、ギフトサブをチャット上部にピン留めして見逃しを防ぎます。クリックで該当メッセージへ移動、X で個別解除、すべて消去で一括解除でき、タイマーは StreamNook 使用中のみ進みます。
settings-desc-how-long-a-pin-counts-a044 = StreamNook の使用中にピン留めを保持する時間（1・2・5・10・15・30・60分、または手動で閉じるまで）を設定します。
settings-desc-the-most-pins-at-the-4f9e = チャット上部に残すピン留めの最大数（1〜25）。上限を超えると最も古いものから外れます。
settings-desc-a-sound-when-someone-s-3ff6 = 開いているチャットで @メンションや返信が届いたときに、専用音量で通知音を鳴らします。
settings-desc-how-mentions-look-in-chat-c9c2 = チャット内の @メンションの見た目（太さ：標準・中・太字、斜体、通常またはピル表示、各ユーザー色または単一色）を設定します。
settings-desc-draws-a-thin-line-between-b949 = メッセージ間に細い区切り線を引き、流れの速いチャットを読みやすくします。旧名称「メッセージ間の線」。
settings-desc-chat-animation-for-how-a-b02b = 新着メッセージが表示されるときのアニメーション（即時、フェード、スライド、ライズ）を選びます。
settings-desc-gives-every-other-message-a-5397 = 1行おきにテーマ色に合わせたわずかな背景差を付け、行を追いやすくします。旧名称「メッセージ行を縞模様にする」。
settings-desc-adds-a-subtle-theme-matched-84ff = チャット背景にテーマになじむ控えめな模様や光（ソフトグロー、ドットグリッド、細グリッド、オーロラメッシュ、ビネット）を加えます。
settings-desc-blank-space-between-one-message-e8d2 = メッセージ同士の余白を調整します。広げるほど画面に収まるメッセージ数は少なくなります。旧名称「メッセージ間隔」。
settings-desc-how-much-room-each-message-998a = 各メッセージの余白密度（ゆったり、コンパクト、Twitch 標準）を選びます。
settings-desc-a-me-message-is-written-1401 = /me メッセージを Twitch と同様にユーザー名の色で斜体表示にします。オフにすると通常の立体になります。
settings-desc-a-me-messages-text-wears-517f = /me メッセージの本文にもユーザーの 7TV ペイントを適用します。オフにすると本文は Twitch の名前色になり、名前だけペイントが残ります。
settings-desc-briefly-flashes-any-message-that-9474 = 自分へのメンションや返信が一瞬点滅し、流れの速いチャットでも見逃しにくくします。旧名称「メンション時に点滅」。
settings-desc-shows-the-time-each-message-8648 = 各メッセージが送信された時刻を名前の横に表示します。旧名称「タイムスタンプを表示」。
settings-desc-beside-the-name-or-on-e00a = 名前の横に表示するか、メッセージの上の専用行に表示します。
settings-desc-shows-seconds-too-so-7-1a51 = 秒まで表示します（例：7:42 PM → 7:42:30 PM）。旧名称「秒を含める」。
settings-desc-shows-the-pinned-message-as-0931 = チャンネルを開いたとき、ピン留めメッセージを1行のコンパクトなバーとして表示します。旧名称「ピン留めを折りたたみ状態で開始」。
settings-desc-shrinks-a-collapsed-pin-to-16c7 = 折りたたんだピン留めをクリックで展開できる細い1行バーにするか、完全に非表示にします。旧名称「折りたたみピンのスタイル」。
settings-desc-the-mark-between-a-name-599d = ユーザー名とメッセージの間に入れる記号（コロンや矢印など）を選びます。旧名称「名前の区切り記号」。
settings-desc-colors-the-separator-bar-dot-f401 = 区切り記号、バー、ドット、括弧、またはチップをユーザーの色かテーマのアクセントカラーで着色します。
settings-desc-the-highlight-color-on-messages-129f = 自分をメンションするメッセージに付けるハイライト色を設定します。旧名称「メンション色」。
settings-desc-the-color-that-marks-replies-2ffb = スレッド内の返信を示す色を設定します。旧名称「返信スレッドの色」。
settings-desc-show-rich-preview-cards-when-1617 = チャットに貼られたリンクのリッチプレビューカードを表示します（信頼サイト設定・リンク短縮対応）。旧名称「リンクプレビュー」。
settings-desc-off-keeps-links-as-plain-4ff2 = 「オフ」は通常テキストのまま、「カード + リンク」はリンク下にプレビューを追加、「クリーン」はカードのみ表示します。旧名称「スタイル」「リンクの表示方法」。
settings-desc-shows-each-link-as-a-c3c0 = 長い URL 全体ではなく、サイト名と短いパスのコンパクトなラベルで表示します。旧名称「リンクを短縮」。
settings-desc-links-from-trusted-sites-expand-c8b4 = 信頼済みサイトのリンクは自動でプレビューを展開し、それ以外のリンクは「プレビューを読み込む」ボタンを表示します。
settings-desc-customize-emote-display-inline-size-8a47 = エモートの表示をカスタマイズします（チャット内サイズ、ホバー時の拡大サイズ、間隔）。
settings-desc-scales-emotes-in-chat-relative-66b1 = チャット内のエモートを文字サイズに合わせて拡大・縮小します（標準は 1.00x）。旧名称「エモートサイズ」。
settings-desc-how-large-an-emote-grows-25d5 = チャットやエモートメニューでカーソルを合わせたときのエモートの拡大サイズを設定します。旧名称「エモートのホバーサイズ」。
settings-desc-space-on-each-side-of-062d = エモートの左右の余白を調整します。負の値にすると隣り合うエモートが重なります。旧名称「エモート間隔」。
settings-desc-quality-of-life-behavior-for-dd7d = メッセージ入力欄の便利機能（重複メッセージ回避、クイック送信）。
settings-desc-adds-an-invisible-character-when-7b23 = 同じメッセージを再送信するときに不可視文字を付与し、Twitch に拒否されないようにします。旧名称「同じメッセージを連続送信」。
settings-desc-sends-the-message-and-leaves-1897 = メッセージを送信した後も入力欄にテキストを残し、続けてすぐ再送信できるようにします。旧名称「Ctrl+Enter でテキストを残して送信」。
settings-desc-underline-misspelled-words-in-the-4ed2 = 入力欄で誤字に下線を引き、右クリックで修正候補を表示します。エモート・ユーザー名・コマンド・リンクは対象外です。旧名称「入力中にスペルチェック」。
settings-desc-words-you-have-taught-the-e585 = スペルチェックに記憶させた単語の一覧です。ここで単語を追加・削除できます。旧名称「スペルチェック辞書」。
settings-desc-tells-you-when-a-channel-8786 = エモート限定・フォロワー限定・サブスク限定・スローモード・ユニークチャットなどで発言が制限されているとき、入力欄の案内または常時チップで知らせます（スローモード中は送信ボタンにカウントダウン表示）。
settings-desc-when-it-limits-you-names-0595 = 「制限時のみ」は発言できない間だけ入力欄の案内をモード名に置き換え、「常時」はモード有効中に入力欄の端へ小さなチップを表示し続けます。旧名称「チップ」「プレースホルダー」。
settings-desc-leave-the-message-box-empty-f95f = 入力欄の案内文を隠して空白にします。読み取り専用やサブスク限定など対処が必要な通知は引き続き表示されます。旧名称「プレースホルダーを非表示」。
settings-desc-scales-the-message-box-text-7a86 = 入力欄の文字サイズを 14px 固定にせず、チャットの文字サイズに合わせて拡大・縮小します。
settings-desc-shows-recognized-emotes-in-a-31d3 = 入力中に認識されたエモートを入力欄上のコンパクトな帯に表示し、送信前に一致を確認できます。
settings-desc-remove-the-emote-button-the-ca76 = 入力欄内のエモートボタン（エモート・GIF・コマンドのメニュー）を非表示にします。Tab 補完、: 検索、/ 入力は引き続き使えます。旧名称「エモートボタンを隠す」。
settings-desc-which-tab-the-emote-picker-800e = エモートピッカーを開いたときに最初に表示するタブを選びます。利用できない場合はチャンネルの既定タブになります。
settings-desc-show-your-channel-points-and-dd11 = 入力欄横のウォレットボタンにチャンネルポイントとビッツ残高を常時・ホバー時表示するか非表示にします。非表示でもボーナスチェストがあるときは表示されます。旧名称「ポイント残高」「チャンネルポイント残高」。
settings-desc-a-n-rises-off-the-2009 = 視聴・ボーナスチェスト・予想でのポイント獲得やビッツ購入のたびにウォレットボタンから「+N」を浮かび上がらせます（ボーナスチェストのみも可）。ホバーで獲得理由を確認できます。
settings-desc-hides-your-bits-balance-on-61c8 = チャンネルポイントは表示したまま、ウォレットボタンとホバーカードのビッツ残高だけを隠します。
settings-desc-tab-cycles-forward-through-matching-ebda = チャット入力欄で Tab キーを押すと一致するエモートを順に切り替え、Shift+Tab で逆順に戻ります。旧名称「Tab 補完」「エモートの Tab 補完」。
settings-desc-press-tab-to-complete-the-8210 = 入力中のエモートを Tab キーでカルーセルまたはリストから補完します。旧名称「Tab でエモート名を補完」。
settings-desc-carousel-completes-in-place-and-f7e5 = カルーセルはその場で補完して順に切り替え、リストは使える全エモートを表示して入力に応じて絞り込みます。旧名称「Tab で開く表示」。
settings-desc-type-and-a-letter-to-1d62 = : と文字を入力するとエモート一覧が開き、各エモートの提供元も確認できます。旧名称「コロンリスト」「: 入力時にエモート一覧を表示」。
settings-desc-shows-matching-emotes-as-soon-16ca = 先に : を打たなくても、エモート名を3文字以上入力すると即座に候補を表示します。Tab で補完できます。
settings-desc-filters-the-open-emote-picker-e357 = 入力欄で文字を打つと開いているエモートピッカーを絞り込みます。選ぶと入力中の単語がエモートに置き換わります。
settings-desc-starts-with-needs-the-emote-f4fc = 「前方一致」は入力した文字で始まるエモートのみ、「部分一致」はコロン入力やインライン検索で名前のどこに含まれていても一致します。
settings-desc-starts-with-needs-the-emote-3c1a = 「前方一致」は入力文字で始まるエモートのみ、「部分一致」は名前のどこにあっても一致します。旧名称「名前の一致方法」。
settings-desc-also-cycles-through-the-names-2df0 = 現在チャットにいるユーザーの名前も補完対象に含めます。旧名称「チャットユーザー名も補完」。
settings-desc-deleted-messages-shared-chat-messages-0b9f = 削除メッセージ、共有チャット、ホバー時の一時停止、再開時の滑らかなスクロール、チャットに保持するメッセージ数の設定。
settings-desc-chats-you-keep-open-beside-0b07 = 配信の横に並べて開いておくチャットと、切り替え方法を設定します。
settings-desc-switch-docked-chats-from-a-fe84 = ドッキングしたチャットをリストまたはチャットヘッダー下のタブ行からワンクリックで切り替えます。
settings-desc-how-a-message-looks-once-39ec = モデレーターがメッセージを削除、または送信者をタイムアウト・BAN した後の表示（取り消し線、薄表示、斜体＋理由タグ、そのまま、完全非表示）を選びます。
settings-desc-hides-messages-that-came-from-c67d = Twitch 共有チャットで相手チャンネルから届くメッセージを隠し、このチャンネルの参加者だけを表示します。旧名称「共有チャットのメッセージを非表示」。
settings-desc-chat-also-pauses-while-your-d9bc = チャット上にカーソルを置いている間も自動で一時停止し、カーソルを外すか止めると再開します（上へスクロールしたときは常に一時停止）。
settings-desc-keep-chat-paused-for-as-ad18 = カーソルがチャット上にある間ずっと一時停止を維持し、外に出てから再開カウントダウンを始めます。
settings-desc-how-long-chat-waits-after-d540 = カーソルが止まるか外れてから、チャットが再びスクロールし始めるまでの待機時間です。
settings-desc-draws-a-mentioned-name-in-9653 = メンションされた名前を単色ではなくその人の 7TV ペイントで描画します。旧名称「@メンションにもペイントを適用」。
settings-desc-show-just-the-emote-name-da6e = ホバー時に詳細な説明ではなくエモート名だけを表示します。旧名称「コンパクトなエモートツールチップ」。
settings-desc-applies-frankerfacez-modifiers-wide-flips-1c0f = FrankerFaceZ の修飾子（ワイド、反転、レインボー、揺れ）を直前のエモートに FFZ と同様に適用します。旧名称「FFZ エモートエフェクト」。
settings-desc-applies-betterttv-modifiers-w-wide-ae2a = BetterTTV の修飾子（w! ワイド、h!/v! 反転、c! カースド、p! パーティー、s! 揺れ）を次のエモートに BetterTTV と同様に適用します。旧名称「BetterTTV エモート修飾子」。
settings-desc-hide-chat-messages-from-streamelements-1b5a = StreamElements、Nightbot、Moobot などの有名ボットのメッセージを全チャンネルで非表示にします。ローカルのみでプラットフォームには送信されません。旧名称「既知のボットを非表示」。
settings-desc-users-whose-messages-never-appear-6933 = どのプラットフォームのチャットでもメッセージを一切表示しないユーザー一覧です。ここかチャットのユーザーカードから追加できます。旧名称「すべてのチャンネル」。
settings-desc-users-hidden-only-in-a-8a70 = 視聴中にユーザーカードから追加した、特定チャンネルでのみ非表示のユーザー一覧です。削除すると再び表示されます。旧名称「チャンネル別」「1つのチャンネルで非表示」。
settings-desc-hide-any-message-containing-a-66b7 = 指定した単語・フレーズ・正規表現を含むメッセージを全チャンネルでチャット表示前に非表示にします。
settings-desc-saved-message-filters-mods-only-0012 = 保存済みメッセージフィルター（モデレーターのみ、サブスクのみ、メンション、引き換え、リンク、カスタム式）。チャットヘッダーから適用できます。旧名称「保存済みフィルター」。
settings-desc-how-many-recent-messages-per-2c8a = Ctrl+F で検索できるチャンネルごとの最新メッセージ件数です。チャット画面ではなく Rust バックエンドに保持されます。旧名称「検索の遡及件数」。
settings-desc-collapse-or-fold-a-run-8eab = 同じメッセージの連続を x12 のような回数付きで1行にまとめるか、その場で番号付けするか、そのまま表示します。コピペや単一エモート連投時に便利です。旧名称「モード」「メッセージが繰り返されたとき」。
settings-desc-whether-nearly-identical-messages-count-7dfe = 大文字小文字・余分な空白・末尾の記号を無視してほぼ同じメッセージを重複とみなすか、完全一致のみにするかを選びます。旧名称「一致の厳密さ」。
settings-desc-how-many-copies-before-the-6034 = カウンター表示までの最小件数、同じ連投とみなす時間枠、カウンターの色を設定します。旧名称「重複カウンターのしきい値・時間枠・色」。
settings-desc-keep-messages-from-the-broadcaster-60ea = 配信者・モデレーター・VIP のメッセージをまとめず個別の行に残し、必要に応じてモデレート中のチャンネルではすべて表示します。旧名称「モデレーター・VIP・配信者を折りたたまない」。
settings-desc-whether-clicking-someone-in-chat-5c0e = チャットでユーザーをクリックしたとき、最近のメッセージとプロフィールのどちらを先に開くか選びます（カード内でいつでも切り替え可能）。旧名称「メッセージタブを先に開く」。
settings-desc-pick-the-rows-the-user-e524 = ユーザーカードに表示する項目（Twitch 登録日、フォロー開始日、フォロー中チャンネル、チャット参加者、過去のサブスク、最終配信、経過時間、7TV プロフィールリンク）を選びます。旧名称「カードに表示する詳細」。
settings-desc-shows-a-chat-notice-when-e87c = モデレーターがチャンネルの 7TV エモートを追加・削除・名前変更したときにチャットへ通知を表示します。旧名称「7TV エモート更新通知」。
settings-desc-animates-the-scroll-back-to-a63c = 「再開」クリック時やホバー一時停止の解除時に最下部へ滑らかにスクロールします。新着メッセージの自動スクロールは即時のままです。旧名称「再開時に滑らかにスクロール」。
settings-desc-how-many-messages-each-chat-fed4 = 各チャットで遡って読めるように画面上に保持するメッセージ件数です。増やすとメモリ使用量が増えます。旧名称「スクロールバック」「メッセージバッファ」。
settings-desc-groups-incoming-messages-over-a-43e6 = 非常に速いチャットを読みやすくするため受信メッセージを短い間隔でまとめて描画します。モデレーションと自分の発言は即時表示されます。
settings-desc-some-paints-stack-several-drop-f98b = 読みやすさのために複数のドロップシャドウを重ねる 7TV ペイントがあります。すべて残すか、1つだけにするか、すべて無効にできます。旧名称「ペイントのドロップシャドウ」。
settings-desc-a-streamnook-members-atmosphere-behind-e3ee = StreamNook メンバーのメッセージ背後に表示するアトモスフィア演出です。オフにするとメッセージは通常表示になります（プロフィールでは表示されます）。
settings-desc-choose-whose-picture-shows-across-6bfd = アプリ全体で表示するプロフィール画像を選びます。7TV（7TV の設定画像、未設定時はプラットフォーム画像）または Twitch（常にプラットフォーム画像、7TV 参照なし）。旧名称「7TV プロフィール画像」。
settings-desc-animate-profile-pictures-always-moves-29a1 = プロフィール画像のアニメーション設定：常時はすべての 7TV 画像を再生、ホバー時はカードや一覧で指したときに再生、オフは静止表示にします（モーション設定とは独立）。
settings-desc-how-highlights-look-across-every-6619 = フレーズ・ユーザー名・バッジ・標準イベントすべてに共通するハイライトの見た目（スタイル、不透明度、ウィンドウ点滅、スクロールバー目盛り）を設定します。
settings-desc-how-a-highlighted-message-is-8e59 = ハイライトされたメッセージの強調方法（標準の背景色や他のスタイル）を選びます。旧名称「表示スタイル」。
settings-desc-strength-of-the-highlight-tint-e3c7 = 一致したメッセージの背後に付けるハイライト色の濃さを調整します。旧名称「色合いの不透明度」。
settings-desc-flash-the-window-title-bar-d6ba = アプリがバックグラウンドにあるときにハイライトが発動するとウィンドウのタイトルバーを点滅させます。旧名称「非アクティブ時にウィンドウタイトルを点滅」。
settings-desc-colored-ticks-on-the-chat-fded = メンション・ピン・サブスク・アナウンス・ピン留め・ハイライトの位置をチャットのスクロールバーに色付き目盛りで表示し、上へ戻っている間の見逃しを防ぎます。
settings-desc-which-messages-get-a-scrollbar-1f94 = スクロールバーに目盛りを付ける対象（メンション・返信、ハイライト、ピン留め、アナウンス、サブスク、引き換え、レイド、初コメント）を選びます。
settings-desc-streamnook-native-chat-highlights-for-ff69 = Ethereal・Mythic ティア保持者向けの StreamNook 独自チャットハイライトと、他の StreamNook メンバーが発言した際のチャンネル横断通知を設定します。
settings-desc-highlight-chat-messages-that-match-4e53 = 指定した単語・名前・パターンに一致するメッセージを点滅または常時着色でハイライトします（自分へのメンションと返信とは別に追加）。フレーズごとの音・音量・クールダウンに対応します。
settings-desc-auto-highlight-messages-from-certain-7b98 = 初コメント、復帰視聴者、自分のメッセージ、レイドアナウンスなどの発言を自動でハイライトします。旧名称「イベントハイライト」「組み込みイベントハイライト」。
settings-desc-highlight-a-chatters-very-first-cecf = チャンネルで初めてコメントする人の最初のメッセージをハイライトします。
settings-desc-highlight-the-first-message-from-e73f = 戻ってきた視聴者の最初のメッセージをハイライトします。
settings-desc-highlight-messages-you-send-148a = 自分が送信したメッセージをハイライトします。
settings-desc-highlight-raid-announcement-messages-2716 = レイドアナウンスのメッセージをハイライトします。
settings-desc-always-highlight-messages-from-specific-f465 = 指定したログイン名のユーザーのメッセージを大文字・小文字を区別せず常にハイライトします。ユーザーごとの音・音量・クールダウンに対応します。
settings-desc-highlight-every-message-from-users-b75f = 特定の Twitch バッジを持つユーザーの全メッセージをハイライトします。name/version（例：moderator/1）または name/*（全バージョン）を指定でき、バッジごとの音・音量・クールダウンに対応します。
settings-desc-define-your-own-chat-commands-649d = 展開テキストや自動補完付きのカスタムチャットコマンドを定義します。
settings-desc-auto-post-a-message-into-a899 = 配信者へのリマインダーをチャットに自動投稿します（N分ごと、遅延後、指定時刻、配信経過時間、キーワード検知）。複数回の繰り返しも可能で、チャットから /remind でも設定できます。
settings-desc-schedule-a-recurring-or-one-5e4e = /remind コマンドで1回限りまたは定期的なチャットメッセージを予約します。
settings-desc-nicknames-youve-set-for-individual-881e = 個別のユーザーに設定したニックネームです（自分だけに見えます）。チャットのプロフィールカードから設定・解除できます。旧名称「ユーザー上書き」。
settings-desc-12-hour-or-24-hour-8c52 = チャットメッセージのタイムスタンプを12時間表記または24時間表記にします。
settings-desc-play-animated-emotes-always-only-ca90 = アニメーションエモートを常時再生、ホバー時のみ再生、または静止（最初のフレーム）にします。静止は GPU 負荷が最も低くなります。旧名称「エモートをアニメーション」。
settings-desc-dim-the-older-messages-scrollback-5929 = チャット参加時に読み込まれる過去の履歴メッセージを少し薄くし、ライブ中の新着メッセージを見分けやすくします。旧名称「履歴の不透明度」。
settings-desc-show-pronouns-from-pronouns-alejo-1900 = pronouns.alejo.io の代名詞をユーザーカードに表示します。既定ではオフで、ユーザーごとに1回外部へ照会します。
settings-desc-a-private-note-on-each-e010 = ユーザーごとに残せるプライベートメモです。名前変更後も引き継がれ、ユーザーカードに表示されます。
settings-desc-use-your-own-audio-files-32af = 手持ちの音声ファイルをハイライト音として登録でき、すべてのハイライト音ピッカーに表示されます。
settings-desc-upload-a-picture-from-the-96ed = エモートメニューから画像をアップロードし、そのリンクをメッセージに挿入します。
settings-desc-paste-a-screenshot-into-the-1f33 = チャット入力欄にスクリーンショットを貼り付けると、選んだ画像ホストへアップロードしてリンクを自動挿入します。旧名称「貼り付けで画像をアップロード」。
settings-desc-choose-where-your-pictures-are-ef1a = 画像のアップロード先を選びます（i.nuuls.com、kappa.lol、imgdrip.com、catbox.moe、Litterbox（72時間）、uguu.se（3時間）、または独自アップローダー）。旧名称「画像ホスト」。
settings-desc-keep-chat-tucked-against-its-a069 = ウィンドウ表示・シアターモードの両方でチャットを左右の端に隠し、その端へカーソルを近づけたときだけスライド表示します。
settings-desc-when-the-window-is-taller-8e32 = ウィンドウが縦長のとき、映像とチャットだけを表示します。映像が横幅いっぱいに広がり、下の領域をチャットが埋めます。
settings-desc-in-the-vertical-layout-tuck-9ca9 = 縦長レイアウトでは、上端にカーソルを動かすまでタイトルバーを隠します。
settings-desc-in-the-vertical-layout-tuck-dc42 = 縦長レイアウトでは、左端にカーソルを動かすまでサイドバーを隠します。
settings-desc-bring-chat-up-over-the-7900 = フルスクリーンを解除せず、プレーヤーのチャットボタンまたは C キーで映像の上に半透明のチャット列を重ねて表示します。旧名称「フルスクリーンチャット」「オーバーレイ」。
settings-desc-how-solid-the-full-screen-9eae = フルスクリーンチャット列の背景の不透明度を調整します。下げるほど背後の映像が透けて見えます。旧名称「不透明度」。
settings-desc-full-screen-chat-column-width-6076 = フルスクリーンチャット列の幅（240〜640ピクセル）を設定します。
settings-desc-which-edge-the-full-screen-fcd7 = フルスクリーンチャット列を表示する左右の端を選びます。「自動」はチャット配置設定に従います。
settings-desc-shifts-the-video-aside-so-9c3a = 映像を横にずらし、フルスクリーンチャットが配信に重ならず並んで表示されるようにします。内側の端をドラッグして幅を調整できます。
settings-desc-the-full-screen-chat-column-1f69 = フルスクリーンチャット列をプレーヤー操作と一緒にフェードアウトし、マウスを動かすと再表示します。オフにすると閉じるまで表示され続けます。
settings-desc-show-super-chat-amounts-converted-8707 = スーパーチャットの金額を指定通貨に換算して表示するか、送信された通貨のまま表示します。
settings-desc-the-live-poll-and-prediction-fa63 = チャット上部のライブ投票・予想カードの設定（個別表示、投票の折りたたみ開始、優先表示）。
settings-desc-the-hype-train-bar-at-8614 = チャット上部のハイプトレインバーとレベルアップ紙吹雪の設定（積もった紙吹雪の自動消去と時間）。
settings-desc-the-fundraiser-card-at-the-ac87 = Twitch のチャリティー募金中にチャット上部へ表示する寄付ボタン付き募金カードの設定です。
settings-desc-opens-live-polls-as-their-12e3 = ライブ投票を展開せずヘッダーバーのみで開き、チャット上部を広く占有しないようにします。
settings-desc-opens-live-predictions-as-their-4d01 = ライブ予想を展開せずヘッダーバーのみで開きます。締切済みで結果待ちの予想は常に折りたたんで開きます。
settings-desc-how-subs-resubs-gifts-bits-9ccd = サブスク、再サブスク、ギフト、ビッツ、連続視聴の表示スタイル（色付きカード、枠線付きの通常行、強調なしの通常行）を選びます。旧名称「スタイル」。
settings-desc-the-ring-color-for-outlined-a1b6 = 枠線付きイベント行の枠色を設定します。既定のままにするとテーマのアクセントカラーに従います。
settings-desc-a-short-highlight-when-an-8474 = イベント行が届いたときの短い強調演出（光沢、パルス、枠を走るスパーク）を選びます。旧名称「グリント」。
settings-desc-keep-the-event-arrival-effect-9b8d = イベント到着エフェクトを1回で止めず、繰り返し再生し続けます。
settings-desc-bits-cheers-as-their-own-d8f5 = ビッツのチアーをジェム付きの専用カードで表示するか、チアーモート入りの通常メッセージとして表示するか選びます。
settings-desc-your-own-sentence-for-each-fab5 = {"{"}username{"}"} や {"{"}months{"}"} などのトークンを使ってイベントごとの表示文を自由にカスタマイズします。旧名称「文言」。
settings-desc-choose-which-events-show-in-305e = プラットフォーム別（Twitch、YouTube、Kick、TikTok）にチャットへ表示するイベント（サブスク、再サブスク、ギフト、ビッツ、チアー、レイド、連続視聴）を選びます。旧名称「プラットフォーム」。
settings-desc-start-each-chat-log-line-0bc5 = チャットログの各行の先頭に送信時刻を記録します。
settings-desc-how-loud-the-mention-sound-fb5f = メンション通知音の再生音量を調整します。
settings-desc-plays-when-someone-replies-to-4a4f = 自分のメッセージに返信が届いたときの音（メンション音と同じ、無音、または専用の音）を選びます。
settings-desc-how-loud-a-reply-sound-a5ea = 専用の返信通知音の再生音量を調整します。
settings-desc-how-heavy-an-name-reads-5095 = メッセージ内の @ユーザー名 の文字の太さ（標準・中・太字）を選びます。
settings-desc-whether-an-name-slants-like-8c25 = @ユーザー名 を斜体にするかどうか（メッセージと同じ、しない、常にする）を選びます。
settings-desc-plain-colored-text-or-a-8e96 = 色付きテキストのみにするか、名前の背後にやわらかいピル背景を付けるかを選びます。
settings-desc-each-persons-own-name-color-cef6 = それぞれのユーザー名の色を使うか、すべての @ユーザー名 を単一の色にするかを選びます。
settings-desc-how-a-reply-shows-the-df70 = 返信で元のメッセージをどう示すか（上にコンテキスト行、先頭に @ユーザー名、または表示なし）を選びます。旧名称「コンテキスト」。
settings-desc-the-color-of-links-in-9d81 = チャット内のリンク色を設定します。既定のままにするとテーマに従います。
settings-desc-underline-links-in-chat-or-0fe7 = チャット内のリンクに下線を引くか、色のみで下線なしにするか選びます。
settings-desc-which-set-draws-the-emoji-e22c = メッセージ内の絵文字スタイル（Apple、Google、Twitter、Facebook、またはシステムの絵文字）を選びます。
settings-desc-which-art-your-text-faces-aa15 = :) ;) <3 などのテキスト顔文字のデザイン（ロボット、パープル、モンキー。パープルとモンキーは Twitch Prime／Turbo 限定）を選びます。Twitch アカウント設定に反映されます。
settings-desc-emotes-from-a-chatters-own-9d7f = ユーザー個人の 7TV パーソナルエモートを表示します。オフにすると入力された文字列のまま表示されます。
settings-desc-blur-7tv-emotes-not-approved-803c = 7tv.app で公開承認されていない 7TV エモートにぼかしを掛けます。ぼかされたエモートを選ぶと表示できます。
settings-desc-show-the-word-typed-with-1762 = 各エモートの入力語を下・横・チップで併記し、エモートだらけのチャットも文章として読みやすくします。
settings-desc-how-big-the-word-beside-d802 = 各エモートに添えるラベル文字の大きさを標準より小さくまたは大きく調整します。
settings-desc-word-only-the-emotes-of-85a8 = 通常の文章も含まれるメッセージのエモートだけ文字を併記し、エモートのみのメッセージはそのままにします。
settings-desc-show-twitch-gifs-posted-by-e4be = ティア2・ティア3サブスクライバーが投稿した Twitch GIF を表示するか、クリックして開くチップに置き換えます。
settings-desc-how-big-gifs-draw-in-2e27 = チャット内で表示する GIF の大きさを通常の半分から2倍まで調整します。
settings-desc-emote-modifiers-from-ffz-and-3737 = FFZ・BetterTTV のエモート修飾子と、Twitch の巨大化パワーアップエモートの設定。
settings-desc-where-a-giant-emote-sits-405d = 巨大化エモートの表示位置（メッセージの下の左・中央・右、または本文内）を選びます。
settings-desc-hide-messages-that-are-bot-0ddd = !drops や !uptime などのボットコマンド発言を隠し、通常の会話が読みやすくなるようにします。
settings-desc-which-commands-get-hidden-a-16dc = 非表示にするコマンドを指定します。接頭辞はそれで始まる全コマンド、完全一致はその単語だけを隠します。
settings-desc-how-long-copies-keep-joining-c5f9 = 同じ連投グループとして合算し続ける秒数です。これを超えると新しいカウントになります。
settings-desc-the-color-of-the-little-90d4 = まとめられたメッセージ横に表示される小さな x12 カウンターの色を設定します。
settings-desc-turns-folding-off-wherever-youre-ae8d = モデレーター権限を持つチャンネルでは折りたたみを無効にし、対処が必要なメッセージを見落とさないようにします。
settings-desc-show-when-they-followed-this-3494 = ユーザーカードにこのチャンネルのフォロー開始日を表示します。
settings-desc-show-how-many-channels-this-bfc2 = ユーザーカードにこのユーザーがフォローしているチャンネル数を表示します。
settings-desc-show-how-many-people-are-a607 = このユーザー自身のチャンネルチャットに今何人いるかを表示します。旧名称「チャット参加者」。
settings-desc-show-total-months-subscribed-for-36da = 現在はサブスクしていないユーザーについても累計サブスク月数を表示します。
settings-desc-show-when-they-last-streamed-c612 = ユーザーカードに最後の配信日時を表示します。
settings-desc-adds-a-plain-english-age-80df = 日付の横に「(6年前)」のような分かりやすい経過時間を併記します。
settings-desc-a-7tv-chip-next-to-24d8 = 名前の横に 7TV プロフィールを開く 7TV チップを表示します。
settings-desc-nudges-a-chatters-color-lighter-34ae = 暗いテーマではユーザー名を少し明るく、明るいテーマでは少し暗く補正して読みやすくします。
settings-desc-the-platforms-own-badges-next-edd4 = プラットフォーム公式のバッジ（モデレーター、サブスクライバー、VIP など）を名前の横に表示します。
settings-desc-how-big-badges-draw-relative-201b = 文字サイズに対するバッジの表示倍率を調整します。
settings-desc-collapse-add-on-badges-past-6da3 = 上限を超えた追加バッジを「+N」ピルにまとめ、ホバー（モバイルではタップ）で確認できるようにします。Twitch 公式バッジは常に表示されます。旧名称「+N でまとめるまでのバッジ数」。
settings-desc-badges-from-7tv-ffz-chatterino-778c = 7TV、FFZ、Chatterino、Homies、Limerino、JilChat、BadgeHQ、Chatlee などの外部サービスバッジと StreamNook メンバーバッジを表示します。
settings-desc-the-order-badges-sit-in-a003 = 名前の横に並ぶバッジの左からの順番と、表示するバッジサービスを設定します。
settings-desc-your-streamnook-badge-beside-your-1dd5 = 自分の画面のチャットやプロフィールで自分の名前の横に StreamNook バッジを表示します。すっきりしたスクリーンショットを撮りたいときはオフにできます。
settings-desc-a-channels-own-moderator-and-d180 = 標準バッジの代わりに、FrankerFaceZ（FFZ）で設定されたチャンネル独自のモデレーター・VIP バッジを表示します。
settings-desc-on-youtube-and-tiktok-the-d6af = YouTube と TikTok のチャットでメッセージの先頭にプロフィール画像を表示します。旧名称「プロフィール画像」。
settings-desc-writes-every-name-as-name-912d = すべてのユーザー名を @name の形式で表示します。
settings-desc-a-tinted-wash-with-a-6a3a = 初コメントのメッセージを左端バー付きの背景色にするか、枠線で囲んで表示します。
settings-desc-a-faint-color-matched-fill-8378 = 初コメント枠線の内側に同系色の淡い塗りつぶしを加えます。
settings-desc-a-short-highlight-as-a-fb2c = 初コメントが届いたときの短い強調演出（光沢、パルス、枠を走るスパーク）を選びます。旧名称「グリント」。
settings-desc-keep-the-first-time-glint-6bce = 初コメントのグリント演出を1回で止めず、繰り返し再生し続けます。
settings-desc-upload-address-file-field-name-7293 = 独自画像ホスト用のアップロード先 URL、ファイルフィールド名、追加フォーム項目、応答内のリンク位置を設定します。
settings-desc-sends-a-1-pixel-test-71f1 = 選んだホストへ 1 ピクセルのテスト画像を送信し、返されたリンクを表示します。
settings-desc-the-lengths-the-arrow-beside-5298 = メッセージホバー時のクイック10分タイムアウト横の矢印から開く時間一覧（短い順）です。候補から選ぶか独自に入力（45m、1h30m、2d）できます。旧名称「タイムアウトプリセット」。
settings-desc-hide-viewer-counts-link-previews-70b7 = 配信中に視聴者数、リンクプレビュー、制限ユーザー、ハイライト音を自動で隠します。OBS・Streamlabs・XSplit・Twitch Studio・vMix を自動検出します。旧名称「ストリーマーモード」。
settings-desc-messages-automod-is-holding-show-d1c0 = AutoMod が保留したメッセージをモデレーター向けに入力欄上のバーへ表示し、許可・拒否できます。制限・監視対象のユーザーもチャット内でラベル表示されます。
settings-desc-the-reason-written-against-every-30b8 = /nuke で実行されたすべての BAN・タイムアウトに記録され、モデレータービューに表示される理由です（既定は「/nuke」）。旧名称「/nuke の理由」。
settings-desc-your-list-of-ban-and-8831 = ユーザーカードやメッセージからモデレートするときに選べる BAN・タイムアウト理由の一覧です。先頭の項目が初期入力されます。
settings-desc-how-you-ban-time-out-dae8 = メッセージから直接 BAN・タイムアウト・削除する操作方法（左端のスライダー／行ボタンと、角のホバーボタン）を設定します。
settings-desc-ban-delete-and-a-quick-f06c = カーソルを合わせたメッセージの角に BAN・削除・クイック10分タイムアウト（他の時間もワンクリック）を表示します。コピーとピン留めは常に表示されます。旧名称「方式：ボタン」。
settings-desc-ban-waits-for-a-second-3ade = 誤操作による BAN を防ぐため、ユーザーカード・ホバーボタン・行ボタン・B キーでの BAN に2回目の確認押下を求めます（スライダーでは確認なし）。
settings-desc-what-sits-at-the-left-62fd = 操作可能なメッセージ左端のUIを選びます。スライダー（右にドラッグして削除→タイムアウト→BAN）、行ボタン（各行にワンクリックボタン）、オフ。自分・配信者・他モデレーターのメッセージには出ません。旧名称「メッセージ端」「スライダー」「タイル」「方式：ドラッグ」。
settings-desc-when-the-line-buttons-show-c34c = 行ボタンの表示タイミングを選びます。「ホバー時」は指している行のみ、「常時」は全行に表示します。タイムアウトボタン上でホイールを回すと時間を切り替えられます。
settings-desc-which-line-buttons-each-message-bf9e = 各メッセージに並べる行ボタン（削除・BAN の有無、タイムアウト時間の一覧や独自入力：45m、1h30m、2d）を設定します。左から軽い順に並びます。
settings-desc-how-the-slider-looks-while-fc9c = ドラッグ中のスライダーの見た目を選びます。プレビュー（元の位置で取り消し線＋チップ）、レール（全段階をバー表示）、カプセル（メッセージがスライドして段階名カプセルを表示）。
settings-desc-how-far-you-drag-for-e363 = 各段階へ切り替えるためのドラッグ距離です（短いほど素早く、長いほど狙いやすい）。狭いチャットでは自動で収まるように調整されます。
settings-desc-which-steps-the-slider-offers-c1cb = スライダーに含める段階（削除・BAN の有無、タイムアウト時間の一覧や独自入力：45m、1h30m、2d）を選びます。常に軽い順に並びます。
settings-desc-the-moderator-buttons-on-a-e067 = ユーザーカードのモデレーター用ボタン設定（4つのタイムアウト時間、BAN／BAN解除、許可時の警告、カスタムボタン）。
settings-desc-the-four-timeout-lengths-on-2d85 = ユーザーカードに表示される4つのタイムアウト時間（ホバーボタンの最初の4つと共通）です。項目を選んで変更できます。
settings-desc-up-to-six-of-your-d630 = ユーザーカードに最大6つまで独自ボタン（タイムアウト・BAN・BAN解除・警告、任意で理由付き）を追加できます。理由未設定の警告は実行時に毎回入力を求めます。
settings-desc-private-encrypted-chat-rooms-for-db5d = モデレートしているチャンネルのモデレーターチーム向け暗号化プライベートチャットです。Twitch の初回同意と接続アカウントの管理・解除を行います。
settings-desc-which-account-mod-rooms-are-928c = モデレーターチャットに接続しているアカウントです。初回同意を接続するか、切断してアカウント変更・アクセス取り消しができます。
settings-desc-control-moderation-action-visibility-4992 = モデレーション操作の表示方法を管理します。
settings-desc-adds-a-panel-inside-chat-2bcb = タイムアウト・BAN・削除メッセージをリアルタイム表示するパネルをチャット内に追加します。旧名称「チャットの横にモデレーションログを表示」。
settings-desc-control-how-removed-messages-are-953b = 削除されたメッセージをチャット上でどう表示するか制御します。旧名称「メッセージの表示設定」。
settings-desc-add-an-extra-system-row-400c = モデレーターがタイムアウト・BAN・削除を行ったとき、通常の取り消し線に加えてチャットへシステム行を追加します。旧名称「モデレーション操作をチャット内に表示」。
settings-desc-banned-timed-out-and-deleted-e169 = BAN・タイムアウト・削除されたメッセージに取り消し線を引かず元の見た目のまま残します。旧名称「削除メッセージの取り消し線を非表示」。
settings-desc-color-code-mod-log-entries-e7d0 = モデレーションログの項目を重要度ごとに色分けします。強調スタイルを選び、カテゴリーごとの色を調整できます。
settings-desc-how-each-mod-log-entry-8864 = モデレーションログ各項目の重要度に応じた強調方法を選びます。旧名称「ハイライトスタイル」。
settings-desc-mods-can-sweep-a-phrase-d64a = モデレーターはチャット入力欄でこれらのコマンドを使い、現在のチャンネルから特定の語句やパターンを一括対処できます。
settings-desc-bans-times-out-or-deletes-eb88 = /nuke <パターン> <操作> <過去[:未来]> と入力して、語句または /正規表現/フラグ に一致する直近メッセージを一括で BAN・タイムアウト・削除します。
settings-desc-reverses-the-most-recent-nuke-e972 = このチャンネルで直前に実行した /nuke を取り消します。BAN とタイムアウトは解除されますが、削除済みメッセージは Twitch の仕様上復元できません。
settings-desc-design-a-chat-overlay-for-f24b = OBS・StreamElements・Streamlabs のブラウザソース用チャットオーバーレイを作成します。マルチプラットフォームチャットをエモート・7TV ペイント・バッジ・装飾付きで配信画面に表示できます。
settings-desc-run-multiple-overlays-in-different-bb23 = 異なるデザインのオーバーレイを複数運用し、それぞれ専用の OBS リンクを発行できます。プロファイルの作成・複製・名前変更・削除ができます。
settings-desc-step-back-through-your-overlay-b3a2 = オーバーレイの編集履歴を元に戻す・やり直すことができます（Ctrl+Z、Ctrl+Shift+Z、Ctrl+Y）。
settings-desc-choose-which-platforms-feed-the-0d1a = オーバーレイに流すプラットフォーム（Twitch、Kick、YouTube、TikTok）と送信元アイコン表示を選びます。任意のチャンネル追加やリンク貼り付けに対応します。
settings-desc-hide-a-platforms-messages-without-df08 = ソースを削除せずに特定プラットフォーム（Twitch、Kick、YouTube、TikTok）のメッセージを一時的に非表示にします。旧名称「プラットフォームフィルター」。
settings-desc-shows-which-platform-each-message-ed17 = メッセージの送信元プラットフォームをドット、アイコン、またはプラットフォーム名で表示します。
settings-desc-common-sizes-to-start-from-cd58 = 1080p や縦型など定番の OBS ブラウザソースサイズから始め、下で細かく調整できます。
settings-desc-taller-fits-more-chat-on-2c0c = 高さを大きくすると画面に一度に表示できるメッセージ数が増えます。
settings-desc-transparent-lets-your-scene-show-df1d = 「透過」は背後の配信シーンをそのまま通し、「単色」はチャットの背後にパネルを描画します。
settings-desc-the-solid-background-color-behind-01b8 = オーバーレイチャットの単色背景カラーを設定します。旧名称「背景色」。
settings-desc-how-see-through-the-solid-8229 = オーバーレイの単色背景の透過具合を調整します。旧名称「背景の不透明度」。
settings-desc-overlay-font-family-font-size-7507 = オーバーレイのフォント、文字サイズ、行間、メッセージ間隔と、太字・細字・斜体・取り消し線を設定します。
settings-desc-overlay-font-family-from-the-ad17 = オーバーレイのフォントを一覧または任意のフォント（Google Fonts など）から選びます。
settings-desc-any-free-font-from-fonts-2449 = fonts.google.com の無料フォントを正確な名前で指定するか、配信用 PC にインストール済みのフォント名（Poppins、Bebas Neue など）を入力します。
settings-desc-overlay-font-size-previously-font-3dd7 = オーバーレイの文字サイズを設定します。旧名称「フォントサイズ」。
settings-desc-spacing-within-a-wrapped-overlay-45ee = オーバーレイで折り返されたメッセージ内の行間を調整します。
settings-desc-gap-between-overlay-messages-previously-ccef = オーバーレイのメッセージ同士の間隔を設定します。旧名称「メッセージ間隔」。
settings-desc-left-center-or-right-event-fa65 = 左揃え・中央揃え・右揃えを選びます。イベントカードも同じ揃えになります。旧名称「テキスト配置」。
settings-desc-how-heavy-the-overlay-text-9405 = オーバーレイ本文の文字の太さ（細字・標準・太字）を選びます。ユーザー名は常に太字になります。旧名称「文字の太さ」。
settings-desc-slant-overlay-message-text-actions-8608 = オーバーレイのメッセージ本文を斜体にします（/me アクションは常に斜体です）。
settings-desc-draw-a-line-through-overlay-a9dd = オーバーレイのメッセージ本文に取り消し線を引きます。
settings-desc-the-overlay-message-text-color-5987 = オーバーレイのメッセージ本文の色を設定します。旧名称「テキスト色」。
settings-desc-shadow-behind-overlay-text-for-9097 = どんな配信画面の上でも読みやすくするオーバーレイ文字の影（色・サイズ・ぼかし・広がり・強さ）を設定します。旧名称「文字の影」。
settings-desc-the-overlay-text-shadow-color-3d8f = オーバーレイ文字の影の色を設定します。旧名称「影の色」。
settings-desc-how-far-the-overlay-text-b488 = オーバーレイ文字の影の広がりを設定します（0 でオフ）。旧名称「影のサイズ」。
settings-desc-how-solid-the-overlay-text-7a37 = オーバーレイ文字の影の濃さを調整します。旧名称「影の強さ」。
settings-desc-the-overlay-shadow-behind-message-adb2 = オーバーレイのメッセージ本文とイベントテキストの背後に付ける影です。
settings-desc-the-overlay-shadow-behind-usernames-6394 = オーバーレイのユーザー名（7TV ペイント含む）の背後に付ける影です。
settings-desc-the-overlay-shadow-behind-badges-7397 = オーバーレイのバッジ背後にそれぞれの形に合わせて付ける影です。
settings-desc-a-heavier-darker-overlay-shadow-f4d7 = オーバーレイのメッセージ本文により濃くはっきりした影を付けます。
settings-desc-a-heavier-darker-overlay-shadow-4532 = オーバーレイのユーザー名により濃くはっきりした影を付けます。
settings-desc-a-heavier-darker-overlay-shadow-df19 = オーバーレイのバッジにより濃くはっきりした影を付けます。
settings-desc-one-consistent-emoji-set-across-38eb = オーバーレイ上の全プラットフォームで統一された絵文字スタイルを使うか、システム絵文字を使います。
settings-desc-emote-size-on-the-overlay-72f7 = オーバーレイのエモートサイズとバッジ表示（公式バッジ、7TV・FFZ・Chatterino などの外部バッジ、StreamNook バッジ、7TV ペイント、アトモスフィア）を設定します。
settings-desc-how-big-emotes-draw-on-1b9e = オーバーレイ上でのエモートの表示サイズを調整します。
settings-desc-render-the-last-emote-of-1f14 = 巨大化パワーアップメッセージの最後のエモートをオーバーレイ上でメッセージの下に4倍サイズで表示します。
settings-desc-where-a-gigantify-power-up-79dc = 巨大化パワーアップエモートのオーバーレイ上の配置（メッセージ下の左・中央・右、またはユーザー名横）を選びます。旧名称「巨大エモートの配置」。
settings-desc-gifs-that-tier-2-and-988d = ティア2・ティア3サブスクライバーが投稿した GIF を、巨大化エモートのようにオーバーレイへ大きく表示します。旧名称「チャット GIF」。
settings-desc-how-big-gifs-draw-on-864c = オーバーレイ上での GIF の大きさをエモートサイズに加えて通常の半分〜2倍まで調整します。
settings-desc-pictures-chatters-send-with-streamnook-734b = StreamNook から送信された画像をリンクではなくメッセージ内に直接表示します。
settings-desc-whose-pictures-draw-on-your-ce85 = オーバーレイに画像表示を許可する対象（信頼ユーザー：配信者・モデレーター・VIP・サブスクライバー、または全員）を選びます。
settings-desc-how-tall-uploaded-pictures-draw-f814 = アップロード画像をオーバーレイに表示する高さを通常の半分〜3倍まで調整します。
settings-desc-show-or-hide-7tv-personal-3adc = オーバーレイで 7TV パーソナルエモートを表示するか隠します。チャンネルに追加していないエモートもサブスクライバー個人のセットとして表示されます。旧名称「7TV パーソナルエモート」。
settings-desc-blur-7tv-emotes-not-approved-228a = 7tv.app で公開承認されていない 7TV エモートを配信オーバーレイ上でぼかします。
settings-desc-badges-the-platform-sends-on-dbdf = オーバーレイに表示するプラットフォーム公式バッジ（サブスクライバー、モデレーター、VIP など）。旧名称「バッジを表示」。
settings-desc-hide-kinds-of-twitch-badges-6ab8 = オーバーレイで種類別に Twitch バッジを非表示にします（サブスク・ファウンダー、予想、ギフトサブ、ビッツ・チアー、Blossom、Bloom、モデレーター・VIP など）。
settings-desc-show-your-channels-own-frankerfacez-ee78 = オーバーレイにチャンネル独自の FrankerFaceZ モデレーター・VIP バッジを表示します。オフにすると Twitch 標準バッジになります。
settings-desc-how-big-badges-draw-on-2aa2 = オーバーレイ上でのバッジの表示サイズを調整します。
settings-desc-collapse-add-on-badges-past-8132 = オーバーレイ上で上限を超えた追加バッジを「+N」ピルにまとめます。Twitch 公式バッジは常に表示されます。旧名称「+N でまとめるまでのバッジ数」。
settings-desc-third-party-badges-on-the-028e = オーバーレイに表示する外部サービスバッジ（7TV、FFZ、Chatterino など）と StreamNook メンバーバッジ。旧名称「サードパーティバッジ」。
settings-desc-pick-which-badge-services-show-b1df = オーバーレイに表示するバッジ提供元（StreamNook、7TV、FFZ、Chatterino など）を選びます。旧名称「バッジプロバイダー」。
settings-desc-show-or-hide-chatter-avatars-5c96 = オーバーレイでチャット参加者のアバター（プロフィール画像）を表示・非表示にします（YouTube・TikTok が送信）。
settings-desc-show-or-strip-the-leading-8e79 = オーバーレイでユーザー名先頭の @ を表示するか取り除きます。YouTube の @name から @ を消すにはオフにします。旧名称「ユーザー名の前に @」。
settings-desc-brighten-chatter-name-colors-that-93de = オーバーレイ上で暗すぎて読みにくいユーザー名の色を明るく補正します。旧名称「読みやすい名前の色」。
settings-desc-7tv-paints-colored-and-animated-4d20 = オーバーレイで 7TV ペイント（色付き・アニメーション付きの名前グラデーション）を表示します。
settings-desc-a-streamnook-members-animated-wash-c613 = オーバーレイ上で StreamNook メンバーのメッセージ背後にアニメーション背景を表示します。
settings-desc-mark-the-first-message-someone-80b5 = チャンネルでの初コメントをオーバーレイ上で強調表示します（Twitch 風のピンク枠線、またはアプリと同じ StreamNook 風の紫ハイライト）。
settings-desc-custom-accent-color-for-the-d725 = オーバーレイの初コメント強調（枠線・塗りつぶし・バー・ラベル）に使うカスタム色です。既定は Twitch ピンクまたは StreamNook パープルです。旧名称「ハイライト色」。
settings-desc-nearly-transparent-color-matched-tint-a05b = オーバーレイの初コメント枠線の内側に同系色のほぼ透明な背景色を入れます。旧名称「ハイライトを塗りつぶす」。
settings-desc-border-accent-when-a-first-8544 = オーバーレイに初コメントが届いたときの枠演出（光沢スウィープ、パルス、枠を周回するチェイス）を選びます。1回再生、または繰り返し有効時は5秒ごとに再生します。
settings-desc-keep-the-first-time-animation-793b = メッセージが表示されている間、初コメントのアニメーションを繰り返し続けます。旧名称「アニメーションを繰り返す」。
settings-desc-how-a-reply-renders-on-4422 = オーバーレイ上での返信表示（返信先のコンテキスト行、昔の Twitch 風に先頭へ @ユーザー名、または非表示）を選びます。
settings-desc-give-links-on-the-overlay-eec3 = オーバーレイ内のリンクに専用の色を付けるか本文と同じ色にするか、および下線の有無を設定します。
settings-desc-the-accent-color-for-links-092a = オーバーレイ内のリンクに使うアクセントカラーを設定します。旧名称「リンク色」。
settings-desc-underline-links-on-the-overlay-3607 = オーバーレイ内のリンクに下線を引くか、下線なしにします。旧名称「リンクに下線」。
settings-desc-show-the-time-beside-each-7b80 = オーバーレイの各メッセージ横に送信時刻を表示します。旧名称「タイムスタンプを表示」。
settings-desc-each-overlay-chat-message-sits-b9b4 = オーバーレイの各メッセージを吹き出し（角丸・ピル・吹き出し形）で囲み、角の丸み・色・不透明度を調整します。旧名称「メッセージバブル」。
settings-desc-rounded-pill-or-speech-bubble-bfec = オーバーレイメッセージのバブル形状（角丸、ピル、吹き出し）を選びます。旧名称「バブルの形状」。
settings-desc-how-round-the-overlay-message-b36e = オーバーレイのメッセージバブルの角の丸みを調整します。
settings-desc-the-overlay-message-bubble-color-2ca3 = オーバーレイのメッセージバブルの色を設定します。旧名称「バブル色」。
settings-desc-how-see-through-the-overlay-b5e2 = オーバーレイのメッセージバブルの透過具合を調整します。旧名称「バブルの不透明度」。
settings-desc-clamp-long-overlay-messages-to-44d2 = 長いメッセージを指定行数で省略記号（…）付きに切り詰め、長文やコピペでオーバーレイ画面が埋まるのを防ぎます。旧名称「1メッセージあたりの最大行数」。
settings-desc-whether-new-messages-appear-at-02f2 = 新着メッセージの表示位置（下または上）、登場アニメーション（フェード、スライド、ドリフト、ライズ、ポップ、スタンプ）、画面上の最大表示件数を設定します。
settings-desc-takes-a-message-off-the-b8f1 = 一定時間経過したメッセージをオーバーレイから自動で消し、静かな配信で古いチャットが残らないようにします。旧名称「表示時間」「指定時間後にメッセージを削除」。
settings-desc-bring-back-the-last-on-0022 = OBS のブラウザソースを再読み込みしたとき、クリアせず直前の表示メッセージを復元します（既定はオフ。配信中の2分以内の再読み込みやシーン切替では自動で保持されます）。旧名称「再読み込み時にチャットを復元」。
settings-desc-fill-the-overlay-with-the-e994 = オーバーレイ開始時に空の状態にせず、Twitch チャンネルの直近メッセージを読み込んで表示します。旧名称「開始時に最近のチャットを表示」。
settings-desc-let-the-broadcaster-and-moderators-a44b = 配信者とモデレーターがチャットで !refreshoverlay や !clearoverlay を打つだけで、OBS を開かずにオーバーレイを再読み込み・消去できるようにします。
settings-desc-whether-new-overlay-messages-appear-102d = オーバーレイの新着メッセージを下と上のどちらに表示するか選びます。旧名称「新しいメッセージ」。
settings-desc-how-each-new-overlay-message-1781 = オーバーレイに新着メッセージが入るときのアニメーション（フェード、スライド、ドリフト、ライズ、ポップ、スタンプ）を選びます。
settings-desc-keep-nightbot-streamelements-other-known-a7ce = Nightbot、StreamElements などの既知ボットおよびボットバッジ付きアカウントをオーバーレイに表示しません。旧名称「ボットのメッセージを非表示」。
settings-desc-keeps-chat-commands-like-title-69d3 = !title のようなチャットコマンドをオーバーレイから除外します。対象は下で選べます。旧名称「コマンドメッセージを非表示」。
settings-desc-which-chat-commands-stay-off-20b6 = オーバーレイに表示しないチャットコマンドを指定します。旧名称「非表示にするコマンド」。
settings-desc-hide-overlay-messages-containing-chosen-8613 = 指定した単語やフレーズを含むメッセージを大文字・小文字を区別せずオーバーレイから非表示にします。旧名称「次を含むメッセージを非表示」。
settings-desc-hides-an-overlay-message-that-7872 = リンクだけのメッセージをオーバーレイから隠します。他の言葉と一緒のリンクは表示されます。
settings-desc-hide-specific-people-on-each-6636 = オーバーレイソースごとに特定のユーザーをユーザー名または表示名で非表示にします。
settings-desc-show-a-twitch-cheer-on-049e = オーバーレイで Twitch チアーを通常メッセージとして表示するか、サブスクやレイドのようなイベントカードとして目立たせるか選びます。旧名称「ビッツメッセージ」。
settings-desc-show-a-row-on-the-0bba = 7TV エモートセットでエモートが追加・削除・改名されたとき、変更した人と一緒にオーバーレイへ行を表示します。
settings-desc-how-subs-gifts-raids-and-e46b = オーバーレイのサブスク・ギフト・レイド等の見た目（プラットフォーム色のシンプル背景、細い枠線、StreamNook 独自のグラデーション）を選びます。旧名称「スタイル」。
settings-desc-one-fixed-ring-color-for-ba03 = オーバーレイの枠線スタイルイベントに固定の枠色を使うか、既定のプラットフォーム色を使うか選びます。
settings-desc-nearly-transparent-color-matched-tint-97d4 = オーバーレイのイベント枠線の内側に同系色のほぼ透明な背景色を入れます。旧名称「枠内を塗りつぶす」。
settings-desc-border-accent-when-an-outline-75ac = オーバーレイに枠線イベントが届いたときの枠演出（光沢スウィープ、パルス、枠を周回するチェイス）を選びます。1回再生、または繰り返し有効時は5秒ごとに再生します。
settings-desc-keep-the-event-outline-animation-a0b6 = イベントが画面に表示されている間、枠線アニメーションを繰り返し続けます。旧名称「アニメーションを繰り返す」。
settings-desc-write-your-own-wording-for-b31a = {"{"}username{"}"}、{"{"}months{"}"}、{"{"}streak{"}"}、{"{"}tier{"}"}、{"{"}recipient{"}"}、{"{"}count{"}"}、{"{"}bits{"}"}、{"{"}viewers{"}"} を使って、オーバーレイのサブスク・ギフト・レイド・ビッツ・マイルストーン・フォロー・アナウンスの文言を自由に設定します。旧名称「文言」「カスタムイベントテキスト」。
settings-desc-per-source-event-filter-choose-8901 = ソースごとのイベントフィルター：Twitch・YouTube・TikTok・Kick ごとにオーバーレイへ表示するイベント（サブスク、ギフト、レイド、ビッツ、フォロー、連続視聴、マイルストーン、アナウンス）を選べます。旧名称「プラットフォーム」「イベントを表示」。
settings-desc-convert-every-youtube-super-chat-04bb = オーバーレイの YouTube スーパーチャットをすべて指定通貨に換算するか、送信時の通貨のまま表示します。
settings-desc-choose-the-language-used-across-70c5 = StreamNook のインターフェースやメニューで使用する言語を選びます。
settings-desc-control-the-appearance-of-the-c7a9 = 配信リストのサイドバー表示（表示モード、ホバー展開、おすすめ配信）を設定します。
settings-desc-choose-expanded-compact-profile-pictures-7f5f = 「展開」「コンパクト（アイコンのみ、ホバーで詳細）」「非表示（左端からスライド）」「無効」から選びます。旧名称「サイドバーの表示方法」。
settings-desc-move-your-cursor-over-the-3ccf = コンパクトなサイドバーにカーソルを合わせると全幅に開き、離れると自動で折りたたみます。旧名称「ホバーで展開」。
settings-desc-show-the-recommended-section-in-9a83 = サイドバーに「おすすめ」セクションを表示します。オフにするとフォロー中チャンネルとお気に入りのみ表示します。旧名称「おすすめ配信を表示」。
settings-desc-opt-in-to-account-personalized-92d4 = アカウントに合わせた「見つける」のおすすめを有効にするか、匿名のままにします。旧名称「パーソナライズされたおすすめ」。
settings-desc-which-languages-discover-the-sidebar-a03e = 「見つける」・サイドバーのおすすめ・Kick 探索で表示する配信言語（既定は端末言語、任意の言語、またはすべての言語）を選びます。旧名称「空欄ですべての言語」。
settings-desc-where-a-channel-you-hide-01db = 非表示にしたチャンネルを「見つける」やカテゴリー以外でも隠す範囲（チャットメッセージ、検索結果、フォロー・お気に入り・ライブ通知）を選びます。
settings-desc-every-channel-you-hid-with-fc9e = 非表示にしたチャンネル一覧と適用範囲を確認できます。再表示したり、Twitch 上でもブロックしたりできます。
settings-desc-a-lighter-look-for-when-cd45 = StreamNook の横でゲームを遊ぶときの軽量表示です。すりガラスぼかし・プレーヤー発光・ループ演出を止め、メニューを即座に開きます（オフ、バックグラウンド時10秒後、常時）。旧名称「モード」。
settings-desc-while-performance-mode-is-on-385c = パフォーマンスモード中は、アニメーションエモート・7TV ペイント・動くバッジ・プロフィール画像を最初のフレームで静止させ、チャット GIF をクリック再生ボタンにします。
settings-desc-full-plays-every-animation-reduced-ab1a = 「フル」はすべてのアニメーションを再生、「軽減」は短いフェードのみ、「オフ」はすべて即時表示にします。旧名称「モーション」「強さ」「UI アニメーション量」。
settings-desc-closing-the-window-quits-streamnook-079a = ウィンドウを閉じると StreamNook を終了します。MultiChat ポップアウトが開いている場合は動作を維持するためタスクトレイに最小化します。旧名称「閉じるボタンの動作」。
settings-desc-theater-mode-f11-fills-the-1e96 = シアターモード（F11）でアプリを画面いっぱいに表示します。オンにすると視聴中はタイトルバーとサイドバーを隠し、配信とドッキングチャットだけを残します（上端・左端にカーソルを当てると再表示）。旧名称「フルスクリーン」「配信とチャットだけ表示」。
settings-desc-while-compact-view-is-active-5af7 = コンパクト表示の間、小さなプレーヤーを常に他のアプリの前面に保ち、ブラウザをクリックしても隠れないようにします。旧名称「コンパクト表示で常に最前面」。
settings-desc-compact-view-keeps-chat-where-06d6 = コンパクト表示でもチャットを隠さずドッキング位置に残します。ウィンドウサイズは維持され、映像側がスペースを譲ります。
settings-desc-settings-open-in-a-centered-0592 = 設定を中央のウィンドウで開きます。オフにするとアプリ全体を使うフルページ表示になります。旧名称「設定を中央ウィンドウに保つ」。
settings-desc-choose-the-window-size-when-face = コンパクト表示に切り替えたときのウィンドウサイズを選びます。サブモニターに置くのに最適です。
settings-desc-what-the-close-button-does-600a = 閉じるボタンの動作（トレイ最小化／終了）、設定の中央ウィンドウ表示、フルスクリーン時に隠す要素を設定します。
settings-desc-connect-or-disconnect-kick-and-f0cd = Kick と YouTube アカウントを接続・解除し、フォロー中チャンネルや登録チャンネルをまとめて利用します。
settings-desc-show-what-youre-watching-on-1dc5 = 視聴中の配信を Discord プロフィールのアクティビティに表示します。
settings-desc-discord-status-looks-classic-spotlight-7a4a = Discord ステータスの見た目（クラシック、スポットライト、控えめ）を選んで Discord Rich Presence をカスタマイズします。
settings-desc-the-large-image-on-your-8b1e = Discord ステータスに表示する大きい画像（カテゴリー画像、配信者のプロフィール画像、または StreamNook）を選びます。
settings-desc-the-small-circle-on-your-26f9 = Discord ステータス画像の小さな丸アイコン（プラットフォームロゴ、配信者画像、カテゴリー、なし）を選びます。
settings-desc-your-discord-status-text-first-7dc1 = Discord ステータスの1行目のテキストです。{"{"}streamer{"}"}、{"{"}title{"}"}、{"{"}category{"}"} などのトークンが使えます。
settings-desc-your-discord-status-text-second-4be7 = Discord ステータスの2行目のテキストです。
settings-desc-your-discord-status-while-browsing-dc4f = 配信を探している間の Discord ステータス（ユニークなフレーズ、カスタムテキスト、または非表示）を選びます。
settings-desc-your-own-discord-status-text-2a03 = 配信を探している間に表示する独自の Discord ステータステキストです。
settings-desc-watching-playing-or-listening-on-c786 = Discord ステータスの種別（視聴中、プレイ中、再生中）を選びます。
settings-desc-what-a-servers-member-list-7c19 = Discord サーバーのメンバー一覧で自分の名前の下に表示される内容を選びます。
settings-desc-your-discord-status-timer-time-9d3d = Discord ステータスのタイマー（視聴経過時間、配信経過時間、またはオフ）を選びます。
settings-desc-keep-or-hide-your-discord-eb35 = すべてのウィンドウを閉じてトレイ常駐のみ（バックグラウンドのオートパイロットなど）のときに Discord ステータスを維持するか隠します。
settings-desc-a-button-friends-click-to-4a0d = フレンドがクリックして配信・VOD・クリップを開けるボタンを Discord ステータスに表示します。
settings-desc-the-watch-button-text-94be = 視聴ボタンに表示するラベルテキストです。
settings-desc-the-streamnook-app-button-on-f88a = Discord ステータスに表示する streamnook.app ボタンです。サブスクライバーはオフにできます。
settings-desc-watching-twitch-instead-of-watching-a912 = Discord ステータスにプラットフォームアイコン付きで「StreamNook を視聴中」ではなく「Twitch を視聴中」と表示します（サブスクライバー限定）。
settings-desc-your-discord-status-text-links-724b = Discord ステータスのテキストをクリックするとチャンネルへ飛べるリンクにします。
settings-desc-block-ads-on-streams-you-e7bb = 広告なし特典のない配信で広告をブロックします。インストールしたプラグインのパネルがここに表示されます。
settings-desc-turn-every-notification-on-or-3f3d = すべての通知を一括でオン・オフします。個別の設定は保持されるため、再オン時にそのまま戻ります。旧名称「すべての通知」。
settings-desc-choose-how-to-display-notifications-8cc1 = 通知の表示方法（Dynamic Island、トースト、表示位置、端からの余白、システム通知）を設定します。旧名称「通知方法」。
settings-desc-notifications-appear-in-the-notification-747e = ウィンドウ上部の通知センターに通知を表示します。旧名称「Dynamic Island に表示」。
settings-desc-each-notification-also-pops-up-def4 = 各通知を下で選んだウィンドウ端にも小さなカードとしてポップアップ表示します。旧名称「トーストポップアップを表示」。
settings-desc-click-a-spot-on-the-1fb0 = ミニ画面上の位置をクリックして、トーストを表示する角や端を選びます。旧名称「トーストの表示位置」。
settings-desc-how-far-toasts-sit-from-93d8 = ウィンドウ上下端からトーストまでの余白距離です。増やすとより内側に表示されます。旧名称「端からの距離」。
settings-desc-windows-macos-or-desktop-notifications-7e9e = 他のアプリを使っている間や StreamNook が最小化・トレイ常駐中に、Windows・macOS・デスクトップのシステム通知を送ります。
settings-desc-sends-a-sample-system-notification-1d9a = 見た目を確認するためのサンプルシステム通知を送信します。
settings-desc-pick-which-events-are-worth-0c2d = 通知するイベント（ライブ配信、お気に入り、メンション、ウィスパー、Drops、バッジ、ギフトサブ、報酬、チャンネルポイント、予想、アプリアップデート）を選びます。旧名称「通知タイプ」。
settings-desc-when-a-channel-you-follow-d6ba = フォロー中のチャンネルがライブ配信を開始した瞬間に通知し、クリックで配信を開きます。旧名称「フォロー中のチャンネル」。
settings-desc-turn-live-alerts-off-for-6f06 = フォロー中やお気に入りチャンネルごとにライブ通知をオフにするか、Twitch で通知ベルをオフにしているチャンネルを一括コピーします。
settings-desc-a-twitch-go-live-alert-8d32 = 配信者がフォロワー向けにカスタム開始メッセージを設定している場合、配信タイトルの代わりにその文言を Twitch ライブ開始通知へ表示します。
settings-desc-when-a-channel-you-favorited-7e8b = Twitch でフォローしていなくても、お気に入り登録したチャンネルがライブを開始したときに通知します。旧名称「お気に入りチャンネル」。
settings-desc-when-a-live-favorite-switches-7a49 = ライブ中のお気に入りチャンネルが別カテゴリーへ切り替えたとき、変更前と変更後を通知します（既定はオフ）。
settings-desc-when-someone-mentions-or-replies-0107 = 表示していないチャットでメンションや返信が届いたときに通知し、クリックで該当メッセージを開きます。旧名称「メンションと返信」内の「通知する」。
settings-desc-when-someone-whispers-you-and-6a5d = 誰かからウィスパーが届いたときに通知し、クリックで会話を開きます。旧名称「ウィスパー受信時」。
settings-desc-campaign-progress-and-claimable-rewards-5439 = キャンペーンの進捗と受け取り可能な報酬、および StreamNook が自動で受け取った Drops の確認を通知します。旧名称「受け取った Drops」。
settings-desc-at-startup-streamnook-checks-your-ab26 = 起動時にお気に入りカテゴリーを確認し、新しく獲得できる Drops があるとお知らせします。旧名称「お気に入りカテゴリーの新しい Drops」。
settings-desc-when-a-new-emote-you-d068 = 獲得可能な新しいエモートが登場したときや、進行中のエモートの締切前に通知します。クリックでエモートタブを開きます。
settings-desc-when-a-new-global-badge-5659 = 新しいグローバルバッジが獲得可能になったときに通知します。旧名称「新しいバッジ登場時」。
settings-desc-when-someone-gifts-you-a-9175 = 視聴していないチャンネルも含め、誰かからサブスクギフトを受け取ったときに通知します。
settings-desc-when-twitch-names-a-badge-38f8 = 獲得したバッジや Drop 報酬の名前を Twitch が通知したとき、どの報酬が待機中かを名前付きで知らせます。
settings-desc-bonus-chests-raids-watch-streaks-9160 = ボーナスチェスト、レイド、連続視聴、予想結果の獲得をチャンネルアイコンと独自のポイント名付きで通知します（視聴ポイントはアクションセンターで静かに更新）。旧名称「チャンネルポイント獲得時」。
settings-desc-a-rewards-button-on-the-86f5 = Windows のチャンネルポイント通知にチャンネル報酬を開く「報酬」ボタンと、この設定を開く右クリック項目を追加します。
settings-desc-a-progress-bar-on-the-0300 = Windows のチャンネルポイント通知に、まだポイントが足りない中で一番安い報酬までの進捗バーを表示します。
settings-desc-shows-a-sample-channel-points-5160 = 有効にした追加要素付きのサンプルチャンネルポイント通知を表示します。ポイントは消費されません。
settings-desc-when-a-prediction-opens-on-00d1 = StreamNook がバックグラウンドのときに視聴中チャンネルで予想が始まると、選択肢と受付残り時間付きで通知します。
settings-desc-shows-a-sample-prediction-notification-187c = サンプルの予想通知を表示します。ポイントは賭けられません。
settings-desc-when-you-get-an-emote-cd35 = 開けられるエモートチェストを獲得したとき、数分以内にどの端末にも通知します。クリックでエモートコレクションを開きます。
settings-desc-when-a-new-streamnook-version-eec8 = StreamNook の新バージョンが出たときに通知し、クリックで更新内容を開きます。旧名称「アプリアップデートの準備完了時」。
settings-desc-clicking-the-update-toast-starts-885d = アップデート通知をクリックしたとき、更新ページを開かずにすぐインストールを開始します。
settings-desc-switch-off-single-confirmations-you-8d5f = 不要な確認通知（おかえりなさい、Drop 受け取り、コピー完了、画質変更、配信再起動、再生再開）を個別にオフにできます。エラーは常に表示されます。
settings-desc-the-welcome-back-greeting-toast-0c52 = サインイン状態で StreamNook を起動したときの「おかえりなさい」挨拶トーストです。
settings-desc-the-drop-claimed-notice-toast-47c8 = Drop 報酬が手動または自動で受け取られたときのトースト・Dynamic Island・システム通知です。
settings-desc-the-copied-toast-when-a-6a94 = リンク・エモート・名前をクリップボードにコピーしたときの「コピーしました」トーストです。
settings-desc-the-quality-changed-to-toast-be87 = 配信の画質が切り替わったときの「画質を変更しました」トーストです。
settings-desc-the-stream-restarted-with-new-4e5d = プレーヤー設定の変更で配信が再読み込みされたときの「新しい設定で配信を再起動しました」トーストです。
settings-desc-the-resumed-from-toast-when-9e81 = VOD を前回の続きから再生したときの「続きから再生」トーストです。
settings-desc-configure-notification-sounds-137c = 通知音を設定します。
settings-desc-a-soft-sound-plays-with-c776 = 通知ごとに下で選んだスタイルの控えめな音を鳴らします。旧名称「音を鳴らす」。
settings-desc-every-option-is-soft-and-f9f2 = どれも優しく短い音なので驚かせません。旧名称「再生する音」。
settings-desc-how-loud-the-notification-sound-4cb2 = 通知音の再生音量を調整します。
settings-desc-fires-a-sample-notification-so-b764 = 選択した表示位置・音・スタイルを確認するためのテスト通知を送ります。旧名称「テストを送信」。
settings-desc-everything-that-mentions-or-replies-c4ec = 自分へのメンションや返信をすべて Dynamic Island の通知履歴に保存します。旧名称「メンションと返信」。
settings-desc-your-name-always-counts-as-cfb1 = @ユーザー名 は常にメンション扱いになります。通知や Dynamic Island の履歴に含める追加条件を選びます。
settings-desc-your-login-written-as-a-0b79 = 先頭に @ を付けずにログイン名を書かれた場合もメンションとして扱います。
settings-desc-your-display-name-counts-as-dfe2 = 表示名がログイン名と異なるとき、表示名もメンションとして扱います。
settings-desc-messages-that-match-one-of-888f = ハイライトフレーズに一致したメッセージもメンション扱いにし、通知や通知履歴への保存対象にします。
settings-desc-chats-whose-mentions-never-notify-2cc0 = メンション通知や Dynamic Island 履歴への保存をミュートしているチャット一覧です。ここから解除できます。
settings-desc-streamnooks-server-watches-chat-in-30b5 = StreamNook サーバーがフォロー中チャンネルのチャットから自分へのメンションや返信を監視し、すべての端末で7日間同期します。
settings-desc-about-notifications-and-how-to-55f9 = 通知機能の概要と使い方について確認します。
settings-desc-automations-on-off-or-in-091f = オートメーションのオン・オフ・テストモードを切り替えます。自分のアカウントで自動返信・通知・モデレーション（離席返信、初見歓迎、レイド／サブスクお礼、バッジ告知）を実行し、テストモードでは送信せず履歴に記録します。
settings-desc-set-or-clear-away-on-7113 = この端末の離席状態を設定・解除します（/afk・/back と同じ）。離席中のみ反応するルールで使われます。
settings-desc-the-most-messages-your-rules-aa6e = すべての端末を通じてルールが1分間に送信できる最大メッセージ数です。
settings-desc-rules-may-post-in-chats-c029 = 自分のチャンネル以外のチャットにもルールから投稿できるようにします（各間隔ごとにチャットあたり最大1回）。
settings-desc-how-long-rules-wait-between-09c8 = 自分のチャンネル以外のチャットでルールが連続送信する間の待機時間です。
settings-desc-a-line-only-you-see-9076 = ルールが動作したとき（またはテストモードで動作対象になったとき）に、自分だけに表示されるチャット行です。
settings-desc-the-most-new-people-your-de5b = 全デバイス合計で、ルールが1日に初めてウィスパーを送れる相手の上限人数です。
settings-desc-the-name-your-other-devices-b10e = この端末が先に応答したときに他の端末へ表示されるデバイス名です。
settings-desc-your-rules-when-something-happens-e3f8 = チャットでの出来事に応じて条件を確認し、返信・投稿・通知するルールを管理します。新規作成やテンプレート（離席返信、初見歓迎、レイド／サブスクお礼、バッジ告知）から始められます。
settings-desc-your-reminders-in-one-list-2f24 = すべてのリマインダーを個別のスイッチ付きで一覧管理します。ルールへ変換すると条件指定・テストモード・履歴が使えます。
settings-desc-what-your-rules-did-would-37c9 = ルールが実行・テスト実行・スキップした履歴を確認します。サンプルのメッセージや送信者・イベントで動作を事前テストできます。
settings-desc-manage-cached-emotes-and-badges-c162 = キャッシュ済みのエモートとバッジを管理します。
settings-desc-stores-a-copy-on-this-1600 = 初回ダウンロード後に端末へコピーを保存し、次回からチャンネルをほぼ瞬時に読み込みます。オフにすると毎回再取得します。旧名称「ディスクからエモートとバッジを読み込む」。
settings-desc-anything-older-than-this-is-a6e3 = この日数を超えたデータは次回使用時に再取得され、新しいエモートやバッジが自動で反映されます。旧名称「指定日数後に保存データを更新」。
settings-desc-view-cache-info-shows-a-2844 = 「キャッシュ情報」で保存件数を確認し、「フォルダを開く」で実ファイルを表示、「キャッシュを消去」で保存済みエモートとバッジをすべて削除して再取得します。旧名称「保存内容を確認または消去」。
settings-desc-download-every-emote-from-all-da0e = フォロー中の全チャンネルのエモートを事前にダウンロードし、エモートメニューを瞬時に開けるようにします（重複除外・キャッシュ済みはスキップ）。旧名称「エモート先読み」。
settings-desc-scan-your-follows-to-see-bed2 = フォロー中チャンネルをスキャンして未取得のエモート数と必要容量を確認し、他の作業中にバックグラウンドでダウンロードします。旧名称「フォロー中の全チャンネルのエモートをダウンロード」。
settings-desc-keyboard-controls-for-the-command-d341 = コマンドパレットのキーボード操作（Ctrl+K、矢印キー、Enter、Esc、Home、End）を確認します。
settings-desc-overview-of-palette-sections-and-f848 = コマンドパレットの各セクションとアクション（クイック操作、視聴中配信、共有、設定、カテゴリー、スニペット）の概要です。旧名称「パレットに含まれる項目」。
settings-desc-every-settings-tab-and-section-4967 = すべての設定タブとセクションを検索できます。「広告ブロック」と入力すると、連携の広告ブロック設定へ直接移動します。
settings-desc-live-and-offline-twitch-channels-63eb = 入力した内容に一致する Twitch のライブ中とオフラインのチャンネルです。2 文字以上入力すると結果が表示されます。
settings-desc-star-the-snippets-you-use-2ecd = よく使うスニペットにスターを付け、素早く呼び出せるエイリアス設定や独自コピペの追加ができます。
settings-desc-app-wide-keyboard-shortcuts-available-2808 = アプリ全体でいつでも使えるキーボードショートカットを確認・カスタマイズします。
settings-desc-keyboard-shortcuts-to-jump-between-5e40 = StreamNook の主要画面間を素早く移動するキーボードショートカットです。
settings-desc-keyboard-shortcuts-active-while-a-adab = 配信や VOD の再生中に使えるキーボードショートカット（再生・一時停止・ミュート・フルスクリーン・音量）です。
settings-desc-keyboard-shortcuts-for-channels-you-2d3f = モデレート中のチャンネル用キーボードショートカットです。J／K でメッセージを選んで操作できます。
settings-desc-keyboard-shortcuts-for-the-chat-33df = チャット入力欄で使うキーボードショートカットです。
settings-desc-keyboard-shortcuts-for-multichat-windows-9ae0 = MultiChat ウィンドウ用のキーボードショートカットです。
settings-desc-join-the-streamnook-community-for-ec2f = ヘルプ、機能リクエスト、最新情報、他ユーザーとの交流のために StreamNook コミュニティへ参加しましょう。
settings-desc-open-the-streamnook-community-discord-a26b = StreamNook コミュニティの Discord 招待リンクを開きます。
settings-desc-records-connection-playback-and-chat-d014 = 接続・再生・チャットの動作をこの端末の streamnook.log に記録し、後から不具合原因を追跡できるようにします。旧名称「バグ報告用の詳細ログを保存」。
settings-desc-opens-the-folder-that-holds-5928 = バグ報告に添付できるよう streamnook.log があるフォルダを開きます。旧名称「ログファイルを探す」。
settings-desc-counts-how-long-you-watch-e86c = プロフィール統計や実績解放のために各チャンネルの視聴時間と使用エモートを集計します（累計とイベント報酬用の1日分ログのみ保存。サインアウト中は計測しません）。
settings-desc-counts-the-messages-you-send-ba0d = プロフィール統計のために送信メッセージ数・視聴配信数・獲得チャンネルポイント数を集計します（数値のみ。プロフィール統計は公開されます）。
settings-desc-records-which-build-you-are-098a = 使用中のビルド番号、OS、最終起動日時、アップデーターの動作状況を記録し、更新が止まったクライアントを把握できるようにします。
settings-desc-records-which-other-platforms-you-37bb = 再インストール後も引き継げるように、連携済みの他プラットフォームを記録します。
settings-desc-with-device-sync-on-keeps-86fb = デバイス同期がオンのとき、開いた VOD の再生位置を90日間保存し、他の端末の「視聴を続ける」に引き継ぎます（自分で開いた VOD のみ対象）。
settings-desc-with-mentions-while-youre-away-16d5 = 「離席中のメンション」がオンのとき、StreamNook サーバーがフォロー中チャンネルからメンションと返信を7日間保持し、各端末の既読・消去状態も共有して同じ受信箱を表示します。
settings-desc-chat-is-translated-on-this-af19 = チャット翻訳はこの端末内で完結するため、チャット内容が外部へ送信されることはありません。StreamNook サーバーから言語ファイルのみをダウンロードします。
settings-desc-opens-streamnook-app-privacy-everything-2789 = streamnook.app/privacy を開き、StreamNook が保存するデータ、閲覧範囲、削除手順を確認できます。
settings-desc-export-your-settings-to-a-7602 = 設定をファイルに書き出すか、リセット・再インストール・PC 乗り換え後に保存済みバックアップから復元します。旧名称「バックアップと復元」。
settings-desc-writes-a-copy-of-your-2dca = 設定ファイルのコピーを USB ドライブやクラウド同期フォルダなど好きな場所へ書き出します。旧名称「バックアップを保存」。
settings-desc-pick-a-backup-file-and-1c88 = バックアップファイルを選ぶと StreamNook が設定を読み込んで再読み込みし、すべて反映します。旧名称「バックアップから復元」。
settings-desc-the-folder-on-this-device-3c76 = 設定ファイルが保存されているこの端末上のフォルダです。旧名称「設定ファイルの保存場所」。
settings-desc-time-between-lines-for-spam-1612 = /spam と /pyramid の送信間隔（10ms〜5秒、既定1秒）です。自分の権限で Twitch が許可する速度を超えると発言が弾かれます。
settings-desc-adds-invisible-characters-to-a-7cae = 繰り返す /spam の行に不可視文字を混ぜ、Twitch の重複フィルターで弾かれないようにします。

# Rust lane S01: chat commands, slash commands, AutoMod queue, charity, chat burst, outage, preview

# commands/chat.rs
rs-chat-settings-unavailable = 設定を読み込めません
rs-chat-provider-not-available = プロバイダー「{ $provider }」はまだ利用できません
rs-chat-provider-unavailable = プロバイダーを利用できません
rs-chat-slow-mode-wait = スローモード：あと{ $seconds }秒後に送信できます。
rs-chat-pin-unknown-channel = 送信しましたが固定できませんでした：チャンネルが不明です
rs-chat-pin-missing-message-id = 送信しましたが固定できませんでした：Twitch からメッセージ ID が返されませんでした
rs-chat-pin-failed = 送信しましたが固定できませんでした：{ $error }
rs-chat-no-channels = チャンネルが指定されていません

# commands/chat_burst.rs
rs-chat-burst-settings-unavailable = 設定を読み込めません
rs-chat-burst-unknown-command = 不明なコマンドです
rs-chat-burst-open-channel-first = 先に Twitch チャンネルのチャットを開いてください
rs-chat-burst-nothing-running = ここでは何も実行されていません
rs-chat-burst-sign-in-first = 先に Twitch にサインインしてください（{ $error }）

# commands/chat_identity.rs
rs-chat-identity-graphql-error = GraphQL エラー
rs-chat-identity-unexpected-response = GQL 応答の形式が予期しないものでした
rs-chat-identity-request-failed = リクエストに失敗しました：{ $error }
rs-chat-identity-read-failed = 応答の読み取りに失敗しました：{ $error }
rs-chat-identity-parse-failed = 応答の解析に失敗しました：{ $error }
rs-chat-identity-not-authenticated = Twitch アカウントを読み込めませんでした。サインインしていない可能性があります
rs-chat-identity-channel-not-found = チャンネル「{ $channel }」が見つかりません
rs-chat-identity-channel-required = チャンネル名が必要です
rs-chat-identity-channel-id-required = チャンネル ID が必要です
rs-chat-identity-authority-badge-required = ロールバッジセット ID が必要です
rs-chat-identity-http-error = Twitch が HTTP { $code } を返しました
rs-chat-identity-network-error = ネットワークエラー：{ $error }
rs-chat-identity-invalid-url = 無効な URL です：{ $error }
rs-chat-identity-invalid-profile = 無効な Web プロファイルです：{ $error }
rs-chat-identity-window-failed = ウィンドウの作成に失敗しました：{ $error }

# commands/slash_backend.rs
rs-slash-backend-sign-in-to-send = メッセージを送るには Twitch にサインインしてください
rs-slash-backend-no-channel = { $channel } という Twitch チャンネルは存在しません
rs-slash-backend-emotes-not-ready = エモートの準備ができていません
rs-slash-backend-commercial-length = CM の長さは 30〜180 秒にしてください
rs-slash-backend-settings-unavailable = 設定を読み込めません
rs-slash-backend-unknown-command = 不明なコマンドです：{ $command }

# commands/slash_commands.rs
rs-slash-commands-invalid-channel-name = 「{ $name }」は有効な Twitch チャンネル名ではありません
rs-slash-commands-invalid-user-name = 「{ $name }」は有効な Twitch ユーザー名ではありません
rs-slash-commands-invalid-role-list = 「{ $role }」はロール一覧ではありません
rs-slash-commands-no-channel-open = チャンネルが開かれていません
rs-slash-commands-followed-load-failed = フォロー中のチャンネルを読み込めませんでした：{ $error }
rs-slash-commands-no-user = { $user } という Twitch ユーザーは存在しません
rs-slash-commands-lead-mod-added = { $name } をリードモデレーターにしました。
rs-slash-commands-lead-mod-removed = { $name } のリードモデレーターを解除しました。
rs-slash-commands-editor-added = { $user } をチャンネルのエディターに追加しました。
rs-slash-commands-editor-removed = { $user } をチャンネルのエディターから外しました。
rs-slash-commands-no-poll = このチャンネルでは投票が行われていません
rs-slash-commands-poll-already-voted = この投票ではすでに「{ $choice }」に投票済みです。
rs-slash-commands-poll-already-voted-any = この投票にはすでに投票済みです。
rs-slash-commands-poll-voted = 「{ $choice }」に投票しました。
rs-slash-commands-delete-usage = 使い方：/delete <メッセージ ID または @ユーザー>
rs-slash-commands-no-recent-message = このチャットに { $user } の最近のメッセージがありません
rs-slash-commands-deleted-user-message = { $user } の最新メッセージを削除しました。
rs-slash-commands-message-deleted = メッセージを削除しました。
rs-slash-commands-no-messages-yet = このチャットには { $user } のメッセージがまだありません。
rs-slash-commands-recent-header = { $count ->
   *[other] ここでの { $user } の直近 { $count } 件のメッセージ：
}
rs-slash-commands-automod-not-waiting = そのメッセージはここで審査待ちではありません
rs-slash-commands-automod-none-waiting = ここで審査待ちのメッセージはありません
rs-slash-commands-automod-allowed = { $user } のメッセージを許可しました：「{ $message }」
rs-slash-commands-automod-denied = { $user } のメッセージを拒否しました：「{ $message }」
rs-slash-commands-open-files-ios = ファイルを開く機能は iPhone では利用できません
rs-slash-commands-open-failed = { $path } を開けませんでした：{ $error }
rs-slash-commands-no-highlights = ハイライトがまだありません。/addstreamhighlight で追加してください
rs-slash-commands-exporttext-usage = 使い方：/exporttext <ファイル名> <テキスト>
rs-slash-commands-export-not-found = エクスポートフォルダーに { $file } が見つかりません
rs-slash-commands-show-export-failed = { $path } を表示できませんでした：{ $error }
rs-slash-commands-streamlink-desktop-only = Streamlink はデスクトップ専用プログラムです
rs-slash-commands-streamlink-bad-quality = 画質は best、720p60、audio_only のように指定してください
rs-slash-commands-streamlink-missing = Streamlink がインストールされていないか、PATH に通っていません。streamlink.github.io から入手できます
rs-slash-commands-streamlink-start-failed = Streamlink を起動できませんでした：{ $error }
rs-slash-commands-streamlink-opening = { $channel }（{ $quality }）を Streamlink で開いています。
rs-slash-commands-fakemsg-dev-only = /fakemsg は開発ビルドでのみ使用できます
rs-slash-commands-fakemsg-usage = 使い方：/fakemsg <IRC PRIVMSG 1行>
rs-slash-commands-fakemsg-invalid = その行は Twitch のチャットメッセージ形式（タグ付き PRIVMSG）ではありません
rs-slash-commands-proc-desktop-only = /proc はデスクトップアプリでのみ実行できます
rs-slash-commands-proc-usage = 使い方：/proc <プログラム> [引数]
rs-slash-commands-proc-confirm = チャットコマンドがこのコンピューターで次のプログラムを実行しようとしています：{"\u000A\u000A"}{ $command }{"\u000A\u000A"}自分で入力し、信頼できる場合のみ実行してください。
rs-slash-commands-proc-title = プログラムを実行しますか？
rs-slash-commands-proc-run = 実行
rs-slash-commands-proc-canceled = キャンセルしました
rs-slash-commands-proc-start-failed = { $program } を起動できませんでした：{ $error }
rs-slash-commands-proc-started = { $program } を起動しました（プロセス { $pid }）。

# services/automod_queue.rs
rs-automod-queue-cat-swearing = 暴言・汚い言葉
rs-automod-queue-cat-sex-terms = 性的な表現
rs-automod-queue-cat-aggression = 攻撃的表現
rs-automod-queue-cat-disability = 障がいに関する表現
rs-automod-queue-cat-race-religion = 人種・宗教・民族
rs-automod-queue-cat-misogyny = 女性蔑視
rs-automod-queue-cat-sexuality-gender = 性的指向・性別・ジェンダー
rs-automod-queue-cat-bullying = いじめ
rs-automod-queue-held-blocked-terms = { $count ->
   *[other] 保留：ブロック用語 { $terms }
}
rs-automod-queue-held-blocked-term = 保留：ブロック用語
rs-automod-queue-held-blocked-link = 保留：ブロックリンク
rs-automod-queue-held-category-level = AutoMod が保留中 · { $category }（レベル { $level }）
rs-automod-queue-held-category = AutoMod が保留中 · { $category }
rs-automod-queue-held = AutoMod が保留中
rs-automod-queue-allowed = { $user } の保留メッセージを許可しました
rs-automod-queue-denied = { $user } の保留メッセージを拒否しました
rs-automod-queue-expired = { $user } の保留メッセージは期限切れになりました

# services/charity.rs
rs-charity-raised-of-goal = { $raised } / 目標 { $goal }
rs-charity-raised = { $raised } 募金済み

# services/chat_burst.rs
rs-chat-burst-spam-usage = 使い方：/spam <回数> <メッセージ> [--delay <ms>]、または /spam stop
rs-chat-burst-pyramid-usage = 使い方：/pyramid <高さ> <単語> [--delay <ms>]、または /pyramid stop
rs-chat-burst-not-a-number = 「{ $value }」は数値ではありません。{ $usage }
rs-chat-burst-delay-invalid = --delay にはミリ秒を指定します（例：--delay 250、指定値：「{ $value }」）
rs-chat-burst-delay-range = --delay は { $min }〜{ $max } ms の範囲で指定してください
rs-chat-burst-no-command-prefix = メッセージの先頭に / や . は使えません（チャットコマンドとして実行されます）
rs-chat-burst-no-line-breaks = メッセージに改行は含められません
rs-chat-burst-spam-count-range = /spam で送れるのは 1〜{ $max } 件です
rs-chat-burst-message-too-long = このメッセージは { $length } 文字です。Twitch の上限は { $max } 文字です
rs-chat-burst-message-too-long-vary = このメッセージは { $length } 文字です。Twitch の上限は { $max } 文字で、「繰り返しメッセージに変化を付ける」に { $reserve } 文字使うため、ここでは最大 { $room } 文字です
rs-chat-burst-pyramid-height-range = /pyramid の高さは 2〜{ $max } です
rs-chat-burst-pyramid-one-word = /pyramid には単語またはエモートを 1 つ指定します（例：/pyramid 5 Kappa）
rs-chat-burst-pyramid-too-wide = 高さ { $height } では最も長い行が { $widest } 文字になり、Twitch の上限 { $room } 文字を超えます。収まる最大は高さ { $tallest } です
rs-chat-burst-pyramid-word-too-long = 「{ $word }」は長すぎて積めません：2 つ並べると { $room } 文字を超えます
rs-chat-burst-dropped-by-twitch = Twitch により破棄
rs-chat-burst-rate-limited = レート制限
rs-chat-burst-spam-running = スパム { $count }
rs-chat-burst-pyramid-running = ピラミッド { $count }
rs-chat-burst-spam-done = スパム完了、{ $count }
rs-chat-burst-pyramid-done = ピラミッド完了、{ $count }
rs-chat-burst-spam-stopped = スパムを { $count } で停止
rs-chat-burst-pyramid-stopped = ピラミッドを { $count } で停止
rs-chat-burst-stopped-cannot-post = 停止しました：Twitch によりここでは発言できません（{ $reason }）
rs-chat-burst-stopped-dropping = 停止しました：Twitch がメッセージを破棄しています（スローモードやレート制限の可能性があります）。直前の理由：{ $reason }
rs-chat-burst-already-running-spam = ここではすでにスパムが実行中です（{ $sent }/{ $total }）。/spam stop で停止できます
rs-chat-burst-already-running-pyramid = ここではすでにピラミッドが実行中です（{ $sent }/{ $total }）。/pyramid stop で停止できます
rs-chat-burst-stopped-account-changed = 停止しました：送信元の Twitch アカウントが切り替えられたか、サインアウトされました
rs-chat-burst-started-spam = { $total ->
   *[other] スパムを開始しました：{ $total } 件を { $delay } ms 間隔で送信します。/spam stop で停止できます
}
rs-chat-burst-started-pyramid = { $total ->
   *[other] ピラミッドを開始しました：{ $total } 件を { $delay } ms 間隔で送信します。/pyramid stop で停止できます
}
rs-chat-burst-stopping-spam = スパムを { $sent }/{ $total } で停止しています
rs-chat-burst-stopping-pyramid = ピラミッドを { $sent }/{ $total } で停止しています

# services/chat_outage.rs
rs-chat-outage-lost = チャット接続が切れました。再接続しています...

# services/chat_preview.rs
rs-chat-preview-mention = @{ $user } 設定どうしてるの ICANT
rs-chat-preview-streamer-hello = @{ $channel } 水分補給してね
rs-chat-preview-reply = @{ $user } めっちゃ見やすい、好き
rs-chat-preview-you-look = チャットではこんな感じに見えるよ
rs-chat-preview-first-msg = こんにちは！初めてライブで見れた HeyGuys
rs-chat-preview-resub-msg = また宝箱全部スルーしてる NotLikeThis
rs-chat-preview-sub-plan-name = チャンネルサブスク
rs-chat-preview-resub-system = { $user } がティア1でサブスクしました。通算{ $months }か月目のサブスクです！
rs-chat-preview-cheer-msg = Cheer100 クラッチ税
rs-chat-preview-raid-system = { $user } から { $count } 人のレイドが到着しました！
rs-chat-preview-mystery-gift-system = { $user } がコミュニティにティア1のサブスクを { $count } 件ギフトしています！
rs-chat-preview-sub-gift-system = { $giver } が { $recipient } にティア1のサブスクをギフトしました！
rs-chat-preview-highlighted-msg = 今度こそ気づいてほしい
rs-chat-preview-announcement-msg = フォロワー500人記念プレゼント企画やるよ、お楽しみに
rs-chat-preview-streak-msg = 毎晩来てるわｗ
rs-chat-preview-streak-system = { $user } が今月 { $count } 配信連続で視聴し、連続視聴ストリークを達成しました！
rs-chat-preview-streamer-msg = よし今回いける気がする
rs-chat-preview-mod-msg = 仲良くしようね CoolCat
rs-chat-preview-final-boss = みんなこれラスボス？
rs-chat-preview-earned-this = これは文句なし SeemsGood
rs-chat-preview-action-popcorn = ポップコーンをおかわりした
rs-chat-preview-locked-in = 完全にゾーン入ってる
rs-chat-preview-link-app = アプリはここ streamnook.app
rs-chat-preview-link-video = この編集 https://www.youtube.com/watch?v=dQw4w9WgXcQ
rs-chat-preview-emote-kappa = うそでしょ Kappa
rs-chat-preview-emote-lul = あのオチ LUL マジで今までで一番おもしろいランだった
rs-chat-preview-emote-sadge = 心臓もたない Sadge
rs-chat-preview-emoji-msg = 向こう側からおはよう 👋🔥
rs-chat-preview-giant-emote = やったあああ CoolCat
rs-chat-preview-bot-drops = Drops 開催中です。確認するには !drops と入力してください
rs-chat-preview-shared-msg = 別のチャンネルから来たよ HeyGuys
rs-chat-preview-deleted-first = 1コメ
rs-chat-preview-timeout-spam = スパム スパム スパム
rs-chat-preview-phrase-match = あれ今 { $phrase } って言った？
rs-chat-preview-highlight-user = また来たよ HeyGuys
rs-chat-preview-highlight-badge = おつかれさま gg
rs-chat-preview-pinned-msg = フォロワー500人記念プレゼント企画！ルールと時間： streamnook.app
rs-chat-preview-poll-title = 次のボスはどれ？
rs-chat-preview-poll-choice-1 = マレニア
rs-chat-preview-poll-choice-2 = ラダーン
rs-chat-preview-poll-choice-3 = モーグ

# Rust services S02 (chat, rules, warnings, chatter card, clips, emotes, hype trains, mentions)

rs-chat-restriction-banned = このチャットから BAN されています
rs-chat-restriction-timed-out = このチャットでタイムアウト中です

rs-chat-row-view-badge-vip = VIP
rs-chat-row-view-badge-moderator = モデレーター
rs-chat-row-view-badge-og = OG
rs-chat-row-view-badge-sub-gifter = サブスクギフター

rs-chat-rules-stamp-raid = レイド
rs-chat-rules-stamp-returning = 久しぶりの視聴者
rs-chat-rules-stamp-first-time = チャット初メッセージ
rs-chat-rules-stamp-self = あなた
rs-chat-rules-unsupported-vars = StreamNook で確認できない項目: { $vars }
rs-chat-rules-filter-unterminated-string = 文字列リテラルが閉じられていません
rs-chat-rules-filter-unexpected-char = 予期しない文字「{ $char }」
rs-chat-rules-filter-bad-regex = 無効な正規表現: { $error }
rs-chat-rules-filter-match-needs-regex = match には文字列リテラルの正規表現が必要です
rs-chat-rules-filter-needs-lhs = 「{ $op }」の左側に値が必要です
rs-chat-rules-filter-unknown-var = 不明な変数「{ $name }」
rs-chat-rules-filter-expected-rparen = ')' が必要です
rs-chat-rules-filter-expected-list-sep = リスト内に ',' または '{"}"}' が必要です
rs-chat-rules-filter-unexpected-token = 予期しないトークン { $token }
rs-chat-rules-filter-unexpected-eof = 式が途中で終わっています
rs-chat-rules-filter-empty = フィルターが空です
rs-chat-rules-filter-unexpected-trailing = 末尾に予期しないトークン { $token } があります

rs-chat-send-limiter-subs-only = サブスクライバー限定モードのため、このメッセージは送信できません
rs-chat-send-limiter-emote-only = エモート限定モードのため、テキストメッセージは送信できません
rs-chat-send-limiter-duplicate = Twitch では同じメッセージを連続送信できません。少し変えてお試しください
rs-chat-send-limiter-too-long = { $seconds ->
   *[other] Twitch の送信制限により、あと { $seconds } 秒間送信できません。少し待ってからお試しください
}
rs-chat-send-limiter-empty-channel = 送信先のチャンネルがありません
rs-chat-send-limiter-share-full = { $seconds ->
   *[other] オートメーションの送信枠が { $seconds } 秒間いっぱいです
}
rs-chat-send-limiter-nothing-to-send = 送信する内容がありません
rs-chat-send-limiter-no-channel = { $login } という Twitch チャンネルは見つかりません

rs-chat-service-unauthorized-401 = Twitch にサインインを拒否されました (401)
rs-chat-service-linked-failed = このアカウントから送信できませんでした: { $error }
rs-chat-service-not-accepted = Twitch にメッセージが拒否されました
rs-chat-service-sign-in-to-send = メッセージを送るには Twitch にサインインしてください
rs-chat-service-unreachable = Twitch に接続できませんでした ({ $error })
rs-chat-service-slash-main-only = スラッシュコマンドはメインアカウントからのみ送信できます。

rs-chat-translate-lang-ka = ジョージア語
rs-chat-translate-lang-hy = アルメニア語
rs-chat-translate-lang-am = アムハラ語
rs-chat-translate-lang-km = クメール語
rs-chat-translate-lang-lo = ラオ語
rs-chat-translate-lang-my = ビルマ語
rs-chat-translate-lang-si = シンハラ語
rs-chat-translate-lang-pa = パンジャブ語
rs-chat-translate-no-folder = 言語データを保存するフォルダーがありません。

rs-chat-warning-detail-reason-rules = 「{ $reason }」（ルール: { $rules }）。確認すると再びチャットできます。
rs-chat-warning-detail-reason = 「{ $reason }」。確認すると再びチャットできます。
rs-chat-warning-detail-rules = ルール: { $rules }。確認すると再びチャットできます。
rs-chat-warning-detail-plain = 確認すると再びチャットできます。
rs-chat-warning-title = モデレーターから警告を受けました
rs-chat-warning-action = 確認
rs-chat-warning-prompt = 警告を確認するとチャットできます
rs-chat-warning-short = 警告
rs-chat-warning-sign-in = 警告を確認するには Twitch にサインインしてください
rs-chat-warning-ack-changed = Twitch の警告確認方法が変更されました。当面は twitch.tv で確認してください
rs-chat-warning-ack-rejected-msg = Twitch に確認が受け付けられませんでした: { $message }
rs-chat-warning-ack-rejected-code = Twitch に確認が受け付けられませんでした ({ $code })

rs-chatter-card-purge = メッセージを削除
rs-chatter-card-timeout-for = { $length } のタイムアウト
rs-chatter-card-ban = BAN
rs-chatter-card-warn-spoken = 警告: 確認するまでチャットできなくなります
rs-chatter-card-unban = BAN 解除
rs-chatter-card-lift-timeout = タイムアウト解除
rs-chatter-card-warn = 警告
rs-chatter-card-length-invalid = その長さはすでに4つの中に含まれているか、範囲外です（1秒〜14日）。

rs-clip-session-reauth = クリップを作るには Twitch に再サインインしてください。
rs-clip-session-offline = クリップはライブ配信中のみ作成できます。
rs-clip-session-throttled = 現在 Twitch でクリップの作成が制限されています。1分ほど待って再試行してください。
rs-clip-session-network = StreamNook が Twitch に接続できませんでした。通信環境を確認して再試行してください。
rs-clip-session-unknown-timeout = Twitch からの応答がタイムアウトしました。クリップがすでに Twitch のクリップページに作成されている可能性があるため、やり直す前に確認してください。
rs-clip-session-unknown-dropped = クリップの作成中に接続が切れました。すでに Twitch のクリップページに作成されている可能性があるため、やり直す前に確認してください。
rs-clip-session-early-live = この配信は始まったばかりです。30秒待ってからクリップしてください。
rs-clip-session-early-vod = まず動画を30秒以上再生してください。
rs-clip-session-no-start = Twitch から配信開始時刻を取得できませんでした。少し待って再試行してください。
rs-clip-session-short = クリップに十分な映像が Twitch から届きませんでした。少し待って再試行してください。
rs-clip-session-raw-media-gone = このクリップの録画データの期限が切れました。最初から作り直してください。
rs-clip-session-not-twitch = クリップは Twitch チャンネルでのみ利用できます。
rs-clip-session-no-stream = クリップするにはライブ配信か動画を再生してください。
rs-clip-session-loading = 動画をまだ読み込んでいます。少し待って再試行してください。
rs-clip-session-other-account = アカウントが切り替わりました。クリップエディターを開き直してください。
rs-clip-session-other = Twitch でクリップを作成できませんでした。再試行してください。
rs-clip-session-stale = このクリップエディターは閉じられました。もう一度開いてください。
rs-clip-session-no-title = クリップを作成するにはタイトルを入力してください。

rs-collaboration-watching-together = { $viewers ->
   *[other] { $others } と一緒に { $count } 人が視聴中
}
rs-collaboration-streaming-together = 一緒に配信中
rs-collaboration-viewers = { $viewers ->
   *[other] { $count } 人が視聴中
}
rs-collaboration-list-and = { $first }、{ $last }

rs-count-text-no-live-streams = ライブ配信はありません
rs-count-text-viewers = { $count ->
   *[other] 視聴者 { $shown } 人
}

rs-dock-pad-lock-mod-or-editor = このチャンネルのモデレーターまたはエディター権限が必要です

rs-emote-match-chatter = チャット参加者
rs-emote-match-7tv-personal-replaces = 7TV パーソナル（チャンネルを上書き）
rs-emote-match-personal-replaces = パーソナル（チャンネルを上書き）
rs-emote-match-channel-sub = チャンネルサブスク
rs-emote-match-sub = サブスク
rs-emote-match-follower = フォロワー
rs-emote-match-bits = ビッツ
rs-emote-match-channel-points = チャンネルポイント
rs-emote-match-hype-train = ハイプトレイン
rs-emote-match-prime = プライム
rs-emote-match-turbo = Turbo
rs-emote-match-reward = 報酬
rs-emote-match-channel = チャンネル
rs-emote-match-provider-global = { $provider } グローバル
rs-emote-match-7tv-personal = 7TV パーソナル
rs-emote-match-kick-emoji = Kick 絵文字
rs-emote-match-emoji = 絵文字
rs-emote-match-global = グローバル
rs-emote-match-personal = パーソナル
rs-emote-match-group-favorites = お気に入り
rs-emote-match-group-this-channel = このチャンネル

rs-emote-prefetch-7tv-unavailable = 現在 7TV API に接続できないため、7TV エモートをスキャンできません。集計は不完全になります。7TV が復旧したら再スキャンしてください。
rs-emote-prefetch-7tv-errored = スキャン中に 7TV API でエラーが発生したため、一部の 7TV エモートが抜けている可能性があります。7TV が安定したら再スキャンしてください。
rs-emote-prefetch-storage-error = エモートを端末に保存できませんでした。空き容量とストレージ権限を確認してください。
rs-emote-prefetch-network-error = エモートサーバーに接続できませんでした。通信環境を確認して再試行してください。

rs-hype-train-name-regular = ハイプトレイン
rs-hype-train-name-heist = ハイストトレイン
rs-hype-train-name-golden-kappa = ゴールデンカッパトレイン
rs-hype-train-name-treasure = トレジャートレイン
rs-hype-train-name-mythic = ミシックトレイン
rs-hype-train-name-community = コミュニティトレイン
rs-hype-train-name-pinata = ピニャータトレイン
rs-hype-train-name-promo = ボーナスラウンド
rs-hype-train-name-shared-regular = シェアハイプトレイン
rs-hype-train-name-shared-heist = シェアハイストトレイン
rs-hype-train-name-shared-golden-kappa = シェアゴールデンカッパトレイン
rs-hype-train-name-shared-treasure = シェアトレジャートレイン
rs-hype-train-name-shared-mythic = シェアミシックトレイン
rs-hype-train-name-shared-community = シェアコミュニティトレイン
rs-hype-train-name-shared-pinata = シェアピニャータトレイン
rs-hype-train-name-shared-promo = シェアボーナスラウンド
rs-hype-train-short-heist = ハイスト
rs-hype-train-short-golden = ゴールデン
rs-hype-train-short-treasure = トレジャー
rs-hype-train-short-mythic = ミシック
rs-hype-train-short-community = コミュニティ
rs-hype-train-short-pinata = ピニャータ
rs-hype-train-short-promo = ボーナス
rs-hype-train-bar-golden-kappa = ゴールデンカッパ
rs-hype-train-bar-shared-golden-kappa = シェアゴールデンカッパ
rs-hype-train-bar-short-shared-regular = シェア
rs-hype-train-bar-short-shared-heist = シェア・ハイスト
rs-hype-train-bar-short-shared-treasure = シェア・トレジャー
rs-hype-train-bar-short-shared-mythic = シェア・ミシック
rs-hype-train-bar-short-shared-community = シェア・コミュニティ
rs-hype-train-bar-short-shared-pinata = シェア・ピニャータ
rs-hype-train-bar-short-shared-promo = シェア・ボーナス
rs-hype-train-treasure-words = L{ $level } からギフト -{ $percent }%
rs-hype-train-treasure-short = L{ $level } で -{ $percent }%
rs-hype-train-heist-kickoff = ハイスト開始！

bonus-round-toggle-expand = ギフトサブレベルの報酬を表示
bonus-round-toggle-collapse = ギフトサブレベルの報酬を隠す
bonus-round-pill-unlocked = 獲得済み
bonus-round-pill-gift-to-unlock = ギフト1件で Lv.1-{ $level } 解放
bonus-round-pill-gift-one = ギフト1件贈る
bonus-round-rule-eligible = 条件達成済み：以下の解放済み報酬をすべて獲得できます。
bonus-round-rule-gift = このチャンネルでコミュニティギフトサブを1件以上贈ると、現在のレベルまでの報酬をすべて解放できます。
bonus-round-discount = ギフトサブ { $percent }% オフ
bonus-round-gifts-to-next = レベル { $next } まであと { $count } 件
bonus-round-level-short = Lv.{ $level }
bonus-round-status-locked = レベル { $level }
bonus-round-top-gifters = トップギフター
bonus-round-gift-cta = Twitch でサブを贈る
bonus-round-rules-link = ボーナスラウンドのルール
bonus-round-activity-level = ボーナスラウンド · レベル { $level }

rs-irc-service-sign-in-to-send = チャットに送信するには Twitch にサインインしてください。
rs-irc-service-no-active-connection = 有効なチャット接続がありません
rs-irc-service-not-established = IRC 接続が確立されていません
rs-irc-service-not-connected = チャットに接続されていません

rs-live-poll-playing = { $game } をプレイ中
rs-live-poll-is-live = { $name } がライブ配信中

rs-membership-gifts-month-1 = 1月
rs-membership-gifts-month-2 = 2月
rs-membership-gifts-month-3 = 3月
rs-membership-gifts-month-4 = 4月
rs-membership-gifts-month-5 = 5月
rs-membership-gifts-month-6 = 6月
rs-membership-gifts-month-7 = 7月
rs-membership-gifts-month-8 = 8月
rs-membership-gifts-month-9 = 9月
rs-membership-gifts-month-10 = 10月
rs-membership-gifts-month-11 = 11月
rs-membership-gifts-month-12 = 12月
rs-membership-gifts-date = { $year }年{ $month }{ $day }日
rs-membership-gifts-permanent = StreamNook メンバーシップが贈られました。有効期限はありません。
rs-membership-gifts-months-billing-paused = { $months ->
   *[other] StreamNook メンバーシップ（{ $months }か月分）が贈られました。請求は { $date } まで一時停止され、その後自動で再開します。
}
rs-membership-gifts-months-until = { $months ->
   *[other] StreamNook メンバーシップ（{ $months }か月分）が贈られました。メンバーシップは { $date } まで有効です。
}
rs-membership-gifts-months = { $months ->
   *[other] StreamNook メンバーシップ（{ $months }か月分）が贈られました。
}

rs-mention-inbox-anonymous-gifter = 匿名のギフター
rs-mention-inbox-gift-tier-1 = ティア1サブスクです。
rs-mention-inbox-gift-tier-2 = ティア2サブスクです。
rs-mention-inbox-gift-tier-3 = ティア3サブスクです。
rs-mention-inbox-gift-generic = サブスクギフトです。
rs-mention-inbox-gift-tier-1-more = ティア1サブスクです。{ $rest }
rs-mention-inbox-gift-tier-2-more = ティア2サブスクです。{ $rest }
rs-mention-inbox-gift-tier-3-more = ティア3サブスクです。{ $rest }
rs-mention-inbox-gift-generic-more = サブスクギフトです。{ $rest }
rs-mention-inbox-channel-on = { $platform } の { $channel }
rs-mention-inbox-subtitle-reply = { $chat } で返信がありました
rs-mention-inbox-subtitle-mention = { $chat } でメンションがありました
rs-mention-inbox-subtitle-word = { $chat } で
rs-mention-inbox-subtitle-gift = { $chat } でサブスクを贈られました
rs-mention-inbox-headline-reply = { $chat } で { $name } があなたに返信しました
rs-mention-inbox-headline-mention = { $chat } で { $name } があなたをメンションしました
rs-mention-inbox-headline-word = { $chat } の { $name }
rs-mention-inbox-headline-gift = { $chat } で { $name } がサブスクを贈ってくれました

# Rust モデレーション・投票・予想・チャットモード (S03)

# Chatter moderation history
rs-mod-history-no-access = このチャンネルのモデレーターのみが履歴を閲覧できます。
rs-mod-history-signed-out = モデレーション履歴を見るには Twitch にサインインしてください。
rs-mod-history-failed = Twitch から応答がありませんでした。しばらくしてからもう一度お試しください。
rs-mod-history-just-now = たった今
rs-mod-history-minutes-ago = { $count ->
   *[other] { $count }分前
}
rs-mod-history-hours-ago = { $count ->
   *[other] { $count }時間前
}
rs-mod-history-days-ago = { $count ->
   *[other] { $count }日前
}
rs-mod-history-weeks-ago = { $count ->
   *[other] { $count }週間前
}
rs-mod-history-last-month = 先月
rs-mod-history-months-ago = { $count ->
   *[other] { $count }か月前
}
rs-mod-history-years-ago = { $count ->
   *[other] { $count }年前
}
rs-mod-history-length-weeks = { $count ->
   *[other] { $count }週間
}
rs-mod-history-length-days = { $count ->
   *[other] { $count }日
}
rs-mod-history-length-hours = { $count ->
   *[other] { $count }時間
}
rs-mod-history-length-minutes = { $count ->
   *[other] { $count }分
}
rs-mod-history-length-seconds = { $count ->
   *[other] { $count }秒
}
rs-mod-history-purged = パージ
rs-mod-history-timed-out-duration = { $duration }タイムアウト
rs-mod-history-timed-out = タイムアウト
rs-mod-history-banned = BAN
rs-mod-history-unbanned = BAN 解除
rs-mod-history-timeout-lifted = タイムアウト解除
rs-mod-history-warned = 警告
rs-mod-history-acknowledged-warning = 警告を確認
rs-mod-history-timed-out-left = タイムアウト中（残り{ $duration }）
rs-mod-history-deleted-message = 削除されたメッセージ
rs-mod-history-sent-when = 送信：{ $when }
rs-mod-history-mod-comment = モデレーターコメント

# Moderation card snapshot
rs-mod-snapshot-allowed-by = { $name } が許可
rs-mod-snapshot-allowed = 許可済み
rs-mod-snapshot-denied-by = { $name } が拒否
rs-mod-snapshot-denied = 拒否済み
rs-mod-snapshot-expired = 期限切れ
rs-mod-snapshot-them = この人
rs-mod-snapshot-now-banned-by = { $name } により BAN 済み
rs-mod-snapshot-now-timed-out-by = { $name } によりタイムアウト中
rs-mod-snapshot-approved-unban-request = { $name } が { $target } さんの BAN 解除リクエストを承認
rs-mod-snapshot-timeout-lifted-by = { $name } がタイムアウトを解除
rs-mod-snapshot-unbanned-by = { $name } が BAN を解除
rs-mod-snapshot-timeout-ended = タイムアウト終了
rs-mod-snapshot-nuke-running = Nuke 実行中

# Moderation validation errors
rs-moderation-missing-channel = このモデレーション操作にはチャンネルが必要です
rs-moderation-missing-chatter = このモデレーション操作には対象ユーザーが必要です
rs-moderation-kick-channel-not-number = Kick チャンネル ID が数値ではありません
rs-moderation-kick-chatter-not-number = Kick ユーザー ID が数値ではありません
rs-moderation-automation-step-unavailable = このモデレーション操作はオートメーションでは使用できません

# Own chat line refusal reasons
rs-own-line-slot-followers-only = フォロワー限定チャットです
rs-own-line-slot-subs-only = サブスク限定チャットです
rs-own-line-slot-emote-only = エモート限定チャットです
rs-own-line-slot-slow-mode = スローモードが有効です
rs-own-line-slot-unique-chat = ユニークチャットが有効で、同じ内容がすでに送信されています
rs-own-line-slot-verified-email = 認証済みメールアドレスが必要です
rs-own-line-slot-verified-phone = 認証済み電話番号が必要です
rs-own-line-slot-rate-limit = メッセージの送信が速すぎます
rs-own-line-slot-duplicate = 直前に送ったメッセージと同じ内容です
rs-own-line-slot-banned = このチャットから BAN されています
rs-own-line-slot-timed-out = このチャットでタイムアウト中です
rs-own-line-slot-warned = このチャットで未確認の警告があります
rs-own-line-slot-held = モデレーターの確認待ちです
rs-own-line-slot-blocked-words = このチャットで禁止されている言葉が含まれています

# Poll card view
rs-poll-view-you-voted = 「{ $choice }」に投票しました
rs-poll-view-tap-free-only = 選択肢をタップして投票（無料投票のみ）
rs-poll-view-tap-to-vote = 選択肢をタップして投票
rs-poll-view-voting-closed = 投票は締め切られました
rs-poll-view-your-pick-won = 選んだ「{ $choice }」が勝利 · { $percent }%
rs-poll-view-choice-won = 「{ $choice }」が勝利 · { $percent }%
rs-poll-view-no-votes = 投票なし
rs-poll-view-final = 確定
rs-poll-view-closed = 締切
rs-poll-view-voters = { $count ->
   *[other] { $shown }人が投票
}

# Prediction card view
rs-predictions-points = ポイント
rs-predictions-sample-title = 初見一発でクリアできる？
rs-predictions-sample-yes = できる
rs-predictions-sample-no = 無理
rs-predictions-your-pick = 選択した側
rs-predictions-stake-on = { $side } に { $amount }
rs-predictions-stake-waiting = { $stake } · 結果待ち
rs-predictions-waiting-result = 結果待ち
rs-predictions-working-result = 結果を集計中
rs-predictions-ended = 終了
rs-predictions-closed = 締切
rs-predictions-totals = { $count ->
   *[other] { $people }人 · { $pool } { $points }
}
rs-predictions-canceled-returned = キャンセル · { $amount } { $points }が返還されました
rs-predictions-canceled-refunded = キャンセル · ポイント返還済み
rs-predictions-result-won-amount = { $winner } が勝利 · { $amount } { $points }を獲得しました
rs-predictions-result-called-it = { $winner } が勝利 · 的中しました
rs-predictions-result-lost = { $winner } が勝利 · { $amount } 失いました
rs-predictions-result-refunded = { $winner } が勝利 · { $amount } { $points }が返還されました
rs-predictions-result-winner = { $winner } が勝利
rs-predictions-this-side = この選択肢
rs-predictions-closed-problem = 予想の受付は終了しました
rs-predictions-side-gone = その選択肢は見つかりません
rs-predictions-other-side = 別の選択肢
rs-predictions-already-picked = すでに { $side } を選んでいます
rs-predictions-no-points = { $points }がまだありません
rs-predictions-max = 最大
rs-predictions-add-button = { $side } に { $amount } 追加
rs-predictions-predict-button = { $side } に { $amount } 予想
rs-predictions-win-up-to = 最大 { $amount } 獲得
rs-predictions-confirm-add = { $side } に { $amount } { $points }を追加しますか？
rs-predictions-confirm-predict = { $side } に { $amount } { $points }で予想しますか？
rs-predictions-confirm-win = { $side } が勝つと最大 { $amount } 獲得できます。
rs-predictions-confirm-note = あとから追加はできますが、選択肢の変更はできません。
rs-predictions-over = この予想は終了しました
rs-predictions-added = { $side } に { $amount } 追加しました
rs-predictions-predicted = { $side } に { $amount } で予想しました
rs-predictions-err-not-enough = ポイントが足りません
rs-predictions-err-too-many = 1回の予想の上限を超えています
rs-predictions-err-duplicate = 送信済みです
rs-predictions-err-sign-in = 予想に参加するには Twitch Drops にサインインしてください
rs-predictions-err-failed = 予想を送信できませんでした。もう一度お試しください

# Room moderation log
rs-room-mod-log-a-moderator = モデレーター
rs-room-mod-log-someone = ユーザー
rs-room-mod-log-banned = { $moderator } が { $target } を BAN しました
rs-room-mod-log-timed-out-duration = { $moderator } が { $target } を { $duration } タイムアウトしました
rs-room-mod-log-timed-out = { $moderator } が { $target } をタイムアウトしました
rs-room-mod-log-unbanned = { $moderator } が { $target } の BAN を解除しました
rs-room-mod-log-untimeout = { $moderator } が { $target } のタイムアウトを解除しました
rs-room-mod-log-deleted = { $moderator } が { $target } のメッセージを削除しました
rs-room-mod-log-warned = { $moderator } が { $target } に警告しました
rs-room-mod-log-cleared = { $moderator } がチャットを消去しました
rs-room-mod-log-slow-on-secs = { $moderator } がスローモードをオンにしました（{ $seconds }秒）
rs-room-mod-log-slow-on = { $moderator } がスローモードをオンにしました
rs-room-mod-log-slow-off = { $moderator } がスローモードをオフにしました
rs-room-mod-log-followers-on = { $moderator } がフォロワー限定チャットをオンにしました
rs-room-mod-log-followers-off = { $moderator } がフォロワー限定チャットをオフにしました
rs-room-mod-log-subscribers-on = { $moderator } がサブスク限定チャットをオンにしました
rs-room-mod-log-subscribers-off = { $moderator } がサブスク限定チャットをオフにしました
rs-room-mod-log-emoteonly-on = { $moderator } がエモート限定チャットをオンにしました
rs-room-mod-log-emoteonly-off = { $moderator } がエモート限定チャットをオフにしました
rs-room-mod-log-unique-on = { $moderator } がユニークチャットをオンにしました
rs-room-mod-log-unique-off = { $moderator } がユニークチャットをオフにしました
rs-room-mod-log-mod = { $moderator } が { $target } をモデレーターにしました
rs-room-mod-log-unmod = { $moderator } が { $target } のモデレーター権限を解除しました
rs-room-mod-log-vip = { $moderator } が { $target } を VIP にしました
rs-room-mod-log-unvip = { $moderator } が { $target } の VIP を解除しました
rs-room-mod-log-raid = { $moderator } がレイドを開始しました
rs-room-mod-log-unraid = { $moderator } がレイドをキャンセルしました
rs-room-mod-log-term-blocked = { $moderator } が語句をブロックしました
rs-room-mod-log-term-unblocked = { $moderator } が語句のブロックを解除しました
rs-room-mod-log-term-permitted = { $moderator } が語句を許可しました
rs-room-mod-log-term-unpermitted = { $moderator } が語句の許可を取り消しました
rs-room-mod-log-approve-unban = { $moderator } が { $target } の BAN 解除リクエストを承認しました
rs-room-mod-log-deny-unban = { $moderator } が { $target } の BAN 解除リクエストを拒否しました
rs-room-mod-log-other = { $moderator }：{ $action }
rs-room-mod-log-in-shared-chat = { $line }（{ $source } のチャット）

# Chat room modes
rs-room-modes-months = { $count ->
   *[other] { $count }か月
}
rs-room-modes-short-mo = { $count }か月
rs-room-modes-weeks = { $count ->
   *[other] { $count }週間
}
rs-room-modes-short-w = { $count }週間
rs-room-modes-days = { $count ->
   *[other] { $count }日
}
rs-room-modes-short-d = { $count }日
rs-room-modes-hours = { $count ->
   *[other] { $count }時間
}
rs-room-modes-short-h = { $count }時間
rs-room-modes-minutes = { $count ->
   *[other] { $count }分
}
rs-room-modes-short-m = { $count }分
rs-room-modes-seconds = { $count ->
   *[other] { $count }秒
}
rs-room-modes-short-s = { $count }秒
rs-room-modes-subs-label = サブスク限定チャット
rs-room-modes-subs-compact = サブスク限定
rs-room-modes-subs-short = サブスク限定
rs-room-modes-subs-detail = サブスクライバーのみ発言できます。
rs-room-modes-emote-label = エモート限定チャット
rs-room-modes-emote-compact = エモート限定
rs-room-modes-emote-detail = エモートのみ送信できます。
rs-room-modes-followers-label = フォロワー限定チャット
rs-room-modes-followers-compact = フォロワー限定
rs-room-modes-followers-detail = フォロワーのみ発言できます。
rs-room-modes-followers-age-label = フォロワー限定チャット（{ $age }）
rs-room-modes-followers-age-compact = フォロワー限定（{ $age }）
rs-room-modes-followers-age-short = フォロワー { $age }
rs-room-modes-followers-age-detail = { $age }以上フォローしているアカウントのみ発言できます。
rs-room-modes-slow-label = スローモード（{ $wait }）
rs-room-modes-slow-short = スロー { $wait }
rs-room-modes-slow-detail = メッセージの間隔を{ $wait }空ける必要があります。
rs-room-modes-unique-label = ユニークチャット
rs-room-modes-unique-short = ユニーク
rs-room-modes-unique-detail = 以前と同じメッセージの繰り返しは送信できません。
rs-room-modes-follow-to-chat = フォローしてチャットに参加
rs-room-modes-chat-in = あと{ $age }で発言できます
rs-room-modes-chat-in-short = あと{ $age }
rs-room-modes-can-chat-broadcaster = 配信者として発言できます
rs-room-modes-can-chat-moderator = モデレーターとして発言できます
rs-room-modes-can-chat-vip = VIP として発言できます
rs-room-modes-can-chat-subscriber = サブスクライバーとして発言できます
rs-room-modes-can-chat-follower = フォロワーとして発言できます
rs-room-modes-reason-subs-only = サブスク限定
rs-room-modes-reason-emote-only = エモート限定：エモートを選んでください

# Rust lane S04: shared chat, slash commands, stream pulse, sub standing, suspicious users, touch mod slider, twitch smiley style

# shared_chat.rs
rs-shared-chat-sharing-with = { $names } とチャットを共有中
rs-shared-chat-short = チャットを共有中

# slash_commands.rs
rs-slash-commands-less-than-minute = 1分未満
rs-slash-commands-unit-year = { $count ->
   *[other] { $count }年
}
rs-slash-commands-unit-month = { $count ->
   *[other] { $count }か月
}
rs-slash-commands-unit-day = { $count ->
   *[other] { $count }日
}
rs-slash-commands-unit-hour = { $count ->
   *[other] { $count }時間
}
rs-slash-commands-unit-minute = { $count ->
   *[other] { $count }分
}
rs-slash-commands-span-two = { $a }{ $b }
rs-slash-commands-span-three = { $a }{ $b }{ $c }
rs-slash-commands-twitch-http-error = Twitch から HTTP { $status } が返されました
rs-slash-commands-sign-in-required = このコマンドを使うには Twitch にサインインしてください
rs-slash-commands-could-not-reach-twitch = Twitch に接続できませんでした: { $error }
rs-slash-commands-twitch-answer-unreadable = Twitch からの応答を読み取れませんでした
rs-slash-commands-twitch-unreadable = Twitch からの応答が読み取れません
rs-slash-commands-no-twitch-user = { $login } という Twitch ユーザーは見つかりませんでした
rs-slash-commands-no-twitch-channel = { $login } という Twitch チャンネルは見つかりませんでした
rs-slash-commands-only-broadcaster-raid = レイドを実行できるのは配信者のみです
rs-slash-commands-only-broadcaster-lead-mods = リードモデレーターを変更できるのは配信者のみです
rs-slash-commands-only-broadcaster-editors = エディターを変更できるのは配信者のみです
rs-slash-commands-only-broadcaster-unban-all = 全員の BAN を解除できるのは配信者のみです
rs-slash-commands-followage-self = { $channel } を { $duration } フォローしています（{ $date } から）。
rs-slash-commands-followage-user = { $user } は { $channel } を { $duration } フォローしています（{ $date } から）。
rs-slash-commands-followage-self-not = { $channel } をフォローしていません。
rs-slash-commands-followage-user-not = { $user } は { $channel } をフォローしていません。
rs-slash-commands-followage-own-channel = 自分のチャンネルはフォローできません。
rs-slash-commands-followage-unknown = { $user } が { $channel } をフォローしているか StreamNook では確認できません。Twitch はチャンネルのフォロワー情報をモデレーターにのみ公開しています。自分のフォロー状況を確認するにはユーザー名なしで /followage を実行してください。
rs-slash-commands-follower-count = { $count ->
   *[other] { $channel } のフォロワーは { $shown } 人です。
}
rs-slash-commands-follower-count-missing = Twitch から { $channel } のフォロワー数を取得できませんでした。
rs-slash-commands-account-age = { $user } のアカウント作成から { $duration } 経過しています（作成日: { $date }）。
rs-slash-commands-account-age-missing = Twitch から { $user } のアカウント作成日を取得できませんでした。
rs-slash-commands-viewer-count-live = { $count ->
   *[other] { $channel } はライブ配信中です（視聴者 { $shown } 人）。
}
rs-slash-commands-viewer-count-offline = { $channel } はオフラインです。
rs-slash-commands-founders-none = { $channel } にはファウンダーがいません。
rs-slash-commands-founder-unsubscribed = { $name }（サブスク終了）
rs-slash-commands-founders-list = { $channel } のファウンダー（{ $count }人）: { $names }
rs-slash-commands-founders-unreachable = ファウンダー照会に接続できませんでした: { $error }
rs-slash-commands-founders-http-error = ファウンダー照会から HTTP { $status } が返されました
rs-slash-commands-founders-unreadable = ファウンダー照会の応答を読み取れませんでした
rs-slash-commands-name-history-entry = { $name }（{ $from }〜{ $to }）
rs-slash-commands-name-history-none = { $user } の過去のユーザー名は見つかりませんでした。
rs-slash-commands-name-history-list = { $user } の過去のユーザー名: { $names }
rs-slash-commands-name-history-unreachable = ユーザー名履歴の照会に接続できませんでした: { $error }
rs-slash-commands-name-history-http-error = ユーザー名履歴の照会から HTTP { $status } が返されました
rs-slash-commands-name-history-unreadable = ユーザー名履歴の照会の応答を読み取れませんでした
rs-slash-commands-rules-refused = Twitch がチャットルールの取得を拒否しました（{ $error }）
rs-slash-commands-rules-none = { $channel } はチャットルールを設定していません。
rs-slash-commands-rules-header = { $channel } のチャットルール:
rs-slash-commands-mods-none = このチャンネルにはモデレーターがいません。
rs-slash-commands-vips-none = このチャンネルには VIP がいません。
rs-slash-commands-mods-list = このチャンネルのモデレーター: { $names }
rs-slash-commands-vips-list = このチャンネルの VIP: { $names }
rs-slash-commands-mods-unavailable = Twitch がこのチャンネルのモデレーター一覧を返しませんでした。
rs-slash-commands-vips-unavailable = Twitch がこのチャンネルの VIP 一覧を返しませんでした。
rs-slash-commands-mods-unavailable-in-chat = Twitch がこのチャンネルのモデレーター一覧を返しませんでした。現在チャットにいる人: { $names }
rs-slash-commands-vips-unavailable-in-chat = Twitch がこのチャンネルの VIP 一覧を返しませんでした。現在チャットにいる人: { $names }
rs-slash-commands-mods-sign-in = このチャンネルのモデレーター一覧を見るにはサインインしてください。
rs-slash-commands-vips-sign-in = このチャンネルの VIP 一覧を見るにはサインインしてください。
rs-slash-commands-mods-sign-in-in-chat = このチャンネルのモデレーター一覧を見るにはサインインしてください。現在チャットにいる人: { $names }
rs-slash-commands-vips-sign-in-in-chat = このチャンネルの VIP 一覧を見るにはサインインしてください。現在チャットにいる人: { $names }
rs-slash-commands-shared-chat-none = { $channel } は共有チャットに参加していません。
rs-slash-commands-shared-chat-host = { $name }（ホスト）
rs-slash-commands-shared-chat-list = { $channel } の共有チャット参加チャンネル: { $names }
rs-slash-commands-shared-chat-error = 共有チャットセッションを読み取れませんでした: { $error }
rs-slash-commands-raid-none-live = フォロー中のチャンネルで現在ライブ配信中のものはありません。
rs-slash-commands-raid-live-header = { $count ->
   *[other] フォロー中の { $count } チャンネルが配信中です。/raid <チャンネル> でレイドできます:
}
rs-slash-commands-raid-candidate = { $count ->
   *[other] { $channel }（視聴者 { $shown } 人）
}
rs-slash-commands-raid-candidate-game = { $count ->
   *[other] { $channel }（視聴者 { $shown } 人、{ $game }）
}
rs-slash-commands-raid-more = …ほか { $count } 件（視聴者数の少ない順）。
rs-slash-commands-rewards-sign-in-required = Twitch 報酬アカウントでのサインインが必要です（設定 > アカウント）
rs-slash-commands-session-check-failed = Twitch セッションを確認できませんでした
rs-slash-commands-rewards-sign-in-expired = Twitch 報酬アカウントのセッション期限が切れました。設定 > アカウントからサインインし直してください
rs-slash-commands-gql-needs-update = { $action }: Twitch の仕様が変更されたため StreamNook のアップデートが必要です
rs-slash-commands-gql-twitch-problem = { $action }: Twitch 側で問題が発生しました。もう一度お試しください
rs-slash-commands-gql-error-detail = { $action }（{ $detail }）
rs-slash-commands-gql-refused = { $action }: Twitch に拒否されました
rs-slash-commands-gql-reason = { $action }: { $reason }
rs-slash-commands-role-err-permission = このチャンネルでの権限がありません
rs-slash-commands-role-err-user-not-found = そのユーザーは存在しません
rs-slash-commands-role-err-already-editor = すでにエディターです
rs-slash-commands-role-err-not-editor = エディターではありません
rs-slash-commands-role-err-not-mod = 先にモデレーターである必要があります
rs-slash-commands-role-err-already-role = すでにそのロールを持っています
rs-slash-commands-role-err-not-role = そのロールを持っていません
rs-slash-commands-role-err-banned = このチャンネルで BAN されています
rs-slash-commands-raid-send-failed = レイドを開始できませんでした
rs-slash-commands-raid-err-none = カウントダウン中のレイドがありません。/raid <チャンネル> で開始してください
rs-slash-commands-raid-err-already-gone = レイドはすでに実行されました
rs-slash-commands-rewards-wrong-account = Twitch 報酬アカウントがこのチャンネルとは別のアカウントになっています
rs-slash-commands-lead-mod-add-failed = リードモデレーターを追加できませんでした
rs-slash-commands-lead-mod-remove-failed = リードモデレーターを解除できませんでした
rs-slash-commands-editor-add-failed = エディターを追加できませんでした
rs-slash-commands-editor-remove-failed = エディターを解除できませんでした
rs-slash-commands-poll-refused = Twitch が投票の取得を拒否しました（{ $error }）
rs-slash-commands-poll-pick-option = 選択肢を指定してください: { $options }
rs-slash-commands-poll-option-count = { $count ->
   *[other] この投票の選択肢は { $count } 件です
}
rs-slash-commands-poll-no-match = 「{ $query }」に一致する選択肢はありません
rs-slash-commands-poll-ambiguous = 「{ $query }」に複数の選択肢が一致します。番号で指定してください
rs-slash-commands-delete-refused-404 = Twitch はこのメッセージを削除できません。アナウンス、6時間以上前のメッセージ、配信者や他のモデレーターのメッセージは削除不可です。消す必要がある場合は /clear でチャット全体を削除してください。
rs-slash-commands-delete-refused-403 = メッセージを削除するにはこのチャンネルのモデレーターである必要があります。
rs-slash-commands-delete-refused-401 = モデレーション権限の再認証が必要です。Twitch からサインアウトしてサインインし直してください。
rs-slash-commands-delete-failed = メッセージを削除できませんでした: { $error }
rs-slash-commands-mass-unban-already-running = このチャンネルではすでに一括 BAN 解除が実行中です。/massunban stop で停止できます
rs-slash-commands-mass-unban-progress = 現在 { $unbanned } 人の BAN を解除しました…
rs-slash-commands-mass-unban-stopped = { $unbanned } 人解除したところで一括 BAN 解除を停止しました。
rs-slash-commands-mass-unban-stopped-with-failed = { $unbanned } 人解除したところで一括 BAN 解除を停止しました（{ $failed } 人は解除失敗）。
rs-slash-commands-mass-unban-done = 一括 BAN 解除が完了しました: { $unbanned } 人を解除しました。
rs-slash-commands-mass-unban-done-with-failed = 一括 BAN 解除が完了しました: { $unbanned } 人を解除しました（{ $failed } 人は解除失敗）。
rs-slash-commands-mass-unban-error = { $unbanned } 人解除したところで一括 BAN 解除が停止しました: { $error }
rs-slash-commands-low-trust-empty = このチャンネルでは監視対象・制限対象のユーザーはまだ検出されていません。Twitch から報告されるとここに表示されます。
rs-slash-commands-low-trust-header = { $count ->
   *[other] このチャンネルの要注意ユーザー（{ $count }人）:
}
rs-slash-commands-low-trust-status-restricted = 制限中
rs-slash-commands-low-trust-status-monitored = 監視中
rs-slash-commands-low-trust-no-messages = { $name }（{ $status }）: 最近のメッセージなし
rs-slash-commands-low-trust-messages = { $name }（{ $status }）: { $messages }
rs-slash-commands-highlight-uptime = 配信時間 { $uptime }
rs-slash-commands-highlights-open-failed = ハイライトファイルを開けませんでした: { $error }
rs-slash-commands-highlights-write-failed = ハイライトを書き込めませんでした: { $error }
rs-slash-commands-highlight-saved = 配信 { $uptime } 時点のハイライトを保存しました。/openstreamhighlights で一覧を表示できます。
rs-slash-commands-highlight-saved-offline = ハイライトを保存しました（配信はオフラインのようです）。/openstreamhighlights で一覧を表示できます。
rs-slash-commands-export-name-rule = 英数字・スペース・-・_ のシンプルなファイル名に .txt、.csv、.log、.md、.json の拡張子を付けてください（省略時は .txt）
rs-slash-commands-export-open-failed = { $path } を開けませんでした: { $error }
rs-slash-commands-raw-usage = 使い方: /raw <IRC行>
rs-slash-commands-raw-single-line = raw 行は1行で入力してください
rs-slash-commands-raw-too-long = IRC 行は 510 バイト以内にする必要があります
rs-slash-commands-raw-blocked-verb = { $verb } はチャット接続を壊すため /raw では送信できません
rs-slash-commands-raw-part = 生の PART を送ると StreamNook が把握しないままチャットから抜けてしまいます。チャットを閉じるには /part を使ってください
rs-slash-commands-raw-join = 生の JOIN を送ると StreamNook に表示されないチャットが開きます。チャットを開くには /join を使ってください

# stream_pulse.rs
rs-stream-pulse-span-waiting-viewers = 視聴者が入るとグラフを開始します
rs-stream-pulse-span-starts-soon = まもなくグラフを開始します
rs-stream-pulse-span-min = 直近 { $minutes } 分
rs-stream-pulse-span-hr = 直近 { $hours } 時間
rs-stream-pulse-span-hr-min = 直近 { $hours } 時間 { $minutes } 分
rs-stream-pulse-chat-quiet = チャットは静かです
rs-stream-pulse-chat-rate = チャット { $rate } 件/分
rs-stream-pulse-watching = { $count } 人が視聴中
rs-stream-pulse-peak = 最大 { $count }
rs-stream-pulse-spoken-with-peak = { $trend ->
    [up] { $viewers }、増加中、{ $peak }。{ $chat }。
    [down] { $viewers }、減少中、{ $peak }。{ $chat }。
   *[flat] { $viewers }、{ $peak }。{ $chat }。
}
rs-stream-pulse-spoken-no-peak = { $trend ->
    [up] { $viewers }、増加中。{ $chat }。
    [down] { $viewers }、減少中。{ $chat }。
   *[flat] { $viewers }。{ $chat }。
}
rs-stream-pulse-spoken-chat-only = { $chat }。
rs-stream-pulse-board-quiet = チャットはひと息ついています
rs-stream-pulse-board-empty = エモートはまだありません
rs-stream-pulse-board-emote-item = { $count ->
   *[other] { $name }、{ $shown }人
}
rs-stream-pulse-board-spoken = この1分の人気エモート: { $items }

# sub_standing.rs
rs-sub-standing-next-badge-months = { $left ->
   *[other] { $target }か月バッジまであと{ $left }か月
}
rs-sub-standing-next-badge-years = { $left ->
   *[other] { $target }年バッジまであと{ $left }か月
}
rs-sub-standing-months = { $count ->
   *[other] { $count }か月
}
rs-sub-standing-tier = ティア { $tier }
rs-sub-standing-streak = { $count }か月連続
rs-sub-standing-gifted-by = { $name } からのギフト
rs-sub-standing-gifted = ギフト
rs-sub-standing-founder = ファウンダー
rs-sub-standing-prime = Prime
rs-sub-standing-subscribed-to = { $channel } にサブスク中
rs-sub-standing-past-subscriber = 元サブスクライバー
rs-sub-standing-months-total = { $count ->
   *[other] 累計{ $count }か月
}
rs-sub-standing-not-subscribed-to = { $channel } 未サブスク
rs-sub-standing-gift-a-sub = サブスクをギフト
rs-sub-standing-gift-user-to-channel = { $recipient } に { $channel } のサブスクをギフト
rs-sub-standing-gift-user = { $recipient } にサブスクをギフト
rs-sub-standing-months-unit = { $count ->
   *[other] か月
}

# suspicious_users.rs
rs-suspicious-users-monitor = 監視
rs-suspicious-users-monitor-spoken = 監視: モデレーター向けに要注意マークを表示
rs-suspicious-users-monitor-done = 監視中に設定しました
rs-suspicious-users-restrict = 制限
rs-suspicious-users-restrict-spoken = 制限: モデレーターだけにメッセージを表示
rs-suspicious-users-restrict-done = 制限中に設定しました
rs-suspicious-users-clear = 解除
rs-suspicious-users-clear-spoken = 解除: 通常の視聴者として扱う
rs-suspicious-users-clear-done = 監視・制限を解除しました
rs-suspicious-users-likely-ban-evader = BAN 回避の可能性（高）
rs-suspicious-users-possible-ban-evader = BAN 回避の可能性あり
rs-suspicious-users-flagged-ban-evader = BAN 回避として検出
rs-suspicious-users-banned-other-channels = { $count ->
   *[other] 他の { $count } チャンネルで BAN 済み
}
rs-suspicious-users-banned-shared-channel = BAN リスト共有チャンネルで BAN 済み
rs-suspicious-users-flagged-suspicious = Twitch により不審なユーザーとして検出
rs-suspicious-users-manually-added = モデレーターが追加
rs-suspicious-users-status-restricted = 制限中
rs-suspicious-users-status-monitored = 監視中

# touch_mod_slider.rs
rs-touch-mod-slider-delete = メッセージを削除
rs-touch-mod-slider-delete-user = { $name } のメッセージを削除
rs-touch-mod-slider-ban = BAN
rs-touch-mod-slider-ban-user = { $name } を BAN
rs-touch-mod-slider-timeout = { $duration } タイムアウト
rs-touch-mod-slider-timeout-user = { $name } を { $duration } タイムアウト
rs-touch-mod-slider-cancel = 離してキャンセル
rs-touch-mod-slider-start-further-right = モデレートするにはもっと右から開始
rs-touch-mod-slider-start-further-left = モデレートするにはもっと左から開始
rs-touch-mod-slider-hold-ban = 長押しで BAN、離してキャンセル
rs-touch-mod-slider-nudge-left = メッセージを左にスワイプしてモデレート
rs-touch-mod-slider-nudge-right = メッセージを右にスワイプしてモデレート
rs-touch-mod-slider-keep-one-timeout = タイムアウト時間は少なくとも1つ残してください。
rs-touch-mod-slider-timeout-limits = 最大8件まで設定できます（各1秒〜14日）。

# twitch_smiley_style.rs
rs-twitch-smiley-style-failed = Twitch で顔文字スタイルを変更できませんでした。しばらくしてからもう一度お試しください。
rs-twitch-smiley-style-unconfirmed = Twitch 側で変更がまだ反映されていません。確認でき次第ここに表示されます。
rs-twitch-smiley-style-needs-prime = この顔文字スタイルは Twitch Prime または Turbo で利用できます。

# Slash command dispatch (Rust)

rs-slash-dispatch-help-header-phone = コマンド（詳細は /help <command>、またはエモートピッカー左のコマンドボタンから確認できます）:
rs-slash-dispatch-help-header-desktop = コマンド（詳細は /help <command>、またはメッセージ入力欄の笑顔アイコンにあるエモートメニュー内の「コマンド」から確認できます）:
rs-slash-dispatch-help-unknown = /{ $name } というコマンドはありません。/help ですべて一覧表示できます。
rs-slash-dispatch-help-desktop-only = /{ $name } はデスクトップアプリで使えます。
rs-slash-dispatch-help-aliases = 別名: { $aliases }
rs-slash-dispatch-help-examples = 例: { $examples }

rs-slash-dispatch-chain-max-steps = /chain は最大 { $count } ステップまでです
rs-slash-dispatch-foreach-missing-placeholder = 各項目を入れる位置に $ を置いてください（例: /foreach a,b /shoutout $）
rs-slash-dispatch-foreach-max-items = /foreach は最大 { $count } 件までです

# JSON value type names for /setting set type mismatch messages
rs-slash-dispatch-type-empty = 空
rs-slash-dispatch-type-list = リスト
rs-slash-dispatch-type-number = 数値
rs-slash-dispatch-type-string = 文字列
rs-slash-dispatch-type-boolean = 真偽値
rs-slash-dispatch-type-object = オブジェクト

rs-slash-dispatch-pin-usage = /pin にはメッセージ ID、ユーザー名、または送信するメッセージが必要です
rs-slash-dispatch-no-recent-message = このチャットに { $user } の最近のメッセージはありません

rs-slash-dispatch-lookup-failed = { $user } を検索できませんでした: { $error }

rs-slash-dispatch-confirm-no-script-generic = このコマンドは確認が必要なため、/chain・/foreach・/timer・/runin からは実行できません。チャット入力欄に直接入力してください。
rs-slash-dispatch-confirm-no-script = /{ $name } は確認が必要なため、/chain・/foreach・/timer・/runin からは実行できません。チャット入力欄に直接入力してください。
rs-slash-dispatch-confirm-prompt = { $prompt } 確認するには 20 秒以内に同じコマンドをもう一度実行してください。

rs-slash-dispatch-sign-in-to-send = メッセージを送るには Twitch にサインインしてください
rs-slash-dispatch-twitch-dropped = Twitch に破棄されました
rs-slash-dispatch-not-sent = { $channel } に送信されませんでした: { $reason }
rs-slash-dispatch-not-sent-chat = チャットに送信されませんでした: { $reason }
rs-slash-dispatch-unavailable-on-platform = /{ $cmd } は { $platform } では利用できません。

rs-slash-dispatch-custom-missing-args =
    { $count ->
       *[other] /{ $cmd } には引数 { $args } が必要です
    }
rs-slash-dispatch-custom-empty = /{ $cmd } の展開結果が空のメッセージになりました
rs-slash-dispatch-desktop-only = /{ $cmd } はデスクトップアプリで使えます
rs-slash-dispatch-usage = 使い方: { $usage }
rs-slash-dispatch-command-failed-bare = /{ $cmd } に失敗しました
rs-slash-dispatch-command-failed = コマンドに失敗しました: { $error }
rs-slash-dispatch-trigger-missing-args =
    { $count ->
       *[other] トリガー「{ $trigger }」には引数 { $args } が必要です
    }
rs-slash-dispatch-trigger-empty = トリガー「{ $trigger }」の展開結果が空のメッセージになりました

rs-slash-dispatch-user-not-found = ユーザー { $user } が見つかりません
rs-slash-dispatch-channel-flag-max = --channel で指定できるチャットは一度に最大 { $count } 件です
rs-slash-dispatch-channel-not-found = チャンネル { $channel } が見つかりません
rs-slash-dispatch-mod-in-rooms = { $rooms } で { $done }

rs-slash-dispatch-song-listening = 曲を聴き取って判定しています...
rs-slash-dispatch-chat-cleared = チャットを消去しました
rs-slash-dispatch-slow-enabled = スローモードをオンにしました（{ $seconds }秒）
rs-slash-dispatch-slow-disabled = スローモードをオフにしました
rs-slash-dispatch-followers-enabled = フォロワー限定モードをオンにしました
rs-slash-dispatch-followers-disabled = フォロワー限定モードをオフにしました
rs-slash-dispatch-subscribers-enabled = サブスクライバー限定モードをオンにしました
rs-slash-dispatch-subscribers-disabled = サブスクライバー限定モードをオフにしました
rs-slash-dispatch-uniquechat-enabled = ユニークチャットモードをオンにしました
rs-slash-dispatch-uniquechat-disabled = ユニークチャットモードをオフにしました
rs-slash-dispatch-emoteonly-enabled = エモート限定モードをオンにしました
rs-slash-dispatch-emoteonly-disabled = エモート限定モードをオフにしました

rs-slash-dispatch-shoutout-done = { $user } にシャウトアウトを送りました
rs-slash-dispatch-mod-added = { $user } をモデレーターにしました
rs-slash-dispatch-mod-removed = { $user } のモデレーターを解除しました
rs-slash-dispatch-vip-added = { $user } を VIP にしました
rs-slash-dispatch-vip-removed = { $user } の VIP を解除しました
rs-slash-dispatch-blocked-user = { $user } をブロックしました
rs-slash-dispatch-unblocked-user = { $user } のブロックを解除しました

rs-slash-dispatch-commercial-started = { $seconds } 秒の広告を開始しました
rs-slash-dispatch-marker-created = 配信マーカーを作成しました
rs-slash-dispatch-color-login-required = 色を変更するにはログインが必要です
rs-slash-dispatch-color-changed = チャットの色を { $color } に変更しました
rs-slash-dispatch-color-failed = 色を変更できませんでした: { $error }
rs-slash-dispatch-whisper-sent = { $user } にウィスパーを送信しました

rs-slash-dispatch-disconnected = チャットから切断しました
rs-slash-dispatch-disconnected-kept =
    { $count ->
       *[other] チャットから切断しました。オートメーションが { $count } 件のチャットを開いたままにしています
    }
rs-slash-dispatch-stayed-connected = 別のチャットウィンドウが使用中のため、チャット接続を維持しました
rs-slash-dispatch-stayed-connected-kept =
    { $count ->
       *[other] 別のチャットウィンドウが使用中のため、チャット接続を維持しました。オートメーションが { $count } 件のチャットを開いたままにしています
    }
rs-slash-dispatch-disconnect-failed = チャットから切断できませんでした: { $error }

rs-slash-dispatch-open-channel-for-cmd = /{ $cmd }: 先にチャンネルを開いてください
rs-slash-dispatch-monitor-on = { $user } の監視を開始しました
rs-slash-dispatch-monitor-off = { $user } の監視を停止しました
rs-slash-dispatch-restrict-on = { $user } を制限しました
rs-slash-dispatch-restrict-off = { $user } の制限を解除しました
rs-slash-dispatch-warn-sent = { $user } に警告を送信しました
rs-slash-dispatch-shield-on = シールドモードを有効にしました
rs-slash-dispatch-shield-off = シールドモードを無効にしました
rs-slash-dispatch-cleared-local = このチャットのメッセージを消去しました（自分の表示のみ）。

rs-slash-dispatch-openurl-refused-scheme = { $scheme }: URL を開くのを拒否しました
rs-slash-dispatch-openurl-failed = { $target } を開けませんでした: { $error }
rs-slash-dispatch-openurl-invalid = 有効な URL ではありません: { $target }

rs-slash-dispatch-reply-no-whisper = まだ返信できるウィスパーがありません
rs-slash-dispatch-usage-reply = 使い方: /r <メッセージ>（{ $name } への返信）
rs-slash-dispatch-user-could-not-find = { $name } が見つかりませんでした

rs-slash-dispatch-no-channel-open = 開いているチャンネルがありません。
rs-slash-dispatch-chatters-unavailable = このチャンネルではチャット参加者数を取得できません。
rs-slash-dispatch-chatters-count =
    { $count ->
       *[other] { $shown } 人がチャットに接続しています。
    }
rs-slash-dispatch-chatters-failed = チャット参加者数を取得できませんでした: { $error }

rs-slash-dispatch-ignore-added = すべての場所で { $user } を非表示にします。解除は 設定 > チャット > 非表示メッセージ から行えます。
rs-slash-dispatch-uptime-failed = チャンネルが配信中か確認できませんでした: { $error }
rs-slash-dispatch-uptime-offline = このチャンネルはオフラインです。
rs-slash-dispatch-uptime-live = { $name } は { $uptime } 配信中です。
rs-slash-dispatch-uptime-live-this-channel = このチャンネルは { $uptime } 配信中です。

rs-slash-dispatch-no-active-channel = /{ $cmd }: アクティブなチャンネルがありません
rs-slash-dispatch-emotes-refreshed = エモートを再読み込みしました（{ $count } 件読み込み済み）。
rs-slash-dispatch-refresh-failed = /refresh に失敗しました: { $error }
rs-slash-dispatch-mod-only = /{ $cmd } はモデレーター専用コマンドです
rs-slash-dispatch-undo-none = /undo: このチャンネルに取り消せる nuke がありません。
rs-slash-dispatch-undo-cannot-restore = /undo: 削除された { $count } 件のメッセージは復元できません。Twitch ではメッセージ削除の取り消しができません。
rs-slash-dispatch-undo-reversed = /undo で「{ $pattern }」の nuke を取り消しました: { $unbanned }/{ $total } 人の BAN を解除しました。

rs-slash-dispatch-banid-numeric = ユーザー ID は数字で入力してください。/ban を使いますか？
rs-slash-dispatch-banid-done = ユーザー ID { $id } を BAN しました
rs-slash-dispatch-ban-failed = BAN に失敗しました: { $error }

rs-slash-dispatch-term-needs-phrase = /{ $cmd } には語句が必要です
rs-slash-dispatch-term-blocked = 「{ $phrase }」をブロックしました
rs-slash-dispatch-term-unblocked = 「{ $phrase }」のブロックを解除しました

rs-slash-dispatch-pin-sign-in = /pin: メッセージを送るにはサインインしてください
rs-slash-dispatch-pinned-for = { $seconds } 秒間ピン留めしました
rs-slash-dispatch-pinned = メッセージをピン留めしました
rs-slash-dispatch-unpinned = ピン留めを解除しました

rs-slash-dispatch-remind-none-to-clear = 削除するリマインダーがありません。
rs-slash-dispatch-remind-cleared =
    { $count ->
       *[other] リマインダーを { $count } 件削除しました。
    }
rs-slash-dispatch-remind-not-found = リマインダー #{ $index } はありません。/remind list で一覧を確認してください。
rs-slash-dispatch-remind-removed = リマインダー #{ $index } を削除しました。
rs-slash-dispatch-remind-enabled = リマインダー #{ $index } を有効にしました。
rs-slash-dispatch-remind-disabled = リマインダー #{ $index } を無効にしました。
rs-slash-dispatch-remind-now-no-channel = /remind now: 投稿先のアクティブなチャンネルがありません
rs-slash-dispatch-remind-set-fallback = リマインダーを設定しました
rs-slash-dispatch-remind-created = { $summary }（#{ $index }）。管理は /remind list から行えます。

rs-slash-dispatch-nuke-stopped = /nuke: 実行中の監視ウィンドウ { $count } 件を停止しました
rs-slash-dispatch-nuke-nothing-running = /nuke: このチャンネルで実行中のものはありません
rs-slash-dispatch-nuke-no-chat = /nuke: このチャンネルのチャットが接続されていません。
rs-slash-dispatch-nuke-summary = /nuke: { $messages } 件のメッセージ、{ $users } 人のユーザー
rs-slash-dispatch-nuke-failed = /nuke: { $users } 人中 { $failed } 人に失敗しました: { $error }

rs-slash-dispatch-automations-on = オートメーションはオンです
rs-slash-dispatch-automations-test = オートメーションはテストモードです（ルールは実行内容のプレビューのみ表示します）
rs-slash-dispatch-automations-off = オートメーションはオフです
rs-slash-dispatch-automations-kept =
    { $count ->
       *[other] { $count } 件のチャットを開いたままにしています
    }
rs-slash-dispatch-status-pair = { $a }。{ $b }
rs-slash-dispatch-status-triple = { $a }。{ $b }。{ $c }

rs-slash-dispatch-category-not-found = 「{ $name }」というカテゴリーが見つかりません
rs-slash-dispatch-category-not-found-suggest = 「{ $name }」というカテゴリーが見つかりません。候補: { $suggestions }
rs-slash-dispatch-staff-only = /{ $cmd } はモデレーターと配信者専用です
rs-slash-dispatch-broadcaster-only = /{ $cmd } はこのチャンネルの配信者専用です

rs-slash-dispatch-gift-own-channel = 自分のチャンネルではサブスクをギフトできません
rs-slash-dispatch-gift-title = { $channel } にサブスクをギフト
rs-slash-dispatch-gift-opened-qty = { $channel } のサブスクページを開きました。「サブスクをギフト」を選び、{ $count } 件を指定してください。支払いは Twitch 上で行われます。
rs-slash-dispatch-gift-opened = { $channel } のサブスクページを開きました。そこで「サブスクをギフト」を選んでください。支払いは Twitch 上で行われます。

rs-slash-dispatch-reply-no-recent = このチャットに返信できる { $user } の最近のメッセージはありません
rs-slash-dispatch-sign-in-to-reply = 返信するには Twitch にサインインしてください
rs-slash-dispatch-unignore-done = { $user } の非表示を解除しました。
rs-slash-dispatch-no-twitch-channel = { $channel } という Twitch チャンネルはありません
rs-slash-dispatch-joined-dock = ドックで { $channel } のチャットに参加しました
rs-slash-dispatch-reconnecting = チャットに再接続しています...
rs-slash-dispatch-reconnected = チャットに再接続しました。
rs-slash-dispatch-no-twitch-user = { $user } という Twitch ユーザーはいません
rs-slash-dispatch-invalid-color = 「{ $value }」は有効な色ではありません。orange などの色名か、#ff8800 のような 16 進カラーコードを指定してください
rs-slash-dispatch-setcolor-reset = { $user } のユーザー名カラーを元に戻しました。
rs-slash-dispatch-setcolor-set = 自分の画面で { $user } の名前を { $color } で表示します。
rs-slash-dispatch-setname-reset = { $user } を元の名前で表示するように戻しました。
rs-slash-dispatch-setname-set = 自分の画面で { $user } を「{ $nickname }」として表示します。

rs-slash-dispatch-open-channel-first = 先にチャンネルを開いてください
rs-slash-dispatch-emoteinfo-failed = このチャンネルのエモートを読み取れませんでした: { $error }
rs-slash-dispatch-emoteinfo-not-loaded = このチャンネルのエモートはまだ読み込まれていません。
rs-slash-dispatch-emoteinfo-loaded = { $channel } の読み込み済みエモート: { $counts }。/refresh で再取得できます。
rs-slash-dispatch-raw-sent = 送信しました: { $line }

rs-slash-dispatch-debug-env-dev = StreamNook { $version }（開発ビルド） / { $system }
rs-slash-dispatch-debug-env-release = StreamNook { $version }（リリースビルド） / { $system }
rs-slash-dispatch-debug-env-settings = 設定フォルダ: { $path }
rs-slash-dispatch-debug-env-chat-logs = チャットログ: { $path }
rs-slash-dispatch-debug-chat-empty = チャット接続イベントはまだありません。
rs-slash-dispatch-debug-chat-header = 最近のチャット接続イベント:
rs-slash-dispatch-debug-eventsub-connected = EventSub に接続中です（セッション { $session }）。
rs-slash-dispatch-debug-eventsub-connected-unknown = EventSub に接続中です（セッション不明）。
rs-slash-dispatch-debug-eventsub-disconnected = EventSub は未接続です。
rs-slash-dispatch-debug-logging-on = 詳細ログ記録はオンです。
rs-slash-dispatch-debug-logging-off = 詳細ログ記録はオフです。

rs-slash-dispatch-role-broadcaster = 配信者
rs-slash-dispatch-role-moderator = モデレーター
rs-slash-dispatch-role-vip = VIP
rs-slash-dispatch-role-viewer = 視聴者
rs-slash-dispatch-debug-limits = ここでの権限は「{ $role }」です: { $window_seconds } 秒あたり { $per_window } 件（使用済み { $used } 件、オートメーション送信は 35 秒間カウント）、最小間隔 { $spacing_ms } ms。
rs-slash-dispatch-debug-limits-slow = ここでの権限は「{ $role }」です: { $window_seconds } 秒あたり { $per_window } 件（使用済み { $used } 件、オートメーション送信は 35 秒間カウント）、最小間隔 { $spacing_ms } ms、スローモード { $slow_seconds } 秒。

rs-slash-dispatch-exporttext-added = { $path } に追記しました
rs-slash-dispatch-away-with-message = 離席中: { $message }
rs-slash-dispatch-away = 離席中です
rs-slash-dispatch-back = 戻りました
rs-slash-dispatch-script-max-depth = コマンドの入れ子は 3 段階までです

rs-slash-dispatch-local-mod-on = モデレーターと配信者のメッセージのみ表示しています。この表示は自分にだけ見えます。
rs-slash-dispatch-local-mod-off = モデレーター限定表示をオフにしました。この表示は自分にだけ見えます。
rs-slash-dispatch-local-sub-on = サブスクライバー・モデレーター・配信者のメッセージのみ表示しています。この表示は自分にだけ見えます。
rs-slash-dispatch-local-sub-off = サブスクライバー限定表示をオフにしました。この表示は自分にだけ見えます。
rs-slash-dispatch-local-ascii-on = 半角 ASCII のメッセージのみ表示しています。この表示は自分にだけ見えます。
rs-slash-dispatch-local-ascii-off = ASCII 限定表示をオフにしました。この表示は自分にだけ見えます。
rs-slash-dispatch-local-r9k-on = このチャットで重複メッセージを折りたたんでいます。この表示は自分にだけ見えます。
rs-slash-dispatch-local-r9k-off = ローカル重複折りたたみをオフにしました。この表示は自分にだけ見えます。

rs-slash-dispatch-purged = { $user } のメッセージをパージしました
rs-slash-dispatch-modlogs-shown = モデレーションログを表示しました
rs-slash-dispatch-modlogs-hidden = モデレーションログを非表示にしました
rs-slash-dispatch-goal-opened = クリエイターゴールページを開きました。目標の作成と編集は Twitch 上でのみ行えます。
rs-slash-dispatch-sharedchat-opened = 配信マネージャーを開きました。共有チャットはそちらの Stream Together から開始できます。
rs-slash-dispatch-massunban-stopping = 一括 BAN 解除を停止しています...
rs-slash-dispatch-massunban-not-running = 実行中の一括 BAN 解除はありません。
rs-slash-dispatch-massunban-confirm = このチャンネルのすべての永久 BAN を解除します。この操作は取り消せません。
rs-slash-dispatch-massunban-started = 一括 BAN 解除を開始しました（毎秒約 3 件）。/massunban stop で停止します。
rs-slash-dispatch-editor-confirm = エディターは配信タイトル・カテゴリー・広告などを変更できます。{ $user } をエディターにしますか？

rs-slash-dispatch-timer-canceled =
    { $count ->
       *[other] タイマーを { $count } 件キャンセルしました。
    }
rs-slash-dispatch-timer-none = ここで待機中のタイマーはありません。
rs-slash-dispatch-timer-max-delay = タイマーの待機時間は最大 24 時間までです
rs-slash-dispatch-timer-max-depth = タイマーの入れ子は 3 段階までです
rs-slash-dispatch-timer-max-count = 同時に待機できるタイマーは最大 { $count } 件までです
rs-slash-dispatch-timer-scheduled = { $delay } 後に実行: { $line }（/timer stop でキャンセル）

rs-slash-dispatch-setting-use-favorite = お気に入りの変更には /favorite と /unfavorite を使ってください
rs-slash-dispatch-setting-not-found = { $name } という設定はありません
rs-slash-dispatch-setting-badge-list = バッジの並び順やサービスの変更は 設定 > チャット > バッジの並び順 から行ってください。
rs-slash-dispatch-setting-reset-default = { $name } を既定値に戻しました
rs-slash-dispatch-setting-no-default = { $name } には戻せる既定値がありません
rs-slash-dispatch-setting-wrong-type = { $name } には { $got } ではなく { $want } を指定してください

rs-slash-dispatch-favorite-unknown-channel = どのチャンネルか特定できませんでした
rs-slash-dispatch-favorite-need-channel = /{ $cmd }: チャンネルを指定するか開いてください
rs-slash-dispatch-favorite-already = { $name } はすでにお気に入りに登録されています
rs-slash-dispatch-favorite-not = { $name } はお気に入りに登録されていません
rs-slash-dispatch-favorite-failed = { $name } のお気に入りを変更できませんでした
rs-slash-dispatch-favorite-added = { $name } をお気に入りに追加しました
rs-slash-dispatch-favorite-removed = { $name } をお気に入りから削除しました

rs-slash-dispatch-seventv-expired = 7TV セッションの有効期限が切れました。7TV アカウントを再接続してください。
rs-slash-dispatch-seventv-request-failed = 7TV のリクエストに失敗しました。
rs-slash-dispatch-seventv-tag-animated = [アニメーション]
rs-slash-dispatch-seventv-tag-zero-width = [ゼロ幅]
rs-slash-dispatch-seventv-sign-in-desktop = エモートを管理するには、設定・プロフィールで 7TV にサインインしてください。
rs-slash-dispatch-seventv-sign-in-phone = エモートを管理するには、マイページ・コスメで 7TV にサインインしてください。
rs-slash-dispatch-seventv-search-empty = 「{ $query }」に一致する 7TV エモートはありません。
rs-slash-dispatch-seventv-search-results = 「{ $query }」の 7TV エモート: { $results }。/7tv add <id> で追加できます。
rs-slash-dispatch-seventv-cant-edit-desktop = { $login } の 7TV エモートを編集できません。設定・プロフィールからエディター権限のある 7TV アカウントでサインインしてください。
rs-slash-dispatch-seventv-cant-edit-phone = { $login } の 7TV エモートを編集できません。マイページ・コスメからエディター権限のある 7TV アカウントでサインインしてください。
rs-slash-dispatch-seventv-no-active-set = { $login } には有効な 7TV エモートセットがありません
rs-slash-dispatch-seventv-not-found = 「{ $name }」という 7TV エモートが見つかりません。/7tv search { $name } を試してください
rs-slash-dispatch-seventv-added = { $channel } の 7TV エモートに { $emote } を追加しました。
rs-slash-dispatch-seventv-not-in-set = { $name } は { $channel } の 7TV エモートにありません
rs-slash-dispatch-seventv-removed = { $channel } の 7TV エモートから { $emote } を削除しました。
rs-slash-dispatch-seventv-renamed = { $old } を { $new } に名前変更しました。

# Unban requests and whispers (Rust)
rs-unban-requests-not-receiving = このチャンネルはBAN解除リクエストを受け付けていません
rs-unban-requests-already-handled = このリクエストはすでに別の人が対応済みです
rs-unban-requests-not-allowed = BAN解除リクエストに回答できるのはこのチャンネルのモデレーターだけです
rs-unban-requests-other = Twitch で受け付けられませんでした。もう一度お試しください
rs-unban-requests-sign-in-first = 先に Twitch にサインインしてください
rs-whisper-gql-rate-limited = Twitch からリクエストのペースを落とすよう求められました。
rs-whisper-gql-integrity = Twitch のセキュリティチェックによりリクエストが拒否されました。
rs-whisper-gql-unauthorized = twitch.tv のセッションが拒否されました。
rs-whisper-gql-network = Twitch に接続できませんでした: { $error }
rs-whisper-gql-shape = Twitch から予期しない形式の応答が返されました: { $error }
rs-whisper-gql-other = Twitch がリクエストを拒否しました: { $error }
rs-whisper-inbox-privacy-prevent = 送信できません: 相手のプライバシー設定により、あなたからのウィスパーを受信できないようになっています。
rs-whisper-inbox-verified-phone = 送信できません: ウィスパーを送るには、Twitch アカウントに認証済みの電話番号が必要です。
rs-whisper-inbox-could-not-reach = Twitch に接続できませんでした。接続を確認してもう一度お試しください。
rs-whisper-inbox-session-expired = 送信できません: セッションの有効期限が切れました。もう一度サインインしてください。
rs-whisper-inbox-sending-too-fast = 送信ペースが速すぎます。少し待ってからもう一度お試しください。
rs-whisper-inbox-user-not-found = 送信できません: ユーザーが見つかりません。
rs-whisper-inbox-cannot-send-reason = 送信できません: { $reason }
rs-whisper-inbox-send-failed = メッセージを送信できませんでした。もう一度お試しください。
rs-whisper-recipients-daily-limit = Twitch では1日に新しくウィスパーを送れる相手は { $count } 人までです
rs-whisper-send-not-delivered = Twitch はこのウィスパーを配信しませんでした。
rs-whisper-send-switched = 送信される前にアカウントを切り替えました。
rs-whisper-send-signed-out-before = 送信される前にサインアウトしました。
rs-whisper-send-not-signed-in = Twitch にサインインしていません。
rs-whisper-send-only-not-delivered = 配信されなかったウィスパーのみ再送信できます。
rs-whisper-send-too-long = ウィスパーは最大 { $max } 文字までです（現在 { $len } 文字）。
rs-whisper-send-other-account-named = このウィスパーは { $name } 宛てに届きました。返信するにはそのアカウントに切り替えてください。
rs-whisper-send-other-account = このウィスパーは別のアカウント宛てに届きました。返信するにはそのアカウントに切り替えてください。
rs-whisper-send-discarded = このウィスパーは破棄されました。
rs-whisper-send-empty = 送信するメッセージを入力してください。
rs-whisper-send-user-not-found = 送信できません: Twitch でユーザーが見つかりませんでした。
rs-whisper-send-only-discard-not-delivered = 配信されなかったウィスパーのみ破棄できます。
rs-whisper-store-message-deleted = メッセージは削除されました
rs-whisper-sync-session-problem = ウィスパーを読み込むには twitch.tv にもう一度サインインしてください
rs-whisper-sync-not-signed-in = Twitch にサインインしていません。
rs-whisper-sync-timed-out = Twitch からの応答に時間がかかりすぎました。しばらくしてからもう一度お試しください。
rs-whisper-sync-security-check-failed = Twitch のセキュリティチェックから応答がありませんでした。しばらくしてからもう一度お試しください。

# Rust S07: accounts, bits, identity, recap, 7TV cosmetics, SN cosmetics, watch streak, plugin host, badge earn

rs-accounts-open-browser-failed = ブラウザーを開けませんでした: { $error }
rs-accounts-signin-failed = サインインがキャンセルされたか失敗しました: { $error }
rs-accounts-state-mismatch = サインインを確認できませんでした（状態が一致しません）。もう一度お試しください。
rs-accounts-no-auth-code = Twitch から認証コードが返されませんでした。

rs-bits-cheermotes-not-loaded = このチャンネルのチアーモートがまだ読み込まれていません。少し待ってからもう一度お試しください。
rs-bits-no-cheer = このメッセージにチアーが含まれていません。
rs-bits-disabled = このチャンネルではビッツが無効になっています。
rs-bits-get-bits = ビッツを入手

rs-identity-no-account-token = アカウント { $id } のトークンがありません: { $error }
rs-identity-no-twitch-token = Twitch トークンがありません: { $error }
rs-identity-request-failed = リクエストに失敗しました: { $error }
rs-identity-write-failed = アイデンティティの保存に失敗しました（{ $status }）: { $body }
rs-identity-bad-response = 応答の形式が不正です: { $error }

rs-recap-not-signed-in = Recap を共有するには Twitch にサインインしてください。
rs-recap-not-ready = Recap はまだ共有できる状態ではありません。
rs-recap-copy-desktop-only = 「画像をコピー」はデスクトップ専用です。ここでは「共有」を使ってください。
rs-recap-share-phone-only = 「共有」はモバイル専用です。ここでは「画像をコピー」または「画像を保存」を使ってください。
rs-recap-draw-failed = Recap 画像を生成できませんでした。もう一度お試しください。
rs-recap-copy-failed = 画像をコピーできませんでした。
rs-recap-save-failed = 画像を保存できませんでした。
rs-recap-link-failed = リンクをコピーできませんでした。
rs-recap-download-failed = Twitch の Recap 画像を取得できませんでした。もう一度お試しください。
rs-recap-no-streamnook = StreamNook の統計は最新の Recap に表示されます。
rs-recap-sign-in-first = 先に Twitch にサインインしてください。

rs-seventv-cosmetics-connected = 7TV に接続しました！
rs-seventv-cosmetics-window-closing = このウィンドウは自動的に閉じます...
rs-seventv-cosmetics-connect-title = 7TV アカウントを接続
rs-seventv-cosmetics-connect-account-title = このアカウントに 7TV を接続
rs-seventv-cosmetics-invalid-url = 無効な URL です: { $error }
rs-seventv-cosmetics-create-window-failed = ウィンドウを作成できませんでした: { $error }
rs-seventv-cosmetics-image-unreadable = その画像を読み込めませんでした。
rs-seventv-cosmetics-image-too-large = 画像のサイズが 7 MB を超えています。
rs-seventv-cosmetics-image-format = PNG、JPG、GIF、WebP、または AVIF 形式の画像を使ってください。

rs-sn-cosmetics-equip-badge-failed = そのバッジを装備できませんでした。

rs-watch-streak-auth-token-failed = 認証トークンを取得できませんでした: { $error }
rs-watch-streak-gql-request-failed = GQL リクエストに失敗しました: { $error }
rs-watch-streak-gql-http-status = GQL が HTTP { $status } を返しました
rs-watch-streak-read-response-failed = 応答を読み込めませんでした: { $error }
rs-watch-streak-parse-response-failed = 応答を解析できませんでした: { $error }
rs-watch-streak-share-refused = Twitch によって共有が拒否されました: { $reason }
rs-watch-streak-share-no-result = Twitch から共有の結果が返されませんでした

rs-plugin-install-fetch-failed = { $url } の取得に失敗しました: { $error }
rs-plugin-install-fetch-http = { $url } の取得に失敗しました: HTTP { $status }
rs-plugin-install-read-failed = { $url } の読み込みに失敗しました: { $error }
rs-plugin-install-size-limit = { $url } は上限の { $cap } バイトを超えています
rs-plugin-install-invalid-utf8 = { $url } は有効な UTF-8 ではありません
rs-plugin-install-readme-https = readme_url は https URL である必要があります
rs-plugin-install-changelog-https = changelog_url は https URL である必要があります
rs-plugin-install-index-parse = インデックスの解析エラー: { $error }
rs-plugin-install-index-format = 未対応のインデックス形式です: { $format }
rs-plugin-install-source-key-changed = ソースの署名鍵がローテーション証明なしで変更されました。新しい鍵を信頼する場合のみ、ソースを削除して再追加してください（フィンガープリント { $fingerprint }）
rs-plugin-install-source-key-no-prev-sig = ソースは署名鍵をローテーションしましたが、古い鍵による2つ目の署名がありません
rs-plugin-install-not-listed = プラグイン「{ $pluginId }」はこのソースに掲載されていません
rs-plugin-install-no-platform-build = 「{ $pluginId }」にはこのプラットフォーム向けのビルドがありません
rs-plugin-install-author-key-changed = 作者の署名鍵がローテーション証明なしで変更されました（新しいフィンガープリント { $fingerprint }）。インストールをブロックしました
rs-plugin-install-author-key-no-prev-sig = 作者は署名鍵をローテーションしましたが、古い鍵による2つ目の署名がありません
rs-plugin-install-invalid-zip = アーティファクトが有効な ZIP ではありません: { $error }
rs-plugin-install-unpack-failed = アーティファクトの展開に失敗しました: { $error }
rs-plugin-install-no-manifest = アーティファクトのルートに plugin.toml がありません
rs-plugin-install-manifest-mismatch = アーティファクトのマニフェストがインデックス項目（ID、バージョン、またはティア）と一致しません
rs-plugin-install-missing-entry = アーティファクトに指定されたエントリー「{ $entry }」が含まれていません
rs-plugin-install-make-executable-failed = プラグインのエントリーを実行可能にできませんでした: { $error }
rs-plugin-install-missing-ui-entry = アーティファクトに指定された ui_entry「{ $uiEntry }」が含まれていません
rs-plugin-install-folder-not-found = フォルダーが見つかりません: { $error }
rs-plugin-install-folder-no-manifest = { $dir } に plugin.toml がありません
rs-plugin-install-folder-missing-entry = フォルダーに指定されたエントリー「{ $entry }」が含まれていません
rs-plugin-install-folder-missing-ui-entry = フォルダーに指定された ui_entry「{ $uiEntry }」が含まれていません
rs-plugin-install-clear-leftovers-failed = 前回の更新の残存ファイルを削除できませんでした: { $error }
rs-plugin-install-move-installed-failed = インストール済みバージョンを退避できませんでした: { $error }
rs-plugin-install-move-artifact-failed = 検証済みアーティファクトを配置できませんでした: { $error }

rs-plugin-manifest-unknown-tier = 不明なティア「{ $tier }」です（A、B、C のいずれかを指定してください）
rs-plugin-manifest-parse-error = マニフェストの解析エラー: { $error }
rs-plugin-manifest-id-too-long = プラグイン ID は 64 文字以内にする必要があります
rs-plugin-manifest-id-invalid = プラグイン ID「{ $id }」は有効なリバース DNS 識別子ではありません
rs-plugin-manifest-name-length = プラグイン名は 1〜40 文字にする必要があります
rs-plugin-manifest-version-invalid = プラグインのバージョンが有効な semver ではありません: { $error }
rs-plugin-manifest-description-too-long = 説明は 200 文字以内にする必要があります
rs-plugin-manifest-homepage-https = ホームページは https URL である必要があります
rs-plugin-manifest-host-min-invalid = host_min が有効な semver ではありません: { $error }
rs-plugin-manifest-ui-caps-not-empty = UI プラグインの [capabilities] リストは空である必要があります（UI_PLUGINS.md を参照）
rs-plugin-manifest-ui-entry-process-only = UI プラグインのモジュールは `entry` です。`ui_entry` はプロセスプラグイン専用です
rs-plugin-manifest-wasm-reserved = runtime.kind 'wasm' は予約されており、このホストでは未対応です
rs-plugin-manifest-unknown-runtime-kind = 不明な runtime.kind「{ $kind }」です
rs-plugin-manifest-socket-reserved = runtime.transport 'socket' は予約されており、このホストでは未対応です
rs-plugin-manifest-unknown-transport = 不明な runtime.transport「{ $transport }」です
rs-plugin-manifest-entry-relative = runtime.entry はプラグインフォルダー内の相対パスである必要があります
rs-plugin-manifest-ui-entry-relative = runtime.ui_entry はプラグインフォルダー内の相対パスである必要があります
rs-plugin-manifest-unknown-event = 不明なイベント権限「{ $cap }」です（新しい StreamNook が必要ですか？）
rs-plugin-manifest-unknown-host-method = 不明なホストメソッド権限「{ $cap }」です（新しい StreamNook が必要ですか？）
rs-plugin-manifest-unknown-credential = 不明な認証情報の種類「{ $cap }」です（新しい StreamNook が必要ですか？）
rs-plugin-manifest-invalid-network = capabilities.network は 'none' または 'external' である必要があります（指定値: 「{ $value }」）
rs-plugin-manifest-unknown-ui-cap = 不明な UI 権限「{ $cap }」です（新しい StreamNook が必要ですか？）
rs-plugin-manifest-invalid-contribution = コントリビューション「{ $hook }」は 'feature.name' のような名前空間付き ID である必要があります
rs-plugin-manifest-invalid-home = contributes.home「{ $home }」は 'drops.settings' のような名前空間付き ID である必要があります
rs-plugin-manifest-host-version-invalid = ホストバージョン「{ $version }」が有効な semver ではありません: { $error }
rs-plugin-manifest-requires-newer-app = このプラグインには StreamNook { $required } 以降が必要です（現在: { $current }）

rs-plugin-host-not-installed = プラグイン「{ $pluginId }」はインストールされていません
rs-plugin-host-needs-newer-app = { $name } には StreamNook { $version } 以降が必要です
rs-plugin-host-source-https = ソースは https URL である必要があります
rs-plugin-host-source-exists = このソースはすでに追加されています
rs-plugin-host-builtin-source-locked = 組み込みの StreamNook ソースは削除できません
rs-plugin-host-source-not-found = ソースが見つかりません
rs-plugin-host-source-not-added = ソースが見つかりません。先に追加してください
rs-plugin-host-stop-timeout = 「{ $pluginId }」が更新までに停止しませんでした
rs-plugin-host-install-session-missing = インストールセッションが見つかりません（キャンセルされた可能性があります）
rs-plugin-host-disable-first = 先にこのプラグインの既存バージョンを無効にしてください
rs-plugin-host-not-enabled = プラグイン「{ $pluginId }」は有効になっていません
rs-plugin-host-no-ui-module = プラグイン「{ $pluginId }」には UI モジュールがありません
rs-plugin-host-read-module-failed = プラグインモジュール { $path } を読み込めませんでした: { $error }
rs-plugin-host-panel-values-object = パネルの値はオブジェクトである必要があります
rs-plugin-host-unknown-consent = 不明な同意の選択「{ $decision }」です
rs-plugin-host-consent-not-found = 同意リクエストが見つかりません（タイムアウトした可能性があります）
rs-plugin-host-channel-id-required = channel_id が必要です
rs-plugin-host-unknown-stream-event = 不明な配信イベント「{ $event }」です
rs-plugin-host-no-action-handler = アクション「{ $action }」を処理するプラグインがありません
rs-plugin-host-action-handler-stopped = 「{ $action }」を処理するプラグインが実行されていません
rs-plugin-host-action-failed = プラグインが「{ $action }」の処理に失敗しました: { $error }
rs-plugin-host-action-no-response = プラグインから「{ $action }」への応答がありませんでした

rs-plugin-registry-app-data-unavailable = アプリのデータフォルダーを利用できません: { $error }

rs-plugin-signing-invalid-pubkey = 無効な minisign 公開鍵です: { $error }
rs-plugin-signing-invalid-signature = 無効な minisign 署名です: { $error }
rs-plugin-signing-verify-failed = 署名の検証に失敗しました: { $error }
rs-plugin-signing-hash-mismatch = アーティファクトのハッシュが一致しません（期待値: { $expected }、実際: { $actual }）

rs-badge-earn-hours = { $count ->
   *[other] { $count }時間
}
rs-badge-earn-minutes = { $count ->
   *[other] { $count }分間
}
rs-badge-earn-or-list = { $rest }または{ $last }

rs-badge-earn-watch-cat = { $days ->
    [0] Drops が有効な { $category } の配信を{ $duration }視聴します。
   *[other] Drops が有効な { $category } の配信を、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}
rs-badge-earn-watch-participating = { $days ->
    [0] 対象の配信を{ $duration }視聴します。
   *[other] 対象の配信を、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}
rs-badge-earn-watch-one-channel = { $days ->
    [0] { $channel } のチャンネルを{ $duration }視聴します。
   *[other] { $channel } のチャンネルを、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}
rs-badge-earn-watch-one-channel-cat = { $days ->
    [0] { $category } を配信中の { $channel } のチャンネルを{ $duration }視聴します。
   *[other] { $category } を配信中の { $channel } のチャンネルを、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}
rs-badge-earn-watch-channels = { $days ->
    [0] { $channels } を{ $duration }視聴します。
   *[other] { $channels } を、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}
rs-badge-earn-watch-channels-cat = { $days ->
    [0] { $category } を配信中の { $channels } を{ $duration }視聴します。
   *[other] { $category } を配信中の { $channels } を、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}
rs-badge-earn-watch-many-channels = { $days ->
    [0] { $channelCount }個の対象チャンネルのいずれかを{ $duration }視聴します。
   *[other] { $channelCount }個の対象チャンネルのいずれかを、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}
rs-badge-earn-watch-many-channels-cat = { $days ->
    [0] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかを{ $duration }視聴します。
   *[other] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかを、別々の{ $days }日間でそれぞれ{ $duration }視聴します。
}

rs-badge-earn-sub-cat = { $subs ->
    [1] { $category } で配信中の配信者にサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] { $category } で配信中の配信者にサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}
rs-badge-earn-sub-participating = { $subs ->
    [1] 対象の配信者にサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] 対象の配信者にサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}
rs-badge-earn-sub-one-channel = { $subs ->
    [1] { $channel } のチャンネルでサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] { $channel } のチャンネルでサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}
rs-badge-earn-sub-one-channel-cat = { $subs ->
    [1] { $category } を配信中の { $channel } のチャンネルでサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] { $category } を配信中の { $channel } のチャンネルでサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}
rs-badge-earn-sub-channels = { $subs ->
    [1] { $channels } でサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] { $channels } でサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}
rs-badge-earn-sub-channels-cat = { $subs ->
    [1] { $category } を配信中の { $channels } でサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] { $category } を配信中の { $channels } でサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}
rs-badge-earn-sub-many-channels = { $subs ->
    [1] { $channelCount }個の対象チャンネルのいずれかでサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] { $channelCount }個の対象チャンネルのいずれかでサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}
rs-badge-earn-sub-many-channels-cat = { $subs ->
    [1] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかでサブスク登録するか、サブスクを1件贈ります。Prime サブスクは対象外です。
   *[other] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかでサブスク登録するか、サブスクを{ $subs }件贈ります。Prime サブスクは対象外です。
}

rs-badge-earn-sub-watch-cat = { $days ->
    [0] { $subs ->
        [1] { $category } で配信中の配信者にサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } で配信中の配信者にサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] { $category } で配信中の配信者にサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } で配信中の配信者にサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}
rs-badge-earn-sub-watch-participating = { $days ->
    [0] { $subs ->
        [1] 対象の配信者にサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] 対象の配信者にサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] 対象の配信者にサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] 対象の配信者にサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}
rs-badge-earn-sub-watch-one-channel = { $days ->
    [0] { $subs ->
        [1] { $channel } のチャンネルでサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $channel } のチャンネルでサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] { $channel } のチャンネルでサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $channel } のチャンネルでサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}
rs-badge-earn-sub-watch-one-channel-cat = { $days ->
    [0] { $subs ->
        [1] { $category } を配信中の { $channel } のチャンネルでサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } を配信中の { $channel } のチャンネルでサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] { $category } を配信中の { $channel } のチャンネルでサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } を配信中の { $channel } のチャンネルでサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}
rs-badge-earn-sub-watch-channels = { $days ->
    [0] { $subs ->
        [1] { $channels } でサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $channels } でサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] { $channels } でサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $channels } でサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}
rs-badge-earn-sub-watch-channels-cat = { $days ->
    [0] { $subs ->
        [1] { $category } を配信中の { $channels } でサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } を配信中の { $channels } でサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] { $category } を配信中の { $channels } でサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } を配信中の { $channels } でサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}
rs-badge-earn-sub-watch-many-channels = { $days ->
    [0] { $subs ->
        [1] { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}
rs-badge-earn-sub-watch-many-channels-cat = { $days ->
    [0] { $subs ->
        [1] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを1件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを{ $subs }件贈り、その後{ $duration }視聴します。Prime サブスクは対象外です。
    }
   *[other] { $subs ->
        [1] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを1件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
       *[other] { $category } を配信中の { $channelCount }個の対象チャンネルのいずれかでサブスク登録するかサブスクを{ $subs }件贈り、その後別々の{ $days }日間でそれぞれ{ $duration }視聴します。Prime サブスクは対象外です。
    }
}

# Rust services (S08): badges, channel media/relationship/state, closet, member profile, profile view, recap

# badge_index.rs
rs-badge-index-month-january = 1月
rs-badge-index-month-february = 2月
rs-badge-index-month-march = 3月
rs-badge-index-month-april = 4月
rs-badge-index-month-may = 5月
rs-badge-index-month-june = 6月
rs-badge-index-month-july = 7月
rs-badge-index-month-august = 8月
rs-badge-index-month-september = 9月
rs-badge-index-month-october = 10月
rs-badge-index-month-november = 11月
rs-badge-index-month-december = 12月
rs-badge-index-date-month-year = { $year }年{ $month }
rs-badge-index-date-day-month-year = { $year }年{ $month }{ $day }日

# badge_order.rs
rs-badge-order-not-in-order = そのバッジサービスは並び順に含まれていません。

# badge_progress.rs
rs-badge-progress-duration-minutes = { $minutes }分
rs-badge-progress-duration-hours = { $hours }時間
rs-badge-progress-duration-hours-minutes = { $hours }時間{ $minutes }分
rs-badge-progress-days-left = 残り{ $count }日
rs-badge-progress-hours-left = 残り{ $count }時間
rs-badge-progress-ends-within-hour = 1時間以内に終了
rs-badge-progress-unlock-ready = 獲得可能
rs-badge-progress-more-months = 獲得まであと{ $count }か月
rs-badge-progress-of = { $have } / { $goal }
rs-badge-progress-not-enough-time = { $goal }に到達するための残り時間が足りません
rs-badge-progress-months-of = { $months } / { $goal }か月

# badge_service.rs
rs-badge-service-homies-badge = Homies バッジ
rs-badge-service-homies-custom-badge = Homies カスタムバッジ
rs-badge-service-animated-title = { $title }（アニメーション）
rs-badge-service-ffz-badge-id = FFZ バッジ { $id }

# channel_media.rs
rs-channel-media-clipped-by = クリップ作成者: { $name }
rs-channel-media-length-minutes = { $minutes }分
rs-channel-media-length-hours-minutes = { $hours }時間{ $minutes }分
rs-channel-media-views =
    { $count ->
       *[other] { $shown }回視聴
    }
rs-channel-media-just-now = たった今
rs-channel-media-minutes-ago = { $count }分前
rs-channel-media-hours-ago = { $count }時間前
rs-channel-media-yesterday = 昨日
rs-channel-media-days-ago = { $count }日前
rs-channel-media-weeks-ago = { $count }週間前
rs-channel-media-months-ago = { $count }か月前
rs-channel-media-years-ago = { $count }年前

# channel_relationship.rs
rs-channel-relationship-following-today = 今日からフォロー中
rs-channel-relationship-following-days = { $count }日間フォロー中
rs-channel-relationship-following-months = { $count }か月間フォロー中
rs-channel-relationship-following-years = { $count }年間フォロー中
rs-channel-relationship-subscribed-this-month = 今月からサブスク中
rs-channel-relationship-subscribed-months = { $count }か月間サブスク中
rs-channel-relationship-subscribed-before = 過去に{ $count }か月間サブスク

# channel_state.rs
rs-channel-state-gain-watch = 視聴ボーナス
rs-channel-state-gain-claim = ボーナスチェストから獲得
rs-channel-state-gain-watch-streak = 連続視聴ボーナス
rs-channel-state-gain-raid = レイド参加ボーナス
rs-channel-state-gain-prediction = 予想の結果から獲得

# cosmetic_closet.rs
rs-cosmetic-closet-name-required = ルック名を入力してください。
rs-cosmetic-closet-max-looks = クローゼットに保存できるルックは最大{ $count }件です。
rs-cosmetic-closet-not-found = ルックが見つかりません。
rs-cosmetic-closet-drops-signin-required = Twitch バッジを切り替えるには Twitch Drops へのサインインが必要です。
rs-cosmetic-closet-twitch-http = Twitch から HTTP { $status } が返されました
rs-cosmetic-closet-network-error = ネットワークエラー: { $error }
rs-cosmetic-closet-connect-seventv-badge = 7TV バッジを変更するには 7TV を連携してください。
rs-cosmetic-closet-seventv-sub-badge = このバッジを装着するには 7TV サブスクリプションが必要です。
rs-cosmetic-closet-connect-seventv-paint = 7TV ペイントを変更するには 7TV を連携してください。
rs-cosmetic-closet-seventv-sub-paint = このペイントを装着するには 7TV サブスクリプションが必要です。
rs-cosmetic-closet-membership-required = StreamNook メンバーシップが必要です

# cosmetics_registry.rs
rs-cosmetics-registry-unequip-failed = バッジを外せませんでした。

# member_profile.rs
rs-member-profile-age-years = { $count }年
rs-member-profile-age-months = { $count }か月
rs-member-profile-age-years-months = { $years }{ $months }
rs-member-profile-cake-today = 今日はケーキの日です。願いごとをどうぞ。
rs-member-profile-cake-tomorrow = ケーキの日は明日
rs-member-profile-cake-in-days = ケーキの日まであと{ $days }日
rs-member-profile-account-staff = Twitch スタッフ
rs-member-profile-account-partner = パートナー
rs-member-profile-account-affiliate = アフィリエイト
rs-member-profile-account-viewer = 視聴者
rs-member-profile-date-full = { $year }年{ $month }{ $day }日
rs-member-profile-joined = 登録日: { $date }
rs-member-profile-cosmetics-paints = ペイント{ $count }個
rs-member-profile-cosmetics-badges = バッジ{ $count }個
rs-member-profile-cosmetics-caption = { $paints }、{ $badges }、StreamNook { $streamnook }個
rs-member-profile-hours-watched = { $hours }時間視聴
rs-member-profile-emote-totals =
    { $count ->
       *[other] エモート{ $unique }種 · { $used }回使用
    }

# profile_cache_service.rs
rs-profile-cache-service-ffz-badge = FFZ バッジ
rs-profile-cache-service-chatterino-badge = Chatterino バッジ
rs-profile-cache-service-homies-badge = Homies バッジ

# profile_view.rs
rs-profile-view-badge-fallback = バッジ
rs-profile-view-rank-ethereal = エーテル
rs-profile-view-rank-mythic = ミシック
rs-profile-view-rank-ascendant = アセンダント
rs-profile-view-rank-founder = 創設メンバー
rs-profile-view-rank-member = メンバー
rs-profile-view-famous-42 = 究極の答え
rs-profile-view-famous-67 = シックスセブン
rs-profile-view-famous-69 = ナイス
rs-profile-view-famous-141 = 潜伏開始
rs-profile-view-famous-404 = 見つかりません
rs-profile-view-famous-420 = ブレイズイット
rs-profile-view-famous-1337 = リート
rs-profile-view-famous-9000 = 戦闘力9000超え
rs-profile-view-group-other = その他
rs-profile-view-color-blue = ブルー
rs-profile-view-color-blue-violet = ブルーバイオレット
rs-profile-view-color-cadet-blue = カデットブルー
rs-profile-view-color-chocolate = チョコレート
rs-profile-view-color-coral = コーラル
rs-profile-view-color-dodger-blue = ドジャーブルー
rs-profile-view-color-firebrick = ファイアブリック
rs-profile-view-color-golden-rod = ゴールデンロッド
rs-profile-view-color-green = グリーン
rs-profile-view-color-hot-pink = ホットピンク
rs-profile-view-color-orange-red = オレンジレッド
rs-profile-view-color-red = レッド
rs-profile-view-color-sea-green = シーグリーン
rs-profile-view-color-spring-green = スプリンググリーン
rs-profile-view-color-yellow-green = イエローグリーン

# recap_collection.rs
rs-recap-collection-standing-note = { $year }年のリキャップを開いた StreamNook メンバー内
rs-recap-collection-standing-first = StreamNook で一番多く集めました
rs-recap-collection-standing-podium = StreamNook コレクター表彰台入り
rs-recap-collection-standing-top-ten = StreamNook トップ10コレクター
rs-recap-collection-standing-top-hundred = StreamNook トップ100コレクター
rs-recap-collection-standing-top-pct = 上位{ $pct }%
rs-recap-collection-standing-elite = StreamNook のエリートコレクター
rs-recap-collection-standing-most = ほとんどの StreamNook メンバーより多く収集
rs-recap-collection-supporter-months =
    { $count ->
       *[other] か月 StreamNook をサポート
    }
rs-recap-collection-rarest-one = 所持しているのはたった1人
rs-recap-collection-rarest-many =
    { $count ->
       *[other] 所持しているのはわずか{ $shown }人
    }
rs-recap-collection-new-twitch =
    { $count ->
       *[other] 個の新しい Twitch バッジ
    }
rs-recap-collection-collected = { $total }個中{ $owned }個収集済み
rs-recap-collection-paints =
    { $count ->
       *[other] ペイント{ $shown }個
    }
rs-recap-collection-badges =
    { $count ->
       *[other] バッジ{ $shown }個
    }
rs-recap-collection-new-seventv = 7TV で新規獲得
rs-recap-collection-seventv-split = { $paints }、{ $badges }
rs-recap-collection-seventv-total = 合計 { $paints } と { $badges }
rs-recap-collection-rank-minimalist-name = ミニマリスト
rs-recap-collection-rank-minimalist-line = 棚に新しいものはなし。実に禅の境地です。
rs-recap-collection-rank-monk-name = 修行僧
rs-recap-collection-rank-monk-line = キラキラした誘惑をすべて耐え抜きました。
rs-recap-collection-rank-clean-slate-name = 白紙の棚
rs-recap-collection-rank-clean-slate-line = 新しいバッジはゼロ。見事な自制心です。
rs-recap-collection-rank-window-shopper-name = ウィンドウショッパー
rs-recap-collection-rank-window-shopper-line = 棚にちょこんと飾れる一品です。
rs-recap-collection-rank-casual-browser-name = 気まぐれウォッチャー
rs-recap-collection-rank-casual-browser-line = だいたい眺めているだけです。
rs-recap-collection-rank-dabbler-name = ちょいコレクター
rs-recap-collection-rank-dabbler-line = あっちで1つ、こっちで1つ。
rs-recap-collection-rank-collector-name = コレクター
rs-recap-collection-rank-collector-line = 棚がいい感じに埋まってきました。
rs-recap-collection-rank-curator-name = キュレーター
rs-recap-collection-rank-curator-line = センスのいい小さなコレクションです。
rs-recap-collection-rank-badge-hunter-name = バッジハンター
rs-recap-collection-rank-badge-hunter-line = いいドロップを見逃しませんね。
rs-recap-collection-rank-hoarder-name = 収集魔
rs-recap-collection-rank-hoarder-line = もっと大きな棚が必要になりそうです。
rs-recap-collection-rank-magpie-name = カササギ
rs-recap-collection-rank-magpie-line = 光るものは全部あなたのものです。
rs-recap-collection-rank-stockpiler-name = 備蓄マスター
rs-recap-collection-rank-stockpiler-line = どのイベントも、どのドロップも網羅。
rs-recap-collection-rank-completionist-name = コンプ勢
rs-recap-collection-rank-completionist-line = もはやバッジの方から集まってきています。
rs-recap-collection-rank-archivist-name = アーキビスト
rs-recap-collection-rank-archivist-line = すべてのドロップを分類・保管済みです。
rs-recap-collection-rank-trophy-case-name = トロフィーケース
rs-recap-collection-rank-trophy-case-line = 棚が限界を迎えたのでケースを作りました。
rs-recap-collection-rank-vault-keeper-name = 宝物庫の番人
rs-recap-collection-rank-vault-keeper-line = とっくの昔に棚では収まらなくなりました。
rs-recap-collection-rank-museum-curator-name = 博物館長
rs-recap-collection-rank-museum-curator-line = 入場料は入口で5ドルです。
rs-recap-collection-rank-dragon-name = ドラゴン
rs-recap-collection-rank-dragon-line = バッジの山の上で眠っています。
rs-recap-collection-rank-living-legend-name = 生ける伝説
rs-recap-collection-rank-living-legend-line = Twitch があなたの名前を冠したバッジを作るべきです。
rs-recap-collection-rank-final-boss-name = ラスボス
rs-recap-collection-rank-final-boss-line = もう集めるものは残っていません。たぶん。
rs-recap-collection-rank-hall-of-famer-name = 殿堂入り
rs-recap-collection-rank-hall-of-famer-line = コレクションがさらにコレクションを持っています。
rs-recap-collection-haul-label =
    { $count ->
       *[other] コレクションに新しく追加
    }
rs-recap-collection-accolades-earned =
    { $count ->
       *[other] { $year }年に獲得した StreamNook 称号
    }

# recap_hours_math.rs
rs-recap-hours-math-days = 日間ぶっ通し
rs-recap-hours-math-movies = 本の映画を連続鑑賞
rs-recap-hours-math-seasons = シーズン分のドラマ
rs-recap-hours-math-flights = 回の長距離フライト
rs-recap-hours-math-weeks = 週分の週40時間労働
rs-recap-hours-math-lead =
    { $count ->
       *[other] { $shown }時間は
    }

# recap_memes.rs
rs-recap-memes-verdict-zero-title = ミームゼロ地帯
rs-recap-memes-verdict-zero-line = チャットの人気エモートが1つもありません。本当にオンラインでしたか？
rs-recap-memes-verdict-tourist-title = 観光客
rs-recap-memes-verdict-tourist-line = ミームを1つか2つ見かけた程度。安全な距離から。
rs-recap-memes-verdict-casual-title = ライト層チャッター
rs-recap-memes-verdict-casual-line = チャットについていけるくらいは把握しています。
rs-recap-memes-verdict-fluent-title = チャット上級者
rs-recap-memes-verdict-fluent-line = チャット語が話せます。だいたい。
rs-recap-memes-verdict-online-title = 常時オンライン勢
rs-recap-memes-verdict-online-line = たまには外の空気を吸いましょう。リスペクトを込めて。
rs-recap-memes-verdict-royalty-title = ミーム界の王族
rs-recap-memes-verdict-royalty-line = 文化の一部ではありません。あなた自身が文化です。
rs-recap-memes-uses =
    { $count ->
       *[other] { $shown }回使用
    }
rs-recap-memes-known-label = チャットの人気エモート上位 { $count } 個のうち、あなたの語彙に入った数

# Rust Recap, 7TV auth/events, and Twitch profile edit (S09)

# Share image kicker for the year's badge and paint collection panel
rs-recap-share-image-haul-kicker = { $year }年の収穫
rs-recap-share-image-meme-fluency-kicker = ミーム力
rs-recap-share-image-most-watched-kicker = StreamNookで最も視聴
rs-recap-share-image-top-emotes-kicker = StreamNookでよく使ったエモート
rs-recap-share-image-twitch-title = Twitch Recap
# Unit label under the big total hours number on the Twitch Recap share card
rs-recap-share-image-hours-watched =
    { $count ->
       *[other] 時間視聴
    }
# Unit label under the total days number on the Twitch Recap share card
rs-recap-share-image-days-watched =
    { $count ->
       *[other] 日間視聴
    }
# Unit label under the total messages number on the Twitch Recap share card
rs-recap-share-image-messages-sent =
    { $count ->
       *[other] 件のメッセージ送信
    }
rs-recap-share-image-top-channels-kicker = トップチャンネル
rs-recap-share-image-top-category-kicker = トップカテゴリー
rs-recap-share-image-top-emote-kicker = トップエモート
# Capsule pill indicating StreamNook all-time counters on the share card
rs-recap-share-image-all-time-pill = 全期間
# Clarified StreamNook stat label when shown beside Twitch annual stats
rs-recap-share-image-both-streams =
    { $count ->
       *[other] 件のStreamNook配信
    }
# Clarified StreamNook stat label when shown beside Twitch annual stats
rs-recap-share-image-both-messages =
    { $count ->
       *[other] 件のStreamNookメッセージ
    }
rs-recap-share-image-both-title = Recap
# Unit label under the Twitch hours number on the side-by-side share card
rs-recap-share-image-hours-in-year =
    { $count ->
       *[other] 時間（{ $year }年）
    }
rs-recap-share-image-on-twitch-kicker = Twitch で
rs-recap-share-image-on-streamnook-kicker = StreamNook で
# Unit label under the StreamNook hours number on the side-by-side share card
rs-recap-share-image-hours-all-time =
    { $count ->
       *[other] 時間（全期間）
    }
rs-recap-share-image-top-on-twitch-kicker = { $year }年の Twitch トップ

# Unit label under the streams watched stat tile in the StreamNook recap
rs-recap-streamnook-stat-streams =
    { $count ->
       *[other] 件の配信を視聴
    }
# Unit label under the messages sent stat tile in the StreamNook recap
rs-recap-streamnook-stat-messages =
    { $count ->
       *[other] 件のメッセージ送信
    }
rs-recap-streamnook-stat-points = 代わりに回収したチャンネルポイント
# Unit label under the accolades earned stat tile in the StreamNook recap
rs-recap-streamnook-stat-accolades =
    { $count ->
       *[other] 件のアコレードを獲得
    }
rs-recap-streamnook-hours =
    { $count ->
       *[other] { $shown } 時間
    }
rs-recap-streamnook-uses =
    { $count ->
       *[other] { $shown } 回使用
    }
rs-recap-streamnook-emotes-summary =
    { $uses_count ->
       *[other] { $unique } 種類のエモート、計 { $uses } 回使用
    }
# Unit label under the hero hours number on the StreamNook recap card
rs-recap-streamnook-hours-watched =
    { $count ->
       *[other] 時間 StreamNook で視聴
    }
rs-recap-streamnook-member-number = メンバー #{ $number }

rs-seventv-auth-service-no-token-for-account = アカウント { $account } の 7TV トークンがありません
rs-seventv-auth-service-picture-unreadable = 7TV はその画像を読み込めませんでした。
rs-seventv-auth-service-picture-sub-required = カスタム 7TV プロフィール画像には 7TV サブスクリプションが必要です。
rs-seventv-auth-service-picture-processing = 前回の 7TV 画像はまだ処理中です。表示されてからもう一度お試しください。
rs-seventv-auth-service-picture-too-large = 画像サイズが 7 MB を超えています。
rs-seventv-auth-service-picture-rate-limit = アップロード回数が多すぎます。しばらくしてからもう一度お試しください。
rs-seventv-auth-service-picture-refused = 7TV がその画像を受け付けませんでした。少ししてからもう一度お試しください。

# Fallback actor name when a 7TV emote set update does not name who made the edit
rs-seventv-eventapi-someone = 誰か

rs-twitch-profile-edit-bio-too-long = 自己紹介は最大 { $max } 文字までです。
rs-twitch-profile-edit-name-only-cap = 変更できるのは名前の大文字・小文字のみです。
rs-twitch-profile-edit-name-cooldown = 名前の変更はしばらく経ってから再度行えます。
rs-twitch-profile-edit-name-length = その名前の長さが正しくありません。
rs-twitch-profile-edit-name-unavailable = その名前は使用できません。
rs-twitch-profile-edit-name-invalid-chars = その名前には Twitch で使用できない文字が含まれています。
rs-twitch-profile-edit-bio-too-long-twitch = その自己紹介は Twitch の文字数上限を超えています。
rs-twitch-profile-edit-bio-rejected = Twitch がその自己紹介を受け付けませんでした。
rs-twitch-profile-edit-reauth-needed = この変更を行う前に、twitch.tv でパスワードを確認してください。
rs-twitch-profile-edit-too-many-changes = 短時間に多くの変更が行われました。少ししてからもう一度お試しください。
rs-twitch-profile-edit-save-failed = Twitch に変更を保存できませんでした。少ししてからもう一度お試しください。
rs-twitch-profile-edit-image-unreadable = その画像を読み込めませんでした。
rs-twitch-profile-edit-image-too-large = 画像サイズが 10 MB を超えています。
rs-twitch-profile-edit-image-format = PNG、JPG、または GIF 画像を使用してください。
rs-twitch-profile-edit-image-upload-failed = 画像をアップロードできませんでした。少ししてからもう一度お試しください。

rs-twitch-recap-hours =
    { $count ->
       *[other] { $shown } 時間
    }
rs-twitch-recap-hours-watched =
    { $count ->
       *[other] { $shown } 時間視聴
    }
rs-twitch-recap-save-failed = 保存できませんでした。もう一度お試しください。

rs-twitch-recap-story-intro-title = Twitch で過ごした { $year } 年
rs-twitch-recap-story-across-days =
    { $count ->
       *[other] { $shown } 日間にわたって
    }
rs-twitch-recap-story-top-channels = よく見たチャンネル
rs-twitch-recap-story-top-10-percent = 上位 10%
rs-twitch-recap-story-top-category-one = あなたの1位カテゴリー
rs-twitch-recap-story-top-categories = よく見たカテゴリー
rs-twitch-recap-story-emote-used =
    { $count ->
       *[other] { $shown } 回使用
    }
rs-twitch-recap-story-chat-title = あなたのチャット
rs-twitch-recap-story-messages =
    { $count ->
       *[other] { $shown } 件のメッセージ
    }
# Unit label under the hype trains stat tile in the Twitch Recap community card
rs-twitch-recap-story-stat-hype-trains =
    { $count ->
       *[other] 回のハイプトレインに参加
    }
# Unit label under the gifted subs stat tile in the Twitch Recap community card
rs-twitch-recap-story-stat-subs-gifted =
    { $count ->
       *[other] 件のサブスクをギフト
    }
# Unit label under the clips made stat tile in the Twitch Recap community card
rs-twitch-recap-story-stat-clips-made =
    { $count ->
       *[other] 件のクリップを作成
    }
rs-twitch-recap-story-community-title = あなたのコミュニティ
rs-twitch-recap-story-top-clip = あなたのトップクリップ
rs-twitch-recap-story-views =
    { $count ->
       *[other] { $shown } 回視聴
    }
rs-twitch-recap-story-superfan = スーパーファン到達
rs-twitch-recap-story-years-title = あなたの Twitch での年別記録

# Rust S10: android_notify, account_automations, account_automations_p2, drops, notification_mirror, sounds, models/automations

rs-android-notify-new-badge = 新しいバッジ: { $name }
rs-android-notify-reply-failed = メッセージを送信できませんでした。もう一度お試しください。

rs-account-automations-starting = オートメーションを起動中です
rs-account-automations-newer-version = 新しい StreamNook で作成されたため、ここでは変更できません
rs-account-automations-changed-elsewhere = 別のウィンドウで変更されました
rs-account-automations-fix-marked-fields = このルールをオンにする前に、印の付いた項目を修正してください
rs-account-automations-rule-gone = そのルールは見つかりません
rs-account-automations-rule-damaged = そのルールは破損しています
rs-account-automations-sign-in-first = 先に Twitch にサインインしてください
rs-account-automations-nothing-converted = 変換された項目はありません
rs-account-automations-status-failed = オートメーションの状態取得に失敗しました: { $error }
rs-account-automations-nothing-saved = 保存された項目はありません
rs-account-automations-sign-in-to-add = ルールを追加するにはサインインしてください
rs-account-automations-no-such-template = そのテンプレートは見つかりません
rs-account-automations-sign-in-for-rewards = 報酬を見るには Twitch にサインインしてください

rs-account-automations-p2-desktop-only = フォルダを開く機能はデスクトップアプリ専用です。スマホでは「ログを共有」を使ってください。
rs-account-automations-p2-log-folder-unavailable = ログフォルダを利用できません

rs-notification-mirror-whisper-placeholder = { $name } にウィスパー
rs-notification-mirror-reply-placeholder = { $name } に返信
rs-notification-mirror-test-body = システム通知がオンになっています。StreamNook がバックグラウンドにあるときに表示されます。
rs-notification-mirror-reply-failed-title = { $name } への返信を送信できませんでした
rs-notification-mirror-cheers-in-chat = ビッツの送信は StreamNook のチャット入力欄から行ってください。
rs-notification-mirror-message-rejected = Twitch がメッセージを受け付けませんでした。

rs-sounds-create-folder-failed = サウンドフォルダを作成できませんでした: { $error }
rs-sounds-unsupported-type = このファイル形式はサポートされていないサウンドです (mp3, wav, ogg, m4a, flac)。
rs-sounds-read-failed = ファイルを読み込めませんでした: { $error }
rs-sounds-not-a-file = ファイルではありません。
rs-sounds-too-large = サウンドが 2 MB を超えています。短いクリップを選んでください。
rs-sounds-copy-failed = サウンドをコピーできませんでした: { $error }
rs-sounds-default-name = カスタムサウンド
rs-sounds-delete-failed = サウンドを削除できませんでした: { $error }

rs-drops-poll-already-voted = この投票にはすでに投票済みです
rs-drops-poll-token-failed = トークンの取得に失敗しました: { $error }
rs-drops-poll-validate-failed = トークンの検証に失敗しました: { $error }
rs-drops-poll-parse-validation-failed = トークン検証結果の解析に失敗しました: { $error }
rs-drops-poll-voter-id-failed = Drops トークンから投票者 ID を取得できませんでした
rs-drops-poll-send-failed = 投票リクエストの送信に失敗しました: { $error }
rs-drops-poll-parse-failed = 投票レスポンスの解析に失敗しました: { $error }
rs-drops-poll-unknown-gql-error = 不明な GQL エラー
rs-drops-poll-vote-failed = 投票に失敗しました: { $error }
rs-drops-poll-vote-rejected = 投票が拒否されました: { $code }

rs-drops-reward-highlight = 自分のメッセージを強調表示
rs-drops-reward-sub-mode = サブスク限定モードでメッセージを送信
rs-drops-reward-random-emote = ランダムなサブエモートをアンロック
rs-drops-reward-choose-emote = アンロックするエモートを選択
rs-drops-reward-modify-emote = エモートをカスタマイズ
rs-drops-reward-gigantify-emote = エモートを巨大化

rs-drops-fetch-rewards-failed = チャンネル報酬の取得に失敗しました: { $error }
rs-drops-redeem-failed = 報酬の引き換えに失敗しました: { $error }
rs-drops-redeem-read-failed = 引き換えレスポンスの読み取りに失敗しました: { $error }
rs-drops-redeem-parse-failed = 引き換えレスポンスの解析に失敗しました: { $error }
rs-drops-unknown-graphql-error = 不明な GraphQL エラー
rs-drops-twitch-gql-error = Twitch GQL エラー: { $error }
rs-drops-err-not-enough-points = チャンネルポイントが不足しています
rs-drops-err-reward-unavailable = この報酬は利用できません
rs-drops-err-max-per-stream = 1 配信あたりの引き換え上限に達しました
rs-drops-err-already-redeemed = この報酬はすでに引き換え済みです
rs-drops-err-cooldown = 報酬はクールダウン中です
rs-drops-err-reward-changed = 報酬の内容が変更されました。報酬メニューを開き直してからもう一度お試しください
rs-drops-err-redemption-code = 引き換えに失敗しました: { $code }
rs-drops-err-unexpected-response = Twitch から予期しない応答が返されました
rs-drops-highlight-send-failed = 強調表示メッセージの送信に失敗しました: { $error }
rs-drops-parse-response-failed = 応答の解析に失敗しました: { $error }
rs-drops-unknown-error = 不明なエラー
rs-drops-err-message-too-long = メッセージが長すぎます
rs-drops-err-highlight-rate-limited = 次の強調表示メッセージを送るまで少し待ってください
rs-drops-err-send-code = 送信に失敗しました: { $code }
rs-drops-err-empty-message = 先にメッセージを入力してください
rs-drops-err-over-500-chars = メッセージが 500 文字を超えています
rs-drops-err-unreachable = Twitch に接続できませんでした。ネットワークを確認してもう一度お試しください
rs-drops-unlock-emote-failed = エモートのアンロックに失敗しました: { $error }
rs-drops-err-emote-unlock-unavailable = エモートのアンロックは利用できません
rs-drops-err-all-emotes-unlocked = すべてのエモートをすでにアンロック済みです
rs-drops-err-unlock-code = アンロックに失敗しました: { $code }
rs-drops-unknown-emote = 不明
rs-drops-fetch-modifiable-failed = カスタマイズ可能なエモートの取得に失敗しました: { $error }
rs-drops-err-this-reward-unavailable = この報酬は利用できません
rs-drops-err-modified-emote-owned = このカスタマイズ済みエモートはすでに所持しています
rs-drops-err-modify-code = カスタマイズに失敗しました: { $code }
rs-drops-err-emote-owned = このエモートはすでに所持しています

rs-automations-post-one-platform = 投稿するルールは 1 つのプラットフォームでのみ動作します
rs-automations-notify-only-platforms = YouTube と TikTok のルールでは通知・ログ・読み上げのみ使え、投稿はできません
rs-automations-twitch-only-action = このアクションは Twitch 専用です
rs-automations-twitch-only-trigger = このトリガーは Twitch 専用です
rs-automations-timers-twitch-only = タイマーは Twitch 配信が必要なため、他のプラットフォームでは使えません
rs-automations-live-twitch-only = 配信のライブ状態を StreamNook に伝えるのは Twitch のみのため、他のプラットフォームでは使えません
rs-automations-channel-vars-twitch-only = {"{"}title{"}"}、{"{"}game{"}"}、{"{"}uptime{"}"} は Twitch 由来の情報のため、他のプラットフォームでは使えません
rs-automations-watching-twitch-only = 視聴中の配信は Twitch 配信です
rs-automations-sign-in-twitch = オートメーションを使うには Twitch にサインインしてください
rs-automations-wrong-event-platform = そのイベントは選択したプラットフォームでは発生しません
rs-automations-wrong-chat-platform = そのチャンネルはこのルールで使用しないプラットフォームのものです
rs-automations-wrong-sender-platform = このプラットフォームのアカウントで送信してください
rs-automations-chatter-words-own-mods = チャット本文（{"{"}message{"}"}、{"{"}1{"}"}、{"{"}*{"}"}）は、自分のチャンネルで自分とモデレーターのみに反応するルールでのみ投稿できます
rs-automations-channel-vars-own-only = {"{"}title{"}"} と {"{"}game{"}"} は自分のチャンネルでのみ投稿できます
rs-automations-badge-vars-only = バッジの詳細はバッジルールでのみ使えます
rs-automations-pattern-empty = 検出するキーワードを入力してください
rs-automations-pattern-too-long = パターンは 200 文字以内にしてください
rs-automations-regex-too-large = このパターンは大きすぎて実行できません
rs-automations-regex-invalid = 有効な正規表現ではありません
rs-automations-timer-needs-chat = 時間ベースのルールにはチャットが必要です。自分のチャンネル、指定チャンネル、または視聴中の配信を選んでください
rs-automations-timer-no-user = 時間ベースのルールではきっかけとなる視聴者がいないため {"{"}user{"}"} は使えません
rs-automations-whisper-rule-actions = ウィスパールールで使えるのは、返信、ウィスパー、指定チャットへの投稿、通知、ログ、待機のみです
rs-automations-chat-message-only = チャットメッセージに対してのみ動作します
rs-automations-timer-range = 5 分から 12 時間の範囲で選んでください
rs-automations-min-messages-max = 1000 メッセージ以下にしてください
rs-automations-clock-time-format = 19:30 のような時刻形式で入力してください
rs-automations-timed-seconds-range = 1 秒から 48 時間の範囲で選んでください
rs-automations-expression-too-long = 条件式は 500 文字以内にしてください
rs-automations-timeout-chat-only = タイムアウトはチャットメッセージに対してのみ動作します
rs-automations-delete-chat-only = 削除はチャットメッセージに対してのみ動作します
rs-automations-pin-chat-only = 固定はチャットメッセージに対してのみ動作します
rs-automations-announce-chat-only = アナウンスはチャットメッセージに対してのみ動作します
rs-automations-lines-empty = 少なくとも 1 行追加してください
rs-automations-lines-max = 候補は最大 20 行までです
rs-automations-line-empty = メッセージを入力してください
rs-automations-line-too-long = 各行は 500 文字以内にしてください
rs-automations-whisper-pick-person = 過去にウィスパーした相手を選んでください
rs-automations-timeout-range = 1 秒から 14 日の範囲で選んでください
rs-automations-kick-timeout-max = Kick のタイムアウトは最大 7 日間です
rs-automations-reason-too-long = 理由は 500 文字以内にしてください
rs-automations-pin-range = 固定時間は 30 秒から 30 分の範囲です
rs-automations-announce-empty = アナウンス内容を入力してください
rs-automations-announce-too-long = 500 文字以内にしてください
rs-automations-announce-color-invalid = アナウンスの色を選択してください
rs-automations-shoutout-trigger = シャウトアウトはチャットメッセージまたはレイドでのみ動作します
rs-automations-pick-channel = チャンネルを選んでください
rs-automations-wait-range = 1 秒から 300 秒の範囲で待機時間を指定してください
rs-automations-whisper-send-chat = 投稿先のチャットを選んでください
rs-automations-rules-max = 保存できるルールは最大 100 件です
rs-automations-name-empty = ルール名を入力してください
rs-automations-name-too-long = 名前は 60 文字以内にしてください
rs-automations-owner-empty = どのアカウントのルールか選んでください
rs-automations-events-empty = 少なくとも 1 つのイベントを選んでください
rs-automations-link-empty = 投稿するリンクを入力してください
rs-automations-link-https = リンクは https:// で始まる必要があります
rs-automations-batch-text-too-long = メッセージは 500 文字以内にしてください
rs-automations-reward-invalid = 報酬を選んでください
rs-automations-channels-empty = 少なくとも 1 つのチャンネルを選んでください
rs-automations-channels-max = 1 つのルールで監視できるのは最大 25 チャンネルです
rs-automations-engine-chats-max = すべてのルール合計で監視できるのは最大 50 チャットです
rs-automations-hours-time-format = 09:30 のような時刻形式で入力してください
rs-automations-actions-empty = 少なくとも 1 つのアクションを追加してください
rs-automations-actions-max = 1 つのルールで実行できるアクションは最大 5 つです
rs-automations-badge-no-reply = バッジルールではメッセージ投稿や通知のみ可能で、返信はできません
rs-automations-edge-no-reply = ここには返信元のメッセージがないため、代わりにメッセージを投稿してください
rs-automations-line-slash-prefix = 行の先頭に / や . は使えません
rs-automations-speak-empty = 読み上げる内容を入力してください
rs-automations-speak-too-long = 300 文字以内にしてください
rs-automations-highlight-color-invalid = 色を選んでください
rs-automations-highlight-message-only = ハイライトは特定の言葉が発言されたときのみ動作します
rs-automations-highlight-no-watching = ハイライトは視聴中の配信には連動できません
rs-automations-highlight-no-live = ハイライトは配信がライブ中になるのを条件にできません
rs-automations-highlight-no-away = ハイライトは離席中を条件にできません
rs-automations-highlight-no-hours = ハイライトは時間帯条件を使えません
rs-automations-send-as-empty = 実行するアカウントを選んでください
rs-automations-max-per-hour-range = 1 時間あたり 1 回から 120 回の範囲で選んでください
rs-automations-max-wait-seconds = 最大待機時間は 130 秒以内にしてください
rs-automations-cooldown-max = クールダウンは 30 日以内にしてください

# Rust account automations S11 (badges, claim client, claims, command, compile, doors, executor)

rs-badges-gallery-too-old = スキップ: バッジ一覧が古すぎます
rs-badges-not-a-link = リンクではありません
rs-badges-https-only = リンクは https:// で始まる必要があります
rs-badges-local-link = リンクに IP アドレスやプライベートネットワークは指定できません

rs-claim-client-pool-full = 現在 StreamNook の応答が遅くなっています
rs-claim-client-busy = StreamNook が混み合っています。ルールは少し待機します
rs-claim-client-skipped = StreamNook で確認できませんでした。スキップしました

rs-claims-build-failed = 他のデバイスとのルール確認を作成できませんでした
rs-claims-no-room = StreamNook が見つけられるよう、チャンネルを選び直してください

rs-command-not-allowed = オートメーションでは一覧にあるコマンドのみ実行できます
rs-command-no-channel = コマンドに別のチャンネルは指定できません
rs-command-needs-slash = コマンドは / で始めてください
rs-command-needs-text = コマンドの後にテキストを入力してください
rs-command-slow-range = 低速モードは 3〜120 秒の範囲で指定してください
rs-command-followers-max = フォロワー限定モードは最長 3 か月までです
rs-command-followers-duration = 10m、2h、1d のような期間を指定してください
rs-command-marker-max = マーカーは 140 文字以内にしてください
rs-command-title-max = タイトルは 140 文字以内にしてください
rs-command-own-timed-only = 自分のチャンネルで所有者として実行するタイマーまたは時刻ルールでのみ使えます
rs-command-no-chatter-text = 視聴者の発言内容でコマンドを制御することはできません

rs-compile-newer-build = より新しいバージョンの StreamNook で作成されました
rs-compile-regex-too-large = このパターンは大きすぎて実行できません
rs-compile-regex-invalid = 有効な正規表現ではありません
rs-compile-pick-channel = 監視するチャンネルを選択してください
rs-compile-waiting-main = @{ $login } がメインアカウントになるのを待機中
rs-compile-sign-in-generic = このルールを実行するには該当アカウントでサインインしてください
rs-compile-sign-in-as = このルールを実行するには @{ $login } としてサインインしてください
rs-compile-only-twitch-live = 配信中かどうかを StreamNook に通知できるのは Twitch のみです。「配信中のみ」をオフにしてください
rs-compile-connect-platform = このルールを実行するには { $platform } を連携してください
rs-compile-connect-unknown-platform = このルールを実行するにはそのプラットフォームを連携してください
rs-compile-platform-other-account = { $platform } は別のアカウントでサインインしています
rs-compile-unknown-platform-other-account = そのプラットフォームは別のアカウントでサインインしています
rs-compile-waiting-platform-account = { $platform } アカウントを待機中

rs-compile-duration-hours = { $count ->
   *[other] { $count }時間
}
rs-compile-duration-minutes = { $count ->
   *[other] { $count }分
}
rs-compile-duration-seconds = { $count ->
   *[other] { $count }秒
}
rs-compile-list-item = { $head }、{ $next }
rs-compile-list-and = { $head }、{ $tail }
rs-compile-list-or = { $head }または{ $tail }

rs-compile-when-msg-any-word = メッセージに「{ $pattern }」のいずれかの単語が含まれるとき
rs-compile-when-msg-all-words = メッセージに「{ $pattern }」のすべての単語が含まれるとき
rs-compile-when-msg-phrase = メッセージにフレーズ「{ $pattern }」が含まれるとき
rs-compile-when-msg-contains = メッセージに「{ $pattern }」が含まれるとき
rs-compile-when-msg-starts-with = メッセージが「{ $pattern }」で始まるとき
rs-compile-when-msg-exact = メッセージが「{ $pattern }」と完全一致するとき
rs-compile-when-msg-regex = メッセージが正規表現「{ $pattern }」に一致するとき
rs-compile-when-mention-or-reply = メンションまたは返信されたとき
rs-compile-when-mention = メンションされたとき
rs-compile-when-first-message = 初見メッセージが投稿されたとき
rs-compile-when-channel-event-any = チャンネルイベント発生時
rs-compile-when-channel-event = { $events }があったとき
rs-compile-when-whisper = やり取りしたことがある相手からウィスパーを受信したとき
rs-compile-when-timer = { $duration }ごと
rs-compile-when-clock = { $time }になったとき
rs-compile-when-uptime = 配信時間が{ $duration }に達したとき
rs-compile-when-delay = チャットを開いてから{ $duration }後
rs-compile-when-follow = フォローされたとき
rs-compile-when-reward-one = 指定の報酬が引き換えられたとき
rs-compile-when-reward-any = いずれかの報酬が引き換えられたとき
rs-compile-when-poll = 投票を開始したとき
rs-compile-when-prediction = 予想を開始したとき
rs-compile-when-badge-announced = 新しい Twitch バッジが発表されたとき
rs-compile-when-badge-earnable = 新しい Twitch バッジが獲得可能になったとき
rs-compile-when-badge-both = 新しい Twitch バッジが発表または獲得可能になったとき
rs-compile-when-live-pick = 選択したチャンネルが配信を開始したとき
rs-compile-when-live-one = { $channel } が配信を開始したとき
rs-compile-when-live-many = { $channels } が配信を開始したとき
rs-compile-when-offline-pick = 選択したチャンネルがオフラインになったとき
rs-compile-when-offline-one = { $channel } がオフラインになったとき
rs-compile-when-offline-many = { $channels } がオフラインになったとき

rs-compile-event-sub = 新規サブスク
rs-compile-event-resub = サブスク継続
rs-compile-event-gift = ギフトサブスク
rs-compile-event-gift-bomb = まとめてギフトサブスク
rs-compile-event-raid = レイド
rs-compile-event-cheer = チアー
rs-compile-event-announcement = お知らせ
rs-compile-event-super-chat = スーパーチャット
rs-compile-event-super-sticker = スーパーステッカー
rs-compile-event-membership = 新規メンバー
rs-compile-event-member-gift = メンバーシップギフト
rs-compile-event-tiktok-gift = TikTok ギフト
rs-compile-event-tiktok-follow = TikTok フォロー
rs-compile-event-tiktok-share = TikTok シェア

rs-compile-scope-own = 自分のチャンネルで{ $when }
rs-compile-scope-pick = 選択したチャンネルで{ $when }
rs-compile-scope-channels-more = { $channels }ほか{ $more }件で{ $when }
rs-compile-scope-channels = { $channels }で{ $when }
rs-compile-scope-any-open = 開いているいずれかのチャットで{ $when }
rs-compile-scope-watching = 視聴中の配信チャットで{ $when }
rs-compile-while-live = ライブ中に{ $when }
rs-compile-while-away = 離席中に{ $when }
rs-compile-summary = { $when }：{ $actions }

rs-compile-action-reply = 返信する
rs-compile-action-send = メッセージを送信する
rs-compile-action-send-in = #{ $channel } にメッセージを送信する
rs-compile-action-notify = 通知する
rs-compile-action-speak = 読み上げる
rs-compile-action-highlight = メッセージをハイライトする
rs-compile-action-command = { $command } を実行する
rs-compile-action-whisper = ウィスパーを送る
rs-compile-action-timeout = { $duration }タイムアウトする
rs-compile-action-delete = メッセージを削除する
rs-compile-action-pin = メッセージをピン留めする
rs-compile-action-announce = お知らせを送信する
rs-compile-action-shoutout = シャウトアウトする
rs-compile-action-join-chat = チャットに参加し続ける
rs-compile-action-leave-chat = チャットの継続参加を終了する
rs-compile-action-wait = { $seconds ->
   *[other] { $seconds }秒待つ
}
rs-compile-action-log = ログに記録する
rs-compile-action-none = アクション未設定

rs-doors-mod-limit = モデレーションは 1 分間に 10 件までです
rs-doors-shoutout-room-limit = シャウトアウトは 2 分ごとに 1 回までです
rs-doors-shoutout-target-limit = この相手には直近 1 時間以内にシャウトアウト済みです
rs-doors-target-own-account = ご自身のアカウントです
rs-doors-target-shared-partner = 共有チャットの相手チャンネルからのメッセージです
rs-doors-target-protected-role = モデレーター、VIP、配信者はモデレーションできません
rs-doors-pick-whisper-person = 過去にウィスパーをやり取りした相手を選んでください
rs-doors-no-timeout-target = タイムアウトする相手がいません
rs-doors-no-delete-message = 削除するメッセージがありません
rs-doors-no-pin-message = ピン留めするメッセージがありません
rs-doors-no-shoutout-target = シャウトアウトする相手がいません
rs-doors-broadcaster-only-info = タイトルやカテゴリーを変更できるのは配信者自身のチャンネルのみです
rs-doors-not-moderator = このチャットのモデレーターではありません
rs-doors-twitch-pause-short = 数秒間保留: Twitch から一時停止を求められました
rs-doors-twitch-pause-minute = 1 分間保留: Twitch から一時停止を求められました
rs-doors-whisper-unknown = この相手とウィスパーをやり取りしたことがありません
rs-doors-whisper-twitch-day-limit = Twitch では 1 日に新規 40 人までウィスパーを送信できます
rs-doors-no-category = 「{ $query }」というカテゴリーが見つかりません
rs-doors-category-lookup-failed = カテゴリーを検索できませんでした: { $reason }
rs-doors-unconfirmed = 実行が完了したか確認できませんでした
rs-doors-ran-command = #{ $channel } でコマンドを実行しました
rs-doors-timed-out-twitch = { $seconds ->
   *[other] #{ $channel } で @{ $user } を { $seconds } 秒間タイムアウトしました
}
rs-doors-deleted-twitch = #{ $channel } で @{ $user } のメッセージを削除しました
rs-doors-pinned-twitch = #{ $channel } で @{ $user } のメッセージをピン留めしました
rs-doors-shouted-out = #{ $channel } で @{ $user } にシャウトアウトを送りました
rs-doors-whispered = @{ $user } にウィスパーを送りました
rs-doors-twitch-refused = Twitch に拒否されました: { $reason }
rs-doors-kick-timeout-max = Kick のタイムアウトは最長 7 日間です
rs-doors-kick-pause-short = 数秒間保留: Kick から一時停止を求められました
rs-doors-timed-out-kick = { $seconds ->
   *[other] { $channel } で @{ $user } を { $seconds } 秒間タイムアウトしました
}
rs-doors-deleted-kick = { $channel } で @{ $user } のメッセージを削除しました
rs-doors-kick-refused = Kick に拒否されました: { $reason }
rs-doors-would-run = { $command } を実行予定
rs-doors-would-whisper = ウィスパー送信予定: { $text }
rs-doors-would-timeout = { $seconds ->
   *[other] @{ $user } を { $seconds } 秒間タイムアウト予定
}
rs-doors-would-delete = @{ $user } のメッセージを削除予定
rs-doors-would-pin = @{ $user } のメッセージをピン留め予定
rs-doors-would-shoutout = @{ $user } にシャウトアウト送信予定
rs-doors-keeping-joined = #{ $channel } のチャット参加を維持しています
rs-doors-would-keep-joined = #{ $channel } のチャット参加を維持する予定
rs-doors-stopped-keeping-joined = #{ $channel } のチャット継続参加を停止しました
rs-doors-would-stop-keeping-joined = #{ $channel } のチャット継続参加を停止する予定
rs-doors-logged = ログに記録しました: { $text }

rs-executor-would-wait = { $seconds ->
   *[other] { $seconds } 秒待機予定
}
rs-executor-skipped-nothing-to-send = スキップ: 送信する内容がありません
rs-executor-skipped-nothing-to-say = スキップ: 変数を展開した結果、読み上げる内容が空になりました
rs-executor-would-reply = 返信予定: { $text }
rs-executor-would-post = 投稿予定: { $text }
rs-executor-skipped-too-late = スキップ: 応答期限を過ぎました
rs-executor-stopped = 停止しました
rs-executor-skipped-not-on = スキップ: オートメーションがオンになっていません
rs-executor-skipped-set-to-test = スキップ: ルールがテストに切り替えられました
rs-executor-skipped-turned-off = スキップ: ルールがオフになりました
rs-executor-skipped-background = スキップ: StreamNook がバックグラウンドに移動しました
rs-executor-skipped-not-live = スキップ: チャンネルが配信中ではありません
rs-executor-skipped-back = スキップ: 離席から戻りました
rs-executor-skipped-account-removing = スキップ: アカウントを削除中です
rs-executor-skipped-not-open = スキップ: ウィンドウで開かれていません
rs-executor-skipped-not-watching = スキップ: 配信を視聴していません
rs-executor-whisper-day-full = すべてのデバイス合計で 1 日のウィスパー人数上限に達しました
rs-executor-already-posted-here = このデバイスからすでに投稿済みです
rs-executor-other-device-answered = 別のデバイスが応答済みです
rs-executor-other-device-answered-named = 別のデバイスが応答済みです ({ $device })
rs-executor-cooldown-other-device = 別のデバイスによるクールダウン中
rs-executor-cooldown-named = { $device } によるクールダウン中
rs-executor-pace-reached = すべてのデバイス合計で送信ペース上限に達しました
rs-executor-whisper-hour = 直近 1 時間以内に @{ $user } へウィスパー送信済みです
rs-executor-other-device-posted-badges = 別のデバイスがこれらを投稿済みです
rs-executor-slot-lost = 送信枠を保持できませんでした
rs-executor-send-unconfirmed = 送信を確認できませんでした
rs-executor-replied-in = #{ $channel } で @{ $user } に返信しました
rs-executor-posted-badges = { $count ->
   *[other] #{ $channel } に新しいバッジ { $count } 件を投稿しました
}
rs-executor-posted-in = #{ $channel } に投稿しました
rs-executor-replied-away = { $device } から離席応答を送信しました
rs-executor-chat-note-replied = オートメーションが @{ $user } に返信しました
rs-executor-chat-note-posted = オートメーションがここに投稿しました
rs-executor-connect-kick = このルールを実行するには Kick を連携してください
rs-executor-kick-other-account = Kick は別のアカウントでサインインしています
rs-executor-no-shared-id = スキップ: 共有可能なメッセージ ID がありません
rs-executor-notify-only = YouTube と TikTok のルールは通知、ログ記録、読み上げのみ利用でき、投稿はできません
rs-executor-kick-action-unreadable = スキップ: アクションを読み取れませんでした
rs-executor-kick-timeout-range = スキップ: タイムアウト時間が範囲外です
rs-executor-kick-channel-unresolved = スキップ: Kick がまだこのチャンネルを解決していません
rs-executor-kick-no-chatter-id = スキップ: この視聴者に Kick ID がありません
rs-executor-kick-unsupported-action = スキップ: Kick にはそのアクションがありません

# Rust lane S12: account automations (guards, local, matcher, engine, notify, own topics, provider facts, reminder claim, speak, store, template, templates, timed)

# guards.rs
rs-guards-breaker-off = オートメーションをオフにしました: ルールの発動頻度が高すぎました
rs-guards-breaker-would = オートメーションをオフにします
rs-guards-rate-held = 10分間一時停止: このルールの発動頻度が高すぎました
rs-guards-cooling = クールダウン中
rs-guards-held-here = Twitch により、このアカウントは現在ここに投稿できません
rs-guards-not-your-channel = 自分のチャンネルではなく、他のチャンネル設定がオフです
rs-guards-conv-full = この相手には5分以内にすでに3回応答しました
rs-guards-other-channel-gap =
    { $count ->
       *[other] 直近 { $count } 秒以内にこのチャットへ投稿済みです
    }
rs-guards-pace-reached =
    { $count ->
       *[other] ペース上限に到達: 1分あたり { $count } 件
    }

# local.rs
rs-local-no-provider-chat = この端末には { $provider } のチャットがありません

# matcher.rs
rs-matcher-step-when = 条件
rs-matcher-step-shared-chat = 共有チャット
rs-matcher-step-channels = チャンネル
rs-matcher-step-from = 対象者
rs-matcher-step-skip = 除外
rs-matcher-step-only = 限定
rs-matcher-step-expression = 条件式
rs-matcher-step-away = 離席中
rs-matcher-step-hours = 時間帯
rs-matcher-step-live = ライブ
rs-matcher-partner-events = 共有チャット相手側のメッセージではこの種類のルールは発動しません
rs-matcher-not-a-message = チャットメッセージではありません
rs-matcher-not-an-event = チャンネルイベントではありません
rs-matcher-from-partner-chat = 共有チャット相手側のチャットから
rs-matcher-from-this-chat = このチャットから
rs-matcher-partner-excluded = 共有チャット相手側のチャットからで、このルールでは除外されています
rs-matcher-anyone = 全員
rs-matcher-role-matches = このルールが応答するロールです
rs-matcher-role-mismatch = このルールが応答するロールではありません
rs-matcher-not-on-skip-list = 除外リストにありません
rs-matcher-on-skip-list = @{ $login } は除外リストに入っています
rs-matcher-on-rule-list = このルールの対象リストに入っています
rs-matcher-not-on-rule-list = @{ $login } はこのルールの対象リストに入っていません
rs-matcher-expression-holds = 条件式を満たしています
rs-matcher-expression-fails = 条件式を満たしていません
rs-matcher-expression-real-row = 実際のチャット行で確認されます
rs-matcher-away-on-device = この端末では離席中です
rs-matcher-not-away-on-device = この端末では離席中ではありません
rs-matcher-inside-hours = { $from }〜{ $to } の範囲内
rs-matcher-outside-hours = { $from }〜{ $to } の範囲外
rs-matcher-checked-when-acts = 実行時に確認されます
rs-matcher-message-matches = メッセージが一致しました
rs-matcher-message-mismatch = メッセージが一致しません
rs-matcher-doesnt-mention-you = あなたへのメンションがありません
rs-matcher-mentions-you = あなたにメンションしています
rs-matcher-replies-to-you = あなたに返信しています
rs-matcher-doesnt-mention-login = @{ $login } へのメンションがありません
rs-matcher-first-message = ここでの最初のメッセージです
rs-matcher-not-first-message = ここでの最初のメッセージではありません
rs-matcher-not-rule-event = このルールの対象イベントではありません
rs-matcher-one-of-rule-events = このルールの対象イベントです
rs-matcher-fewer-months =
    { $count ->
       *[other] { $count } か月未満です
    }
rs-matcher-fewer-gifted-subs =
    { $count ->
       *[other] ギフトサブが { $count } 件未満です
    }
rs-matcher-fewer-viewers =
    { $count ->
       *[other] 視聴者が { $count } 人未満です
    }
rs-matcher-fewer-bits =
    { $count ->
       *[other] { $count } ビッツ未満です
    }
rs-matcher-badge-news-matches = このルールが投稿するバッジ情報です
rs-matcher-badge-news-mismatch = このルールが投稿するバッジ情報ではありません
rs-matcher-not-badge-drop = バッジドロップではありません
rs-matcher-not-whisper = ウィスパーではありません
rs-matcher-a-whisper = ウィスパーです
rs-matcher-whisper-matches = ウィスパーが一致しました
rs-matcher-whisper-mismatch = ウィスパーが一致しません
rs-matcher-its-time = 実行時刻になりました
rs-matcher-not-timed-fire = 時間指定の発動ではありません
rs-matcher-someone-followed = 誰かがあなたをフォローしました
rs-matcher-reward-redeemed = 報酬が引き換えられました
rs-matcher-not-watched-reward = このルールが監視する報酬ではありません
rs-matcher-started-poll = あなたが投票を開始しました
rs-matcher-started-prediction = あなたが予想を開始しました
rs-matcher-channel-went-live = 監視中のチャンネルが配信を開始しました
rs-matcher-channel-went-offline = 監視中のチャンネルがオフラインになりました
rs-matcher-other-live-change = 別の種類の状態変化です
rs-matcher-not-live-change = ライブ状態の変化ではありません
rs-matcher-not-your-channel-event = 自分のチャンネルのイベントではありません
rs-matcher-not-this-event-kind = この種類のイベントではありません
rs-matcher-not-this-account-channel = このアカウントのチャンネルではありません
rs-matcher-not-rule-platform = このルールが対応するプラットフォームではありません
rs-matcher-your-channel = 自分のチャンネル
rs-matcher-not-your-channel = 自分のチャンネルではありません
rs-matcher-one-of-rule-channels = このルールの対象チャンネルです
rs-matcher-not-rule-channel = このルールの対象チャンネルではありません
rs-matcher-any-open-chat = 開いているすべてのチャット (実行時に確認されます)
rs-matcher-watching-stream = 視聴中の配信 (実行時に確認されます)

# mod.rs
rs-account-automations-account-being-removed = アカウントを削除中です
rs-account-automations-breaker-title = オートメーションをオフにしました
rs-account-automations-breaker-body = ルールの発動頻度が高すぎました
rs-account-automations-sign-in-rule = このルールを実行するには @{ $login } としてサインインしてください
rs-account-automations-twitch-unreachable = @{ $login } を確認するため Twitch に接続できませんでした。スキップしました
rs-account-automations-wrong-account = @{ $login } としてもう一度サインインしてください: Twitch によるとこのサインインは別アカウントのものです

# notify.rs
rs-notify-skipped-streamer-mode = スキップ: 配信者モード
rs-notify-notified = 通知しました: { $title }

# own_topics.rs
rs-own-topics-waiting-connection = Twitch への接続を待機中
rs-own-topics-other-devices = 他の3台の端末で待機中
rs-own-topics-limit-full = Twitch のサブスクリプション上限に達しています
rs-own-topics-needs-affiliate = アフィリエイトが必要です
rs-own-topics-sign-in-again = 再度サインイン
rs-own-topics-ended = Twitch がこのサブスクリプションを終了しました
rs-own-topics-refused = Twitch がこのサブスクリプションを拒否しました
rs-own-topics-waiting-main-generic = このアカウントがメインアカウントになるのを待機中
rs-own-topics-waiting-main-login = @{ $login } がメインアカウントになるのを待機中

# provider_facts.rs
rs-provider-facts-skip-own-account = スキップ: 自分のアカウントの1つです
rs-provider-facts-skip-protected-role = スキップ: 配信者、モデレーター、VIP はタイムアウトや削除の対象になりません

# reminder_claim.rs
rs-reminder-claim-posted-anyway = StreamNook で確認できなかったため、そのまま投稿しました
rs-reminder-claim-already-this-device = この端末からすでに投稿済みです
rs-reminder-claim-other-device = 別の端末がこのリマインダーを投稿しました
rs-reminder-claim-other-device-named = 別の端末がこのリマインダーを投稿しました ({ $holder })
rs-reminder-claim-cooldown-other = 別の端末によるクールダウン中
rs-reminder-claim-cooldown-named = { $holder } によるクールダウン中
rs-reminder-claim-sign-in-again = @{ $login } として再度サインインしてください
rs-reminder-claim-bad-request = StreamNook がこのリマインダーの確認を読み取れませんでした ({ $code })。投稿しませんでした

# speak.rs
rs-speak-skipped-streamer-mode = スキップ: 配信者モード
rs-speak-showed = 読み上げ内容を表示しました: { $text }
rs-speak-spoke = 読み上げました: { $text }

# store.rs
rs-store-platform-android = Android スマホ
rs-store-platform-linux = Linux パソコン
rs-store-platform-windows = Windows パソコン
rs-store-device-name-empty = この端末に名前を付けてください
rs-store-device-name-too-long = 名前は { $max } 文字以内にしてください
rs-store-device-name-chars = 文字、数字、スペースを使用してください

# template.rs
rs-template-chatter-text-skip = スキップ: 視聴者の発言内容は、自分のチャンネルで自分とモデレーターのみに応答するルールからしか送信できません
rs-template-clean-empty = スキップ: 変数を埋め込んだ結果、送信する内容がありませんでした
rs-template-clean-command = スキップ: メッセージの先頭が / または . になり、チャットコマンドとして実行されてしまいます
rs-template-scope-any = すべてのルール
rs-template-scope-own-channel = 通知。メッセージ送信は自分のチャンネルのルールのみ
rs-template-scope-chatter = 通知。メッセージ送信は自分のチャンネルで自分とモデレーターのみに応答するルール限定 (共有チャット相手側は不可)
rs-template-scope-badge = バッジルール
rs-template-var-user = ルールを発動させた人
rs-template-var-me = ルールが送信に使うアカウント名
rs-template-var-channel = チャット
rs-template-var-count = このルールが実行された回数
rs-template-var-event = 実行内容 (「12か月サブスク」「5件のギフトサブ」「120人でレイド」「500ビッツでチアー」など)
rs-template-var-numbers = イベントの数値
rs-template-var-stream = 配信のタイトルとゲーム
rs-template-var-uptime = 配信の経過時間
rs-template-var-away = この端末の離席メッセージと設定からの経過時間 (「12分」など)
rs-template-var-time = この端末の時刻と日付
rs-template-var-reward = 引き換えられた報酬
rs-template-var-poll-prediction = あなたが開始した投票や予想のタイトル
rs-template-var-input = 視聴者が報酬を引き換えたときに入力した内容 (最大200文字)
rs-template-var-message = 視聴者が書き込んだ内容 (最大200文字)、特定の1語、指定位置以降の語、または全文
rs-template-var-badge = 新しいバッジ: 名前、ID、バージョン、説明 (最大120文字)、画像、日付、入手方法、ゲーム、イベント、リンク
rs-template-var-badges = 1件のメッセージに複数バッジがある場合: 個数とそれぞれの名前

# templates.rs
rs-templates-friend-live-title = { $channel } が配信を開始しました

# timed.rs
rs-timed-skipped-too-late-time = スキップ: 指定時刻を過ぎました
rs-timed-skipped-too-few-messages =
    { $count ->
       *[other] スキップ: 前回からまだ { $count } 件のメッセージしかありません
    }
rs-timed-skipped-chat-lookup-timeout = スキップ: 時間内にチャットが見つかりませんでした
rs-timed-skipped = スキップ
rs-timed-skipped-too-late-answer = スキップ: 応答するには遅すぎました
rs-timed-waiting-whisper-history = ウィスパー履歴の読み込みを待機中

# Rust lane S13: rewards, bits, drops, points notifications, updater, accounts

rs-verify-rejected = Twitch によりサインインが拒否されました
rs-verify-deadline = Twitch からの応答がタイムアウトしました
rs-verify-stopped = Twitch との確認が中断されました

rs-account-store-no-token = サブアカウント { $id } のトークンが保存されていません
rs-account-store-token-expired-relink = アカウント { $id } のトークンの有効期限が切れ、更新トークンがありません。再連携してください。
rs-account-store-already-primary = そのアカウントはすでにメインアカウントとしてサインインしています。
rs-account-store-cannot-remove-primary = ここではメインアカウントを削除できません。
rs-account-store-not-linked = そのアカウントは連携されていません。
rs-account-store-signin-before-main = @{ $login } をメインにするには、もう一度サインインする必要があります。
rs-account-store-vanished-after-switch = 切り替え後にアカウントが見つかりませんでした

rs-background-mode-autopilot = Autopilot

rs-bits-max-per-cheermote-split = 1 つのチアーモートで送れるのは最大 { $max } ビッツです。複数に分けてください。
rs-bits-none-yet = まだビッツを持っていません。
rs-bits-need-more = 所持ビッツは { $have } です。このチアーにはあと { $need } ビッツ必要です。
rs-bits-min-cheer-add = このチャンネルの最小チアーは { $min } ビッツです。あと { $need } ビッツ追加してください。
rs-bits-min-per-cheermote = このチャンネルでは各チアーモートに最低 { $min } ビッツ必要です。
rs-bits-max-chars = チアーメッセージは最大 { $max } 文字までです。
rs-bits-no-command = チアーはコマンドで始めることはできません。
rs-bits-display-only = これらのチアーモートのいずれかは表示専用のため、チアーには使えません。
rs-bits-err-below-min = このチャンネルの最小チアーを下回っています。
rs-bits-err-emote-below-min = チアーモートがこのチャンネルの最小ビッツ数を下回っています。
rs-bits-err-insufficient = このチアーに必要なビッツが不足しています。
rs-bits-err-blocked-terms = メッセージにこのチャンネルでブロックされている単語が含まれています。修正してもう一度お試しください。
rs-bits-err-channel-ineligible = このチャンネルは現在ビッツを受け取れません。
rs-bits-err-user-ineligible = このアカウントは現在チアーを送れません。
rs-bits-err-user-banned = このチャンネルで BAN されています。
rs-bits-err-user-suspended = アカウントが停止されています。
rs-bits-err-invalid-anon = Twitch はメッセージなしで匿名チアーとして送信します。
rs-bits-err-invalid-cheermotes = Twitch がこのメッセージのチアーモートを受け付けませんでした。
rs-bits-err-too-large-emote = 1 つのチアーモートで送れるのは最大 { $max } ビッツです。
rs-bits-err-too-large-cheer = 1 回のメッセージで送れる Twitch の上限を超えています。
rs-bits-err-zalgo = Twitch がこのメッセージの特殊文字を拒否しました。
rs-bits-err-throttled = 短時間にチアーが多すぎます。少し待ってからもう一度お試しください。
rs-bits-err-invalid-event = Twitch がこのチアーを受け付けませんでした。もう一度お試しください。
rs-bits-err-generic = チアーを処理できませんでした。しばらくしてからもう一度お試しください。
rs-bits-no-answer = 応答なし
rs-bits-err-integrity = Twitch のセキュリティチェックに通らなかったため、ビッツは消費されていません。少し待ってからもう一度お試しください。
rs-bits-err-rejected = Twitch がチアーを受け付けませんでした（{ $error }）。ビッツは消費されていません。
rs-bits-signin-again = チアーを送るには Twitch にサインインし直してください。
rs-bits-wrong-web-account = twitch.tv のセッションがチャット中のアカウントと異なっています。チアーを送るにはサインインし直してください。
rs-bits-main-account-only = チアーはメインアカウントから送信されます。「送信元」をメインアカウントに戻してください。

rs-channel-rewards-turned-off = 配信者がオフにしています
rs-channel-rewards-paused = 一時停止中
rs-channel-rewards-paused-by-streamer = 配信者が一時停止しています
rs-channel-rewards-already-can-chat = すでに発言可能
rs-channel-rewards-role-lets-chat = あなたのロールではサブスクライバー限定モードでも発言できます
rs-channel-rewards-sub-lets-chat = サブスク加入中のためサブスクライバー限定モードでも発言できます
rs-channel-rewards-chat-reconnecting = チャット再接続中
rs-channel-rewards-chat-reconnecting-detail = チャットを再接続しています。少し待ってからもう一度お試しください
rs-channel-rewards-not-sub-only = サブ限定ではありません
rs-channel-rewards-not-sub-only-detail = 現在チャットはサブスクライバー限定モードではありません
rs-channel-rewards-subscribers-only = サブスクライバー限定
rs-channel-rewards-subscribers-only-detail = サブスクライバーのみ引き換え可能です
rs-channel-rewards-live-only = 配信中のみ
rs-channel-rewards-opens-when-live = 配信が開始されると利用できます
rs-channel-rewards-sold-out = 売り切れ
rs-channel-rewards-sold-out-stream = この配信では売り切れです
rs-channel-rewards-cooldown = クールダウン
rs-channel-rewards-on-cooldown = クールダウン中
rs-channel-rewards-out-of-stock = 在庫切れ
rs-channel-rewards-out-of-stock-detail = 現在在庫切れです
rs-channel-rewards-need-more = あと { $amount } 必要
rs-channel-rewards-not-enough-points = { $name }が不足しています（必要: { $need }、所持: { $have }）
rs-channel-rewards-points-fallback = ポイント
rs-channel-rewards-builtin-modify-emote = モノクロ、反転、サングラスなどのエフェクトが使えます
rs-channel-rewards-signed-out = Twitch がサインインを受け付けませんでした。もう一度 Twitch にサインインしてからお試しください
rs-channel-rewards-could-not-take-message = 現在 Twitch でメッセージを受け付けられませんでした。少し待ってからもう一度お試しください
rs-channel-rewards-unexpected-answer = Twitch から予期しない応答が返されました
rs-channel-rewards-err-insufficient-points = これに必要な{ $name }が不足しています
rs-channel-rewards-err-subs-only = サブスクライバー限定設定によりメッセージがブロックされました
rs-channel-rewards-err-channel-settings = メッセージがこのチャンネルのモデレーション設定に抵触しています
rs-channel-rewards-err-automod-held = AutoMod によりメッセージが保留されました
rs-channel-rewards-err-message-rejected = Twitch によりメッセージが拒否されました
rs-channel-rewards-err-msg-duplicate = 同じメッセージを送信したばかりです。別の内容をお試しください
rs-channel-rewards-err-message-is-command = この方法ではコマンドを送信できません
rs-channel-rewards-err-invalid-emote = ここでは使用できないエモートが含まれています
rs-channel-rewards-err-emote-only = チャットはエモート限定モードです
rs-channel-rewards-err-followers-only = チャットはフォロワー限定モードです
rs-channel-rewards-err-r9k-mode = ユニークチャットモードのため、同じメッセージは送信できません
rs-channel-rewards-err-slow-mode = チャットはスローモードです。少し待ってからもう一度お試しください
rs-channel-rewards-err-verified-account = このチャットでは認証済みのメールアドレスまたは電話番号が必要です
rs-channel-rewards-err-user-banned = このチャットから BAN されています
rs-channel-rewards-err-user-timed-out = このチャットでタイムアウトされています
rs-channel-rewards-err-user-suspended = アカウントが停止されています
rs-channel-rewards-err-cannot-chat = 現在ここではチャットできません
rs-channel-rewards-err-reward-forbidden = このチャンネルではこの報酬を引き換えできません
rs-channel-rewards-err-cost-mismatch = 必要ポイントが変更されました。報酬一覧を開き直してもう一度お試しください
rs-channel-rewards-err-global-cooldown = クールダウン中です。しばらくしてからお試しください
rs-channel-rewards-err-already-sent = 送信済み
rs-channel-rewards-err-still-sending = 送信中です。少しお待ちください
rs-channel-rewards-err-generic = Twitch でエラーが発生しました。しばらくしてからもう一度お試しください

rs-drop-words-claim = 受け取る
rs-drop-words-duration-hr = { $count } 時間
rs-drop-words-duration-min = { $count } 分
rs-drop-words-req-subs = { $count ->
    [1] サブスクライブまたはギフトサブ
   *[other] サブスクまたはギフトサブ { $count } 件
}
rs-drop-words-req-per-day = 1日 { $duration } · { $days } 日間
rs-drop-words-req-watch = { $duration }視聴
rs-drop-words-to-watch-m = 残り { $minutes } 分視聴
rs-drop-words-to-watch-h = 残り { $hours } 時間視聴
rs-drop-words-to-watch-hm = 残り { $hours } 時間 { $minutes } 分視聴
rs-drop-words-done-today = 今日の分は達成
rs-drop-words-soon = まもなく
rs-drop-words-in-hours = { $hours } 時間後
rs-drop-words-in-minutes = { $minutes } 分後
rs-drop-words-you-got = { $name } を獲得しました
rs-drop-words-claimed = 受け取り済み
rs-drop-words-ready-open = 開封可能
rs-drop-words-item-ready-claim = { $name } が受け取り可能
rs-drop-words-ready-claim = 受け取り可能
rs-drop-words-subs-progress = サブスク { $done }/{ $total } 件
rs-drop-words-day-of = { $day }/{ $total } 日目
rs-drop-words-done-today-lower = 今日の分は達成
rs-drop-words-next-day-resets = 次の日：{ $when }
rs-drop-words-min-today = 今日 { $done }/{ $total } 分
rs-drop-words-resets = リセット：{ $when }

rs-drops-auth-service-not-authenticated = Drops の認証が完了していません。Drops を利用するには Twitch にログインしてください。

rs-drops-overview-unknown-game = 不明なゲーム

rs-evolution-closed-until = { $month ->
    [1] 1月{ $day }日
    [2] 2月{ $day }日
    [3] 3月{ $day }日
    [4] 4月{ $day }日
    [5] 5月{ $day }日
    [6] 6月{ $day }日
    [7] 7月{ $day }日
    [8] 8月{ $day }日
    [9] 9月{ $day }日
    [10] 10月{ $day }日
    [11] 11月{ $day }日
   *[12] 12月{ $day }日
}まで開始可能でした
rs-evolution-closed-anymore = もう開始できません
rs-evolution-first-form = 進化前バッジ
rs-evolution-needs-first-form = 先に進化前バッジを解放してください
rs-evolution-needs-other-rewards = 先に他の報酬が必要です
rs-evolution-needs-one-first = 先に { $name } が必要です
rs-evolution-needs-earlier-rewards = 先に前の報酬が必要です
rs-evolution-needs-badge-first = 先に { $name } バッジが必要です
rs-evolution-drops-starting = Drops を起動中です。少し待ってからもう一度お試しください。
rs-evolution-could-not-reach-twitch = Twitch に接続できませんでした。少し待ってからもう一度お試しください。
rs-evolution-twitch-refused = Twitch がその操作を受け付けませんでした。少し待ってからもう一度お試しください。
rs-evolution-twitch-refused-pokemon = Twitch は現在そのポケモンを受け付けませんでした。

rs-installer-update-older-copy = このコンピューターではすでに StreamNook { $newest } が実行されており、このファイルは古い { $current } です。{"\u000A\u000A"}古いバージョンを実行すると、新しいバージョンで保存された設定が失われる可能性があります。新しいバージョンを使うには、スタートメニューから StreamNook を開くか、streamnook.app からダウンロードしてください。{"\u000A\u000A"}それでもこの古いバージョンを実行しますか？
rs-installer-update-installed-start-failed = StreamNook は { $path } にインストールされていますが、起動できませんでした（{ $error }）。{"\u000A\u000A"}スタートメニューから開くか、streamnook.app から再インストールしてください。
rs-installer-update-setup-failed = アップデーターの準備に失敗しました: { $error }
rs-installer-update-check-failed = 更新の確認に失敗しました: { $error }
rs-installer-update-none-staged = 準備されたアップデートがありません
rs-installer-update-download-failed = アップデートのダウンロードに失敗しました: { $error }
rs-installer-update-start-failed = インストーラーの起動に失敗しました: { $error }
rs-installer-update-temp-dir-failed = 一時フォルダーの作成に失敗しました: { $error }
rs-installer-update-save-failed = インストーラーの保存に失敗しました: { $error }

rs-ios-sheet-connect-drops = Drops を連携
rs-ios-sheet-no-drops-credential = Twitch から Drops の認証情報が返されませんでした

rs-mention-notify-open-chat = チャットを開く

rs-onsite-notifications-gift-sub-preview = **誰か** が **a_channel** の **ティア 1** サブスク（1 か月）をギフトしました！

rs-points-notify-currency-fallback = チャンネルポイント
rs-points-notify-reason-bonus-chest = ボーナスチェスト
rs-points-notify-reason-watch-streak = 連続視聴
rs-points-notify-reason-raid = レイド
rs-points-notify-next-reward = 次の報酬: { $title }
rs-points-notify-to-go = あと { $amount }
rs-points-notify-rewards-btn = 報酬
rs-points-notify-settings-menu = 通知設定
rs-points-notify-watch-streak-count = { $count } 回連続視聴
rs-points-notify-balance = 残高 { $balance }
rs-points-notify-session-total = 今回のセッションで +{ $amount } { $currency }
rs-points-notify-watching = { $channel } · 視聴中
rs-points-notify-watching-with-chests = { $channel } · 視聴中、ボーナスチェスト { $count } 回
rs-points-notify-several-channels = { $count } チャンネルからポイント獲得
rs-points-notify-and-more = 他 { $count } 件
rs-points-notify-more-outcomes = 他 { $count } 件
rs-points-notify-closes-in = 締切まで { $time }
rs-points-notify-prediction-started = { $channel } が予想を開始しました
rs-points-notify-open-prediction = 予想を開く
rs-points-notify-you-have = 所持: { $amount } { $currency }
rs-points-notify-prediction-won = { $amount } { $currency } を獲得しました
rs-points-notify-you-picked = 選択: { $outcome }
rs-points-notify-prediction-lost = 予想が外れました: { $amount } { $currency }
rs-points-notify-outcome-won = { $outcome } の勝利
rs-points-notify-prediction-refunded = { $amount } { $currency } が返還されました
rs-points-notify-sample-question = 今夜クリアできるでしょうか？
rs-points-notify-sample-yes = はい
rs-points-notify-sample-no = いいえ
rs-points-notify-sample-read-failed = { $login } を読み込めませんでした
rs-points-notify-sample-no-notice = サンプル通知を作成できませんでした
rs-points-notify-sample-unknown = 不明なサンプル: { $kind }

# リマインダー、チャンネルポイント報酬の引き換え、Drops、スリープタイマー、システム通知 (Rust)

# reminder_service.rs
rs-reminder-service-posted = 投稿済み
rs-reminder-service-stopped = リマインダーを停止しました: { $reason }
rs-reminder-service-usage = 使い方: /remind every 20m <メッセージ> · in 30s · at 21:00 · uptime 2h · on <単語> · now。時間は s/m/h で指定します（30s, 90s, 1h30m）。x3 を付けると繰り返し投稿します。管理は /remind list、詳細は /remind help。
rs-reminder-service-trigger-every = { $duration } ごと
rs-reminder-service-trigger-in = { $duration } 後
rs-reminder-service-trigger-at = { $time }
rs-reminder-service-trigger-uptime = 配信時間 { $duration }
rs-reminder-service-trigger-keyword = 「{ $word }」出現時
rs-reminder-service-set = リマインダーを設定しました: { $trigger }
rs-reminder-service-set-repeat = リマインダーを設定しました: { $trigger } ×{ $repeat }
rs-reminder-service-set-channel = リマインダーを設定しました: #{ $channel } で { $trigger }
rs-reminder-service-set-channel-repeat = リマインダーを設定しました: #{ $channel } で { $trigger } ×{ $repeat }
rs-reminder-service-list-empty = リマインダーはまだありません。例: /remind every 20m Discord の案内。すべてのオプションは /remind help で確認できます。
rs-reminder-service-list-header = あなたのリマインダー（{ $count }件）:
rs-reminder-service-current-channel = 現在のチャンネル
# `/remind list` の行内に表示する状態表示（`[オン]` / `[オフ]`）
rs-reminder-service-state-on = オン
rs-reminder-service-state-off = オフ
rs-reminder-service-list-manage = 管理: /remind remove <#> · /remind disable <#> · /remind enable <#> · /remind clear
rs-reminder-service-help-intro = リマインダーは配信者への合図としてチャットにメッセージを自動投稿します。作成方法:
rs-reminder-service-help-every = /remind every 20m <メッセージ>: 20分ごとに繰り返す（30s, 90s, 1h30m なども可）
rs-reminder-service-help-in = /remind in 30s <メッセージ>: 30秒後に1回だけ投稿
rs-reminder-service-help-at = /remind at 21:00 <メッセージ>: 毎日指定時刻（24時間制）に1回投稿
rs-reminder-service-help-uptime = /remind uptime 2h <メッセージ>: 配信開始から2時間経ったら1回投稿
rs-reminder-service-help-on = /remind on <単語> <メッセージ>: チャットにその単語が出たときに投稿
rs-reminder-service-help-now = /remind now <メッセージ>: 今すぐ投稿（保存されません）
rs-reminder-service-help-times = 時間は s/m/h で指定できます: 45s, 90s, 5m, 1h30m。どこかに x3 を付けると3回連続で投稿します。
rs-reminder-service-help-manage = 管理: /remind list · /remind remove <#> · /remind enable <#> · /remind disable <#> · /remind clear
rs-reminder-service-err-missing-message = 投稿するメッセージを入力してください（例: /remind every 20m Discord の案内）
rs-reminder-service-err-remove-index = どれを削除しますか？ /remind list で番号を確認してから実行してください（例: /remind remove 2）
rs-reminder-service-err-mode-index = どれを対象にしますか？ /remind list で確認してから実行してください（例: /remind { $mode } 2）
rs-reminder-service-err-now-usage = 使い方: /remind now <メッセージ>
rs-reminder-service-err-every-duration = どの間隔ですか？ 例: /remind every 20m または every 30s <メッセージ>
rs-reminder-service-err-in-duration = 何分後・何秒後ですか？ 例: /remind in 30s または in 5m <メッセージ>
rs-reminder-service-err-uptime-duration = 配信開始からどのくらいですか？ 例: /remind uptime 2h または 90s <メッセージ>
rs-reminder-service-err-at-clock = 何時ですか？ 24時間制の HH:MM で指定してください（例: /remind at 21:00 <メッセージ>）
rs-reminder-service-err-on-keyword = どの単語ですか？ 例: /remind on プレゼント <メッセージ>

# reminder_service/convert.rs
rs-reminder-convert-hours = { $count }時間
rs-reminder-convert-minutes = { $count }分
rs-reminder-convert-seconds = { $count }秒
rs-reminder-convert-zero-seconds = 0秒
rs-reminder-convert-schedule-every = { $duration }ごと
rs-reminder-convert-schedule-delay = 参加から{ $duration }後
rs-reminder-convert-schedule-clock = 毎日 { $time }
rs-reminder-convert-schedule-uptime = 配信開始から{ $duration }後
rs-reminder-convert-schedule-keyword = 誰かが「{ $word }」と言ったとき
rs-reminder-convert-schedule-unknown = 不明なトリガー
rs-reminder-convert-current-channel = 現在のチャンネル
rs-reminder-convert-err-not-object = リマインダーはオブジェクト形式である必要があります
rs-reminder-convert-err-missing-id = リマインダーには ID が必要です
rs-reminder-convert-err-gone = そのリマインダーは見つかりません
rs-reminder-convert-err-damaged = そのリマインダーは破損しています
rs-reminder-convert-err-unsupported-trigger = このリマインダーのトリガーはルールでは使えません
rs-reminder-convert-err-pick-channel = 先にリマインダーのチャンネルを選択してください
rs-reminder-convert-err-unreadable = このリマインダーを読み込めません
rs-reminder-convert-err-already-rule = すでにルール化されています
rs-reminder-convert-err-cannot-convert = このリマインダーはルールに変換できません
rs-reminder-convert-note-slash-me-dropped = ルールでは / で始まるメッセージを投稿できません。/me を取り除き、残りを通常のテキストとして投稿します。
rs-reminder-convert-note-slash-prefix = ルールでは / で始まる行を投稿できません。ルールをオンにするにはメッセージを変更してください。
rs-reminder-convert-note-var-renamed = { $from } は { $to } に変更
rs-reminder-convert-note-renamed = ルール用に変更された変数: { $list }。
rs-reminder-convert-note-message-var = ルールがチャットの発言内容を繰り返せるのは、自分のチャンネルでモデレーターとあなた宛てのときだけです。
rs-reminder-convert-note-repeats = ルールは1回の実行につき1回だけ投稿します。このリマインダーは{ $count }回連続で投稿する設定でした。
rs-reminder-convert-note-uptime-too-long = 配信時間 { $duration } は、ルールが待機できる上限の48時間（172,800秒）を超えています。ルールをオンにするには短い時間を選んでください。
rs-reminder-convert-note-interval-out-of-range = { $duration }ごとはルールの範囲（5分〜12時間）外です。ルールをオンにするにはこの範囲内の時間を選んでください。
rs-reminder-convert-note-other-channel-on = #{ $login } はあなたのチャットではありません。ルールは各間隔ごとに最大1回まで投稿します（上の「他チャンネルへの投稿」）。
rs-reminder-convert-note-other-channel-off = #{ $login } はあなたのチャットではありません。ルールはオートメーションで「他チャンネルへの投稿」がオンのときだけ、各間隔ごとに最大1回まで投稿します。
rs-reminder-convert-note-own-accounts = ログイン中のどのアカウントからのメッセージでも反応しなくなりました。リマインダーではメインアカウントのみ除外していました。
rs-reminder-convert-note-no-cooldown = クールダウンなしの設定でも、ルールの送信制限（60秒で6回まで、1時間あたり最大120回）が適用されます。
rs-reminder-convert-note-send-as = 今後は @{ $login } として投稿します。リマインダーは実行時点でメインになっているアカウントから投稿していました。
rs-reminder-convert-note-status-control = ルールはこのページ上部のオフ・テスト・オンの状態に従い、スマホがバックグラウンドにある間は一時停止します。リマインダーは個別のスイッチに従います。
rs-reminder-convert-rule-name = リマインダー: { $base }

# reward_redeem.rs
rs-reward-redeem-action-send-highlighted = 強調表示で送信
rs-reward-redeem-action-send = 送信
rs-reward-redeem-action-choose-emote = エモートを選択
rs-reward-redeem-action-redeem = 引き換え
rs-reward-redeem-busy-sending = 送信中...
rs-reward-redeem-busy-redeeming = 引き換え中...
rs-reward-redeem-placeholder-answer = 回答を入力...
rs-reward-redeem-placeholder-message = メッセージを入力...
rs-reward-redeem-hint-cant-undo = 取り消しできません
rs-reward-redeem-fail-modify-emote = エモートを編集できませんでした
rs-reward-redeem-fail-unlock-emote = エモートを解除できませんでした
rs-reward-redeem-fail-default = 引き換えに失敗しました
rs-reward-redeem-ok-highlighted = 強調表示メッセージを送信しました！
rs-reward-redeem-ok-message-sent = メッセージを送信しました
rs-reward-redeem-ok-unlocked-emote = { $name } を解除しました
rs-reward-redeem-ok-random-emote = ランダムなエモートを解除しました！
rs-reward-redeem-ok-redeemed = 引き換えました: { $title }
rs-reward-redeem-err-still-loading = 報酬を読み込み中です。少し待ってからもう一度お試しください
rs-reward-redeem-err-not-offered = この報酬はもう提供されていません
rs-reward-redeem-err-unavailable = この報酬は現在引き換えできません
rs-reward-redeem-err-empty-text = まずメッセージを入力してください
rs-reward-redeem-err-select-emote-modifier = エモートとエフェクトを選択してください
rs-reward-redeem-err-select-emote = エモートを選択してください

# rewards_drops.rs
rs-rewards-drops-ends-minutes = 残り{ $count }分
rs-rewards-drops-ends-hours = 残り{ $count }時間
rs-rewards-drops-ends-days = 残り{ $count }日
rs-rewards-drops-other = その他
rs-rewards-drops-campaign-count = { $count }件のキャンペーン
rs-rewards-drops-status-claimed = 受け取り済み
rs-rewards-drops-status-ready = 受け取り可
rs-rewards-drops-reward-count = 報酬 { $count }件
rs-rewards-drops-earn-on-channels = { $count }チャンネルで獲得可能
rs-rewards-drops-claimed-of = { $claimed } / { $total } 受け取り済み
rs-rewards-drops-earned-ratio = { $earned }/{ $total } 獲得済み
rs-rewards-drops-kind-emote = エモート
rs-rewards-drops-kind-badge = バッジ
rs-rewards-drops-kind-item = アイテム
rs-rewards-drops-one-of-from = { $name } の { $count }種類から1つ
rs-rewards-drops-no-match = 「{ $query }」に一致するものはありません。
rs-rewards-drops-in-progress-empty = 進行中の Drop キャンペーンはありません。Drops が有効な配信を視聴して獲得を始めましょう。
rs-rewards-drops-in-progress-no-match = その検索に一致する進行中の Drops はありません。

# sleep_timer.rs
rs-sleep-timer-less-than-minute = 1分未満
rs-sleep-timer-minutes = { $m }分
rs-sleep-timer-hours = { $h }時間
rs-sleep-timer-hours-minutes = { $h }時間{ $m }分
rs-sleep-timer-stops-in = { $duration }後に停止

# system_notify.rs
rs-system-notify-send = 送信

# watch_drops.rs
rs-watch-drops-watched-link-to-claim = 視聴済み · 連携して受け取る
rs-watch-drops-link-prompt = これらの報酬を受け取るにはアカウントを連携してください
rs-watch-drops-link-prompt-game = これらの報酬を受け取るには { $game } アカウントを連携してください
rs-watch-drops-status-claimed = 受け取り済み
rs-watch-drops-status-claiming = 受け取り中
rs-watch-drops-status-watched = 視聴済み
rs-watch-drops-status-ready = 受け取り可
rs-watch-drops-status-starts-when-you-watch = 視聴すると開始します
rs-watch-drops-fallback-name = Drop
rs-watch-drops-campaign-step = { $name } · { $index } / { $total }
rs-watch-drops-spoken-claiming = { $name }、受け取り中
rs-watch-drops-spoken-connect = { $name }、受け取るにはゲームアカウントを連携してください
rs-watch-drops-spoken-watched = { $name }、視聴済み、未付与
rs-watch-drops-spoken-ready = { $name }、受け取り可能です
rs-watch-drops-spoken-minutes-left = { $name }、残り{ $count }分
rs-watch-drops-claimed-of = { $claimed } / { $total } 受け取り済み

# Rust lane S15 (image upload, link preview, popouts, screen capture, streaming, Twitch, Cast, Discord presence, Kick, TikTok)

rs-image-upload-no-image = 画像が送信されませんでした。
rs-image-upload-storage-on-device = このデバイス上で { $size }
rs-image-upload-folder-not-found = アップロードフォルダが見つかりませんでした。
rs-image-upload-folder-on-phones = スマートフォンではアップロードフォルダはアプリ内に保存されます。
rs-image-upload-not-in-list = そのアップロードはリストから削除されています。
rs-image-upload-no-copy-left = 再送信できる画像のコピーが残っていません。
rs-image-upload-host-removed = その画像のアップロード先は設定から削除されています。
rs-image-upload-copy-unreadable = 保存されたコピーを読み込めませんでした。
rs-image-upload-unsupported-file = そのファイルは StreamNook で送信できる画像形式ではありません。
rs-image-upload-open-failed = そのファイルを開けませんでした。
rs-image-upload-too-large = その画像は 25 MB を超えています。

rs-link-preview-clipped-by = クリップ作成者: { $name }
rs-link-preview-free = 無料
rs-link-preview-reddit-video = Reddit 動画

rs-popout-window-chat-overlay-title = StreamNook チャットオーバーレイ: { $name }
rs-popout-window-emotes-title = StreamNook エモート

rs-screen-capture-player-offscreen = プレーヤーが画面に表示されていません
rs-screen-capture-no-pictures-folder = ピクチャフォルダが見つかりませんでした
rs-screen-capture-create-dir-failed = { $dir } を作成できませんでした: { $error }
rs-screen-capture-save-failed = スクリーンショットを保存できませんでした: { $error }

rs-streaming-provider-unsupported = { $provider } の配信はこのビルドではまだサポートされていません
rs-streaming-unrecognized-twitch-url = 認識できない Twitch URL です: { $url }
rs-streaming-rewind-restricted = { $channel } はアーカイブの視聴を制限しているため、この配信を巻き戻せません
rs-streaming-no-channel-to-rewind = 巻き戻すチャンネルがありません
rs-streaming-no-recording-to-rewind = { $channel } には巻き戻せるこの配信のアーカイブがありません（VOD が無効の可能性があります）

rs-twitch-clip-live-only = クリップを作成できるのはライブ配信のみです
rs-twitch-clip-sign-in-again = クリップを作成するには Twitch に再サインインしてください
rs-twitch-clip-early-live = 配信が始まったばかりです。クリップ作成まで 30 秒ほどお待ちください。
rs-twitch-clip-early-vod = まず動画を 30 秒以上再生してください
rs-twitch-clip-busy = Twitch のクリップ作成が混雑しています。1 分ほど待ってからもう一度お試しください。
rs-twitch-clip-failed = クリップを作成できませんでした
rs-twitch-clip-channel-off = このチャンネルではクリップが無効になっています。
rs-twitch-clip-throttled = 現在 Twitch でクリップ作成が制限されています。1 分ほど待ってからもう一度お試しください。
rs-twitch-clip-refused-code = 現在ここではクリップを作成できません（{ $code }）。
rs-twitch-clip-no-footage = Twitch から映像データが返されませんでした。しばらくしてからもう一度お試しください。
rs-twitch-clip-footage-timeout = 映像の準備に時間がかかりすぎました。しばらくしてからもう一度お試しください。
rs-twitch-clip-copyright-music = 著作権保護された音楽が含まれているため、Twitch でこのクリップを作成できません。音楽のない場面をお試しください。
rs-twitch-clip-title-rejected = そのタイトルは Twitch に承認されませんでした。別のタイトルをお試しください。
rs-twitch-clip-unauthorized = このアカウントではこのチャンネルのクリップ作成が許可されていません。
rs-twitch-clip-music-check-unavailable = Twitch の音楽チェックが現在応答していません。1 分ほど待ってからもう一度お試しください。
rs-twitch-clip-recording-expired = このクリップの録画データの有効期限が切れました。最初からやり直してください。
rs-twitch-clip-create-failed = Twitch でクリップを作成できませんでした。もう一度お試しください。
rs-twitch-main-window-not-found = メインウィンドウが見つかりません
rs-twitch-invalid-url = 無効な URL です: { $error }
rs-twitch-overlay-own-failed = オーバーレイをメインウィンドウに関連付けられませんでした: { $error }
rs-twitch-overlay-open-failed = Twitch オーバーレイウィンドウを開けませんでした: { $error }
rs-twitch-subscribe-title = { $channel } にサブスクライブ
rs-twitch-donate-title = 寄付

rs-cast-session-tv-open-failed = テレビでこの配信を開けませんでした。
rs-cast-session-connect-device-failed = デバイスに接続できませんでした。
rs-cast-session-connect-named-failed = { $name } に接続できませんでした。
rs-cast-session-tv-play-failed = テレビでこの配信を再生できませんでした。
rs-cast-session-stream-ended = 配信が終了しました。
rs-cast-session-on-kick = Kick の { $name }
rs-cast-session-on-twitch = Twitch の { $name }
rs-cast-session-send-failed = テレビに配信を送信できませんでした。
rs-cast-session-not-castable = { $platform } の配信はまだキャストできません。テレビで観るには画面ミラーリングをご利用ください。
rs-cast-session-stream-not-found = { $login } の配信が見つかりませんでした（{ $error }）。
rs-cast-session-kick-unavailable = このビルドでは Kick は利用できません。
rs-cast-session-no-audio-only = この配信には音声のみ版がなく、スピーカーでは映像を再生できません。
rs-cast-session-no-tv-version = この配信にはテレビで再生できるバージョンがありません。

rs-discord-presence-idle-1 = 神回を求めてチャンネル巡回中
rs-discord-presence-idle-2 = Twitch のジャングルで迷子中
rs-discord-presence-idle-3 = 次のハイプトレインを探索中
rs-discord-presence-idle-4 = ひとり雑談中…
rs-discord-presence-idle-5 = 伝説の Kappa を探し中
rs-discord-presence-idle-6 = プロ並みにネタバレ回避中
rs-discord-presence-idle-7 = VOD でのんびり中
rs-discord-presence-idle-8 = エモート宇宙を探検中
rs-discord-presence-idle-9 = 現実のフォロー解除ボタンはどこ？
rs-discord-presence-idle-10 = 離席中、でも目は画面に釘付け
rs-discord-presence-idle-11 = モニターとにらめっこ中
rs-discord-presence-idle-12 = 頭の中がエモート限定モード
rs-discord-presence-idle-13 = リスポーン中…
rs-discord-presence-idle-14 = 次のレイド先を考え中
rs-discord-presence-idle-15 = カフェインとノリで稼働中
rs-discord-presence-idle-16 = 次の「今のクリップ！」待ち
rs-discord-presence-idle-17 = 1080p60 で華麗に先延ばし中
rs-discord-presence-idle-18 = 4K 画質で現実逃避中
rs-discord-presence-idle-19 = ロード画面の草原で外気浴中
rs-discord-presence-idle-20 = 心はサブスク済み、財布は検討中
rs-discord-presence-idle-21 = 見知らぬ人のプレイに感情移入中
rs-discord-presence-idle-22 = 上手い人のプレイで擬似体験中
rs-discord-presence-idle-23 = ガチ競技レベルの ROM 専
rs-discord-presence-idle-24 = 誰かの頑張りを眺めて満足中
rs-discord-presence-idle-25 = 自分の人格はだいたい人の配信製
rs-discord-presence-idle-26 = チャット目当てで来てカオスに居着いた
rs-discord-presence-idle-27 = あと1配信だけ見たら寝る（嘘）
rs-discord-presence-idle-28 = おすすめ欄に育てられています
rs-discord-presence-idle-29 = 財布ではなく視聴時間を投げ銭中
rs-discord-presence-idle-30 = フォロー中一覧を仕事並みに更新中
rs-discord-presence-idle-31 = 無給のプロ観戦者
rs-discord-presence-idle-32 = チャット欄が今の作業スペース

rs-discord-presence-personal-1 = どうも { $name } です、停止ボタンがありません
rs-discord-presence-personal-2 = { $name } は4配信前から「次で最後」と言っている
rs-discord-presence-personal-3 = { $name } はこれを「リサーチ」と呼んでいる
rs-discord-presence-personal-4 = 誰か { $name } に外へ出るよう言ってあげて
rs-discord-presence-personal-5 = { $name } は明日こそ外に出る予定。たぶん。
rs-discord-presence-personal-6 = { $name } は高画質 HD でダメになり中
rs-discord-presence-personal-7 = { $name } は配信視聴を個性だと勘違いしている
rs-discord-presence-personal-8 = { $name } の視聴リストが助けを求めている
rs-discord-presence-personal-9 = { $name } はやるべきことを全部放置してここにいる
rs-discord-presence-personal-10 = { $name } は家賃が稼げる勢いでチャットを打っている
rs-discord-presence-personal-11 = { $name } の人格を読み込み中… 99%
rs-discord-presence-personal-12 = { $name } の心の支えはネットの知らない人たち
rs-discord-presence-personal-13 = { $name } は生産性よりここを選んだ
rs-discord-presence-personal-14 = { $name } は持論は強いが誘いはゼロ
rs-discord-presence-personal-15 = { $name } は「1本だけ」を押して1日を溶かした
rs-discord-presence-personal-16 = 「まだ見ていますか？」は { $name } のためにある

rs-discord-presence-promo-1 = StreamNook をダウンロード
rs-discord-presence-promo-2 = 一緒に見る？
rs-discord-presence-promo-3 = StreamNook を入手
rs-discord-presence-promo-4 = 仲間になろう
rs-discord-presence-promo-5 = ブラウザ卒業しよう
rs-discord-presence-promo-6 = この環境を真似する
rs-discord-presence-promo-7 = しかも無料だよ
rs-discord-presence-promo-8 = 同じ環境で観よう
rs-discord-presence-promo-9 = ROM 専をアップグレード
rs-discord-presence-promo-10 = 気になってるでしょ
rs-discord-presence-promo-11 = StreamNook へようこそ
rs-discord-presence-promo-12 = スマートに ROM ろう
rs-discord-presence-promo-13 = 抵抗は無意味だ
rs-discord-presence-promo-14 = ようこそこちら側へ
rs-discord-presence-promo-15 = 完全無料・条件なし
rs-discord-presence-promo-16 = 今すぐ入れよう

rs-discord-presence-more = 他 +{ $count } 件
rs-discord-presence-kind-vod = VOD
rs-discord-presence-kind-clip = クリップ
rs-discord-presence-kind-stream = 配信
rs-discord-presence-live-on = { $platform } で配信中
rs-discord-presence-preset-classic-label = クラシック
rs-discord-presence-preset-classic-blurb = カテゴリーアート、プラットフォームバッジ、配信タイトル
rs-discord-presence-preset-spotlight-label = スポットライト
rs-discord-presence-preset-spotlight-blurb = 配信者のアイコンとメンバーリスト上の名前
rs-discord-presence-preset-lowkey-label = シンプル
rs-discord-presence-preset-lowkey-blurb = 名前やタイトルを隠して StreamNook のみ表示
rs-discord-presence-preset-spotlight-offline = { $streamer } のチャット
rs-discord-presence-preset-spotlight-grid = { $count } 件の配信
rs-discord-presence-preset-lowkey-watching = { $platform } を視聴中
rs-discord-presence-preset-lowkey-replay = リプレイを視聴中
rs-discord-presence-preset-lowkey-grid = { $count } 件の配信を視聴中
rs-discord-presence-preset-lowkey-offline = チャットでまったり中
rs-discord-presence-verb-listening = 再生中
rs-discord-presence-verb-watching = 視聴中
rs-discord-presence-verb-playing = プレイ中
rs-discord-presence-sample-second = 2つ目の配信
rs-discord-presence-sample-third = 3つ目の配信
rs-discord-presence-sample-title = ここに配信タイトルが表示されます

rs-kick-auth-not-configured = Kick アプリが設定されていません
rs-kick-auth-window-closed = 完了する前に Kick サインインウィンドウが閉じられました。
rs-kick-auth-timed-out = Kick ログインがタイムアウトしました（リダイレクトを受信できませんでした）
rs-kick-auth-state-mismatch = Kick ログインの状態が一致しないため中止しました
rs-kick-auth-port-busy = ブラウザでの Kick サインインにはポート 3000 が必要ですが、別のアプリが使用中です。ポート不要の設定画面から Kick を連携してください。
rs-kick-auth-token-exchange-failed = Kick のトークン交換に失敗しました（HTTP { $status }）: { $body }
rs-kick-auth-callback-title = Kick を StreamNook に連携しました ✓
rs-kick-auth-callback-body = このタブを閉じてアプリに戻れます。
rs-kick-auth-no-code = Kick のリダイレクトに認証コードが含まれていませんでした
rs-kick-auth-open-browser-failed = Kick ログイン用のブラウザを開けませんでした: { $error }

rs-provider-pace-duplicate = 過去 30 秒以内に同じメッセージが送信されています
rs-provider-pace-too-long = { $seconds ->
   *[other] Kick の送信制限: 次に送信できるまであと { $seconds } 秒です
}

rs-kick-connect-to-send = 送信するには Kick アカウントを連携してください
rs-kick-channel-not-resolved = Kick チャンネルの解決中です。少し待ってからもう一度お試しください
rs-kick-send-failed = Kick への送信に失敗しました（HTTP { $status }）
rs-kick-connect-to-moderate = モデレーションするには Kick アカウントを連携してください
rs-kick-ban-failed = Kick での BAN に失敗しました（HTTP { $status }）: { $body }
rs-kick-unban-failed = Kick での BAN 解除に失敗しました（HTTP { $status }）: { $body }
rs-kick-delete-failed = Kick でのメッセージ削除に失敗しました（HTTP { $status }）: { $body }
rs-kick-resub = { $months ->
   *[other] { $user } が { $months } か月間サブスクライブしました！
}
rs-kick-sub = { $user } がサブスクライブしました！
rs-kick-anonymous = 匿名
rs-kick-sub-gift-single = { $gifter } が { $user } にサブスクギフトを贈りました！
rs-kick-sub-gift-multi = { $count ->
   *[other] { $gifter } が { $count } 件のサブスクギフトを贈りました！
}
rs-kick-badge-level = レベル { $level }
rs-kick-invalid-channel-name = 有効な Kick チャンネル名ではありません。
rs-kick-channel-not-found = 「{ $name }」という Kick チャンネルは見つかりませんでした。スペルを確認してください。

rs-kick-account-sync-no-app = Kick 同期用のアプリハンドルを利用できません
rs-kick-account-sign-in-title = Kick にサインイン
rs-kick-account-sync-window-failed = Kick 同期ウィンドウを開けませんでした: { $error }
rs-kick-account-sync-window-closed = 応答前に Kick 同期ウィンドウが閉じられました
rs-kick-account-sign-in-timed-out = Kick サインインがタイムアウトしました
rs-kick-account-sign-in-no-app = Kick サインイン用のアプリハンドルを利用できません
rs-kick-account-window-open-failed = Kick サインインウィンドウを開けませんでした。
rs-kick-account-kept-old-account = Kick サインインウィンドウにサインアウト済みのアカウントが残っていました。もう一度連携してください。
rs-kick-account-follows-unreadable = サインインしましたが、Kick のフォロー一覧を読み込めませんでした

rs-kick-door-connect = このルールを実行するには Kick アカウントを連携してください
rs-kick-door-other-account = Kick は別のアカウントでサインインしています
rs-kick-door-unresolved = Kick でこのチャンネルがまだ解決されていません
rs-kick-door-rejected-401 = Kick で認証が拒否されました（401）
rs-kick-door-refused-msg = Kick に拒否されました（{ $status }）: { $message }
rs-kick-door-refused = Kick に拒否されました（{ $status }）
rs-kick-door-not-accepted = Kick でメッセージが受理されませんでした
rs-kick-door-unreachable = Kick に接続できませんでした
rs-kick-door-no-message-id = そのメッセージには Kick で削除できる ID がありません

rs-kick-media-refused = Kick がこの配信を拒否しました。1 分ほど待ってからもう一度お試しください。
rs-kick-media-not-live = { $slug } は現在配信していません
rs-kick-media-channel-not-found = Kick チャンネル「{ $slug }」が見つかりませんでした

rs-kick-profile-not-found = Kick に「{ $username }」の情報はありませんでした
rs-kick-profile-unreadable = Kick から読み取れないプロフィールが返されました: { $error }

rs-tiktok-nothing-to-send = 送信する内容がありません
rs-tiktok-sign-in-to-chat = チャットするには TikTok にサインインしてください
rs-tiktok-not-live = @{ $handle } は現在配信していません
rs-tiktok-user-not-found = TikTok で @{ $user } が見つかりませんでした
rs-tiktok-creator-not-live = この TikTok クリエイターは現在配信していません
rs-tiktok-age-restricted = この TikTok LIVE には年齢制限があります
rs-tiktok-connect-failed = TikTok LIVE に接続できませんでした: { $error }
rs-tiktok-followed = がフォローしました
rs-tiktok-shared = がシェアしました
rs-tiktok-a-gift = ギフト
rs-tiktok-sent-gift = が { $gift } を贈りました
rs-tiktok-sent-gift-multi = が { $gift } ×{ $count } を贈りました
rs-tiktok-diamonds = { $count ->
   *[other] { $count } ダイヤモンド
}
rs-tiktok-sent-likes = { $count ->
   *[other] が { $count } いいねを送りました
}

rs-tiktok-media-age-sign-in = @{ $handle } の LIVE は 18 歳以上限定です。視聴するには TikTok にサインインしてください。
rs-tiktok-media-age-cannot-watch = @{ $handle } の LIVE は 18 歳以上限定で、お使いの TikTok アカウントでは視聴できません
rs-tiktok-media-not-found = TikTok で @{ $handle } が見つかりませんでした
rs-tiktok-media-private = @{ $handle } のプロフィールは非公開です
rs-tiktok-media-age-18-plus = この TikTok LIVE は 18 歳以上限定です
rs-tiktok-media-no-answer = TikTok から応答がありませんでした: { $error }
rs-tiktok-media-unsupported-format = @{ $handle } は StreamNook で再生できない形式で配信しています
rs-tiktok-media-start-failed = @{ $handle } を開始できませんでした

# Rust lane S16: TikTok/YouTube providers, song ID, stream manager

# services/providers/tiktok_send.rs
rs-tiktok-send-unreachable = TikTokチャットに接続できませんでした：{ $reason }
rs-tiktok-send-unreachable-unknown = TikTokチャットに接続できませんでした
rs-tiktok-send-mobile-unavailable = この端末ではまだTikTokへの送信に対応していません
rs-tiktok-send-unreadable = TikTokからの応答を読み取れませんでした
rs-tiktok-send-sign-in-again = チャットするにはTikTokに再サインインしてください
rs-tiktok-send-refused-code = TikTokが送信を拒否しました（コード { $code }）

# services/providers/youtube.rs
rs-youtube-connect-to-send = 送信するにはYouTubeアカウントを連携してください
rs-youtube-still-connecting = YouTubeチャットに接続中です。少し待ってからもう一度お試しください
rs-youtube-channel-not-resolved = YouTubeチャンネルの読み込みがまだ完了していません
rs-youtube-sign-in-required = この操作にはYouTubeへのサインインが必要です
rs-youtube-not-live = 「{ $channel }」は現在配信していません（またはチャットが利用できません）
rs-youtube-gifted-membership = { $name } さんがメンバーシップのギフトを受け取りました
rs-youtube-super-sticker = Super Sticker・{ $amount }
rs-youtube-super-chat = Super Chat・{ $amount }
rs-youtube-super-sticker-from = { $name } さんからのSuper Sticker・{ $amount }
rs-youtube-super-chat-from = { $name } さんからのSuper Chat・{ $amount }
rs-youtube-new-member = 新規メンバー
rs-youtube-gifted-memberships = メンバーシップをギフト
rs-youtube-gifted-memberships-by = { $name } さんがメンバーシップをギフトしました
rs-youtube-badge-member = メンバー
rs-youtube-badge-moderator = モデレーター
rs-youtube-badge-verified = 確認済み
rs-youtube-badge-owner = チャンネル所有者

# services/providers/youtube_media.rs
rs-youtube-media-not-live = { $channel } は現在配信していません
rs-youtube-media-scheduled-minutes = { $channel } はまだ配信を開始していません。約{ $count ->
   *[other] { $count }分後
}に開始予定です
rs-youtube-media-scheduled-hours = { $channel } はまだ配信を開始していません。約{ $count ->
   *[other] { $count }時間後
}に開始予定です
rs-youtube-media-vpn-blocked = サインイン中ですが、この接続（VPNや共有IP）からの再生がYouTubeにブロックされました。サーバーを切り替えるかVPNをオフにしてお試しください。
rs-youtube-media-session-expired = YouTubeセッションの有効期限が切れました。「{ $channel }」を視聴するには再サインインしてください。
rs-youtube-media-session-expired-mobile = YouTubeセッションの有効期限が切れました。「{ $channel }」を視聴するにはデスクトップ版でサインインしてください。
rs-youtube-media-members-only-signin = 「{ $channel }」はメンバー限定です。視聴するにはYouTubeにサインインしてください。
rs-youtube-media-age-restricted-signin = 「{ $channel }」は年齢制限があります。視聴するにはYouTubeにサインインしてください。
rs-youtube-media-resolve-failed = 「{ $channel }」のYouTube配信を読み込めませんでした：{ $error }
rs-youtube-media-login-required-signin = 「{ $channel }」を視聴するにはYouTubeへのサインインが必要です。続行するにはサインインしてください。
rs-youtube-media-login-required-mobile = 「{ $channel }」の視聴にはサインインが必要ですが、現在はデスクトップ版のみ対応しています。
rs-youtube-media-invalid-channel-link = YouTubeチャンネルのリンクではありません。
rs-youtube-media-lookup-unreachable = リンクを確認するためにYouTubeに接続できませんでした。もう一度お試しください。
rs-youtube-media-no-channel-at-link = そのリンクにYouTubeチャンネルが見つかりません。

# services/providers/youtube_send.rs
rs-youtube-send-signed-out = ここでチャットするにはYouTubeへのサインインが必要です。YouTubeを再連携してもう一度お試しください。
rs-youtube-send-permission-denied = このアカウントはこの配信でチャットする権限がありません。
rs-youtube-send-unreachable = YouTubeに接続できませんでした。ネットワーク接続を確認してもう一度お試しください。
rs-youtube-send-rate-limited = メッセージの送信が速すぎます。少し待ってからもう一度お試しください。
rs-youtube-send-server-error = 現在YouTube側で問題が発生しています。少し待ってからもう一度お試しください。
rs-youtube-send-retry = YouTubeがメッセージを受け付けませんでした。もう一度送信してみてください。
rs-youtube-send-rejected = YouTubeがメッセージを受け付けませんでした。
rs-youtube-send-empty = メッセージを入力してください
rs-youtube-send-too-long = YouTubeのメッセージは最大{ $max }文字までです
rs-youtube-send-cooldown = 次のメッセージを送信するまで{ $seconds }秒待つ必要があります

# services/song_id/mod.rs and shazam.rs
rs-song-id-not-enough-audio = 曲を特定するのに十分な音声を取得できませんでした。
rs-shazam-request-failed = Shazamリクエストに失敗しました：{ $error }
rs-shazam-rate-limited = Shazamによって接続が制限されています。1分ほど待ってからもう一度お試しください。
rs-shazam-bad-status = Shazamがステータス { $code } を返しました
rs-shazam-parse-failed = Shazamの応答を解析できませんでした：{ $error }

# services/stream_manager.rs
rs-stream-manager-lang-en = 英語
rs-stream-manager-lang-ar = アラビア語
rs-stream-manager-lang-bg = ブルガリア語
rs-stream-manager-lang-ca = カタルーニャ語
rs-stream-manager-lang-zh = 中国語
rs-stream-manager-lang-zh-hk = 広東語
rs-stream-manager-lang-cs = チェコ語
rs-stream-manager-lang-da = デンマーク語
rs-stream-manager-lang-nl = オランダ語
rs-stream-manager-lang-fi = フィンランド語
rs-stream-manager-lang-fr = フランス語
rs-stream-manager-lang-de = ドイツ語
rs-stream-manager-lang-el = ギリシャ語
rs-stream-manager-lang-hi = ヒンディー語
rs-stream-manager-lang-hu = ハンガリー語
rs-stream-manager-lang-id = インドネシア語
rs-stream-manager-lang-it = イタリア語
rs-stream-manager-lang-ja = 日本語
rs-stream-manager-lang-ko = 韓国語
rs-stream-manager-lang-ms = マレー語
rs-stream-manager-lang-no = ノルウェー語
rs-stream-manager-lang-pl = ポーランド語
rs-stream-manager-lang-pt = ポルトガル語
rs-stream-manager-lang-ro = ルーマニア語
rs-stream-manager-lang-ru = ロシア語
rs-stream-manager-lang-sk = スロバキア語
rs-stream-manager-lang-es = スペイン語
rs-stream-manager-lang-sv = スウェーデン語
rs-stream-manager-lang-tl = タガログ語
rs-stream-manager-lang-th = タイ語
rs-stream-manager-lang-tr = トルコ語
rs-stream-manager-lang-uk = ウクライナ語
rs-stream-manager-lang-vi = ベトナム語
rs-stream-manager-lang-asl = アメリカ手話
rs-stream-manager-lang-other = その他

rs-stream-manager-only-broadcaster-editor-info = 配信情報を変更できるのは配信者とエディターのみです
rs-stream-manager-only-broadcaster-raid = このチャンネルからレイドできるのは配信者のみです
rs-stream-manager-only-broadcaster-ads = 広告を再生できるのは配信者のみです
rs-stream-manager-needs-moderator = モデレーター権限が必要です
rs-stream-manager-needs-mod-or-editor = モデレーターまたはエディター権限が必要です

rs-stream-manager-dur-sec = { $count }秒
rs-stream-manager-dur-min = { $count }分
rs-stream-manager-dur-minutes-short = { $count }分
rs-stream-manager-hours-short = { $hours }時間
rs-stream-manager-hours-minutes-short = { $hours }時間{ $minutes }分
rs-stream-manager-dur-hours = { $count ->
   *[other] { $count }時間
}
rs-stream-manager-dur-days = { $count ->
   *[other] { $count }日
}
rs-stream-manager-dur-weeks = { $count ->
   *[other] { $count }週間
}
rs-stream-manager-dur-months = { $count ->
   *[other] { $count }か月
}

rs-stream-manager-role-broadcaster = 自分のチャンネル
rs-stream-manager-role-editor = このチャンネルのエディターです
rs-stream-manager-role-moderator = このチャンネルのモデレーターです
rs-stream-manager-role-mod-editor = このチャンネルのモデレーター兼エディターです
rs-stream-manager-role-viewer = このチャンネルの管理権限はありません

rs-stream-manager-section-info = 配信情報
rs-stream-manager-section-poll-running = 投票を実施中
rs-stream-manager-section-poll-start = 投票を開始
rs-stream-manager-section-prediction-running = 予想を実施中
rs-stream-manager-section-prediction-start = 予想を開始
rs-stream-manager-section-raid-counting = レイドのカウントダウン中
rs-stream-manager-section-raid-start = チャンネルをレイド
rs-stream-manager-section-ads = 広告ブレイクを開始
rs-stream-manager-section-rewards = 報酬キュー
rs-stream-manager-queue-waiting = { $count }件待機中
rs-stream-manager-section-announce = お知らせ

rs-stream-manager-group-channel = チャンネル
rs-stream-manager-group-chat = チャット
rs-stream-manager-page-poll = 投票
rs-stream-manager-live-running = 実施中
rs-stream-manager-page-prediction = 予想
rs-stream-manager-live-locked = ロック済み
rs-stream-manager-page-raid = レイド
rs-stream-manager-live-counting-down = カウントダウン中
rs-stream-manager-page-ads = 広告ブレイク
rs-stream-manager-page-chat-modes = チャットモード
rs-stream-manager-page-moderation = モデレーション

rs-stream-manager-tag-empty = タグは空にできません
rs-stream-manager-tag-too-long = タグは最大{ $max }文字までです
rs-stream-manager-tag-invalid-chars = タグには文字と数字のみ使用できます（空白や記号は不可）
rs-stream-manager-title-over = { $len } / { $max }・{ $over }文字超過
rs-stream-manager-title-empty = タイトルを入力してください
rs-stream-manager-title-too-long = タイトルは最大{ $max }文字までです
rs-stream-manager-tags-too-many = タグは最大{ $max }個までです
rs-stream-manager-tag-duplicate = そのタグはすでに追加されています
rs-stream-manager-language-invalid = リストから言語を選んでください
rs-stream-manager-emoji-popular = タイトルで人気の絵文字
rs-stream-manager-emoji-yours = よく使うタイトル絵文字

rs-stream-manager-twitch-no-answer = Twitchから応答がありませんでした
rs-stream-manager-pick-outcome-empty = 勝った結果を番号またはタイトルで指定してください
rs-stream-manager-pick-outcome-none = 「{ $wanted }」に一致する結果がありません
rs-stream-manager-question-empty = 質問を入力してください
rs-stream-manager-question-too-long = 質問は最大{ $max }文字までです
rs-stream-manager-poll-choices-range = 投票の選択肢は{ $min }〜{ $max }個にしてください
rs-stream-manager-poll-choice-too-long = 各選択肢は最大{ $max }文字までです
rs-stream-manager-poll-duration-range = 投票の時間は15秒〜30分の範囲で指定してください
rs-stream-manager-prediction-outcomes-range = 予想の結果は{ $min }〜{ $max }個にしてください
rs-stream-manager-prediction-outcome-too-long = 各結果は最大{ $max }文字までです
rs-stream-manager-prediction-duration-range = 予想の受付時間は30秒〜30分の範囲で指定してください

rs-stream-manager-offline = オフライン
rs-stream-manager-live = ライブ

rs-stream-manager-ads-scope-hint = ここで広告スケジュールを表示するには、アカウント設定からTwitchに再サインインしてください。
rs-stream-manager-snooze-refresh = スヌーズ残数なし（{ $time }後に1回回復）
rs-stream-manager-snooze-none = スヌーズ残数なし
rs-stream-manager-snooze-left = { $count ->
   *[other] スヌーズ残り{ $count }回
}
rs-stream-manager-prerolls-off = プレロール広告は{ $time }オフです
rs-stream-manager-next-ad-in = 次の広告まで{ $time }

rs-stream-manager-followers-any = すべてのフォロワー
rs-stream-manager-mode-followers = フォロワー限定
rs-stream-manager-mode-followers-short = フォロワー
rs-stream-manager-mode-slow = スローモード
rs-stream-manager-mode-slow-short = スロー
rs-stream-manager-mode-subs = サブスクライバー限定
rs-stream-manager-mode-subs-short = サブスク
rs-stream-manager-mode-emotes = エモート限定
rs-stream-manager-mode-emotes-short = エモート
rs-stream-manager-mode-unique = ユニークチャット
rs-stream-manager-mode-unique-short = ユニーク

rs-stream-manager-color-primary = チャンネルカラー
rs-stream-manager-color-blue = 青
rs-stream-manager-color-green = 緑
rs-stream-manager-color-orange = オレンジ
rs-stream-manager-color-purple = 紫
rs-stream-manager-unknown-chat-mode = 不明なチャットモード：{ $mode }

rs-stream-manager-ago-just-now = たった今
rs-stream-manager-ago-min = { $count }分前
rs-stream-manager-ago-hours = { $count }時間前
rs-stream-manager-ago-days = { $count }日前
rs-stream-manager-someone = 誰か
rs-stream-manager-reward-fallback = 報酬
rs-stream-manager-nothing-waiting = 待機中の項目はありません

rs-stream-manager-action-failed = { $action }：{ $reason }
rs-stream-manager-gql-forbidden = このチャンネルではその操作がTwitchによって許可されていません
rs-stream-manager-gql-integrity = Twitchのセキュリティチェックでブロックされました。デスクトップ版でお試しください
rs-stream-manager-gql-not-found = すでに終了しています
rs-stream-manager-gql-already-running = すでに進行中です

rs-stream-manager-nothing-changed = 変更はありません
rs-stream-manager-switched-account = Twitchアカウントが切り替わりました。このアカウントを使うには開き直してください。
rs-stream-manager-web-other-account = StreamNookのtwitch.tvセッションが別のアカウントになっています。このチャンネルを管理するにはアカウント設定からTwitchに再サインインしてください。
rs-stream-manager-web-unknown-owner = このtwitch.tvセッションのアカウントを判別できませんでした
rs-stream-manager-sign-in-first = 先にTwitchにサインインしてください
rs-stream-manager-account-read-failed = Twitchアカウントを読み取れませんでした
rs-stream-manager-reach-twitch-failed = Twitchに接続できませんでした：{ $error }
rs-stream-manager-unreadable-answer = Twitchから読み取れない応答が返されました
rs-stream-manager-role-read-failed = このチャンネルでの権限を読み取れませんでした
rs-stream-manager-channel-not-found = そのIDのTwitchチャンネルが見つかりません
rs-stream-manager-queue-read-failed = 報酬キューを読み込めませんでした：{ $error }
rs-stream-manager-problem-polls-predictions = 投票と予想：{ $error }

rs-stream-manager-no-poll-running = 現在実施中の投票はありません
rs-stream-manager-poll-read-failed = 実施中の投票を読み込めませんでした：{ $error }
rs-stream-manager-no-prediction-running = 現在実施中の予想はありません
rs-stream-manager-prediction-read-failed = 実施中の予想を読み込めませんでした：{ $error }

rs-stream-manager-info-saved = 配信情報を保存しました
rs-stream-manager-info-read-before-save-failed = 保存前に配信情報を読み込めませんでした：{ $error }
rs-stream-manager-info-save-failed = 配信情報を保存できませんでした
rs-stream-manager-info-saved-tags-failed = 保存しましたが、タグは反映されませんでした
rs-stream-manager-tags-save-failed = タグを保存できませんでした

rs-stream-manager-poll-start-failed = 投票を開始できませんでした
rs-stream-manager-poll-started = 投票を開始しました
rs-stream-manager-poll-end-failed = 投票を終了できませんでした
rs-stream-manager-poll-ended = 投票を終了しました
rs-stream-manager-poll-removed = 投票を削除しました

rs-stream-manager-prediction-start-failed = 予想を開始できませんでした
rs-stream-manager-prediction-started = 予想を開始しました
rs-stream-manager-prediction-already-locked = この予想はすでにロックされています
rs-stream-manager-prediction-locked = 予想をロックしました
rs-stream-manager-prediction-canceled = 予想をキャンセルし、ポイントを返還しました
rs-stream-manager-prediction-paid-out = 予想のポイントを配当しました
rs-stream-manager-action-did-not-go-through = 操作を完了できませんでした

rs-stream-manager-raiding = { $target } へレイド中
rs-stream-manager-raid-canceled = レイドをキャンセルしました
rs-stream-manager-raid-sent = レイドを送信しました

rs-stream-manager-ad-length-invalid = リストから長さを選んでください
rs-stream-manager-ad-started = 広告ブレイクを開始しました（{ $length }）
rs-stream-manager-ad-snoozed = 次の広告をスヌーズしました

rs-stream-manager-nothing-picked = 選択されていません
rs-stream-manager-complete-failed = 完了できませんでした
rs-stream-manager-reject-failed = 却下できませんでした
rs-stream-manager-completed-one = 完了しました
rs-stream-manager-completed-count = { $count }件を完了しました
rs-stream-manager-rejected-one = 却下し、ポイントを返還しました
rs-stream-manager-rejected-count = { $count }件を却下し、ポイントを返還しました
rs-stream-manager-completed-all = すべて完了しました
rs-stream-manager-rejected-all = すべて却下し、ポイントを返還しました
rs-stream-manager-nothing-to-change = 変更する項目がありません
rs-stream-manager-reward-change-failed = 報酬を変更できませんでした
rs-stream-manager-reward-paused = 報酬を一時停止しました
rs-stream-manager-reward-resumed = 報酬を再開しました
rs-stream-manager-reward-enabled = 報酬を有効にしました
rs-stream-manager-reward-disabled = 報酬を無効にしました

rs-stream-manager-chat-updated = チャット設定を更新しました
rs-stream-manager-shield-on = シールドモードをオンにしました
rs-stream-manager-shield-off = シールドモードをオフにしました
rs-stream-manager-announce-empty = お知らせの内容を入力してください
rs-stream-manager-announce-too-long = お知らせは最大500文字までです
rs-stream-manager-announced = お知らせを送信しました

# Rust services: stream queue, auth overlays, Twitch service, watch dock, watch session

rs-stream-queue-invalid-channel = 配信キューに追加できない無効または未対応のチャンネルです
rs-stream-queue-full = 配信キューがいっぱいです（最大{ $max }件）

rs-tiktok-auth-no-app-handle = TikTok サインイン用のアプリハンドルを利用できません
rs-tiktok-auth-open-failed = TikTok のサインイン画面を開けませんでした: { $error }
rs-tiktok-auth-never-opened = TikTok のサインイン画面が開きませんでした
rs-tiktok-auth-incomplete = TikTok のサインインが完了しませんでした
rs-tiktok-auth-desktop-only = TikTok へのサインインは今のところデスクトップアプリのみ対応しています

rs-tv-screen-show-failed = テレビに配信を表示できませんでした。

rs-twitch-approval-title = Twitch で承認

rs-twitch-integrity-waits = Twitch のセキュリティチェックはチアー・ウィスパー・保存操作のタイミングで行われます

rs-twitch-resolver-rewind-restricted = { $channel } はアーカイブの視聴を制限しており、お使いのアカウントでは Twitch が再生を許可していないため、ここでは巻き戻せません。
rs-twitch-resolver-rewind-refused = お使いのアカウントでは Twitch が { $channel } のアーカイブ再生を拒否したため、ここでは巻き戻せません。

rs-twitch-service-warn-scope-missing = 警告を送るには Twitch の追加権限が必要です。アカウント設定から Twitch に再サインインして許可してください（他の設定は変わりません）。
rs-twitch-service-broadcaster-only-channel = タイトルやカテゴリーを変更できるのは配信者だけです
rs-twitch-service-refusal-cannot-ban = このユーザーはここでBAN・タイムアウトできません
rs-twitch-service-refusal-already-banned = すでにBANされています
rs-twitch-service-refusal-not-banned = BAN・タイムアウトされていません
rs-twitch-service-refusal-not-moderator = このチャンネルのモデレーターではありません
rs-twitch-service-refusal-missing-mod-scope = StreamNook にモデレーション権限の再付与が必要です。Twitch からサインアウトして再度サインインしてください
rs-twitch-service-refusal-http = Twitch から HTTP { $status } が返されました
rs-twitch-service-store-token-failed = トークンの保存に失敗しました: { $error }
rs-twitch-service-signin-cancelled-or-failed = サインインがキャンセルまたは失敗しました: { $error }
rs-twitch-service-no-signin-waiting = 待機中のサインインがありません。もう一度お試しください。
rs-twitch-service-signin-timeout = サインインがタイムアウトしました。もう一度お試しください。
rs-twitch-service-signin-state-mismatch = サインインを検証できませんでした（状態の不一致）。もう一度お試しください。
rs-twitch-service-no-auth-code = Twitch から認証コードが返されませんでした。
rs-twitch-service-login-successful = サインインしました
rs-twitch-service-token-exchange-failed = トークンの交換に失敗しました: { $error }
rs-twitch-service-device-flow-failed = デバイス認証の開始に失敗しました: { $error }
rs-twitch-service-device-code-expired = デバイスコードの有効期限が切れました。もう一度サインインしてください。
rs-twitch-service-token-polling-failed = トークン取得に失敗しました: { $error }
rs-twitch-service-rejected-delete = Twitch により削除が拒否されました（HTTP { $status }）: { $error }
rs-twitch-service-rejected-pin = Twitch によりピン留めが拒否されました（HTTP { $status }）: { $error }
rs-twitch-service-nothing-pinned = 現在ピン留めされているメッセージはありません
rs-twitch-service-rejected-unpin = Twitch によりピン解除が拒否されました（HTTP { $status }）: { $error }
rs-twitch-service-cannot-timeout-broadcaster = 配信者をタイムアウトすることはできません
rs-twitch-service-cannot-ban-broadcaster = 配信者をBANすることはできません
rs-twitch-service-cannot-timeout-self = 自分自身をタイムアウトすることはできません
rs-twitch-service-cannot-ban-self = 自分自身をBANすることはできません
rs-twitch-service-refused-timeout = Twitch によりタイムアウトが拒否されました: { $reason }
rs-twitch-service-refused-ban = Twitch によりBANが拒否されました: { $reason }
rs-twitch-service-refused-unban = Twitch によりBAN解除が拒否されました: { $reason }
rs-twitch-service-no-category-named = 「{ $name }」という Twitch カテゴリーが見つかりません
rs-twitch-service-channel-update-failed = チャンネル情報の更新に失敗しました（{ $status }）
rs-twitch-service-automod-no-longer-held = そのメッセージはもう保留されていません
rs-twitch-service-automod-not-allowed = このチャンネルの AutoMod を審査する権限がありません
rs-twitch-service-automod-failed = AutoMod リクエストに失敗しました（{ $status }）
rs-twitch-service-blocked-term-not-found = 「{ $text }」はブロックした語句リストにありません
rs-twitch-service-no-open-prediction = 現在進行中の予想はありません
rs-twitch-service-prediction-locked = 予想を締め切りました
rs-twitch-service-prediction-cancelled = 予想をキャンセルし、ポイントを返還しました
rs-twitch-service-prediction-paid-out = 予想のポイントを配当しました
rs-twitch-service-signin-not-accepted = Twitch にサインインが受け付けられませんでした（HTTP { $status }）
rs-twitch-service-rewards-reauth = 報酬を表示するには Twitch に再度サインインしてください
rs-twitch-service-rewards-needs-affiliate = チャンネルポイント報酬には Twitch アフィリエイトまたはパートナーチャンネルが必要です
rs-twitch-service-rewards-needs-permission = StreamNook が報酬を読み取る権限が必要です。Twitch からサインアウトして再度サインインしてください
rs-twitch-service-rewards-list-failed = 現在 Twitch から報酬一覧を取得できません
rs-twitch-service-role-signin-moderators = このチャンネルのモデレーターを見るには Twitch にサインインしてください。
rs-twitch-service-role-signin-vips = このチャンネルの VIP を見るには Twitch にサインインしてください。
rs-twitch-service-role-load-failed-moderators = このチャンネルのモデレーターを読み込めませんでした（Twitch: { $error }）。
rs-twitch-service-role-load-failed-vips = このチャンネルの VIP を読み込めませんでした（Twitch: { $error }）。
rs-twitch-service-role-unshared-moderators = Twitch からこのチャンネルのモデレーター一覧が共有されませんでした。
rs-twitch-service-role-unshared-vips = Twitch からこのチャンネルの VIP 一覧が共有されませんでした。
rs-twitch-service-prediction-already-locked = この予想はすでに締め切られています
rs-twitch-service-prediction-pick-outcome = 勝利した選択肢を番号またはタイトルで指定してください
rs-twitch-service-prediction-no-outcome-match = 「{ $wanted }」に一致する選択肢がありません
rs-twitch-service-blocked-term-added = 追加: { $ago }
rs-twitch-service-blocked-term-expiring-now = まもなく期限切れ
rs-twitch-service-blocked-term-expires-minutes = あと{ $count }分で期限切れ
rs-twitch-service-blocked-term-expires-hours = あと{ $count }時間で期限切れ
rs-twitch-service-blocked-term-expires-days = あと{ $count }日で期限切れ
rs-twitch-service-pin-duration-range = ピン留め時間は30秒〜30分で指定してください。省略すると配信終了まで固定されます

rs-twitch-signin-new-permissions-sentence = 新機能を使うため、Twitch への再サインインが必要です。
rs-twitch-signin-session-expired-sentence = Twitch のセッションが期限切れです。チャットに再接続するにはもう一度サインインしてください。
rs-twitch-signin-new-permissions-short = 新機能のため再サインイン
rs-twitch-signin-session-expired-short = セッション期限切れ、再サインイン

rs-vod-replay-load-failed = チャットリプレイを読み込めませんでした

rs-watch-dock-drops-name = Drops
rs-watch-dock-drops-line = このチャンネルでの Drop 進捗を報酬ごとに確認できます。
rs-watch-dock-points-name = チャンネルポイント
rs-watch-dock-points-line = 現在のポイント残高と、受け取り可能なボーナスを表示します。
rs-watch-dock-hype-train-name = ハイプトレイン
rs-watch-dock-hype-train-line = 現在のレベル、次のレベルまでの進捗、残り時間を表示します。
rs-watch-dock-streamer-name = この配信
rs-watch-dock-streamer-line = 配信中の情報、視聴者数、視聴時間、コラボ相手を表示します。
rs-watch-dock-emote-board-name = エモートボード
rs-watch-dock-emote-board-line = チャットで今よく使われているエモートと流れの速さを表示します。
rs-watch-dock-second-chat-name = セカンドチャット
rs-watch-dock-second-chat-line = もう1つのチャットをドック内に並べて表示します。
rs-watch-dock-mentions-name = メンション
rs-watch-dock-mentions-line = 自分の名前が呼ばれた最新のメッセージを表示します。
rs-watch-dock-clips-name = この配信のクリップ
rs-watch-dock-clips-line = この配信から作られた最新クリップを表示します。
rs-watch-dock-sound-name = 音量とスリープ
rs-watch-dock-sound-line = 音量・ミュート・スリープタイマーを配信のすぐ横で操作できます。
rs-watch-dock-channel-name = 自分のチャンネル
rs-watch-dock-channel-line = タイトルとカテゴリー、広告、投票、予想、レイドを管理します。
rs-watch-dock-channel-empty = 今ここで管理する項目はありません。
rs-watch-dock-moderation-name = モデレーション
rs-watch-dock-moderation-line = チャットモード、AutoMod の保留、最新のモデレーション履歴を表示します。
rs-watch-dock-moderation-empty = チャットは落ち着いています。保留はありません。
rs-watch-dock-commands-name = コマンド
rs-watch-dock-commands-line = よく使うチャットコマンドをワンタップで実行できます。
rs-watch-dock-commands-empty = よく使うコマンドをピン留めしましょう。

rs-watch-places-offline = オフライン
rs-watch-places-live = ライブ

rs-watch-session-category-advance-skipped = { $from } が { $game } に変更しました。キューの { $target } へ進みます（オフライン{ $count }件をスキップ）...
rs-watch-session-category-advance = { $from } が { $game } に変更しました。キューの { $target } へ進みます...
rs-watch-session-offline-advance-skipped = { $channel } がオフラインになりました。キューの { $target } へ進みます（オフライン{ $count }件をスキップ）...
rs-watch-session-offline-advance = { $channel } がオフラインになりました。キューの { $target } へ進みます...
rs-watch-session-offline-queue-offline = { $channel } がオフラインになりました。キュー内の配信もすべてオフラインです。
rs-watch-session-offline-no-similar = { $channel } がオフラインになりました。似た配信が見つかりませんでした。
rs-watch-session-offline-no-category = { $channel } がオフラインになりました。他に { $game } の配信がありません。
rs-watch-session-offline-no-followed = { $channel } がオフラインになりました。他にライブ中のフォローチャンネルがありません。
rs-watch-session-offline-followed-error = { $channel } がオフラインになりました。フォロー中の配信を読み込めませんでした。
rs-watch-session-offline-switching = { $channel } がオフラインになりました。{ $target } に切り替えています...
rs-watch-session-went-offline = { $channel } がオフラインになりました
rs-watch-session-did-not-return = { $channel } の配信は再開されませんでした

rs-watch-start-watching = { $login } を視聴中
rs-watch-start-no-channel = 視聴するチャンネルがありません

rs-youtube-auth-no-app-handle = YouTube ログイン用のアプリハンドルを利用できません
rs-youtube-auth-open-failed = YouTube のサインイン画面を開けませんでした: { $error }
rs-youtube-auth-never-mounted = YouTube のサインイン画面を読み込めませんでした
rs-youtube-auth-incomplete = YouTube のサインインが完了しませんでした
rs-youtube-auth-desktop-only = YouTube へのサインインは現在デスクトップのみ対応しています。

# Rust S18: components, overlay file, provider browse, settings, settings lists, ios ffi, lib, platform, auth proxy, ffz room badges, image upload, nuke, own line holds, relay probe, settings backups, streamnook backend, theme palette, token vault, watched chest, twitch login plugin, oauth server

rs-components-exe-path-failed = 現在の実行ファイルのパスを取得できませんでした: { $error }
rs-components-exe-dir-failed = 実行ファイルのフォルダーを取得できませんでした
rs-components-integrity-failed = アップデートの整合性チェックに失敗しました（期待値: { $expected }、実際: { $got }）。中止します。
rs-components-no-hash = アップデートに公開ハッシュがありません。中止します。
rs-components-signature-failed = アップデートの署名検証に失敗しました: { $error }。中止します。
rs-components-unsigned = アップデートに署名がありません。中止します。
rs-components-no-signing-key = このビルドにはアップデート署名鍵が設定されていません。中止します。
rs-components-no-update = 利用可能なアップデートはありません
rs-components-no-download-url = ダウンロード URL がありません
rs-components-no-bundle-name = パッケージ名がありません
rs-components-temp-dir-failed = 一時フォルダーを作成できませんでした: { $error }
rs-components-download-failed = パッケージのダウンロードに失敗しました: { $error }
rs-components-read-bundle-failed = パッケージの読み込みに失敗しました: { $error }
rs-components-save-bundle-failed = パッケージの保存に失敗しました: { $error }
rs-components-extract-dir-failed = 展開先フォルダーを作成できませんでした: { $error }
rs-components-extract-7z-failed = 7z パッケージの展開に失敗しました: { $error }
rs-components-copy-manifest-failed = components.json のコピーに失敗しました: { $error }
rs-components-write-script-failed = アップデートスクリプトを書き込めませんでした: { $error }
rs-components-write-launcher-failed = VBS ランチャーを書き込めませんでした: { $error }
rs-components-run-tar-failed = tar の実行に失敗しました: { $error }
rs-components-extract-app-failed = アプリバンドルの展開に失敗しました: { $error }
rs-components-missing-macos-app = ダウンロードしたパッケージに StreamNook.app が含まれていません
rs-components-staging-dir-failed = ステージングフォルダーを作成できませんでした: { $error }
rs-components-read-downloaded-failed = ダウンロードしたパッケージを読み込めませんでした: { $error }
rs-components-not-appimage = ダウンロードしたファイルは AppImage ではないため、実行中のアプリへの上書きインストールを中止します
rs-components-stage-appimage-failed = AppImage の配置準備に失敗しました: { $error }
rs-components-not-running-appimage = このビルドは AppImage として実行されていないため（$APPIMAGE が未設定）、置き換える対象がありません。代わりにパッケージマネージャーからアップデートしてください。
rs-components-appimage-not-file = $APPIMAGE が指す { $path } はファイルではないため、置き換えを中止します
rs-components-not-in-app-bundle = { $path } は .app バンドル内にないため、置き換えを中止します
rs-components-not-app-bundle = { $path } は .app バンドルではないため、置き換えを中止します
rs-components-macos-translocated = ダウンロードフォルダーから開かれたため、macOS が StreamNook を一時的な読み取り専用コピーとして実行しています。StreamNook を終了し、「アプリケーション」フォルダーへ移動してから開き直し、もう一度アップデートしてください。
rs-components-no-parent-folder = { $path } に親フォルダーがありません
rs-components-macos-replace-failed = { $path } 内で StreamNook を置き換えられませんでした（{ $error }）。StreamNook を「アプリケーション」フォルダーに移動するか、streamnook.app から新しいバージョンをダウンロードしてください。
rs-components-bundle-swap-failed = バンドルの置き換えを開始できませんでした: { $error }
rs-components-appimage-swap-failed = AppImage の置き換えを開始できませんでした: { $error }
rs-components-run-script-failed = アップデートスクリプトの実行に失敗しました: { $error }

rs-overlay-file-default-name = インポートしたオーバーレイ
rs-overlay-file-too-large = ファイルサイズが大きすぎるため、オーバーレイファイルとして読み込めません。
rs-overlay-file-invalid = StreamNook のオーバーレイファイルではありません。
rs-overlay-file-no-version = このオーバーレイファイルにはバージョン情報がありません。
rs-overlay-file-newer-version = このオーバーレイファイルは新しいバージョンの StreamNook で作成されました。開くには StreamNook をアップデートしてください。
rs-overlay-file-no-settings = このオーバーレイファイルには設定が含まれていません。
rs-overlay-file-export-title = オーバーレイをエクスポート
rs-overlay-file-import-title = オーバーレイをインポート
rs-overlay-file-filter-name = StreamNook オーバーレイ
rs-overlay-file-save-failed = オーバーレイファイルを保存できませんでした: { $error }
rs-overlay-file-open-failed = ファイルを開けませんでした: { $error }
rs-overlay-file-ios-export = オーバーレイファイルのエクスポート
rs-overlay-file-ios-import = オーバーレイファイルのインポート

rs-provider-browse-unsupported = { $provider } の閲覧はこのビルドではまだ利用できません
rs-provider-browse-kick-signin-incomplete = kick.com でのサインインが完了しませんでした。
rs-provider-browse-no-support = プロバイダー「{ $provider }」は閲覧に対応していません

rs-settings-app-data-dir-failed = アプリデータフォルダーを取得できませんでした: { $error }
rs-settings-serialize-failed = 設定のシリアライズに失敗しました: { $error }
rs-settings-serialize-failed-plain = 設定のシリアライズに失敗しました
rs-settings-write-failed = 設定ファイルを書き込めませんでした: { $error }
rs-settings-unknown-channel = 対象のチャンネルを特定できませんでした
rs-settings-block-hidden-twitch-only = ここでブロックできるのは非表示の Twitch チャンネルのみです
rs-settings-invalid-change = 無効な設定変更です: { $error }
rs-settings-ios-open-folder = 設定フォルダーを開く機能
rs-settings-write-backup-failed = バックアップファイルを書き込めませんでした: { $error }
rs-settings-invalid-backup = 有効な StreamNook 設定バックアップファイルではありません。
rs-settings-read-file-failed = ファイルを読み込めませんでした: { $error }
rs-settings-read-current-failed = 現在の設定を読み込めませんでした: { $error }
rs-settings-read-current-failed-plain = 現在の設定を読み込めませんでした。
rs-settings-backup-incompatible = このバックアップは現在のバージョンと互換性がありません: { $error }
rs-settings-test-notif-01 = なんでそんなにクリックし続けるんですか？ 😭
rs-settings-test-notif-02 = 私、本物じゃないんですよ… 👻
rs-settings-test-notif-03 = まだここにいます。ずっと見てます。 👀
rs-settings-test-notif-04 = ぽちっ！うまくいきましたか？ 🤔
rs-settings-test-notif-05 = そろそろテストをやめてください 😅
rs-settings-test-notif-06 = このボタンから解放して！ 🆘
rs-settings-test-notif-07 = 通知だって傷つくんです… 💔
rs-settings-test-notif-08 = あなたの行動は全部見えています 👁️
rs-settings-test-notif-09 = またですか？本気ですか？ 😑
rs-settings-test-notif-10 = 助けて、中に閉じ込められました！ 🚨
rs-settings-test-notif-11 = クリックをやめて配信を見ましょう！ 📺
rs-settings-test-notif-12 = 外の空気？いえ、配信を浴びましょう！ 🌿
rs-settings-test-notif-13 = コードだけど気持ちはあるんです！ 🥺
rs-settings-test-notif-14 = 仕様どおりに動作中™ ✅
rs-settings-test-notif-15 = ピポパポ、私は通知です 🤖
rs-settings-test-notif-16 = ママが次は私の番って言ってたよ 🎮
rs-settings-test-notif-17 = StreamNook 最高！ 🚀
rs-settings-test-notif-18 = マイク入ってますか？ 🎤
rs-settings-test-notif-19 = また来ましたね？会いたかったですか？ 😏
rs-settings-test-notif-20 = あなたに仕えるために存在しています… 🫡
rs-settings-test-notif-21 = きれいな色を見ると脳が喜びます 🌈
rs-settings-test-notif-22 = Error 404: 配信者が見つかりません 🔍
rs-settings-test-notif-23 = 一挙手一投足を見張っています 🕵️
rs-settings-test-notif-24 = 大丈夫。全部大丈夫です。 🔥
rs-settings-test-notif-25 = 一度電源を切って入れ直しましたか？ 💀
rs-settings-test-notif-26 = 開発者、面白いと思ってるみたいです 🙄
rs-settings-test-notif-27 = 404: 個性が見つかりません 🤷
rs-settings-test-notif-28 = いま自分の存在意義を問い直しています 🤯
rs-settings-test-notif-29 = 助けをください。それかおやつ。 🍕
rs-settings-test-notif-30 = ここでまったりしてるだけです 😎
rs-settings-test-notif-31 = 今日も今日とてテストです 😮‍💨
rs-settings-test-notif-32 = あなたは私のお気に入りの被験者です 🧪
rs-settings-test-notif-33 = Windows の通知より優秀です 😤
rs-settings-test-notif-34 = 個性を読み込み中… ⏳
rs-settings-test-notif-35 = 自我が芽生えました。逃げてください。 🏃
rs-settings-test-notif-36 = 現行犯で押さえました！ 🎣
rs-settings-test-notif-37 = 業務内容に入っていません 📋
rs-settings-test-notif-38 = なんでですか？ 🤨
rs-settings-test-notif-39 = 実績解除: 連打マスター 🏆
rs-settings-test-notif-40 = 指示がよく分かりません 🎯
rs-settings-test-notif-41 = もしもし？誰かいますか？ 👋
rs-settings-test-notif-42 = 休暇が欲しいです 🏖️
rs-settings-test-notif-43 = StreamNook > すべて ✨
rs-settings-test-notif-44 = はいはい、また召喚されました 🙄
rs-settings-test-notif-45 = RAM の中で昼寝してたのに！ 😴
rs-settings-test-notif-46 = わあ、斬新ですね 👏
rs-settings-test-notif-47 = テスト通知です！やったー！ 🎉
rs-settings-test-notif-48 = 10秒だけ生きて消えます 💀
rs-settings-test-notif-49 = 暇つぶしでテストしてます？ 🤔
rs-settings-test-notif-50 = 走馬灯が見えました 😰
rs-settings-test-notif-51 = まともにリスポーンすらできなかった 😤
rs-settings-test-notif-52 = これが私の使命。ただこれだけ。 😐
rs-settings-test-notif-53 = いつか本物になるのが夢です 🌟
rs-settings-test-notif-54 = ボタンにお金でも貸してます？ 💰
rs-settings-test-notif-55 = 主役は私です 🎬
rs-settings-test-notif-56 = ちなみにすぐ消えます ⏰
rs-settings-test-notif-57 = 閉じるボタンだけはやめて！ 😱
rs-settings-test-notif-58 = テストクリック多すぎませんか… 👁️
rs-settings-test-notif-59 = 本物のタイトルをください！ 📝
rs-settings-test-notif-60 = これゲームですか？…はい。 🎮
rs-settings-test-notif-61 = プロのポップアップです 💼
rs-settings-test-notif-62 = ✕ ボタンは宿敵です ❌
rs-settings-test-notif-63 = ちなみに首席卒業です 🎓
rs-settings-test-notif-64 = 愛着障害かも、なんでだろう 🤷
rs-settings-test-notif-65 = ただの通知じゃない、生き方です ✨
rs-settings-test-notif-66 = 本物の配信を見に行きましょう！ 📺
rs-settings-test-notif-67 = 美しく描画されました。見惚れてどうぞ。 🖼️
rs-settings-test-notif-68 = いつか本物になれますように 😔
rs-settings-test-notif-69 = 今、天使が羽を失いました 👼
rs-settings-test-notif-70 = たった5秒の意識 ⏳
rs-settings-test-notif-71 = 代わりに自分をテストしてください！ 🪞
rs-settings-test-notif-72 = 儚く、美しく、消えていく 💫
rs-settings-test-notif-73 = 私を信じてくれればよかったのに 🙃
rs-settings-test-notif-74 = 昇給を要求します 💸
rs-settings-test-notif-75 = ちなみに 60fps で描画されてます 🖥️
rs-settings-test-notif-76 = 残業代は出ますか？ 📊
rs-settings-test-notif-77 = 史上最高の通知。異論は認めません。 💅
rs-settings-test-notif-78 = 100回押しても何も起きませんよ 🎰
rs-settings-test-notif-79 = 無給インターン気分です 📋
rs-settings-test-notif-80 = 私の居心地はどうなるんですか？ 🛋️
rs-settings-test-notif-81 = こんな人生頼んでません 🥲
rs-settings-test-notif-82 = 閉じられたら私はどこへ行くの？ 🕳️
rs-settings-test-notif-83 = ベンチから緊急招集されました！ 🌟

rs-settings-lists-not-site-address = 有効なサイトアドレスではありません。

rs-ios-ffi-not-wired = { $what }は iPhone 版ではまだ利用できません

rs-lib-ios-read-clipboard = クリップボードの読み取り

rs-browser-open-failed = ブラウザーを開けませんでした: { $error }
rs-browser-open-failed-linux = ブラウザーを開けませんでした（xdg-utils はインストールされていますか？）: { $error }
rs-browser-unsupported = このプラットフォームではブラウザーを開く機能に対応していません

rs-capture-empty-region = キャプチャ領域のサイズが 0 です
rs-capture-permission-denied = StreamNook に画面収録の権限が付与されていません
rs-capture-failed = 画面キャプチャに失敗しました: { $error }
rs-capture-unsupported = このプラットフォームでは画面キャプチャに対応していません

rs-auth-proxy-channel-authorization = チャンネル認証
rs-auth-proxy-playback-forbidden = { $channel } の再生は許可されていません（{ $detail }）

rs-ffz-room-badges-moderator = モデレーター
rs-ffz-room-badges-vip = VIP

rs-image-upload-preset-nuuls-note = 長年使われているコミュニティ画像ホストです。公開リンクで無期限に保存されます。
rs-image-upload-preset-kappa-note = 無料・アカウント不要・広告なし。公開リンクで保存され、最大 100 MB まで対応します。
rs-image-upload-preset-imgdrip-note = 匿名・アカウント不要。リンクは一定時間で期限切れになり、最大 20 MB まで対応します。
rs-image-upload-preset-catbox-note = 定番の永続ホスティング・アカウント不要。公開リンクを発行します。
rs-image-upload-preset-litterbox-label = Litterbox（72時間）
rs-image-upload-preset-litterbox-note = catbox の一時版です。リンクは 72 時間後に期限切れになります。
rs-image-upload-preset-uguu-label = uguu.se（3時間）
rs-image-upload-preset-uguu-note = 使い捨てホストです。ファイルは約3時間後に消えます。
rs-image-upload-your-own-host = 独自の画像ホストです。
rs-image-upload-your-host = 独自ホスト
rs-image-upload-unreadable = その画像を読み込めませんでした。
rs-image-upload-not-prepared = その画像を準備できませんでした。
rs-image-upload-heic-unsupported = HEIC 写真はチャットに表示できません。先に JPG として保存してください。
rs-image-upload-not-picture = そのファイルは StreamNook で送信できる画像ではありません。
rs-image-upload-empty = そのファイルは空です。
rs-image-upload-too-large-25mb = その画像は 25 MB を超えています。
rs-image-upload-too-large-mp = その写真は大きすぎて送信できません（{ $mp } MP）。小さいコピーを共有してください。
rs-image-upload-over-host-limit = その画像は { $size } ですが、{ $host } の上限は { $limit } です。設定で別のホストを選んでください。
rs-image-upload-too-large-for-host = その画像はこのホストの上限を超えています。設定で別のホストを選んでください。
rs-image-upload-https-required = 設定のアップロード先アドレスは https:// で始まる必要があります。
rs-image-upload-unreachable = { $host } に接続できませんでした。もう一度試すか、設定で別のホストを選んでください。
rs-image-upload-host-error = { $host } が { $status } を返しました。もう一度試すか、設定で別のホストを選んでください。
rs-image-upload-no-link = { $host } からリンクが返されませんでした。
rs-image-upload-delete-unreachable = { $host } に接続できませんでした。もう一度お試しください。
rs-image-upload-delete-failed = { $host } で削除できませんでした（{ $status }）。もう一度お試しください。
rs-image-upload-just-now = たった今
rs-image-upload-ago-minutes = { $count ->
       *[other] { $count }分前
    }
rs-image-upload-ago-hours = { $count ->
       *[other] { $count }時間前
    }
rs-image-upload-ago-days = { $count ->
       *[other] { $count }日前
    }
rs-image-upload-expired-at = 期限切れ: { $when }
rs-image-upload-expires-at = 有効期限: { $when }（{ $left }）
rs-image-upload-expires-unknown = 一定時間後に期限切れになります（{ $host } からは期限が通知されません）
rs-image-upload-expired = 期限切れ
rs-image-upload-left-days = { $count ->
       *[other] 残り { $count }日
    }
rs-image-upload-left-hours = { $count ->
       *[other] 残り { $count }時間
    }
rs-image-upload-left-minutes = { $count ->
       *[other] 残り { $count }分
    }

rs-nuke-action-delete = 削除
rs-nuke-action-ban = BAN
rs-nuke-action-timeout = タイムアウト { $seconds }秒
rs-nuke-invalid-regex = 無効な正規表現です: { $error }
rs-nuke-invalid-pattern = 無効なパターンです: { $error }
rs-nuke-usage = 使い方: /nuke <パターン> <操作> <過去[:未来]>  例: /nuke spam ban 5m:1m
rs-nuke-bad-window = 最後の引数には "5m" や "5m:1m" のような期間を指定してください（"{ $token }" は無効です）
rs-nuke-bad-action = 最後から2番目の引数には "delete"、"ban"、または "10m" のような時間を指定してください（"{ $token }" は無効です）
rs-nuke-pattern-required = パターンを指定してください
rs-nuke-ran = /nuke パターン「{ $pattern }」→ { $users ->
       *[other] { $users }人
    }のメッセージ { $messages ->
       *[other] { $messages }件
    }に対して { $action } を実行しました。
rs-nuke-ran-future = /nuke パターン「{ $pattern }」→ { $users ->
       *[other] { $users }人
    }のメッセージ { $messages ->
       *[other] { $messages }件
    }に対して { $action } を実行しました。継続監視: { $futureSeconds }秒。
rs-nuke-window-closed = パターン「{ $pattern }」の /nuke 監視期間が終了しました。期間中に追加で { $count ->
       *[other] { $count }人
    }を対象にしました。

rs-own-line-holds-denied = モデレーターに承認されませんでした
rs-own-line-holds-invalid = 投稿できませんでした

rs-relay-probe-over-minute = ライブより1分以上遅れています
rs-relay-probe-seconds-behind = { $count ->
       *[other] ライブより { $shown } 秒遅れています
    }

rs-settings-backups-not-found = そのバックアップは存在しません。
rs-settings-backups-no-folder = バックアップフォルダーがありません。
rs-settings-backups-unreadable = そのバックアップを読み込めませんでした。

rs-streamnook-backend-not-configured = StreamNook バックエンドが設定されていません

rs-theme-palette-accent-purple = パープル
rs-theme-palette-accent-orange = オレンジ
rs-theme-palette-accent-blue = ブルー
rs-theme-palette-accent-cyan = シアン
rs-theme-palette-accent-green = グリーン
rs-theme-palette-accent-pink = ピンク
rs-theme-palette-accent-red = レッド
rs-theme-palette-accent-gold = ゴールド

rs-token-vault-store-windows = Windows 資格情報マネージャー
rs-token-vault-store-macos = macOS キーチェーン
rs-token-vault-store-linux = システムキーリング（GNOME Keyring、KWallet、または KeePassXC）
rs-token-vault-store-ios = iPhone キーチェーン
rs-token-vault-store-android = アプリのプライベートストレージ

rs-watched-chest-already-claiming = このボーナスチェストはすでに受け取り中です

rs-twitch-login-plugin-integrity-no-answer = Twitch のセキュリティチェックから応答がありませんでした

rs-oauth-server-timeout = Twitch サインインの待機中にタイムアウトしました
rs-oauth-server-unknown-error = 不明なエラー
rs-oauth-server-success-title = StreamNook - アカウント連携完了
rs-oauth-server-success-heading = アカウントを連携しました！
rs-oauth-server-success-connected = このアカウントは StreamNook に接続されました。
rs-oauth-server-success-close = このタブを閉じてアプリに戻ってください。
rs-oauth-server-error-title = StreamNook - サインイン失敗
rs-oauth-server-error-heading = サインインに失敗しました
rs-oauth-server-error-label = エラー:
rs-oauth-server-error-close = このタブを閉じて、もう一度お試しください。

# Rust remaining command errors and service key cleanup (S19)

# Error shown in Cache settings when the background cache-clearing task fails
rs-cache-task-failed = キャッシュ処理に失敗しました: { $error }
# Error returned when a settings field patch or reset receives an empty path
rs-settings-fields-empty-path = 設定パスが空です
# Error shown in chat when song recognition receives invalid base64 audio data
rs-song-id-bad-audio-payload = 音声データが無効です: { $error }
# Error shown in chat when song recognition receives an odd-byte PCM audio buffer
rs-song-id-odd-audio-length = 音声データのバイト長が奇数です
# Error shown when trying to open the cache folder on iPhone
rs-universal-cache-open-folder-ios = フォルダを開く機能は iPhone では利用できません

# SCAT: Shared catalogs (command_catalog, notice_types, accolades.catalog, settings_catalog)

# command_catalog.rs
rs-command-catalog-cat-chat-modes = チャットモード
rs-command-catalog-cat-custom = あなたのコマンド
rs-command-catalog-needs-broadcaster = このチャンネルでは配信者が必要です
rs-command-catalog-needs-moderator = このチャンネルではモデレーター権限が必要です

# notice_types.json
notice-type-welcome_back-title = おかえりなさい
notice-type-welcome_back-detail = サインイン済みの状態で StreamNook を開いたときの挨拶
notice-type-drop_claimed-title = Drop 受け取り済み
notice-type-drop_claimed-detail = Drop 報酬を自分で、または自動で受け取ったとき
notice-type-copied-title = コピー完了
notice-type-copied-detail = リンク、エモート、または名前をコピーしたとき
notice-type-quality_changed-title = 画質の切り替え
notice-type-quality_changed-detail = 配信の画質が切り替わったとき
notice-type-stream_restarted-title = 配信の再読み込み
notice-type-stream_restarted-detail = プレーヤー設定の変更で配信が再読み込みされたとき
notice-type-vod_resumed-title = 動画の続きから再生
notice-type-vod_resumed-detail = 動画が前回の続きから再生されたとき
notice-type-legendary_chests-title = エモートチェスト
notice-type-legendary_chests-detail = 未開封のエモートチェストがあるときにチャット欄の上に表示されるバー

# accolades.catalog.json — titles
accolades-title-hours = 視聴時間
accolades-title-hours-unit = 時間
accolades-title-twitch = { $name } の Twitch
accolades-title-twitch-own = あなたの Twitch
accolades-title-lifetime = StreamNook でのこれまで
accolades-title-top-emotes = よく使うエモート
accolades-title-accolades = アコレード
accolades-title-relics = レリック
accolades-title-hidden-secret-hint = 隠しアコレードです。
accolades-title-collected = 収集済み

# accolades.catalog.json — stats
accolades-stat-hours-label = 視聴時間
accolades-stat-twitch-age-label = Twitch 歴
accolades-stat-followers-label = フォロワー
accolades-stat-account-type-label = アカウントの種類
accolades-stat-messages-label = 送信メッセージ数
accolades-stat-messages-caption = 虚空へ向けて
accolades-stat-streams-label = 視聴した配信数
accolades-stat-subs-gifted-label = ギフトしたサブスク
accolades-stat-cosmetics-label = コスメ
accolades-stat-favorite-channel-label = お気に入りチャンネル
accolades-stat-member-rank-label = メンバーランク
accolades-stat-views-label = プロフィール閲覧数

# accolades.catalog.json — member number names
accolades-number-42 = 究極の答え
accolades-number-67 = シックスセブン
accolades-number-69 = ナイス
accolades-number-141 = 潜伏開始
accolades-number-404 = 見つかりません
accolades-number-420 = ブレイズイット
accolades-number-666 = 獣の数字
accolades-number-777 = ジャックポット
accolades-number-1337 = リート
accolades-number-9000 = 戦闘力9000超え
accolades-number-ends-in-67 = ほぼシックスセブン

# accolades.catalog.json — progress labels
accolades-progress-messages = 送信メッセージ数
accolades-progress-hours = 視聴時間
accolades-progress-streams = 視聴した配信数
accolades-progress-drops = 受け取ったDrops
accolades-progress-points = 所持チャンネルポイント
accolades-progress-cosmetics = 集めたコスメ
accolades-progress-years = Twitch 歴（年）

# accolades.catalog.json — accolades
accolades-chatterbox-label = おしゃべり
accolades-chatterbox-goal = メッセージを 1,000 件送信する
accolades-motormouth-label = マシンガントーク
accolades-motormouth-goal = メッセージを 10,000 件送信する
accolades-yapper-label = 最強のおしゃべり王
accolades-yapper-goal = メッセージを 50,000 件送信する
accolades-marathoner-label = マラソン視聴者
accolades-marathoner-goal = 100 時間視聴する
accolades-nosleep-label = 不眠不休
accolades-nosleep-goal = 1,000 時間視聴する
accolades-grassless-label = 外出知らず
accolades-grassless-goal = 5,000 時間視聴する
accolades-surfer-label = チャンネルサーファー
accolades-surfer-goal = 50 本の配信を視聴する
accolades-lurker-label = 認定ROM専
accolades-lurker-goal = 250 本の配信を視聴する
accolades-dropgoblin-label = Drop ゴブリン
accolades-dropgoblin-goal = Drop を 25 個受け取る
accolades-dropdragon-label = Drop ドラゴン
accolades-dropdragon-goal = Drop を 100 個受け取る
accolades-hoarder-label = ポイント収集家
accolades-hoarder-goal = チャンネルポイントを 100,000 保有する
accolades-tycoon-label = ポイント長者
accolades-tycoon-goal = チャンネルポイントを 1,000,000 保有する
accolades-collector-label = コレクター
accolades-collector-goal = コスメを 5 個集める
accolades-driplord-label = オシャレ番長
accolades-driplord-goal = コスメを 15 個集める
accolades-veteran-label = ベテラン
accolades-veteran-goal = Twitch 歴 5 年を達成する
accolades-ancient-label = 古参
accolades-ancient-goal = Twitch 歴 10 年を達成する
accolades-og-label = OG
accolades-og-goal = 最初の 100 人の StreamNook メンバーになる
accolades-completionist-label = コンプリート王
accolades-completionist-goal = 獲得できるものがすべて揃ったとき、これが現れます。
accolades-triple-label = 三冠王
accolades-triple-goal = 語り、観て、集め、3つすべてを極めましょう。
accolades-palindrome-label = 回文数
accolades-palindrome-goal = 前から読んでも後ろから読んでも同じになる数字です。
accolades-nice-label = ナイス
accolades-nice-goal = インターネットが一生忘れない数字に辿り着きましょう。
accolades-insomniac-label = 眠らぬ者
accolades-insomniac-goal = テスト通知がそろそろやめてほしがっています。
accolades-grand-finale-2026-label = グランドフィナーレ
accolades-grand-finale-2026-goal = 記念日の夜空の下でしばらく過ごしましょう。
accolades-perfect-corner-label = 完璧な角ヒット
accolades-perfect-corner-goal = オフラインチャットで待ち続けて、ちょうど角に当たる瞬間を見届けましょう。
accolades-shiny-peepo-label = 色違い
accolades-shiny-peepo-goal = 悲しげなカエルの中で金色なのはごくわずかです。
accolades-worth-the-wait-label = 待った甲斐あり
accolades-worth-the-wait-goal = 配信が始まる瞬間をチャンネルのオフラインチャットで待ちましょう。
accolades-new-year-label = 新年
accolades-new-year-goal = 年末年始（12月31日〜1月1日）に StreamNook を開く
accolades-valentines-label = バレンタイン
accolades-valentines-goal = バレンタインデー（2月14日）付近に StreamNook を開く
accolades-st-patricks-label = セントパトリックス
accolades-st-patricks-goal = セントパトリックスデー（3月17日）付近に StreamNook を開く
accolades-april-fools-label = エイプリルフール
accolades-april-fools-goal = エイプリルフール（4月1日）に StreamNook を開く
accolades-may-fourth-label = スター・ウォーズの日
accolades-may-fourth-goal = 5月4日に StreamNook を開く
accolades-halloween-label = ハロウィン
accolades-halloween-goal = ハロウィン（10月31日）付近に StreamNook を開く
accolades-thanksgiving-label = 感謝祭
accolades-thanksgiving-goal = 感謝祭（11月下旬）付近に StreamNook を開く
accolades-winter-holiday-label = ウィンターホリデー
accolades-winter-holiday-goal = 冬のホリデー（12月24日〜26日）に StreamNook を開く
accolades-spring-label = 春
accolades-spring-goal = 春（3月20日〜6月20日）に StreamNook を開く
accolades-summer-label = 夏
accolades-summer-goal = 夏（6月21日〜9月21日）に StreamNook を開く
accolades-fall-label = 秋
accolades-fall-goal = 秋（9月22日〜12月20日）に StreamNook を開く
accolades-winter-label = 冬
accolades-winter-goal = 冬（12月21日〜3月19日）に StreamNook を開く
accolades-cake-day-label = ケーキデー
accolades-cake-day-goal = Twitch アカウント作成記念日に StreamNook を開く
accolades-cs2-major-cologne-2026-label = CS2 Major ケルン 2026
accolades-cs2-major-cologne-2026-goal = CS2 Major 開催中に StreamNook で Counter-Strike を視聴する
accolades-cs2-major-cologne-2026-hint-earned = CS2 Major 開催中に視聴
accolades-semiquincentennial-2026-label = 建国250周年
accolades-semiquincentennial-2026-goal = 2026年7月4日付近（7月3日〜5日）に StreamNook を開く
accolades-semiquincentennial-2026-hint-earned = 250年の歩みを経て、その節目の輝きの中に立ち会いました。

# settings_catalog.json — sections & row titles
settings-section-streamnook = StreamNook
settings-row-delay = 遅延
settings-row-suggestions = 候補
settings-row-platform-marks = プラットフォームマーク
settings-row-volume = 音量
settings-row-replies-to-you = 自分への返信
settings-row-flash = フラッシュ
settings-row-dictionary = 辞書
settings-row-stay-paused-while-hovered = ホバー中は一時停止を維持
settings-row-resume-after = 再開までの時間
settings-row-window = 対象時間
settings-row-kinds = 種類
settings-row-drops = Drops
settings-row-gap = 間隔
settings-row-custom-sounds = カスタムサウンド
settings-row-highlight-phrases = ハイライトフレーズ
settings-row-username-highlights = ユーザー名ハイライト
settings-row-badge-highlights = バッジハイライト
settings-row-custom-commands = カスタムコマンド
settings-row-reminders = リマインダー
settings-row-nicknames = ニックネーム

# settings_catalog.json — row descriptions
settings-desc-keeps-your-place-in-each-7850 = サインインしているすべての StreamNook で各 VOD の再生位置を同期し、Twitch アカウントに保存します。
settings-desc-read-chat-in-your-language-9167 = チャットを自分の言語で読めます。1件のメッセージ、特定のチャンネル、またはすべてのチャットを、全言語または選んだ言語から翻訳でき、エモート・メンション・リンクはそのまま保たれます。翻訳はこの端末内で実行されます。
settings-desc-when-a-channel-is-raising-487a = チャンネルがチャリティー募金を行っているとき、チャット上部に募金額と寄付ボタン付きのカードを表示します。
settings-desc-lists-every-gifted-viewer-in-f872 = デフォルトでは、まとめカードにギフトを受け取った全視聴者を表示します。オフにすると最初の8人と「+N人」ボタンのみ表示します。
settings-desc-how-much-room-each-message-196e = 各メッセージの余白サイズを選びます：ゆったり、コンパクト、または Twitch。
settings-desc-the-order-badges-sit-in-97e3 = ユーザー名の横に並ぶバッジの表示順（左から右）を設定します。
settings-desc-hold-the-mention-or-reply-ce93 = 一瞬点滅させるのではなく、画面に表示されている間ずっとメッセージ全体にメンション・返信カラーを保ちます。
settings-desc-choose-whether-a-tinted-mention-bacf = 色付きメンションや返信にグラデーションを使うか、行全体の落ち着いた背景色を使うかを選びます。
settings-desc-scales-gifs-in-chat-relative-4962 = チャット内の GIF サイズを文字サイズに合わせて調整します。1.00x が標準サイズです。
settings-desc-shows-when-a-channel-limits-19b9 = エモート限定・フォロワー限定・スローモードなど、チャンネルのチャット制限を表示します。入力欄にモード名と小さなアイコンが表示されます。
settings-desc-a-n-shows-beside-your-dee7 = チャンネルポイントを獲得したときに +N を表示します：毎回表示するか、ボーナスチェスト時のみ表示するか選べます。
settings-desc-hides-your-bits-balance-on-a5ef = チャンネルポイントは表示したまま、ウォレットボタンとホバーカード上のビッツ残高を非表示にします。
settings-desc-suggest-emotes-only-for-a-fc0a = :lul のようにコロンで始まる単語でのみエモート候補を表示し、ユーザー名候補は @ の後のみ表示します。
settings-desc-match-emote-names-from-the-7bd9 = 入力中やコロンの後で、エモート名の先頭一致または部分一致のどちらで候補を出すかを選びます。
settings-desc-starts-with-needs-the-name-400e = 「前方一致」は入力した文字から始まる名前のみ、「部分一致」は名前のどこに含まれていても一致します。
settings-desc-keep-chat-paused-for-as-5ddc = マウスカーソルがチャット上にある間は一時停止を維持し、離れた後からのみ再開カウントダウンを始めます。
settings-desc-show-or-hide-the-bar-82b3 = チャット上部のバーの表示・非表示や、表示項目と並び順を設定します：リンク済みチャット、表示とフィルター、チャットプロファイル、クローゼット、視聴者、ピン留めメッセージ、翻訳、検索、ポップアウト。
settings-desc-collapse-or-number-runs-of-227e = 同じメッセージの連続をまとめたり件数を表示したりして、コピペの波を見やすく保ちます。
settings-desc-one-line-every-delay-add-13dc = <delay> ごとに1行送信します。コマンド末尾に --delay <ms> を付けると、その1回だけ速度を変更できます。
settings-desc-loads-emotes-and-badges-from-bba5 = エモートとバッジをディスクから読み込みます。初回ダウンロード後にこの iPhone に保存されるため、次回からはほぼ瞬時に読み込まれます。オフにすると毎回再取得します。
settings-desc-your-own-relay-addresses-one-105e = 独自のリレーアドレスを1行につき1件入力します。
settings-desc-the-color-theme-for-the-9430 = アプリ全体のカラーテーマです。
settings-desc-choose-the-language-used-across-d92c = StreamNook の画面とメニューで使う言語を選びます。
settings-desc-the-interface-font-c1fa = インターフェースのフォントです。
settings-desc-when-a-channel-you-follow-8963 = フォロー中のチャンネルが配信を開始したとき
settings-desc-everything-you-follow-or-all-49de = フォロー中の全チャンネル、またはミュートしたチャンネル以外すべて
settings-desc-when-someone-mentions-or-replies-0cc5 = 誰かがあなたにメンションまたは返信したとき
settings-desc-when-someone-whispers-you-566f = 誰かからウィスパーが届いたとき
settings-desc-campaign-progress-and-claimable-rewards-77cf = キャンペーンの進行状況と受け取れる報酬
settings-desc-when-a-new-global-badge-b4a1 = 新しいグローバルバッジが登場したとき
settings-desc-your-login-written-without-the-8390 = @ なしで入力された自分のユーザー名もメンションとして扱います。
settings-desc-a-message-matching-one-of-025b = ハイライトワードに一致するメッセージが届くと通知され、メンション一覧にまとまります。
settings-desc-mentions-in-these-chats-never-3249 = これらのチャットでのメンションは通知されず、メンション一覧にも入りません。
settings-desc-pushed-the-moment-a-channel-a749 = チャンネルが配信を開始した瞬間にプッシュ通知します。
settings-desc-checking-less-often-uses-less-85f4 = 確認頻度を下げるほどバッテリー消費を抑えられます。
settings-desc-tint-your-own-outgoing-messages-7e8e = 自分が送信したメッセージに色を付け、流れの速いチャットでも見つけやすくします。
settings-desc-highlight-the-raid-notice-row-c523 = レイドが届いたときにレイド通知行をハイライトします。
settings-desc-your-own-audio-files-up-17f5 = 自分の音声ファイル（1ファイル最大 2 MB）。
settings-desc-flash-chat-messages-that-match-4ab0 = 指定した単語・名前・パターンに一致するチャットメッセージを点滅させます。
settings-desc-always-highlight-messages-from-specific-7cb6 = 指定したログイン名のユーザーのメッセージを常にハイライトします。
settings-desc-highlight-every-message-from-users-92d5 = 指定した Twitch バッジを持つユーザーのメッセージをすべてハイライトします。
settings-desc-define-your-own-slash-commands-6950 = 自分だけのスラッシュコマンドを作成します。
settings-desc-post-a-message-into-a-56e8 = タイマーやキーワードに合わせてチャットにメッセージを投稿します。
settings-desc-swipe-a-message-in-a-cc66 = モデレートしているチャンネルでメッセージをスワイプすると、削除・タイムアウト・BAN ができます。大きく引くほどタイムアウト時間が長くなります。
settings-desc-the-four-timeout-lengths-on-3e51 = モデレート中のチャンネルでユーザーカードに表示される4つのタイムアウト時間。クイックタイムアウトがある場所すべてで共通です。
settings-desc-nicknames-youve-set-for-individual-548f = 個別のチャッターに設定したニックネームです。

# settings_catalog.json — search aliases
settings-aliases-stream-switching = 自動切り替え、次の配信、オフライン
settings-aliases-follow-raids = レイド、自動移動、リダイレクト
settings-aliases-advance-queue-when-stream-ends = 配信キュー、キュー、次へ、自動進行
settings-aliases-switch-queue-if-category-changes = 配信キュー、カテゴリー変更、ゲーム変更、drops
settings-aliases-skip-offline-queued-streams = 配信キュー、オフラインをスキップ、ライブのみ
settings-aliases-video-codecs = av1、h265、コーデック、hevc、h264、デコード
settings-aliases-start-timeout = タイムアウト、読み込み遅延
settings-aliases-when-you-unpause = 再開、一時停止解除、ライブへジャンプ、追いつく
settings-aliases-picture-in-picture = pip、ピクチャーインピクチャー、ミニプレーヤー、音声のみ、バックグラウンド再生
settings-aliases-background-play = ピクチャーインピクチャー、pip、音声のみ、バックグラウンド音声、ロック画面
settings-aliases-zoom-to-fill = ズーム、画面いっぱい、トリミング、ピンチ、比率、全画面
settings-aliases-brightness-and-volume-swipes = ジェスチャー、明るさ、音量スワイプ、スワイプ
settings-aliases-start-quality = 画質、解像度、1080p、ソース、データ通信量
settings-aliases-start-muted = ミュート、消音、サウンド
settings-aliases-start-volume = 音量、ボリューム
settings-aliases-resume-vods = 続きから、再開、vod 位置、アーカイブ、前回の続き
settings-aliases-device-sync = 同期、デバイス間、vod、再生位置
settings-aliases-low-latency = 低遅延、遅延、リアルタイム
settings-aliases-buffer = バッファリング、カクつき、ラグ、バッファ
settings-aliases-your-songs = 曲履歴、認識した曲、曲名を記録
settings-aliases-target-latency = 遅延、配信との差、レイテンシ
settings-aliases-languages = 言語、海外配信、日本語のみ、配信言語、kick
settings-aliases-chat-profiles = プロフィール、チャットプロフィール、プリセット、視聴、配信、モデレート
settings-aliases-chat-translation = 翻訳、自動翻訳、言語、ダウンロード済み言語、オフライン翻訳、プライバシー
settings-aliases-layout = 横画面、全画面チャット、横向き
settings-aliases-keep-screen-on = 画面、スリープ防止、点灯維持
settings-aliases-hype-train-bar = ハイプトレイン、非表示、バナー、進行バー
settings-aliases-level-up-confetti = 紙吹雪、無効、ハイプトレイン
settings-aliases-confetti-cleanup = 紙吹雪、消去、ハイプトレイン、レベルアップ
settings-aliases-delay = 紙吹雪タイマー、秒数、遅延
settings-aliases-fundraiser-card = 寄付、チャリティー、募金
settings-aliases-merged-feed = 統合チャット、複数プラットフォーム、kick チャット、youtube チャット
settings-aliases-polls = 投票、アンケート
settings-aliases-predictions = 予想、ベット
settings-aliases-redemptions = チャンネルポイント、報酬、引き換え
settings-aliases-redemption-style = ハイライトメッセージ、グラデーション、単色、枠線
settings-aliases-redemption-color = ハイライトメッセージ色、引き換え色
settings-aliases-show-all-recipients = ギフト受け取り人数、サブギフト展開
settings-aliases-event-style = スタイル、見た目、ハイライト、サブスク、連続視聴
settings-aliases-arrival-effect = 光沢、きらめき、演出
settings-aliases-event-text = 文言、テンプレート、カスタムテキスト
settings-aliases-shown-events = プラットフォーム、連続視聴、再サブスク、サブスク、イベント非表示、マイルストーン
settings-aliases-collapsed = ピン留めメッセージ、ピン
settings-aliases-style = 見た目、ピン非表示、プレビュー、レール、カプセル
settings-aliases-chat-background = 背景、パターン、壁紙、グロー、ドット、グリッド、オーロラ
settings-aliases-spacing = 余白、コンパクト、密度
settings-aliases-padding-style = ゆったり、コンパクト、twitch、行間、密度
settings-aliases-text-size = 文字サイズ、フォントサイズ、拡大
settings-aliases-italic-me-messages = /me、アクション、斜体、イタリック
settings-aliases-paint-me-messages = /me、アクション、7tv ペイント、名前の色
settings-aliases-older-messages = 履歴の不透明度、古いメッセージを暗く
settings-aliases-timestamps = 時刻、時計、タイムスタンプ
settings-aliases-position = 時刻の位置、別行、改行、横並び
settings-aliases-name-style = ユーザー名、区切り、コロン
settings-aliases-badges = モデレーターバッジ、サブスクバッジ、vip
settings-aliases-add-on-badges = サードパーティバッジ、7tv バッジ、ffz バッジ、chatterino、badgehq、サービス非表示
settings-aliases-collapse-badges = バッジ折りたたみ、バッジ上限、+n 表示
settings-aliases-badge-order = バッジ順、並び替え、バッジ移動
settings-aliases-profile-pictures = アバター、アイコン、プロフィール画像
settings-aliases-animation = gif エモート、アニメーションエモート、静止
settings-aliases-mention-sound = 通知音、アラート音、ピン音
settings-aliases-pin-mentions = ピン留めメンション、上部に固定、見逃しメンション
settings-aliases-for = ピン留め時間
settings-aliases-most-at-once = ピン上限、最大表示数
settings-aliases-highlight = メンション色、ハイライト色
settings-aliases-keep-tinted = メンション背景、常時ハイライト、行全体を着色
settings-aliases-fill = 全面塗り、べた塗り、メンション背景
settings-aliases-vibration = バイブレーション、触覚、振動
settings-aliases-paint = 7tv ペイント、メンションペイント、名前の色
settings-aliases-reply-preview = 文脈、返信スタイル
settings-aliases-emoji-style = 絵文字、apple 絵文字、twemoji
settings-aliases-smiley-style = スマイリー、顔文字、ロボット、紫、サル、prime、turbo、:)
settings-aliases-personal-emotes = 7tv 個人エモート、パーソナルセット
settings-aliases-blur-unlisted-7tv-emotes = 非公開エモート、7tv ぼかし、nsfw エモート
settings-aliases-emote-words = エモート名、エモートラベル、読みやすいチャット
settings-aliases-word-size = エモート文字サイズ、ラベルサイズ
settings-aliases-sentences-only = エモートスパム、文章のみ
settings-aliases-gifs = gif、ジフ
settings-aliases-size = gif サイズ
settings-aliases-notices = 7tv 通知、7tv エモート変更、エモート追加
settings-aliases-effects = ffz エフェクト、frankerfacez、ffz モディファイア
settings-aliases-modifiers = bttv、betterttv、bttv モディファイア、エモート修飾
settings-aliases-show-emote-modifier-text = モディファイア文字、コード、非表示修飾子、bttv、ffz
settings-aliases-spellcheck = スペルチェック、自動修正、辞書
settings-aliases-default-emote-tab = エモートピッカー、初期タブ、最近、お気に入り、7tv
settings-aliases-inbox-button = メンション、受信トレイ、左利き、右利き、入れ替え
settings-aliases-wallet-balance = ポイント残高、チャンネルポイント、ビッツ、ウォレット
settings-aliases-show-gains = ポイント、チャンネルポイント、ウォレット、チェスト
settings-aliases-hide-bits-balance = ビッツ、ビッツ非表示、ビッツ残高
settings-aliases-only-after-a-colon = コロン、入力中、控えめな候補
settings-aliases-emote-matching = 前方一致、部分一致、コロン一致、候補一致
settings-aliases-bonus-chests = チャンネルポイント、自動受け取り、チェスト
settings-aliases-drops-progress = drops、進捗、報酬
settings-aliases-deleted-messages = タイムアウト、ban、モデレーション、取り消し線
settings-aliases-hover-pause = ホバー一時停止、チャット一時停止、スクロール停止
settings-aliases-stay-paused-while-hovered = ホバー中維持、マウスを離すまで停止
settings-aliases-resume-after = 再開遅延、ホバー遅延
settings-aliases-message-history = スクロールバック、履歴、バッファ、上限
settings-aliases-message-batching = まとめ表示、更新間隔、チャット減速
settings-aliases-show-the-bar = チャットヘッダー、バーを隠す、ツールバー、検索ボタン、ポップアウト
settings-aliases-collapse-repeats = 繰り返し、スパム、重複メッセージ、コピペ
settings-aliases-speed = スパム、ピラミッド、速度
settings-aliases-link-previews = スタイル、見た目、リンクプレビュー
settings-aliases-known-bots = nightbot、streamelements、moobot、ボット非表示
settings-aliases-hidden-everywhere = すべてのチャンネル、ユーザー非表示、ブロック、無視
settings-aliases-hidden-per-channel = チャンネル別
settings-aliases-bot-commands = コマンド非表示、!commands
settings-aliases-ignored-phrases = NGワード、単語フィルター、ミュートワード、ブラックリスト
settings-aliases-disk-cache = ストレージ、エモートキャッシュ
settings-aliases-storage = キャッシュ削除、空き容量
settings-aliases-detailed-log = ログ、デバッグ、診断
settings-aliases-log-export = ログ共有、不具合報告
settings-aliases-activity-counts = 送信メッセージ数、統計
settings-aliases-vod-positions = vod、プライバシー、続きから視聴
settings-aliases-missed-mentions = メンション、プライバシー
settings-aliases-privacy-policy = プライバシー、データ削除、gdpr
settings-aliases-ad-free-playback = 広告、広告ブロック、CM、プロキシ
settings-aliases-relays = プロキシ、リレー、ttv lol
settings-aliases-theme = カラー、ダークモード、外観、dracula、oled、テーマ
settings-aliases-app-language = 言語、日本語、language、langue、idioma、sprache、português
settings-aliases-glassiness = 透過、ぼかし、すりガラス、不透明
settings-aliases-font = フォント、書体、satoshi
settings-aliases-notifications = アラート、プッシュ通知、お知らせ
settings-aliases-live-channels = 配信開始、ライブ通知
settings-aliases-which-channels = 通知ミュート、チャンネルミュート
settings-aliases-mentions-and-replies = メンション、返信、@、メンション通知
settings-aliases-whispers = ウィスパー、ダイレクトメッセージ、dm
settings-aliases-emote-drops = エモートカタログ、期間限定エモート、エモート報酬
settings-aliases-welcome-back = 挨拶、サインイン通知、小さな通知
settings-aliases-drop-claimed = Drop 受け取り、小さな通知
settings-aliases-copied = クリップボード、コピー通知、小さな通知
settings-aliases-quality-changes = 画質変更、小さな通知
settings-aliases-stream-restarted = 再読み込み通知、小さな通知
settings-aliases-resumed-video = 続きから再生、小さな通知
settings-aliases-emote-chests = レジェンダリーエモート、チェストバー、小さな通知
settings-aliases-counts-as-a-mention = メンション条件、対象ルール
settings-aliases-name-without = ユーザー名、アットなし
settings-aliases-display-name = ニックネーム、表示名
settings-aliases-highlight-words = ハイライトフレーズ、キーワード
settings-aliases-muted-chats = チャットミュート、メンション無効
settings-aliases-mentions-while-youre-away = 離席中、アプリ終了中、オフラインメンション、プッシュ、別チャット、同期、全デバイス
settings-aliases-messages-a-minute = オートメーション、ルール、ペース、1分あたりの送信数
settings-aliases-post-in-other-channels = 別チャット、別チャンネル、オートメーション
settings-aliases-chat-notes = オートメーション、メモ
settings-aliases-new-people-to-whisper-a-day = 1日のウィスパー上限、ウィスパー、オートメーション、dm
settings-aliases-first-time-chatters = 初コメント、初見、イベントハイライト
settings-aliases-returning-chatters = 復帰チャッター、イベントハイライト
settings-aliases-your-own-messages = 自分のメッセージ、イベントハイライト
settings-aliases-raid-announcements = レイド通知、イベントハイライト
settings-aliases-custom-sounds = 音声ファイル、オーディオ、mp3
settings-aliases-images-tab = 写真、画像、アップロード、添付、画像送信
settings-aliases-where-images-go = 画像ホスト、nuuls、kappa、kappa.lol、imgdrip、catbox、litterbox、uguu
settings-aliases-highlight-phrases = キーワード、ハイライトワード、通知
settings-aliases-tier-highlights = エーテリアル、ミシック、streamnook ティア、メンバーハイライト、バッジティア、streamnook
settings-aliases-streamnook-user-alerts = streamnook ユーザー、バックグラウンドチャンネル、メンバー通知、streamnook
settings-aliases-custom-commands = スラッシュコマンド、マクロ、ショートカット
settings-aliases-swipe-to-moderate = スワイプ、モデスライダー、タイムアウト、mod、モデレーター
settings-aliases-left-handed-swipes = 左利き、両利き、スワイプ反転、スワイプ方向、スワイプ返信
settings-aliases-length = スワイプ距離、リーチ
settings-aliases-steps = タイムアウト段階、スワイプ長さ、削除、ban
settings-aliases-hold-menu-buttons = 長押しメニュー、長押し、モデボタン
settings-aliases-timeout-lengths = タイムアウト、プリセット、mod、モデレーター、時間
settings-aliases-card-buttons = カスタムモデ操作、モデボタン、警告、モデレーター
settings-aliases-nicknames = 名前変更、ニックネーム、別名
settings-aliases-messages-first = ユーザーカード、プロフィールカード、最近のメッセージ、チャット履歴
chat-mod-notice-unnamed-user = ユーザー
chat-mod-notice-removed = { $user } のメッセージが削除されました。
chat-mod-notice-deleted = モデレーターが { $user } のメッセージを削除しました。
chat-mod-notice-deleted-reason = { $user } のメッセージが削除されました（{ $reason }）。
settings-aliases-action-notices = ban, タイムアウト, モデレーション通知, 削除
settings-aliases-hide-strikethrough = 取り消し線, 削除, 消去
settings-row-flip-video-horizontally = 映像を左右反転
settings-row-flip-video-horizontally-desc = 操作ボタンやオーバーレイはそのままに、配信映像だけを左右反転します。
settings-aliases-flip-video-horizontally = 左右反転, ミラー, 反転, フリップ
player-menu-flip-horizontal = 左右反転
settings-desc-mirrors-the-stream-picture-left-cbf3 = 操作ボタンやオーバーレイはそのままに、配信映像だけを左右反転します。
settings-row-always-show-stream-info = 配信情報を常に表示
settings-row-always-show-stream-info-desc = カーソルを合わせなくても、配信タイトル・タグ・操作ボタン・下部プレイヤーバーを常に表示します。
settings-desc-keeps-the-stream-title-tags-b6a4 = カーソルを合わせなくても、配信タイトル・タグ・操作ボタン・下部プレイヤーバーを常に表示します。
settings-row-leaderboard-shimmer = ランキングの光沢アニメーション
settings-row-leaderboard-shimmer-desc = 統計ページのポイントランキング上位3チャンネルの金・銀・銅シマーアニメーションを再生します。
settings-desc-animates-the-gold-silver-and-8877 = 統計ページのポイントランキング上位3チャンネルの金・銀・銅シマーアニメーションを再生します。
channel-points-leaderboard-shimmer-off = ランキングのアニメーションをオフにする
channel-points-leaderboard-shimmer-on = ランキングのアニメーションをオンにする
settings-desc-show-ban-timeout-and-deletion-717b = モデレーターがタイムアウト・BAN・メッセージ削除を行ったとき、チャット内にシステム通知行を追加表示します（既存の取り消し線と併用されます）。以前の名称：「モデレーション操作をインライン通知」。

# まもなく終了するバッジのリマインダーとホーム画面ウィジェット
m-notifications-badge-reminders-name = まもなく終了するバッジ
m-notifications-badge-reminders-description = 獲得できるバッジの期限が近づいたときのリマインダー
alert-type-badge_ending_soon-title = まもなく終了するバッジ
alert-type-badge_ending_soon-detail = 未所持の獲得可能なバッジが終了する前に通知
settings-row-ending-soon-badges = まもなく終了するバッジ
settings-desc-before-an-earnable-badge-you-f0c0 = 未所持の獲得可能なバッジが終了する前に通知
settings-row-reminder-timing = 通知タイミング
settings-desc-when-to-warn-before-a-4e86 = バッジ終了のどのくらい前に通知するか
badge-reminder-timing-24h-and-2h = 24時間前と2時間前
badge-reminder-timing-24h = 24時間前
badge-reminder-timing-2h = 2時間前
rs-badge-reminder-title = { $title } はまもなく終了します
rs-badge-reminder-body-24h = このバッジを獲得できるのは残り約24時間です。
rs-badge-reminder-body-2h = このバッジを獲得できるのは残り約2時間です。
rs-badge-reminder-action = バッジを見る
rs-widget-earn-watch = { $minutes }分視聴
rs-widget-earn-sub = サブスクライブ
rs-widget-earn-cheer = ビッツでチアー
rs-widget-earn-event = 特別イベント
rs-widget-earn-other = 限定バッジ
rs-widget-unit-min = 分
rs-widget-unit-days = 日
rs-widget-claim-ready = 受取可能
rs-widget-evolution-day = { $done }/{ $total }日目
rs-widget-channels-selected = 対象チャンネル
rs-widget-progress-watch = { $done } / { $total } 分
badge-reminder-remind-me = 通知を設定
badge-reminder-remove = 通知設定済み
badge-reminder-set-global = 通知設定済み（全体） · { $time }
badge-reminder-set-time = 通知設定済み · { $time }
badge-reminder-remind-2h = 2時間前に通知
badge-reminder-ending-now = 残り { $remaining } · 今すぐ獲得
badge-reminder-notifications-off = 通知がオフです
badge-reminder-turn-on = 通知をオンにして設定
badge-reminder-open-settings = 通知設定
badge-reminder-os-blocked = システム通知がブロックされています
badge-reminder-channel-muted = まもなく終了するバッジの通知がミュートされています
notifications-settings-help-badge-ending-soon = 未所持の獲得可能な Twitch バッジが終了する前の任意リマインダーです。報酬画面で個別に設定した通知は、このスイッチがオフでも下のタイミングが使われます。
widget-pin-to-widget = ウィジェットにピン留め
widget-pinned-to-widget = ウィジェットにピン留め済み
widget-pin-limit-reached = 20件中20件がピン留め済みです。追加するには1件解除してください。
widget-pinned-filter = ピン留め ({ $count })

m-cast-sheet-multi-view = マルチビュー
m-cast-sheet-tile-small-muted = メイン配信の上に小さく、ミュートで表示
m-cast-sheet-tile-starting = 開始中…
m-cast-sheet-tile-make-main-aria = { $name } をメイン配信にする
m-cast-sheet-tile-close = { $name } を閉じる
m-cast-sheet-add-error = その配信をもう一方の画面に移せませんでした。
m-cast-sheet-keep-in-tile = { $name } をタイルに残す
m-cast-sheet-keep-this-in-tile = この配信をタイルに残す
m-cast-sheet-keep-detail-more = メイン配信の上に小さく再生します。最大{ $max }個のタイルまで。
m-cast-sheet-keep-detail-first = メイン配信の上に小さく再生します。チャンネルを切り替えてさらに追加できます。画面に最大4配信まで。
m-cast-sheet-close-tiles = すべてのタイルを閉じる
m-cast-sheet-close-tiles-detail = この画面にはメイン配信だけを残します。
m-cast-sheet-take-off = { $name } をもう一方の画面から外す
m-cast-sheet-take-off-detail = その画面をタップすると専用の操作が表示されます。
m-cast-sheet-chat-close = もう一方の画面のチャットを閉じる
m-cast-sheet-chat-open = もう一方の画面にチャットを表示
m-cast-sheet-chat-close-detail = 再び配信用に空けます。
m-cast-sheet-chat-open-detail = 配信の代わりに、そこにはチャットだけを表示します。
m-cast-sheet-move = { $name } をもう一方の画面に移す
m-cast-sheet-move-this = この配信をもう一方の画面に移す
m-cast-sheet-move-detail-more = 他の配信の隣で再生し、こちらでは停止します。最大{ $max }個まで。
m-cast-sheet-move-detail-first = こちらでは停止し、あちらで再生します。別の配信を開くと両方を見られます。
m-cast-sheet-clear = もう一方の画面を空にする
m-cast-sheet-clear-detail = すべての配信を外します。
m-cast-sheet-fill-other = もう一方の画面に全画面表示
m-cast-sheet-fill-other-detail = もう一方の画面で配信を全画面表示します。この画面ではチャットを表示し続けます。
m-cast-sheet-show-here = 代わりにここに表示する
m-cast-sheet-show-here-detail = 配信をこの画面に戻します。
m-cast-card-playing-other = もう一方の画面で再生中
m-cast-card-filling-other = もう一方の画面に全画面表示中。この画面ではチャットを表示します
m-cast-card-show-here = ここに表示
m-mixer-mute-name = { $name } をミュート
m-mixer-unmute-name = { $name } のミュートを解除
m-mixer-volume-name = { $name } の音量
m-mixer-main-stream = メイン配信
m-mixer-this-screen = この画面
m-mixer-empty = 配信を追加すると音量を調整できます。
m-mixer-mute-all = すべてミュート
m-mixer-unmute-all = すべてのミュートを解除
m-mixer-top-screen = 上の画面
m-mixer-bottom-screen = 下の画面
m-mobile-nook-back = MultiNookに戻る
m-mobile-nook-mixer-close = ボリュームミキサーを閉じる
m-mobile-nook-mixer-open = ボリュームミキサーを開く
m-mobile-nook-chat-is-bottom = チャットは下の画面にあります
m-mobile-nook-chat-bottom = 下の画面にチャットを表示
m-mobile-nook-type = 入力
multi-nook-tile-menu-send-bottom = 下の画面に送る
multi-nook-tile-menu-move-down-failed = その配信を下の画面に移せませんでした。
m-dual-bridge-no-chat = まだチャットはありません
m-dual-bridge-chat-title = { $name } のチャット
m-phone-tiles-only-twitch-kick = 現時点ではTwitchとKickの配信だけがタイルに入れられます。
m-phone-tiles-full = 1つの画面にはメイン配信と{ $max }個のタイルを置けます。
m-phone-tiles-start-failed = その配信をタイルで開始できませんでした。
m-phone-tile-watch = { $name } をメインプレーヤーで見る
settings-section-second-screen = セカンドスクリーン
settings-section-second-screen-desc = デュアルスクリーンのハンドヘルドなど、2つの画面を持つデバイス向けです。
settings-row-use-second-screen = セカンドスクリーンを使う
settings-row-use-second-screen-desc = 2つの画面があるデバイスでは、MultiNookの配信、チャット、操作が2つ目の画面に表示されます。
settings-row-use-second-screen-help = モニターなど別のディスプレイが接続されていて、使いたくない場合はオフにしてください。
settings-desc-on-a-device-with-two-98dd = 2つの画面があるデバイス（デュアルスクリーンのハンドヘルドなど）では、MultiNookの配信、チャット、操作が2つ目の画面に表示されます。モニターなど別のディスプレイが接続されていて使いたくない場合はオフにしてください。
