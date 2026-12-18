package app.streamnook

import android.app.Activity
import android.app.ActivityOptions
import android.app.Presentation
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Display
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.SeekBar
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import org.json.JSONObject

/**
 * TV screen mode: the stream full-frame on a mirrored TV.
 *
 * Mirroring shows the TV a picture of the whole phone, so a 16:9 stream inside
 * a ~20:9 phone screen fills about 65% of a 16:9 TV. A wireless display that
 * carries FLAG_PRESENTATION (Miracast sinks such as a Roku do) can take a
 * Presentation: this app's own window on the TV, at the TV's size, while the
 * phone keeps showing the app. That window holds a native player.
 *
 * WHY A NATIVE PLAYER AND NOT A SECOND WEBVIEW. The page's player is replaced
 * by a card while the TV plays, so there is still one decoder either way, and a
 * Media3 player is far lighter than a second Chromium surface with a page to
 * keep in sync. It plays the phone's own relay playlist (127.0.0.1 is allowed
 * cleartext by network_security_config.xml), so ad filtering and quality are
 * exactly what the phone would play.
 *
 * MORE THAN ONE STREAM. The window holds a [TvTileGrid]: each stream is its own
 * player in its own cell, tiled to give each the most screen, and only the
 * focused one has the sound. A tap on a cell asks Rust to move the sound there.
 *
 * DUAL-SCREEN HANDHELDS (AYN Thor, AYANEO Pocket DS). Their second panel is a
 * built-in display, not a mirrored one. The app's UI stays on whichever screen it
 * was launched on (chat, browsing, controls) and the stream plays full-frame on
 * the OTHER screen, through the same native player. That panel may or may not
 * carry FLAG_PRESENTATION, so a flagged display gets a Presentation as before
 * and any other gets a plain [CompanionActivity] launched onto it. Such a
 * display is reported with `companion: true`, which is what lets Rust show it
 * even while Cast and mirroring are switched off (cast_session::OFFERED).
 *
 * Rust (`services/tv_screen.rs`) decides when to show and what to play; this
 * reports displays and player state back through [CastBridge].
 *
 * Main thread only.
 */
object TvScreen {
  private const val TAG = "SNTvScreen"

  private var activity: Activity? = null
  private var displays: DisplayManager? = null
  private var display: Display? = null
  private var lastDisplayReport: String? = null
  private var presentation: TvPresentation? = null
  /** The activity holding the player on a display that refuses a Presentation. */
  private var companionActivity: CompanionActivity? = null
  /** The picture of the other screen, hosted by whichever surface is up. */
  private var grid: TvTileGrid? = null
  /** Where a [CompanionActivity] was launched (it may not exist yet), else -1. */
  private var companionDisplayId = -1
  /** The streams on the other screen, in screen order. */
  private val tiles = LinkedHashMap<String, Tile>()
  private var focusedId: String? = null
  private var lastPlayerReport: String? = null

  /** The id the phone's own stream carries when it is alone on the TV (tv_screen.rs). */
  private const val SOLO_ID = "solo"
  private const val CONTROLS_MS = 6_000L
  private val AUDIO: AudioAttributes =
    AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build()

  /** A stream to play: what Rust asked for. */
  class Source(val id: String, val url: String, val volume: Float, val muted: Boolean)

  /** The chat is on the screen in place of streams. */
  private var chatOn = false

  /** One stream: its decoder, and the cell holding its picture once a surface is up. */
  private class Tile(val id: String, val url: String, val player: ExoPlayer) {
    var cell: FrameLayout? = null
    var view: PlayerView? = null
    var lastReport: String? = null
    var volume = 1f
    var muted = false
    /** Redraws this tile's mute button and slider, while it has them. */
    var syncControls: () -> Unit = {}
  }

  fun init(act: Activity) {
    activity = act
    val dm = act.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
    displays = dm
    dm.registerDisplayListener(listener, Handler(Looper.getMainLooper()))
    // One line a bug report can quote: what this device calls itself and every
    // display it shows us, so a handheld that is not recognised is easy to add.
    Log.i(TAG, "device ${Build.MANUFACTURER}/${Build.MODEL}, own display ${ownDisplayId()}, displays " +
      dm.displays.joinToString { "#${it.displayId} '${it.name}' flags=${it.flags} state=${it.state}" })
    refreshDisplays()
  }

  /** The activity is going away: leave the TV to plain mirroring. */
  fun release() {
    displays?.unregisterDisplayListener(listener)
    displays = null
    hide()
    activity = null
    display = null
    lastDisplayReport = null
  }

  private val listener = object : DisplayManager.DisplayListener {
    override fun onDisplayAdded(displayId: Int) = refreshDisplays()
    override fun onDisplayRemoved(displayId: Int) = refreshDisplays()
    override fun onDisplayChanged(displayId: Int) = refreshDisplays()
  }

  /**
   * The viewer's "Use second screen" switch (Settings). On by default. Any
   * lit, non-private display that is not a cast target counts as the device's
   * own second screen, so this is how someone turns that off, for example when
   * a monitor is plugged in and should not take the streams.
   */
  fun secondScreenOn(): Boolean =
    activity?.getSharedPreferences("streamnook_tv", Context.MODE_PRIVATE)?.getBoolean("second_screen", true) ?: true

  fun setSecondScreen(on: Boolean) {
    activity?.getSharedPreferences("streamnook_tv", Context.MODE_PRIVATE)?.edit()?.putBoolean("second_screen", on)?.apply()
    refreshDisplays()
  }

  /**
   * Dual-screen handhelds whose second panel carries the presentation flag
   * anyway. Makers: AYN (Thor), AYANEO (Pocket DS), Anbernic (RG DS, RG DDS),
   * Retroid (Pocket Duo, Duo Lite). The exact strings these report were not
   * published, so the common spellings are all listed, and the model name
   * catches the Anbernic DS line if the maker comes back as the chip vendor.
   * Compared lower-case with spaces and dashes stripped.
   */
  private fun knownDualScreenDevice(): Boolean {
    val maker = Build.MANUFACTURER.lowercase().filter { it.isLetterOrDigit() }
    val model = Build.MODEL.lowercase().filter { it.isLetterOrDigit() }
    val makers = setOf("ayn", "ayaneo", "anbernic", "retroid", "retroidpocket")
    return maker in makers || model.startsWith("rgds") || model.startsWith("rgdds") ||
      model.startsWith("retroidpocketduo")
  }

  /**
   * A display that is part of the device itself, not a cast or mirrored target.
   * An unflagged display is. A flagged one is only when the system says it is
   * built in, or the maker is a known dual-screen one whose panel carries the
   * flag. Many phones report a built-in panel's type as unknown, so the maker
   * is the fallback for those.
   */
  private fun isCompanion(d: Display): Boolean {
    if ((d.flags and Display.FLAG_PRESENTATION) == 0) return true
    if (knownDualScreenDevice()) return true
    if (Build.VERSION.SDK_INT >= 31) {
      val type = d.deviceProductInfo?.connectionToSinkType
      if (type == android.hardware.display.DeviceProductInfo.CONNECTION_TO_SINK_BUILT_IN) return true
    }
    return false
  }

  /** The display this app's own window is on (it can be moved between screens). */
  private fun ownDisplayId(): Int {
    val act = activity ?: return Display.DEFAULT_DISPLAY
    val d = if (Build.VERSION.SDK_INT >= 30) {
      act.display
    } else {
      @Suppress("DEPRECATION") act.windowManager.defaultDisplay
    }
    return d?.displayId ?: Display.DEFAULT_DISPLAY
  }

  /**
   * The display to put the stream on, if any: never the one the app is on.
   * A display the system offers for presentations (a mirrored TV) wins. On a
   * device with a second screen of its own any other lit, non-private display
   * will do, unless the viewer switched that off.
   */
  private fun pick(): Display? {
    val own = ownDisplayId()
    val on = secondScreenOn()
    val others = displays?.displays?.filter {
      it.displayId != own && it.isValid && it.state != Display.STATE_OFF &&
        (on || !isCompanion(it))
    } ?: return null
    val presentable = others.firstOrNull { (it.flags and Display.FLAG_PRESENTATION) != 0 }
    if (presentable != null || !on) return presentable
    return others.firstOrNull { (it.flags and Display.FLAG_PRIVATE) == 0 }
  }

  /** Re-read the displays: the app can be moved between screens with no display changing. */
  fun refresh() = refreshDisplays()

  private fun refreshDisplays() {
    val d = pick()
    display = d
    // The surface follows the display: a new one, or none at all.
    val shownOn = presentation?.display?.displayId ?: companionDisplayId.takeIf { it >= 0 }
    if (shownOn != null && shownOn != d?.displayId) hide()
    val json = JSONObject().put("kind", "display").put("present", d != null)
    if (d != null) {
      val fallbackName = activity?.let { AppLocale.getString(it, R.string.sn_tv_fallback_name) } ?: "TV"
      json.put("name", d.name ?: fallbackName).put("width", d.mode.physicalWidth).put("height", d.mode.physicalHeight)
      json.put("companion", isCompanion(d))
    }
    // onDisplayChanged fires for every state flicker; Rust only needs changes.
    val text = json.toString()
    if (text == lastDisplayReport) return
    lastDisplayReport = text
    report(json)
  }

  /**
   * Put these streams on the picked display, one tile each in this order, each
   * at its own volume. One stream fills the screen. Streams already playing
   * under the same id and playlist are left alone.
   */
  fun setTiles(list: List<Source>, focus: String?): Boolean {
    val act = activity ?: return false
    val d = display ?: return false
    if (list.isEmpty()) {
      hide()
      return true
    }
    if (!ensureSurface(act, d)) return false
    chatOn = false
    BottomChat.close()
    val ids = list.map { it.id }.toSet()
    for (id in tiles.keys.toList()) if (id !in ids) removeTile(id)
    for (s in list) {
      var t = tiles[s.id]
      if (t == null || t.url != s.url) {
        if (t != null) removeTile(s.id)
        t = newTile(act, s.id, s.url)
        tiles[s.id] = t
      }
      t.volume = s.volume
      t.muted = s.muted
    }
    // Screen order is the order given.
    val ordered = list.map { it.id to tiles.getValue(it.id) }
    tiles.clear()
    ordered.forEach { (id, t) -> tiles[id] = t }
    focusedId = focus?.takeIf { it in ids } ?: list.first().id
    rebuildGrid()
    applyAudio()
    return true
  }

  /** The chat on the picked display, in place of every stream. */
  fun showChat(): Boolean {
    val act = activity ?: return false
    val d = display ?: return false
    if (!ensureSurface(act, d)) return false
    releaseTiles()
    chatOn = true
    rebuildGrid()
    return true
  }

  fun setAudio(id: String, volume: Float, muted: Boolean) {
    val t = tiles[id] ?: return
    t.volume = volume
    t.muted = muted
    applyAudio()
  }

  /** The viewer tapped a tile: Rust decides who has the sound and answers with setTiles. */
  private fun onTapped(id: String) {
    report(JSONObject().put("kind", "tv_focus").put("id", id))
  }

  private fun newTile(ctx: Context, id: String, url: String): Tile {
    val tile = Tile(id, url, buildPlayer(ctx))
    tile.player.addListener(object : Player.Listener {
      override fun onPlaybackStateChanged(state: Int) = reportTile(tile, null)
      override fun onIsPlayingChanged(isPlaying: Boolean) = reportTile(tile, null)
      override fun onPlayerError(error: PlaybackException) {
        if (error.errorCode == PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW) {
          // Fell behind the live window: jump back to the live edge.
          tile.player.seekToDefaultPosition()
          tile.player.prepare()
          return
        }
        Log.w(TAG, "player error on $id: ${error.errorCodeName}")
        reportTile(
          tile,
          if (id == SOLO_ID) "The TV couldn't play this stream." else "The other screen couldn't play this stream.",
        )
      }
    })
    tile.player.setMediaItem(MediaItem.Builder().setUri(url).setMimeType(MimeTypes.APPLICATION_M3U8).build())
    tile.player.playWhenReady = true
    tile.player.prepare()
    return tile
  }

  private fun removeTile(id: String) {
    val t = tiles.remove(id) ?: return
    t.view?.player = null
    (t.cell?.parent as? ViewGroup)?.removeView(t.cell)
    t.player.release()
  }

  /** Lay the tiles' pictures into the grid, making a cell for any that lack one. */
  private fun rebuildGrid() {
    val g = grid ?: return
    g.removeAllViews()
    if (chatOn) {
      g.addView(BottomChat.view(g.context) { report(JSONObject().put("kind", "tv_chat_off")) })
    }
    for (t in tiles.values) {
      val cell = t.cell ?: makeCell(g.context, t).also { t.cell = it }
      (cell.parent as? ViewGroup)?.removeView(cell)
      g.addView(cell)
    }
    g.requestLayout()
  }

  private fun makeCell(ctx: Context, t: Tile): FrameLayout {
    val v = newPlayerView(ctx)
    v.player = t.player
    t.view = v
    return FrameLayout(ctx).apply {
      setBackgroundColor(Color.BLACK)
      addView(v, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      lateinit var controls: LinearLayout
      val hideControls = Runnable { controls.visibility = View.GONE }
      val keepUp = {
        controls.removeCallbacks(hideControls)
        controls.visibility = View.VISIBLE
        controls.postDelayed(hideControls, CONTROLS_MS)
        Unit
      }
      controls = makeControls(ctx, t, keepUp)
      addView(
        controls,
        FrameLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT,
          Gravity.BOTTOM,
        ),
      )
      // The player view takes no touches without its controller, so a tap falls through to here.
      setOnClickListener {
        keepUp()
        onTapped(t.id)
      }
    }
  }

  /**
   * Over one stream, hidden until it is tapped: play or pause, mute, volume,
   * send back up, close.
   */
  private fun makeControls(ctx: Context, t: Tile, keepUp: () -> Unit): LinearLayout {
    val density = ctx.resources.displayMetrics.density
    val size = (density * 44f).toInt()
    val margin = (density * 4f).toInt()
    fun round() = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#B3000000"))
    }
    fun button(icon: Int, label: String, onClick: () -> Unit) = ImageButton(ctx).apply {
      setImageResource(icon)
      setColorFilter(Color.WHITE)
      contentDescription = label
      background = round()
      layoutParams = LinearLayout.LayoutParams(size, size).apply { setMargins(margin, margin, margin, margin) }
      setOnClickListener {
        keepUp()
        onClick()
      }
    }
    fun playIcon() = if (t.player.playWhenReady) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play
    fun muteIcon() =
      if (t.muted) android.R.drawable.ic_lock_silent_mode else android.R.drawable.ic_lock_silent_mode_off
    val playPause = button(playIcon(), "Play or pause") {
      if (t.player.playWhenReady) {
        t.player.pause()
      } else {
        // Live: resume at the live edge, not where it was paused.
        t.player.seekToDefaultPosition()
        t.player.play()
      }
    }
    // The card on the other screen can pause too, so keep the icon true.
    t.player.addListener(object : Player.Listener {
      override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) = playPause.setImageResource(playIcon())
    })
    fun audioChanged() {
      applyAudio()
      report(
        JSONObject().put("kind", "tv_audio").put("id", t.id)
          .put("volume", t.volume.toDouble()).put("muted", t.muted),
      )
    }
    val mute = button(muteIcon(), "Mute or unmute") {
      t.muted = !t.muted
      audioChanged()
    }
    val slider = SeekBar(ctx).apply {
      max = 20
      progress = (t.volume * 20f).toInt()
      contentDescription = "Volume"
      // The unfilled part of the track is invisible on black without this.
      progressBackgroundTintList = android.content.res.ColorStateList.valueOf(Color.WHITE)
      layoutParams = LinearLayout.LayoutParams(0, size, 1f)
      setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
        override fun onProgressChanged(bar: SeekBar, value: Int, fromUser: Boolean) {
          if (!fromUser) return
          keepUp()
          t.volume = value / 20f
          t.muted = false
          audioChanged()
        }
        override fun onStartTrackingTouch(bar: SeekBar) = keepUp()
        override fun onStopTrackingTouch(bar: SeekBar) = keepUp()
      })
    }
    t.syncControls = {
      mute.setImageResource(muteIcon())
      slider.progress = (t.volume * 20f).toInt()
    }
    val up = button(android.R.drawable.arrow_up_float, "Send to the top screen") {
      report(JSONObject().put("kind", "tv_up").put("id", t.id))
    }
    val close = button(android.R.drawable.ic_menu_close_clear_cancel, "Close this stream") {
      report(JSONObject().put("kind", "tv_close").put("id", t.id))
    }
    return LinearLayout(ctx).apply {
      visibility = View.GONE
      gravity = Gravity.CENTER_VERTICAL
      setBackgroundColor(Color.parseColor("#99000000"))
      addView(playPause)
      addView(mute)
      addView(slider)
      addView(up)
      addView(close)
    }
  }

  /** Each stream at its own volume: several can be heard at once. */
  private fun applyAudio() {
    for (t in tiles.values) {
      t.player.volume = if (t.muted) 0f else t.volume
      t.syncControls()
    }
    reportAggregate()
  }

  /** The picture of the other screen is up: show the streams on it. */
  private fun attachGrid(g: TvTileGrid) {
    grid = g
    rebuildGrid()
    applyAudio()
  }

  fun newGrid(ctx: Context): TvTileGrid = TvTileGrid(ctx)

  /** Every stream's picture, with no way to know which surface it was on. */
  private fun dropViews() {
    for (t in tiles.values) {
      t.view?.player = null
      t.view = null
      t.cell = null
      t.syncControls = {}
    }
    BottomChat.close()
    grid = null
  }

  /** A window on `d`: a Presentation where the display allows one, else an activity. */
  private fun ensureSurface(act: Activity, d: Display): Boolean {
    if (presentation?.display?.displayId == d.displayId || companionDisplayId == d.displayId) return true
    hideSurfaces()
    if ((d.flags and Display.FLAG_PRESENTATION) != 0) {
      val p = TvPresentation(act, d)
      p.setOnDismissListener { if (presentation === p) onSurfaceGone() }
      try {
        p.show()
        presentation = p
        p.grid?.let { attachGrid(it) }
        return true
      } catch (e: WindowManager.InvalidDisplayException) {
        Log.w(TAG, "presentation refused, trying an activity: $e")
      }
    }
    return launchCompanion(act, d)
  }

  private fun launchCompanion(act: Activity, d: Display): Boolean {
    val options = ActivityOptions.makeBasic().setLaunchDisplayId(d.displayId)
    val intent = Intent(act, CompanionActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    return try {
      companionDisplayId = d.displayId
      act.startActivity(intent, options.toBundle())
      true
    } catch (e: Exception) {
      Log.w(TAG, "could not open the second screen: $e")
      companionDisplayId = -1
      reportPlayer("idle", "The second screen stopped accepting the picture.")
      false
    }
  }

  /** The companion activity is up: give it the picture. */
  fun onCompanionCreated(act: CompanionActivity, g: TvTileGrid) {
    if (companionDisplayId < 0) {
      // Hidden between the launch and now.
      act.finish()
      return
    }
    companionActivity = act
    attachGrid(g)
  }

  /** The companion activity is gone (the viewer or the system closed it). */
  fun onCompanionDestroyed(act: CompanionActivity) {
    if (companionActivity !== act) return
    onSurfaceGone()
  }

  /** Back to the app alone. */
  fun hide() {
    chatOn = false
    hideSurfaces()
    releaseTiles()
  }

  private fun hideSurfaces() {
    val p = presentation
    presentation = null
    p?.dismiss()
    val c = companionActivity
    companionActivity = null
    companionDisplayId = -1
    c?.finish()
    dropViews()
  }

  /** Play or pause every stream on the screen. */
  fun control(action: String): Boolean {
    if (tiles.isEmpty()) return false
    when (action) {
      "play" -> tiles.values.forEach { it.player.play() }
      "pause" -> tiles.values.forEach { it.player.pause() }
      else -> return false
    }
    return true
  }

  /** The system took the surface away (display removed, task removed, window closed). */
  private fun onSurfaceGone() {
    chatOn = false
    presentation = null
    companionActivity = null
    companionDisplayId = -1
    dropViews()
    releaseTiles()
    refreshDisplays()
  }

  private fun buildPlayer(ctx: Context): ExoPlayer {
    // A live stream needs little buffer, and every second of it is memory, and
    // there can be four of them.
    val load = DefaultLoadControl.Builder().setBufferDurationsMs(8_000, 24_000, 1_500, 2_500).build()
    // No audio focus: nothing else's sound (the phone's own stream, a call
    // notification) may pause or duck a stream on the other screen, and
    // several players asking for focus would pause one another.
    // The relay is http://127.0.0.1 and answers each segment with a 302 to the
    // https CDN. Media3 refuses a redirect that changes protocol unless told to.
    val http = DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)
    return ExoPlayer.Builder(ctx.applicationContext)
      .setLoadControl(load)
      .setMediaSourceFactory(DefaultMediaSourceFactory(http))
      .build()
      .apply { setAudioAttributes(AUDIO, false) }
  }

  private fun releaseTiles() {
    if (tiles.isEmpty()) return
    for (t in tiles.values) {
      t.view?.player = null
      t.player.release()
    }
    tiles.clear()
    focusedId = null
    reportPlayer("idle", null)
  }

  private fun stateOf(exo: ExoPlayer): String = when {
    exo.isPlaying -> "playing"
    exo.playbackState == Player.STATE_BUFFERING -> "buffering"
    exo.playbackState == Player.STATE_READY -> "paused"
    exo.playbackState == Player.STATE_IDLE -> "loading"
    else -> "idle"
  }

  /** One tile's state: to its own card, and for the focused one, to the aggregate the TV card reads. */
  private fun reportTile(t: Tile, error: String?) {
    // A failed player goes on to report its idle state; that must not replace
    // the error with "loading".
    if (error == null && t.player.playerError != null) return
    val state = if (error != null) "idle" else stateOf(t.player)
    val json = JSONObject().put("kind", "tv_tile").put("id", t.id).put("state", state)
    if (error != null) json.put("error", error)
    val text = json.toString()
    if (text != t.lastReport) {
      t.lastReport = text
      if (t.id != SOLO_ID) report(json)
    }
    if (t.id == focusedId) {
      if (error != null) reportPlayer("idle", error) else reportPlayer(state, null)
    }
  }

  private fun reportAggregate() {
    val t = focusedId?.let { tiles[it] } ?: return
    if (t.player.playerError != null) return
    reportPlayer(stateOf(t.player), null)
  }

  private fun reportPlayer(state: String, error: String?) {
    val json = JSONObject().put("kind", "tv_player").put("state", state)
    if (error != null) json.put("error", error)
    val text = json.toString()
    if (text == lastPlayerReport) return
    lastPlayerReport = text
    report(json)
  }

  private fun report(json: JSONObject) {
    try {
      CastBridge.onEvent(json.toString())
    } catch (e: Throwable) {
      Log.w(TAG, "event not delivered: $e")
    }
  }

  /** The picture: black, with the player filling it, letterboxed to fit. */
  fun newPlayerView(ctx: Context): PlayerView = PlayerView(ctx).apply {
    useController = false
    resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
    setShutterBackgroundColor(Color.BLACK)
    setBackgroundColor(Color.BLACK)
    keepScreenOn = true
  }

  /** The window on the TV. */
  private class TvPresentation(ctx: Context, display: Display) : Presentation(ctx, display) {
    var grid: TvTileGrid? = null

    override fun onCreate(savedInstanceState: Bundle?) {
      super.onCreate(savedInstanceState)
      val g = TvTileGrid(context)
      grid = g
      setContentView(g)
    }
  }
}
