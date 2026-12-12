# fxtranslate, vendored for StreamNook

- **Upstream:** `fxtranslate` 0.5.0 on crates.io, by Greg Tatum (Mozilla),
  commit `f2f77cd302bf616367aaf836c034af23dff6266f` of
  <https://github.com/gregtatum/translations> (`inference-rs/crates/fxtranslate`).
- **License:** MPL-2.0, full text in `LICENSE`. Every file here, changed or new,
  stays under MPL-2.0, and this folder is its source form.

## What differs

| File | Change |
| --- | --- |
| `src/gemm.rs` | Rewritten in plain Rust: `avx2`, `ssse3`, `dotprod`, `neon` and scalar kernels picked at run time, all exact. Upstream compiles a C++ kernel for one processor level, which crashes on older chips, does not build with MSVC, and rounds on PCs. |
| `src/spm.rs` | `decode` turns byte pieces (`<0x2B>`) back into text. Upstream prints them. |
| `src/lib.rs`, `Cargo.toml`, `build.rs` | Trimmed to the engine. |
| `cache`, `fetch`, `lang`, `loader`, `remote`, `route`, `vendor/` | Left out: downloads, model choice and the C++ headers. StreamNook does its own in `src/services/chat_translate/`. |

The other source files are upstream's, unchanged.

## Updating

Copy the unchanged files from the new release, re-apply the `spm.rs` change, run
`cargo test` here on x86 and on ARM, then check that the model catalog
(`src/services/chat_translate/models.json`) still names a model version the
release supports.
