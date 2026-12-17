package app.streamnook.widgets

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
import android.graphics.RectF
import android.util.Log
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL

object WidgetArtCache {
  private const val TAG = "WidgetArtCache"
  private const val TARGET_PX = 64
  private const val CORNER_RADIUS_PX = 10f
  private const val MAX_DOWNLOAD_BYTES = 512 * 1024
  private const val TIMEOUT_MS = 5_000
  private val ALLOWED_HOSTS = setOf(
    "static-cdn.jtvnw.net",
    "modroom.streamnook.app",
    "cdn.streamnook.app",
  )

  fun rootDir(context: Context): File {
    val dir = File(context.applicationContext.filesDir, "widgets")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  fun artDir(context: Context): File {
    val dir = File(rootDir(context), "art")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  fun snapshotFile(context: Context): File = File(rootDir(context), "snapshot.json")

  fun artFile(context: Context, artId: String): File? {
    if (artId.isEmpty() || !artId.all { it.isLetterOrDigit() || it == '_' || it == '-' }) {
      return null
    }
    return File(artDir(context), "$artId.png")
  }

  fun readSnapshot(context: Context): WidgetSnapshot? {
    val file = snapshotFile(context)
    if (!file.exists()) return null
    return try {
      WidgetSnapshot.parse(file.readText(Charsets.UTF_8))
    } catch (_: Throwable) {
      null
    }
  }

  fun snapshotAgeMs(context: Context, nowMs: Long = System.currentTimeMillis()): Long {
    val file = snapshotFile(context)
    if (!file.exists()) return Long.MAX_VALUE
    return (nowMs - file.lastModified()).coerceAtLeast(0L)
  }

  fun decodeArt(context: Context, artId: String): Bitmap? {
    val file = artFile(context, artId) ?: return null
    if (!file.exists()) return null
    return try {
      BitmapFactory.decodeFile(file.absolutePath)
    } catch (_: Throwable) {
      null
    }
  }

  fun syncAndCommit(context: Context, rawJson: String, snapshot: WidgetSnapshot) {
    val keepIds = HashSet<String>()
    for (entry in snapshot.artManifest) {
      keepIds.add(entry.artId)
      val dst = artFile(context, entry.artId) ?: continue
      if (!dst.exists() || dst.length() == 0L) {
        downloadAndCache(entry.url, dst)
      }
    }

    val dir = rootDir(context)
    val target = snapshotFile(context)
    var tmp: File? = null
    try {
      tmp = File.createTempFile("snapshot-", ".tmp", dir)
      tmp.writeText(rawJson, Charsets.UTF_8)
      if (!tmp.renameTo(target)) {
        tmp.copyTo(target, overwrite = true)
        tmp.delete()
      }
      tmp = null
      pruneOrphans(context, keepIds)
    } catch (e: Throwable) {
      Log.w(TAG, "atomic snapshot commit failed", e)
      try {
        tmp?.delete()
      } catch (_: Throwable) {}
    }
  }

  private fun pruneOrphans(context: Context, keepIds: Set<String>) {
    val files = artDir(context).listFiles() ?: return
    for (file in files) {
      val name = file.name
      if (name.endsWith(".png")) {
        val id = name.removeSuffix(".png")
        if (id !in keepIds) {
          file.delete()
        }
      }
    }
  }

  private fun isAllowedUrl(raw: String): URL? {
    return try {
      val uri = URI(raw)
      if (!uri.scheme.equals("https", ignoreCase = true)) return null
      val host = uri.host?.lowercase() ?: return null
      if (host !in ALLOWED_HOSTS) return null
      if (uri.port != -1 && uri.port != 443) return null
      if (!uri.userInfo.isNullOrEmpty()) return null
      uri.toURL()
    } catch (_: Throwable) {
      null
    }
  }

  private fun downloadAndCache(rawUrl: String, dst: File) {
    val url = isAllowedUrl(rawUrl) ?: return
    var conn: HttpURLConnection? = null
    try {
      conn = (url.openConnection() as HttpURLConnection).apply {
        instanceFollowRedirects = false
        connectTimeout = TIMEOUT_MS
        readTimeout = TIMEOUT_MS
        requestMethod = "GET"
      }
      if (conn.responseCode != HttpURLConnection.HTTP_OK) return
      val bytes = ByteArrayOutputStream()
      val buf = ByteArray(8192)
      var total = 0
      conn.inputStream.use { input ->
        while (true) {
          val n = input.read(buf)
          if (n <= 0) break
          total += n
          if (total > MAX_DOWNLOAD_BYTES) return
          bytes.write(buf, 0, n)
        }
      }
      val data = bytes.toByteArray()
      val decoded = decodeSampled(data, TARGET_PX) ?: return
      val rounded = roundSquare(decoded, TARGET_PX, CORNER_RADIUS_PX)
      if (rounded !== decoded) decoded.recycle()
      var tmp: File? = null
      try {
        tmp = File.createTempFile("art-", ".tmp", dst.parentFile)
        FileOutputStream(tmp).use { out ->
          rounded.compress(Bitmap.CompressFormat.PNG, 100, out)
        }
        if (!tmp.renameTo(dst)) {
          tmp.copyTo(dst, overwrite = true)
          tmp.delete()
        }
        tmp = null
      } finally {
        rounded.recycle()
        try {
          tmp?.delete()
        } catch (_: Throwable) {}
      }
    } catch (e: Throwable) {
      Log.d(TAG, "art fetch failed for $rawUrl: ${e.message}")
    } finally {
      conn?.disconnect()
    }
  }

  private fun decodeSampled(data: ByteArray, targetPx: Int): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeByteArray(data, 0, data.size, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    while (bounds.outWidth / (sample * 2) >= targetPx && bounds.outHeight / (sample * 2) >= targetPx) {
      sample *= 2
    }
    val opts = BitmapFactory.Options().apply {
      inSampleSize = sample
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }
    return BitmapFactory.decodeByteArray(data, 0, data.size, opts)
  }

  private fun roundSquare(src: Bitmap, sizePx: Int, radiusPx: Float): Bitmap {
    val out = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(out)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    val rectF = RectF(0f, 0f, sizePx.toFloat(), sizePx.toFloat())
    canvas.drawRoundRect(rectF, radiusPx, radiusPx, paint)
    paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN)
    val scale = minOf(sizePx.toFloat() / src.width, sizePx.toFloat() / src.height)
    val drawW = (src.width * scale).toInt().coerceAtLeast(1)
    val drawH = (src.height * scale).toInt().coerceAtLeast(1)
    val left = (sizePx - drawW) / 2
    val top = (sizePx - drawH) / 2
    canvas.drawBitmap(src, Rect(0, 0, src.width, src.height), Rect(left, top, left + drawW, top + drawH), paint)
    return out
  }
}
