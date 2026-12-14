// BetterTTV Pro badge: arrives only over BetterTTV's WebSocket, so the Identity API
// cannot resolve it; it is resolved client-side and only a sentinel key is stored.
// The sentinel uses the UPPERCASE `BTTV` provider on purpose: the server's resolver
// keys are lowercase so it ignores `BTTV:bttv-pro`, and it matches the profile
// card's Pro badge key (`${provider}:${id}`).

import { invoke } from '@tauri-apps/api/core';
import type { ThirdPartyBadge } from './badgeService';

export const BTTV_PRO_LOADOUT_KEY = 'BTTV:bttv-pro';

export const BTTV_PRO_BADGE_ID = 'bttv-pro';

/** Provider + id are chosen so `${provider}:${id}` === BTTV_PRO_LOADOUT_KEY. */
export function buildBttvProBadge(url: string): ThirdPartyBadge {
  return {
    id: BTTV_PRO_BADGE_ID,
    title: 'BTTV Pro',
    imageUrl: url,
    image1x: url,
    image2x: url,
    image4x: url,
    provider: 'BTTV',
  };
}

/** Adds the Pro badge to a third-party list that is already in the fixed
 *  provider order (Rust's THIRD_PARTY_ORDER: FFZ, then BetterTTV, then the
 *  rest). Pro is the one badge placed here rather than in Rust, because it
 *  arrives after the list does; it goes after the FFZ and BetterTTV badges. */
export function withBttvPro<T extends { provider?: string }>(list: T[], pro: T): T[] {
  let at = 0;
  list.forEach((b, i) => {
    const p = (b.provider ?? '').toLowerCase();
    if (p === 'ffz' || p === 'bttv') at = i + 1;
  });
  return [...list.slice(0, at), pro, ...list.slice(at)];
}

/** The badge progresses with tenure. Null: no Pro. Undefined: BTTV could not be
 *  asked (callers keep what they show). Never throws. */
export async function resolveBttvProUrl(userId: string): Promise<string | null | undefined> {
  try {
    const badge = await invoke<{ url: string; started_at: string | null; glow: boolean } | null>(
      'get_bttv_pro_badge',
      { userId },
    );
    return badge?.url ?? null;
  } catch {
    return undefined;
  }
}
