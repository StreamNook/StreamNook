import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { descKey, slugifyKey } from '../components/settings/_primitives';
import {
  LOCALES,
  LOCALES_DIR,
  catalogKeys,
  descKey as scannerDescKey,
  needsTranslation,
  readAllowlist,
  scanFiles,
  scanSource,
  slugifyKey as scannerSlugifyKey,
  sourceFiles,
  type Finding,
} from '../../scripts/i18n/scan.mjs';

interface StrictSettingsFile {
  file: string;
  titles?: string[];
}

const ROOT = resolve(__dirname, '../..');
const BASELINE_PATH = resolve(__dirname, 'coverage.baseline.json');
const IDENTICAL_PATH = resolve(__dirname, 'identical.allowlist.json');

const STRICT_SETTINGS_FILES: StrictSettingsFile[] = [
  { file: 'src/components/settings/EmotePrefetchSection.tsx' },
  { file: 'src/components/settings/PlayerSettings.tsx', titles: ['Stream-bar latency pill'] },
  { file: 'src/mobile/screens/AdFreeSettings.tsx', titles: ['Good to know'] },
];

function readBaseline(): Record<string, number> {
  if (!existsSync(BASELINE_PATH)) return {};
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Record<string, number>;
}

function formatBaseline(counts: Record<string, number>): string {
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

function describeFindings(findings: Finding[]): string {
  return findings
    .slice(0, 12)
    .map((finding) => `    line ${finding.line} [${finding.kind}]: "${finding.text}"`)
    .join('\n');
}

function catalogValues(locale: string): Map<string, string> {
  const lines = readFileSync(resolve(LOCALES_DIR, `${locale}.ftl`), 'utf8').replace(/\r\n/g, '\n').split('\n');
  const values = new Map<string, string>();
  let current: string | null = null;
  for (const line of lines) {
    const head = /^([a-z][a-z0-9_-]*)[ \t]*=[ \t]*(.*)$/.exec(line);
    if (head) {
      current = head[1];
      values.set(current, head[2].trim());
    } else if (current && /^[ \t]+\S/.test(line)) {
      values.set(current, `${values.get(current)}\n${line.trim()}`.trim());
    } else {
      current = null;
    }
  }
  return values;
}

const USED_KEY = /\b(?:t|tOr|pt|translate)(?:\.or)?\(\s*['"`]([a-z][a-z0-9_-]*)['"`]|<Rich\s[^>]*\bid="([a-z][a-z0-9_-]*)"/g;

function parse(file: string): ts.SourceFile {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, kind);
}

function literalProp(attributes: ts.JsxAttributes, name: string): string | null {
  for (const attribute of attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || !ts.isIdentifier(attribute.name) || attribute.name.text !== name) continue;
    const initializer = attribute.initializer;
    if (initializer && ts.isStringLiteral(initializer)) return initializer.text;
    if (initializer && ts.isJsxExpression(initializer) && initializer.expression && ts.isStringLiteral(initializer.expression)) {
      return initializer.expression.text;
    }
  }
  return null;
}

function strictSettingsProblems(entry: StrictSettingsFile, keys: Set<string>): { problems: string[]; checked: number } {
  const source = parse(resolve(ROOT, entry.file));
  const problems: string[] = [];
  let checked = 0;

  const copyResolves = (raw: string, scopes: string[], suffix: string) =>
    keys.has(descKey(raw)) || scopes.some((scope) => keys.has(`${scope}-${suffix}`));

  const visit = (node: ts.Node, sectionSlug: string) => {
    let nextSection = sectionSlug;
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null;
    if (opening) {
      const tag = opening.tagName.getText(source);
      const line = source.getLineAndCharacterOfPosition(opening.getStart(source)).line + 1;
      if (tag === 'SettingsSection') {
        const label = literalProp(opening.attributes, 'label');
        if (label !== null && (!entry.titles || entry.titles.includes(label))) {
          checked += 1;
          const slug = slugifyKey(label);
          if (!keys.has(`settings-section-${slug}`)) problems.push(`${entry.file}:${line} section "${label}" has no settings-section-${slug}`);
          const description = literalProp(opening.attributes, 'description');
          if (description !== null && !copyResolves(description, [`settings-section-${slug}`], 'desc')) {
            problems.push(`${entry.file}:${line} section "${label}" description has no ${descKey(description)}`);
          }
        }
        if (label !== null) nextSection = slugifyKey(label);
      } else if (tag === 'SettingsRow') {
        const title = literalProp(opening.attributes, 'title');
        if (title !== null && (!entry.titles || entry.titles.includes(title))) {
          checked += 1;
          const rowSlug = slugifyKey(title);
          const rowKeys = [`settings-row-${rowSlug}`];
          if (nextSection) rowKeys.unshift(`settings-row-${nextSection}-${rowSlug}`);
          if (!rowKeys.some((key) => keys.has(key))) problems.push(`${entry.file}:${line} row "${title}" has no ${rowKeys.join(' or ')}`);
          for (const [prop, suffix] of [['description', 'desc'], ['help', 'help']] as const) {
            const raw = literalProp(opening.attributes, prop);
            if (raw !== null && !copyResolves(raw, rowKeys, suffix)) {
              problems.push(`${entry.file}:${line} row "${title}" ${prop} has no ${descKey(raw)}`);
            }
          }
        }
      }
    }
    ts.forEachChild(node, (child) => visit(child, nextSection));
  };
  visit(source, '');
  return { problems, checked };
}

describe('hardcoded English ratchet (desktop and Android React)', () => {
  let counts: Record<string, number> = {};
  let findingsByFile = new Map<string, Finding[]>();

  beforeAll(() => {
    findingsByFile = scanFiles(sourceFiles());
    counts = Object.fromEntries([...findingsByFile].map(([file, findings]) => [file, findings.length]));

    if (process.env.UPDATE_I18N_BASELINE === '1') {
      const baseline = readBaseline();
      const raised = Object.entries(counts).filter(([file, count]) => existsSync(BASELINE_PATH) && count > (baseline[file] ?? 0));
      if (raised.length > 0) {
        throw new Error(`UPDATE_I18N_BASELINE only lowers the baseline. Translate these instead: ${raised.map(([file]) => file).join(', ')}`);
      }
      writeFileSync(BASELINE_PATH, formatBaseline(counts));
    }
  }, 120_000);

  it('adds no new user-visible English that skips the i18n catalog (JSX text, labels, option lists, toasts and messages)', () => {
    const baseline = readBaseline();
    const failures: string[] = [];
    for (const [file, findings] of findingsByFile) {
      const allowed = baseline[file] ?? 0;
      if (findings.length > allowed) {
        failures.push(
          `${file}: ${findings.length} hardcoded English literals, baseline allows ${allowed}. Route the new text through t() with keys in all six .ftl files (node scripts/i18n/lane.mjs scan ${file}):\n${describeFindings(findings)}`,
        );
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  }, 120_000);

  it('keeps the baseline tight: a file that got translated must have its count lowered or removed', () => {
    const baseline = readBaseline();
    const stale: string[] = [];
    for (const [file, allowed] of Object.entries(baseline)) {
      const actual = counts[file] ?? 0;
      if (actual < allowed) {
        stale.push(`${file}: baseline ${allowed}, now ${actual}. Run UPDATE_I18N_BASELINE=1 npx vitest run src/i18n/coverage.test.ts to lower it.`);
      }
    }
    expect(stale, stale.join('\n')).toEqual([]);
  }, 120_000);

  it('gives every allowlisted string a reason, and allowlists only strings that are still in their file', () => {
    const problems: string[] = [];
    const keys = catalogKeys();
    const scannedTexts = new Map<string, Set<string>>();
    const textsIn = (file: string, path: string): Set<string> => {
      let texts = scannedTexts.get(file);
      if (!texts) {
        texts = new Set(scanSource(file, readFileSync(path, 'utf8'), keys).map((finding) => finding.text));
        scannedTexts.set(file, texts);
      }
      return texts;
    };
    for (const entry of readAllowlist()) {
      if (!entry.reason || entry.reason.trim().length < 8) problems.push(`${entry.file}: "${entry.text ?? entry.kind}" needs a real reason`);
      const path = resolve(ROOT, entry.file);
      if (!existsSync(path)) {
        problems.push(`${entry.file} no longer exists`);
        continue;
      }
      if (entry.text === undefined) continue;
      if (!textsIn(entry.file, path).has(entry.text)) problems.push(`${entry.file}: "${entry.text}" is no longer flagged in the file; drop it from coverage.allowlist.json`);
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
});

describe('every key the code asks for exists', () => {
  it('each literal key passed to t, t.or, tOr, pt, translate or <Rich id> is in en-US.ftl (a missing key shows its id on screen)', () => {
    const keys = catalogKeys();
    const missing: string[] = [];
    for (const file of sourceFiles()) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(USED_KEY)) {
        const key = match[1] ?? match[2];
        if (keys.has(key)) continue;
        const line = text.slice(0, match.index).split('\n').length;
        missing.push(`${file.slice(ROOT.length + 1).replace(/\\/g, '/')}:${line} ${key}`);
      }
    }
    expect(missing, missing.slice(0, 40).join('\n')).toEqual([]);
  });
});

describe('scanner and settings primitives agree on keys', () => {
  it('derives the same slug and content key as _primitives.tsx', () => {
    for (const sample of ['Show timestamps', "Don't show 7TV paints", 'Größe der Schrift', 'Text / Size: 80%', '  Spaced   out  ']) {
      expect(scannerSlugifyKey(sample)).toBe(slugifyKey(sample));
      expect(scannerDescKey(sample)).toBe(descKey(sample));
    }
  });
});

describe('translations are written, not copied from English', () => {
  it('every non-English value that matches English word for word is listed with a reason in identical.allowlist.json', () => {
    const allowed = existsSync(IDENTICAL_PATH)
      ? (JSON.parse(readFileSync(IDENTICAL_PATH, 'utf8')) as Record<string, Record<string, string>>)
      : {};
    const english = catalogValues('en-US');
    const problems: string[] = [];
    for (const locale of LOCALES) {
      if (locale === 'en-US') continue;
      const values = catalogValues(locale);
      for (const [key, value] of values) {
        const en = english.get(key);
        if (en === undefined || value !== en) continue;
        if (!needsTranslation(en.replace(/\{[^}]*\}/g, ' '))) continue;
        if (!allowed[locale]?.[key]) problems.push(`${locale} ${key} = "${value}" is the English text`);
      }
    }
    expect(problems, problems.slice(0, 40).join('\n')).toEqual([]);
  });
});

describe('settings rows translated for 8.12.0', () => {
  it('every listed SettingsRow and SettingsSection with a literal title resolves to a key in the English catalog (so all six languages carry it)', () => {
    const keys = catalogKeys();
    const problems: string[] = [];
    for (const entry of STRICT_SETTINGS_FILES) {
      const result = strictSettingsProblems(entry, keys);
      expect(result.checked, `${entry.file} has nothing to check`).toBeGreaterThan(0);
      problems.push(...result.problems);
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
});
