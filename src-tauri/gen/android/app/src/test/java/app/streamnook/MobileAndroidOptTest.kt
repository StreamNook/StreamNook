package app.streamnook

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

class MobileAndroidOptTest {
    private fun androidRoot(): File {
        val candidates = listOf(
            File("src/main"),
            File("app/src/main"),
        )
        return candidates.firstOrNull { it.exists() }
            ?: error("Could not locate android app/src/main from ${File(".").absolutePath}")
    }

    @Test
    fun notifyFacesSampleSizeDownsamplesLargeImages() {
        assertEquals(1, NotifyFaces.sampleSizeFor(width = 128, height = 128, targetPx = 128))
        assertEquals(1, NotifyFaces.sampleSizeFor(width = 192, height = 192, targetPx = 128))
        // 1024 / 8 = 128 -> sample 8 prevents decoding a 4K asset into full ARGB_8888 memory.
        assertEquals(8, NotifyFaces.sampleSizeFor(width = 1024, height = 1024, targetPx = 128))
        // Non-square: bounded by shorter dimension so aspect cropping still hits targetPx.
        assertEquals(4, NotifyFaces.sampleSizeFor(width = 1920, height = 1080, targetPx = 256))
        assertEquals(1, NotifyFaces.sampleSizeFor(width = 0, height = 500, targetPx = 128))
        assertEquals(1, NotifyFaces.sampleSizeFor(width = 500, height = 500, targetPx = 0))
    }

    @Test
    fun avatarRulesValidateSchemesAndTwitchHost() {
        assertNotNull(AvatarRules.allowed("https://static-cdn.jtvnw.net/jtv_user_pictures/abc-profile_image-300x300.png"))
        assertNull(AvatarRules.allowed("http://static-cdn.jtvnw.net/a.png"))
        assertNull(AvatarRules.allowed("https://evil.example.com/a.png"))
        assertNull(AvatarRules.allowed("https://static-cdn.jtvnw.net:8443/a.png"))
        assertNull(AvatarRules.allowed("https://user@static-cdn.jtvnw.net/a.png"))
        assertNotNull(AvatarRules.parse("https://cdn.7tv.app/badge/01/3x.webp"))
        assertNull(AvatarRules.parse("file:///etc/passwd"))
    }

    @Test
    fun androidGuardrailsAndKeepRulesRemainIntact() {
        val mainDir = androidRoot()
        val appDir = mainDir.absoluteFile.parentFile?.parentFile
            ?: error("Could not locate android app directory from ${mainDir.absolutePath}")
        val proguard = File(appDir, "sn-keep.pro").readText()
        for (kept in listOf(
            "app.streamnook.SpeechPlugin",
            "app.streamnook.SpeakArgs",
            "app.streamnook.TwitchLoginPlugin",
            "app.streamnook.OpenLoginArgs",
            "app.streamnook.CookieUrlArgs",
            "app.streamnook.ExpireCookiesArgs",
            "app.streamnook.FileHandoffArgs",
            "app.streamnook.MintArgs",
            "app.streamnook.CastPlugin",
            "app.streamnook.MentionNotifyPlugin",
            "app.streamnook.widgets.WidgetRefreshWorker",
        )) {
            assertTrue("Missing keep rule for $kept", proguard.contains(kept))
        }

        val ktDir = File(mainDir, "java/app/streamnook")
        val playback = File(ktDir, "MediaPlaybackService.kt").readText()
        assertTrue(playback.contains("artExecutor"))
        assertTrue(playback.contains("artCache"))
        assertTrue(playback.contains("decodeSampled"))
        assertFalse(playback.contains("thread(isDaemon = true)"))

        val mentionPlugin = File(ktDir, "MentionNotifyPlugin.kt").readText()
        assertTrue(mentionPlugin.contains("workerExecutor"))
        assertFalse(mentionPlugin.contains("Thread {"))

        val speechPlugin = File(ktDir, "SpeechPlugin.kt").readText()
        assertTrue(speechPlugin.contains("MAX_WAITING"))
        assertTrue(speechPlugin.contains("initTimeoutTask"))

        val mainActivity = File(ktDir, "MainActivity.kt").readText()
        assertTrue(mainActivity.contains("lastPushedInsetsJson"))
        assertTrue(mainActivity.contains("lastExclusionRects"))

        val loginPlugin = File(ktDir, "TwitchLoginPlugin.kt").readText()
        assertTrue(loginPlugin.contains("pruneSharedDir"))

        val renderer = File(ktDir, "NotifyRenderer.kt").readText()
        assertTrue(renderer.contains("Semaphore"))
        assertTrue(renderer.contains("decodeSampled"))
    }

    @Test
    fun twitchLoginPruneSharedDirDropsStaleAndEnforcesNewestFiveCap() {
        val dir = Files.createTempDirectory("sn-shared-prune-").toFile()
        try {
            val now = 1_760_000_000_000L
            val stale = File(dir, "stale.txt").apply {
                writeText("old")
                setLastModified(now - 24L * 60L * 60L * 1000L - 1_000L)
            }
            val fresh = (0 until 8).map { idx ->
                File(dir, "clip-$idx.mp4").apply {
                    writeText("clip-$idx")
                    setLastModified(now - (8 - idx) * 1_000L)
                }
            }

            TwitchLoginPlugin.pruneSharedDir(dir, nowMs = now)

            assertFalse("Files older than 24h must be removed", stale.exists())
            val remaining = dir.listFiles()?.map { it.name }?.sorted() ?: emptyList()
            assertEquals(listOf("clip-3.mp4", "clip-4.mp4", "clip-5.mp4", "clip-6.mp4", "clip-7.mp4"), remaining)
            for (old in fresh.take(3)) {
                assertFalse("Oldest excess file ${old.name} should be deleted", old.exists())
            }
        } finally {
            dir.deleteRecursively()
        }
    }
}
