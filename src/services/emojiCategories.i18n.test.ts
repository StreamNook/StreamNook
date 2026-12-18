import { describe, expect, it } from 'vitest';
import { getLocaleSnapshot } from '../i18n';
import { EMOJI_CATEGORIES } from './emojiCategories';

describe('emoji category headings', () => {
  it('has a translated heading for every category the emote menu shows', () => {
    const t = getLocaleSnapshot().t;
    const missing = Object.keys(EMOJI_CATEGORIES).filter(
      (category) => t.or(`emote-menu-emoji-${category.toLowerCase()}`, '\u0000') === '\u0000',
    );
    expect(missing).toEqual([]);
  });
});
