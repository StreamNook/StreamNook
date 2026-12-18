//! Why the Twitch sign-in ended, when StreamNook ended it rather than the user.
//!
//! Adding a scope to `SCOPES` leaves every stored token short of a permission,
//! and the token check answers that by clearing every account (see
//! `TwitchService::verify_token_health`). Being signed out with no word of why
//! reads as a bug, so that check records the reason here.
//!
//! The reason rides the Twitch row of the account roster (`account_roster`),
//! which every window reads with `get_account_roster` and Rust pushes on
//! change, so a window opened later still knows. It is kept on disk as well:
//! closing the app before signing in must not lose it. It ends when a sign-in
//! stores a token that carries every scope.
//!
//! On disk it is sealed by the token vault like the sign-in it speaks for, so
//! it belongs to this install: a copy a backup restores onto a fresh install
//! cannot be opened there and is dropped (see `token_vault::Lost`). A first
//! launch must never say "again".

use std::fs;
use std::io;
use std::sync::atomic::{AtomicBool, Ordering};

use serde::{Deserialize, Serialize};

use crate::services::token_vault::CachedCredential;

/// Why StreamNook needs the user to sign in to Twitch again.
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum SignInReason {
    /// StreamNook now asks Twitch for a permission the stored sign-in never
    /// granted, so that sign-in was cleared.
    NewPermissions,
    /// Twitch rejected the stored token and refreshing it failed, so the user
    /// needs to sign in again to reconnect chat and account actions (SN-742).
    SessionExpired,
}

impl SignInReason {
    pub const ALL: &'static [SignInReason] = &[
        SignInReason::NewPermissions,
        SignInReason::SessionExpired,
    ];

    pub fn sentence_key(self) -> &'static str {
        match self {
            SignInReason::NewPermissions => "rs-twitch-signin-new-permissions-sentence",
            SignInReason::SessionExpired => "rs-twitch-signin-session-expired-sentence",
        }
    }

    pub fn short_key(self) -> &'static str {
        match self {
            SignInReason::NewPermissions => "rs-twitch-signin-new-permissions-short",
            SignInReason::SessionExpired => "rs-twitch-signin-session-expired-short",
        }
    }

    /// The reason spoken to the viewer as a full sentence, translated into the active locale.
    pub fn sentence_text(self) -> String {
        crate::services::i18n::t(self.sentence_key())
    }

    /// The reason as a short line, translated into the active locale.
    pub fn short_text(self) -> String {
        crate::services::i18n::t(self.short_key())
    }

    /// The reason spoken to the viewer as a full sentence, for a signed-out
    /// screen.
    pub fn sentence(self) -> &'static str {
        match self {
            SignInReason::NewPermissions => "Twitch needs you to sign in again for new features.",
            SignInReason::SessionExpired => "Your Twitch session expired. Sign in again to reconnect chat.",
        }
    }

    /// The reason as a short line, for a row that already says "Twitch".
    pub fn short(self) -> &'static str {
        match self {
            SignInReason::NewPermissions => "Sign in again for new features",
            SignInReason::SessionExpired => "Session expired, sign in again",
        }
    }
}

/// Sealed beside the token files. Read from disk until one read settles it;
/// memory is the answer after that.
static REASON: CachedCredential<SignInReason> = CachedCredential::new(".twitch_signin_owed");

/// Where builds before the vault kept the reason, as plain JSON. A backup
/// restored it onto fresh installs, so it is deleted unread.
const PLAIN_FILE_NAME: &str = ".twitch_signin_reason";

fn drop_plain_file() {
    static DROPPED: AtomicBool = AtomicBool::new(false);
    if DROPPED.load(Ordering::Acquire) {
        return;
    }
    // Before setup resolves the mobile data dir, the path is not the real one.
    #[cfg(any(target_os = "android", target_os = "ios"))]
    if crate::services::app_paths::mobile_base().is_none() {
        return;
    }
    let Ok(dir) = crate::services::twitch_service::get_app_data_dir() else {
        return;
    };
    match fs::remove_file(dir.join(PLAIN_FILE_NAME)) {
        Ok(()) => log::info!("[Auth] Deleted the unsealed Twitch sign-in reason"),
        Err(e) if e.kind() == io::ErrorKind::NotFound => {}
        Err(e) => {
            log::warn!("[Auth] Could not delete the unsealed Twitch sign-in reason: {e}");
            return;
        }
    }
    DROPPED.store(true, Ordering::Release);
}

/// Why Twitch is waiting on a new sign-in, if StreamNook ended the last one.
pub fn current() -> Option<SignInReason> {
    drop_plain_file();
    REASON.cell().lock().map(|reason| *reason).unwrap_or(None)
}

/// Record that the user has to sign in to Twitch again, and why.
pub fn require(reason: SignInReason) {
    set(Some(reason));
}

/// A sign-in with every scope landed, so nothing is owed any more.
pub fn clear() {
    set(None);
}

fn set(next: Option<SignInReason>) {
    drop_plain_file();
    let changed = match REASON.cell().lock() {
        Ok(mut reason) => {
            let changed = *reason != next;
            *reason = next;
            changed
        }
        Err(_) => false,
    };
    if !changed {
        return;
    }
    match next {
        Some(reason) => {
            if let Err(e) = REASON.store(&reason) {
                log::warn!("[Auth] Could not save the Twitch sign-in reason: {e:#}");
            }
        }
        None => REASON.remove_file(),
    }
    crate::services::account_roster::notify();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reason_reaches_the_page_in_snake_case() {
        let json = serde_json::to_string(&SignInReason::NewPermissions).unwrap();
        assert_eq!(json, "\"new_permissions\"");
    }

    #[test]
    fn every_reason_has_both_wordings() {
        let reason = SignInReason::NewPermissions;
        assert_eq!(reason.sentence(), "Twitch needs you to sign in again for new features.");
        assert_eq!(reason.short(), "Sign in again for new features");
        assert_eq!(reason.sentence_text(), reason.sentence());
        assert_eq!(reason.short_text(), reason.short());
        let expired = SignInReason::SessionExpired;
        assert_eq!(expired.sentence(), "Your Twitch session expired. Sign in again to reconnect chat.");
        assert_eq!(expired.short(), "Session expired, sign in again");
        assert_eq!(expired.sentence_text(), expired.sentence());
        assert_eq!(expired.short_text(), expired.short());
    }

    #[test]
    fn every_reason_key_resolves_in_every_locale() {
        for &locale in sn_i18n::LocaleId::ALL {
            let tr = sn_i18n::Translator::new(locale);
            for &reason in SignInReason::ALL {
                assert!(
                    tr.try_t(reason.sentence_key()).is_some(),
                    "{:?} missing {}",
                    locale,
                    reason.sentence_key()
                );
                assert!(
                    tr.try_t(reason.short_key()).is_some(),
                    "{:?} missing {}",
                    locale,
                    reason.short_key()
                );
            }
        }
    }
}
