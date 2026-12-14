import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ invokeSpy: vi.fn() }));

vi.mock('@tauri-apps/api/core', () => ({ invoke: h.invokeSpy }));

import { categoryShareLinkFor, copyCategoryShareLink } from './shareLink';

beforeEach(() => {
  h.invokeSpy.mockReset();
});

describe('categoryShareLinkFor', () => {
  it('sends exactly the id and the name', async () => {
    h.invokeSpy.mockResolvedValue('https://streamnook.app/c/509658/rust');
    const category = { id: '509658', name: 'Rust', box_art_url: 'x' };
    const link = await categoryShareLinkFor(category);
    expect(link).toBe('https://streamnook.app/c/509658/rust');
    expect(h.invokeSpy).toHaveBeenCalledTimes(1);
    expect(h.invokeSpy).toHaveBeenCalledWith('category_share_link', { id: '509658', name: 'Rust' });
  });
});

describe('copyCategoryShareLink', () => {
  it('writes the built link and resolves true when both steps work', async () => {
    h.invokeSpy.mockResolvedValue('https://streamnook.app/c/1/a');
    const writeText = vi.fn().mockResolvedValue(undefined);
    await expect(copyCategoryShareLink({ id: '1', name: 'A' }, writeText)).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('https://streamnook.app/c/1/a');
  });

  it('resolves false, writes nothing and rejects nothing when the link is refused', async () => {
    h.invokeSpy.mockRejectedValue('not a Twitch category id');
    const writeText = vi.fn().mockResolvedValue(undefined);
    await expect(copyCategoryShareLink({ id: 'abc', name: 'A' }, writeText)).resolves.toBe(false);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('resolves false when the clipboard write rejects', async () => {
    h.invokeSpy.mockResolvedValue('https://streamnook.app/c/1/a');
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    await expect(copyCategoryShareLink({ id: '1', name: 'A' }, writeText)).resolves.toBe(false);
  });

  it('resolves false when the writer throws synchronously', async () => {
    h.invokeSpy.mockResolvedValue('https://streamnook.app/c/1/a');
    const writeText = vi.fn(() => {
      throw new Error('illegal invocation');
    });
    await expect(copyCategoryShareLink({ id: '1', name: 'A' }, writeText)).resolves.toBe(false);
  });
});
