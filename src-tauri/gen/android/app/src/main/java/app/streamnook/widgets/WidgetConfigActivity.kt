package app.streamnook.widgets

import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import app.streamnook.AppLocale
import app.streamnook.R

class WidgetConfigActivity : AppCompatActivity() {
  private var appWidgetId: Int = AppWidgetManager.INVALID_APPWIDGET_ID
  private var kind: WidgetKind? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setResult(RESULT_CANCELED)

    appWidgetId = intent?.getIntExtra(
      AppWidgetManager.EXTRA_APPWIDGET_ID,
      AppWidgetManager.INVALID_APPWIDGET_ID,
    ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

    if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
      finish()
      return
    }

    val info = AppWidgetManager.getInstance(this)?.getAppWidgetInfo(appWidgetId)
    kind = WidgetRenderer.kindForProvider(info?.provider?.className)
    if (kind == null) {
      finish()
      return
    }

    setContentView(R.layout.sn_widget_config_activity)

    val lctx = AppLocale.context(this)
    val existing = WidgetPrefs.load(this, appWidgetId)

    val titleView = findViewById<TextView>(R.id.sn_cfg_title)
    val scopeSection = findViewById<View>(R.id.sn_cfg_scope_section)
    val scopeGroup = findViewById<RadioGroup>(R.id.sn_cfg_scope_group)
    val filterSection = findViewById<View>(R.id.sn_cfg_filter_section)
    val filterGroup = findViewById<RadioGroup>(R.id.sn_cfg_filter_group)
    val horizonSection = findViewById<View>(R.id.sn_cfg_horizon_section)
    val horizonGroup = findViewById<RadioGroup>(R.id.sn_cfg_horizon_group)
    val sourceSection = findViewById<View>(R.id.sn_cfg_source_section)
    val sourceGroup = findViewById<RadioGroup>(R.id.sn_cfg_source_group)
    val emotesCheck = findViewById<CheckBox>(R.id.sn_cfg_include_emotes)
    val saveBtn = findViewById<Button>(R.id.sn_cfg_save)

    titleView.text = lctx.getString(
      when (kind!!) {
        WidgetKind.ENDING_SOONEST -> R.string.sn_widget_ending_soonest_name
        WidgetKind.SCHEDULE -> R.string.sn_widget_schedule_name
        WidgetKind.RADAR -> R.string.sn_widget_radar_name
        WidgetKind.PROGRESS -> R.string.sn_widget_progress_name
        WidgetKind.SHOWCASE -> R.string.sn_widget_showcase_name
      }
    )

    findViewById<TextView>(R.id.sn_cfg_scope_label).text = lctx.getString(R.string.sn_widget_cfg_scope)
    findViewById<RadioButton>(R.id.sn_cfg_scope_unowned).text = lctx.getString(R.string.sn_widget_cfg_unowned_only)
    findViewById<RadioButton>(R.id.sn_cfg_scope_all).text = lctx.getString(R.string.sn_widget_cfg_all_badges)

    findViewById<TextView>(R.id.sn_cfg_filter_label).text = lctx.getString(R.string.sn_widget_cfg_filter)
    findViewById<RadioButton>(R.id.sn_cfg_filter_both).text = lctx.getString(R.string.sn_widget_cfg_live_and_upcoming)
    findViewById<RadioButton>(R.id.sn_cfg_filter_live).text = lctx.getString(R.string.sn_widget_cfg_live_only)
    findViewById<RadioButton>(R.id.sn_cfg_filter_upcoming).text = lctx.getString(R.string.sn_widget_cfg_upcoming_only)

    findViewById<TextView>(R.id.sn_cfg_horizon_label).text = lctx.getString(R.string.sn_widget_cfg_horizon)
    findViewById<RadioButton>(R.id.sn_cfg_horizon_any).text = lctx.getString(R.string.sn_widget_cfg_horizon_any)
    findViewById<RadioButton>(R.id.sn_cfg_horizon_week).text = lctx.getString(R.string.sn_widget_cfg_horizon_week)
    findViewById<RadioButton>(R.id.sn_cfg_horizon_day).text = lctx.getString(R.string.sn_widget_cfg_horizon_day)

    findViewById<TextView>(R.id.sn_cfg_source_label).text = lctx.getString(R.string.sn_widget_cfg_source)
    findViewById<RadioButton>(R.id.sn_cfg_source_recent).text = lctx.getString(R.string.sn_widget_cfg_source_recent)
    findViewById<RadioButton>(R.id.sn_cfg_source_favorites).text = lctx.getString(R.string.sn_widget_cfg_source_favorites)

    emotesCheck.text = lctx.getString(R.string.sn_widget_cfg_include_emotes)
    saveBtn.text = lctx.getString(R.string.sn_widget_cfg_save)

    scopeSection.visibility = if (kind == WidgetKind.ENDING_SOONEST || kind == WidgetKind.SCHEDULE) View.VISIBLE else View.GONE
    filterSection.visibility = if (kind == WidgetKind.SCHEDULE) View.VISIBLE else View.GONE
    horizonSection.visibility = if (kind == WidgetKind.RADAR) View.VISIBLE else View.GONE
    sourceSection.visibility = if (kind == WidgetKind.SHOWCASE) View.VISIBLE else View.GONE
    emotesCheck.visibility = if (kind != WidgetKind.SHOWCASE) View.VISIBLE else View.GONE

    scopeGroup.check(
      if (existing.scope == WidgetConfig.SCOPE_ALL) R.id.sn_cfg_scope_all else R.id.sn_cfg_scope_unowned
    )
    filterGroup.check(
      when (existing.filter) {
        WidgetConfig.FILTER_LIVE_ONLY -> R.id.sn_cfg_filter_live
        WidgetConfig.FILTER_UPCOMING_ONLY -> R.id.sn_cfg_filter_upcoming
        else -> R.id.sn_cfg_filter_both
      }
    )
    horizonGroup.check(
      when (existing.horizon) {
        WidgetConfig.HORIZON_DAY -> R.id.sn_cfg_horizon_day
        WidgetConfig.HORIZON_WEEK -> R.id.sn_cfg_horizon_week
        else -> R.id.sn_cfg_horizon_any
      }
    )
    sourceGroup.check(
      if (existing.source == WidgetConfig.SOURCE_FAVORITES) R.id.sn_cfg_source_favorites else R.id.sn_cfg_source_recent
    )
    emotesCheck.isChecked = existing.includeEmotes

    saveBtn.setOnClickListener {
      val updated = WidgetConfig(
        scope = if (scopeGroup.checkedRadioButtonId == R.id.sn_cfg_scope_all) WidgetConfig.SCOPE_ALL else WidgetConfig.SCOPE_UNOWNED_ONLY,
        filter = when (filterGroup.checkedRadioButtonId) {
          R.id.sn_cfg_filter_live -> WidgetConfig.FILTER_LIVE_ONLY
          R.id.sn_cfg_filter_upcoming -> WidgetConfig.FILTER_UPCOMING_ONLY
          else -> WidgetConfig.FILTER_LIVE_AND_UPCOMING
        },
        horizon = when (horizonGroup.checkedRadioButtonId) {
          R.id.sn_cfg_horizon_day -> WidgetConfig.HORIZON_DAY
          R.id.sn_cfg_horizon_week -> WidgetConfig.HORIZON_WEEK
          else -> WidgetConfig.HORIZON_ANY
        },
        source = if (sourceGroup.checkedRadioButtonId == R.id.sn_cfg_source_favorites) WidgetConfig.SOURCE_FAVORITES else WidgetConfig.SOURCE_RECENT,
        includeEmotes = emotesCheck.isChecked,
      )
      WidgetPrefs.save(this, appWidgetId, updated)
      WidgetRenderer.updateWidget(this, appWidgetId)
      WidgetRefreshWorker.enqueueImmediate(this)
      val result = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
      setResult(RESULT_OK, result)
      finish()
    }
  }
}
