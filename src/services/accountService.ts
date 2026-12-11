import { invoke } from '@tauri-apps/api/core';

/**
 * Mirrors the Rust `StoredAccount` in `services/account_store.rs`. The primary
 * is the account you watch / stream as; secondaries are "action" accounts.
 */
export interface StoredAccount {
  user_id: string;
  login: string;
  display_name: string;
  avatar_url: string | null;
  is_primary: boolean;
  added_at: number;
}

/** Primary first. */
export function listAccounts(): Promise<StoredAccount[]> {
  return invoke<StoredAccount[]>('list_twitch_accounts');
}

export function getAccountCount(): Promise<number> {
  return invoke<number>('get_twitch_account_count');
}

/**
 * Rejects with a message (cancelled, timed out, or "already your primary").
 * Never touches the primary's cached token.
 */
export function addAccount(): Promise<StoredAccount> {
  return invoke<StoredAccount>('add_twitch_account');
}

/** The primary cannot be removed. */
export function removeAccount(userId: string): Promise<void> {
  return invoke('remove_twitch_account', { userId });
}

/** The previous main is demoted to a linked account (kept, never deleted). */
export function setActiveAccount(userId: string): Promise<StoredAccount> {
  return invoke<StoredAccount>('set_active_twitch_account', { userId });
}

/** Resolves `null` when that was the last account (a full sign-out). */
export function signOutActiveAccount(): Promise<StoredAccount | null> {
  return invoke<StoredAccount | null>('sign_out_active_twitch_account');
}

export interface SevenTVAccountStatus {
  is_authenticated: boolean;
  user_id: string | null;
  twitch_id: string | null;
}

export function getSeventvStatusForAccount(accountId: string): Promise<SevenTVAccountStatus> {
  return invoke<SevenTVAccountStatus>('get_seventv_auth_status_for', { accountId });
}

/**
 * Uses an isolated (incognito) login window so signing into Twitch as that
 * account does not disturb your main. Resolves when the window opens; the
 * capture fires a `seventv-connected-account` event (payload = the account id)
 * when the token lands.
 */
export function connectSeventvForAccount(accountId: string): Promise<boolean> {
  return invoke<boolean>('open_seventv_login_window_for_account', { accountId });
}

export function disconnectSeventvForAccount(accountId: string): Promise<boolean> {
  return invoke<boolean>('logout_seventv_for', { accountId });
}

/**
 * A network check, unlike the instant local status. Returns false and clears
 * the token if 7TV rejects it, so a revoked/dead token stops reading as connected.
 */
export function validateSeventvForAccount(accountId: string): Promise<boolean> {
  return invoke<boolean>('validate_seventv_token_for', { accountId });
}

/**
 * Reloads the persisted login session in a hidden window. Returns false if the
 * session lapsed and a visible reconnect is needed.
 */
export function refreshSeventvForAccount(accountId: string): Promise<boolean> {
  return invoke<boolean>('refresh_seventv_token_for_account', { accountId });
}

/** `userId` is the 7TV user id. */
export function setSeventvPaintForAccount(
  accountId: string,
  userId: string,
  paintId: string | null,
): Promise<unknown> {
  return invoke('set_seventv_paint_for', { accountId, userId, paintId });
}

/** `userId` is the 7TV user id. */
export function setSeventvBadgeForAccount(
  accountId: string,
  userId: string,
  badgeId: string | null,
): Promise<unknown> {
  return invoke('set_seventv_badge_for', { accountId, userId, badgeId });
}
