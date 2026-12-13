package app.streamnook

/**
 * Tells the Rust core how short of memory Android says it is
 * (src-tauri/src/memory_purge.rs). A plain `object`, like NotifyBridge, so the
 * native symbol is exactly `Java_app_streamnook_MemoryBridge_trim`.
 */
object MemoryBridge {
  init {
    System.loadLibrary("streamnook_lib")
  }

  /**
   * `level` is the one `onTrimMemory` was given. Rust drops its caches for a
   * cached app or a critical shortage and does nothing for the rest. Returns at
   * once, so the main thread may call it.
   */
  external fun trim(level: Int)
}
