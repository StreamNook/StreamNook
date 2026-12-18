package app.streamnook

import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import java.lang.ref.WeakReference

/**
 * Lightweight task-root anchor activity so StreamNook stays visible in Android's
 * Recents / App Switcher while [MainActivity] is playing in Picture-in-Picture
 * (SN-540).
 *
 * In AOSP (`RecentTasks.isVisibleRecentTask`), a task whose sole activity enters
 * `WINDOWING_MODE_PINNED` is unconditionally hidden from Recents. Keeping this
 * anchor below [MainActivity] (both sharing default taskAffinity with
 * `singleTask`) makes Android push [MainActivity] above this anchor on launch
 * and split [MainActivity] into the pinned PiP task on PiP entry while leaving
 * this anchor in the fullscreen Recents task. Tapping StreamNook in Recents
 * brings the existing singleTask [MainActivity] back out of PiP without ever
 * spawning a second WebView instance.
 */
class LauncherActivity : Activity() {
  // True between issuing startActivity(MainActivity) and actually stopping, so
  // the synchronous onResume() inside the cold-start ClientTransaction never
  // double-launches or finishes the anchor before MainActivity.onCreate runs.
  private var awaitingInitialLaunch = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    anchorTaskId = taskId
    anchorRef = WeakReference(this)
    setOwnRecentsExcluded(false)
    if (savedInstanceState == null) {
      awaitingInitialLaunch = true
      launchOrFocusMain()
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    anchorTaskId = taskId
    anchorRef = WeakReference(this)
    if (!MainActivity.hasLiveOwner()) {
      setOwnRecentsExcluded(false)
    }
    awaitingInitialLaunch = true
    launchOrFocusMain()
  }

  override fun onResume() {
    super.onResume()
    anchorTaskId = taskId
    anchorRef = WeakReference(this)
    if (awaitingInitialLaunch) {
      return
    }
    if (!MainActivity.hasLiveOwner()) {
      // Fresh start or process-death restore from Recents: ensure this task is
      // visible in Recents again before launching MainActivity inside it.
      setOwnRecentsExcluded(false)
    }
    awaitingInitialLaunch = true
    launchOrFocusMain()
  }

  override fun onStop() {
    super.onStop()
    awaitingInitialLaunch = false
  }

  override fun onDestroy() {
    if (anchorTaskId == taskId) anchorTaskId = -1
    if (anchorRef?.get() === this) anchorRef = null
    super.onDestroy()
  }

  private fun setOwnRecentsExcluded(excluded: Boolean) {
    setTaskExcluded(this, taskId, excluded)
  }

  private fun launchOrFocusMain() {
    // If MainActivity was split into a separate PiP task, bring its existing
    // task forward so Android expands it out of PiP cleanly.
    if (MainActivity.bringExistingToFront(this, taskId)) {
      overridePendingTransition(0, 0)
      return
    }
    val intent = Intent(this, MainActivity::class.java)
    startActivity(intent)
    overridePendingTransition(0, 0)
  }

  companion object {
    @Volatile
    private var anchorTaskId: Int = -1

    @Volatile
    private var anchorRef: WeakReference<LauncherActivity>? = null

    internal fun taskIdOf(task: ActivityManager.AppTask): Int {
      return try {
        val info = task.taskInfo ?: return -1
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          info.taskId
        } else {
          @Suppress("DEPRECATION")
          info.id
        }
      } catch (_: Exception) {
        -1
      }
    }

    private fun setTaskExcluded(context: Context, targetTaskId: Int, excluded: Boolean) {
      if (targetTaskId <= 0) return
      val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return
      for (task in am.appTasks) {
        if (taskIdOf(task) == targetTaskId) {
          try {
            task.setExcludeFromRecents(excluded)
          } catch (_: Exception) {
            /* best effort across OEMs */
          }
          break
        }
      }
    }

    /**
     * Keep exactly one StreamNook entry in Android Recents:
     * - While [MainActivity] is in PiP, the anchor task stays visible in
     *   Recents (`exclude = false`).
     * - Whenever [MainActivity] is NOT in PiP (both expanded and dismissed via
     *   X) in a split task (`anchorTaskId != main.taskId`), hide the anchor
     *   task (`exclude = true`) so Recents never shows duplicate StreamNook cards.
     */
    fun syncRecentsVisibility(main: MainActivity, inPip: Boolean) {
      val anchorId = anchorTaskId
      if (anchorId <= 0 || anchorId == main.taskId) return
      setTaskExcluded(main, anchorId, !inPip)
    }

    /**
     * Cleanly finish the anchor task when [MainActivity] finishes (e.g. swiped
     * away from Recents or bounced on an unsupported link) so no hidden anchor
     * task lingers behind.
     */
    fun finishAnchor(main: MainActivity) {
      val anchorId = anchorTaskId
      val act = anchorRef?.get()
      if (anchorId > 0 && anchorId != main.taskId) {
        val am = main.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        if (am != null) {
          for (task in am.appTasks) {
            if (taskIdOf(task) == anchorId) {
              try {
                task.finishAndRemoveTask()
              } catch (_: Exception) {
                /* best effort */
              }
              break
            }
          }
        }
      }
      if (act != null && !act.isFinishing && !act.isDestroyed) {
        act.runOnUiThread {
          try {
            act.finish()
          } catch (_: Exception) {
            /* already finishing */
          }
        }
      }
    }
  }
}
