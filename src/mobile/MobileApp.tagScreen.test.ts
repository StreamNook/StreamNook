// SN-298: the phone Tag screen is mounted after the category drill (same z,
// later in the page, so it draws over it) and before the watch layer.
// Fails without the mount: a chip tap sets browseTags with no screen to show it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const app = readFileSync(resolve(__dirname, 'MobileApp.tsx'), 'utf8').split('\r\n').join('\n');

describe('the Tag screen mount', () => {
  it('sits after the category drill and before the watch layer', () => {
    const category = app.indexOf('<CategoryStreamsScreen />');
    const tag = app.indexOf('<TagScreen />');
    const watch = app.indexOf('<WatchScreen />');
    expect(category).toBeGreaterThan(-1);
    expect(tag).toBeGreaterThan(category);
    expect(watch).toBeGreaterThan(tag);
    expect(app).toContain("import { TagScreen } from './screens/TagScreen';");
  });
});
