package app.streamnook

import android.util.Log
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.runBlocking
import java.io.File

/**
 * The push lane's receiver. Deliberately a dumb renderer: whether this alert
 * should show at all (enabled, category toggle, muted channel, already
 * announced by the poll lane) is decided by Rust in `claimShow`, atomically
 * against the same state file the WorkManager poll uses. That single authority
 * is what makes a push+poll overlap render exactly one notification.
 *
 * Runs on FCM's background thread; the only waiting here is picture fetches
 * (the live avatar, a mention's two faces), each bounded to 5 s, well inside
 * the handler's time budget.
 */
class SNMessagingService : FirebaseMessagingService() {

  override fun onMessageReceived(message: RemoteMessage) {
    val data = message.data
    if (data["type"] == "mention") {
      postMention(data)
      return
    }
    if (data["type"] != "live") return
    val channelId = data["channel_id"] ?: return
    val startedAt = data["started_at"] ?: ""
    val login = data["login"] ?: ""

    val show = try {
      NotifyBridge.claimShow(dataDir.absolutePath, channelId, startedAt, login)
    } catch (e: Throwable) {
      // UnsatisfiedLinkError is an Error, not an Exception; catching Throwable
      // is deliberate, same as the worker. No claim, no notification.
      Log.e(NotifyRenderer.TAG, "claimShow failed", e)
      false
    }
    Log.i(NotifyRenderer.TAG, "push $login -> ${if (show) "post" else "suppressed"}")
    if (!show) return

    runBlocking {
      NotifyRenderer.postAll(
        this@SNMessagingService,
        listOf(
          NotifyRenderer.Item(
            channelId = channelId,
            login = login,
            title = data["title"] ?: AppLocale.getString(
              this@SNMessagingService,
              R.string.sn_notify_live_fallback_title,
              login,
            ),
            body = data["body"] ?: "",
            avatar = data["avatar"]?.takeIf { it.isNotEmpty() },
            channel = NotifyChannels.LIVE,
          )
        ),
      )
    }
  }

  /**
   * A mention the mention server found while the app was not in that chat.
   * Rust decides whether it shows (`claimMention`); it posts through the same
   * notifier as the app's own mentions, keyed by the message id, so the app's
   * notice and the push for one message show once.
   */
  private fun postMention(data: Map<String, String>) {
    val id = data["mention_id"] ?: return
    val room = data["room"] ?: return
    if (id.isEmpty() || room.isEmpty()) return
    val show = try {
      NotifyBridge.claimMention(dataDir.absolutePath, id, room)
    } catch (e: Throwable) {
      Log.e(NotifyRenderer.TAG, "claimMention failed", e)
      false
    }
    Log.i(NotifyRenderer.TAG, "mention push -> ${if (show) "post" else "suppressed"}")
    if (!show) return
    // The notice words and pictures are newer keys; an older server leaves
    // them out and the notification falls back to the plain message.
    MentionNotifier.post(
      this,
      MentionNotifier.Item(
        id = id,
        room = room,
        platform = data["platform"] ?: "twitch",
        channel = room,
        senderLogin = data["sender_login"] ?: "",
        senderName = data["sender_name"] ?: "",
        text = data["body"] ?: "",
        kind = data["kind"] ?: "mention",
        atMs = data["at_ms"]?.toLongOrNull() ?: System.currentTimeMillis(),
        quote = data["quote"] ?: "",
        chatTitle = data["chat_title"] ?: "",
        senderAvatar = data["avatar"] ?: "",
        channelAvatar = data["channel_avatar"] ?: "",
        // Pushed URLs keep to Twitch's picture host. Both pictures load side
        // by side within one 5 s budget, well inside this handler's window.
        pushed = true,
      ),
    )
  }

  override fun onNewToken(token: String) {
    writeToken(this, token)
  }

  companion object {
    /**
     * The token lives in its own file under the Rust-owned data dir, single
     * writer (Kotlin), read by the `push_register` command. Same pattern the
     * retired notify_ping used: separate files per writer, no shared JSON.
     */
    fun writeToken(context: android.content.Context, token: String) {
      try {
        val dir = File(context.dataDir, "StreamNook")
        if (!dir.exists()) dir.mkdirs()
        File(dir, "fcm_token").writeText(token)
        Log.i(NotifyRenderer.TAG, "fcm token stored")
      } catch (e: Exception) {
        Log.w(NotifyRenderer.TAG, "fcm token write failed", e)
      }
    }
  }
}
