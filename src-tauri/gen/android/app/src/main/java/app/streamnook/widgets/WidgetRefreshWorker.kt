package app.streamnook.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import app.streamnook.NotifyBridge
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.util.concurrent.TimeUnit

class WidgetRefreshWorker(
  private val appContext: Context,
  parameters: WorkerParameters,
) : CoroutineWorker(appContext, parameters) {

  override suspend fun doWork(): Result {
    if (!hasAnyWidgets(appContext)) {
      syncSchedule(appContext, null)
      return Result.success()
    }
    return try {
      withContext(Dispatchers.IO) {
        refreshNow(appContext)
      }
      Result.success()
    } catch (e: Throwable) {
      Log.w(TAG, "widget refresh worker failed", e)
      Result.success()
    }
  }

  companion object {
    private const val TAG = "WidgetRefreshWorker"
    private const val PERIODIC_WORK = "sn_widget_refresh"
    private const val IMMEDIATE_WORK = "sn_widget_refresh_now"
    private const val BOUNDARY_WORK = "sn_widget_boundary"

    private val refreshMutex = Mutex()

    val WIDGET_PROVIDERS: List<Class<out BaseBadgeWidgetProvider>> = listOf(
      EndingSoonestWidgetProvider::class.java,
      BadgeScheduleWidgetProvider::class.java,
      EndingSoonRadarWidgetProvider::class.java,
      WatchProgressWidgetProvider::class.java,
      BadgeShowcaseWidgetProvider::class.java,
    )

    fun allWidgetIds(context: Context): List<Int> {
      val mgr = AppWidgetManager.getInstance(context.applicationContext) ?: return emptyList()
      val ids = ArrayList<Int>()
      for (cls in WIDGET_PROVIDERS) {
        val cn = ComponentName(context.applicationContext, cls)
        for (id in mgr.getAppWidgetIds(cn)) {
          ids.add(id)
        }
      }
      return ids
    }

    fun hasAnyWidgets(context: Context): Boolean = allWidgetIds(context).isNotEmpty()

    fun enqueueImmediate(context: Context) {
      val appCtx = context.applicationContext
      if (!hasAnyWidgets(appCtx)) {
        syncSchedule(appCtx, null)
        return
      }
      val req = OneTimeWorkRequestBuilder<WidgetRefreshWorker>().build()
      WorkManager.getInstance(appCtx)
        .enqueueUniqueWork(IMMEDIATE_WORK, ExistingWorkPolicy.REPLACE, req)
    }

    fun syncSchedule(context: Context, earliestEndMs: Long?) {
      val appCtx = context.applicationContext
      val hasWidgets = hasAnyWidgets(appCtx)
      toggleSystemReceiver(appCtx, hasWidgets)
      val wm = WorkManager.getInstance(appCtx)
      if (!hasWidgets) {
        wm.cancelUniqueWork(PERIODIC_WORK)
        wm.cancelUniqueWork(BOUNDARY_WORK)
        wm.cancelUniqueWork(IMMEDIATE_WORK)
        return
      }
      val periodic = PeriodicWorkRequestBuilder<WidgetRefreshWorker>(30L, TimeUnit.MINUTES).build()
      wm.enqueueUniquePeriodicWork(PERIODIC_WORK, ExistingPeriodicWorkPolicy.KEEP, periodic)

      val nowMs = System.currentTimeMillis()
      if (earliestEndMs != null && earliestEndMs > nowMs && earliestEndMs - nowMs <= WidgetSnapshot.DAY_MS) {
        val delayMs = (earliestEndMs - nowMs) + 2_000L
        val boundary = OneTimeWorkRequestBuilder<WidgetRefreshWorker>()
          .setInitialDelay(delayMs, TimeUnit.MILLISECONDS)
          .build()
        wm.enqueueUniqueWork(BOUNDARY_WORK, ExistingWorkPolicy.REPLACE, boundary)
      } else {
        wm.cancelUniqueWork(BOUNDARY_WORK)
      }
    }

    private fun toggleSystemReceiver(context: Context, enabled: Boolean) {
      try {
        val cn = ComponentName(context, WidgetSystemReceiver::class.java)
        val desired = if (enabled) {
          PackageManager.COMPONENT_ENABLED_STATE_ENABLED
        } else {
          PackageManager.COMPONENT_ENABLED_STATE_DISABLED
        }
        val pm = context.packageManager
        if (pm.getComponentEnabledSetting(cn) != desired) {
          pm.setComponentEnabledSetting(cn, desired, PackageManager.DONT_KILL_APP)
        }
      } catch (e: Throwable) {
        Log.w(TAG, "failed to toggle WidgetSystemReceiver", e)
      }
    }

    suspend fun refreshNow(context: Context) {
      val appCtx = context.applicationContext
      refreshMutex.withLock {
        val ids = allWidgetIds(appCtx)
        if (ids.isEmpty()) {
          syncSchedule(appCtx, null)
          return
        }
        val includeEmotes = WidgetPrefs.anyIncludeEmotes(appCtx, ids)
        val rawJson = try {
          NotifyBridge.widgetSnapshot(appCtx.dataDir.absolutePath, includeEmotes)
        } catch (e: Throwable) {
          Log.w(TAG, "JNI widgetSnapshot failed", e)
          ""
        }
        val parsed = WidgetSnapshot.parse(rawJson)
        val snapshot = if (parsed != null) {
          WidgetArtCache.syncAndCommit(appCtx, rawJson, parsed)
          parsed
        } else {
          WidgetArtCache.readSnapshot(appCtx)
        }
        WidgetRenderer.updateAll(appCtx, snapshot)
        syncSchedule(appCtx, snapshot?.earliestEndMs(System.currentTimeMillis()))
      }
    }
  }
}
