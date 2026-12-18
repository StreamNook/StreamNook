import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { LOCALES } from '../../scripts/i18n/scan.mjs';
import {
  ALLOWLIST_REASONS,
  BASELINE_PATH,
  readKeySets,
  readRustAllowlist,
  rustSourceFiles,
  scanRustFiles,
  scanRustSource,
  type RustFinding,
  type RustScanResult,
} from '../../scripts/i18n/rustScan.mjs';

const ROOT = resolve(__dirname, '../..');

function readBaseline(): Record<string, number> {
  if (!existsSync(BASELINE_PATH)) return {};
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Record<string, number>;
}

function formatBaseline(counts: Record<string, number>): string {
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

function describeFindings(findings: RustFinding[]): string {
  return findings
    .slice(0, 12)
    .map((finding) => `    line ${finding.line} [${finding.sink}]: "${finding.text}"`)
    .join('\n');
}

describe('Rust text people read goes through sn-i18n (ratchet)', () => {
  let byFile = new Map<string, RustScanResult>();
  let counts: Record<string, number> = {};

  beforeAll(() => {
    byFile = scanRustFiles(rustSourceFiles());
    counts = Object.fromEntries(
      [...byFile].filter(([, result]) => result.findings.length > 0).map(([file, result]) => [file, result.findings.length]),
    );
    if (process.env.UPDATE_I18N_BASELINE === '1') {
      const baseline = readBaseline();
      const raised = Object.entries(counts).filter(([file, count]) => existsSync(BASELINE_PATH) && count > (baseline[file] ?? 0));
      if (raised.length > 0) {
        throw new Error(`UPDATE_I18N_BASELINE only lowers the baseline. Translate these instead: ${raised.map(([file]) => file).join(', ')}`);
      }
      writeFileSync(BASELINE_PATH, formatBaseline(counts));
    }
  }, 120_000);

  it('adds no new English to a Rust sink (titles, tray, notifications, chat lines, errors, payload fields, presence, share images, catalogs, dynamic keys)', () => {
    const baseline = readBaseline();
    const failures: string[] = [];
    for (const [file, result] of byFile) {
      const allowed = baseline[file] ?? 0;
      if (result.findings.length > allowed) {
        failures.push(
          `${file}: ${result.findings.length} English sites, baseline allows ${allowed}. Use t()/t_args() with rs- keys in all six .ftl files (node scripts/i18n/rustScan.mjs ${file}):\n${describeFindings(result.findings)}`,
        );
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('keeps the baseline tight: a file that got translated must have its count lowered or removed', () => {
    const stale: string[] = [];
    for (const [file, allowed] of Object.entries(readBaseline())) {
      const actual = counts[file] ?? 0;
      if (actual < allowed) {
        stale.push(`${file}: baseline ${allowed}, now ${actual}. Run UPDATE_I18N_BASELINE=1 npx vitest run src/i18n/rustSinks.test.ts to lower it.`);
      }
    }
    expect(stale, stale.join('\n')).toEqual([]);
  });

  it('gives every allowlisted string a listed reason, and allowlists only strings a sink still reports', () => {
    const raw = scanRustFiles(rustSourceFiles(), { allowlist: [] });
    const problems: string[] = [];
    for (const entry of readRustAllowlist()) {
      if (!ALLOWLIST_REASONS.includes(entry.reason)) {
        problems.push(`${entry.file}: "${entry.text}" has reason "${entry.reason}"; use one of ${ALLOWLIST_REASONS.join(', ')}`);
      }
      if (entry.reason === 'dev-only' && (!entry.note || entry.note.trim().length < 8)) {
        problems.push(`${entry.file}: "${entry.text}" is dev-only; name the consumer that proves it in "note"`);
      }
      if (!existsSync(resolve(ROOT, entry.file))) {
        problems.push(`${entry.file} no longer exists`);
        continue;
      }
      const sites = raw.get(entry.file)?.findings ?? [];
      if (!sites.some((finding) => finding.text === entry.text)) {
        problems.push(`${entry.file}: "${entry.text}" is no longer reported; drop it from rustSinks.allowlist.json`);
      }
    }
    expect(problems, problems.join('\n')).toEqual([]);
  }, 120_000);

  it('every literal key Rust passes to t, t_args, try_t or try_t_args exists in all six catalogs and carries an rs- (or listed shared) prefix', () => {
    const problems = [...byFile.values()].flatMap((result) => result.keyProblems).map((p) => `${p.file}:${p.line} ${p.text}`);
    expect(problems, problems.slice(0, 40).join('\n')).toEqual([]);
  });
});

describe('the Rust scanner reads Rust the way the compiler does', () => {
  const keySets = Object.fromEntries(LOCALES.map((locale) => [locale, new Set(['rs-demo-ok'])]));
  const source = [
    'fn shown() -> Result<(), String> {',
    '    info!("Starting the thing now");',
    '    let w = builder.title("Sign in");',
    '    let x = Toast { message: "Saved your changes".into(), kind };',
    '    let y = Toast { message: t("rs-demo-ok"), kind };',
    '    let z = t("rs-demo-missing");',
    '    let d = t(&format!("rs-demo-{v}"));',
    '    let k = t(kind.label_key());',
    '    let brand = builder.title("StreamNook");',
    '    // let c = builder.title("Commented out");',
    '    let quote = \'"\'; let raw = r#"Not a "sink" here"#;',
    '    Err("Could not save".into())',
    '}',
    '#[cfg(test)]',
    'mod tests {',
    '    fn f() { let w = builder.title("Test window"); }',
    '}',
  ].join('\n');

  it('finds English in sinks, skips logs, comments, brands and test code, and checks keys', () => {
    const result = scanRustSource('src-tauri/src/commands/demo.rs', source, keySets);
    expect(result.findings.map((f) => `${f.line} ${f.sink} ${f.text}`)).toEqual([
      '3 TITLE Sign in',
      '4 RETURN Saved your changes',
      '7 DYNKEY &format!("rs-demo-{v}")',
      '12 ERR Could not save',
    ]);
    expect(result.keyProblems.map((f) => `${f.line} ${f.text}`)).toEqual([
      `6 rs-demo-missing is missing from ${LOCALES.join(', ')}`,
    ]);
  });

  it('does not report Err text outside commands and the listed services', () => {
    const result = scanRustSource('src-tauri/src/services/demo.rs', source, keySets);
    expect(result.findings.some((f) => f.sink === 'ERR')).toBe(false);
  });

  it('runs against the real catalogs without throwing', () => {
    expect(readKeySets()['en-US'].size).toBeGreaterThan(1000);
  });
});
