import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { IMG_DECODING, IS_MAC } from './platform';

const ROOT = join(__dirname, '..');

function walkTsFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      // Android WebView (Chromium) does not suffer macOS WebKit's per-image
      // ImageFrameWorkQueue GCD thread exhaustion.
      if (entry === 'mobile' || entry === 'test') continue;
      walkTsFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe('IMG_DECODING macOS WebKit safeguard', () => {
  it('picks sync on macOS and async elsewhere', () => {
    expect(IMG_DECODING).toBe(IS_MAC ? 'sync' : 'async');
  });

  it('forbids hardcoded decoding="async" in desktop components and utils', () => {
    // On macOS WebKit, decoding="async" on animated images spawns one
    // persistent org.webkit.ImageDecoder GCD thread per image in MemoryCache
    // until macOS's 512-thread workqueue cap deadlocks WebKit IPC ([PageHang]).
    // Every desktop <img> must route through IMG_DECODING from utils/platform.
    const pattern = /\bdecoding\s*(?:=\s*["']async["']|:\s*["']async["'])|\.decoding\s*=\s*["']async["']/;
    const offenders: string[] = [];
    for (const file of walkTsFiles(ROOT)) {
      const rel = relative(ROOT, file).replace(/\\/g, '/');
      if (rel === 'utils/platform.ts') continue;
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
        if (pattern.test(trimmed)) {
          offenders.push(`${rel}:${idx + 1}: ${trimmed}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
