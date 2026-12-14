import { expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => 'wide') }));

import { linkPreviewExpected, linkPreviewExpectedNow } from './linkPreviewService';

it('remembers the expected card of the newest 500 links', async () => {
  for (let i = 0; i < 520; i += 1) await linkPreviewExpected(`https://link.test/${i}`);
  expect(linkPreviewExpectedNow('https://link.test/519')).toBe('wide');
  expect(linkPreviewExpectedNow('https://link.test/20')).toBe('wide');
  expect(linkPreviewExpectedNow('https://link.test/19')).toBeUndefined();
});
