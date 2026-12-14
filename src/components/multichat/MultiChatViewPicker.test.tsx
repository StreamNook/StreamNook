// @vitest-environment happy-dom
// Unit tests for MultiChatViewPicker's Mod Room integration, unread corner badge,
// view selection callbacks, Escape focus return, and deriveMultiChatView precedence.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MultiChatViewPicker, { type MultiChatView, type ViewModRoom } from './MultiChatViewPicker';
import { deriveMultiChatView } from './multiChatView';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

function makeProps(overrides?: {
  view?: MultiChatView;
  columns?: 2 | 3 | 4;
  chatCount?: number;
  modRoom?: ViewModRoom;
}) {
  return {
    view: overrides?.view ?? ('tabs' as MultiChatView),
    columns: overrides?.columns ?? (2 as 2 | 3 | 4),
    chatCount: overrides?.chatCount ?? 2,
    onTabs: vi.fn(),
    onColumns: vi.fn(),
    onSplits: vi.fn(),
    onBlend: vi.fn(),
    onMentions: vi.fn(),
    modRoom: overrides?.modRoom,
  };
}

function getTrigger(): HTMLButtonElement {
  const btn = host.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');
  expect(btn).not.toBeNull();
  return btn!;
}

function openMenu() {
  const trigger = getTrigger();
  act(() => {
    trigger.click();
  });
  const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="View"]');
  expect(dialog).not.toBeNull();
  return { trigger, dialog: dialog! };
}

function findRadioByLabel(dialog: HTMLElement, label: string): HTMLButtonElement {
  const radios = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
  const match = radios.find((el) => el.textContent?.includes(label));
  expect(match, `radio "${label}" should exist`).toBeDefined();
  return match!;
}

describe('MultiChatViewPicker', () => {
  it('hides Mod room row and trigger corner badge when modRoom is omitted', () => {
    const props = makeProps();
    act(() => {
      root.render(<MultiChatViewPicker {...props} />);
    });

    const trigger = getTrigger();
    expect(trigger.getAttribute('aria-label')).toBe('View: Tabs');
    expect(trigger.querySelector('span.rounded-full')).toBeNull();

    const { dialog } = openMenu();
    const radios = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
    expect(radios.some((el) => el.textContent?.includes('Mod room'))).toBe(false);
  });

  it('renders regular unread corner badge with accent-on-surface and background text, 9+ cap, and plain unread aria-label', () => {
    const props = makeProps({
      view: 'tabs',
      modRoom: { unread: 12, mentions: 0, channelCount: 1, onPick: vi.fn() },
    });
    act(() => {
      root.render(<MultiChatViewPicker {...props} />);
    });

    const trigger = getTrigger();
    expect(trigger.className).toContain('relative');
    expect(trigger.getAttribute('aria-label')).toBe('View: Tabs (12 unread in Mod room)');

    const cornerBadge = trigger.querySelector<HTMLElement>('span.rounded-full');
    expect(cornerBadge).not.toBeNull();
    expect(cornerBadge!.textContent).toBe('9+');
    expect(cornerBadge!.className).toContain('pointer-events-none');
    expect(cornerBadge!.className).toContain('absolute');
    expect(cornerBadge!.className).toContain('tabular-nums');
    expect(cornerBadge!.className).toContain('bg-accent-on-surface');
    expect(cornerBadge!.className).toContain('text-background');
    expect(cornerBadge!.className).not.toContain('bg-red-500');

    const { dialog } = openMenu();
    const modRadio = findRadioByLabel(dialog, 'Mod room');
    expect(modRadio.textContent).toContain('Encrypted mod chat');
    const rowAccessory = modRadio.parentElement?.querySelector<HTMLElement>('span.rounded-full');
    expect(rowAccessory).not.toBeNull();
    expect(rowAccessory!.textContent).toBe('9+');
    expect(rowAccessory!.className).toContain('bg-accent-on-surface/15');
    expect(rowAccessory!.className).toContain('text-accent-on-surface');
  });

  it('renders mention corner badge in red-500 text-white and distinguishes singular and plural mentions in aria-label', () => {
    const oneMention = makeProps({
      view: 'blend',
      modRoom: { unread: 4, mentions: 1, channelCount: 3, onPick: vi.fn() },
    });
    act(() => {
      root.render(<MultiChatViewPicker {...oneMention} />);
    });

    const trigger = getTrigger();
    expect(trigger.getAttribute('aria-label')).toBe('View: Blended (4 unread in Mod room (1 mention))');

    const cornerBadge = trigger.querySelector<HTMLElement>('span.rounded-full');
    expect(cornerBadge).not.toBeNull();
    expect(cornerBadge!.textContent).toBe('4');
    expect(cornerBadge!.className).toContain('bg-red-500');
    expect(cornerBadge!.className).toContain('text-white');

    const { dialog } = openMenu();
    const modRadio = findRadioByLabel(dialog, 'Mod room');
    expect(modRadio.textContent).toContain('Encrypted chat across 3 rooms');
    const rowAccessory = modRadio.parentElement?.querySelector<HTMLElement>('span.rounded-full');
    expect(rowAccessory).not.toBeNull();
    expect(rowAccessory!.textContent).toBe('4');
    expect(rowAccessory!.className).toContain('bg-red-500');
    expect(rowAccessory!.className).toContain('text-white');

    const twoMentions = makeProps({
      view: 'blend',
      modRoom: { unread: 7, mentions: 2, channelCount: 2, onPick: vi.fn() },
    });
    act(() => {
      root.render(<MultiChatViewPicker {...twoMentions} />);
    });
    expect(getTrigger().getAttribute('aria-label')).toBe('View: Blended (7 unread in Mod room (2 mentions))');
  });

  it('hides both trigger corner badge and menu row unread pill when view is modroom', () => {
    const props = makeProps({
      view: 'modroom',
      modRoom: { unread: 5, mentions: 2, channelCount: 2, onPick: vi.fn() },
    });
    act(() => {
      root.render(<MultiChatViewPicker {...props} />);
    });

    const trigger = getTrigger();
    expect(trigger.getAttribute('aria-label')).toBe('View: Mod room');
    expect(trigger.querySelector('span.rounded-full')).toBeNull();

    const { dialog } = openMenu();
    const modRadio = findRadioByLabel(dialog, 'Mod room');
    expect(modRadio.getAttribute('aria-checked')).toBe('true');
    expect(modRadio.parentElement?.querySelector('span.rounded-full')).toBeNull();
  });

  it('invokes every view callback and closes the dialog on selection', () => {
    const onPickModRoom = vi.fn();
    const props = makeProps({
      view: 'tabs',
      columns: 3,
      modRoom: { unread: 0, mentions: 0, channelCount: 1, onPick: onPickModRoom },
    });
    act(() => {
      root.render(<MultiChatViewPicker {...props} />);
    });

    const cases: Array<{ pick: (dialog: HTMLElement) => void; verify: () => void }> = [
      {
        pick: (dialog) => findRadioByLabel(dialog, 'Tabs').click(),
        verify: () => expect(props.onTabs).toHaveBeenCalledTimes(1),
      },
      {
        pick: (dialog) => findRadioByLabel(dialog, 'Columns').click(),
        verify: () => expect(props.onColumns).toHaveBeenLastCalledWith(3),
      },
      {
        pick: (dialog) => dialog.querySelector<HTMLButtonElement>('button[aria-label="2 columns"]')!.click(),
        verify: () => expect(props.onColumns).toHaveBeenLastCalledWith(2),
      },
      {
        pick: (dialog) => dialog.querySelector<HTMLButtonElement>('button[aria-label="3 columns"]')!.click(),
        verify: () => expect(props.onColumns).toHaveBeenLastCalledWith(3),
      },
      {
        pick: (dialog) => dialog.querySelector<HTMLButtonElement>('button[aria-label="4 columns"]')!.click(),
        verify: () => expect(props.onColumns).toHaveBeenLastCalledWith(4),
      },
      {
        pick: (dialog) => findRadioByLabel(dialog, 'Custom splits').click(),
        verify: () => expect(props.onSplits).toHaveBeenCalledTimes(1),
      },
      {
        pick: (dialog) => findRadioByLabel(dialog, 'Blended').click(),
        verify: () => expect(props.onBlend).toHaveBeenCalledTimes(1),
      },
      {
        pick: (dialog) => findRadioByLabel(dialog, 'Inbox').click(),
        verify: () => expect(props.onMentions).toHaveBeenCalledTimes(1),
      },
      {
        pick: (dialog) => findRadioByLabel(dialog, 'Mod room').click(),
        verify: () => expect(onPickModRoom).toHaveBeenCalledTimes(1),
      },
    ];

    for (const c of cases) {
      const { dialog } = openMenu();
      act(() => {
        c.pick(dialog);
      });
      c.verify();
      expect(document.body.querySelector('[role="dialog"][aria-label="View"]')).toBeNull();
    }
  });

  it('closes the dialog on Escape and returns focus to the trigger button', () => {
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });

    const props = makeProps();
    act(() => {
      root.render(<MultiChatViewPicker {...props} />);
    });

    const { trigger, dialog } = openMenu();
    const radio = findRadioByLabel(dialog, 'Tabs');
    radio.focus();
    expect(document.activeElement).toBe(radio);

    const stopPropagation = vi.fn();
    act(() => {
      const ev = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
      Object.defineProperty(ev, 'stopPropagation', { value: stopPropagation });
      window.dispatchEvent(ev);
    });

    expect(stopPropagation).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('[role="dialog"][aria-label="View"]')).toBeNull();
    expect(rafCallbacks.length).toBeGreaterThan(0);

    act(() => {
      for (const cb of rafCallbacks) cb(0);
    });
    expect(document.activeElement).toBe(trigger);
  });
});

describe('deriveMultiChatView', () => {
  it('enforces precedence modsMode > isMentionsMode > isBlendedMode > hasLayoutTree > tabs/columns', () => {
    expect(
      deriveMultiChatView({
        modsMode: true,
        isMentionsMode: true,
        isBlendedMode: true,
        hasLayoutTree: true,
        layoutMode: 3,
      }),
    ).toBe('modroom');

    expect(
      deriveMultiChatView({
        modsMode: false,
        isMentionsMode: true,
        isBlendedMode: true,
        hasLayoutTree: true,
        layoutMode: 3,
      }),
    ).toBe('mentions');

    expect(
      deriveMultiChatView({
        modsMode: false,
        isMentionsMode: false,
        isBlendedMode: true,
        hasLayoutTree: true,
        layoutMode: 3,
      }),
    ).toBe('blend');

    expect(
      deriveMultiChatView({
        modsMode: false,
        isMentionsMode: false,
        isBlendedMode: false,
        hasLayoutTree: true,
        layoutMode: 1,
      }),
    ).toBe('splits');

    expect(
      deriveMultiChatView({
        modsMode: false,
        isMentionsMode: false,
        isBlendedMode: false,
        hasLayoutTree: false,
        layoutMode: 1,
      }),
    ).toBe('tabs');

    expect(
      deriveMultiChatView({
        modsMode: false,
        isMentionsMode: false,
        isBlendedMode: false,
        hasLayoutTree: false,
        layoutMode: 2,
      }),
    ).toBe('columns');
  });
});
