package app.streamnook.widgets

import android.content.Context

data class WidgetConfig(
  val scope: String = SCOPE_UNOWNED_ONLY,
  val filter: String = FILTER_LIVE_AND_UPCOMING,
  val horizon: String = HORIZON_ANY,
  val source: String = SOURCE_RECENT,
  val includeEmotes: Boolean = false,
) {
  val unownedOnly: Boolean get() = scope != SCOPE_ALL

  val horizonMs: Long?
    get() = when (horizon) {
      HORIZON_DAY -> WidgetSnapshot.DAY_MS
      HORIZON_WEEK -> WidgetSnapshot.WEEK_MS
      else -> null
    }

  companion object {
    const val SCOPE_UNOWNED_ONLY = "unownedOnly"
    const val SCOPE_ALL = "all"

    const val FILTER_LIVE_AND_UPCOMING = "liveAndUpcoming"
    const val FILTER_LIVE_ONLY = "liveOnly"
    const val FILTER_UPCOMING_ONLY = "upcomingOnly"

    const val HORIZON_ANY = "any"
    const val HORIZON_WEEK = "week"
    const val HORIZON_DAY = "day"

    const val SOURCE_RECENT = "recent"
    const val SOURCE_FAVORITES = "favorites"
  }
}

object WidgetPrefs {
  private const val PREFS_NAME = "sn_widget_prefs"

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun load(context: Context, appWidgetId: Int): WidgetConfig {
    val p = prefs(context)
    return WidgetConfig(
      scope = p.getString("scope_$appWidgetId", WidgetConfig.SCOPE_UNOWNED_ONLY)
        ?: WidgetConfig.SCOPE_UNOWNED_ONLY,
      filter = p.getString("filter_$appWidgetId", WidgetConfig.FILTER_LIVE_AND_UPCOMING)
        ?: WidgetConfig.FILTER_LIVE_AND_UPCOMING,
      horizon = p.getString("horizon_$appWidgetId", WidgetConfig.HORIZON_ANY)
        ?: WidgetConfig.HORIZON_ANY,
      source = p.getString("source_$appWidgetId", WidgetConfig.SOURCE_RECENT)
        ?: WidgetConfig.SOURCE_RECENT,
      includeEmotes = p.getBoolean("emotes_$appWidgetId", false),
    )
  }

  fun save(context: Context, appWidgetId: Int, config: WidgetConfig) {
    prefs(context).edit()
      .putString("scope_$appWidgetId", config.scope)
      .putString("filter_$appWidgetId", config.filter)
      .putString("horizon_$appWidgetId", config.horizon)
      .putString("source_$appWidgetId", config.source)
      .putBoolean("emotes_$appWidgetId", config.includeEmotes)
      .apply()
  }

  fun delete(context: Context, appWidgetIds: IntArray) {
    val editor = prefs(context).edit()
    for (id in appWidgetIds) {
      editor.remove("scope_$id")
      editor.remove("filter_$id")
      editor.remove("horizon_$id")
      editor.remove("source_$id")
      editor.remove("emotes_$id")
    }
    editor.apply()
  }

  fun anyIncludeEmotes(context: Context, allIds: Collection<Int>): Boolean {
    val p = prefs(context)
    return allIds.any { p.getBoolean("emotes_$it", false) }
  }
}
