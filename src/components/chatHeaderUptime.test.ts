// Run with: npm test
//
// With two chats in MultiChat, one header's "Live for" clock flipped between
// two channels' times and the other froze, jumping forward only when something
// else re-rendered it. Every ChatWidget header found its uptime span with
// `document.getElementById('stream-uptime-display')`, so each header's tick
// wrote into the first one. MultiChat and the chat dock mount several
// ChatWidgets in one window, so the header's clock must hold its own span.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync(new URL('./ChatWidget.tsx', import.meta.url), 'latin1');

describe('chat header uptime clock', () => {
  it('ticks into its own span by ref, never a span found by DOM id', () => {
    expect(src).not.toContain('stream-uptime-display');
    expect(src).not.toMatch(/getElementById\([^)]*uptime/i);
    expect(src).toContain('<span ref={uptimeSpanRef} />');
    expect(src).toMatch(/uptimeSpanRef\.current\.textContent = formatUptimeClock\(liveStartedAt\)/);
  });

  it('ticks every second, restarting when the start time changes', () => {
    const tick = src.slice(src.indexOf('const updateUptime = () =>'));
    expect(tick).toMatch(/^[\s\S]*?setInterval\(updateUptime, 1000\)[\s\S]*?\}, \[liveStartedAt\]\);/);
  });

  it('the span renders no text of its own for the tick to fight with', () => {
    expect(src).not.toContain('streamUptimeRef');
  });
});
