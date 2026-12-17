package app.streamnook.widgets

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class WidgetSystemReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (!WidgetRefreshWorker.hasAnyWidgets(context)) {
      WidgetRefreshWorker.syncSchedule(context, null)
      return
    }
    val snapshot = WidgetArtCache.readSnapshot(context)
    WidgetRenderer.updateAll(context, snapshot)
    WidgetRefreshWorker.syncSchedule(context, snapshot?.earliestEndMs(System.currentTimeMillis()))
    if (action == Intent.ACTION_LOCALE_CHANGED) {
      WidgetRefreshWorker.enqueueImmediate(context)
    }
  }
}
