import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { descKey, slugifyKey } from '../components/settings/_primitives';

interface Finding {
  line: number;
  text: string;
}

interface StrictSettingsFile {
  file: string;
  titles?: string[];
}

const SRC = resolve(__dirname, '..');
const ROOT = resolve(SRC, '..');
const BASELINE_PATH = resolve(__dirname, 'coverage.baseline.json');
const EN_CATALOG_PATH = resolve(ROOT, 'src-tauri/crates/sn-i18n/locales/en-US.ftl');

const USER_FACING_ATTRIBUTES = new Set(['title', 'aria-label', 'placeholder', 'alt', 'label', 'description', 'help']);
const SKIPPED_DIRECTORY_PATHS = new Set(['i18n', 'test']);
const SKIPPED_DIRECTORY_NAMES = new Set(['__fixtures__', 'node_modules']);
const DEV_ONLY_FILES = new Set(['devReactInstrumentation.ts', 'devCosmetics.ts', 'devAtmospheres.ts']);
const TEST_OR_DECLARATION_FILE = /\.(test|spec)\.tsx?$|\.d\.ts$/;

const STRICT_SETTINGS_FILES: StrictSettingsFile[] = [
  { file: 'src/components/settings/EmotePrefetchSection.tsx' },
  { file: 'src/components/settings/PlayerSettings.tsx', titles: ['Stream-bar latency pill'] },
  { file: 'src/mobile/screens/AdFreeSettings.tsx', titles: ['Good to know'] },
];

function sourceFiles(directory: string = SRC): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      const inside = relative(SRC, full).split(sep).join('/');
      if (SKIPPED_DIRECTORY_PATHS.has(inside) || SKIPPED_DIRECTORY_NAMES.has(entry.name)) continue;
      found.push(...sourceFiles(full));
    } else if (/\.tsx?$/.test(entry.name) && !TEST_OR_DECLARATION_FILE.test(entry.name) && !DEV_ONLY_FILES.has(entry.name)) {
      found.push(full);
    }
  }
  return found;
}

function repoPath(file: string): string {
  return relative(ROOT, file).split(sep).join('/');
}

function parse(file: string): ts.SourceFile {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false, kind);
}

function valueLiterals(expression: ts.Expression): ts.Expression[] {
  if (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isNonNullExpression(expression) ||
    ts.isSatisfiesExpression(expression)
  ) {
    return valueLiterals(expression.expression);
  }
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression) || ts.isTemplateExpression(expression)) {
    return [expression];
  }
  if (ts.isConditionalExpression(expression)) {
    return [...valueLiterals(expression.whenTrue), ...valueLiterals(expression.whenFalse)];
  }
  if (ts.isBinaryExpression(expression)) {
    const operator = expression.operatorToken.kind;
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return valueLiterals(expression.right);
    if (
      operator === ts.SyntaxKind.BarBarToken ||
      operator === ts.SyntaxKind.QuestionQuestionToken ||
      operator === ts.SyntaxKind.PlusToken
    ) {
      return [...valueLiterals(expression.left), ...valueLiterals(expression.right)];
    }
  }
  return [];
}

function staticText(literal: ts.Expression): string {
  if (ts.isTemplateExpression(literal)) {
    return [literal.head.text, ...literal.templateSpans.map((span) => span.literal.text)].join(' ');
  }
  return (literal as ts.StringLiteral | ts.NoSubstitutionTemplateLiteral).text;
}

function hasLetters(text: string): boolean {
  return /\p{L}/u.test(text.replace(/&#?\w+;/g, ' '));
}

function attributeLiterals(attribute: ts.JsxAttribute): ts.Expression[] {
  const initializer = attribute.initializer;
  if (!initializer) return [];
  if (ts.isStringLiteral(initializer)) return [initializer];
  if (ts.isJsxExpression(initializer) && initializer.expression) return valueLiterals(initializer.expression);
  return [];
}

function isAddToastCall(node: ts.CallExpression): boolean {
  const callee = node.expression;
  if (ts.isIdentifier(callee)) return callee.text === 'addToast';
  return ts.isPropertyAccessExpression(callee) && callee.name.text === 'addToast';
}

function scanFile(file: string): Finding[] {
  const text = readFileSync(file, 'utf8');
  if (!file.endsWith('.tsx') && !text.includes('addToast')) return [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const findings: Finding[] = [];
  const record = (node: ts.Node, text: string) => {
    if (!hasLetters(text)) return;
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    findings.push({ line, text: text.replace(/\s+/g, ' ').trim() });
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      record(node, node.text);
    } else if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && USER_FACING_ATTRIBUTES.has(node.name.text)) {
      for (const literal of attributeLiterals(node)) record(literal, staticText(literal));
    } else if (ts.isCallExpression(node) && isAddToastCall(node) && node.arguments.length > 0) {
      for (const literal of valueLiterals(node.arguments[0])) record(literal, staticText(literal));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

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
    .map((finding) => `    line ${finding.line}: "${finding.text}"`)
    .join('\n');
}

function catalogKeys(): Set<string> {
  const text = readFileSync(EN_CATALOG_PATH, 'utf8');
  return new Set([...text.matchAll(/^([a-z][a-z0-9_-]*)[ \t]*=/gm)].map((match) => match[1]));
}

function literalProp(attributes: ts.JsxAttributes, name: string): string | null {
  for (const attribute of attributes.properties) {
    if (!ts.isJsxAttribute(attribute) || !ts.isIdentifier(attribute.name) || attribute.name.text !== name) continue;
    const literals = attributeLiterals(attribute);
    if (literals.length === 1 && !ts.isTemplateExpression(literals[0])) return staticText(literals[0]);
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
  let findingsByFile: Map<string, Finding[]> = new Map();

  beforeAll(() => {
    findingsByFile = new Map();
    for (const file of sourceFiles()) {
      const findings = scanFile(file);
      if (findings.length > 0) findingsByFile.set(repoPath(file), findings);
    }
    counts = Object.fromEntries([...findingsByFile].map(([file, findings]) => [file, findings.length]));

    if (process.env.UPDATE_I18N_BASELINE === '1') {
      const baseline = readBaseline();
      const raised = Object.entries(counts).filter(([file, count]) => existsSync(BASELINE_PATH) && count > (baseline[file] ?? 0));
      if (raised.length > 0) {
        throw new Error(`UPDATE_I18N_BASELINE only lowers the baseline. Translate these instead: ${raised.map(([file]) => file).join(', ')}`);
      }
      writeFileSync(BASELINE_PATH, formatBaseline(counts));
    }
  }, 60_000);

  it('adds no new user-visible English that skips the i18n catalog (JSX text, title/aria-label/placeholder/alt/label/description/help, addToast)', () => {
    const baseline = readBaseline();
    const failures: string[] = [];
    for (const [file, findings] of findingsByFile) {
      const allowed = baseline[file] ?? 0;
      if (findings.length > allowed) {
        failures.push(
          `${file}: ${findings.length} hardcoded English literals, baseline allows ${allowed}. Route the new text through t() with keys in all six .ftl files:\n${describeFindings(findings)}`,
        );
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  }, 60_000);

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
  }, 60_000);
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
