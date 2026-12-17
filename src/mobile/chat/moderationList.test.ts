import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARM_MS, isArmed, newArmingBook, noteShown } from './arming';
import { heldSettledLine, keepAndQueue, keepInPlace, liftState, requestSettledLine, supersededLine, type LogRow } from './moderationList';
import { t } from '../../i18n';

const id = (r: { id: string }) => r.id;
const row = (x: string) => ({ id: x, v: 1 });

describe('keepInPlace', () => {
  it('keeps shown rows where they are and appends new ones at the end', () => {
    const shown = [row('a'), row('b'), row('c')];
    const live = [row('d'), row('a'), row('c')];
    expect(keepInPlace(shown, live, id).map(id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('keeps a row that left the live list in its place', () => {
    expect(keepInPlace([row('a'), row('b')], [row('b')], id).map(id)).toEqual(['a', 'b']);
  });

  it('draws the live copy of a row that is still live', () => {
    const rows = keepInPlace([{ id: 'a', v: 1 }], [{ id: 'a', v: 2 }], id);
    expect(rows[0].v).toBe(2);
  });
});

describe('keepAndQueue', () => {
  it('keeps the shown rows and only counts the new ones, so nothing below moves', () => {
    const { rows, waiting } = keepAndQueue([row('a'), row('b')], [row('c'), row('a'), row('d')], id);
    expect(rows.map(id)).toEqual(['a', 'b']);
    expect(waiting).toBe(2);
  });
});

describe('settled words', () => {
  it('match the card for held messages', () => {
    expect(heldSettledLine({ status: 'approved', moderator: 'kay' }, t)).toBe('Allowed by kay');
    expect(heldSettledLine({ status: 'denied', moderator: 'kay' }, t)).toBe('Denied by kay');
    expect(heldSettledLine({ status: 'denied', moderator: '' }, t)).toBe('Denied');
    expect(heldSettledLine({ status: 'expired' }, t)).toBe('Expired');
    expect(heldSettledLine(undefined, t)).toBe('Expired');
  });

  it('name who answered an unban request', () => {
    const s = (action: string, by_name: string | null) => ({ request_id: 'r', user_id: 'u', by_id: null, by_name, action });
    expect(requestSettledLine(s('approved', 'kay'), t)).toBe('Approved by kay');
    expect(requestSettledLine(s('denied', 'kay'), t)).toBe('Denied by kay');
    expect(requestSettledLine(s('unbanned', null), t)).toBe('Unbanned');
    expect(requestSettledLine(undefined, t)).toBe('Answered');
  });
});

const entry = (over: Partial<LogRow>): LogRow => ({
  id: 'e1',
  action: 'timeout',
  moderator: 'mod_a',
  target: 'gus',
  target_id: '42',
  at_ms: 1000,
  liftable: true,
  expires_at_ms: null,
  ...over,
});

describe('recent actions', () => {
  it('a newer ban makes an older timeout stale', () => {
    const old = entry({});
    const ban = entry({ id: 'e2', action: 'ban', moderator: 'mod_b', at_ms: 2000 });
    expect(supersededLine(old, [ban, old], t)).toBe('Now banned by mod_b');
    expect(liftState(old, [ban, old], false, t)).toEqual({ kind: 'settled', line: 'Now banned by mod_b' });
    expect(liftState(ban, [ban, old], false, t)).toEqual({ kind: 'live' });
  });

  it('a newer timeout makes an older ban stale', () => {
    const ban = entry({ action: 'ban' });
    const timeout = entry({ id: 'e2', moderator: 'mod_b', at_ms: 2000 });
    expect(supersededLine(ban, [timeout, ban], t)).toBe('Now timed out by mod_b');
  });

  it('a lifted timeout says so, not unbanned', () => {
    const old = entry({});
    const lifted = entry({ id: 'e2', action: 'untimeout', moderator: 'mod_b', at_ms: 2000, liftable: false });
    expect(supersededLine(old, [lifted, old], t)).toBe('Timeout lifted by mod_b');
  });

  it('another chatter or an older action never settles a row', () => {
    const e = entry({ at_ms: 2000 });
    expect(supersededLine(e, [entry({ id: 'x', target_id: '7', at_ms: 3000 }), entry({ id: 'y', at_ms: 500 })], t)).toBeNull();
  });

  it('a timeout that ran out has nothing to lift', () => {
    expect(liftState(entry({}), [], true, t)).toEqual({ kind: 'settled', line: 'Timeout ended' });
    expect(liftState(entry({ liftable: false }), [], false, t)).toEqual({ kind: 'none' });
  });
});

describe('arming', () => {
  it('arms 0.6 s after the first showing, and only the first counts', () => {
    const book = newArmingBook();
    expect(noteShown(book, 'a', 1000)).toBe(1000);
    expect(noteShown(book, 'a', 5000)).toBe(1000);
    expect(isArmed(book.get('a'), 1000 + ARM_MS - 1)).toBe(false);
    expect(isArmed(book.get('a'), 1000 + ARM_MS)).toBe(true);
    expect(isArmed(undefined, 99_999)).toBe(false);
  });
});

/** Bare `<button>`s that carry a decision word or call a decision: each one skips the arming. */
function bareDecisions(source: string): string[] {
  const buttons = source.match(/<button[\s\S]*?<\/button>/g) ?? [];
  return buttons.filter(
    (b) =>
      />\s*(Allow|Deny|Approve|Unban|Lift timeout)\s*</.test(b) ||
      /'(Lift timeout|Unban)'/.test(b) ||
      /\b(decide|answerUnban|lift|moderateChatter)\(/.test(b),
  );
}

describe('every decision on the phone sheet goes through DecideButton', () => {
  const source = readFileSync(join(__dirname, 'ModerationSheet.tsx'), 'utf8');

  it('the check catches a planted bare button, words or call', () => {
    expect(bareDecisions('<button\n  type="button"\n  onClick={() => x()}\n>\n  Unban\n</button>')).toHaveLength(1);
    expect(bareDecisions('<button onClick={() => void decide(m, true)}>{label}</button>')).toHaveLength(1);
    expect(bareDecisions('<button onClick={() => void lift(e)}><Icon /></button>')).toHaveLength(1);
    expect(bareDecisions('<button onClick={showIncoming}>3 new</button>')).toHaveLength(0);
  });

  it('draws no bare button with a decision word or call', () => {
    expect(source.match(/<button/g)?.length).toBeGreaterThan(0);
    expect(bareDecisions(source)).toEqual([]);
    // The core calls sit only inside their own handlers.
    expect(source.match(/moderateChatter\(/g)?.length).toBe(1);
    expect(source.match(/void lift\(/g)?.length).toBe(1);
    expect(source).toMatch(/onLift=\{\(entry\) => void lift\(entry\)\}/);
  });

  it('wires each decision through the shared button', () => {
    const catalog = readFileSync(join(__dirname, '..', '..', '..', 'src-tauri', 'crates', 'sn-i18n', 'locales', 'en-US.ftl'), 'utf8');
    const words = { allow: 'Allow', deny: 'Deny', approve: 'Approve', unban: 'Unban', 'lift-timeout': 'Lift timeout' };
    for (const [key, english] of Object.entries(words)) {
      expect(catalog).toMatch(new RegExp(`^m-moderation-sheet-${key} = ${english}$`, 'm'));
    }
    for (const key of ['allow', 'deny', 'approve']) expect(source).toContain(`<DecideButton label={t('m-moderation-sheet-${key}')}`);
    expect(source).toMatch(
      /<DecideButton\s+label=\{e\.action === 'timeout' \? t\('m-moderation-sheet-lift-timeout'\) : t\('m-moderation-sheet-unban'\)\}/,
    );
    // The core calls sit only inside their own handlers.
    expect(source.match(/resolveUnban\(/g)?.length).toBe(1);
    expect(source.match(/\.resolve\(id, allow\)/g)?.length).toBe(1);
    expect(source).not.toContain('liftPending');
  });
});
