package app.streamnook.widgets

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WidgetSnapshotModelTest {
  private val now = 1_800_000_000_000L

  private fun sampleJson(): String = """
    {
      "schema_version": 1,
      "generated_ms": $now,
      "signed_in": true,
      "collection_state": "complete",
      "stale": false,
      "owned_total": 42,
      "live": [
        {
          "key": "alpha/1", "set_id": "alpha", "version": "1", "title": "Alpha",
          "art_id": "a1", "art_url": "https://static-cdn.jtvnw.net/a.png",
          "status": "available", "owned": false, "viewer_eligible": true,
          "authoritative_end": true, "start_ms": ${now - 3_600_000L}, "end_ms": ${now + 7_200_000L},
          "earn_short": "Watch 30 min", "earn_kind": "watch",
          "category": "Just Chatting", "channels_note": null, "progress": null,
          "deep_link": "streamnook:///badge/alpha/1"
        },
        {
          "key": "owned/1", "set_id": "owned", "version": "1", "title": "Owned",
          "art_id": "o1", "art_url": "https://static-cdn.jtvnw.net/o.png",
          "status": "available", "owned": true, "viewer_eligible": true,
          "authoritative_end": true, "start_ms": ${now - 3_600_000L}, "end_ms": ${now + 3_600_000L},
          "earn_short": "Watch 15 min", "earn_kind": "watch",
          "category": null, "channels_note": null, "progress": null,
          "deep_link": "streamnook:///badge/owned/1"
        }
      ],
      "upcoming": [
        {
          "key": "promote/1", "set_id": "promote", "version": "1", "title": "Promoted",
          "art_id": "p1", "art_url": "https://static-cdn.jtvnw.net/p.png",
          "status": "coming-soon", "owned": false, "viewer_eligible": true,
          "authoritative_end": true, "start_ms": ${now - 60_000L}, "end_ms": ${now + 86_400_000L},
          "earn_short": "Watch 60 min", "earn_kind": "watch",
          "category": null, "channels_note": null, "progress": null,
          "deep_link": "streamnook:///badge/promote/1"
        },
        {
          "key": "future/1", "set_id": "future", "version": "1", "title": "Future",
          "art_id": "f1", "art_url": "https://static-cdn.jtvnw.net/f.png",
          "status": "coming-soon", "owned": false, "viewer_eligible": true,
          "authoritative_end": true, "start_ms": ${now + 7_200_000L}, "end_ms": ${now + 172_800_000L},
          "earn_short": "Subscribe", "earn_kind": "subscribe",
          "category": null, "channels_note": null, "progress": null,
          "deep_link": "streamnook:///badge/future/1"
        }
      ],
      "progress": [
        {
          "id": "drop:1", "kind": "drop", "title": "Alpha",
          "art_id": "a1", "art_url": "https://static-cdn.jtvnw.net/a.png",
          "done": 15, "total": 30, "unit_label": "min", "subtitle": "15 / 30 min",
          "end_ms": ${now + 7_200_000L}, "ready_to_claim": false,
          "deep_link": "streamnook:///badge/alpha/1"
        }
      ],
      "showcase": [
        {
          "key": "pin/1", "title": "Pinned One", "art_id": "s1",
          "art_url": "https://static-cdn.jtvnw.net/s1.png",
          "pinned": true, "added_ms": $now, "deep_link": "streamnook:///badge/pin/1"
        },
        {
          "key": "rec/1", "title": "Recent One", "art_id": "s2",
          "art_url": "https://static-cdn.jtvnw.net/s2.png",
          "pinned": false, "added_ms": ${now - 10_000L}, "deep_link": "streamnook:///badge/rec/1"
        }
      ],
      "emotes_live": [],
      "art_manifest": [{ "art_id": "a1", "url": "https://static-cdn.jtvnw.net/a.png" }],
      "next_change_ms": ${now + 3_600_000L}
    }
  """.trimIndent()

  @Test
  fun parsesSnapshotPromotesUpcomingAndFiltersOwned() {
    val snap = WidgetSnapshot.parse(sampleJson())
    assertNotNull(snap)
    snap!!
    assertTrue(snap.isCollectionComplete)
    assertFalse(snap.isStale(now + 60_000L))
    assertTrue(snap.isStale(now + 25L * 3_600_000L))

    val unownedLive = snap.activeLiveItems(now, unownedOnly = true, includeEmotes = false)
    assertEquals(listOf("alpha/1", "promote/1"), unownedLive.map { it.key })

    val upcoming = snap.activeUpcomingItems(now, unownedOnly = true)
    assertEquals(listOf("future/1"), upcoming.map { it.key })

    val radarDay = snap.radarItems(now, WidgetSnapshot.DAY_MS, includeEmotes = false)
    assertEquals(listOf("alpha/1", "promote/1"), radarDay.map { it.key })

    val pinned = snap.showcaseItems(favoritesOnly = true)
    assertEquals(listOf("pin/1"), pinned.map { it.key })
  }

  @Test
  fun scheduleSplitAndCompactSpanMatchIosParity() {
    assertEquals(3 to 0, WidgetSnapshot.scheduleSplit(5, 0, 3, 2))
    assertEquals(2 to 1, WidgetSnapshot.scheduleSplit(5, 3, 3, 2))
    assertEquals(1 to 2, WidgetSnapshot.scheduleSplit(1, 4, 3, 2))
    assertEquals(4 to 2, WidgetSnapshot.scheduleSplit(6, 2, 6, 3))

    assertEquals("1d 16h", WidgetSnapshot.compactSpan((40L * 3_600_000L), compact = false))
    assertEquals("1d", WidgetSnapshot.compactSpan((40L * 3_600_000L), compact = true))
    assertEquals("10d", WidgetSnapshot.compactSpan((10L * 24L * 3_600_000L), compact = false))
    assertEquals("45m", WidgetSnapshot.compactSpan((45L * 60_000L), compact = true))
  }
}
