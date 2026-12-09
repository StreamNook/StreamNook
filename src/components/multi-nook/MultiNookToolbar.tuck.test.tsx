// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { DndContext } from '@dnd-kit/core';
import { expect, it, vi } from 'vitest';
import { mockWindows, clearMocks } from '@tauri-apps/api/mocks';
import MultiNookToolbar, { type ToolbarTuck } from './MultiNookToolbar';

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

it('untucked, the toolbar is in flow with no sliding part and no separate band', async () => {
  const ui = await mount();
  try {
    expect(ui.host.querySelector('[data-tuck-slide]')).toBeNull();
    expect(ui.host.querySelector('[data-nook-dock-band]')).toBeNull();
  } finally {
    ui.done();
  }
});
