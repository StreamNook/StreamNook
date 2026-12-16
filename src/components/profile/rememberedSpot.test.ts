// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  placeRememberedInWindow,
  placeRememberedPopup,
  readInWindowSpot,
  readPopupSpot,
  rememberInWindowSpot,
  rememberPopupSpot,
} from './cardPlacement';

const root = resolve(__dirname, '..', '..', '..');
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8');

const left = { position: { x: 0, y: 0 }, size: { width: 1920, height: 1080 } };
const right = { position: { x: 1920, y: 0 }, size: { width: 2560, height: 1440 } };
const card = { width: 440, height: 760 };

describe('the profile card reopens where it was last dragged', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    });
  });

  it('keeps a dragged spot exactly, on whichever monitor holds it', () => {
    expect(placeRememberedPopup({ x: 2300, y: 200 }, card, [left, right], 8)).toEqual({ x: 2300, y: 200 });
  });

  it('pulls a spot back inside its monitor when the card would overhang', () => {
    expect(placeRememberedPopup({ x: 1800, y: 900 }, card, [left, right], 8)).toEqual({ x: 1472, y: 312 });
  });

  it('falls back to the cursor placement when no monitor holds the spot or none was saved', () => {
    expect(placeRememberedPopup({ x: 5000, y: 100 }, card, [left, right], 8)).toBeNull();
    expect(placeRememberedPopup(null, card, [left, right], 8)).toBeNull();
  });

  it('round-trips both spots through storage and ignores junk', () => {
    expect(readPopupSpot()).toBeNull();
    rememberPopupSpot({ x: 12.4, y: 99.6 });
    expect(readPopupSpot()).toEqual({ x: 12, y: 100 });
    rememberInWindowSpot({ x: 30, y: 40 });
    expect(readInWindowSpot()).toEqual({ x: 30, y: 40 });
    localStorage.setItem('sn.profileCard.popupSpot', '{"x":"a"}');
    expect(readPopupSpot()).toBeNull();
  });

  it('keeps the in-window spot inside the window', () => {
    expect(placeRememberedInWindow({ x: 900, y: 900 }, card, { width: 1000, height: 1000 })).toEqual({ x: 550, y: 230 });
    expect(placeRememberedInWindow(null, card, { width: 1000, height: 1000 })).toBeNull();
  });

  it('opens beside the pointer when the click is on another monitor than the remembered spot', () => {
    const left = { position: { x: 0, y: 0 }, size: { width: 1920, height: 1080 } };
    const right = { position: { x: 1920, y: 0 }, size: { width: 1920, height: 1080 } };
    expect(placeRememberedPopup({ x: 300, y: 200 }, card, [right], 8)).toBeNull();
    expect(placeRememberedPopup({ x: 300, y: 200 }, card, [left], 8)).toEqual({ x: 300, y: 200 });
  });

  it('wires the popup to save a user drag and to open there', () => {
    const page = read('src/pages/ProfileCardPage.tsx');
    expect(page).toContain('rememberPopupSpot');
    expect(page).toMatch(/userDragged = true;\s+await appWindow\.startDragging/);
    expect(page).toMatch(/if \(!userDragged\) return;/);
    const opener = read('src/utils/openProfilePopup.ts');
    expect(opener).toMatch(/placeRememberedPopup\(\s*readPopupSpot\(\),[^;]*monitor \? \[monitor\] : monitors,/);
    const card = read('src/components/UserProfileCard.tsx');
    expect(card).toContain('rememberInWindowSpot(draggedToRef.current)');
    expect(card).toContain('readInWindowSpot()');
  });
});
