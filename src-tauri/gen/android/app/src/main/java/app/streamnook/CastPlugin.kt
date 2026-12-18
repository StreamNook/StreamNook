package app.streamnook

import android.app.Activity
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class CastLoadArgs {
  lateinit var url: String
  var segmentFormat: String = "ts"
  var audioOnly: Boolean = false
  var title: String = ""
  var subtitle: String = ""
  var custom: String = "{}"
}

@InvokeArg
class CastControlArgs {
  lateinit var action: String
}

@InvokeArg
class TvTileArg {
  lateinit var id: String
  lateinit var url: String
  var volume: Float = 1f
  var muted: Boolean = false
}

@InvokeArg
class TvAudioArgs {
  lateinit var id: String
  var volume: Float = 1f
  var muted: Boolean = false
}

@InvokeArg
class SecondScreenArgs {
  var on: Boolean? = null
}

@InvokeArg
class TvTilesArgs {
  lateinit var tiles: Array<TvTileArg>
  var focused: String? = null
}

/**
 * Rust's handle on [CastRemote] (`cast_plugin.rs` calls these through
 * `run_mobile_plugin`). The page never calls this plugin directly: plugin
 * commands need an ACL grant an app-local plugin does not get, so the page goes
 * through app commands that forward here, the same as TwitchLoginPlugin.
 *
 * Everything hops to the main thread, where the Cast SDK insists on being called.
 */
@TauriPlugin
class CastPlugin(private val activity: Activity) : Plugin(activity) {
  @Command
  fun showPicker(invoke: Invoke) {
    activity.runOnUiThread {
      if (CastRemote.showPicker(activity)) invoke.resolve() else invoke.reject("Casting isn't available on this phone")
    }
  }

  @Command
  fun load(invoke: Invoke) {
    val args = invoke.parseArgs(CastLoadArgs::class.java)
    activity.runOnUiThread {
      val sent = CastRemote.load(args.url, args.segmentFormat, args.audioOnly, args.title, args.subtitle, args.custom)
      if (sent) invoke.resolve() else invoke.reject("No cast session")
    }
  }

  @Command
  fun control(invoke: Invoke) {
    val args = invoke.parseArgs(CastControlArgs::class.java)
    activity.runOnUiThread {
      if (CastRemote.command(args.action)) invoke.resolve() else invoke.reject("No cast session")
    }
  }

  @Command
  fun tvTiles(invoke: Invoke) {
    val args = invoke.parseArgs(TvTilesArgs::class.java)
    activity.runOnUiThread {
      val list = args.tiles.map { TvScreen.Source(it.id, it.url, it.volume, it.muted) }
      if (TvScreen.setTiles(list, args.focused)) invoke.resolve() else invoke.reject("No TV to show on")
    }
  }

  @Command
  fun tvAudio(invoke: Invoke) {
    val args = invoke.parseArgs(TvAudioArgs::class.java)
    activity.runOnUiThread {
      TvScreen.setAudio(args.id, args.volume, args.muted)
      invoke.resolve()
    }
  }

  @Command
  fun tvChat(invoke: Invoke) {
    activity.runOnUiThread {
      if (TvScreen.showChat()) invoke.resolve() else invoke.reject("No second screen to show chat on")
    }
  }

  @Command
  fun tvSecondScreen(invoke: Invoke) {
    val args = invoke.parseArgs(SecondScreenArgs::class.java)
    activity.runOnUiThread {
      args.on?.let { TvScreen.setSecondScreen(it) }
      invoke.resolve(JSObject().put("on", TvScreen.secondScreenOn()))
    }
  }

  @Command
  fun tvHide(invoke: Invoke) {
    activity.runOnUiThread {
      TvScreen.hide()
      invoke.resolve()
    }
  }

  @Command
  fun tvControl(invoke: Invoke) {
    val args = invoke.parseArgs(CastControlArgs::class.java)
    activity.runOnUiThread {
      if (TvScreen.control(args.action)) invoke.resolve() else invoke.reject("Nothing playing on the TV")
    }
  }

  @Command
  fun openMirroring(invoke: Invoke) {
    activity.runOnUiThread {
      invoke.resolve(JSObject().put("opened", CastRemote.openMirroring(activity)))
    }
  }
}
