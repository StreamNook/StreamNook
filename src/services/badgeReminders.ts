import { invoke } from '@tauri-apps/api/core';

export interface BadgeReminderStatus {
  tracked: boolean;
  covered_by_global: boolean;
  eligible: boolean;
  next_fire_ms: number | null;
  next_lead_hours: number | null;
  offer_2h_fallback: boolean;
  reason: string | null;
}

export async function getBadgeReminderStatus(key: string): Promise<BadgeReminderStatus | null> {
  try {
    const res = await invoke<BadgeReminderStatus>('get_badge_reminder_status', { key });
    return res && typeof res === 'object' ? res : null;
  } catch {
    return null;
  }
}

export async function setBadgeReminderTracked(
  key: string,
  tracked: boolean,
  overrideLeadHours?: number,
): Promise<BadgeReminderStatus | null> {
  try {
    const res = await invoke<BadgeReminderStatus>('set_badge_reminder_tracked', {
      key,
      tracked,
      overrideLeadHours: overrideLeadHours ?? null,
    });
    return res && typeof res === 'object' ? res : null;
  } catch {
    return null;
  }
}

export function formatReminderTime(ms: number, locale?: string): string {
  try {
    return new Intl.DateTimeFormat(locale || undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString();
  }
}

export function formatRemainingShort(endMs: number, nowMs = Date.now()): string {
  const diff = Math.max(0, endMs - nowMs);
  const mins = Math.max(1, Math.round(diff / 60_000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
}
