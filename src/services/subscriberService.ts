// Subscriber gate: "Premium" features ARE subscriber features, with no separate
// tier. Status comes from the `stripe_subscriptions` Supabase table (read via
// `isStripeSubscriber`), keyed by twitch_user_id. A self override previews gated
// features without billing (devtools: `localStorage.setItem('sn_subscriber','1')`).

import { useAppStore } from '../stores/AppStore';
import { isStripeSubscriber } from './supabaseService';

const cache = new Map<string, { value: boolean; ts: number }>();
const TTL = 5 * 60 * 1000;

export const isSubscriber = async (userId: string): Promise<boolean> => {
  if (!userId) return false;

  try {
    if (
      typeof localStorage !== 'undefined' &&
      (localStorage.getItem('sn_subscriber') === '1' || localStorage.getItem('sn_premium') === '1')
    ) {
      const selfId = useAppStore.getState().currentUser?.user_id;
      if (selfId && userId === selfId) return true;
    }
  } catch {
    /* localStorage unavailable */
  }

  const hit = cache.get(userId);
  if (hit && Date.now() - hit.ts < TTL) return hit.value;

  const value = await isStripeSubscriber(userId).catch(() => false);
  cache.set(userId, { value, ts: Date.now() });
  return value;
};

export const clearSubscriberCache = (userId?: string): void => {
  if (userId) cache.delete(userId);
  else cache.clear();
};
