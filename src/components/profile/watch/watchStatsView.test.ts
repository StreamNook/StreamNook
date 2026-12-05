import { describe, expect, it } from 'vitest';
import owner from './fixtures/owner.json';
import publicView from './fixtures/public.json';
import someHidden from './fixtures/public-some-hidden.json';
import none from './fixtures/none.json';
import cases from './fixtures/hidden_cases.json';
import {
  NONE,
  OWNER_PATHS,
  PUBLIC_PATHS,
  filterByHidden,
  keyPaths,
  toPublic,
  type WatchAnswer,
} from './watchStatsView';

const OWNER = owner as unknown as WatchAnswer;
const PUBLIC = publicView as unknown as WatchAnswer;

describe('watch contract', () => {
  it('the fixtures cover every contract path, and nothing else', () => {
    const seen = new Set<string>();
    for (const f of [OWNER, PUBLIC, someHidden.answer as unknown as WatchAnswer]) {
      if (f.state === 'shown') for (const p of keyPaths(f.view)) seen.add(p);
    }
    expect([...seen].sort()).toEqual([...new Set([...PUBLIC_PATHS, ...OWNER_PATHS])].sort());
  });

  it('a public fixture carries no owner path', () => {
    if (PUBLIC.state !== 'shown') throw new Error('public fixture must be shown');
    const paths = keyPaths(PUBLIC.view);
    for (const p of OWNER_PATHS) expect(paths).not.toContain(p);
    expect(paths.sort()).toEqual([...PUBLIC_PATHS].sort());
  });

  it('every number is a whole number', () => {
    const walk = (v: unknown): void => {
      if (typeof v === 'number') expect(Number.isInteger(v)).toBe(true);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    [owner, publicView, someHidden, none].forEach(walk);
  });

  it('toPublic of the owner answer is exactly the public answer', () => {
    expect(toPublic(OWNER)).toEqual(PUBLIC);
  });

  it('toPublic of an owner none is exactly none', () => {
    expect(toPublic({ v: 1, state: 'none', owner: true, member: '123456789' })).toEqual(none);
    expect(NONE).toEqual(none);
  });

  it('filterByHidden matches the partly hidden fixture', () => {
    expect(filterByHidden(PUBLIC, someHidden.hidden)).toEqual(someHidden.answer);
  });

  it.each(cases.cases)('stored list $hidden', ({ hidden, keys }) => {
    const out = filterByHidden(PUBLIC, hidden);
    if (keys === 'none') {
      expect(out).toEqual(none);
      return;
    }
    if (out.state !== 'shown') throw new Error('expected a shown answer');
    expect(Object.keys(out.view).sort()).toEqual([...keys].sort());
  });

  it('a none answer passes through the filter untouched', () => {
    expect(filterByHidden(NONE, [])).toEqual(none);
  });
});
