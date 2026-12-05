// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { themes } from './index';
import { filterUnlockedThemes, isThemeUnlocked, NOOKMAS_ACCOLADE_ID, shouldAutoApplyNookmas } from './themeUnlocks';

describe('themeUnlocks', () => {
  const dec2026 = Date.parse('2026-12-15T12:00:00Z');
  const jan2027 = Date.parse('2027-01-05T12:00:00Z');

  it('always unlocks ungated built-in themes', () => {
    const empty = new Set<string>();
    expect(isThemeUnlocked('winters-glass', empty, null, jan2027)).toBe(true);
    expect(isThemeUnlocked('prism', empty, null, jan2027)).toBe(true);
  });

  it('unlocks ASCII Eve (nookmas) during December 2026 even before accolade loads', () => {
    expect(isThemeUnlocked('nookmas', new Set(), null, dec2026)).toBe(true);
  });

  it('hides ASCII Eve after December 2026 when not earned and not active', () => {
    expect(isThemeUnlocked('nookmas', new Set(), 'winters-glass', jan2027)).toBe(false);
    const filtered = filterUnlockedThemes(themes, new Set(), 'winters-glass', jan2027);
    expect(filtered.some((t) => t.id === 'nookmas')).toBe(false);
  });

  it('keeps ASCII Eve unlocked forever once nookmas_2026 accolade is earned', () => {
    const earned = new Set([NOOKMAS_ACCOLADE_ID]);
    expect(isThemeUnlocked('nookmas', earned, 'winters-glass', jan2027)).toBe(true);
    const filtered = filterUnlockedThemes(themes, earned, 'winters-glass', jan2027);
    expect(filtered.some((t) => t.id === 'nookmas')).toBe(true);
  });

  it('keeps ASCII Eve visible when already worn even offline after the window', () => {
    expect(isThemeUnlocked('nookmas', new Set(), 'nookmas', jan2027)).toBe(true);
  });

  it('auto-applies ASCII Eve once during December 2026 when not already worn', () => {
    expect(shouldAutoApplyNookmas('winters-glass', false, dec2026)).toBe(true);
    expect(shouldAutoApplyNookmas('winters-glass', true, dec2026)).toBe(false);
    expect(shouldAutoApplyNookmas('nookmas', false, dec2026)).toBe(false);
    expect(shouldAutoApplyNookmas('winters-glass', false, jan2027)).toBe(false);
  });
});
