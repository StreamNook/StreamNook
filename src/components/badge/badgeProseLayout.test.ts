import { describe, expect, it } from 'vitest';
import { parseBadgeGuideLayout, pickSectionIcon } from './badgeProseLayout';

describe('parseBadgeGuideLayout', () => {
  it('splits Bonus Round multi-section prose into hero lead, overview, Bento sections, and callout', () => {
    const text = [
      'Epic Gifter 2026 is a global Twitch chat badge awarded to users who gift at least one subscription to a channel that reaches Level 1 on its Gift Sub Level Counter during Bonus Round 2026.',
      "Bonus Round 2026 is Twitch's end-of-year special gifting event, where communities unlock exclusive badges and emotes as they reach new gifting milestones.",
      'Participating Channels',
      'Bonus Round is available on Twitch Affiliate and Partner channels with Shared Discount Promotions enabled (the default setting).',
      'Gift Sub Level Counter',
      'Each participating channel has its own Gift Sub Level Counter, which tracks all gifted subscriptions throughout the event.',
      'How to Earn Epic Gifter 2026',
      'Gift at least one subscription to any participating channel that reaches Level 1 during Bonus Round 2026.',
      'Important: If a channel reaches Level 9, gifting at least one subscription unlocks all 3 Gifter badges.',
    ].join('\n\n');

    const layout = parseBadgeGuideLayout(text);
    expect(layout.lead).toContain('Epic Gifter 2026 is a global Twitch chat badge');
    expect(layout.overviewBlocks).toHaveLength(1);
    expect(layout.sections.map((s) => ({ title: s.title, icon: s.icon }))).toEqual([
      { title: 'Participating Channels', icon: 'channels' },
      { title: 'Gift Sub Level Counter', icon: 'counter' },
      { title: 'How to Earn Epic Gifter 2026', icon: 'earn' },
    ]);
    expect(layout.callouts).toEqual([
      {
        label: 'Important',
        tone: 'warning',
        text: 'If a channel reaches Level 9, gifting at least one subscription unlocks all 3 Gifter badges.',
      },
    ]);
  });

  it('keeps short single-paragraph badges compact without empty sections', () => {
    const layout = parseBadgeGuideLayout('Earned by watching 30 minutes on any participating channel.');
    expect(layout.lead).toBe('Earned by watching 30 minutes on any participating channel.');
    expect(layout.overviewBlocks).toEqual([]);
    expect(layout.sections).toEqual([]);
    expect(layout.callouts).toEqual([]);
  });

  it('parses bullet lists inside sections and distinguishes info vs warning callouts', () => {
    const text = [
      'Unlock the badge during the drop window.',
      'Eligible Rewards',
      '• Global chat badge\n• Animated emote',
      'Tip: Link your game account before claiming.',
    ].join('\n\n');

    const layout = parseBadgeGuideLayout(text);
    expect(layout.sections).toHaveLength(1);
    expect(layout.sections[0].blocks).toEqual([
      { kind: 'bullets', items: ['Global chat badge', 'Animated emote'] },
    ]);
    expect(layout.callouts).toEqual([
      { label: 'Tip', tone: 'info', text: 'Link your game account before claiming.' },
    ]);
  });

  it('picks semantic section icons accurately', () => {
    expect(pickSectionIcon('Participating Channels')).toBe('channels');
    expect(pickSectionIcon('Gift Sub Level Counter')).toBe('counter');
    expect(pickSectionIcon('How to Earn Epic Gifter 2026')).toBe('earn');
    expect(pickSectionIcon('Event Schedule')).toBe('schedule');
    expect(pickSectionIcon('Overview')).toBe('info');
  });
});
