import { invoke } from '@tauri-apps/api/core';
import { Logger } from '../utils/logger';

export interface MySubscription {
  channelId: string;
  channelLogin: string;
  channelDisplayName: string;
  tier: 1 | 2 | 3;
  isPrime: boolean;
  isGift: boolean;
}

/**
 * `currentUser.subscriptionBenefits` goes through the same first-party auth path
 * the resub feature uses (Android client-id + OAuth token from the drops auth
 * service): `currentUser` does not resolve with the Helix client-id / token
 * available in the frontend. Returns [] on failure.
 */
export async function fetchMySubscriptions(): Promise<MySubscription[]> {
  try {
    return await invoke<MySubscription[]>('get_my_subscriptions');
  } catch (error) {
    Logger.warn('[Subscriptions] get_my_subscriptions failed:', error);
    return [];
  }
}

export interface PastSubscription {
  channelId: string;
  channelLogin: string;
  channelDisplayName: string;
  tier: 1 | 2 | 3;
  months: number;
}

/** Queries `currentUser.expiredSubscriptions`. Returns [] on failure. */
export async function fetchMyPastSubscriptions(): Promise<PastSubscription[]> {
  try {
    return await invoke<PastSubscription[]>('get_my_past_subscriptions');
  } catch (error) {
    Logger.warn('[Subscriptions] get_my_past_subscriptions failed:', error);
    return [];
  }
}

