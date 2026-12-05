import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(resolve(__dirname, p), 'utf8').replace(/\r\n/g, '\n');

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function splitTopLevelCommas(selectorText: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selectorText.length; i++) {
    const ch = selectorText[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      const part = selectorText.slice(start, i).trim();
      if (part) out.push(part);
      start = i + 1;
    }
  }
  const tail = selectorText.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function extractRules(css: string): Array<{ selector: string; body: string }> {
  const clean = stripComments(css);
  const out: Array<{ selector: string; body: string }> = [];
  let i = 0;
  while (i < clean.length) {
    const open = clean.indexOf('{', i);
    if (open === -1) break;
    const header = clean.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < clean.length && depth > 0) {
      if (clean[j] === '{') depth++;
      else if (clean[j] === '}') depth--;
      j++;
    }
    const inner = clean.slice(open + 1, j - 1);
    if (header.startsWith('@')) {
      out.push(...extractRules(inner));
    } else if (header) {
      out.push({ selector: header, body: inner.trim() });
    }
    i = j;
  }
  return out;
}

describe('NookMas CSS scoping and cursor pins', () => {
  const nookCss = read('./theme-nookmas.css');
  const rules = extractRules(nookCss);

  it('scopes every stage rule and preserves exact D11 card and D13 halo rules', () => {
    for (const rule of rules) {
      for (const sel of splitTopLevelCommas(rule.selector)) {
        if (
          sel.includes('.media-card') ||
          sel.includes('.glass-panel') ||
          rule.body.includes('text-shadow') ||
          sel.includes('vignette')
        ) {
          expect(
            sel.startsWith('html[data-sn-nookmas-stage]') || sel.startsWith('.sn-nookmas-stage'),
            `selector not stage-scoped: ${sel}`,
          ).toBe(true);
        }
      }
    }

    const cardPaintRule = rules.find(
      (r) =>
        r.selector ===
        'html[data-sn-nookmas-stage] .sn-nookmas-stage :is(.media-card, .glass-panel[data-avatar-key], .glass-panel[data-avatar-hover])',
    );
    expect(cardPaintRule).toBeDefined();
    expect(cardPaintRule!.body).toContain('background-color: rgba(10, 10, 15, 0.78)');
    expect(cardPaintRule!.body).toContain('background-image: none');
    expect(cardPaintRule!.body).not.toContain('box-shadow');

    const avatarBlurRule = rules.find(
      (r) =>
        r.selector ===
        'html[data-sn-nookmas-stage] .sn-nookmas-stage :is(.glass-panel[data-avatar-key], .glass-panel[data-avatar-hover])',
    );
    expect(avatarBlurRule).toBeDefined();
    expect(avatarBlurRule!.body).toContain('-webkit-backdrop-filter: none');
    expect(avatarBlurRule!.body).toContain('backdrop-filter: none');
    expect(avatarBlurRule!.body).not.toContain('box-shadow');

    const cardBorderRule = rules.find(
      (r) =>
        r.selector ===
        'html[data-sn-nookmas-stage] .sn-nookmas-stage .media-card',
    );
    expect(cardBorderRule).toBeDefined();
    expect(cardBorderRule!.body).toContain('border-color: rgba(255, 250, 248, 0.22)');
    expect(cardBorderRule!.body).not.toContain('box-shadow');

    const inheritIdx = nookCss.indexOf('text-shadow: inherit');
    const clipIdx = nookCss.indexOf('.bg-clip-text');
    const chipIdx = nookCss.indexOf('.card-chip');
    expect(inheritIdx).toBeGreaterThan(-1);
    expect(inheritIdx).toBeLessThan(clipIdx);
    expect(inheritIdx).toBeLessThan(chipIdx);

    const peekRule = rules.find(
      (r) => r.selector === 'html[data-sn-nookmas-stage] .sn-nookmas-stage[data-nookmas-peek] [data-home-scroll]',
    );
    expect(peekRule).toBeDefined();
    expect(peekRule!.body).toContain('opacity: 0');
    expect(peekRule!.body).toContain('pointer-events: none');
  });

  it('defines cursor variables, zero-specificity element rules, tailwind mappings, base layer, and ProfileCard var', () => {
    const rootRule = rules.find((r) => r.selector === 'html[data-theme-effect="nookmas"]');
    expect(rootRule).toBeDefined();
    expect(rootRule!.body).toContain('--sn-cursor-default:');
    expect(rootRule!.body).toContain('--sn-cursor-pointer:');
    expect(rootRule!.body).toContain('--sn-cursor-text:');
    expect(rootRule!.body).toContain('cursor: var(--sn-cursor-default)');

    const cursorElementRules = rules.filter((r) => r.selector.startsWith(':where(html[data-theme-effect="nookmas"])'));
    expect(cursorElementRules).toHaveLength(3);

    const textRule = cursorElementRules.find((r) => r.body.includes('--sn-cursor-text'));
    expect(textRule).toBeDefined();
    for (const part of [
      'input:not([type]):not(:disabled)',
      'input[type="text"]:not(:disabled)',
      'input[type="search"]:not(:disabled)',
      'input[type="url"]:not(:disabled)',
      'input[type="email"]:not(:disabled)',
      'input[type="password"]:not(:disabled)',
      'input[type="number"]:not(:disabled)',
      'input[type="tel"]:not(:disabled)',
      'textarea:not(:disabled)',
      '[contenteditable]:not([contenteditable="false"])',
    ]) {
      expect(textRule!.selector).toContain(part);
    }

    const pointerRule = cursorElementRules.find((r) => r.body.includes('--sn-cursor-pointer'));
    expect(pointerRule).toBeDefined();
    for (const part of [
      'a:any-link',
      'select:not(:disabled)',
      'input[type="checkbox"]:not(:disabled)',
      'input[type="radio"]:not(:disabled)',
      'input[type="color"]:not(:disabled)',
      'input[type="file"]:not(:disabled)',
      'input[type="button"]:not(:disabled)',
      'input[type="submit"]:not(:disabled)',
      'input[type="reset"]:not(:disabled)',
    ]) {
      expect(pointerRule!.selector).toContain(part);
    }

    const defaultRule = cursorElementRules.find((r) => r.body.includes('--sn-cursor-default'));
    expect(defaultRule).toBeDefined();
    expect(defaultRule!.selector).toContain('label');
    expect(defaultRule!.selector).toContain('input[type="range"]');

    const tw = read('../../tailwind.config.js');
    expect(tw).toContain("pointer: 'var(--sn-cursor-pointer, pointer)'");
    expect(tw).toContain("default: 'var(--sn-cursor-default, default)'");
    expect(tw).toContain("text: 'var(--sn-cursor-text, text)'");

    const globals = read('./globals.css');
    expect(globals).toContain('button, [role="button"]');
    expect(globals).toContain('cursor: var(--sn-cursor-pointer, pointer)');
    expect(globals).toContain('cursor: var(--sn-cursor-default, default)');
    const plyrIdx = globals.indexOf('.video-player-container .plyr__control {');
    expect(plyrIdx).toBeGreaterThan(-1);
    expect(globals.slice(plyrIdx, plyrIdx + 160)).toContain('cursor: var(--sn-cursor-pointer, pointer)');

    const profileCard = read('../components/UserProfileCard.tsx');
    expect(profileCard).not.toContain("cursor: isDragging ? 'grabbing' : 'default'");
    expect(profileCard).toContain("cursor: isDragging ? 'grabbing' : 'var(--sn-cursor-default, default)'");
  });
});
