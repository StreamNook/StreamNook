package app.streamnook.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

abstract class BaseBadgeWidgetProvider : AppWidgetProvider() {
  protected abstract val widgetKind: WidgetKind

  override fun onEnabled(context: Context) {
    super.onEnabled(context)
    val snapshot = WidgetArtCache.readSnapshot(context)
    WidgetRefreshWorker.syncSchedule(context, snapshot?.earliestEndMs(System.currentTimeMillis()))
    WidgetRefreshWorker.enqueueImmediate(context)
  }

  override fun onUpdate(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetIds: IntArray,
  ) {
    val snapshot = WidgetArtCache.readSnapshot(context)
    for (id in appWidgetIds) {
      WidgetRenderer.updateWidget(context, appWidgetManager, id, widgetKind, snapshot)
    }
    WidgetRefreshWorker.syncSchedule(context, snapshot?.earliestEndMs(System.currentTimeMillis()))
    if (snapshot == null || WidgetArtCache.snapshotAgeMs(context) > 5L * 60_000L) {
      WidgetRefreshWorker.enqueueImmediate(context)
    }
  }

  override fun onAppWidgetOptionsChanged(
    context: Context,
    appWidgetManager: AppWidgetManager,
    appWidgetId: Int,
    newOptions: Bundle,
  ) {
    super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
    val snapshot = WidgetArtCache.readSnapshot(context)
    WidgetRenderer.updateWidget(context, appWidgetManager, appWidgetId, widgetKind, snapshot)
  }

  override fun onDeleted(context: Context, appWidgetIds: IntArray) {
    super.onDeleted(context, appWidgetIds)
    WidgetPrefs.delete(context, appWidgetIds)
  }

  override fun onDisabled(context: Context) {
    super.onDisabled(context)
    WidgetRefreshWorker.syncSchedule(context, null)
  }
}

class EndingSoonestWidgetProvider : BaseBadgeWidgetProvider() {
  override val widgetKind = WidgetKind.ENDING_SOONEST
}

class BadgeScheduleWidgetProvider : BaseBadgeWidgetProvider() {
  override val widgetKind = WidgetKind.SCHEDULE
}

class EndingSoonRadarWidgetProvider : BaseBadgeWidgetProvider() {
  override val widgetKind = WidgetKind.RADAR
}

class WatchProgressWidgetProvider : BaseBadgeWidgetProvider() {
  override val widgetKind = WidgetKind.PROGRESS
}

class BadgeShowcaseWidgetProvider : BaseBadgeWidgetProvider() {
  override val widgetKind = WidgetKind.SHOWCASE
}
