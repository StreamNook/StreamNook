// Two ways an image has made the page grow for as long as it is open, kept out
// by reading the source (measured 2026-12-12, Chromium 149):
//
// - An <img> that is off the page and has its `srcset` set, or its `src` or
//   `srcset` attribute removed, is registered with the document again and is
//   never collected, and neither is anything it hangs from. Clearing the images
//   of trimmed chat rows kept every row ever drawn.
// - An animated AVIF keeps about 3.8 MB of decoder memory, so every 7TV emote
//   URL comes from staticEmoteUrl.ts, which asks for WebP.

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');

function sources(dir = ROOT): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const files = sources().map((path) => ({
  name: relative(ROOT, path).replace(/\\/g, '/'),
  text: readFileSync(path, 'utf8'),
}));

const CLEARS_A_SOURCE = /\.removeAttribute\(\s*['"](?:src|srcset)['"]\s*\)/;
const SETS_A_SRCSET = /\.srcset\s*=[^=]/;

/** Rows whose images may be swapped after a failed load, each behind `isConnected`. */
const SWAPS_LIVE_IMAGES = ['components/ChatMessage.tsx', 'components/chat/EmotePickerPanel.tsx'];

describe('images never pin what they hang from', () => {
  it('an image made in code never has its srcset set or its source removed', () => {
    const offenders = files.filter(
      ({ text }) => /new Image\(/.test(text) && (CLEARS_A_SOURCE.test(text) || SETS_A_SRCSET.test(text)),
    );
    expect(offenders.map((f) => f.name)).toEqual([]);
  });

  it('no code clears the images inside an element', () => {
    const offenders = files.filter(
      ({ text }) => /querySelectorAll\(\s*['"]img['"]\s*\)/.test(text) && CLEARS_A_SOURCE.test(text),
    );
    expect(offenders.map((f) => f.name)).toEqual([]);
  });

  it('a failed image is swapped only while it is on the page', () => {
    const swapping = files.filter(({ text }) => SETS_A_SRCSET.test(text));
    expect(swapping.map((f) => f.name).sort()).toEqual([...SWAPS_LIVE_IMAGES].sort());
    for (const { name, text } of swapping) {
      const guard = text.indexOf('if (!t.isConnected) return;');
      expect(guard, name).toBeGreaterThan(-1);
      expect(text.search(SETS_A_SRCSET), name).toBeGreaterThan(guard);
    }
  });
});

describe('7TV emotes are WebP', () => {
  it('only staticEmoteUrl.ts builds a 7TV emote file URL from a format', () => {
    const offenders = files.filter(({ text }) => /cdn\.7tv\.app\/emote\/[^'"`\s]*\.avif/.test(text));
    expect(offenders.map((f) => f.name)).toEqual([]);
  });
});
