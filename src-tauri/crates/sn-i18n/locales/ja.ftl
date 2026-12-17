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
       *[other] サブスクまたはギフトサブ { $count } 件を贈る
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
hype-train-banner-to-go = あと少し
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
hype-train-banner-message-13 = 今夜イチのW 🏆
hype-train-banner-message-14 = みんな完全復活 🙌🔥
hype-train-banner-message-15 = これぞ絶好調 📈💯
hype-train-banner-message-16 = チャットのみんな最高 💖
hype-train-banner-message-17 = ハイプ最大値に到達 🚀
hype-train-banner-message-18 = 全員ゾーンに入った 🔒🔥
hype-train-banner-message-19 = 最高のタイムライン確定 ✨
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
hype-train-banner-message-37 = Nookみたいにできる場所はほかにない 💯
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
loading-widget-paints-badges = ペイント オン、バッジ 掲げよう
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
loading-widget-pepelaugh = { $emote } もう準備できたと思った?
loading-widget-gigachad = { $emote } 最大効率で読み込み中
loading-widget-ripbozo = { $emote } 最初の試行に合掌
loading-widget-waytoodank = { $emote } 速すぎて描画できません
loading-widget-okayeg = { $emote } 読み込み中、eg
loading-widget-palette-try = Ctrl+K でコマンドパレットが開きます、試してみて
loading-widget-palette-away = このアプリのすべては Ctrl+K ひとつで届きます
loading-widget-palette-search = Ctrl+K で配信者、設定、操作を検索できます
loading-widget-palette-thanks = いつか Ctrl+K を押してみて、きっと感謝されます
loading-widget-palette-lost = 設定で迷子? Ctrl+K が道案内します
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
stream-nook-badge-egg-42 = 答え
stream-nook-badge-egg-67 = Six Seven
stream-nook-badge-egg-69 = ナイス
stream-nook-badge-egg-141 = 通信途絶
stream-nook-badge-egg-404 = 見つかりません
stream-nook-badge-egg-420 = Blaze It
stream-nook-badge-egg-1337 = Leet
stream-nook-badge-egg-9000 = 9000超え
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
toast-manager-joke-21 = サプライズ！サプライズは、サプライズがないことです！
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
toast-manager-joke-34 = 読んでいないと言わずに、読んでいないと伝えてください。
toast-manager-joke-35 = 「テスト」という文字はそこにありますよ。設定の中に。あなたがクリックした場所です。
toast-manager-joke-36 = 「テスト」と書いてあるところを飛ばしました？
toast-manager-joke-37 = 一番賢い StreamNook ユーザーはここにいます。
toast-manager-joke-38 = これだから、いいものは手に入らないんです。
toast-manager-joke-39 = マジック 8 ボールの方がまだ判断力があります。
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
toast-manager-joke-50 = 今日は目覚めて、だまされやすさを選びましたね。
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
emote-sets-overlay-no-channels = まだどのチャンネルの 7TV エディターでもありません。あなた自身のチャンネルはここに表示されます。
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
dynamic-island-gifted-in = さんがあなたにサブをギフト:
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
settings-desc-switches-to-a-chat-profile-f88f = OBS、Streamlabs、Prism Live Studio の起動中は、配信者モードがオフでも自動でチャットプロフィールに切り替えます。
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
video-player-unfollow-armed-youtube = もう一度押すと{ $name }の登録を解除します
video-player-unfollow = { $name }のフォローを解除
video-player-unfollow-youtube = { $name }の登録を解除
video-player-follow = { $name }をフォロー
video-player-follow-youtube = { $name }を登録
video-player-gift-tip = { $name }のコミュニティにサブスクをギフト
video-player-gift-tip-youtube = { $name }のコミュニティにメンバーシップをギフト
video-player-resub-tip =
    { $name }のサブスクを再開({ $months ->
       *[other] { $months }か月
    })
video-player-resub-tip-youtube =
    { $name }のメンバーシップに再加入({ $months ->
       *[other] { $months }か月
    })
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
user-profile-card-unfollow-confirm = 解除しますか?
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
user-profile-card-yt-timeout-tip = タイムアウト(長さはYouTubeが決めます)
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
command-menu-who-custom = あなた自身のコマンド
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
blend-bar-not-them = 別人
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
chat-filter-popover-mods = モデ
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
       *[other] { $game } の { $count } 件のDropをすべて受け取る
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
moderation-group-stop-nuke = 実行中のnukeを停止
moderation-group-stopped-nukes =
    { $count ->
       *[other] 実行中のnukeを{ $count }件停止しました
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
listening-words-mystery = これは謎です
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
chat-header-layout-look-about = クローゼット、チャットプロフィール、フィルター
chat-header-layout-profile-name = チャットプロフィール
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
chat-widget-drops-nothing = 今ここで集められるものはありません
chat-widget-drops-stop-failed = Drops の収集を停止できませんでした
chat-widget-drops-start-failed = Drops の収集を開始できませんでした
chat-widget-drops-collecting = { $game } の Drops を収集中
chat-widget-hidden-filters-profile = フィルターとチャットプロフィールの設定でこのメッセージは非表示になっています
chat-widget-hidden-profile = チャットプロフィールの設定でこのメッセージは非表示になっています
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
