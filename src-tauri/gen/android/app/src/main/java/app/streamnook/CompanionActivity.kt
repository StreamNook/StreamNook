package app.streamnook

import android.app.Activity
import android.os.Bundle
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/**
 * The stream's window on a dual-screen handheld's other screen, for a display
 * that refuses a Presentation. Launched onto that display by [TvScreen]; it only
 * ever holds the tile grid, and it hands it to TvScreen (which owns the players)
 * rather than owning any itself.
 */
class CompanionActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    val view = TvScreen.newGrid(this)
    setContentView(view)
    WindowCompat.setDecorFitsSystemWindows(window, false)
    WindowInsetsControllerCompat(window, view).apply {
      systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      hide(WindowInsetsCompat.Type.systemBars())
    }
    TvScreen.onCompanionCreated(this, view)
  }

  override fun onDestroy() {
    TvScreen.onCompanionDestroyed(this)
    super.onDestroy()
  }
}
