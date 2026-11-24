// @vitest-environment node
//
// The Badge order setting is hidden on the iPhone exactly while its iPhone
// work is owed (SN-296). The Android release refuses while
// src/iphoneParityOwed.json holds rows (scripts/iphone-parity-owed.js), so the
// owed row and the catalog's hidden_on_ios have to come and go together: the
// iPhone session removes both in the commit that lands its Swift.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..', '..', '..');
const read = (rel: string) => JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8')) as unknown;

interface CatalogRow {
  section: string;
  title: string;
  hidden_on_ios?: boolean;
}
interface OwedRow {
  id: string;
  what: string;
  landedAt: string;
}

const WHAT = 'the Badge order setting (drag or swap your badges into any order)';
const MESSAGE = 'The badge order is hidden on iPhone but no iPhone work is listed as owed, or the reverse.';

describe('SN-296 iPhone debt', () => {
  // Fails when the owed row or the hide is dropped alone, or the row has a version in landedAt.
  it('the Badge order row is hidden on iPhone exactly while SN-296 is owed', () => {
    const catalog = read('src-tauri/src/services/settings_catalog.json') as { rows: CatalogRow[] };
    const owed = read('src/iphoneParityOwed.json') as OwedRow[];
    const row = catalog.rows.find((r) => r.section === 'Names & Badges' && r.title === 'Badge order');
    expect(row, 'the catalog has no Badge order row').toBeTruthy();
    const debt = owed.find((r) => r.id === 'SN-296');
    expect(row?.hidden_on_ios === true, MESSAGE).toBe(debt !== undefined);
    if (debt) {
      expect(debt.what).toBe(WHAT);
      expect(debt.landedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
