// @vitest-environment node
//
// Three lists name the badge services (SN-296): BADGE_PROVIDERS (the Settings
// rows and their switches), the badge tiers (badgeTierOrder.json, read by
// TS and Rust) and Rust's THIRD_PARTY_ORDER (the identity bundle's wire order
// and the profile groups). A provider added to one of them alone fails here.
// Fails without the change: BADGE_PROVIDERS is not exported and has no
// partner list.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BADGE_PROVIDERS } from './badgeProviders';
import { BADGE_CHAT_CLIENT_TIERS, BADGE_TIER_DEFAULT_ORDER } from '../../utils/badgeOrder';

const root = resolve(__dirname, '..', '..', '..');

function rustThirdPartyOrder(): string[] {
  const src = readFileSync(resolve(root, 'src-tauri/src/services/badge_service.rs'), 'utf8');
  const m = /pub const THIRD_PARTY_ORDER:\s*\[&str;\s*\d+\]\s*=\s*\[([^\]]*)\]/.exec(src);
  expect(m, 'THIRD_PARTY_ORDER not found').not.toBeNull();
  return [...m![1].matchAll(/"([a-z0-9-]+)"/g)].map((x) => x[1]);
}

describe('the badge service lists', () => {
  it('BADGE_PROVIDERS names every tier but platform, once each', () => {
    const ids = BADGE_PROVIDERS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(BADGE_TIER_DEFAULT_ORDER.filter((t) => t !== 'platform').sort());
    for (const p of BADGE_PROVIDERS) expect(p.label.trim(), p.id).not.toBe('');
  });

  it('the chat-client tiers, minus Homies custom, are Rust THIRD_PARTY_ORDER in order', () => {
    const order = rustThirdPartyOrder();
    expect(order.length).toBeGreaterThan(5);
    expect(BADGE_CHAT_CLIENT_TIERS.filter((t) => t !== 'homies-custom')).toEqual(order);
  });
});
