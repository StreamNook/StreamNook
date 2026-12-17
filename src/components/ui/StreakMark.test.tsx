// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StreakMark } from './StreakMark';
import { streakWording } from '../../utils/streakWording';
import { t } from '../../i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const source = (file: string) => readFileSync(join(__dirname, '..', file), 'utf8');

describe('StreakMark', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it('draws the flame first and then the count, named by one wording', () => {
    act(() => root.render(<StreakMark count={12} />));
    const mark = host.firstElementChild as HTMLElement;
    expect(mark.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(mark.textContent).toBe('12');
    expect(mark.getAttribute('aria-label')).toBe('12-stream watch streak');
    expect(streakWording(1, t)).toBe('1-stream watch streak');
    expect(mark.className).toContain('tabular-nums');
  });

  it('is amber on dark and brown on a light theme, and stays amber over a surface that is always dark', () => {
    act(() => root.render(<StreakMark count={3} />));
    const themed = (host.firstElementChild as HTMLElement).className;
    expect(themed).toContain('text-[#fcd34d]');
    expect(themed).toContain('[html[data-theme-tone=light]_&]:text-[#92400e]');
    act(() => root.render(<StreakMark count={3} ground="dark" />));
    const dark = (host.firstElementChild as HTMLElement).className;
    expect(dark).toContain('text-[#fcd34d]');
    expect(dark).not.toContain('#92400e');
  });

  it('is the only streak mark: the Home cards, the sidebar and the Streaks tab all use it', () => {
    const home = source('Home.tsx');
    expect(home.match(/<StreakMark\b/g)).toHaveLength(3);
    expect(source('Sidebar.tsx')).toMatch(/<StreakMark\b/);
    expect(source('WatchStreaksPanel.tsx')).toMatch(/<StreakMark\b/);
    for (const file of ['Home.tsx', 'Sidebar.tsx']) {
      expect(source(file), file).not.toMatch(/<Flame\b/);
    }
    expect(source('WatchStreaksPanel.tsx')).not.toMatch(/stream streak</);
    expect(source('WatchStreaksPanel.tsx')).not.toMatch(/<WatchStreakFlame size=\{12\}/);
  });

  it('puts the offline card streak on the name line and keeps the platform mark on the last-live line', () => {
    const home = source('Home.tsx');
    const nameLine = home.indexOf('<h4 className="min-w-0 text-sm font-semibold text-textPrimary truncate');
    const streak = home.indexOf('<StreakMark count={offlineStreak}');
    const lastLive = home.indexOf('{lastLiveLabel(lastOnline, t)}');
    expect(nameLine).toBeGreaterThan(0);
    expect(streak).toBeGreaterThan(nameLine);
    expect(streak).toBeLessThan(lastLive);
  });
});

describe('Streaks tab rows', () => {
  it('never dim a row by opacity and give the state to a chip at 4.5:1 or better', () => {
    const panel = source('WatchStreaksPanel.tsx');
    expect(panel).toContain('[&>*]:!opacity-100');
    expect(panel).not.toContain('text-white/40 px-1');
    expect(panel).toContain('text-[#6EE7B7]');
    expect(panel).toMatch(/bg-white\/10[^"]*text-white\/85/);
  });

  it('draws the tab count in the unread color and clear of its label', () => {
    const island = source('DynamicIsland.tsx');
    expect(island).not.toContain('sn-notif-tab-count--amber');
    const css = readFileSync(join(__dirname, '..', '..', 'styles', 'globals.css'), 'utf8');
    expect(css).toMatch(/\.sn-notif-tab-count \{[^}]*left: calc\(100% \+ 2px\)/);
    expect(css).toMatch(/\.sn-notif-tab-count \{[^}]*var\(--color-unread\)/);
  });
});
