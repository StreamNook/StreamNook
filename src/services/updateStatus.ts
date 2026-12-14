/**
 * The on-demand update check the changelog popup runs, and the read of the
 * periodic check's last answer. The periodic check itself and its
 * once-per-version announcement live in Rust (`services/update_watch.rs`).
 */

import { invoke } from '@tauri-apps/api/core';

export interface BundleUpdateStatus {
  update_available: boolean;
  current_version: string;
  latest_version: string;
  download_size?: string | null;
  /** Published releases between the two, counted in Rust from its cached
   *  release list. Null when that list is cold. */
  releases_behind?: number | null;
}

export interface UpdateStatusReplay {
  status: BundleUpdateStatus;
  announce: boolean;
}

/**
 * The periodic check's last answer, for a window that mounted after its
 * `update://status` event went out. Null before the first check finishes, or
 * when the call fails. `claimAnnouncement` is for the notification centre only.
 */
export async function lastUpdateStatus(claimAnnouncement: boolean): Promise<UpdateStatusReplay | null> {
  try {
    return await invoke<UpdateStatusReplay | null>('get_update_status', { claimAnnouncement });
  } catch {
    return null;
  }
}

export type UpdateCheckResult =
  | { kind: 'current'; version: string }
  | { kind: 'available'; status: BundleUpdateStatus; behind: number | null }
  | { kind: 'failed'; reason: string };

/** Never throws: a failure is a result the caller shows, not an exception it swallows. */
export async function checkNow(): Promise<UpdateCheckResult> {
  try {
    const status = await invoke<BundleUpdateStatus>('check_for_bundle_update');
    if (!status.update_available) {
      return { kind: 'current', version: status.current_version };
    }
    return {
      kind: 'available',
      status,
      behind: status.releases_behind ?? null,
    };
  } catch (e) {
    return { kind: 'failed', reason: describeFailure(e) };
  }
}

/** The raw Rust strings read like "Failed to fetch update manifest: error sending request for url (...)". */
function describeFailure(e: unknown): string {
  const raw = String((e as { message?: string })?.message ?? e ?? '');
  if (/timed? ?out|timeout/i.test(raw)) {
    return 'The update server did not answer in time. Check your connection and try again.';
  }
  if (/dns|resolve|lookup/i.test(raw)) {
    return 'Could not look up streamnook.app. That is usually a DNS or VPN filter on this network.';
  }
  if (/Failed to fetch update manifest|error sending request|connect/i.test(raw)) {
    return 'Could not reach the update server. Check your connection, VPN or firewall.';
  }
  if (/returned an error|HTTP \d/i.test(raw)) {
    return 'The update server answered with an error. This is on our side; try again shortly.';
  }
  if (/parse/i.test(raw)) {
    return 'The update information could not be read. This is on our side; try again shortly.';
  }
  return raw || 'The update check failed for an unknown reason.';
}
