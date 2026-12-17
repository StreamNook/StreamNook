// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ModeSwitch } from './settingsPageKit';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ModeSwitch allowReselect', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    host.remove();
  });

  it('invokes onChange when re-clicking Off while allowReselect is true (active manual work), and stays a no-op by default', async () => {
    const onChange = vi.fn();
    const options = [
      { value: 'off', label: 'Off', live: false },
      { value: 'badges', label: 'Missing badges', live: true },
      { value: 'all', label: 'All drops', live: true },
    ];

    await act(async () => {
      root.render(
        createElement(ModeSwitch, {
          value: 'off',
          options,
          label: 'What Autopilot collects',
          onChange,
        }),
      );
    });

    const offBtnDefault = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === 'Off');
    expect(offBtnDefault).toBeDefined();
    await act(async () => {
      offBtnDefault!.click();
    });
    expect(onChange).not.toHaveBeenCalled();

    await act(async () => {
      root.render(
        createElement(ModeSwitch, {
          value: 'off',
          options,
          label: 'What Autopilot collects',
          allowReselect: true,
          onChange,
        }),
      );
    });

    const offBtnActive = Array.from(host.querySelectorAll('button')).find((b) => b.textContent === 'Off');
    await act(async () => {
      offBtnActive!.click();
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('off');
  });
});
