import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARM_MS, isArmed, newArmingBook, noteShown } from './arming';
import { heldSettledLine, keepInPlace, liftState, requestSettledLine, supersededLine, type LogRow } from './moderationList';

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

describe('settled words', () => {
  it('match the card for held messages', () => {
    expect(heldSettledLine({ status: 'approved', moderator: 'kay' })).toBe('Allowed by kay');
    expect(heldSettledLine({ status: 'denied', moderator: 'kay' })).toBe('Denied by kay');
    expect(heldSettledLine({ status: 'denied', moderator: '' })).toBe('Denied');
    expect(heldSettledLine({ status: 'expired' })).toBe('Expired');
    expect(heldSettledLine(undefined)).toBe('Expired');
  });

  it('name who answered an unban request', () => {
    const s = (action: string, by_name: string | null) => ({ request_id: 'r', user_id: 'u', by_id: null, by_name, action });
    expect(requestSettledLine(s('approved', 'kay'))).toBe('Approved by kay');
    expect(requestSettledLine(s('denied', 'kay'))).toBe('Denied by kay');
    expect(requestSettledLine(s('unbanned', null))).toBe('Unbanned');
    expect(requestSettledLine(undefined)).toBe('Answered');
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
    expect(supersededLine(old, [ban, old])).toBe('Now banned by mod_b');
    expect(liftState(old, [ban, old], false)).toEqual({ kind: 'settled', line: 'Now banned by mod_b' });
    expect(liftState(ban, [ban, old], false)).toEqual({ kind: 'live' });
  });

  it('a newer timeout makes an older ban stale', () => {
    const ban = entry({ action: 'ban' });
    const timeout = entry({ id: 'e2', moderator: 'mod_b', at_ms: 2000 });
    expect(supersededLine(ban, [timeout, ban])).toBe('Now timed out by mod_b');
  });

  it('another chatter or an older action never settles a row', () => {
    const e = entry({ at_ms: 2000 });
    expect(supersededLine(e, [entry({ id: 'x', target_id: '7', at_ms: 3000 }), entry({ id: 'y', at_ms: 500 })])).toBeNull();
  });

  it('a timeout that ran out has nothing to lift', () => {
    expect(liftState(entry({}), [], true)).toEqual({ kind: 'settled', line: 'Timeout ended' });
    expect(liftState(entry({ liftable: false }), [], false)).toEqual({ kind: 'none' });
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

describe('every decision on the phone sheet goes through DecideButton', () => {
  const source = readFileSync(join(__dirname, 'ModerationSheet.tsx'), 'utf8');

  it('draws no bare button with a decision word', () => {
    const buttons = source.match(/<button[\s\S]*?<\/button>/g) ?? [];
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) {
      expect(b).not.toMatch(/>\s*(Allow|Deny|Approve|Unban|Lift timeout)\s*</);
      expect(b).not.toMatch(/'(Lift timeout|Unban)'/);
    }
  });

  it('wires each decision through the shared button', () => {
    for (const label of ['"Allow"', '"Deny"', '"Approve"']) expect(source).toContain(`<DecideButton label=${label}`);
    expect(source).toMatch(/<DecideButton\s+label=\{e\.action === 'timeout' \? 'Lift timeout' : 'Unban'\}/);
    // The core calls sit only inside their own handlers.
    expect(source.match(/resolveUnban\(/g)?.length).toBe(1);
    expect(source.match(/\.resolve\(id, allow\)/g)?.length).toBe(1);
    expect(source).not.toContain('liftPending');
  });
});
