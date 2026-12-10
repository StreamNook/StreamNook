// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CampaignLinkMark, CampaignLinkToClaim } from './CampaignLinkMarks';

const PROMPT = 'Link your Rust account to get these rewards';
const needs = { needs_link: true, link_prompt: PROMPT };
const fine = { needs_link: false, link_prompt: null };

describe('an in-progress campaign that needs a linked game account', () => {
  it('shows the mark and Link to claim under its progress', () => {
    const html = renderToStaticMarkup(<CampaignLinkToClaim card={needs} />);
    expect(html).toContain('<svg');
    expect(html).toContain('>Link to claim</span>');
    expect(html).toContain(`title="${PROMPT}"`);
  });

  it('shows nothing when no link is needed', () => {
    expect(renderToStaticMarkup(<CampaignLinkToClaim card={fine} />)).toBe('');
  });

  it('shows nothing when link_prompt is missing', () => {
    expect(renderToStaticMarkup(<CampaignLinkToClaim card={{ needs_link: true, link_prompt: null }} />)).toBe('');
  });
});

describe('the available campaign mark', () => {
  it('is named by Rust’s line', () => {
    const html = renderToStaticMarkup(<CampaignLinkMark card={needs} />);
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="${PROMPT}"`);
  });

  it('shows nothing when no link is needed', () => {
    expect(renderToStaticMarkup(<CampaignLinkMark card={fine} />)).toBe('');
  });
});

describe('the Rewards screen', () => {
  it('draws both on its campaign cards', () => {
    const screen = readFileSync(resolve(__dirname, '..', 'screens', 'RewardsScreen.tsx'), 'utf8');
    expect(screen).toContain('<CampaignLinkToClaim card={card} />');
    expect(screen).toContain('<CampaignLinkMark card={card} />');
    expect(screen).toContain('{campaignDetail.link_prompt}');
  });
});
