package app.streamnook

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.util.LruCache
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/**
 * Keeps StreamNook's audio alive while the screen is off, and puts real
 * transport controls on the lock screen and in the notification shade.
 *
 * WHY A SERVICE AT ALL. Playback is a `<video>` inside the WebView, not a native
 * player. Two separate things were stopping it on lock:
 *   1. `WryActivity.onPause()` calls `mWebView.onPause()`, which suspends the
 *      WebView's rendering AND its media. MainActivity now undoes that while
 *      this service is running - the exact trick the PiP path already uses.
 *   2. Even with the WebView awake, a backgrounded process with no foreground
 *      service gets frozen by the OS. A `mediaPlayback` foreground service is
 *      the sanctioned way to say "I am audio, keep me running".
 *
 * WHY THE PLATFORM MediaSession AND NOT media3. media3's `MediaSession` is built
 * around a `Player` implementation, and our player is a DOM element in a WebView
 * - satisfying that interface would mean a large shim for no benefit. The
 * platform `MediaSession` (API 21+) is designed for exactly the "I own my own
 * playback engine" case, and it costs ZERO new gradle dependencies, which
 * matters here: this module pins WorkManager and Firebase for Kotlin 1.9.25
 * metadata compatibility, so every added dependency is a real risk.
 *
 * Transport commands travel back to the web layer through [commandSink], which
 * MainActivity owns. Same process, so no IPC.
 *
 * LIFETIME. The web layer says whether it WANTS a session ([wanted]) before it
 * sends the start intent and before it sends the stop intent. The start is
 * asynchronous, so a stop that arrives first used to be dropped and the service
 * then foregrounded itself with nobody left to stop it; now onStartCommand
 * checks the flag after paying its startForeground and stands down. A task
 * swiped out of recents ([onTaskRemoved]) and an activity that is finishing
 * (MainActivity.onDestroy) both stop the service explicitly: a playback service
 * outliving the app it belongs to is exactly the "audio with nothing on screen"
 * report.
 */
class MediaPlaybackService : Service() {

  companion object {
    const val CHANNEL_ID = "streamnook_playback"
    const val NOTIFICATION_ID = 0x5E10

    const val ACTION_START = "app.streamnook.media.START"
    const val ACTION_UPDATE = "app.streamnook.media.UPDATE"
    const val ACTION_STOP = "app.streamnook.media.STOP"
    /** A transport command from the notification, forwarded to the web layer. */
    const val ACTION_CMD = "app.streamnook.media.CMD"
    /** The card itself was cleared: every owner is done with it. */
    const val ACTION_DISMISS = "app.streamnook.media.DISMISS"

    /** The Stop control on the card, as a PlaybackState custom action. */
    const val CUSTOM_STOP = "app.streamnook.media.STOP_LISTENING"

    const val EXTRA_TITLE = "title"
    const val EXTRA_ARTIST = "artist"
    const val EXTRA_ART_URL = "artUrl"
    const val EXTRA_PLAYING = "playing"
    const val EXTRA_CMD = "cmd"

    /**
     * Where transport commands go. MainActivity installs this and forwards into
     * the WebView. Volatile because the session callback runs on a binder thread.
     *
     * Values: "play" | "pause" | "stop".
     */
    @Volatile
    var commandSink: ((String) -> Unit)? = null

    /** True while the service is foregrounded, so onPause knows to keep the WebView awake. */
    @Volatile
    var isRunning: Boolean = false

    /**
     * Whether the web layer currently WANTS a session. Set by the bridge before
     * the start intent is sent and cleared before the stop intent, so a stop
     * that arrives before the asynchronous start has landed is not lost:
     * onStartCommand checks it after startForeground and stands down.
     */
    @Volatile
    var webWanted: Boolean = false

    /**
     * Whether a Cast session wants the card (CastRemote). The TV plays the
     * stream, but the process still has to stay unfrozen: Rust decides what the
     * TV plays next (a raid, a switch) and the card is the remote. Same
     * set-before-start, clear-before-stop discipline as [webWanted].
     */
    @Volatile
    var castWanted: Boolean = false

    /** Anyone still wants the service. A stop from one owner leaves the other's card up. */
    val wanted: Boolean
      get() = webWanted || castWanted
  }

  private var session: MediaSession? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private val wakeHandler = Handler(Looper.getMainLooper())
  private val wakeRenewTask = object : Runnable {
    override fun run() {
      if (isRunning && webWanted && playing) {
        try {
          wakeLock?.acquire(30L * 60L * 1000L)
        } catch (_: Throwable) {}
        wakeHandler.postDelayed(this, 20L * 60L * 1000L)
      }
    }
  }

  private var title: String = "StreamNook"
  private var artist: String = ""
  private var playing: Boolean = true
  private var art: Bitmap? = null
  private var artUrl: String? = null
  private val artGeneration = AtomicInteger(0)
  private val artCache = LruCache<String, Bitmap>(6)
  private val artExecutor = Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "sn-media-art").apply { isDaemon = true }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    createChannel()
    session = MediaSession(this, "StreamNook").apply {
      setCallback(object : MediaSession.Callback() {
        override fun onPlay() { dispatch("play") }
        override fun onPause() { dispatch("pause") }
        override fun onStop() { routeStop() }
        override fun onCustomAction(action: String, extras: Bundle?) {
          if (action == CUSTOM_STOP) routeStop()
        }
        // Headset play/pause buttons arrive as MEDIA_BUTTON and are dispatched to
        // onPlay/onPause by the framework, so there is nothing extra to wire.
      })
      isActive = true
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        // One owner let go. The other may still hold the card (the page
        // stopping its player because the TV took the stream over, say).
        if (!wanted) {
          standDown()
        } else {
          // Local playback may have stopped while Cast took over: release the
          // CPU wake lock immediately so TV casting never drains phone battery (SN-853).
          syncWakeLock(webWanted && playing)
        }
        return START_NOT_STICKY
      }
      ACTION_DISMISS -> {
        webWanted = false
        castWanted = false
        standDown()
        return START_NOT_STICKY
      }
      ACTION_CMD -> {
        val cmd = intent.getStringExtra(EXTRA_CMD) ?: return START_NOT_STICKY
        if (castWanted && CastRemote.command(cmd)) return START_NOT_STICKY
        val sink = commandSink
        if (sink != null) {
          // Forward and return. The web layer will call back with ACTION_UPDATE
          // once the element has actually changed state.
          sink.invoke(cmd)
        } else if (cmd == "stop" || cmd == "pause") {
          // The activity is gone, so there is no player to command. The only
          // honest answer to a Stop from the shade is to stop being here.
          standDown()
        }
        return START_NOT_STICKY
      }
      ACTION_START, ACTION_UPDATE -> {
        if (intent.action == ACTION_START) createChannel()
        title = intent.getStringExtra(EXTRA_TITLE) ?: title
        artist = intent.getStringExtra(EXTRA_ARTIST) ?: artist
        playing = intent.getBooleanExtra(EXTRA_PLAYING, playing)
        val url = intent.getStringExtra(EXTRA_ART_URL)
        if (url.isNullOrEmpty()) {
          if (artUrl != null || art != null) {
            artGeneration.incrementAndGet()
            artUrl = null
            art = null
          }
        } else if (url != artUrl) {
          artUrl = url
          loadArt(url)
        }
        pushSession()
        // startForeground is owed for every startForegroundService, even one
        // whose stop already went past. Pay it, then check whether anyone
        // still wants us.
        goForeground()
        if (!wanted) {
          standDown()
          return START_NOT_STICKY
        }
        isRunning = true
        // Only hold CPU wake lock while local phone playback is active (not during TV Cast).
        syncWakeLock(webWanted && playing)
      }
    }
    // START_NOT_STICKY: if the OS kills us the WebView is gone too, so there is
    // nothing meaningful to restart into. A recreated service with no player
    // would just post a dead notification.
    return START_NOT_STICKY
  }

  /** Hold a bounded partial wake lock while local audio is actively playing so
   *  aggressive OEM Doze (e.g. HyperOS) does not freeze the loopback HLS relay
   *  on screen off, renewing every 20 min while active so multi-hour listening
   *  never drops while still bounding crash lifetime (SN-853). */
  private fun syncWakeLock(hold: Boolean) {
    try {
      wakeHandler.removeCallbacks(wakeRenewTask)
      if (hold) {
        val wl = wakeLock ?: (getSystemService(Context.POWER_SERVICE) as? PowerManager)
          ?.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "StreamNook:MediaPlayback")
          ?.apply { setReferenceCounted(false) }
          ?.also { wakeLock = it }
        wl?.acquire(30L * 60L * 1000L)
        wakeHandler.postDelayed(wakeRenewTask, 20L * 60L * 1000L)
      } else {
        wakeLock?.let { if (it.isHeld) it.release() }
      }
    } catch (_: Throwable) {}
  }

  /** Drop the notification and the foreground state together, then stop. */
  private fun standDown() {
    isRunning = false
    artGeneration.incrementAndGet()
    art = null
    artUrl = null
    syncWakeLock(false)
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  /**
   * Stop from the card, the lock screen or a headset: the page ends the stream
   * if it is still there to do so; otherwise stand down ourselves.
   */
  private fun routeStop() {
    if (castWanted && CastRemote.command("stop")) return
    val sink = commandSink
    if (sink != null) sink.invoke("stop") else standDown()
  }

  /** Play/pause from the card or a headset: to the TV while casting, else to the page. */
  private fun dispatch(cmd: String) {
    if (castWanted && CastRemote.command(cmd)) return
    commandSink?.invoke(cmd)
  }

  /**
   * The task was swiped out of recents. The activity is being destroyed with
   * it (see MainActivity.onDestroy for the WebView half), and a playback
   * service outliving the app it belongs to is exactly the "audio with nothing
   * on screen" report. The sink is usually already null here, so the JS stop
   * is best effort; standing down is what matters.
   */
  override fun onTaskRemoved(rootIntent: Intent?) {
    commandSink?.invoke("stop")
    webWanted = false
    castWanted = false
    standDown()
    super.onTaskRemoved(rootIntent)
  }

  override fun onDestroy() {
    isRunning = false
    webWanted = false
    castWanted = false
    artGeneration.incrementAndGet()
    art = null
    artUrl = null
    artCache.evictAll()
    artExecutor.shutdownNow()
    syncWakeLock(false)
    wakeLock = null
    session?.isActive = false
    session?.release()
    session = null
    super.onDestroy()
  }

  // --- audio focus ---------------------------------------------------------

  // THIS SERVICE MUST NOT REQUEST AUDIO FOCUS. Read this before adding it back.
  //
  // An earlier version did, and it stopped playback dead after about ten
  // seconds. Chromium ALREADY requests focus for the <video> element - logcat
  // shows its `org.chromium.content.browser.AudioFocusDelegate` holding focus
  // under our own package name. A second AUDIOFOCUS_GAIN request from the same
  // app does not "share" focus: the framework hands it over, Chromium sees a
  // focus LOSS for the element it is playing, and pauses the video. We were
  // stealing focus from our own player.
  //
  // The evidence, if it ever needs re-deriving:
  //   MediaFocusControl: abandonAudioFocus() ... AudioFocusDelegate ... app.streamnook
  //   MediaFocusControl: abandonAudioFocus() ... app.streamnook.h@... app.streamnook
  //   MediaSessionService: ... playbackState=PAUSED(2)
  //
  // So focus is the WebView's job and ducking, phone calls and other apps taking
  // over are all handled there already. This service does exactly three things:
  // hold the process in the foreground, own the MediaSession, and render the
  // notification.

  // --- session + notification ----------------------------------------------

  private fun pushSession() {
    val s = session ?: return
    val meta = MediaMetadata.Builder()
      .putString(MediaMetadata.METADATA_KEY_TITLE, title)
      .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
      .putString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE, title)
      .putString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE, artist)
    art?.let { meta.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, it) }
    s.setMetadata(meta.build())

    // A live stream has no seekable timeline, so no seek actions and an unknown
    // position. Advertising SEEK_TO on a live edge produces a scrubber that
    // cannot do anything.
    val actions = PlaybackState.ACTION_PLAY or
      PlaybackState.ACTION_PAUSE or
      PlaybackState.ACTION_PLAY_PAUSE or
      PlaybackState.ACTION_STOP
    s.setPlaybackState(
      PlaybackState.Builder()
        .setActions(actions)
        // Android 13+ derives the card's buttons from THIS state, not from the
        // notification's action list: slot 1 is play/pause from the state and
        // a custom action takes the first free slot. That is the only way to
        // put a Stop on the card for an app targeting 33+.
        .addCustomAction(
          PlaybackState.CustomAction.Builder(
            CUSTOM_STOP,
            AppLocale.getString(this, R.string.sn_media_stop),
            R.drawable.ic_media_stop,
          ).build(),
        )
        .setState(
          if (playing) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED,
          PlaybackState.PLAYBACK_POSITION_UNKNOWN,
          1.0f,
        )
        .build(),
    )
  }

  private fun goForeground() {
    val n = buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIFICATION_ID, n)
    }
  }

  private fun buildNotification(): Notification {
    val contentIntent = PendingIntent.getActivity(
      this,
      0,
      Intent(this, MainActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
      },
      PendingIntent.FLAG_IMMUTABLE,
    )

    // The button sends a COMMAND, it does not set state directly.
    //
    // State flows one way: button -> commandSink -> the web layer acts on the
    // <video> -> the web layer reports the new state back via ACTION_UPDATE.
    // An earlier draft had the button flip `playing` itself, which drew a paused
    // button over a stream that was still playing the moment the web layer
    // disagreed. The element is the source of truth; this is a remote control.
    fun action(icon: Int, label: String, cmd: String): Notification.Action {
      val pi = PendingIntent.getService(
        this,
        cmd.hashCode(),
        Intent(this, MediaPlaybackService::class.java).apply {
          this.action = ACTION_CMD
          putExtra(EXTRA_CMD, cmd)
        },
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
      )
      return Notification.Action.Builder(Icon_(icon), label, pi).build()
    }

    // If the system ever does remove the card (media cards are exempt from the
    // user-dismissal change on 14+, so in practice only a "Clear all"), the
    // service goes with it rather than running on with no surface.
    val deleteIntent = PendingIntent.getService(
      this,
      "delete".hashCode(),
      Intent(this, MediaPlaybackService::class.java).apply { action = ACTION_DISMISS },
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    val b = Notification.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.drawable.ic_stat_notify)
      .setContentTitle(title)
      .setContentText(artist)
      .setContentIntent(contentIntent)
      // While this service exists there is audio to control; a card that can be
      // swiped away leaves the service with no surface.
      .setOngoing(true)
      .setDeleteIntent(deleteIntent)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOnlyAlertOnce(true)
    art?.let { b.setLargeIcon(it) }

    // The action list is honoured on API 26..32 only; from 33 the system builds
    // the buttons from the PlaybackState pushed in pushSession(). Both
    // generations get play/pause and a Stop.
    val lctx = AppLocale.context(this)
    val toggle = if (playing) {
      action(android.R.drawable.ic_media_pause, lctx.getString(R.string.sn_media_pause), "pause")
    } else {
      action(android.R.drawable.ic_media_play, lctx.getString(R.string.sn_media_play), "play")
    }
    b.addAction(toggle)
    b.addAction(action(R.drawable.ic_media_stop, lctx.getString(R.string.sn_media_stop), "stop"))

    session?.sessionToken?.let { token ->
      b.style = Notification.MediaStyle()
        .setMediaSession(token)
        .setShowActionsInCompactView(0, 1)
    }
    return b.build()
  }

  /** Small shim so the icon call site stays readable. */
  @Suppress("FunctionName")
  private fun Icon_(res: Int) = android.graphics.drawable.Icon.createWithResource(this, res)

  /**
   * Channel art, fetched off the main thread.
   *
   * Best-effort by design: a missing avatar should cost the notification its
   * thumbnail, never the playback session. `BitmapFactory` returns null on
   * anything it cannot decode, and the whole thing is wrapped anyway.
   */
  private fun loadArt(url: String) {
    val generation = artGeneration.incrementAndGet()
    artCache.get(url)?.let { cached ->
      if (!cached.isRecycled) {
        art = cached
        return
      }
      artCache.remove(url)
    }
    art = null
    artExecutor.execute {
      val bmp = fetchSampledArt(url)
      if (bmp != null) {
        artCache.put(url, bmp)
        android.os.Handler(mainLooper).post {
          if (isRunning && artGeneration.get() == generation && artUrl == url) {
            art = bmp
            pushSession()
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.notify(NOTIFICATION_ID, buildNotification())
          }
        }
      }
    }
  }

  private fun fetchSampledArt(raw: String): Bitmap? {
    val target = AvatarRules.parse(raw) ?: return null
    var conn: HttpURLConnection? = null
    return try {
      conn = (target.openConnection() as HttpURLConnection).apply {
        connectTimeout = AvatarRules.TIMEOUT_MS
        readTimeout = AvatarRules.TIMEOUT_MS
        instanceFollowRedirects = true
        useCaches = false
      }
      if (conn.responseCode != HttpURLConnection.HTTP_OK) return null
      if (conn.contentType?.lowercase()?.startsWith("image/") != true) return null
      if (conn.contentLengthLong > AvatarRules.MAX_BYTES) return null
      val deadline = SystemClock.elapsedRealtime() + AvatarRules.TIMEOUT_MS
      val bytes = ByteArrayOutputStream()
      conn.inputStream.use { input ->
        val buf = ByteArray(16 * 1024)
        while (true) {
          val n = input.read(buf)
          if (n < 0) break
          bytes.write(buf, 0, n)
          if (bytes.size() > AvatarRules.MAX_BYTES || SystemClock.elapsedRealtime() > deadline) return null
        }
      }
      val data = bytes.toByteArray()
      NotifyFaces.decodeSampled(data, targetPx = 256)
    } catch (_: Throwable) {
      null
    } finally {
      conn?.disconnect()
    }
  }

  private fun createChannel() {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    val lctx = AppLocale.context(this)
    val name = lctx.getString(R.string.sn_channel_playback_name)
    val desc = lctx.getString(R.string.sn_channel_playback_desc)
    val existing = nm.getNotificationChannel(CHANNEL_ID)
    if (existing != null && existing.name?.toString() == name && existing.description == desc) return
    // IMPORTANCE_LOW: a media transport notification must never make a sound or
    // vibrate. It is a control surface, not an alert.
    val ch = NotificationChannel(CHANNEL_ID, name, NotificationManager.IMPORTANCE_LOW).apply {
      description = desc
      setShowBadge(false)
      enableVibration(false)
      setSound(null, null)
    }
    nm.createNotificationChannel(ch)
  }
}
