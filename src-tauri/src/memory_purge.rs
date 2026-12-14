//! Drops the core's in-memory caches when a phone is short of memory: from
//! `ios_ffi::lifecycle` on a memory warning, and from `MainActivity.onTrimMemory`
//! on Android. Only caches that refill on their own go; live chat state stays.

#[cfg(target_os = "android")]
use jni::{objects::JObject, sys::jint, JNIEnv};

/// Android's `ComponentCallbacks2` levels that mean the system is short of
/// memory. `TRIM_MEMORY_UI_HIDDEN` (20) only says the app left the screen, and
/// the caches are wanted again when it comes back.
#[cfg(any(target_os = "android", test))]
const RUNNING_CRITICAL: i32 = 15;
#[cfg(any(target_os = "android", test))]
const BACKGROUND: i32 = 40;

#[cfg(any(target_os = "android", test))]
fn short_of_memory(level: i32) -> bool {
    level == RUNNING_CRITICAL || level >= BACKGROUND
}

/// The in-memory caches that refill on their own: channel emote sets, badge
/// and profile caches, 7TV cosmetics and pictures, BTTV Pro badges and emoji
/// images. Live chat state (the joined channels' emotes, personal emotes) is
/// kept, so nothing on screen loses what it shows.
#[cfg(mobile)]
pub(crate) async fn purge() {
    use tauri::Manager;

    if let Some(app) = crate::services::providers::app_handle() {
        if let Some(emotes) = app.try_state::<crate::commands::emotes::EmoteServiceState>() {
            emotes.0.read().await.clear_cache().await;
        }
    }
    if let Err(e) = crate::commands::badge_service::clear_badge_cache_unified().await {
        log::debug!("[Memory] badge caches not cleared: {e}");
    }
    let _ = crate::commands::profile_cache::clear_profile_cache().await;
    crate::services::seventv_cosmetics_resolver::clear();
    crate::services::seventv_cosmetics_resolver::clear_pictures();
    crate::services::bttv_pro_service::clear_cache().await;
    crate::commands::app::clear_emoji_cache();
    crate::services::chat_translate::free_memory().await;
    log::info!("[Memory] in-memory caches dropped");
}

/// `MemoryBridge.trim`, on the main thread: the work runs on the core's own
/// threads, so this returns at once.
#[cfg(target_os = "android")]
#[no_mangle]
pub extern "system" fn Java_app_streamnook_MemoryBridge_trim<'local>(
    _env: JNIEnv<'local>,
    _this: JObject<'local>,
    level: jint,
) {
    if !short_of_memory(level) {
        return;
    }
    log::info!("[Memory] Android is short of memory (level {level}); dropping the in-memory caches");
    tauri::async_runtime::spawn(purge());
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_real_pressure_drops_the_caches() {
        for level in [15, 40, 60, 80] {
            assert!(short_of_memory(level), "{level}");
        }
        for level in [0, 5, 10, 20] {
            assert!(!short_of_memory(level), "{level}");
        }
    }

    #[test]
    fn both_phones_reach_the_same_purge() {
        assert!(include_str!("ios_ffi.rs").contains("spawn(crate::memory_purge::purge())"));
        let activity = include_str!("../gen/android/app/src/main/java/app/streamnook/MainActivity.kt");
        assert!(activity.contains("override fun onTrimMemory(level: Int)"));
        assert!(activity.contains("MemoryBridge.trim(level)"));
        let bridge = include_str!("../gen/android/app/src/main/java/app/streamnook/MemoryBridge.kt");
        assert!(bridge.contains("object MemoryBridge"));
        assert!(bridge.contains("external fun trim(level: Int)"));
    }
}
