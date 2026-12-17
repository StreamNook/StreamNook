// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => null) }));

import { invoke } from '@tauri-apps/api/core';
import { t } from '../../i18n';
import { mayTakeFocus, type ChestResults } from '../../services/legendaryChests';
import { ChestReveal, type ChestRevealProps } from './ChestReveal';

const RESULTS: ChestResults = {
  pulls: [
    { id: 'pd', token: 'PogChampDivine', tier: 'divine', family: 'PogChamp', count: 1, new: true },
    { id: 'kr', token: 'KappaRare', tier: 'rare', family: 'Kappa', count: 3, new: true },
  ],
  duplicates: [{ id: 'lu', token: 'LULUncommon', tier: 'uncommon', family: 'LUL', count: 2, new: false }],
  summary: 'You opened 6 Emote Chests',
  bonus_line: '3 of 10 duplicates toward a bonus Emote Chest',
  provisional: false,
  late_line: null,
  share_label: "Share in xqc's chat",
  introductory: false,
};

describe('ChestReveal', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onSkip = vi.fn();
  const onDone = vi.fn();
  const onChanged = vi.fn();

  const render = async (props: Partial<ChestRevealProps> = {}, reel?: ReactNode) => {
    await act(async () => {
      root.render(
        <>
          <textarea data-typing="" />
          <div data-legendary-collection="">
            <button type="button" data-focus-here="" />
            <ChestReveal
              results={RESULTS}
              phase="results"
              reel={reel}
              shareAllowed
              onSkip={onSkip}
              onDone={onDone}
              onChanged={onChanged}
              {...props}
            />
          </div>
        </>,
      );
    });
  };
  const q = (sel: string) => container.querySelector(sel);
  const qa = (sel: string) => [...container.querySelectorAll(sel)];

  beforeEach(() => {
    vi.mocked(invoke).mockClear();
    onSkip.mockClear();
    onDone.mockClear();
    onChanged.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows the new pulls as cards, grouped xN, in the order Rust sent (rarest first)', async () => {
    await render();
    expect(qa('[data-legendary-pull]').map((el) => el.getAttribute('data-legendary-pull'))).toEqual(['pd', 'kr']);
    expect(q('[data-legendary-pull="kr"] [data-legendary-count]')?.textContent).toBe('×3');
    expect(q('[data-legendary-pull="pd"] [data-legendary-count]')).toBeNull();
    expect(qa('[data-legendary-new]')).toHaveLength(2);
    expect(q('[data-legendary-results]')?.textContent).toContain('You opened 6 Emote Chests');
  });

  it('marks duplicates as Duplicate chips with their count, and shows the bonus line', async () => {
    await render();
    const chip = q('[data-legendary-duplicate="lu"]');
    expect(chip?.textContent).toContain(t('legendary-duplicate'));
    expect(chip?.textContent).toContain('×2');
    expect(q('[data-legendary-bonus]')?.textContent).toBe('3 of 10 duplicates toward a bonus Emote Chest');
  });

  it('offers Share only with a share label and where a share may post', async () => {
    await render();
    const share = q('[data-legendary-share]') as HTMLButtonElement;
    expect(share.textContent).toContain("Share in xqc's chat");
    await act(async () => {
      share.click();
    });
    expect(vi.mocked(invoke)).toHaveBeenCalledWith('share_legendary_pulls');
    await render({ results: { ...RESULTS, share_label: null } });
    expect(q('[data-legendary-share]')).toBeNull();
    await render({ shareAllowed: false });
    expect(q('[data-legendary-share]')).toBeNull();
  });

  it('focuses Done when focus was inside the collection', async () => {
    await render({ results: null });
    (q('[data-focus-here]') as HTMLButtonElement).focus();
    await render();
    expect(document.activeElement).toBe(q('[data-legendary-done]'));
  });

  it('never takes focus from typing', async () => {
    await render({ results: null });
    (q('[data-typing]') as HTMLTextAreaElement).focus();
    await render();
    expect(document.activeElement).toBe(q('[data-typing]'));
  });

  it('keeps the results under a spinning reel, and a click skips to them', async () => {
    await render({ phase: 'spinning' }, <div data-reel-probe="" />);
    expect(q('[data-reel-probe]')).not.toBeNull();
    expect(q('[data-legendary-results]')).toBeNull();
    act(() => {
      (q('[data-legendary-reveal]') as HTMLElement).click();
    });
    expect(onSkip).toHaveBeenCalledTimes(1);
    await render({ phase: 'results' }, <div data-reel-probe="" />);
    expect(q('[data-reel-probe]')).not.toBeNull();
    expect(q('[data-legendary-results]')).not.toBeNull();
  });

  it('shows the results at once without a reel, and waits calmly with none yet', async () => {
    await render({ phase: 'spinning' });
    expect(q('[data-legendary-results]')).not.toBeNull();
    await render({ phase: 'spinning', results: null });
    expect(q('[data-legendary-waiting]')).not.toBeNull();
    expect(q('[data-legendary-done]')).toBeNull();
  });

  it('gives only the Divine card its foil', async () => {
    await render();
    expect(q('[data-legendary-pull="pd"]')?.classList.contains('sn-legendary-foil')).toBe(true);
    expect(q('[data-legendary-pull="kr"]')?.classList.contains('sn-legendary-foil')).toBe(false);
  });

  it('offers Use in chat when onInsert is provided, inserting the emote and finishing', async () => {
    const onInsert = vi.fn();
    await render({ onInsert });
    const useBtn = q('[data-legendary-use-in-chat]') as HTMLButtonElement;
    expect(useBtn).not.toBeNull();
    act(() => useBtn.click());
    expect(onInsert).toHaveBeenCalledWith('PogChampDivine');
    expect(onDone).toHaveBeenCalledTimes(1);

    onInsert.mockClear();
    onDone.mockClear();
    const rareCard = q('[data-legendary-pull="kr"]') as HTMLButtonElement;
    act(() => rareCard.click());
    expect(onInsert).toHaveBeenCalledWith('KappaRare');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('mayTakeFocus: inside or nothing focused yes, typing or elsewhere no', () => {
    const panel = document.createElement('div');
    const inside = document.createElement('button');
    const outside = document.createElement('button');
    const field = document.createElement('input');
    panel.appendChild(inside);
    panel.appendChild(field);
    expect(mayTakeFocus(panel, inside)).toBe(true);
    expect(mayTakeFocus(panel, document.body)).toBe(true);
    expect(mayTakeFocus(panel, null)).toBe(true);
    expect(mayTakeFocus(panel, outside)).toBe(false);
    expect(mayTakeFocus(panel, field)).toBe(false);
    expect(mayTakeFocus(null, inside)).toBe(false);
  });
});
