//! Plugin changelogs: parsing a `CHANGELOG.md` into releases and picking the
//! ones newer than an installed version. Pure; fetching lives in `install.rs`.

use semver::Version;
use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Release {
    pub version: String,
    pub date: Option<String>,
    pub body: String,
}

fn opens_or_closes_fence(line: &str) -> bool {
    let trimmed = line.trim_start();
    trimmed.starts_with("```") || trimmed.starts_with("~~~")
}

fn is_iso_date(text: &str) -> bool {
    let bytes = text.as_bytes();
    bytes.len() == 10
        && bytes.iter().enumerate().all(|(i, b)| match i {
            4 | 7 => *b == b'-',
            _ => b.is_ascii_digit(),
        })
}

fn heading_parts(line: &str) -> Option<(String, Option<String>)> {
    let rest = line.strip_prefix("## ")?.trim();
    let token = rest.split_whitespace().next()?;
    Version::parse(token).ok()?;
    let after = rest[token.len()..].trim();
    let date = after
        .strip_prefix('(')
        .and_then(|inner| inner.split(')').next())
        .map(str::trim)
        .filter(|d| is_iso_date(d))
        .map(str::to_string);
    Some((token.to_string(), date))
}

pub fn parse(markdown: &str) -> Vec<Release> {
    let mut releases: Vec<Release> = Vec::new();
    let mut current: Option<(String, Option<String>, Vec<&str>)> = None;
    let mut in_fence = false;

    fn finish(current: Option<(String, Option<String>, Vec<&str>)>, out: &mut Vec<Release>) {
        if let Some((version, date, lines)) = current {
            out.push(Release {
                version,
                date,
                body: lines.join("\n").trim().to_string(),
            });
        }
    }

    for raw in markdown.split('\n') {
        let line = raw.strip_suffix('\r').unwrap_or(raw);
        if opens_or_closes_fence(line) {
            in_fence = !in_fence;
        }
        if !in_fence && line.starts_with("## ") {
            finish(current.take(), &mut releases);
            current = heading_parts(line).map(|(version, date)| (version, date, Vec::new()));
            continue;
        }
        if let Some((_, _, lines)) = current.as_mut() {
            lines.push(line);
        }
    }
    finish(current, &mut releases);
    releases
}

fn sort_newest_first(releases: &mut [Release]) {
    releases.sort_by(|a, b| {
        let va = Version::parse(&a.version).ok();
        let vb = Version::parse(&b.version).ok();
        vb.cmp(&va)
    });
}

/// Releases newer than `installed`, newest first. An installed version that is
/// missing or not semver means every release is returned.
pub fn newer_than(releases: Vec<Release>, installed: Option<&str>) -> Vec<Release> {
    let floor = installed.and_then(|v| Version::parse(v.trim()).ok());
    let mut kept: Vec<Release> = releases
        .into_iter()
        .filter(|r| match (&floor, Version::parse(&r.version)) {
            (Some(floor), Ok(version)) => version > *floor,
            _ => true,
        })
        .collect();
    sort_newest_first(&mut kept);
    kept
}

/// Whether the changelog already lists `version` (or something newer). A
/// changelog that does not is stale next to the index and is never cached.
pub fn covers(markdown: &str, version: &str) -> bool {
    let Ok(wanted) = Version::parse(version) else {
        return true;
    };
    parse(markdown)
        .iter()
        .filter_map(|r| Version::parse(&r.version).ok())
        .any(|v| v >= wanted)
}

#[cfg(test)]
mod tests {
    use super::*;

    const DROPS_FARMER: &str = include_str!("testdata/drops_farmer_changelog.md");

    #[test]
    fn the_real_drops_farmer_changelog_parses_newest_first_with_dates() {
        let releases = parse(DROPS_FARMER);
        assert_eq!(releases.first().map(|r| r.version.as_str()), Some("0.5.10"));
        assert_eq!(releases[0].date.as_deref(), Some("2026-12-11"));
        assert_eq!(releases.last().map(|r| r.version.as_str()), Some("0.5.4"));
        assert_eq!(releases.len(), 7);
        assert!(releases[0].body.starts_with("- Pok"));
        assert!(releases[0].body.ends_with("Needs StreamNook 8.9.5 or later."));
        assert!(!releases[0].body.contains("0.5.9"));
    }

    #[test]
    fn crlf_line_endings_parse_the_same() {
        let crlf = DROPS_FARMER.replace("\r\n", "\n").replace('\n', "\r\n");
        let lf = DROPS_FARMER.replace("\r\n", "\n");
        assert_eq!(parse(&crlf), parse(&lf));
        assert!(parse(&crlf).iter().all(|r| !r.body.contains('\r')));
    }

    #[test]
    fn a_heading_without_a_date_keeps_the_version_and_no_date() {
        let releases = parse("## 1.2.3\n\n- fixed\n");
        assert_eq!(releases.len(), 1);
        assert_eq!(releases[0].version, "1.2.3");
        assert_eq!(releases[0].date, None);
        assert_eq!(releases[0].body, "- fixed");
    }

    #[test]
    fn a_malformed_date_is_dropped_but_the_release_stays() {
        let releases = parse("## 1.0.0 (yesterday)\n- a\n");
        assert_eq!(releases[0].date, None);
    }

    #[test]
    fn text_before_the_first_heading_is_ignored() {
        let releases = parse("# Changes\n\nIntro line.\n\n## 0.1.0 (2026-01-02)\n- one\n");
        assert_eq!(releases.len(), 1);
        assert_eq!(releases[0].body, "- one");
    }

    #[test]
    fn a_heading_whose_first_token_is_not_semver_is_skipped_with_its_body() {
        let releases = parse("## Unreleased\n- soon\n\n## 0.2.0 (2026-02-02)\n- real\n");
        assert_eq!(releases.len(), 1);
        assert_eq!(releases[0].version, "0.2.0");
        assert_eq!(releases[0].body, "- real");
    }

    #[test]
    fn a_double_hash_line_inside_a_code_fence_is_not_a_heading() {
        let md = "## 0.3.0 (2026-03-03)\n- example:\n\n```md\n## 9.9.9 (2030-01-01)\n- fake\n```\n- after\n\n## 0.2.0 (2026-02-02)\n- old\n";
        let releases = parse(md);
        assert_eq!(releases.len(), 2);
        assert!(releases[0].body.contains("## 9.9.9"));
        assert!(releases[0].body.ends_with("- after"));
        assert_eq!(releases[1].version, "0.2.0");
    }

    #[test]
    fn a_tilde_fence_also_hides_headings() {
        let md = "## 0.3.0\n~~~\n## 0.9.0\n~~~\n";
        assert_eq!(parse(md).len(), 1);
    }

    #[test]
    fn three_hashes_are_body_text_not_a_release() {
        let releases = parse("## 0.3.0\n### Fixed\n- a\n");
        assert_eq!(releases.len(), 1);
        assert!(releases[0].body.starts_with("### Fixed"));
    }

    fn rel(version: &str) -> Release {
        Release { version: version.into(), date: None, body: String::new() }
    }

    #[test]
    fn newer_than_orders_numerically_not_by_text() {
        let kept = newer_than(vec![rel("0.5.9"), rel("0.5.10"), rel("0.5.8")], Some("0.5.9"));
        assert_eq!(kept.iter().map(|r| r.version.as_str()).collect::<Vec<_>>(), vec!["0.5.10"]);
    }

    #[test]
    fn newer_than_excludes_the_installed_version_itself() {
        let kept = newer_than(vec![rel("1.0.0"), rel("1.1.0")], Some("1.0.0"));
        assert_eq!(kept.len(), 1);
        assert_eq!(kept[0].version, "1.1.0");
    }

    #[test]
    fn newer_than_with_no_installed_version_returns_everything_newest_first() {
        let kept = newer_than(vec![rel("0.1.0"), rel("0.3.0"), rel("0.2.0")], None);
        assert_eq!(
            kept.iter().map(|r| r.version.as_str()).collect::<Vec<_>>(),
            vec!["0.3.0", "0.2.0", "0.1.0"]
        );
    }

    #[test]
    fn a_non_semver_installed_version_returns_every_release() {
        let kept = newer_than(vec![rel("0.1.0"), rel("0.2.0")], Some("dev-build"));
        assert_eq!(kept.len(), 2);
    }

    #[test]
    fn covers_is_true_only_when_the_changelog_reaches_the_index_version() {
        assert!(covers(DROPS_FARMER, "0.5.10"));
        assert!(covers(DROPS_FARMER, "0.5.4"));
        assert!(!covers(DROPS_FARMER, "0.5.11"));
        assert!(!covers("nothing here", "0.5.11"));
        assert!(covers("nothing here", "not-semver"));
    }
}
