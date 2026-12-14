import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AUTOPILOT_PAUSED_TOAST,
  DROPS_PAGE_STOP_TOAST,
  setAutopilotResumes,
  stopArgs,
  stoppedCollectingToast,
  stopToast,
} from './dropsStop';

describe('stopArgs', () => {
  it('names the campaign the control shows', () => {
    expect(stopArgs('c-frog')).toEqual({ campaign_id: 'c-frog' });
  });
  it('sends nothing when no campaign is known', () => {
    expect(stopArgs(null)).toEqual({});
    expect(stopArgs('')).toEqual({});
    expect(stopArgs()).toEqual({});
  });
});

describe('stopToast', () => {
  it('says Autopilot is paused while Missing badges is on and it can resume', () => {
    expect(stopToast({ collect_missing_badges: true }, DROPS_PAGE_STOP_TOAST, true)).toBe(
      'Autopilot is paused. Press Resume on its Right now card to carry on.',
    );
  });
  it('says Autopilot is paused while All drops is on and it can resume', () => {
    expect(stopToast({ automation_enabled: true }, DROPS_PAGE_STOP_TOAST, true)).toBe(AUTOPILOT_PAUSED_TOAST);
  });
  it('only says it stopped when an older Autopilot cannot resume', () => {
    expect(stopToast({ automation_enabled: true }, DROPS_PAGE_STOP_TOAST, false)).toBe('Autopilot stopped.');
    expect(stopToast({ collect_missing_badges: true }, 'x', false)).toBe(DROPS_PAGE_STOP_TOAST);
  });
  it('reads whether the running Autopilot resumes from its status', () => {
    setAutopilotResumes(false);
    expect(stopToast({ automation_enabled: true }, 'x')).toBe(DROPS_PAGE_STOP_TOAST);
    setAutopilotResumes(true);
    expect(stopToast({ automation_enabled: true }, 'x')).toBe(AUTOPILOT_PAUSED_TOAST);
    setAutopilotResumes(false);
  });
  it('keeps the route words when neither mode is on', () => {
    expect(stopToast({ collect_missing_badges: false, automation_enabled: false }, DROPS_PAGE_STOP_TOAST)).toBe(
      'Autopilot stopped.',
    );
    expect(stopToast({}, stoppedCollectingToast('Fallout 76'))).toBe('Stopped collecting Fallout 76 drops.');
    expect(stopToast(null, DROPS_PAGE_STOP_TOAST)).toBe('Autopilot stopped.');
    expect(AUTOPILOT_PAUSED_TOAST).not.toMatch(/—/);
  });
});

// Every place the app sends drops.stop names its campaign and words its toast through these.
describe('the Stop routes', () => {
  const read = (p: string) => readFileSync(resolve(__dirname, p), 'utf8').replace(/\r\n/g, '\n');
  for (const file of ['../components/DropsCenter.tsx', '../components/Home.tsx', '../components/ChatWidget.tsx']) {
    it(`${file} sends a campaign and a paused toast`, () => {
      const src = read(file);
      expect(src).toMatch(/action: 'drops\.stop', args: stopArgs\(/);
      expect(src).not.toMatch(/action: 'drops\.stop', args: \{\}/);
      expect(src).toContain('stopToast(');
    });
  }
});
