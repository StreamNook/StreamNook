// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { DndContext } from '@dnd-kit/core';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import MultiNookToolbar, { type ToolbarTuck } from './MultiNookToolbar';
import { useTuckReveal } from './tuckReveal';
import { useTuckHeldStore } from '../../stores/tuckHeldStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/core')>(),
  invoke: vi.fn(() => new Promise(() => {})),
}));
vi.mock('@tauri-apps/api/event', async (importOriginal) => ({
  ...await importOriginal<typeof import('@tauri-apps/api/event')>(),
  listen: vi.fn(async () => () => {}),
}));

async function mount(tuck?: ToolbarTuck) {
  mockWindows('main');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () =>
    root.render(
      <DndContext>
        <MultiNookToolbar isDragging tuck={tuck} />
      </DndContext>,
    ),
  );
  const done = () => {
    act(() => root.unmount());
    host.remove();
    clearMocks();
  };
  return { host, done };
}

it('tucked, the dock band is a static sibling of the sliding toolbar, never inside it', async () => {
  const ui = await mount({ shown: false, top: 0, dockTop: 0, animate: false });
  try {
    const slide = ui.host.querySelector<HTMLElement>('[data-tuck-slide]');
    const band = ui.host.querySelector<HTMLElement>('[data-nook-dock-band]');
    expect(slide).not.toBeNull();
    expect(slide!.style.transform).toContain('-100%');
    expect(band).not.toBeNull();
    expect(band!.closest('[data-tuck-slide]')).toBeNull();
    for (let el: HTMLElement | null = band; el && el !== ui.host; el = el.parentElement) {
      expect(el.style.transform).toBe('');
    }
    expect(band!.textContent).toMatch(/dock/i);
  } finally {
    ui.done();
  }
});

it('flipping tuck either way keeps the strip mounted, so an open Layout menu stays open', async () => {
  mockWindows('main');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const draw = (tuck?: ToolbarTuck) =>
    act(async () =>
      root.render(
        <DndContext>
          <MultiNookToolbar tuck={tuck} />
        </DndContext>,
      ),
    );
  try {
    await draw();
    const button = host.querySelector<HTMLButtonElement>('button[aria-label="Layout"]')!;
    await act(async () => button.click());
    const menu = () => document.body.querySelector('[role="dialog"][aria-label="Layout"]');
    expect(menu()).not.toBeNull();
    await draw({ shown: true, top: 0, dockTop: 0, animate: true });
    expect(menu()).not.toBeNull();
    expect(host.querySelector('button[aria-label="Layout"]')).toBe(button);
    await draw();
    expect(menu()).not.toBeNull();
    expect(host.querySelector('button[aria-label="Layout"]')).toBe(button);
  } finally {
    act(() => root.unmount());
    host.remove();
    clearMocks();
  }
});

it('with the title bar out, the slide sits at the top and moves down by the bar in its transform', async () => {
  const ui = await mount({ shown: true, top: 40, dockTop: 40, animate: true });
  try {
    const slide = ui.host.querySelector<HTMLElement>('[data-tuck-slide]')!;
    expect(slide.style.top).toBe('');
    expect(slide.style.transform).toBe('translateY(40px)');
  } finally {
    ui.done();
  }
  const hidden = await mount({ shown: false, top: 40, dockTop: 40, animate: true });
  try {
    expect(hidden.host.querySelector<HTMLElement>('[data-tuck-slide]')!.style.transform).toBe('translateY(-100%)');
  } finally {
    hidden.done();
  }
});

function RevealHarness() {
  const slideRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLButtonElement>(null);
  const menus = useTuckHeldStore((s) => s.menus > 0);
  const reveal = useTuckReveal({ active: true, triggerRef: bandRef, panelRef: slideRef, externalMenus: menus, publishHeld: true });
  return (
    <DndContext>
      <button ref={bandRef} data-band onClick={reveal.click} />
      <MultiNookToolbar tuck={{ shown: reveal.shown, top: 0, dockTop: 0, animate: false }} tuckSlideRef={slideRef} />
    </DndContext>
  );
}

it('tucked, an open Presets menu keeps the toolbar out through a press elsewhere', async () => {
  mockWindows('main');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<RevealHarness />));
    const slide = () => host.querySelector<HTMLElement>('[data-tuck-slide]')!.style.transform;
    await act(async () => host.querySelector<HTMLButtonElement>('[data-band]')!.click());
    expect(slide()).toBe('translateY(0px)');
    await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="Presets"]')!.click());
    await act(async () => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    expect(slide()).toBe('translateY(0px)');
  } finally {
    act(() => root.unmount());
    host.remove();
    clearMocks();
  }
});

it('untucked, the toolbar is in flow with no sliding part and no separate band', async () => {
  const ui = await mount();
  try {
    expect(ui.host.querySelector('[data-tuck-slide]')).toBeNull();
    expect(ui.host.querySelector('[data-nook-dock-band]')).toBeNull();
  } finally {
    ui.done();
  }
});
