// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('framer-motion', () => ({
  motion: {
    span: ({ children, ...props }: React.HTMLAttributes<HTMLSpanElement>) => <span {...props}>{children}</span>,
  },
}));

import SectionNav from './SectionNav';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Harness({ navLabel }: { navLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div>
      <div ref={ref}>
        <section id="settings-section-language" data-settings-section="Language" data-settings-nav-label={navLabel}>
          <h3>{navLabel}</h3>
        </section>
        <section id="settings-section-sidebar" data-settings-section="Sidebar" data-settings-nav-label="Sidebar">
          <h3>Sidebar</h3>
        </section>
        <section id="settings-section-window" data-settings-section="Window" data-settings-nav-label="Window">
          <h3>Window</h3>
        </section>
        <section id="settings-section-discover" data-settings-section="Discover" data-settings-nav-label="Discover">
          <h3>Discover</h3>
        </section>
      </div>
      <SectionNav containerRef={ref} tabKey="Interface" />
    </div>
  );
}

describe('SectionNav live localization updates', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it('updates rail labels when data-settings-nav-label mutates without childList changes', async () => {
    await act(async () => {
      root.render(<Harness navLabel="Language" />);
    });
    expect(host.querySelector('nav')?.textContent).toContain('Language');

    await act(async () => {
      root.render(<Harness navLabel="Langue" />);
      await Promise.resolve();
    });

    const navText = host.querySelector('nav')?.textContent ?? '';
    expect(navText).toContain('Langue');
    expect(navText).not.toContain('Language');
  });
});
