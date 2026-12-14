//! HARD RULE: `Cargo.toml` and `tauri.conf.json` must carry the SAME version.
//!
//! Two different values are read at runtime and both are reported as "the app
//! version": `env!("CARGO_PKG_VERSION")` (Cargo.toml, compiled into the binary)
//! and `app.package_info().version` (the merged Tauri config).
//!
//! `tauri.android.conf.json` is deliberately NOT checked: the Android app
//! versions independently (0.1.x against the desktop 8.x), and that override
//! feeds Gradle without ever reaching Cargo. Keeping the two number spaces
//! apart is the point, so asserting they match would be wrong.

const CARGO_TOML: &str = include_str!("../Cargo.toml");
const TAURI_CONF: &str = include_str!("../tauri.conf.json");

/// The first `version = "..."` at the start of a line, which in a manifest with
/// a `[package]` section first is the package version and not a dependency's.
fn cargo_version(src: &str) -> Option<&str> {
    src.lines()
        .map(str::trim_end)
        .find_map(|line| {
            let rest = line.strip_prefix("version")?;
            let rest = rest.trim_start().strip_prefix('=')?;
            let rest = rest.trim_start().strip_prefix('"')?;
            rest.split('"').next()
        })
}

/// The top-level `"version": "..."` from the Tauri config. Read as text rather
/// than parsed, so this test pulls in no JSON dependency; the config has one
/// such key and the release scripts rewrite it in place.
fn conf_version(src: &str) -> Option<&str> {
    src.lines().map(str::trim).find_map(|line| {
        let rest = line.strip_prefix("\"version\"")?;
        let rest = rest.trim_start().strip_prefix(':')?;
        let rest = rest.trim_start().strip_prefix('"')?;
        rest.split('"').next()
    })
}

#[test]
fn cargo_and_tauri_config_versions_match() {
    let cargo = cargo_version(CARGO_TOML)
        .expect("src-tauri/Cargo.toml has no `version = \"...\"` line; did the layout change?");
    let conf = conf_version(TAURI_CONF)
        .expect("src-tauri/tauri.conf.json has no `\"version\": \"...\"` key; did it move?");

    assert_eq!(
        cargo, conf,
        "\n\nVersion drift: src-tauri/Cargo.toml says {cargo}, src-tauri/tauri.conf.json says \
         {conf}.\n\nThese are BOTH reported as the app version at runtime, and CI takes the \
         release version from Cargo.toml only, so a release would ship as v{cargo} while every \
         client told the dashboard {conf}. Bump both (scripts/increment-version.js does all \
         three files, package.json included).\n"
    );
}

#[test]
fn version_parsers_read_the_expected_shapes() {
    assert_eq!(
        cargo_version("[package]\nname = \"StreamNook\"\nversion = \"1.2.3\"\n"),
        Some("1.2.3")
    );
    assert_eq!(
        cargo_version("[package]\nversion = \"1.2.3\"\n\n[dependencies]\nserde = { version = \"1\" }\n"),
        Some("1.2.3")
    );
    assert_eq!(cargo_version("[package]\nname = \"x\"\n"), None);

    assert_eq!(
        conf_version("{\n  \"productName\": \"StreamNook\",\n  \"version\": \"4.5.6\",\n}"),
        Some("4.5.6")
    );
    assert_eq!(conf_version("{\n  \"identifier\": \"x\"\n}"), None);
}
