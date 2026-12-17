// Translation lane tool: per-file scans, catalog fragment checks, and the coordinator's merge into the six catalogs.
// Usage:
//   node scripts/i18n/lane.mjs scan <file...>
//   node scripts/i18n/lane.mjs check <lane> <file...>
//   node scripts/i18n/lane.mjs merge <lane...>
//   node scripts/i18n/lane.mjs key "<English text>"
//   node scripts/i18n/lane.mjs find "<English words>"
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { ALLOWLIST_PATH, LOCALES, LOCALES_DIR, ROOT, catalogKeys, readAllowlist, descKey, needsTranslation, repoPath, scanFiles, slugifyKey } from './scan.mjs';

const require = createRequire(join(ROOT, 'package.json'));
const { FluentResource } = require('@fluent/bundle');

const LANES_DIR = join(ROOT, '.i18n-lanes');
const IDENTICAL_PATH = join(ROOT, 'src/i18n/identical.allowlist.json');
const IOS_ALLOWLIST_PATH = join(ROOT, '.i18n-lanes/ios.allowlist.json');
const KEY_LINE = /^([a-z][a-z0-9_-]*)[ \t]*=/gm;
const USED_KEY = /\b(?:t|tOr|pt|translate)(?:\.or)?\(\s*['"`]([a-z][a-z0-9_-]*)['"`]|<Rich\s[^>]*\bid="([a-z][a-z0-9_-]*)"/g;

function messages(text) {
  const out = new Map();
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let current = null;
  for (const line of lines) {
    const head = /^([a-z][a-z0-9_-]*)[ \t]*=[ \t]?(.*)$/.exec(line);
    if (head) {
      current = head[1];
      out.set(current, head[2]);
    } else if (current && /^[ \t]+\S/.test(line)) {
      out.set(current, `${out.get(current)}\n${line}`);
    } else {
      current = null;
    }
  }
  return out;
}

function variables(value) {
  return [...new Set([...value.matchAll(/\{\s*\$([a-zA-Z0-9_]+)/g)].map((m) => m[1]))].sort().join(',');
}

function parseProblems(text) {
  const expected = [...text.matchAll(KEY_LINE)].map((m) => m[1]);
  const resource = new FluentResource(text.replace(/\r\n/g, '\n'));
  const parsed = new Set(resource.body.map((entry) => entry.id));
  return expected.filter((id) => !parsed.has(id)).map((id) => `does not parse: ${id}`);
}

function fragmentPath(lane, locale) {
  return join(LANES_DIR, lane, `${locale}.ftl`);
}

function readFragments(lane) {
  const out = {};
  for (const locale of LOCALES) {
    const path = fragmentPath(lane, locale);
    out[locale] = existsSync(path) ? readFileSync(path, 'utf8') : '';
  }
  return out;
}

function readIdenticalNotes(lane) {
  const path = join(LANES_DIR, lane, 'identical.txt');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [locale, key, ...reason] = line.split(/\s+/);
      return { locale, key, reason: reason.join(' ') };
    });
}

function isBrandOnly(value) {
  return !needsTranslation(value.replace(/\{[^}]*\}/g, ' '));
}

function laneAllowlist(lane) {
  const path = join(LANES_DIR, lane ?? '', 'allowlist.json');
  return lane && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
}

function cmdScan(files, lane) {
  const keys = catalogKeys();
  if (lane) for (const key of messages(readFragments(lane)['en-US']).keys()) keys.add(key);
  const byFile = scanFiles(
    files.map((f) => resolve(ROOT, f)),
    { keys, allowlist: [...readAllowlist(), ...laneAllowlist(lane)] },
  );
  let total = 0;
  for (const [file, findings] of byFile) {
    for (const f of findings) console.log(`${file}:${f.line} [${f.kind}] ${f.text}`);
    total += findings.length;
  }
  console.log(`REMAINING ${total}`);
  return total;
}

function cmdCheck(lane, files) {
  const problems = [];
  const remaining = cmdScan(files, lane);
  for (const entry of laneAllowlist(lane)) {
    if (!entry.reason || entry.reason.trim().length < 8) problems.push(`allowlist.json: "${entry.text}" needs a real reason`);
  }
  if (remaining > 0) problems.push(`${remaining} untranslated sites remain in the owned files (listed above)`);

  const catalog = Object.fromEntries(LOCALES.map((l) => [l, messages(readFileSync(join(LOCALES_DIR, `${l}.ftl`), 'utf8'))]));
  const fragments = readFragments(lane);
  const parsed = Object.fromEntries(LOCALES.map((l) => [l, messages(fragments[l])]));
  for (const locale of LOCALES) problems.push(...parseProblems(fragments[locale]).map((p) => `${locale}.ftl ${p}`));

  const enKeys = [...parsed['en-US'].keys()];
  const identical = new Set(readIdenticalNotes(lane).map((n) => `${n.locale} ${n.key}`));
  for (const locale of LOCALES) {
    const keys = new Set(parsed[locale].keys());
    for (const key of enKeys) if (!keys.has(key)) problems.push(`${locale}.ftl is missing ${key}`);
    for (const key of keys) if (!parsed['en-US'].has(key)) problems.push(`${locale}.ftl has ${key}, which en-US.ftl lacks`);
  }
  for (const key of enKeys) {
    const en = parsed['en-US'].get(key);
    const existing = catalog['en-US'].get(key);
    if (existing !== undefined && existing !== en) problems.push(`${key} already exists in the catalog with different English: "${existing}"`);
    for (const locale of LOCALES) {
      if (locale === 'en-US') continue;
      const value = parsed[locale].get(key);
      if (value === undefined) continue;
      if (variables(value) !== variables(en)) problems.push(`${locale} ${key}: placeholders {${variables(value)}} differ from English {${variables(en)}}`);
      if (value.trim() === en.trim() && !isBrandOnly(en) && !identical.has(`${locale} ${key}`)) {
        problems.push(`${locale} ${key}: same as English ("${en}"). Translate it, or list "${locale} ${key} <reason>" in .i18n-lanes/${lane}/identical.txt if it is truly the same word in ${locale}`);
      }
    }
  }

  const known = new Set([...catalog['en-US'].keys(), ...enKeys]);
  for (const file of files) {
    const text = readFileSync(resolve(ROOT, file), 'utf8');
    for (const match of text.matchAll(USED_KEY)) {
      const key = match[1] ?? match[2];
      if (!known.has(key)) problems.push(`${repoPath(resolve(ROOT, file))} uses '${key}', which no catalog or fragment defines`);
    }
  }

  for (const other of readdirSync(LANES_DIR, { withFileTypes: true })) {
    if (!other.isDirectory() || other.name === lane) continue;
    const theirs = messages(readFragments(other.name)['en-US']);
    for (const key of enKeys) {
      if (!theirs.has(key)) continue;
      if (key.startsWith('settings-') && theirs.get(key) === parsed['en-US'].get(key)) continue;
      problems.push(`${key} is also defined by lane ${other.name}; rename yours (add a word from your file's name)`);
    }
  }

  for (const p of problems) console.log(`PROBLEM ${p}`);
  console.log(problems.length === 0 ? `LANE ${lane} OK: ${enKeys.length} new keys x ${LOCALES.length} locales` : `LANE ${lane} FAILED: ${problems.length} problems`);
  process.exitCode = problems.length === 0 ? 0 : 1;
}

function cmdMerge(lanes) {
  const catalogs = Object.fromEntries(LOCALES.map((l) => [l, readFileSync(join(LOCALES_DIR, `${l}.ftl`), 'utf8')]));
  const existing = messages(catalogs['en-US']);
  const identicalAll = existsSync(IDENTICAL_PATH) ? JSON.parse(readFileSync(IDENTICAL_PATH, 'utf8')) : {};
  const allowlist = readAllowlist().filter((entry) => !entry.file.endsWith('.swift'));
  const iosAllowlist = existsSync(IOS_ALLOWLIST_PATH) ? JSON.parse(readFileSync(IOS_ALLOWLIST_PATH, 'utf8')) : [];
  iosAllowlist.push(...readAllowlist().filter((entry) => entry.file.endsWith('.swift')));
  for (const lane of lanes) {
    const fragments = readFragments(lane);
    const en = messages(fragments['en-US']);
    const skip = new Set([...en.keys()].filter((key) => existing.has(key)));
    for (const key of skip) {
      if (existing.get(key) !== en.get(key)) throw new Error(`${lane}: ${key} already in the catalog with different English`);
    }
    for (const locale of LOCALES) {
      const kept = [];
      let dropping = false;
      for (const line of fragments[locale].replace(/\r\n/g, '\n').split('\n')) {
        const head = /^([a-z][a-z0-9_-]*)[ \t]*=/.exec(line);
        if (head) dropping = skip.has(head[1]);
        else if (!/^[ \t]+\S/.test(line)) dropping = false;
        if (!dropping) kept.push(line);
      }
      const block = kept.join('\n').trim();
      if (!block) continue;
      const body = catalogs[locale].replace(/(\r?\n)+$/, '');
      catalogs[locale] = `${body}\r\n\r\n${block.replace(/\n/g, '\r\n')}\r\n`;
    }
    for (const key of en.keys()) existing.set(key, en.get(key));
    const laneEntries = laneAllowlist(lane);
    allowlist.push(...laneEntries.filter((entry) => !entry.file.endsWith('.swift')));
    iosAllowlist.push(...laneEntries.filter((entry) => entry.file.endsWith('.swift')));
    for (const note of readIdenticalNotes(lane)) {
      identicalAll[note.locale] ??= {};
      identicalAll[note.locale][note.key] = note.reason;
    }
    console.log(`MERGED ${lane}: ${en.size - skip.size} keys (${skip.size} already present)`);
  }
  for (const locale of LOCALES) writeFileSync(join(LOCALES_DIR, `${locale}.ftl`), catalogs[locale]);
  const sorted = Object.fromEntries(Object.entries(identicalAll).sort().map(([l, keys]) => [l, Object.fromEntries(Object.entries(keys).sort())]));
  writeFileSync(IDENTICAL_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
  allowlist.sort((a, b) => (a.file + a.text < b.file + b.text ? -1 : 1));
  writeFileSync(ALLOWLIST_PATH, `${JSON.stringify(allowlist, null, 2)}\n`);
  iosAllowlist.sort((a, b) => (a.file + a.text < b.file + b.text ? -1 : 1));
  writeFileSync(IOS_ALLOWLIST_PATH, `${JSON.stringify(iosAllowlist, null, 2)}\n`);
  const keysNow = catalogKeys().size;
  console.log(`CATALOG en-US now ${keysNow} keys`);
}

function cmdFind(term) {
  const needle = term.toLowerCase();
  const catalog = Object.fromEntries(LOCALES.map((l) => [l, messages(readFileSync(join(LOCALES_DIR, `${l}.ftl`), 'utf8'))]));
  let shown = 0;
  for (const [key, en] of catalog['en-US']) {
    if (!en.toLowerCase().includes(needle)) continue;
    console.log(`${key}\n  ${LOCALES.map((l) => `${l}: ${catalog[l].get(key)}`).join('\n  ')}`);
    if (++shown >= 15) break;
  }
  if (shown === 0) console.log('no existing message contains that text');
}

const [command, ...rest] = process.argv.slice(2);
if (command === 'scan') process.exitCode = cmdScan(rest) === 0 ? 0 : 1;
else if (command === 'scan-lane') process.exitCode = cmdScan(rest.slice(1), rest[0]) === 0 ? 0 : 1;
else if (command === 'check') cmdCheck(rest[0], rest.slice(1));
else if (command === 'merge') cmdMerge(rest);
else if (command === 'find') cmdFind(rest.join(' '));
else if (command === 'key') console.log(`descKey: ${descKey(rest.join(' '))}\nslug: ${slugifyKey(rest.join(' '))}`);
else {
  console.log('commands: scan <files>, check <lane> <files>, merge <lanes>, key "<text>"');
  process.exitCode = 2;
}
