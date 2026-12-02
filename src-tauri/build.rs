use std::env;
use std::fs;
use std::path::Path;

fn main() {
    // An 8 MB main-thread stack on Windows (the default is 1 MB). In a debug
    // build the `generate_handler!` dispatcher gives every command its own
    // stack slot, so its one frame is ~805 KB, and a command that arrives
    // while `create_window` is still pumping messages runs on top of that:
    // `tauri dev` died with STATUS_STACK_OVERFLOW on 2026-12-02 (measured with
    // cdb `kf`: 1,017,376 of 1,048,576 bytes in use). Release builds overlap
    // those slots; the reserve costs address space only, not memory.
    if env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows")
        && env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc")
    {
        println!("cargo:rustc-link-arg-bins=/STACK:8388608");
    }

    // Load .env file from project root to inject admin IDs at compile time
    let manifest_dir = env::var("CARGO_MANIFEST_DIR").unwrap_or_default();
    let project_root = Path::new(&manifest_dir).parent().unwrap_or(Path::new("."));

    // Keys we want to extract from .env or environment variables
    let allowed_keys = vec![
        "TWITCH_APP_CLIENT_ID",
        "TWITCH_APP_CLIENT_SECRET",
        "TWITCH_ANDROID_CLIENT_ID",
        "TWITCH_WEB_CLIENT_ID",
        // Kick OAuth app (Authorization Code + PKCE). Read at compile time the
        // same way as the Twitch keys; the code uses option_env! so a build
        // without them still compiles (Kick connect just reports "not configured").
        "KICK_APP_CLIENT_ID",
        "KICK_APP_CLIENT_SECRET",
        // StreamNook's own database address and its publishable (bundle-shipped,
        // not secret) key: the core reads the member and cosmetics registries
        // itself (services::streamnook_backend), and derives the `sn-relay`
        // route from the URL (services/sn_transport.rs). option_env! in both,
        // so a build without them still compiles and simply reads nothing.
        "VITE_SUPABASE_URL",
        "VITE_SUPABASE_ANON_KEY",
    ];

    // Try loading from project root .env file
    let env_path = project_root.join(".env");
    if env_path.exists() {
        if let Ok(contents) = fs::read_to_string(&env_path) {
            for line in contents.lines() {
                let line = line.trim();
                // Skip comments and empty lines
                if line.is_empty() || line.starts_with('#') {
                    continue;
                }

                // Parse KEY=VALUE
                if let Some((key, value)) = line.split_once('=') {
                    let key = key.trim();
                    let value = value.trim().trim_matches('"').trim_matches('\'');

                    // Only pass through specific variables we need
                    if allowed_keys.contains(&key) {
                        println!("cargo:rustc-env={}={}", key, value);
                    }
                }
            }
        }
    }

    // Also check if env vars are already set (e.g., from CI)
    // This takes precedence over .env file
    for key in &allowed_keys {
        if let Ok(val) = env::var(key) {
            println!("cargo:rustc-env={}={}", key, val);
        }
    }

    // Tell Cargo to rerun this build script if .env changes
    println!("cargo:rerun-if-changed=../.env");
    for key in allowed_keys {
        println!("cargo:rerun-if-env-changed={}", key);
    }

    ensure_potoken_bundle(&manifest_dir);

    declare_ios_fixtures(project_root);

    link_common_controls_v6_for_tests();

    link_cef_next_to_the_executable();

    if env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("ios") {
        declare_ios_cfg_aliases();
        return;
    }

    tauri_build::build()
}

/// iOS only: the cfg aliases `tauri_build::build()` would declare.
///
/// The iOS core builds without the real `tauri` (see the iOS table in
/// Cargo.toml), and tauri-build cannot run without it: it reads the
/// `DEP_TAURI_DEV` value only a direct dependent of `tauri` receives, and
/// panics when it is missing. Its manifest and ACL steps have nothing to do
/// there either. What the crate still needs from it are the aliases that
/// `#[cfg(desktop)]` / `#[cfg(mobile)]` sites test, with the values Tauri
/// gives a mobile target. `dev` is declared and never set: the iOS core is a
/// release library with no dev server.
fn declare_ios_cfg_aliases() {
    println!("cargo:rustc-check-cfg=cfg(desktop)");
    println!("cargo:rustc-check-cfg=cfg(mobile)");
    println!("cargo:rustc-check-cfg=cfg(dev)");
    println!("cargo:rustc-cfg=mobile");
}

/// `sn_ios_fixtures` is set when the iPhone app's chat fixtures are in this tree.
///
/// The chat fixture test in `irc_service.rs` embeds
/// `ios/Tests/Fixtures/chat-inputs.json` with `include_str!`. The phone tree
/// carries `ios/`; the desktop repo does not, and without this the whole lib
/// test build fails on the missing file instead of skipping one module.
fn declare_ios_fixtures(project_root: &Path) {
    println!("cargo:rustc-check-cfg=cfg(sn_ios_fixtures)");
    let inputs = project_root.join("ios").join("Tests").join("Fixtures").join("chat-inputs.json");
    if inputs.exists() {
        println!("cargo:rustc-cfg=sn_ios_fixtures");
        println!("cargo:rerun-if-changed=../ios/Tests/Fixtures/chat-inputs.json");
    }
}

/// Linux only: let the executable find `libcef.so` in its own directory.
///
/// The Linux build runs on the Chromium Embedded Framework, which is linked
/// dynamically; `cef-dll-sys` copies the whole CEF distribution (`libcef.so`,
/// `*.pak`, `locales/`, `icudtl.dat`, the sandbox helper) next to the binary
/// in `target/<profile>/`, and the bundles keep that layout. Without an
/// `$ORIGIN` rpath the loader would look for the library on the system path
/// and the app would not start. Tauri's unreleased CEF branch does this in
/// `tauri-build`; the published one does not, so the app does it itself.
fn link_cef_next_to_the_executable() {
    let target_os = env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    if target_os != "linux" {
        return;
    }
    println!("cargo:rustc-link-arg=-Wl,-rpath,$ORIGIN");
}

/// Windows/MSVC only: give every linked executable a Common-Controls v6 dependency.
///
/// `tauri_build::build()` compiles a resource carrying the app manifest (comctl32
/// v6 dependency) and emits it as `rustc-link-arg-bins`, so the `StreamNook` bin
/// AND its test harness carry it embedded. The `streamnook_lib` unit-test
/// executable is not a bin, so it links with no manifest at all. That binary still
/// imports `comctl32!TaskDialogIndirect` through tauri-plugin-dialog / rfd, which
/// only comctl32 v6 exports; with no manifest the loader binds the System32 v5
/// comctl32 and the process dies at load with STATUS_ENTRYPOINT_NOT_FOUND
/// (0xC0000139) before a single test runs. `cargo:rustc-link-arg-tests` does not
/// help: cargo applies it to `[[test]]` targets only, never to lib unit tests.
///
/// `/MANIFESTDEPENDENCY` makes link.exe generate that dependency in its own
/// manifest, written as `<exe>.manifest` next to the output (link.exe's default
/// `/MANIFEST` mode). The loader honours that side file for an executable with no
/// embedded manifest, which is exactly the lib unit-test case. For the bin the
/// embedded manifest from tauri-build's resource wins and the side file is inert,
/// so this is deliberately NOT `/MANIFEST:EMBED`: embedding here would give the
/// bin two RT_MANIFEST resources and fail the link (CVT1100 duplicate resource).
fn link_common_controls_v6_for_tests() {
    let target_os = env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    let target_env = env::var("CARGO_CFG_TARGET_ENV").unwrap_or_default();
    if target_os != "windows" || target_env != "msvc" {
        return;
    }
    println!(
        "cargo:rustc-link-arg=/MANIFESTDEPENDENCY:type='win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'"
    );
}

/// Keep the PO token bundle present and in step with its source.
///
/// `youtube_potoken.rs` embeds `potoken/mint.bundle.js` with `include_str!`, so it
/// must exist BEFORE this crate compiles, and it must match `mint.mjs` or playback
/// resolves through stale logic.
///
/// The bundle is generated (esbuild) and deliberately NOT committed: ~700KB of
/// minified output that rewrites wholesale on any source edit, which buries real
/// diffs in the history and cannot be merged by hand.
///
/// Built HERE rather than trusting that `npm run build:potoken` already ran. The
/// npm prebuild hook does cover `npm run tauri build`, but a bare `cargo build`
/// does not, and that failure surfaces as an unexplained `include_str!` error
/// pointing at a file nobody deleted. Regenerating costs ~100ms and only happens
/// when the source is newer than the output.
fn ensure_potoken_bundle(manifest_dir: &str) {
    let src = Path::new(manifest_dir).join("potoken").join("mint.mjs");
    let out = Path::new(manifest_dir).join("potoken").join("mint.bundle.js");
    // Rebuild whenever the source changes, not just when the output is absent.
    println!("cargo:rerun-if-changed=potoken/mint.mjs");
    if !src.exists() {
        return;
    }

    let up_to_date = match (fs::metadata(&out), fs::metadata(&src)) {
        (Ok(o), Ok(s)) => match (o.modified(), s.modified()) {
            (Ok(om), Ok(sm)) => om >= sm,
            _ => false,
        },
        _ => false,
    };
    if up_to_date {
        return;
    }

    let root = Path::new(manifest_dir).parent().unwrap_or(Path::new(".."));
    let npm = if cfg!(windows) { "npm.cmd" } else { "npm" };
    let ran = std::process::Command::new(npm)
        .args(["run", "build:potoken"])
        .current_dir(root)
        .status();

    match ran {
        Ok(status) if status.success() => {}
        _ => {
            // A stale bundle still builds and still plays; a missing one cannot
            // compile at all, so only that case is fatal, and it says what to run.
            if !out.exists() {
                panic!(
                    "potoken/mint.bundle.js is missing and `npm run build:potoken`                      could not generate it. Run that from the project root, then build again."
                );
            }
            println!(
                "cargo:warning=could not regenerate potoken/mint.bundle.js;                  building with the existing one"
            );
        }
    }
}
