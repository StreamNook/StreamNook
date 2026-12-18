// @vitest-environment node
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('react-dom', () => ({
  createPortal: (node: ReactNode) => node,
}));

// PlatformMenu reads `document.body` when calling createPortal.
(globalThis as { document?: { body: object } }).document ??= { body: {} };

import { ALL_PLATFORMS, KICK_PLATFORM, PlatformMenu, TWITCH_PLATFORM } from './PlatformMenu';

describe('PlatformMenu markup snapshot (unchanged with showLabel off)', () => {
  it('renders the closed platform capsule identically', () => {
    const html = renderToStaticMarkup(
      <PlatformMenu
        options={[ALL_PLATFORMS, TWITCH_PLATFORM, KICK_PLATFORM]}
        value="twitch"
        onChange={() => {}}
      />,
    );
    expect(html).toMatchSnapshot();
  });
});
