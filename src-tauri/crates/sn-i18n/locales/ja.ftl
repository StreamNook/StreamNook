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
twitch-card-moderate-not-flagged = あなたが滞在している間、Twitch はこのユーザーにフラグを付けていません。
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
watch-section-persona-prime-time-pub = チャットが盛り上がり始める頃にちょうど現れる。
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
m-chat-from-sheet-not-them = 別の人です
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
m-composer-menu-sheet-profile = チャットプロフィール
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
m-chatter-tools-not-flagged = あなたがいる間、Twitchはこのユーザーにフラグを付けていません。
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
blended-chat-pane-hidden-filters-profile = フィルターとチャットプロフィールにより、このメッセージは非表示です
blended-chat-pane-hidden-profile = チャットプロフィールにより、このメッセージは非表示です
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
ios-chat-list-settings-ref-example-day = トリガー day、送信内容 { $onePlus }な一日を!。/day とても素敵 と入力すると「とても素敵な一日を!」が送信されます。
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
user-commands-settings-words-numbered = コマンドの後ろに入力された言葉には番号が付きます。コマンド <tag>so</tag> を作り、誰かが <tag>/so jane は最高</tag> と入力すると、<tag>{ $one }</tag> は <b>jane</b>、<tag>{ $two }</tag> は <b>は</b>、<tag>{ $three }</tag> は <b>最高</b> になります。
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
user-commands-settings-example-day = トリガー <tag>day</tag> に展開テキスト <tag>{ $onePlus } 一日を！</tag> を設定した場合。
user-commands-settings-example-day-result = <tag>/day とても素敵な</tag> と入力すると、<b>とても素敵な 一日を！</b> が送信されます。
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
chat-mod-notice-unnamed-user = ユーザー
chat-mod-notice-timed-out = { $user } が { $duration } のタイムアウトになりました。
chat-mod-notice-banned = { $user } がBANされました。
chat-mod-notice-removed = { $user } のメッセージが削除されました。
chat-mod-notice-cleared = モデレーターがチャットを消去しました。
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
