// The hype bar's top row, as it fits a narrow chat (fitHeaderDensity steps
// 1 to 5): Brandon (2026-11-21) wants both amounts whenever they fit, and when
// one has to go, the bits go first ("bits are kinda the 2nd priority in whats
// left for a hype train level"). The subs still needed stay at every step,
// with the level and the timer.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'globals.css'), 'utf8');
const banner = readFileSync(resolve(__dirname, '../components/HypeTrainBanner.tsx'), 'utf8');

// Every class the hiding rule names for one density step.
function hiddenAt(step: number): string[] {
  const block = css.slice(css.indexOf('/* The bar\'s top row, stepped down by fitHeaderDensity'));
  const rule = block.slice(0, block.indexOf('{'));
  return [...rule.matchAll(new RegExp(`\\.hype-train-level\\[data-density='${step}'\\] \\.(hype-train-[a-z-]+)`, 'g'))].map((m) => m[1]);
}

describe('hype bar fit order', () => {
  it('drops the bits first and never the subs', () => {
    expect(hiddenAt(1)).toEqual(['hype-train-bits']);
    for (const step of [1, 2, 3, 4, 5]) {
      expect(hiddenAt(step)).toContain('hype-train-bits');
      expect(hiddenAt(step)).not.toContain('hype-train-subs');
    }
  });

  it('keeps the later steps in their order: to go, the treasure chip, then the type words', () => {
    expect(hiddenAt(2)).toEqual(['hype-train-bits', 'hype-train-togo']);
    expect(hiddenAt(3)).toEqual(['hype-train-bits', 'hype-train-togo', 'hype-train-treasure']);
    expect(hiddenAt(4)).toContain('hype-train-name-long');
    expect(hiddenAt(5)).toContain('hype-train-name');
  });

  it('wraps the bits with their divider, so the subs stand alone when the bits go', () => {
    const bits = banner.indexOf('className="hype-train-bits');
    const subs = banner.indexOf('className="hype-train-subs');
    expect(bits).toBeGreaterThan(0);
    expect(subs).toBeGreaterThan(bits);
    expect(banner.slice(bits, subs)).toContain('hype-train-need-divider');
  });
});
