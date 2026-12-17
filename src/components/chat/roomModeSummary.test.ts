import { describe, expect, it } from 'vitest';
import type { RoomModeView } from '../../stores/chatConnectionStore';
import { summarizeRoomModes } from './roomModeSummary';

describe('summarizeRoomModes', () => {
  it('ranks followers-only ahead of 1m slow mode even when slow applies and follow status is unknown', () => {
    const view: RoomModeView = {
      modes: [
        {
          kind: 'slow',
          label: 'Slow mode (1 minute)',
          compact: 'Slow mode (1m)',
          short: 'Slow 1m',
          detail: 'Chatters wait 1 minute between messages.',
          applies_to_you: true,
        },
        {
          kind: 'followers_only',
          label: 'Followers-only chat (10 minutes)',
          compact: 'Followers-only (10m)',
          short: 'Followers 10m',
          detail: 'Only accounts that have followed for 10 minutes can chat.',
          applies_to_you: null,
        },
      ],
      chip: 'Slow 1m',
      exempt: false,
      prompt: 'Slow mode (1m)',
      prompt_short: 'Slow 1m',
      standing: null,
      slow_seconds: 60,
      blocked: null,
      reason: null,
    };

    const summary = summarizeRoomModes(view);
    expect(summary.ordered.map((m) => m.kind)).toEqual(['followers_only', 'slow']);
    expect(summary.hardBlocked).toBeNull();
    expect(summary.chipText).toBe('Followers 10m');
    expect(summary.prompt).toBe('Followers-only (10m) · Slow 1m');
    expect(summary.promptShort).toBe('Followers 10m +1');
  });

  it('surfaces hard followers-only barrier alongside 1m slow mode when viewer does not follow', () => {
    const view: RoomModeView = {
      modes: [
        {
          kind: 'followers_only',
          label: 'Followers-only chat',
          compact: 'Followers-only',
          short: 'Followers-only',
          detail: 'Only followers can chat.',
          applies_to_you: true,
        },
        {
          kind: 'slow',
          label: 'Slow mode (1 minute)',
          compact: 'Slow mode (1m)',
          short: 'Slow 1m',
          detail: 'Chatters wait 1 minute between messages.',
          applies_to_you: true,
        },
      ],
      chip: 'Followers-only',
      exempt: false,
      prompt: 'Follow to chat',
      prompt_short: 'Follow to chat',
      standing: null,
      slow_seconds: 60,
      blocked: 'followers_only',
      reason: 'Follow to chat',
    };

    const summary = summarizeRoomModes(view);
    expect(summary.hardBlocked).toBe('followers_only');
    expect(summary.prompt).toBe('Follow to chat · Slow 1m');
    expect(summary.promptShort).toBe('Follow to chat +1');
    expect(summary.secondaryModes.map((m) => m.kind)).toEqual(['slow']);
  });

  it('joins 3 active barriers cleanly as primary · second · +1 with sub-only blocking', () => {
    const view: RoomModeView = {
      modes: [
        { kind: 'slow', label: 'Slow mode (30 seconds)', compact: 'Slow mode (30s)', short: 'Slow 30s', detail: 'Wait 30s.', applies_to_you: true },
        { kind: 'emote_only', label: 'Emote-only chat', compact: 'Emote-only', short: 'Emote-only', detail: 'Emotes only.', applies_to_you: true },
        { kind: 'subs_only', label: 'Subscribers-only chat', compact: 'Sub-only', short: 'Sub-only', detail: 'Subs only.', applies_to_you: true },
      ],
      chip: 'Sub-only',
      exempt: false,
      prompt: 'Sub-only',
      prompt_short: 'Sub-only',
      standing: null,
      slow_seconds: 30,
      blocked: 'subs_only',
      reason: 'Only subscribers can chat in this room.',
    };

    const summary = summarizeRoomModes(view);
    expect(summary.hardBlocked).toBe('subs_only');
    expect(summary.ordered.map((m) => m.kind)).toEqual(['subs_only', 'emote_only', 'slow']);
    expect(summary.prompt).toBe('Sub-only · Emote-only · +1');
    expect(summary.promptShort).toBe('Sub-only +2');
    expect(summary.secondaryModes.map((m) => m.kind)).toEqual(['emote_only', 'slow']);
  });

  it('never hard-blocks a viewer who meets followers-only, keeping slow mode active and followers-only listed as secondary', () => {
    const view: RoomModeView = {
      modes: [
        { kind: 'followers_only', label: 'Followers-only chat (10 minutes)', compact: 'Followers-only (10m)', short: 'Followers 10m', detail: 'Follow 10m.', applies_to_you: false },
        { kind: 'slow', label: 'Slow mode (1 minute)', compact: 'Slow mode (1m)', short: 'Slow 1m', detail: 'Wait 1m.', applies_to_you: true },
      ],
      chip: 'Slow 1m',
      exempt: false,
      prompt: 'Slow mode (1m)',
      prompt_short: 'Slow 1m',
      standing: null,
      slow_seconds: 60,
      blocked: null,
      reason: null,
    };

    const summary = summarizeRoomModes(view);
    expect(summary.hardBlocked).toBeNull();
    expect(summary.binding.map((m) => m.kind)).toEqual(['slow']);
    expect(summary.ordered.map((m) => m.kind)).toEqual(['slow', 'followers_only']);
    expect(summary.prompt).toBe('Slow mode (1m)');
    expect(summary.secondaryModes.map((m) => m.kind)).toEqual(['followers_only']);
  });

  it('never treats emote_only as a hard block because the emote menu still sends', () => {
    const view: RoomModeView = {
      modes: [
        { kind: 'emote_only', label: 'Emote-only chat', compact: 'Emote-only', short: 'Emote-only', detail: 'Emotes only.', applies_to_you: true },
      ],
      chip: 'Emote-only',
      exempt: false,
      prompt: 'Emote-only chat',
      prompt_short: 'Emote-only',
      standing: null,
      slow_seconds: 0,
      blocked: 'emote_only',
      reason: 'Emote-only chat',
    };
    const summary = summarizeRoomModes(view);
    expect(summary.hardBlocked).toBeNull();
  });
});
