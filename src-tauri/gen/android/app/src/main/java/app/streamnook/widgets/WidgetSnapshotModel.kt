package app.streamnook.widgets

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max

data class WidgetArtEntry(
  val artId: String,
  val url: String,
)

data class WidgetInlineProgress(
  val done: Int,
  val total: Int,
  val unitLabel: String,
  val readyToClaim: Boolean,
)

data class WidgetBadgeItem(
  val key: String,
  val setId: String,
  val version: String,
  val title: String,
  val artId: String,
  val artUrl: String,
  val status: String,
  val owned: Boolean,
  val viewerEligible: Boolean,
  val authoritativeEnd: Boolean,
  val startMs: Long?,
  val endMs: Long?,
  val earnShort: String,
  val earnKind: String,
  val category: String?,
  val channelsNote: String?,
  val progress: WidgetInlineProgress?,
  val deepLink: String,
)

data class WidgetProgressItem(
  val id: String,
  val kind: String,
  val title: String,
  val artId: String,
  val artUrl: String,
  val done: Int,
  val total: Int,
  val unitLabel: String,
  val subtitle: String,
  val endMs: Long?,
  val readyToClaim: Boolean,
  val deepLink: String,
)

data class WidgetShowcaseItem(
  val key: String,
  val title: String,
  val artId: String,
  val artUrl: String,
  val pinned: Boolean,
  val addedMs: Long?,
  val deepLink: String,
)

data class WidgetSnapshot(
  val schemaVersion: Int,
  val generatedMs: Long,
  val signedIn: Boolean,
  val collectionState: String,
  val stale: Boolean,
  val ownedTotal: Int,
  val live: List<WidgetBadgeItem>,
  val upcoming: List<WidgetBadgeItem>,
  val progress: List<WidgetProgressItem>,
  val showcase: List<WidgetShowcaseItem>,
  val emotesLive: List<WidgetBadgeItem>,
  val artManifest: List<WidgetArtEntry>,
  val nextChangeMs: Long?,
) {
  val isCollectionComplete: Boolean
    get() = collectionState == "complete"

  fun isStale(nowMs: Long): Boolean {
    return stale || (generatedMs > 0L && nowMs - generatedMs > 24L * 3_600_000L)
  }

  fun activeLiveItems(
    nowMs: Long,
    unownedOnly: Boolean,
    includeEmotes: Boolean,
  ): List<WidgetBadgeItem> {
    val promoted = upcoming.filter { item ->
      val start = item.startMs
      val end = item.endMs
      start != null && start <= nowMs && (end == null || end > nowMs)
    }
    val combined = ArrayList<WidgetBadgeItem>(live.size + promoted.size + emotesLive.size)
    combined.addAll(live.filter { it.endMs == null || it.endMs > nowMs })
    for (p in promoted) {
      if (combined.none { it.key == p.key }) {
        combined.add(p.copy(status = "available"))
      }
    }
    if (includeEmotes) {
      combined.addAll(emotesLive.filter { it.endMs == null || it.endMs > nowMs })
    }
    val filtered = if (unownedOnly && isCollectionComplete) {
      combined.filter { !it.owned && it.viewerEligible }
    } else {
      combined.filter { it.viewerEligible || it.owned }
    }
    return filtered.sortedWith(
      compareBy<WidgetBadgeItem> { it.owned }
        .thenBy { it.endMs ?: Long.MAX_VALUE }
        .thenBy { it.title.lowercase() }
    )
  }

  fun activeUpcomingItems(
    nowMs: Long,
    unownedOnly: Boolean,
  ): List<WidgetBadgeItem> {
    val filtered = upcoming.filter { item ->
      val start = item.startMs
      (start == null || start > nowMs) &&
        (!unownedOnly || !isCollectionComplete || !item.owned)
    }
    return filtered.sortedWith(
      compareBy<WidgetBadgeItem> { it.startMs ?: Long.MAX_VALUE }
        .thenBy { it.title.lowercase() }
    )
  }

  fun radarItems(
    nowMs: Long,
    horizonMs: Long?,
    includeEmotes: Boolean,
  ): List<WidgetBadgeItem> {
    return activeLiveItems(nowMs, unownedOnly = true, includeEmotes = includeEmotes)
      .filter { item ->
        val end = item.endMs ?: return@filter false
        end > nowMs && (horizonMs == null || end - nowMs <= horizonMs)
      }
      .sortedWith(
        compareBy<WidgetBadgeItem> { it.endMs ?: Long.MAX_VALUE }
          .thenBy { it.title.lowercase() }
      )
  }

  fun activeProgressItems(
    nowMs: Long,
    includeEmotes: Boolean,
  ): List<WidgetProgressItem> {
    return progress.filter { item ->
      (item.endMs == null || item.endMs > nowMs) &&
        (includeEmotes || item.kind != "emote_drop")
    }
  }

  fun showcaseItems(favoritesOnly: Boolean): List<WidgetShowcaseItem> {
    if (!isCollectionComplete) return emptyList()
    if (!favoritesOnly) return showcase
    val pinned = showcase.filter { it.pinned }
    return pinned
  }

  fun earliestEndMs(nowMs: Long): Long? {
    val candidates = ArrayList<Long>()
    for (b in live) {
      val end = b.endMs
      if (end != null && end > nowMs) candidates.add(end)
    }
    for (b in upcoming) {
      val start = b.startMs
      if (start != null && start > nowMs) candidates.add(start)
      val end = b.endMs
      if (end != null && end > nowMs) candidates.add(end)
    }
    for (p in progress) {
      val end = p.endMs
      if (end != null && end > nowMs) candidates.add(end)
    }
    for (e in emotesLive) {
      val end = e.endMs
      if (end != null && end > nowMs) candidates.add(end)
    }
    return candidates.minOrNull()
  }

  companion object {
    const val DAY_MS: Long = 24L * 3_600_000L
    const val WEEK_MS: Long = 7L * DAY_MS

    fun parse(json: String?): WidgetSnapshot? {
      if (json.isNullOrBlank()) return null
      return try {
        val o = JSONObject(json)
        WidgetSnapshot(
          schemaVersion = o.optInt("schema_version", 1),
          generatedMs = o.optLong("generated_ms", 0L),
          signedIn = o.optBoolean("signed_in", false),
          collectionState = o.optString("collection_state", "unavailable"),
          stale = o.optBoolean("stale", false),
          ownedTotal = o.optInt("owned_total", 0),
          live = parseBadgeArray(o.optJSONArray("live")),
          upcoming = parseBadgeArray(o.optJSONArray("upcoming")),
          progress = parseProgressArray(o.optJSONArray("progress")),
          showcase = parseShowcaseArray(o.optJSONArray("showcase")),
          emotesLive = parseBadgeArray(o.optJSONArray("emotes_live")),
          artManifest = parseArtArray(o.optJSONArray("art_manifest")),
          nextChangeMs = o.optLongOrNull("next_change_ms"),
        )
      } catch (_: Throwable) {
        null
      }
    }

    fun scheduleSplit(
      liveCount: Int,
      upcomingCount: Int,
      totalSlots: Int,
      preferredLive: Int,
    ): Pair<Int, Int> {
      if (totalSlots <= 0) return 0 to 0
      var takeLive = minOf(liveCount, preferredLive)
      var takeUpcoming = minOf(upcomingCount, totalSlots - takeLive)
      val leftover = totalSlots - takeLive - takeUpcoming
      if (leftover > 0) {
        if (liveCount > takeLive) {
          val extra = minOf(liveCount - takeLive, leftover)
          takeLive += extra
        } else if (upcomingCount > takeUpcoming) {
          val extra = minOf(upcomingCount - takeUpcoming, leftover)
          takeUpcoming += extra
        }
      }
      return takeLive to takeUpcoming
    }

    fun compactSpan(remainingMs: Long, compact: Boolean = false): String {
      if (remainingMs <= 0L) return "0m"
      val totalMinutes = max(1L, remainingMs / 60_000L)
      val days = totalMinutes / (24L * 60L)
      val hours = (totalMinutes % (24L * 60L)) / 60L
      val mins = totalMinutes % 60L
      return when {
        days >= 7L -> "${days}d"
        days >= 1L -> if (compact || hours == 0L) "${days}d" else "${days}d ${hours}h"
        hours >= 1L -> if (compact || mins == 0L) "${hours}h" else "${hours}h ${mins}m"
        else -> "${mins}m"
      }
    }

    private fun parseBadgeArray(arr: JSONArray?): List<WidgetBadgeItem> {
      if (arr == null) return emptyList()
      val out = ArrayList<WidgetBadgeItem>(arr.length())
      for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        val progObj = o.optJSONObject("progress")
        val prog = if (progObj != null) {
          WidgetInlineProgress(
            done = progObj.optInt("done", 0),
            total = max(1, progObj.optInt("total", 1)),
            unitLabel = progObj.optString("unit_label", "min"),
            readyToClaim = progObj.optBoolean("ready_to_claim", false),
          )
        } else null
        out.add(
          WidgetBadgeItem(
            key = o.optString("key"),
            setId = o.optString("set_id"),
            version = o.optString("version"),
            title = o.optString("title"),
            artId = o.optString("art_id"),
            artUrl = o.optString("art_url"),
            status = o.optString("status", "available"),
            owned = o.optBoolean("owned", false),
            viewerEligible = o.optBoolean("viewer_eligible", true),
            authoritativeEnd = o.optBoolean("authoritative_end", false),
            startMs = o.optLongOrNull("start_ms"),
            endMs = o.optLongOrNull("end_ms"),
            earnShort = o.optString("earn_short"),
            earnKind = o.optString("earn_kind", "other"),
            category = o.optStringOrNull("category"),
            channelsNote = o.optStringOrNull("channels_note"),
            progress = prog,
            deepLink = o.optString("deep_link", "streamnook:///rewards/badges"),
          )
        )
      }
      return out
    }

    private fun parseProgressArray(arr: JSONArray?): List<WidgetProgressItem> {
      if (arr == null) return emptyList()
      val out = ArrayList<WidgetProgressItem>(arr.length())
      for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        out.add(
          WidgetProgressItem(
            id = o.optString("id"),
            kind = o.optString("kind", "drop"),
            title = o.optString("title"),
            artId = o.optString("art_id"),
            artUrl = o.optString("art_url"),
            done = o.optInt("done", 0),
            total = max(1, o.optInt("total", 1)),
            unitLabel = o.optString("unit_label", "min"),
            subtitle = o.optString("subtitle"),
            endMs = o.optLongOrNull("end_ms"),
            readyToClaim = o.optBoolean("ready_to_claim", false),
            deepLink = o.optString("deep_link", "streamnook:///rewards/drops"),
          )
        )
      }
      return out
    }

    private fun parseShowcaseArray(arr: JSONArray?): List<WidgetShowcaseItem> {
      if (arr == null) return emptyList()
      val out = ArrayList<WidgetShowcaseItem>(arr.length())
      for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        out.add(
          WidgetShowcaseItem(
            key = o.optString("key"),
            title = o.optString("title"),
            artId = o.optString("art_id"),
            artUrl = o.optString("art_url"),
            pinned = o.optBoolean("pinned", false),
            addedMs = o.optLongOrNull("added_ms"),
            deepLink = o.optString("deep_link", "streamnook:///rewards/badges"),
          )
        )
      }
      return out
    }

    private fun parseArtArray(arr: JSONArray?): List<WidgetArtEntry> {
      if (arr == null) return emptyList()
      val out = ArrayList<WidgetArtEntry>(arr.length())
      for (i in 0 until arr.length()) {
        val o = arr.optJSONObject(i) ?: continue
        val artId = o.optString("art_id")
        val url = o.optString("url")
        if (artId.isNotEmpty() && url.isNotEmpty()) {
          out.add(WidgetArtEntry(artId = artId, url = url))
        }
      }
      return out
    }

    private fun JSONObject.optLongOrNull(key: String): Long? {
      return if (has(key) && !isNull(key)) optLong(key) else null
    }

    private fun JSONObject.optStringOrNull(key: String): String? {
      if (!has(key) || isNull(key)) return null
      return optString(key).takeIf { it.isNotEmpty() }
    }
  }
}
