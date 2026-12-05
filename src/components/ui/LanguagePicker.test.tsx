// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act, createElement } from 'react';

const setSettingsFieldsMock = vi.fn<
  (changes: Record<string, unknown>, order?: { stream: string; n: number }) => Promise<void>
>(() => Promise.resolve());

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => Promise.resolve(undefined)),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(() => Promise.resolve(() => {})),
}));

vi.mock('../../utils/settingsFields', () => ({
  setSettingsFields: (changes: Record<string, unknown>, order?: { stream: string; n: number }) =>
    setSettingsFieldsMock(changes, order),
}));

import { DEFAULT_AVAILABLE_LOCALES, __applyLocaleForTests, __resetI18nForTests } from '../../i18n';
import { LanguagePicker } from './LanguagePicker';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('LanguagePicker', () => {
  afterEach(() => {
    __resetI18nForTests();
    setSettingsFieldsMock.mockClear();
    document.body.innerHTML = '';
  });

  it('portals menu to document.body, shows detected OS language, and writes per-window WriteOrder', async () => {
    __applyLocaleForTests({
      revision: 1,
      locale: 'en-US',
      requested: null,
      detected: 'fr',
      ftl: '',
      available: DEFAULT_AVAILABLE_LOCALES,
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(createElement(LanguagePicker, { variant: 'select' }));
    });

    const trigger = host.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement;
    expect(trigger).toBeTruthy();

    await act(async () => {
      trigger.click();
    });

    // Menu must portal to document.body (outside host), avoiding SettingsCard overflow:hidden clipping.
    const menu = document.body.querySelector('[role="listbox"]');
    expect(menu).toBeTruthy();
    expect(host.contains(menu)).toBe(false);
    expect(menu?.textContent).toContain('Follow device language (Français)');
    expect(menu?.textContent).toContain('日本語');

    const jaOption = Array.from(menu!.querySelectorAll('[role="option"]')).find((el) =>
      el.textContent?.includes('日本語'),
    ) as HTMLButtonElement;
    await act(async () => {
      jaOption.click();
    });

    expect(setSettingsFieldsMock).toHaveBeenCalledTimes(1);
    const [changes1, order1] = setSettingsFieldsMock.mock.calls[0]!;
    expect(changes1).toEqual({ app_language: 'ja' });
    expect(order1).toBeDefined();
    expect(order1!.stream).toMatch(/^app_language:.+/);
    expect(order1!.stream).not.toBe('app_language');
    expect(order1!.n).toBeGreaterThan(1_700_000_000_000);

    // Second selection increments n strictly on the same stream.
    await act(async () => {
      trigger.click();
    });
    const followOption = document.body.querySelector('[role="option"]') as HTMLButtonElement;
    await act(async () => {
      followOption.click();
    });
    const [changes2, order2] = setSettingsFieldsMock.mock.calls[1]!;
    expect(changes2).toEqual({ app_language: null });
    expect(order2!.stream).toBe(order1!.stream);
    expect(order2!.n).toBe(order1!.n + 1);

    await act(async () => {
      root.unmount();
    });
  });

  it('closes on closeSignal change and never resurrects when revisiting an earlier step (0 -> 1 -> 0)', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(createElement(LanguagePicker, { variant: 'compact', align: 'left', closeSignal: 0 }));
    });
    const trigger = host.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement;
    await act(async () => {
      trigger.click();
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeTruthy();

    // Advance step 0 -> 1 closes the dropdown.
    await act(async () => {
      root.render(createElement(LanguagePicker, { variant: 'compact', align: 'left', closeSignal: 1 }));
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeNull();

    // Navigate Back 1 -> 0 must keep dropdown closed.
    await act(async () => {
      root.render(createElement(LanguagePicker, { variant: 'compact', align: 'left', closeSignal: 0 }));
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeNull();

    await act(async () => {
      root.unmount();
    });
  });

  it('closes on capture-phase Escape and catches setSettingsFields rejection cleanly', async () => {
    setSettingsFieldsMock.mockRejectedValueOnce(new Error('disk full'));
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(createElement(LanguagePicker, { variant: 'compact' }));
    });
    const trigger = host.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement;
    await act(async () => {
      trigger.click();
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeTruthy();

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.body.querySelector('[role="listbox"]')).toBeNull();

    // Reopen and click an option while setSettingsFields rejects -> no unhandled rejection.
    await act(async () => {
      trigger.click();
    });
    const opt = document.body.querySelector('[role="option"]') as HTMLButtonElement;
    await act(async () => {
      opt.click();
    });
    expect(setSettingsFieldsMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.unmount();
    });
  });

  it('clamps menu maxHeight to available space on short viewports and marks non-canonical requested tags', () => {
    const origInnerHeight = window.innerHeight;
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 360 });
    try {
      __applyLocaleForTests({
        revision: 1,
        locale: 'fr',
        requested: 'fr-FR',
        detected: 'en-US',
        available: DEFAULT_AVAILABLE_LOCALES,
        ftl: '',
      });

      const container = document.createElement('div');
      document.body.appendChild(container);
      const root = createRoot(container);

      act(() => {
        root.render(<LanguagePicker variant="select" />);
      });

      const trigger = container.querySelector('button')!;
      trigger.getBoundingClientRect = () =>
        ({ top: 100, bottom: 140, left: 20, right: 200, width: 180, height: 40, x: 20, y: 100, toJSON: () => {} }) as DOMRect;

      act(() => {
        trigger.click();
      });

      const listbox = document.body.querySelector('[role="listbox"]') as HTMLElement | null;
      expect(listbox).not.toBeNull();
      // spaceBelow = 360 - 140 - 6 - 8 = 206px -> maxHeight must clamp to 206px so overflow-y-auto scrolls.
      expect(listbox?.style.maxHeight).toBe('206px');

      const frOption = Array.from(listbox!.querySelectorAll('[role="option"]')).find((el) =>
        el.textContent?.includes('Français'),
      );
      expect(frOption?.getAttribute('aria-selected')).toBe('true');

      act(() => {
        root.unmount();
      });
      container.remove();
    } finally {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: origInnerHeight });
    }
  });
});
