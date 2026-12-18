// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const invoke = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invoke(...args), convertFileSrc: (p: string) => p }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));

import { LegendaryName, LegendaryTierWord } from './LegendaryName';
import { EmoteCreditLine } from './EmoteCreditLine';

describe('LegendaryName', () => {
  it('draws the family plain and the rarity word in the tier color', () => {
    expect(renderToStaticMarkup(<LegendaryName name="PogChampDivine" legendary={{ tier: 'divine', family: 'PogChamp' }} />)).toBe(
      'PogChamp<span class="sn-legendary-ink" data-tier="divine">Divine</span>',
    );
  });

  it('draws any other name as it is', () => {
    expect(renderToStaticMarkup(<LegendaryName name="RareCandy" />)).toBe('RareCandy');
    expect(renderToStaticMarkup(<LegendaryName name="PogChampDivine" legendary={{ tier: 'epic', family: 'PogChamp' }} />)).toBe('PogChampDivine');
  });

  it('says the tier in the reader language, in the tier color', () => {
    expect(renderToStaticMarkup(<LegendaryTierWord tier="uncommon" className="uppercase" />)).toBe(
      '<span class="sn-legendary-ink uppercase" data-tier="uncommon">Uncommon</span>',
    );
  });
});

describe('EmoteCreditLine with its name', () => {
  it('colors a Legendary name from the lookup when the caller holds no mark', async () => {
    invoke.mockResolvedValue({ provider: 'twitch', kind_label: 'Legendary emote · Divine', legendary: { tier: 'divine', family: 'PogChamp' } });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<EmoteCreditLine provider="twitch" id="emotesv2_3aa2f02d0443434e9b0d1f37158ffb07" name="PogChampDivine" nameClassName="font-bold" />);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    const ink = container.querySelector('.font-bold .sn-legendary-ink');
    expect(ink?.textContent).toBe('Divine');
    expect(ink?.getAttribute('data-tier')).toBe('divine');
    expect(container.textContent).toContain('Legendary emote · Divine');
    act(() => root.unmount());
    container.remove();
  });
});
