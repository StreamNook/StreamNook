package app.streamnook

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context

/**
 * Android notification categories.
 *
 * These ids are duplicated in `src/mobile/notifications.ts`, which creates the
 * same channels through the Tauri plugin when the web shell boots. The
 * duplication is deliberate: the background worker can run in a process where
 * the shell has never started, so it cannot assume the channels exist, and it
 * has no way to reach the TypeScript definition. Keep the two in step.
 *
 * Channels are IMMUTABLE once created. Android ignores later changes to an
 * existing channel's name or importance, so changing either means minting a new
 * id, and the user's own tweaks to sound and importance always win.
 */
object NotifyChannels {
  const val LIVE = "live-channels"
  const val DROPS = "drops"
  const val BADGES = "badges"
  const val BADGE_REMINDERS = "badge-reminders"
  const val POINTS = "channel-points"
  const val MENTIONS = "mentions"
  const val WHISPERS = "whispers"

  /** Idempotent: creates missing channels and refreshes localized names/descriptions. */
  fun ensure(context: Context, nm: NotificationManager) {
    val lctx = AppLocale.context(context)
    create(
      nm,
      LIVE,
      lctx.getString(R.string.sn_channel_live_name),
      NotificationManager.IMPORTANCE_HIGH,
      lctx.getString(R.string.sn_channel_live_desc),
    )
    create(
      nm,
      DROPS,
      lctx.getString(R.string.sn_channel_drops_name),
      NotificationManager.IMPORTANCE_DEFAULT,
      lctx.getString(R.string.sn_channel_drops_desc),
    )
    create(
      nm,
      BADGES,
      lctx.getString(R.string.sn_channel_badges_name),
      NotificationManager.IMPORTANCE_DEFAULT,
      lctx.getString(R.string.sn_channel_badges_desc),
    )
    create(
      nm,
      BADGE_REMINDERS,
      lctx.getString(R.string.sn_channel_badge_reminders_name),
      NotificationManager.IMPORTANCE_DEFAULT,
      lctx.getString(R.string.sn_channel_badge_reminders_desc),
    )
    // Quiet on purpose: this can fire every quarter hour while watching, so it
    // belongs in the shade rather than on top of whatever you are doing.
    create(
      nm,
      POINTS,
      lctx.getString(R.string.sn_channel_points_name),
      NotificationManager.IMPORTANCE_LOW,
      lctx.getString(R.string.sn_channel_points_desc),
    )
    // Someone talking to you: heads-up, like a message would be.
    create(
      nm,
      MENTIONS,
      lctx.getString(R.string.sn_channel_mentions_name),
      NotificationManager.IMPORTANCE_HIGH,
      lctx.getString(R.string.sn_channel_mentions_desc),
    )
    // A private message: heads-up, like any messaging app's.
    create(
      nm,
      WHISPERS,
      lctx.getString(R.string.sn_channel_whispers_name),
      NotificationManager.IMPORTANCE_HIGH,
      lctx.getString(R.string.sn_channel_whispers_desc),
    )
  }

  private fun create(
    nm: NotificationManager,
    id: String,
    name: String,
    importance: Int,
    description: String? = null,
  ) {
    val existing = nm.getNotificationChannel(id)
    if (existing == null || existing.name?.toString() != name || existing.description != description) {
      // Android preserves user-modified importance/sound/vibration on an existing
      // channel and applies only the updated localized name and description.
      val channel = NotificationChannel(id, name, importance)
      description?.let { channel.description = it }
      nm.createNotificationChannel(channel)
    }
  }
}
