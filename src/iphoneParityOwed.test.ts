// @vitest-environment node
// SN-298: an Android release refuses while the iPhone app still owes work.
// scripts/iphone-parity-owed.js reads src/iphoneParityOwed.json, and
// scripts/android-build.sh runs it first in release mode. Every child run
// starts from an env with SN_IPHONE_PARITY_OVERRIDE removed, so a variable left
// in the shell running the tests never changes an answer.
// Fails without: no script, so a release with owed iPhone work is never stopped.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..');
const script = join(root, 'scripts', 'iphone-parity-owed.js');
const committed = join(root, 'src', 'iphoneParityOwed.json');
const dir = mkdtempSync(join(tmpdir(), 'sn-owed-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const ROW = {
  id: 'SN-298',
  what: 'stream tags under the player, the Tags screen and Tags in Browse',
  landedAt: '2026-11-23',
};
const MALFORMED =
  'Release stopped: the list of iPhone work still to do could not be read (src/iphoneParityOwed.json).';
const REFUSAL_LINES = [
  'Release stopped: the iPhone app still needs these before StreamNook can ship:',
  '  - stream tags under the player, the Tags screen and Tags in Browse (SN-298)',
  'Build them in the iPhone app first, then run the release again.',
  'To release without them, run it again with SN_IPHONE_PARITY_OVERRIDE="<why>".',
];

let files = 0;
function listFile(text: string): string {
  files += 1;
  const file = join(dir, `owed-${files}.json`);
  writeFileSync(file, text);
  return file;
}

function childEnv(override?: string): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.SN_IPHONE_PARITY_OVERRIDE;
  if (override !== undefined) env.SN_IPHONE_PARITY_OVERRIDE = override;
  return env;
}

/** A run expected to exit non-zero: execFileSync throws, carrying status and stderr. */
function refused(args: string[], override?: string): { status: number | null; stderr: string } {
  try {
    execFileSync('node', [script, ...args], { env: childEnv(override), encoding: 'utf8', stdio: 'pipe' });
  } catch (e) {
    const err = e as { status: number | null; stderr: string };
    return { status: err.status, stderr: err.stderr };
  }
  throw new Error('the script exited 0');
}

/** A run expected to exit 0: spawnSync, because execFileSync returns only stdout on success. */
function passed(args: string[], override?: string): { status: number | null; stderr: string } {
  const r = spawnSync('node', [script, ...args], { env: childEnv(override), encoding: 'utf8', stdio: 'pipe' });
  return { status: r.status, stderr: r.stderr };
}

describe('the committed list', () => {
  it('is an array of { id, what, landedAt } rows with unique ids', () => {
    const rows = JSON.parse(readFileSync(committed, 'utf8')) as unknown;
    expect(Array.isArray(rows)).toBe(true);
    const ids = new Set<string>();
    for (const row of rows as Record<string, unknown>[]) {
      for (const key of ['id', 'what', 'landedAt']) {
        expect(typeof row[key]).toBe('string');
        expect((row[key] as string).trim()).not.toBe('');
      }
      expect(row.landedAt as string).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(ids.has(row.id as string)).toBe(false);
      ids.add(row.id as string);
    }
  });

  it('is what the script reads with no argument', () => {
    const rows = JSON.parse(readFileSync(committed, 'utf8')) as unknown[];
    const status = rows.length ? refused([]).status : passed([]).status;
    expect(status).toBe(rows.length ? 1 : 0);
  });
});

describe('scripts/iphone-parity-owed.js', () => {
  it('passes silently on an empty list', () => {
    expect(passed([listFile('[]')])).toEqual({ status: 0, stderr: '' });
  });

  it('refuses while a row is owed, naming it', () => {
    const r = refused([listFile(JSON.stringify([ROW]))]);
    expect(r.status).toBe(1);
    for (const line of REFUSAL_LINES) expect(r.stderr).toContain(line);
    expect(r.stderr).toContain(`  - ${ROW.what} (${ROW.id})`);
  });

  it('a blank override still refuses', () => {
    const r = refused([listFile(JSON.stringify([ROW]))], '   ');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(REFUSAL_LINES[0]);
  });

  it('an override with a reason releases and says why', () => {
    const r = passed([listFile(JSON.stringify([ROW]))], ' testing a build ');
    expect(r.status).toBe(0);
    expect(r.stderr).toBe('Released without the iPhone work: testing a build\n');
  });

  it('fails closed on a list it cannot read, override or not', () => {
    for (const text of ['{', '{}', JSON.stringify([{ id: 'SN-1' }]), JSON.stringify([{ ...ROW, landedAt: '8.9.0' }]), JSON.stringify([ROW, ROW])]) {
      const file = listFile(text);
      for (const override of [undefined, 'testing a build']) {
        const r = refused([file], override);
        expect(r.status).toBe(1);
        expect(r.stderr).toContain(MALFORMED);
      }
    }
    for (const override of [undefined, 'testing a build']) {
      const r = refused([join(dir, 'missing.json')], override);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain(MALFORMED);
    }
  });
});

describe('the Android release runs it first', () => {
  it('android-build.sh calls it inside the release block, before the notify check', () => {
    const sh = readFileSync(join(root, 'scripts', 'android-build.sh'), 'utf8');
    const block = sh.indexOf('if [[ "$LABEL" == "release" ]]; then');
    const call = sh.indexOf('node scripts/iphone-parity-owed.js || exit 1');
    const notify = sh.indexOf('notify.streamnook.app/version');
    expect(block).toBeGreaterThan(-1);
    expect(call).toBeGreaterThan(block);
    expect(notify).toBeGreaterThan(call);
  });
});
