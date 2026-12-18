package app.streamnook

import android.Manifest
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.PictureInPictureParams
import android.app.RemoteAction
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.Icon
import android.hardware.display.DisplayManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.os.SystemClock
import android.provider.Settings
import android.util.Rational
import android.view.HapticFeedbackConstants
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import kotlinx.coroutines.launch
import org.json.JSONObject

class MainActivity : TauriActivity() {
  private var webView: WebView? = null

  // The landscape player's chat pull (SN-30): the side edge claimed from the
  // Back gesture, or null, and the gesture strips' widths in device px.
  private var backExclusionSide: String? = null
  private data class ChatSwipeExclusion(
    val leftTopCss: Float,
    val leftBottomCss: Float,
    val rightTopCss: Float,
    val rightBottomCss: Float,
  )
  private var chatSwipeExclusion: ChatSwipeExclusion? = null
  private var gestureLeftPx = 0
  private var gestureRightPx = 0

  // Last known insets in CSS px, readable synchronously from JS via the
  // `SNInsets` bridge (covers boot and page reloads, when the pushed CSS vars
  // have not been applied to the fresh document yet).
  @Volatile private var insetsJson: String = "{}"
  private var lastPushedInsetsJson: String = ""
  private var lastExclusionRects: List<Rect>? = null
  private var displayListener: DisplayManager.DisplayListener? = null
  private var screenReceiver: BroadcastReceiver? = null
  private var powerSaveReceiver: BroadcastReceiver? = null

  // What the page asked the display for (60 while a stream plays here, 0 for
  // the system's choice) and whether Battery Saver is on. applyRefreshRate
  // combines them: Battery Saver holds the whole window at 60 Hz, browsing too.
  @Volatile private var webRefreshFps: Float = 0f
  @Volatile private var powerSave: Boolean = false

  // The active mode's size at the last sn:display-changed. Refresh-rate flips
  // and rotations keep the size, so they are not reported as display changes.
  private var lastModeW: Int = 0
  private var lastModeH: Int = 0

  // Whether a stream is playing, so leaving the app enters system
  // picture-in-picture. Pushed from JS.
  @Volatile private var pipEligible: Boolean = false

  // Whether the system bars should be drawn with LIGHT content (a white clock),
  // which is what a dark theme background under them needs. Pushed from JS on
  // every palette change and re-asserted anywhere the window can lose the flag.
  // Seeded true because StreamNook boots dark.
  @Volatile private var barsLightContent: Boolean = true
  /** What the web side last asked of the system bars. UI thread only. */
  private var immersiveWanted = false

  // Mirrors the <video> mute state, so the PiP window's action shows the right
  // icon and label. Pushed from JS on every mute change, from either control.
  @Volatile private var pipMuted: Boolean = false

  // The picture's shape for the PiP window (SN-40 vertical view): a tall stream
  // floats as a 9:16 window, everything else as 16:9. The page pushes it
  // whenever it changes, not at entry, so Android 12's auto-enter already has
  // it; a page reload pushes it again on mount.
  @Volatile private var pipTall: Boolean = false

  // The video's rect in window coordinates. Without it the OS crops and scales
  // the WHOLE activity into the PiP window, so the frames before the web layer
  // repaints show whatever full-screen panel happened to be open.
  @Volatile private var pipSourceRect: Rect? = null

  // Set when the PiP window was DISMISSED rather than expanded. Read and cleared
  // by the web shell on its way back to the foreground.
  @Volatile private var pipClosedPending: Boolean = false

  // Set first thing when the activity is finishing for real. The lock-screen
  // bridge checks it: a page still reporting play state while we tear down
  // must not re-arm the media service that onDestroy is stopping.
  @Volatile private var tearingDown: Boolean = false
  /** The player's brightness override, or -1 while the system is in charge.
   *  Mirrored here so the bridge can answer without touching window
   *  attributes off the UI thread. */
  @Volatile private var brightnessOverride: Float = -1f

  // Tapped notifications waiting for the web shell (a channel login, a mention's
  // message id, a whisper's conversation key) live in the companion object with
  // the time each was stashed, under one lock: see `tapLock`.

  // Fired by the PiP window's mute action. Private to the app; the receiver is
  // registered in code and explicitly NOT exported.
  private val muteReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      webView?.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('sn:pip-mute'))",
        null,
      )
    }
  }

  /**
   * Tell the web shell that the in-app login overlay was closed by the user.
   *
   * Without this, closing it leaves whatever was waiting on a token polling
   * against a screen that is no longer on top, with no way back: the sign-in
   * button stays busy forever and the setup wizard stays stuck mid-step.
   *
   * Rides the same `sn:` custom-event channel as the PiP signals. The plugin's
   * own `trigger` goes to Tauri's plugin event channel, which needs an ACL
   * grant an app-local plugin does not get, and working around that is the
   * reason its commands are forwarded through Rust in the first place.
   */
  fun notifyLoginCancelled() {
    webView?.post {
      webView?.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('sn:login-cancelled'))",
        null,
      )
    }
  }

  /** The drops sign-in redirected with a credential, which the login plugin
   *  is holding for Rust. The page only learns that it happened. */
  fun notifyDropsRedirect() {
    webView?.post {
      webView?.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('sn:drops-redirect'))",
        null,
      )
    }
  }

  /**
   * Hands the shell a value read out of the login WebView's own storage.
   *
   * 7TV's sign-in finishes by writing a token into its page's localStorage
   * rather than by redirecting somewhere readable, so the value comes through
   * here instead of being pulled off a URL. Carried as JSON so the token cannot
   * break out of the string it is being embedded in.
   */
  fun notifyLoginStorage(key: String, value: String) {
    val detail = org.json.JSONObject().put("key", key).put("value", value)
    webView?.post {
      webView?.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('sn:login-storage',{detail:$detail}))",
        null,
      )
    }
  }

  /** The single source of PictureInPictureParams, used by every entry point and
   *  by every in-place update. */
  private fun buildPipParams(): PictureInPictureParams {
    // 9:16 is inside the system's 1:2.39 to 2.39:1 range for PiP aspect ratios.
    val b = PictureInPictureParams.Builder().setAspectRatio(if (pipTall) Rational(9, 16) else Rational(16, 9))
    pipSourceRect?.let { b.setSourceRectHint(it) }

    // Web content cannot draw usable controls inside a PiP window: taps there go
    // to the OS chrome. Close and expand are OS-provided; mute has to be ours.
    val iconRes = if (pipMuted) R.drawable.ic_pip_unmute else R.drawable.ic_pip_mute
    val label = AppLocale.getString(this, if (pipMuted) R.string.sn_pip_unmute else R.string.sn_pip_mute)
    val pending = PendingIntent.getBroadcast(
      this,
      0,
      Intent(ACTION_PIP_MUTE).setPackage(packageName),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    b.setActions(
      listOf(RemoteAction(Icon.createWithResource(this, iconRes), label, label, pending)),
    )

    // Android 12+ enters PiP itself on the way out, which is the only reliable
    // path for a gesture-nav home swipe: onUserLeaveHint is not guaranteed to be
    // delivered there. onUserLeaveHint below stays as the pre-31 fallback.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      b.setAutoEnterEnabled(pipEligible)
    }
    return b.build()
  }

  /**
   * The display mode with the active mode's resolution and the refresh rate
   * closest to `fps`, or 0 (no preference) if the display cannot be read.
   */
  private fun nearestModeId(fps: Float): Int {
    val d = (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) display else windowManager.defaultDisplay)
      ?: return 0
    val current = d.mode
    return d.supportedModes
      .filter { it.physicalWidth == current.physicalWidth && it.physicalHeight == current.physicalHeight }
      .minByOrNull { kotlin.math.abs(it.refreshRate - fps) }
      ?.modeId ?: 0
  }

  /** Push the current params without entering PiP. No-ops harmlessly if the
   *  activity is in a state that will not accept them. */
  private fun refreshPipParams() {
    runOnUiThread {
      try {
        setPictureInPictureParams(buildPipParams())
      } catch (_: Exception) {
        /* PiP unavailable on this device/config */
      }
    }
  }

  /**
   * Push the refresh-rate request onto the window: 60 while Battery Saver is
   * on, otherwise whatever the page asked for (60 while a stream plays, 0 for
   * the system's choice). A concrete mode is named (the current size's mode
   * nearest the rate) because this ROM ignored the bare rate hint; it changes
   * cadence, never resolution. Skipped when nothing would change.
   *
   * Measured with a stream playing: RenderThread, the GPU process and the
   * Viz compositor were the top three threads in the app process, together
   * about three quarters of a core, because the phone was driving its 90 Hz
   * mode and every frame was drawn at 90 while the video itself is 60 at
   * most. A 60 Hz window draws a third fewer frames for the same picture.
   * The rate hint alone registered on the window but the display director
   * on this ROM kept its 90 Hz mode regardless (measured:
   * `mAttrs ... preferredRefreshRate=60.0` while `mActiveModeId=7` stayed),
   * hence the mode id. The panel goes back to whatever it prefers the moment
   * playback ends (and Battery Saver is off).
   */
  private fun applyRefreshRate() {
    runOnUiThread {
      val fps = if (powerSave) 60f else webRefreshFps
      val modeId = if (fps > 0f) nearestModeId(fps) else 0
      val lp = window.attributes
      if (lp.preferredRefreshRate == fps && lp.preferredDisplayModeId == modeId) return@runOnUiThread
      lp.preferredRefreshRate = fps
      lp.preferredDisplayModeId = modeId
      window.attributes = lp
    }
  }

  /**
   * Push the wanted bar icon colour onto the window.
   *
   * Note the inversion: the platform flag is named for the BACKGROUND it is
   * compensating for, so `isAppearanceLightStatusBars = true` means a LIGHT bar
   * background and therefore DARK icons. Reading it as "light icons" is what
   * produced the black clock this exists to fix.
   *
   * Must be called on the UI thread.
   */
  private fun applyBarAppearance() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.isAppearanceLightStatusBars = !barsLightContent
    controller.isAppearanceLightNavigationBars = !barsLightContent
  }

  inner class InsetsBridge {
    /** The chat rows for the other screen, as the page's JSON. */
    @JavascriptInterface
    fun pushBottomChat(json: String) {
      runOnUiThread { BottomChat.push(json) }
    }

    @JavascriptInterface
    fun get(): String = insetsJson

    /**
     * Short edge of the ACTIVE display mode, in real pixels.
     *
     * This is the tallest video rendition the screen can actually show, and the
     * resolver uses it to stop resolving a 1440p source onto a screen that
     * cannot display it.
     *
     * Read from `display.mode`, NOT from DisplayMetrics or the WebView, because
     * those report the mode Android is CURRENTLY driving and this phone ships a
     * 1440x3168 panel that runs at 1080x2376 unless the user says otherwise.
     * Both numbers are real and they are not interchangeable: pick the wrong one
     * and you either cap a QHD display down to FHD, or fail to cap at all.
     *
     * `mode` is API 23+. minSdk is 26, so there is no fallback branch to write.
     */
    /**
     * Start or update the lock-screen media session.
     *
     * Called when a stream starts and on every play/pause, because the WEB LAYER
     * is the source of truth for `playing` - the notification button only sends
     * a command and waits to be told what happened.
     */
    @JavascriptInterface
    fun mediaSessionStart(title: String, artist: String, artUrl: String, playing: Boolean) {
      if (tearingDown) return
      MediaPlaybackService.webWanted = true
      val i = Intent(this@MainActivity, MediaPlaybackService::class.java).apply {
        action = if (MediaPlaybackService.isRunning) {
          MediaPlaybackService.ACTION_UPDATE
        } else {
          MediaPlaybackService.ACTION_START
        }
        putExtra(MediaPlaybackService.EXTRA_TITLE, title)
        putExtra(MediaPlaybackService.EXTRA_ARTIST, artist)
        putExtra(MediaPlaybackService.EXTRA_ART_URL, artUrl)
        putExtra(MediaPlaybackService.EXTRA_PLAYING, playing)
      }
      // startForegroundService, not startService: from Android O a background
      // start of a plain service is illegal, and this can legitimately be called
      // while the activity is already pausing.
      try {
        ContextCompat.startForegroundService(this@MainActivity, i)
        // A start from the background (a raid or auto-switch after
        // mediaSessionPark handed the WebView its pause back): onPause will not
        // run again to undo that pause, so undo it here, as onPause would have.
        runOnUiThread {
          if (!lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) webView?.onResume()
        }
      } catch (e: Exception) {
        // Android 12+ throws ForegroundServiceStartNotAllowedException for a
        // start from the background (a play after the 10-minute stand-down,
        // say). No card then, rather than a crash. A service already running
        // (an update that failed) stays wanted.
        if (!MediaPlaybackService.isRunning) MediaPlaybackService.webWanted = false
        android.util.Log.w(NotifyRenderer.TAG, "media card not shown: $e")
      }
    }

    /** Tear the session down when playback ends or the stream is closed. */
    @JavascriptInterface
    fun mediaSessionStop() {
      val wasWanted = MediaPlaybackService.webWanted
      MediaPlaybackService.webWanted = false
      // Send the stop whenever a start may still be in flight, not only when
      // the service already reports running: the start is asynchronous and a
      // stop issued inside that window used to be dropped, leaving the service
      // foregrounded with nobody left to stop it.
      if (!MediaPlaybackService.isRunning && !wasWanted) return
      val i = Intent(this@MainActivity, MediaPlaybackService::class.java).apply {
        action = MediaPlaybackService.ACTION_STOP
      }
      // Plain startService: STOP does not foreground anything, and calling
      // startForegroundService without a matching startForeground would ANR.
      try {
        startService(i)
      } catch (_: IllegalStateException) {
        /* already gone, or we are in the background with nothing running */
      }
    }

    /**
     * A PAUSED session left in the background (10 minutes, lockScreenAudio):
     * drop the card and the service like mediaSessionStop, then hand the
     * WebView back the pause wry gave it, which onPause undid only because the
     * service was running. With no foreground service the OS can then freeze
     * the process. Not for the ordinary stop: a raid or channel switch in the
     * background stops and restarts the session back to back.
     */
    @JavascriptInterface
    fun mediaSessionPark() {
      mediaSessionStop()
      runOnUiThread {
        if (!MediaPlaybackService.wanted && !isInPictureInPictureMode &&
          !lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)
        ) {
          webView?.onPause()
        }
      }
    }

    @JavascriptInterface
    fun displayShortEdge(): Int {
      val mode = (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) display else windowManager.defaultDisplay)?.mode
        ?: return 0
      return minOf(mode.physicalWidth, mode.physicalHeight)
    }

    /**
     * Icon colour for the system bars, chosen by the active StreamNook theme.
     *
     * `light` means light CONTENT, i.e. the background under the bars is dark.
     * The app draws behind the bars, so this is not something the platform can
     * work out: its own guess comes from the phone's night-mode setting, which
     * says nothing about which theme is loaded.
     */
    @JavascriptInterface
    fun setBarsLightContent(light: Boolean) {
      barsLightContent = light
      runOnUiThread { applyBarAppearance() }
    }

    /** Hide/show the system bars (immersive playback, e.g. landscape watch). */
    /** The landscape player's chat pull: claim one side edge ("left" or "right")
     *  from the Back gesture, or "" to hand it back. */
    @JavascriptInterface
    fun setBackExclusion(side: String) {
      runOnUiThread {
        backExclusionSide = side.takeIf { it == "left" || it == "right" }
        applyBackExclusion()
      }
    }

    @JavascriptInterface
    fun setChatSwipeExclusion(
      leftTopCss: Float,
      leftBottomCss: Float,
      rightTopCss: Float,
      rightBottomCss: Float,
    ) {
      runOnUiThread {
        val validLeft = leftTopCss.isFinite() && leftBottomCss.isFinite() && leftBottomCss > leftTopCss && leftBottomCss > 0f
        val validRight = rightTopCss.isFinite() && rightBottomCss.isFinite() && rightBottomCss > rightTopCss && rightBottomCss > 0f
        chatSwipeExclusion = if (validLeft || validRight) {
          ChatSwipeExclusion(
            if (validLeft) leftTopCss else 0f,
            if (validLeft) leftBottomCss else 0f,
            if (validRight) rightTopCss else 0f,
            if (validRight) rightBottomCss else 0f,
          )
        } else {
          null
        }
        applyBackExclusion()
      }
    }

    /** The player's rotate button: hold landscape (either side) or portrait whatever the
     *  rotation lock says, or release back to the sensor when the player is left. */
    @JavascriptInterface
    fun setPlayerOrientation(mode: String) {
      runOnUiThread {
        requestedOrientation = when (mode) {
          "landscape" -> android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
          "portrait" -> android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
          else -> android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
      }
    }

    @JavascriptInterface
    fun setImmersive(immersive: Boolean) {
      runOnUiThread {
        immersiveWanted = immersive
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        if (immersive) {
          // Only meaningful while the bars are hidden: it is what lets a swipe
          // bring them back temporarily instead of permanently.
          controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
          controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
          controller.show(WindowInsetsCompat.Type.systemBars())
          // Reset it. This used to be assigned on BOTH paths, which left the
          // transient behaviour latched on the window for the life of the
          // process: one landscape stream, and every later show of the bars
          // could still come back as a scrim-backed transient overlay rather
          // than bars laid out against our content.
          controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
          // Re-assert the icon colour: showing the bars can drop the appearance
          // flags, and nothing else re-runs enableEdgeToEdge (see onCreate).
          applyBarAppearance()
        }
      }
    }

    /** Keep the screen awake while a stream plays. */
    @JavascriptInterface
    fun setKeepScreenOn(on: Boolean) {
      runOnUiThread { webView?.keepScreenOn = on }
    }

    /**
     * The brightness the player's swipe dial starts from, 0..1: our own
     * override while one is in force, otherwise the phone's own level.
     * Reading the system value needs no permission; only writing it would.
     */
    @JavascriptInterface
    fun getScreenBrightness(): Float {
      val override = brightnessOverride
      if (override >= 0f) return override
      return systemBrightness()
    }

    /**
     * The phone's own level as 0..1. Android 11 alone keeps it as a float
     * beside the old 0..255 number, in the same space as the window override,
     * so there it is read first (later versions stopped writing it, and a row
     * left over from an upgrade would be stale). Some vendors put the old
     * number on a larger scale; a value past 255 is read against the
     * framework's maximum. The answer is always clamped, so the dial never
     * starts past full.
     */
    private fun systemBrightness(): Float {
      if (Build.VERSION.SDK_INT == Build.VERSION_CODES.R) {
        try {
          val level = Settings.System.getFloat(contentResolver, "screen_brightness_float")
          if (level in 0f..1f) return level
        } catch (_: Exception) {
          // Not readable here: use the number below.
        }
      }
      return try {
        val raw = Settings.System.getInt(contentResolver, Settings.System.SCREEN_BRIGHTNESS)
        val scale = if (raw > 255) maxOf(raw, brightnessSettingMaximum()) else 255
        (raw.toFloat() / scale).coerceIn(0f, 1f)
      } catch (_: Exception) {
        0.5f
      }
    }

    /** The framework's top brightness number, 255 when it cannot be read. */
    private fun brightnessSettingMaximum(): Int = try {
      val res = android.content.res.Resources.getSystem()
      val id = res.getIdentifier("config_screenBrightnessSettingMaximum", "integer", "android")
      if (id != 0) res.getInteger(id) else 255
    } catch (_: Exception) {
      255
    }

    /**
     * Brightness for THIS window only, as a window attribute: no permission,
     * no change to the system slider, and it goes away with the window. A
     * negative value hands control back to the system. The floor is not zero
     * on purpose: a screen dialled fully dark cannot be dialled back up.
     */
    @JavascriptInterface
    fun setScreenBrightness(level: Float) {
      val value = if (level < 0f) WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE else level.coerceIn(0.02f, 1f)
      brightnessOverride = value
      runOnUiThread {
        val lp = window.attributes
        lp.screenBrightness = value
        window.attributes = lp
      }
    }

    /**
     * One touch-feedback pulse for the page's haptics (src/mobile/ui/haptics.ts).
     * The WebView's navigator.vibrate needs the VIBRATE permission, which this
     * app does not hold, so it does nothing; the view's own haptic feedback
     * needs no permission and follows the phone's touch-feedback switch. A
     * step is the light tick and a tick the click one notch firmer, both
     * effects that fall back to a plain buzz on phones without fine haptics;
     * commit and destructive use the confirm and reject effects where the
     * phone has them. An unknown kind does nothing.
     */
    @JavascriptInterface
    fun haptic(kind: String) {
      val constant = when (kind) {
        "arm" -> HapticFeedbackConstants.LONG_PRESS
        "tick" -> HapticFeedbackConstants.VIRTUAL_KEY
        "step" -> HapticFeedbackConstants.CONTEXT_CLICK
        "commit" ->
          if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM
          else HapticFeedbackConstants.VIRTUAL_KEY
        "destructive" ->
          if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.REJECT
          else HapticFeedbackConstants.LONG_PRESS
        else -> return
      }
      runOnUiThread { webView?.performHapticFeedback(constant) }
    }

    /** Media-stream volume, 0..1. The dial moves the DEVICE volume: a WebView
     *  ignores the element's own volume property, so this is the only lever. */
    @JavascriptInterface
    fun getMediaVolume(): Float {
      val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return 1f
      val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
      return if (max > 0) am.getStreamVolume(AudioManager.STREAM_MUSIC).toFloat() / max else 1f
    }

    @JavascriptInterface
    fun setMediaVolume(level: Float) {
      val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
      val max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
      if (max <= 0) return
      try {
        // No UI flag: the page draws its own indicator, and the system's
        // volume panel over the video is exactly the chrome the dial avoids.
        am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(level.coerceIn(0f, 1f) * max), 0)
      } catch (_: SecurityException) {
        /* Do Not Disturb can veto volume changes; the dial simply does nothing */
      }
    }

    /** The page's refresh-rate request (60 while a stream plays, 0 to release).
     *  Battery Saver can hold 60 over it; see applyRefreshRate. */
    @JavascriptInterface
    fun setPreferredRefreshRate(fps: Float) {
      webRefreshFps = fps
      applyRefreshRate()
    }

    /** System Battery Saver, for the page's boot read; flips arrive as sn:low-power.
     *  A read that finds a flip the receiver missed (the process was cached)
     *  takes it, so the window's rate follows too. */
    @JavascriptInterface
    fun isPowerSaveMode(): Boolean {
      val on = (getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isPowerSaveMode == true
      if (on != powerSave) {
        powerSave = on
        applyRefreshRate()
      }
      return on
    }

    /** Mark whether leaving the app should enter system picture-in-picture.
     *  Pushes params too, since that is what carries autoEnterEnabled. */
    @JavascriptInterface
    fun setPipEligible(eligible: Boolean) {
      pipEligible = eligible
      refreshPipParams()
    }

    /**
     * Whether we are in the PiP window, readable SYNCHRONOUSLY.
     *
     * The `sn:pip` event and the `dataset.snPip` mirror both ride an async
     * evaluateJavascript, which races the WebView's own visibilitychange. The
     * lifecycle handler has to tell real backgrounding from PiP and must not
     * depend on winning that race, so it reads the activity directly.
     */
    @JavascriptInterface
    fun isInPip(): Boolean = isInPictureInPictureMode

    /** True once if the PiP window was closed rather than expanded. Reading it
     *  clears it, so the stream is only torn down for the dismissal it belongs
     *  to and not again on every later resume. */
    @JavascriptInterface
    fun consumePipClosed(): Boolean {
      val was = pipClosedPending
      pipClosedPending = false
      return was
    }

    /** The video's rect in DEVICE pixels, relative to the WebView. */
    @JavascriptInterface
    fun setPipSourceRect(l: Int, t: Int, r: Int, b: Int) {
      runOnUiThread {
        val off = IntArray(2)
        webView?.getLocationInWindow(off)
        pipSourceRect = Rect(l + off[0], t + off[1], r + off[0], b + off[1])
        try {
          setPictureInPictureParams(buildPipParams())
        } catch (_: Exception) {
          /* PiP unavailable on this device/config */
        }
      }
    }

    /** The PiP window's shape: true for a tall picture (9:16), false for 16:9. */
    @JavascriptInterface
    fun setPipTall(tall: Boolean) {
      if (pipTall == tall) return
      pipTall = tall
      refreshPipParams()
    }

    /** Flip the PiP mute action's icon to match the player. */
    @JavascriptInterface
    fun setPipMuted(muted: Boolean) {
      pipMuted = muted
      refreshPipParams()
    }

    /** Hand text (a stream link) to the system share sheet. */
    @JavascriptInterface
    fun share(text: String, subject: String) {
      runOnUiThread {
        try {
          val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, text)
            if (subject.isNotEmpty()) putExtra(Intent.EXTRA_SUBJECT, subject)
          }
          startActivity(Intent.createChooser(send, null))
        } catch (_: Exception) {
          /* no share target available */
        }
      }
    }

    /** Enter system picture-in-picture on demand.
     *
     *  No UI calls this any more, and that is deliberate: the activity IS the
     *  PiP window, so entering it from a button necessarily takes StreamNook off
     *  screen, which reads as the app closing. In-app shrinking is the web
     *  layer's mini player; system PiP is what LEAVING the app does. Kept for
     *  the bridge surface and for anything that genuinely wants to hand off. */
    @JavascriptInterface
    fun enterPip() {
      runOnUiThread {
        if (!isInPictureInPictureMode) {
          try {
            enterPictureInPictureMode(buildPipParams())
          } catch (_: Exception) {
            /* PiP unavailable on this device/config */
          }
        }
      }
    }

    // ---- Notifications ---------------------------------------------------
    //
    // The in-app permission prompt can reach a dead end: once Android decides
    // the user has permanently declined, requesting again returns denied
    // without showing anything. A category can also be silenced in system
    // settings while the app-level permission is still granted. Neither state
    // is visible to the plugin's is_permission_granted, so the panel needs to
    // read both and be able to open the one screen that can undo them.

    /** App-level switch, separate from the runtime permission. */
    @JavascriptInterface
    fun areNotificationsEnabled(): Boolean =
      NotificationManagerCompat.from(this@MainActivity).areNotificationsEnabled()

    /**
     * OS importance for a single channel: 0 is IMPORTANCE_NONE, meaning the
     * user silenced that category. -1 when the channel does not exist yet.
     */
    @JavascriptInterface
    fun channelImportance(id: String): Int {
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      return nm.getNotificationChannel(id)?.importance ?: -1
    }

    /**
     * True while Android would still show a rationale, i.e. the user has
     * declined but not permanently. Once this is false and the permission is
     * still missing, an in-app request is a silent no-op and system settings is
     * the only way back.
     */
    @JavascriptInterface
    fun shouldShowNotificationRationale(): Boolean {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return false
      return shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)
    }

    /** The per-app notification screen: the only exit from a blocked state. */
    @JavascriptInterface
    fun openNotificationSettings() {
      runOnUiThread {
        try {
          startActivity(
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
              .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
          )
        } catch (_: Exception) {
          /* OEM without the standard screen */
        }
      }
    }

    /** Straight to one category, for fixing a single silenced channel. */
    @JavascriptInterface
    fun openChannelSettings(id: String) {
      runOnUiThread {
        try {
          startActivity(
            Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
              .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
              .putExtra(Settings.EXTRA_CHANNEL_ID, id)
          )
        } catch (_: Exception) {
          openNotificationSettings()
        }
      }
    }

    // ---- Background delivery ---------------------------------------------
    //
    // This is not a nicety. In the Rare and Restricted standby buckets Android
    // withholds network from jobs entirely, and Restricted is one batched run
    // per day, so an app the user opens infrequently simply stops delivering.
    // Being on the battery-optimisation allowlist exempts an app from Doze AND
    // from standby-bucket restrictions, so this toggle is what decides whether
    // background notifications work at all.

    @JavascriptInterface
    fun isIgnoringBatteryOptimizations(): Boolean {
      val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
      return pm.isIgnoringBatteryOptimizations(packageName)
    }

    @JavascriptInterface
    fun requestIgnoreBatteryOptimizations() {
      runOnUiThread {
        try {
          startActivity(
            Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
              .setData(Uri.parse("package:$packageName"))
          )
        } catch (_: Exception) {
          // Some OEMs refuse the direct request. The list screen needs no
          // permission and always exists.
          try {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
          } catch (_: Exception) {
            /* nothing sensible left to open */
          }
        }
      }
    }

    @JavascriptInterface
    fun scheduleBackgroundChecks(intervalMinutes: Int) {
      NotifyScheduler.schedule(this@MainActivity, intervalMinutes.toLong())
    }

    @JavascriptInterface
    fun cancelBackgroundChecks() {
      NotifyScheduler.cancel(this@MainActivity)
    }

    /** One immediate poll, fired when the app returns to the foreground. */
    @JavascriptInterface
    fun runNotifyCheckNow() {
      NotifyScheduler.runOnce(this@MainActivity)
    }

    /** Triggers an asynchronous Home Screen widget snapshot & art refresh. */
    @JavascriptInterface
    fun refreshWidgets() {
      app.streamnook.widgets.WidgetRefreshWorker.enqueueImmediate(this@MainActivity)
    }

    /**
     * Channel login from a tapped notification, or "" if there is none.
     *
     * Reading it clears it and its time, the same contract as consumePipClosed.
     * The page itself now takes taps through consumePendingTap and the
     * consumePending*If calls below; this one stays for any older caller.
     */
    @JavascriptInterface
    fun consumePendingChannel(): String = synchronized(tapLock) {
      val channel = pendingChannel
      pendingChannel = null
      pendingChannelAt = 0L
      channel ?: ""
    }

    /** Message id from a tapped mention notification, or "". Reading clears
     *  it and its time, like consumePendingChannel. */
    @JavascriptInterface
    fun consumePendingMention(): String = synchronized(tapLock) {
      val id = pendingMention
      pendingMention = null
      pendingMentionAt = 0L
      id ?: ""
    }

    /** Conversation key from a tapped whisper notification, or "". Reading
     *  clears it and its time, like consumePendingChannel. */
    @JavascriptInterface
    fun consumePendingWhisper(): String = synchronized(tapLock) {
      val key = pendingWhisper
      pendingWhisper = null
      pendingWhisperAt = 0L
      key ?: ""
    }

    /**
     * The newest stashed notification tap, as
     * `{"kind":"whisper"|"mention"|"channel","value":...,"at":<ms on the boot clock>}`,
     * or "" when there is none. Every stash is cleared: the shell opens one tap
     * on mount, the newest, and an older one must not open over it later. The
     * shell drains this on mount, which covers the cold case: the tap launches
     * the activity and the WebView only exists a good while later.
     */
    @JavascriptInterface
    fun consumePendingTap(): String = synchronized(tapLock) {
      val taps = listOf(
        Triple("whisper", pendingWhisper, pendingWhisperAt),
        Triple("mention", pendingMention, pendingMentionAt),
        Triple("channel", pendingChannel, pendingChannelAt),
      ).filter { !it.second.isNullOrEmpty() }
      // Equal times keep the first in this order: a whisper, a mention, then a
      // channel, the order the shell always preferred.
      val newest = taps.maxByOrNull { it.third }
      clearTapsLocked()
      if (newest == null) {
        ""
      } else {
        JSONObject()
          .put("kind", newest.first)
          .put("value", newest.second)
          .put("at", newest.third)
          .toString()
      }
    }

    /**
     * Clears the channel tap only while it is still the one stashed at `at` (the
     * time the warm hand-over carried) and says whether it did. A tap the mount
     * already took, or a newer one stashed since, is left alone, so a late
     * hand-over opens nothing twice. `at` arrives as a JavaScript number.
     */
    @JavascriptInterface
    fun consumePendingChannelIf(at: Double): Boolean = synchronized(tapLock) {
      if (pendingChannel != null && pendingChannelAt.toDouble() == at) {
        pendingChannel = null
        pendingChannelAt = 0L
        true
      } else {
        false
      }
    }

    /** consumePendingChannelIf for the mention tap. */
    @JavascriptInterface
    fun consumePendingMentionIf(at: Double): Boolean = synchronized(tapLock) {
      if (pendingMention != null && pendingMentionAt.toDouble() == at) {
        pendingMention = null
        pendingMentionAt = 0L
        true
      } else {
        false
      }
    }

    /** consumePendingChannelIf for the whisper tap. */
    @JavascriptInterface
    fun consumePendingWhisperIf(at: Double): Boolean = synchronized(tapLock) {
      if (pendingWhisper != null && pendingWhisperAt.toDouble() == at) {
        pendingWhisper = null
        pendingWhisperAt = 0L
        true
      } else {
        false
      }
    }

    /** Now on the boot clock, in ms: the clock links and taps are stamped on. */
    @JavascriptInterface
    fun bootNowMs(): Long = SystemClock.elapsedRealtime()

    /** Whether the PiP window was just dismissed and the shell has not handled
     *  it yet. Unlike consumePipClosed it clears nothing. */
    @JavascriptInterface
    fun isPipClosing(): Boolean = pipClosedPending
  }

  /**
   * Whether Android handed this intent over as a link: a VIEW (or ChromeOS's
   * VIEW) with data, the intents the deep-link plugin forwards. Every one is
   * stamped; a stamp on an intent nobody forwards is never read.
   */
  private fun isForwardedLink(intent: Intent?): Boolean =
    intent != null &&
      (intent.action == Intent.ACTION_VIEW || intent.action == "org.chromium.arc.intent.action.VIEW") &&
      intent.data != null

  /**
   * Non-channel twitch.tv URLs (clips, VODs, directory, drops) or phone-unsupported
   * streamnook.app/w/youtube|tiktok links cannot be watched in the Android app.
   * Hand them directly to an external browser (excluding StreamNook to prevent a
   * loop) instead of silently opening Home (SN-872).
   */
  private fun isUnsupportedWebLink(uri: Uri?): Boolean {
    if (uri == null) return false
    val scheme = uri.scheme?.lowercase() ?: return false
    if (scheme != "http" && scheme != "https") return false
    val host = uri.host?.lowercase() ?: return false
    val segments = uri.pathSegments?.filter { it.isNotBlank() } ?: emptyList()
    if (host == "twitch.tv" || host == "www.twitch.tv" || host == "m.twitch.tv") {
      if (segments.size != 1) return true
      val seg = segments[0].lowercase()
      return seg in setOf(
        "directory", "videos", "clips", "settings", "downloads", "login", "signup",
        "subscriptions", "drops", "inventory", "u", "popout", "search", "following",
        "jobs", "p", "turbo", "prime", "wallet", "team", "store", "friends",
        "messages", "moderator", "broadcast", "embed", "activate", "products",
        "bits", "subs",
      )
    }
    if (host == "streamnook.app" || host == "www.streamnook.app") {
      if (segments.size >= 2 && segments[0].equals("w", ignoreCase = true)) {
        val provider = segments[1].lowercase()
        if (provider == "youtube" || provider == "tiktok") return true
      }
    }
    return false
  }

  private fun bounceToExternalBrowser(uri: Uri): Boolean {
    try {
      val probe = Intent(Intent.ACTION_VIEW, uri).apply { addCategory(Intent.CATEGORY_BROWSABLE) }
      val candidates = packageManager.queryIntentActivities(probe, 0)
        .filter { it.activityInfo?.packageName != packageName }
      val target = candidates.firstOrNull()?.activityInfo ?: return false
      val out = Intent(Intent.ACTION_VIEW, uri).apply {
        addCategory(Intent.CATEGORY_BROWSABLE)
        setClassName(target.packageName, target.name)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      startActivity(out)
      return true
    } catch (_: Throwable) {
      return false
    }
  }

  /**
   * A copy of a link intent whose URL carries the moment Android delivered it,
   * as a `#sn-at=<ms on the boot clock>` fragment. The deep-link plugin forwards
   * the URL it is handed, and Rust reads the time off and strips it before
   * routing (services/inbound_link.rs), so the page can order the link against
   * a notification tap by when each really happened. setDataAndType keeps the
   * intent's type, which setData alone would clear.
   */
  private fun stampedLink(link: Intent): Intent {
    val data = link.data ?: return link
    val at = SystemClock.elapsedRealtime()
    android.util.Log.i("SNLink", "link at $at")
    return Intent(link).apply {
      setDataAndType(data.buildUpon().encodedFragment("sn-at=$at").build(), link.type)
    }
  }

  /**
   * A link or a notification tap on a warm app arrives here rather than through
   * onCreate.
   *
   * `super` is not optional: WryActivity forwards to `Rust.onNewIntent` and
   * TauriActivity forwards to `PluginManager`, which is how the deep-link plugin
   * sees `streamnook://` links. A link is stamped and handed to setIntent BEFORE
   * `super`, so the plugin forwards the stamped URL, and getIntent() is the
   * newest link, which the plugin reads again when it loads after a relaunch.
   */
  override fun onNewIntent(intent: Intent) {
    if (isForwardedLink(intent)) {
      val data = intent.data
      if (isUnsupportedWebLink(data) && data != null && bounceToExternalBrowser(data)) {
        return
      }
      val stamped = stampedLink(intent)
      setIntent(stamped)
      super.onNewIntent(stamped)
      return
    }
    super.onNewIntent(intent)
    // Each tap is stashed with its own time, so the page can tell it from an
    // older or newer link, and the hand-over below carries that time.
    // A mention opens that mention (its chat and the message), not a stream.
    val mention = intent.getStringExtra(MentionNotifier.EXTRA_MENTION)
    if (!mention.isNullOrEmpty()) {
      val at = SystemClock.elapsedRealtime()
      synchronized(tapLock) {
        pendingMention = mention
        pendingMentionAt = at
      }
      runOnUiThread {
        webView?.evaluateJavascript(
          "window.__SN_OPEN_MENTION__ && window.__SN_OPEN_MENTION__(${JSONObject.quote(mention)}, $at)",
          null,
        )
      }
      return
    }
    // A whisper opens its conversation.
    val whisper = intent.getStringExtra(WhisperNotifier.EXTRA_WHISPER)
    if (!whisper.isNullOrEmpty()) {
      val at = SystemClock.elapsedRealtime()
      synchronized(tapLock) {
        pendingWhisper = whisper
        pendingWhisperAt = at
      }
      runOnUiThread {
        webView?.evaluateJavascript(
          "window.__SN_OPEN_WHISPER__ && window.__SN_OPEN_WHISPER__(${JSONObject.quote(whisper)}, $at)",
          null,
        )
      }
      return
    }
    val channel = intent.getStringExtra(NotifyWorker.EXTRA_CHANNEL) ?: return
    if (channel.isEmpty()) return
    val at = SystemClock.elapsedRealtime()
    synchronized(tapLock) {
      pendingChannel = channel
      pendingChannelAt = at
    }
    // The shell is already up in this path, so hand it over rather than waiting
    // for something to drain it. The stash stays the fallback if no handler is
    // registered yet; the handler clears it only while it is still this tap.
    runOnUiThread {
      webView?.evaluateJavascript(
        "window.__SN_OPEN_CHANNEL__ && window.__SN_OPEN_CHANNEL__(${JSONObject.quote(channel)}, $at)",
        null,
      )
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // Explicit styles, NOT the bare `enableEdgeToEdge()` default.
    //
    // The default is SystemBarStyle.auto, whose detector reads the PHONE's
    // night-mode setting and sets the bar icon colour from it. StreamNook's
    // chrome does not track the system setting - it tracks the chosen theme -
    // so on a phone in light mode that painted a black clock and a black
    // battery icon over StreamNook's dark background, unreadable. `dark` here
    // names the BACKGROUND being drawn behind the bars, so it means light icons.
    //
    // This is only the seed for the frames before a palette loads; the shell
    // corrects it per theme through the setBarsLightContent bridge. It matters
    // because nothing re-runs this: configChanges covers orientation, uiMode,
    // density and screen size, so the activity is never recreated.
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
    )
    // Recreated from recents, or with saved state after the process died:
    // Android hands back the ORIGINAL intent, a link or a notification tap the
    // person already saw. Blank it before `super` (the deep-link plugin reads
    // getIntent() when it loads) and stash no tap below. Otherwise a link is
    // stamped with the moment it arrived, before the plugin can see it.
    val restored = savedInstanceState != null ||
      ((intent?.flags ?: 0) and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0
    if (restored) {
      setIntent(Intent(intent).apply { data = null; removeExtra(NotifyWorker.EXTRA_CHANNEL); removeExtra(MentionNotifier.EXTRA_MENTION); removeExtra(WhisperNotifier.EXTRA_WHISPER) })
    } else if (isForwardedLink(intent)) {
      val data = intent?.data
      if (isUnsupportedWebLink(data) && data != null && bounceToExternalBrowser(data)) {
        setIntent(Intent(intent).apply { setData(null) })
        if (isTaskRoot) finish()
      } else {
        val stamped = stampedLink(intent)
        setIntent(stamped)
      }
    }
    super.onCreate(savedInstanceState)

    // Google Cast. Brings the SDK up (or reports it unavailable: no Play
    // services) and picks up a session it resumes from a previous launch.
    CastRemote.init(this)
    // TV screen mode: watch for a mirrored display that takes a presentation.
    TvScreen.init(this)

    // Cold start from a notification tap. Stashed, with its time, for the shell
    // to take once it mounts; there is no WebView to talk to at this point. A
    // restored activity stashes nothing: that tap was already handled. This
    // activity now owns the stashes (see onDestroy).
    val coldAt = SystemClock.elapsedRealtime()
    synchronized(tapLock) {
      owner = this
      if (!restored) {
        intent?.getStringExtra(NotifyWorker.EXTRA_CHANNEL)?.takeIf { it.isNotEmpty() }?.let {
          pendingChannel = it
          pendingChannelAt = coldAt
        }
        intent?.getStringExtra(MentionNotifier.EXTRA_MENTION)?.takeIf { it.isNotEmpty() }?.let {
          pendingMention = it
          pendingMentionAt = coldAt
        }
        intent?.getStringExtra(WhisperNotifier.EXTRA_WHISPER)?.takeIf { it.isNotEmpty() }?.let {
          pendingWhisper = it
          pendingWhisperAt = coldAt
        }
      }
    }

    // Push token, fetched once per launch so `push_register` always has the
    // current one on disk (onNewToken only fires on rotation). Guarded: on a
    // device without Play services, or a build without google-services.json,
    // this throws and push simply stays dormant behind the poll lane.
    try {
      com.google.firebase.messaging.FirebaseMessaging.getInstance().token
        .addOnSuccessListener { token -> SNMessagingService.writeToken(this, token) }
    } catch (e: Throwable) {
      android.util.Log.i(NotifyRenderer.TAG, "push unavailable: ${e.message}")
    }

    // targetSdk is 36, so the export flag is mandatory. NOT_EXPORTED keeps the
    // mute intent reachable only by our own PendingIntent.
    ContextCompat.registerReceiver(
      this,
      muteReceiver,
      IntentFilter(ACTION_PIP_MUTE),
      ContextCompat.RECEIVER_NOT_EXPORTED,
    )

    // Android back: ask the web shell first (sheets, drill stacks, the watch
    // layer). Unconsumed presses background the task instead of killing the
    // session. TauriActivity sets handleBackNavigation=false, so without this
    // callback a back press would finish the activity.
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val wv = webView
        if (wv == null) {
          moveTaskToBack(true)
          return
        }
        wv.evaluateJavascript("window.__SN_BACK__ ? window.__SN_BACK__() : false") { result ->
          if (result != "true") moveTaskToBack(true)
        }
      }
    })
  }

  // Home/recents while a stream plays: keep it playing in a system PiP window.
  // On API 31+ autoEnterEnabled has usually already done this, hence the
  // isInPictureInPictureMode guard; this remains the path on 26..30.
  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    if (pipEligible && !isInPictureInPictureMode) {
      try {
        enterPictureInPictureMode(buildPipParams())
      } catch (_: Exception) {
        /* PiP unavailable on this device/config */
      }
    }
  }

  /**
   * Entering PiP moves the activity to PAUSED, and `WryActivity.onPause()`
   * pauses the WebView along with it. In PiP that is wrong: the window is still
   * on screen. A paused WebView stops drawing and stops media, so the PiP window
   * freezes on whatever was last rendered - the tab you happened to be on, not
   * the player - and playback dies with it.
   *
   * Undo it while pipped. `onPause` and `onPictureInPictureModeChanged` are not
   * ordered against each other across OEMs and API levels, so both sites do it;
   * `WebView.onResume()` is idempotent.
   */
  override fun onResume() {
    super.onResume()
    LauncherActivity.syncRecentsVisibility(this, isInPictureInPictureMode)
  }

  override fun onPause() {
    super.onPause()
    if (isInPictureInPictureMode) webView?.onResume()
    // Same trick, second reason. `WryActivity.onPause` calls `mWebView.onPause()`,
    // which suspends the WebView's media along with its rendering - that is
    // precisely why locking the phone killed the audio. While the media service
    // is foregrounded we undo it, so the <video> keeps decoding audio with the
    // screen off. `WebView.onResume()` is idempotent, so overlapping with the
    // PiP case above is harmless.
    // Check both isRunning and wanted: startForegroundService is asynchronous,
    // so locking the phone right after playback starts can hit onPause before
    // MediaPlaybackService.onStartCommand sets isRunning = true (SN-853).
    if (MediaPlaybackService.isRunning || MediaPlaybackService.wanted) webView?.onResume()
  }

  override fun onPictureInPictureModeChanged(
    isInPictureInPictureMode: Boolean,
    newConfig: android.content.res.Configuration,
  ) {
    super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
    // See onPause: keep the WebView live so the window keeps drawing and playing.
    if (isInPictureInPictureMode) webView?.onResume()
    // A window's brightness applies to the whole display while the window is
    // on screen, and the PiP window stays on screen over other apps: drop a
    // dialed level at once. brightnessOverride keeps the level, so the web
    // shell can set it aside and bring it back when the stream returns full
    // screen.
    if (isInPictureInPictureMode && brightnessOverride >= 0f) {
      val lp = window.attributes
      lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
      window.attributes = lp
    }
    // A PiP window has no system bars, so coming back out re-lays them out
    // without carrying the appearance flags over. Nothing else restores them.
    if (!isInPictureInPictureMode) applyBarAppearance()
    // Leaving PiP happens two ways and they mean opposite things:
    //   expand  -> the activity comes to the foreground (STARTED / RESUMED)
    //   close X -> the window is dismissed and the activity is on its way to
    //              stopped, so the lifecycle is still at CREATED here.
    // Dismissing the window ends the stream, unless Background play is on, in
    // which case the web shell keeps its audio going (it decides; see
    // keepsAudioAfterPip). Closing PiP does NOT finish the activity on this
    // device (verified: the process and the ActivityRecord both survive), so
    // without this the stream stays loaded and reappears on the next open.
    val closing = !isInPictureInPictureMode && lifecycle.currentState == Lifecycle.State.CREATED
    // Braces: the activity is stopping, so the scripts below may not get to
    // run. This flag is read synchronously on the way back in and cannot be
    // lost. It is set before sn:pip goes out, so the page can already tell a
    // dismissal from an expand when it hears sn:pip (isPipClosing).
    if (closing) pipClosedPending = true

    // Tell the web shell so it strips down to the bare player while pipped.
    val flag = if (isInPictureInPictureMode) "true" else "false"
    webView?.evaluateJavascript(
      "(function(){document.documentElement.dataset.snPip='" + flag +
        "';window.dispatchEvent(new CustomEvent('sn:pip',{detail:" + flag + "}));})()",
      null,
    )

    if (closing) {
      // Belt: tell the shell now, so it can stop or carry on at once.
      webView?.evaluateJavascript(
        "window.dispatchEvent(new CustomEvent('sn:pip-closed'))",
        null,
      )
    }

    LauncherActivity.syncRecentsVisibility(this, isInPictureInPictureMode)
  }

  /**
   * The activity is never recreated - configChanges covers orientation, uiMode,
   * density, locale and screen size - so a rotation, a fold, or the system
   * flipping to light mode arrives here instead of through a fresh onCreate.
   *
   * Re-assert the bar appearance, because the platform is free to re-resolve
   * the theme's own light/dark attributes on a uiMode change and ours is
   * derived from the StreamNook palette, not from the configuration.
   */
  /** Android can put the bars back when focus moves (the other screen, the
   *  keyboard, the shade), and the web side only speaks up when its answer
   *  changes. So hide them again on the way back. */
  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus && immersiveWanted) {
      WindowCompat.getInsetsController(window, window.decorView)
        .hide(WindowInsetsCompat.Type.systemBars())
    }
  }

  override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
    super.onConfigurationChanged(newConfig)
    applyBarAppearance()
    // Moved to the other screen of a dual-screen handheld: the stream's screen
    // is now the one this app just left.
    TvScreen.refresh()
    if (pipEligible) refreshPipParams()
  }

  /**
   * Foldable posture -> CSS variables.
   *
   * A Z Fold unfolds with the hinge running VERTICALLY down the middle, so the
   * centre of the viewport is the one place content must not sit. Publishing the
   * fold's position lets the shell align a two-pane split TO the seam and keep
   * centred overlays off it.
   *
   * WindowManager rather than CSS on purpose: the Viewport Segments API
   * (`env(viewport-segment-*)`, `@media (horizontal-viewport-segments: 2)`) is
   * still experimental and origin-trial gated, so it cannot be relied on in a
   * WebView.
   */
  private fun observeFoldPosture(webView: WebView) {
    val density = resources.displayMetrics.density
    lifecycleScope.launch {
      lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
        WindowInfoTracker.getOrCreate(this@MainActivity)
          .windowLayoutInfo(this@MainActivity)
          .collect { layoutInfo ->
            val fold = layoutInfo.displayFeatures
              .filterIsInstance<FoldingFeature>()
              .firstOrNull()
            val js = if (fold == null) {
              "(function(){var d=document.documentElement,s=d.style;" +
                "d.dataset.snFold='none';" +
                "s.removeProperty('--sn-fold-x');s.removeProperty('--sn-fold-w');" +
                "window.dispatchEvent(new CustomEvent('sn:fold',{detail:null}));})()"
            } else {
              val b = fold.bounds
              fun dp(v: Int): Int = (v / density).toInt()
              // VERTICAL orientation means the hinge line itself runs top to
              // bottom, i.e. it splits the screen left/right. That is the Z Fold
              // book posture and the case a two-pane split should align to.
              val vertical = fold.orientation == FoldingFeature.Orientation.VERTICAL
              val posture = if (fold.state == FoldingFeature.State.HALF_OPENED) "half" else "flat"
              val json = JSONObject()
                .put("vertical", vertical)
                .put("posture", posture)
                .put("x", dp(b.left))
                .put("width", dp(b.width()))
                .put("y", dp(b.top))
                .put("height", dp(b.height()))
                .toString()
              "(function(){var d=document.documentElement,s=d.style;" +
                "d.dataset.snFold='" + (if (vertical) "vertical" else "horizontal") + "';" +
                "d.dataset.snFoldPosture='" + posture + "';" +
                "s.setProperty('--sn-fold-x','${dp(b.left)}px');" +
                "s.setProperty('--sn-fold-w','${dp(b.width())}px');" +
                "window.dispatchEvent(new CustomEvent('sn:fold',{detail:" + json + "}));})()"
            }
            webView.post { webView.evaluateJavascript(js, null) }
          }
      }
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    this.webView = webView
    webView.addJavascriptInterface(InsetsBridge(), "SNInsets")
    observeFoldPosture(webView)
    observeDisplayMode(webView)
    observeScreenState(webView)
    observePowerSave(webView)

    // Transport controls (lock screen, shade, headset button, audio-focus loss)
    // arrive on a binder thread inside the service. Hand them to the web layer,
    // which owns the <video> and will report the resulting state back.
    MediaPlaybackService.commandSink = { cmd ->
      webView.post {
        webView.evaluateJavascript(
          "window.dispatchEvent(new CustomEvent('sn:media-cmd',{detail:'" + cmd + "'}))",
          null,
        )
      }
    }

    // Native inset bridge: Android WebView's env(safe-area-inset-*) is
    // unreliable under edge-to-edge (0 for the top without a display cutout,
    // 0 for the bottom with button navigation), so real WindowInsets are
    // pushed into CSS variables the mobile shell reads. IME height rides the
    // same channel for the chat input.
    val density = resources.displayMetrics.density
    ViewCompat.setOnApplyWindowInsetsListener(webView) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      // Gesture insets, which are NOT the system bars and are what the floating
      // mini player has to stay clear of.
      //
      // mandatorySystemGestures = the home / quick-switch strips (top and
      // bottom). An app CANNOT opt out of those the way it can opt out of back,
      // so the only workable answer is to keep draggable UI out of them -
      // otherwise a swipe meant for the system gets eaten by the mini player, or
      // the reverse.
      //
      // systemGestures additionally covers the left and right BACK strips. Those
      // an app may claim via setSystemGestureExclusionRects, but simply staying
      // clear of them is cheaper and cannot be silently ignored by the system.
      val gest = insets.getInsets(WindowInsetsCompat.Type.systemGestures())
      val mand = insets.getInsets(WindowInsetsCompat.Type.mandatorySystemGestures())
      gestureLeftPx = gest.left
      gestureRightPx = gest.right
      applyBackExclusion()
      fun px(v: Int): Int = (v / density).toInt()
      val kb = maxOf(0, px(ime.bottom) - px(bars.bottom))
      val topInset = px(bars.top)
      val rightInset = px(bars.right)
      val bottomInset = px(bars.bottom)
      val leftInset = px(bars.left)
      val gestLeft = px(gest.left)
      val gestRight = px(gest.right)
      val mandTop = px(mand.top)
      val mandBottom = px(mand.bottom)
      val nextJson = JSONObject()
        .put("top", topInset)
        .put("right", rightInset)
        .put("bottom", bottomInset)
        .put("left", leftInset)
        .put("kb", kb)
        .put("gestureLeft", gestLeft)
        .put("gestureRight", gestRight)
        .put("gestureTop", mandTop)
        .put("gestureBottom", mandBottom)
        .toString()
      insetsJson = nextJson
      if (nextJson != lastPushedInsetsJson) {
        lastPushedInsetsJson = nextJson
        val js = "(function(){var d=document.documentElement,s=d.style;" +
          "s.setProperty('--sn-inset-t','${topInset}px');" +
          "s.setProperty('--sn-inset-r','${rightInset}px');" +
          "s.setProperty('--sn-inset-b','${bottomInset}px');" +
          "s.setProperty('--sn-kb','${kb}px');" +
          "s.setProperty('--sn-inset-l','${leftInset}px');" +
          "s.setProperty('--sn-gesture-l','${gestLeft}px');" +
          "s.setProperty('--sn-gesture-r','${gestRight}px');" +
          "s.setProperty('--sn-gesture-t','${mandTop}px');" +
          "s.setProperty('--sn-gesture-b','${mandBottom}px');" +
          "d.dataset.snNativeInsets='true';})()"
        view.post { (view as WebView).evaluateJavascript(js, null) }
      }
      insets
    }
    ViewCompat.requestApplyInsets(webView)
    // The claimed edge follows the WebView's size (a turn, a fold).
    webView.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ -> applyBackExclusion() }
  }

  /** Claims the whole side edge the page asked for from the Back gesture, as
   *  wide as that edge's gesture strip (at least 24 dp), or hands it back.
   *  Android lifts its 200 dp cap while the bars are hidden with transient
   *  swipe, which is the landscape player's state. */
  private fun applyBackExclusion() {
    val view = webView ?: return
    if (view.width == 0 || view.height == 0) {
      if (lastExclusionRects?.isNotEmpty() == true) {
        lastExclusionRects = emptyList()
        ViewCompat.setSystemGestureExclusionRects(view, emptyList())
      }
      return
    }
    val density = resources.displayMetrics.density
    val minWide = (24 * density).toInt()
    val rects = mutableListOf<Rect>()
    val side = backExclusionSide
    if (side == "left") {
      val wide = maxOf(gestureLeftPx, minWide)
      rects.add(Rect(0, 0, wide, view.height))
    } else if (side == "right") {
      val wide = maxOf(gestureRightPx, minWide)
      rects.add(Rect(view.width - wide, 0, view.width, view.height))
    }
    val chat = chatSwipeExclusion
    if (chat != null) {
      val maxBandPx = (200 * density).toInt()
      fun addChatSide(left: Boolean, topCss: Float, bottomCss: Float) {
        if (left && side == "left") return
        if (!left && side == "right") return
        if (!topCss.isFinite() || !bottomCss.isFinite() || bottomCss <= topCss) return
        val rawTop = (topCss * density).toInt().coerceIn(0, view.height)
        val rawBottom = (bottomCss * density).toInt().coerceIn(0, view.height)
        if (rawBottom <= rawTop) return
        val top = maxOf(rawTop, rawBottom - maxBandPx)
        val wide = maxOf(if (left) gestureLeftPx else gestureRightPx, minWide)
        rects.add(if (left) Rect(0, top, wide, rawBottom) else Rect(view.width - wide, top, view.width, rawBottom))
      }
      addChatSide(true, chat.leftTopCss, chat.leftBottomCss)
      addChatSide(false, chat.rightTopCss, chat.rightBottomCss)
    }
    if (rects == lastExclusionRects) return
    lastExclusionRects = rects.toList()
    ViewCompat.setSystemGestureExclusionRects(view, rects)
  }

  /**
   * Tell the WebView when the display MODE changes.
   *
   * This phone has a 1440x3168 panel that can run at either 1440x3168 or
   * 1080x2376, switchable from Settings and by the OS itself. The video resolver
   * caps quality to the screen's short edge, so a stale value is the difference
   * between a soft picture on a QHD screen and burning decode power on pixels an
   * FHD screen throws away.
   *
   * A `resize` in the WebView is NOT a usable signal here: both modes are 360
   * CSS px wide, so a resolution switch changes devicePixelRatio (3 -> 4) while
   * innerWidth/innerHeight stay put, and no resize fires. Hence a real
   * DisplayListener.
   */
  /**
   * Tell the web layer when the SCREEN goes off, as opposed to the app merely
   * being backgrounded. They are very different signals and only this one
   * requires action.
   *
   * Screen-off destroys the activity's window surface. Chromium then has a
   * WebContents with a video track and nowhere to render it, and tears the media
   * pipeline down - the audio player disappears from `dumpsys audio` entirely
   * rather than pausing. Dropping to an audio-only rendition is what survives
   * that, because there is no video left to render.
   *
   * ACTION_SCREEN_ON/OFF can only be registered at RUNTIME; a manifest receiver
   * is silently ignored for these, which is a well-known way to lose an hour.
   */
  private fun observeScreenState(webView: WebView) {
    screenReceiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        val event = when (intent?.action) {
          Intent.ACTION_SCREEN_OFF -> "sn:screen-off"
          Intent.ACTION_SCREEN_ON -> "sn:screen-on"
          else -> return
        }
        webView.post {
          webView.evaluateJavascript("window.dispatchEvent(new Event('$event'))", null)
        }
      }
    }
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_SCREEN_ON)
    }
    // System broadcasts, so NOT_EXPORTED is both correct and required at
    // targetSdk 34+.
    ContextCompat.registerReceiver(this, screenReceiver, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
  }

  /**
   * System Battery Saver -> the page (sn:low-power) and the window (60 Hz).
   * Runtime-registered like the screen receiver; NOT_EXPORTED. The page also
   * reads isPowerSaveMode() on boot and on every return to the foreground.
   */
  private fun observePowerSave(webView: WebView) {
    val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
    powerSave = pm.isPowerSaveMode
    applyRefreshRate()
    powerSaveReceiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        val on = pm.isPowerSaveMode
        if (on == powerSave) return
        powerSave = on
        applyRefreshRate()
        webView.post {
          webView.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('sn:low-power',{detail:$on}))",
            null,
          )
        }
      }
    }
    ContextCompat.registerReceiver(
      this,
      powerSaveReceiver,
      IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED),
      ContextCompat.RECEIVER_NOT_EXPORTED,
    )
  }

  private fun observeDisplayMode(webView: WebView) {
    val dm = getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager ?: return
    fun ourDisplay() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) display else windowManager.defaultDisplay
    ourDisplay()?.mode?.let {
      lastModeW = it.physicalWidth
      lastModeH = it.physicalHeight
    }
    displayListener = object : DisplayManager.DisplayListener {
      override fun onDisplayAdded(displayId: Int) {}
      override fun onDisplayRemoved(displayId: Int) {}
      override fun onDisplayChanged(displayId: Int) {
        // Fires for rotation and refresh-rate changes too, and the 60 Hz
        // request flips the rate every time a stream starts or stops. Only a
        // change of our display's mode SIZE matters to the page (videoCap).
        val d = ourDisplay() ?: return
        if (displayId != d.displayId) return
        val mode = d.mode
        if (mode.physicalWidth == lastModeW && mode.physicalHeight == lastModeH) return
        lastModeW = mode.physicalWidth
        lastModeH = mode.physicalHeight
        // A held rate names a mode id of the OLD size; pick this size's one.
        applyRefreshRate()
        webView.post {
          webView.evaluateJavascript(
            "window.dispatchEvent(new Event('sn:display-changed'))",
            null,
          )
        }
      }
    }
    dm.registerDisplayListener(displayListener, null)
  }

  override fun onTrimMemory(level: Int) {
    super.onTrimMemory(level)
    MemoryBridge.trim(level)
  }

  override fun onDestroy() {
    // A finished activity's taps go with it; a configuration recreate keeps
    // them for the new instance, which takes ownership in onCreate.
    synchronized(tapLock) {
      if (isFinishing && owner === this) clearTapsLocked()
      if (owner === this) owner = null
    }
    try {
      unregisterReceiver(muteReceiver)
    } catch (_: IllegalArgumentException) {
      /* never registered */
    }
    displayListener?.let {
      (getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager)?.unregisterDisplayListener(it)
    }
    displayListener = null
    screenReceiver?.let {
      try {
        unregisterReceiver(it)
      } catch (_: IllegalArgumentException) {
        /* never registered */
      }
    }
    screenReceiver = null
    powerSaveReceiver?.let {
      try {
        unregisterReceiver(it)
      } catch (_: IllegalArgumentException) {
        /* never registered */
      }
    }
    powerSaveReceiver = null
    // A finishing activity (task swiped away, or the OS finishing us for real,
    // not a configuration change) must take its playback with it. wry never
    // calls WebView.destroy(), so the Chromium WebContents and the <video> in
    // it survive as garbage-not-yet-collected, and with the media service
    // holding the process foregrounded that garbage kept playing: audio with
    // no app, no PiP window and an inert card. Three belts, cheapest first.
    if (isFinishing) {
      tearingDown = true
      // Both owners: the TV keeps playing on its own, but a card with no app
      // behind it is the "audio with nothing on screen" report all over again.
      MediaPlaybackService.webWanted = false
      MediaPlaybackService.castWanted = false
      webView?.let { wv ->
        // 1. Tell the page to end the stream through the same command the
        //    card's Stop uses. NOT video.pause(): a bare pause fires the
        //    element's pause event, whose listener reports "paused" to the
        //    card, which re-arms the very service being stopped. The stop
        //    command detaches those listeners before the queued event fires.
        //    Async, and may not run if the page is already frozen, hence 2 and 3.
        wv.evaluateJavascript(
          "window.dispatchEvent(new CustomEvent('sn:media-cmd',{detail:'stop'}))",
          null,
        )
        // 2. The suspension wry applies on pause, which onPause undoes only
        //    while the service runs. It no longer will.
        wv.onPause()
      }
      if (MediaPlaybackService.isRunning) {
        try {
          startService(
            Intent(this, MediaPlaybackService::class.java).apply {
              action = MediaPlaybackService.ACTION_STOP
            },
          )
        } catch (_: IllegalStateException) {
          /* service already gone */
        }
      }
    }
    // The sink captures this activity's WebView, so leaving it installed after
    // the activity dies would hold a destroyed view alive and post into it.
    MediaPlaybackService.commandSink = null
    // The presentation belongs to this activity; the TV goes back to mirroring.
    TvScreen.release()
    super.onDestroy()
    // 3. Release the WebContents itself. wry has already been told the webview
    //    is gone (WryActivity.onDestroy), so nothing on the Rust side will
    //    address it again; destroy() is what actually stops Chromium's media
    //    pipeline rather than leaving it to the collector. The platform asks
    //    for the view to be out of the tree first.
    if (isFinishing) {
      LauncherActivity.finishAnchor(this)
      webView?.let { wv ->
        try {
          (wv.parent as? android.view.ViewGroup)?.removeView(wv)
          wv.destroy()
        } catch (_: Exception) {
          /* already destroyed by the framework */
        }
      }
      webView = null
    }
  }

  /**
   * While casting, the volume keys turn the TV up and down, as every Cast app's
   * do. The SDK only does this itself through its own media session, which is
   * switched off here (CastOptionsProvider) so the phone shows one card, not two.
   */
  override fun dispatchKeyEvent(event: android.view.KeyEvent): Boolean {
    val up = event.keyCode == android.view.KeyEvent.KEYCODE_VOLUME_UP
    val down = event.keyCode == android.view.KeyEvent.KEYCODE_VOLUME_DOWN
    if ((up || down) && CastRemote.isCasting) {
      if (event.action == android.view.KeyEvent.ACTION_DOWN) CastRemote.stepVolume(up)
      return true
    }
    return super.dispatchKeyEvent(event)
  }

  companion object {
    private const val ACTION_PIP_MUTE = "app.streamnook.PIP_MUTE"

    // Tapped notifications waiting for the web shell, each with the moment it
    // was stashed on the boot clock (SystemClock.elapsedRealtime(), the clock
    // link stamps and Rust's boot_ms() share), so the page can order a tap
    // against a link. They live as long as the process, like Rust's link slot,
    // so an activity recreated for a configuration change keeps them. One lock
    // covers every stash write and every read-and-clear.
    private val tapLock = Any()
    private var pendingChannel: String? = null
    private var pendingChannelAt: Long = 0L
    private var pendingMention: String? = null
    private var pendingMentionAt: Long = 0L
    private var pendingWhisper: String? = null
    private var pendingWhisperAt: Long = 0L

    // The activity that last took over the stashes. Only it clears them when it
    // finishes, so an older instance finishing late cannot wipe a newer one's
    // taps.
    private var owner: MainActivity? = null

    /** True while an active, non-finishing [MainActivity] instance is alive. */
    fun hasLiveOwner(): Boolean = synchronized(tapLock) {
      val act = owner
      act != null && !act.isFinishing && !act.isDestroyed
    }

    /**
     * When [MainActivity] was split into a separate PiP task (`act.taskId != callerTaskId`),
     * move its existing task to front so Android expands PiP instead of spawning a second
     * WebView instance (SN-540).
     */
    fun bringExistingToFront(context: Context, callerTaskId: Int): Boolean {
      val targetTaskId = synchronized(tapLock) {
        val act = owner
        if (act == null || act.isFinishing || act.isDestroyed) return false
        if (act.taskId == callerTaskId) return false
        act.taskId
      }
      val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? android.app.ActivityManager
        ?: return false
      for (task in am.appTasks) {
        val id = LauncherActivity.taskIdOf(task)
        if (id == targetTaskId) {
          try {
            task.moveToFront()
            return true
          } catch (_: Exception) {
            return false
          }
        }
      }
      return false
    }

    /** Forget every stashed tap. The caller holds the tap lock. */
    private fun clearTapsLocked() {
      pendingChannel = null
      pendingChannelAt = 0L
      pendingMention = null
      pendingMentionAt = 0L
      pendingWhisper = null
      pendingWhisperAt = 0L
    }
  }
}
