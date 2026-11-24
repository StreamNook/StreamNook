// @vitest-environment happy-dom
//
// A modal backdrop closes only for a press that began and ended on it, so a
// badge row dragged out of Settings and dropped on the backdrop leaves it open
// (SN-296, DESIGN-C 3.6 Backdrops). The two modals use the one helper.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScrimClose } from './scrimClose';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Scrim({ onClose }: { onClose: () => void }) {
  const scrim = useScrimClose(onClose);
  return (
    <div data-scrim="" {...scrim}>
      <div data-panel="">panel</div>
    </div>
  );
}

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const fire = (el: Element, type: 'pointerdown' | 'click') =>
  act(() => {
    el.dispatchEvent(
      type === 'click'
        ? new MouseEvent('click', { bubbles: true, cancelable: true })
        : new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
    );
  });

describe('useScrimClose', () => {
  it('a press that began in the panel never closes; one that began and ended on the backdrop does', () => {
    const onClose = vi.fn();
    act(() => root.render(<Scrim onClose={onClose} />));
    const scrim = host.querySelector('[data-scrim]');
    const panel = host.querySelector('[data-panel]');
    if (!scrim || !panel) throw new Error('not drawn');
    fire(panel, 'pointerdown');
    fire(scrim, 'click');
    expect(onClose).not.toHaveBeenCalled();
    fire(scrim, 'pointerdown');
    fire(scrim, 'click');
    expect(onClose).toHaveBeenCalledTimes(1);
    fire(scrim, 'click');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Fails while either backdrop still closes on any click that reaches it.
  it('the Settings dialog and the MultiChat settings modal use it on their backdrops', () => {
    const dialog = readFileSync(resolve(__dirname, '../SettingsDialog.tsx'), 'utf8');
    expect(dialog).toContain('const scrim = useScrimClose(closeSettings);');
    expect(dialog).not.toMatch(/backdrop-blur-\[52px\]"\s*onClick=\{closeSettings\}/);
    expect(dialog).toMatch(/backdrop-blur-\[52px\]"\s*\{\.\.\.scrim\}/);
    const modal = readFileSync(resolve(__dirname, '../multichat/ChatOnlySettingsModal.tsx'), 'utf8');
    expect(modal).toContain('const scrim = useScrimClose(onClose);');
    expect(modal).not.toMatch(/backdrop-blur-\[40px\]"\s*onClick=\{onClose\}/);
    expect(modal).toMatch(/backdrop-blur-\[40px\]"\s*\{\.\.\.scrim\}/);
  });
});
