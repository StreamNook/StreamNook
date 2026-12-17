package app.streamnook.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import app.streamnook.AppLocale
import app.streamnook.MainActivity
import app.streamnook.R
import kotlin.math.roundToInt

enum class WidgetKind {
  ENDING_SOONEST,
  SCHEDULE,
  RADAR,
  PROGRESS,
  SHOWCASE,
}

object WidgetRenderer {
  fun updateAll(context: Context, snapshot: WidgetSnapshot?) {
    val appCtx = context.applicationContext
    val mgr = AppWidgetManager.getInstance(appCtx) ?: return
    for (cls in WidgetRefreshWorker.WIDGET_PROVIDERS) {
      val cn = ComponentName(appCtx, cls)
      val kind = kindForProvider(cls.name) ?: continue
      for (id in mgr.getAppWidgetIds(cn)) {
        updateWidget(appCtx, mgr, id, kind, snapshot)
      }
    }
  }

  fun updateWidget(
    context: Context,
    appWidgetId: Int,
    snapshot: WidgetSnapshot? = WidgetArtCache.readSnapshot(context),
  ) {
    val appCtx = context.applicationContext
    val mgr = AppWidgetManager.getInstance(appCtx) ?: return
    val info = mgr.getAppWidgetInfo(appWidgetId) ?: return
    val kind = kindForProvider(info.provider?.className) ?: return
    updateWidget(appCtx, mgr, appWidgetId, kind, snapshot)
  }

  fun kindForProvider(className: String?): WidgetKind? = when {
    className == null -> null
    className.endsWith("EndingSoonestWidgetProvider") -> WidgetKind.ENDING_SOONEST
    className.endsWith("BadgeScheduleWidgetProvider") -> WidgetKind.SCHEDULE
    className.endsWith("EndingSoonRadarWidgetProvider") -> WidgetKind.RADAR
    className.endsWith("WatchProgressWidgetProvider") -> WidgetKind.PROGRESS
    className.endsWith("BadgeShowcaseWidgetProvider") -> WidgetKind.SHOWCASE
    else -> null
  }

  fun updateWidget(
    context: Context,
    mgr: AppWidgetManager,
    appWidgetId: Int,
    kind: WidgetKind,
    snapshot: WidgetSnapshot?,
  ) {
    val options = mgr.getAppWidgetOptions(appWidgetId)
    val minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 160)
    val minH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110)
    val cfg = WidgetPrefs.load(context, appWidgetId)
    val lctx = AppLocale.context(context)
    val nowMs = System.currentTimeMillis()

    val views = when (kind) {
      WidgetKind.ENDING_SOONEST -> renderEndingSoonest(context, lctx, appWidgetId, snapshot, cfg, nowMs)
      WidgetKind.SCHEDULE -> renderSchedule(context, lctx, appWidgetId, snapshot, cfg, minH, nowMs)
      WidgetKind.RADAR -> renderRadar(context, lctx, appWidgetId, snapshot, cfg, nowMs)
      WidgetKind.PROGRESS -> renderProgress(context, lctx, appWidgetId, snapshot, cfg, minW, nowMs)
      WidgetKind.SHOWCASE -> renderShowcase(context, lctx, appWidgetId, snapshot, cfg, minW, minH, nowMs)
    }
    mgr.updateAppWidget(appWidgetId, views)
  }

  private fun deepLinkIntent(
    context: Context,
    appWidgetId: Int,
    slotIndex: Int,
    deepLink: String,
  ): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLink), context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
    }
    val reqCode = appWidgetId * 31 + slotIndex
    return PendingIntent.getActivity(
      context,
      reqCode,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  private fun bindArt(context: Context, rv: RemoteViews, imageViewId: Int, artId: String) {
    val bmp = WidgetArtCache.decodeArt(context, artId)
    if (bmp != null) {
      rv.setImageViewBitmap(imageViewId, bmp)
    } else {
      rv.setImageViewResource(imageViewId, R.drawable.sn_widget_art_placeholder)
    }
  }

  private fun bindCountdown(
    context: Context,
    rv: RemoteViews,
    chronoId: Int,
    staticId: Int,
    endMs: Long?,
    nowMs: Long,
    compact: Boolean = false,
  ) {
    if (endMs == null) {
      rv.setViewVisibility(chronoId, View.GONE)
      rv.setViewVisibility(staticId, View.GONE)
      return
    }
    val remaining = endMs - nowMs
    if (remaining in 1L until WidgetSnapshot.DAY_MS) {
      rv.setViewVisibility(staticId, View.GONE)
      rv.setViewVisibility(chronoId, View.VISIBLE)
      rv.setChronometer(chronoId, SystemClock.elapsedRealtime() + remaining, null, true)
      rv.setChronometerCountDown(chronoId, true)
      val colorRes = when {
        remaining <= 2L * 3_600_000L -> R.color.sn_widget_urgent_ink
        else -> R.color.sn_widget_soon_ink
      }
      rv.setTextColor(chronoId, ContextCompat.getColor(context, colorRes))
    } else {
      rv.setViewVisibility(chronoId, View.GONE)
      rv.setViewVisibility(staticId, View.VISIBLE)
      rv.setTextViewText(staticId, if (remaining <= 0L) "0:00" else WidgetSnapshot.compactSpan(remaining, compact))
      val colorRes = if (remaining <= 0L) R.color.sn_widget_urgent_ink else R.color.sn_widget_ink_secondary
      rv.setTextColor(staticId, ContextCompat.getColor(context, colorRes))
    }
  }

  private fun bindDualProgress(
    rv: RemoteViews,
    normalId: Int,
    readyId: Int,
    done: Int,
    total: Int,
    ready: Boolean,
  ) {
    val pct = if (ready) 100 else ((done.toFloat() / total.coerceAtLeast(1).toFloat()) * 100f).roundToInt().coerceIn(0, 100)
    if (ready) {
      rv.setViewVisibility(normalId, View.GONE)
      rv.setViewVisibility(readyId, View.VISIBLE)
      rv.setProgressBar(readyId, 100, 100, false)
    } else {
      rv.setViewVisibility(readyId, View.GONE)
      rv.setViewVisibility(normalId, View.VISIBLE)
      rv.setProgressBar(normalId, 100, pct, false)
    }
  }

  private fun renderEndingSoonest(
    context: Context,
    lctx: Context,
    appWidgetId: Int,
    snapshot: WidgetSnapshot?,
    cfg: WidgetConfig,
    nowMs: Long,
  ): RemoteViews {
    val rv = RemoteViews(context.packageName, R.layout.sn_widget_ending_soonest)
    if (snapshot == null) {
      rv.setViewVisibility(R.id.sn_w_content, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_open_to_sync_title))
      rv.setTextViewText(R.id.sn_w_empty_sub, lctx.getString(R.string.sn_widget_open_to_sync_sub))
      rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 0, "streamnook:///rewards/badges"))
      return rv
    }

    val live = snapshot.activeLiveItems(nowMs, unownedOnly = cfg.unownedOnly, includeEmotes = cfg.includeEmotes)
    val first = live.firstOrNull()
    if (first == null) {
      rv.setViewVisibility(R.id.sn_w_content, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(
        R.id.sn_w_empty_title,
        if (snapshot.signedIn) lctx.getString(R.string.sn_widget_caught_up_title)
        else lctx.getString(R.string.sn_widget_no_live_title),
      )
      rv.setTextViewText(R.id.sn_w_empty_sub, lctx.getString(R.string.sn_widget_caught_up_sub))
      rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 0, "streamnook:///rewards/badges"))
      return rv
    }

    rv.setViewVisibility(R.id.sn_w_empty, View.GONE)
    rv.setViewVisibility(R.id.sn_w_content, View.VISIBLE)
    bindArt(context, rv, R.id.sn_w_art, first.artId)
    bindCountdown(context, rv, R.id.sn_w_chrono, R.id.sn_w_countdown, first.endMs, nowMs, compact = true)
    rv.setTextViewText(R.id.sn_w_title, first.title)

    val extra = live.size - 1
    if (extra > 0) {
      rv.setViewVisibility(R.id.sn_w_more, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_more, "+$extra")
    } else {
      rv.setViewVisibility(R.id.sn_w_more, View.GONE)
    }

    val prog = first.progress
    if (prog != null) {
      rv.setTextViewText(
        R.id.sn_w_sub,
        if (prog.readyToClaim) lctx.getString(R.string.sn_widget_claim_ready)
        else "${prog.done}/${prog.total} ${prog.unitLabel}",
      )
      bindDualProgress(rv, R.id.sn_w_prog_normal, R.id.sn_w_prog_ready, prog.done, prog.total, prog.readyToClaim)
    } else {
      rv.setTextViewText(R.id.sn_w_sub, first.earnShort)
      rv.setViewVisibility(R.id.sn_w_prog_normal, View.GONE)
      rv.setViewVisibility(R.id.sn_w_prog_ready, View.GONE)
    }

    rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 0, first.deepLink))
    return rv
  }

  private fun renderSchedule(
    context: Context,
    lctx: Context,
    appWidgetId: Int,
    snapshot: WidgetSnapshot?,
    cfg: WidgetConfig,
    minHeightDp: Int,
    nowMs: Long,
  ): RemoteViews {
    val isLarge = minHeightDp >= 240
    val rv = RemoteViews(
      context.packageName,
      if (isLarge) R.layout.sn_widget_schedule_large else R.layout.sn_widget_schedule_medium,
    )
    rv.setTextViewText(R.id.sn_w_header_title, lctx.getString(R.string.sn_widget_schedule_name))
    rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 0, "streamnook:///rewards/badges"))

    if (snapshot == null) {
      rv.setTextViewText(R.id.sn_w_header_meta, "")
      rv.setViewVisibility(R.id.sn_w_rows_container, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_open_to_sync_title))
      return rv
    }

    val live = if (cfg.filter == WidgetConfig.FILTER_UPCOMING_ONLY) emptyList()
      else snapshot.activeLiveItems(nowMs, unownedOnly = cfg.unownedOnly, includeEmotes = cfg.includeEmotes)
    val upcoming = if (cfg.filter == WidgetConfig.FILTER_LIVE_ONLY) emptyList()
      else snapshot.activeUpcomingItems(nowMs, unownedOnly = cfg.unownedOnly)

    val meta = lctx.getString(R.string.sn_widget_schedule_meta, live.size, upcoming.size)
    rv.setTextViewText(R.id.sn_w_header_meta, meta)

    if (live.isEmpty() && upcoming.isEmpty()) {
      rv.setViewVisibility(R.id.sn_w_rows_container, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_caught_up_title))
      return rv
    }

    rv.setViewVisibility(R.id.sn_w_empty, View.GONE)
    rv.setViewVisibility(R.id.sn_w_rows_container, View.VISIBLE)

    if (!isLarge) {
      val (takeLive, takeUp) = WidgetSnapshot.scheduleSplit(live.size, upcoming.size, 3, 2)
      val rows = ArrayList<Pair<WidgetBadgeItem, Boolean>>(3)
      live.take(takeLive).forEach { rows.add(it to true) }
      upcoming.take(takeUp).forEach { rows.add(it to false) }
      val rowIds = listOf(
        Triple(R.id.sn_row_0, R.id.sn_row_0_art, R.id.sn_row_0_title),
        Triple(R.id.sn_row_1, R.id.sn_row_1_art, R.id.sn_row_1_title),
        Triple(R.id.sn_row_2, R.id.sn_row_2_art, R.id.sn_row_2_title),
      )
      val subIds = listOf(R.id.sn_row_0_sub, R.id.sn_row_1_sub, R.id.sn_row_2_sub)
      val chronoIds = listOf(R.id.sn_row_0_chrono, R.id.sn_row_1_chrono, R.id.sn_row_2_chrono)
      val timeIds = listOf(R.id.sn_row_0_time, R.id.sn_row_1_time, R.id.sn_row_2_time)

      for (i in 0 until 3) {
        val entry = rows.getOrNull(i)
        if (entry == null) {
          rv.setViewVisibility(rowIds[i].first, View.GONE)
        } else {
          val (item, isLiveItem) = entry
          rv.setViewVisibility(rowIds[i].first, View.VISIBLE)
          bindArt(context, rv, rowIds[i].second, item.artId)
          rv.setTextViewText(rowIds[i].third, item.title)
          rv.setTextViewText(subIds[i], item.earnShort)
          if (isLiveItem) {
            bindCountdown(context, rv, chronoIds[i], timeIds[i], item.endMs, nowMs, compact = true)
          } else {
            rv.setViewVisibility(chronoIds[i], View.GONE)
            val start = item.startMs
            if (start != null && start > nowMs) {
              rv.setViewVisibility(timeIds[i], View.VISIBLE)
              rv.setTextViewText(
                timeIds[i],
                lctx.getString(R.string.sn_widget_in_span, WidgetSnapshot.compactSpan(start - nowMs, compact = true)),
              )
              rv.setTextColor(timeIds[i], ContextCompat.getColor(context, R.color.sn_widget_ink_secondary))
            } else {
              rv.setViewVisibility(timeIds[i], View.GONE)
            }
          }
          rv.setOnClickPendingIntent(rowIds[i].first, deepLinkIntent(context, appWidgetId, i + 1, item.deepLink))
        }
      }
      return rv
    }

    val (takeLive, takeUp) = WidgetSnapshot.scheduleSplit(live.size, upcoming.size, 6, 3)
    rv.setTextViewText(R.id.sn_w_sec_live, lctx.getString(R.string.sn_widget_section_live))
    rv.setTextViewText(R.id.sn_w_sec_soon, lctx.getString(R.string.sn_widget_section_soon))
    rv.setViewVisibility(R.id.sn_w_sec_live, if (takeLive > 0) View.VISIBLE else View.GONE)
    rv.setViewVisibility(R.id.sn_w_sec_soon, if (takeUp > 0) View.VISIBLE else View.GONE)

    val liveSlots = listOf(
      intArrayOf(R.id.sn_live_0, R.id.sn_live_0_art, R.id.sn_live_0_title, R.id.sn_live_0_sub, R.id.sn_live_0_chrono, R.id.sn_live_0_time),
      intArrayOf(R.id.sn_live_1, R.id.sn_live_1_art, R.id.sn_live_1_title, R.id.sn_live_1_sub, R.id.sn_live_1_chrono, R.id.sn_live_1_time),
      intArrayOf(R.id.sn_live_2, R.id.sn_live_2_art, R.id.sn_live_2_title, R.id.sn_live_2_sub, R.id.sn_live_2_chrono, R.id.sn_live_2_time),
      intArrayOf(R.id.sn_live_3, R.id.sn_live_3_art, R.id.sn_live_3_title, R.id.sn_live_3_sub, R.id.sn_live_3_chrono, R.id.sn_live_3_time),
    )
    for (i in liveSlots.indices) {
      val item = if (i < takeLive) live.getOrNull(i) else null
      val s = liveSlots[i]
      if (item == null) {
        rv.setViewVisibility(s[0], View.GONE)
      } else {
        rv.setViewVisibility(s[0], View.VISIBLE)
        bindArt(context, rv, s[1], item.artId)
        rv.setTextViewText(s[2], item.title)
        rv.setTextViewText(s[3], item.earnShort)
        bindCountdown(context, rv, s[4], s[5], item.endMs, nowMs, compact = true)
        rv.setOnClickPendingIntent(s[0], deepLinkIntent(context, appWidgetId, i + 1, item.deepLink))
      }
    }

    val soonSlots = listOf(
      intArrayOf(R.id.sn_soon_0, R.id.sn_soon_0_art, R.id.sn_soon_0_title, R.id.sn_soon_0_sub, R.id.sn_soon_0_time),
      intArrayOf(R.id.sn_soon_1, R.id.sn_soon_1_art, R.id.sn_soon_1_title, R.id.sn_soon_1_sub, R.id.sn_soon_1_time),
      intArrayOf(R.id.sn_soon_2, R.id.sn_soon_2_art, R.id.sn_soon_2_title, R.id.sn_soon_2_sub, R.id.sn_soon_2_time),
    )
    for (i in soonSlots.indices) {
      val item = if (i < takeUp) upcoming.getOrNull(i) else null
      val s = soonSlots[i]
      if (item == null) {
        rv.setViewVisibility(s[0], View.GONE)
      } else {
        rv.setViewVisibility(s[0], View.VISIBLE)
        bindArt(context, rv, s[1], item.artId)
        rv.setTextViewText(s[2], item.title)
        rv.setTextViewText(s[3], item.earnShort)
        val start = item.startMs
        if (start != null && start > nowMs) {
          rv.setViewVisibility(s[4], View.VISIBLE)
          rv.setTextViewText(
            s[4],
            lctx.getString(R.string.sn_widget_in_span, WidgetSnapshot.compactSpan(start - nowMs, compact = true)),
          )
        } else {
          rv.setViewVisibility(s[4], View.GONE)
        }
        rv.setOnClickPendingIntent(s[0], deepLinkIntent(context, appWidgetId, i + 10, item.deepLink))
      }
    }
    return rv
  }

  private fun renderRadar(
    context: Context,
    lctx: Context,
    appWidgetId: Int,
    snapshot: WidgetSnapshot?,
    cfg: WidgetConfig,
    nowMs: Long,
  ): RemoteViews {
    val rv = RemoteViews(context.packageName, R.layout.sn_widget_radar)
    rv.setTextViewText(R.id.sn_w_header_title, lctx.getString(R.string.sn_widget_radar_name))
    rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 0, "streamnook:///rewards/badges"))

    if (snapshot == null) {
      rv.setTextViewText(R.id.sn_w_header_meta, "")
      rv.setViewVisibility(R.id.sn_w_rows_container, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_open_to_sync_title))
      return rv
    }

    val items = snapshot.radarItems(nowMs, cfg.horizonMs, cfg.includeEmotes)
    rv.setTextViewText(R.id.sn_w_header_meta, lctx.getString(R.string.sn_widget_radar_count, items.size))

    if (items.isEmpty()) {
      rv.setViewVisibility(R.id.sn_w_rows_container, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_caught_up_title))
      return rv
    }

    rv.setViewVisibility(R.id.sn_w_empty, View.GONE)
    rv.setViewVisibility(R.id.sn_w_rows_container, View.VISIBLE)

    val rowIds = listOf(
      intArrayOf(R.id.sn_rad_0, R.id.sn_rad_0_art, R.id.sn_rad_0_title, R.id.sn_rad_0_sub, R.id.sn_rad_0_chrono, R.id.sn_rad_0_time),
      intArrayOf(R.id.sn_rad_1, R.id.sn_rad_1_art, R.id.sn_rad_1_title, R.id.sn_rad_1_sub, R.id.sn_rad_1_chrono, R.id.sn_rad_1_time),
      intArrayOf(R.id.sn_rad_2, R.id.sn_rad_2_art, R.id.sn_rad_2_title, R.id.sn_rad_2_sub, R.id.sn_rad_2_chrono, R.id.sn_rad_2_time),
    )
    for (i in rowIds.indices) {
      val item = items.getOrNull(i)
      val r = rowIds[i]
      if (item == null) {
        rv.setViewVisibility(r[0], View.GONE)
      } else {
        rv.setViewVisibility(r[0], View.VISIBLE)
        bindArt(context, rv, r[1], item.artId)
        rv.setTextViewText(r[2], item.title)
        rv.setTextViewText(r[3], item.earnShort)
        bindCountdown(context, rv, r[4], r[5], item.endMs, nowMs, compact = true)
        rv.setOnClickPendingIntent(r[0], deepLinkIntent(context, appWidgetId, i + 1, item.deepLink))
      }
    }
    return rv
  }

  private fun renderProgress(
    context: Context,
    lctx: Context,
    appWidgetId: Int,
    snapshot: WidgetSnapshot?,
    cfg: WidgetConfig,
    minWidthDp: Int,
    nowMs: Long,
  ): RemoteViews {
    val isMedium = minWidthDp >= 230
    val rv = RemoteViews(
      context.packageName,
      if (isMedium) R.layout.sn_widget_progress_medium else R.layout.sn_widget_progress_small,
    )
    rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 0, "streamnook:///rewards/drops"))

    if (snapshot == null) {
      rv.setViewVisibility(R.id.sn_w_content, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_open_to_sync_title))
      return rv
    }

    val tracks = snapshot.activeProgressItems(nowMs, cfg.includeEmotes)
    if (tracks.isEmpty()) {
      val fallback = snapshot.activeLiveItems(nowMs, unownedOnly = true, includeEmotes = cfg.includeEmotes)
        .firstOrNull { it.earnKind == "watch" }
      if (fallback != null && !isMedium) {
        rv.setViewVisibility(R.id.sn_w_empty, View.GONE)
        rv.setViewVisibility(R.id.sn_w_content, View.VISIBLE)
        bindArt(context, rv, R.id.sn_p0_art, fallback.artId)
        rv.setTextViewText(R.id.sn_p0_kicker, lctx.getString(R.string.sn_widget_section_quick_earn))
        rv.setTextViewText(R.id.sn_p0_title, fallback.title)
        rv.setTextViewText(R.id.sn_p0_sub, fallback.earnShort)
        rv.setViewVisibility(R.id.sn_p0_prog_normal, View.GONE)
        rv.setViewVisibility(R.id.sn_p0_prog_ready, View.GONE)
        rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 1, fallback.deepLink))
        return rv
      }
      rv.setViewVisibility(R.id.sn_w_content, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_no_progress_title))
      return rv
    }

    rv.setViewVisibility(R.id.sn_w_empty, View.GONE)
    rv.setViewVisibility(R.id.sn_w_content, View.VISIBLE)

    if (!isMedium) {
      val item = tracks[0]
      bindArt(context, rv, R.id.sn_p0_art, item.artId)
      rv.setTextViewText(
        R.id.sn_p0_kicker,
        if (item.readyToClaim) lctx.getString(R.string.sn_widget_claim_ready)
        else lctx.getString(R.string.sn_widget_progress_name),
      )
      rv.setTextViewText(R.id.sn_p0_title, item.title)
      rv.setTextViewText(R.id.sn_p0_sub, item.subtitle)
      bindDualProgress(rv, R.id.sn_p0_prog_normal, R.id.sn_p0_prog_ready, item.done, item.total, item.readyToClaim)
      rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 1, item.deepLink))
      return rv
    }

    rv.setTextViewText(R.id.sn_w_header_title, lctx.getString(R.string.sn_widget_progress_name))
    val slots = listOf(
      intArrayOf(R.id.sn_pm_0, R.id.sn_pm_0_art, R.id.sn_pm_0_title, R.id.sn_pm_0_sub, R.id.sn_pm_0_prog_normal, R.id.sn_pm_0_prog_ready),
      intArrayOf(R.id.sn_pm_1, R.id.sn_pm_1_art, R.id.sn_pm_1_title, R.id.sn_pm_1_sub, R.id.sn_pm_1_prog_normal, R.id.sn_pm_1_prog_ready),
    )
    for (i in slots.indices) {
      val item = tracks.getOrNull(i)
      val s = slots[i]
      if (item == null) {
        rv.setViewVisibility(s[0], View.GONE)
      } else {
        rv.setViewVisibility(s[0], View.VISIBLE)
        bindArt(context, rv, s[1], item.artId)
        rv.setTextViewText(s[2], item.title)
        rv.setTextViewText(s[3], item.subtitle)
        bindDualProgress(rv, s[4], s[5], item.done, item.total, item.readyToClaim)
        rv.setOnClickPendingIntent(s[0], deepLinkIntent(context, appWidgetId, i + 1, item.deepLink))
      }
    }
    return rv
  }

  private fun renderShowcase(
    context: Context,
    lctx: Context,
    appWidgetId: Int,
    snapshot: WidgetSnapshot?,
    cfg: WidgetConfig,
    minWidthDp: Int,
    minHeightDp: Int,
    nowMs: Long,
  ): RemoteViews {
    val _now = nowMs
    val layoutRes = when {
      minHeightDp >= 240 -> R.layout.sn_widget_showcase_large
      minWidthDp >= 230 -> R.layout.sn_widget_showcase_medium
      else -> R.layout.sn_widget_showcase_small
    }
    val rv = RemoteViews(context.packageName, layoutRes)
    rv.setTextViewText(R.id.sn_w_header_title, lctx.getString(R.string.sn_widget_showcase_name))
    rv.setOnClickPendingIntent(R.id.sn_w_root, deepLinkIntent(context, appWidgetId, 0, "streamnook:///rewards/badges"))

    if (snapshot == null || !snapshot.signedIn || !snapshot.isCollectionComplete) {
      rv.setTextViewText(R.id.sn_w_header_meta, "")
      rv.setViewVisibility(R.id.sn_w_grid, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(R.id.sn_w_empty_title, lctx.getString(R.string.sn_widget_sync_badges_title))
      return rv
    }

    val favoritesOnly = cfg.source == WidgetConfig.SOURCE_FAVORITES
    val items = snapshot.showcaseItems(favoritesOnly)
    rv.setTextViewText(R.id.sn_w_header_meta, snapshot.ownedTotal.toString())

    if (items.isEmpty()) {
      rv.setViewVisibility(R.id.sn_w_grid, View.GONE)
      rv.setViewVisibility(R.id.sn_w_empty, View.VISIBLE)
      rv.setTextViewText(
        R.id.sn_w_empty_title,
        if (favoritesOnly) lctx.getString(R.string.sn_widget_no_pinned_title)
        else lctx.getString(R.string.sn_widget_sync_badges_title),
      )
      return rv
    }

    rv.setViewVisibility(R.id.sn_w_empty, View.GONE)
    rv.setViewVisibility(R.id.sn_w_grid, View.VISIBLE)

    if (layoutRes == R.layout.sn_widget_showcase_small) {
      val ids = listOf(R.id.sn_sc_0, R.id.sn_sc_1, R.id.sn_sc_2, R.id.sn_sc_3)
      bindShowcaseSlots(context, rv, appWidgetId, ids, items, 1)
      return rv
    }

    if (layoutRes == R.layout.sn_widget_showcase_medium) {
      val ids = listOf(
        R.id.sn_sc_0, R.id.sn_sc_1, R.id.sn_sc_2, R.id.sn_sc_3, R.id.sn_sc_4,
        R.id.sn_sc_5, R.id.sn_sc_6, R.id.sn_sc_7, R.id.sn_sc_8, R.id.sn_sc_9,
      )
      bindShowcaseSlots(context, rv, appWidgetId, ids, items, 1)
      return rv
    }

    // Large: spotlight + up to 15 non-duplicate badges (<= 16 bitmaps total)
    val spotlight = items.first()
    bindArt(context, rv, R.id.sn_sc_spot_art, spotlight.artId)
    rv.setTextViewText(
      R.id.sn_sc_spot_kicker,
      if (spotlight.pinned) lctx.getString(R.string.sn_widget_section_pinned_spotlight)
      else lctx.getString(R.string.sn_widget_section_recent_haul),
    )
    rv.setTextViewText(R.id.sn_sc_spot_title, spotlight.title)
    rv.setOnClickPendingIntent(R.id.sn_sc_spot, deepLinkIntent(context, appWidgetId, 1, spotlight.deepLink))

    val rest = ArrayList<WidgetShowcaseItem>()
    items.drop(1).forEach { rest.add(it) }
    if (favoritesOnly && rest.size < 5) {
      val existingKeys = items.map { it.key }.toHashSet()
      snapshot.showcase.filter { it.key !in existingKeys }.forEach { rest.add(it) }
    }
    val ids = listOf(
      R.id.sn_sc_0, R.id.sn_sc_1, R.id.sn_sc_2, R.id.sn_sc_3, R.id.sn_sc_4,
      R.id.sn_sc_5, R.id.sn_sc_6, R.id.sn_sc_7, R.id.sn_sc_8, R.id.sn_sc_9,
      R.id.sn_sc_10, R.id.sn_sc_11, R.id.sn_sc_12, R.id.sn_sc_13, R.id.sn_sc_14,
    )
    bindShowcaseSlots(context, rv, appWidgetId, ids, rest, 2)
    return rv
  }

  private fun bindShowcaseSlots(
    context: Context,
    rv: RemoteViews,
    appWidgetId: Int,
    viewIds: List<Int>,
    items: List<WidgetShowcaseItem>,
    slotOffset: Int,
  ) {
    for (i in viewIds.indices) {
      val item = items.getOrNull(i)
      if (item == null) {
        rv.setViewVisibility(viewIds[i], View.INVISIBLE)
      } else {
        rv.setViewVisibility(viewIds[i], View.VISIBLE)
        bindArt(context, rv, viewIds[i], item.artId)
        rv.setContentDescription(viewIds[i], item.title)
        rv.setOnClickPendingIntent(viewIds[i], deepLinkIntent(context, appWidgetId, slotOffset + i, item.deepLink))
      }
    }
  }
}
