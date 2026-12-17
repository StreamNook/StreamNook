package app.streamnook

import android.content.Context
import android.content.res.Configuration
import android.os.LocaleList
import org.json.JSONObject
import java.io.File
import java.util.Locale

/**
 * Resolves Android string resources against StreamNook's `app_language`
 * preference in `settings.json`, falling back to the device's system locale
 * when `app_language` is unset or `"auto"`.
 *
 * Works in every Android entry point (Activity, foreground Service,
 * BroadcastReceiver, WorkManager worker, FirebaseMessagingService) without
 * requiring the WebView or Rust core to be running.
 */
object AppLocale {
  /**
   * Returns a [Context] configured with the active StreamNook locale, or
   * [base] unchanged when the system configuration already resolves it.
   *
   * Use the returned context only to read localized resources (`getString`),
   * never for `PendingIntent`, `Intent`, views, or `getSystemService`.
   */
  fun context(base: Context): Context {
    val locale = resolveOverrideLocale(base) ?: return base
    return try {
      val config = Configuration(base.resources.configuration)
      config.setLocales(LocaleList(locale))
      base.createConfigurationContext(config)
    } catch (_: Throwable) {
      base
    }
  }

  fun getString(base: Context, resId: Int): String =
    context(base).getString(resId)

  fun getString(base: Context, resId: Int, vararg formatArgs: Any): String =
    context(base).getString(resId, *formatArgs)

  private fun resolveOverrideLocale(context: Context): Locale? {
    val explicit = readLanguageTag(context)?.let { parseLocale(it) }
    if (explicit != null) return explicit
    // Follow device language: Android's own resource resolution handles
    // en/de/es/fr/ja/pt-BR natively, but a non-BR Portuguese locale (e.g.
    // pt-PT) does not match `values-pt-rBR` automatically; map it to pt-BR
    // so Android strings agree with sn-i18n's primary-subtag negotiation.
    val locales = context.resources.configuration.locales
    for (i in 0 until locales.size()) {
      val loc = locales[i] ?: continue
      when (loc.language.lowercase(Locale.ROOT)) {
        "en", "de", "es", "fr", "ja" -> return null
        "pt" -> return if (loc.country.equals("BR", ignoreCase = true)) null else Locale.forLanguageTag("pt-BR")
      }
    }
    return null
  }

  private fun readLanguageTag(context: Context): String? {
    val primary = File(context.dataDir, "StreamNook/settings.json")
    val file = when {
      primary.isFile -> primary
      else -> File(context.filesDir, "StreamNook/settings.json").takeIf { it.isFile }
    } ?: return null
    return try {
      val json = JSONObject(file.readText(Charsets.UTF_8))
      if (json.isNull("app_language")) null else json.optString("app_language", "").trim().ifEmpty { null }
    } catch (_: Throwable) {
      null
    }
  }

  internal fun parseLocale(raw: String): Locale? {
    val trimmed = raw.trim()
    if (trimmed.isEmpty() || trimmed.equals("auto", ignoreCase = true)) return null
    val primary = trimmed.split('-', '_', '.', '@').firstOrNull()?.lowercase(Locale.ROOT) ?: return null
    return when (primary) {
      "c", "posix" -> null
      "en" -> Locale.US
      "de" -> Locale.GERMAN
      "es" -> Locale.forLanguageTag("es")
      "fr" -> Locale.FRENCH
      "ja" -> Locale.JAPANESE
      "pt" -> Locale.forLanguageTag("pt-BR")
      else -> Locale.forLanguageTag(trimmed.replace('_', '-')).takeIf { it.language.isNotEmpty() }
    }
  }
}
