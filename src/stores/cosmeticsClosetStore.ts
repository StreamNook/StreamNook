// Shared Cosmetic Look Presets ("Closet") store, diagnostics, and synchronous multi-window cache sync.

import { create } from 'zustand';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { applyLocalCosmeticSelection } from '../services/cosmeticsCache';
import type {
  ClosetAppliedSlot,
  ClosetApplyResult,
  ClosetChoice,
  ClosetLookIssue,
  ClosetSeventvCosmetic,
  ClosetTwitchBadge,
  CosmeticLook,
} from '../types/cosmeticCloset';
import type { ExternalPickerView, StreamNookPickerView } from '../types/profileView';
import { usePicksStore } from '../mobile/profile/picksStore';
import type { TranslateFn } from '../i18n';

export type {
  ClosetAppliedSlot,
  ClosetApplyResult,
  ClosetChoice,
  ClosetLookIssue,
  ClosetSeventvCosmetic,
  ClosetTwitchBadge,
  CosmeticLook,
};

export const MAX_CLOSET_LOOKS = 25;

export interface NamedChatColorEntry {
  labelKey: string;
  value: string;
  hex: string;
}

export const NAMED_TWITCH_CHAT_COLORS: readonly NamedChatColorEntry[] = [
  { labelKey: 'cosmetics-closet-store-color-blue', value: 'blue', hex: '#0000ff' },
  { labelKey: 'cosmetics-closet-store-color-blue-violet', value: 'blue_violet', hex: '#8a2be2' },
  { labelKey: 'cosmetics-closet-store-color-cadet-blue', value: 'cadet_blue', hex: '#5f9ea0' },
  { labelKey: 'cosmetics-closet-store-color-chocolate', value: 'chocolate', hex: '#d2691e' },
  { labelKey: 'cosmetics-closet-store-color-coral', value: 'coral', hex: '#ff7f50' },
  { labelKey: 'cosmetics-closet-store-color-dodger-blue', value: 'dodger_blue', hex: '#1e90ff' },
  { labelKey: 'cosmetics-closet-store-color-firebrick', value: 'firebrick', hex: '#b22222' },
  { labelKey: 'cosmetics-closet-store-color-golden-rod', value: 'golden_rod', hex: '#daa520' },
  { labelKey: 'cosmetics-closet-store-color-green', value: 'green', hex: '#008000' },
  { labelKey: 'cosmetics-closet-store-color-hot-pink', value: 'hot_pink', hex: '#ff69b4' },
  { labelKey: 'cosmetics-closet-store-color-orange-red', value: 'orange_red', hex: '#ff4500' },
  { labelKey: 'cosmetics-closet-store-color-red', value: 'red', hex: '#ff0000' },
  { labelKey: 'cosmetics-closet-store-color-sea-green', value: 'sea_green', hex: '#2e8b57' },
  { labelKey: 'cosmetics-closet-store-color-spring-green', value: 'spring_green', hex: '#00ff7f' },
  { labelKey: 'cosmetics-closet-store-color-yellow-green', value: 'yellow_green', hex: '#9acd32' },
];

export function normalizeTwitchChatColor(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  for (const named of NAMED_TWITCH_CHAT_COLORS) {
    if (lower === named.hex || lower === named.value || lower === named.value.replace(/_/g, ' ')) {
      return named.value;
    }
  }
  return lower;
}

export function twitchChatColorHex(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  for (const named of NAMED_TWITCH_CHAT_COLORS) {
    if (lower === named.value || lower === named.hex || lower === named.value.replace(/_/g, ' ')) {
      return named.hex;
    }
  }
  if (/^#[0-9a-f]{6}$/i.test(lower)) return lower;
  return null;
}

export function twitchChatColorLabel(raw: string | null | undefined, t: TranslateFn): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  for (const named of NAMED_TWITCH_CHAT_COLORS) {
    if (lower === named.value || lower === named.hex || lower === named.value.replace(/_/g, ' ')) {
      return t(named.labelKey);
    }
  }
  return trimmed;
}

export function createLookId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `look-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildLookFromPickerState(
  name: string,
  ext: ExternalPickerView | null,
  sn: StreamNookPickerView | null,
  opts?: { id?: string; isMember?: boolean },
): CosmeticLook {
  const now = Date.now();
  const seventvPaint: ClosetChoice<ClosetSeventvCosmetic> =
    !ext?.seventv_signed_in || ext.paints.length === 0
      ? { mode: 'keep' }
      : (() => {
          const worn = ext.paints.find((p) => p.worn);
          return worn
            ? { mode: 'set', value: { id: worn.id, name: worn.name } }
            : { mode: 'clear' };
        })();

  const seventvBadge: ClosetChoice<ClosetSeventvCosmetic> =
    !ext?.seventv_signed_in || ext.seventv_badges.length === 0
      ? { mode: 'keep' }
      : (() => {
          const worn = ext.seventv_badges.find((b) => b.worn);
          return worn
            ? {
                mode: 'set',
                value: {
                  id: worn.badge.id,
                  name: worn.badge.title || worn.badge.name,
                  imageUrl: worn.badge.url,
                },
              }
            : { mode: 'clear' };
        })();

  const twitchBadge: ClosetChoice<ClosetTwitchBadge> =
    !ext?.drops_signed_in || ext.twitch_selectable.length === 0
      ? { mode: 'keep' }
      : (() => {
          const selected = ext.twitch_selectable.find((b) => b.is_selected);
          return selected
            ? {
                mode: 'set',
                value: {
                  setId: selected.id,
                  version: selected.version,
                  title: selected.title,
                  imageUrl: selected.image_url,
                },
              }
            : { mode: 'keep' };
        })();

  const normalizedColor = ext?.chat_color ? normalizeTwitchChatColor(ext.chat_color) : '';
  const chatColor: ClosetChoice<string> = normalizedColor
    ? { mode: 'set', value: normalizedColor }
    : { mode: 'keep' };

  const isMember = opts?.isMember ?? Boolean(sn && sn.badges.length > 0);
  const streamnookBadge: ClosetChoice<string> =
    !sn || !isMember || sn.badges.length === 0
      ? { mode: 'keep' }
      : sn.badge_hidden
        ? { mode: 'clear' }
        : (() => {
            const worn = sn.badges.find((b) => b.worn);
            return worn ? { mode: 'set', value: worn.slug } : { mode: 'clear' };
          })();

  return {
    id: opts?.id ?? createLookId(),
    name: name.trim().slice(0, 40),
    twitchBadge,
    seventvBadge,
    seventvPaint,
    chatColor,
    streamnookBadge,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export function diagnoseLookIssues(
  look: CosmeticLook,
  ext: ExternalPickerView | null,
  sn: StreamNookPickerView | null,
  t: TranslateFn,
  opts?: { isMember?: boolean },
): ClosetLookIssue[] {
  const issues: ClosetLookIssue[] = [];

  if (look.seventvPaint.mode !== 'keep' && ext) {
    if (!ext.seventv_signed_in) {
      issues.push({ slot: 'seventv_paint', label: t('cosmetics-closet-store-issue-connect-seventv') });
    } else if (look.seventvPaint.mode === 'set') {
      const targetId = look.seventvPaint.value.id;
      const found = ext.paints.find((p) => p.id === targetId);
      if (!found) {
        issues.push({ slot: 'seventv_paint', label: t('cosmetics-closet-store-issue-no-longer-owned') });
      } else if (found.cannot_wear) {
        issues.push({ slot: 'seventv_paint', label: t('cosmetics-closet-store-issue-seventv-sub-required') });
      }
    }
  }

  if (look.seventvBadge.mode !== 'keep' && ext) {
    if (!ext.seventv_signed_in) {
      issues.push({ slot: 'seventv_badge', label: t('cosmetics-closet-store-issue-connect-seventv') });
    } else if (look.seventvBadge.mode === 'set') {
      const targetId = look.seventvBadge.value.id;
      const found = ext.seventv_badges.find((b) => b.badge.id === targetId);
      if (!found) {
        issues.push({ slot: 'seventv_badge', label: t('cosmetics-closet-store-issue-no-longer-owned') });
      } else if (found.cannot_wear) {
        issues.push({ slot: 'seventv_badge', label: t('cosmetics-closet-store-issue-seventv-sub-required') });
      }
    }
  }

  if (look.twitchBadge.mode === 'set' && ext) {
    if (!ext.drops_signed_in) {
      issues.push({ slot: 'twitch_badge', label: t('cosmetics-closet-store-issue-drops-sign-in') });
    } else if (ext.twitch_selectable.length > 0) {
      const { setId, version } = look.twitchBadge.value;
      const owned = ext.twitch_selectable.some((b) => b.id === setId && b.version === version);
      if (!owned) {
        issues.push({ slot: 'twitch_badge', label: t('cosmetics-closet-store-issue-no-longer-owned') });
      }
    }
  }

  if (look.streamnookBadge.mode === 'set') {
    const isMember = opts?.isMember ?? (sn ? sn.badges.length > 0 : true);
    if (!isMember) {
      issues.push({ slot: 'streamnook_badge', label: t('cosmetics-closet-store-issue-membership-required') });
    } else if (sn && sn.badges.length > 0) {
      const slug = look.streamnookBadge.value;
      if (!sn.badges.some((b) => b.slug === slug)) {
        issues.push({ slot: 'streamnook_badge', label: t('cosmetics-closet-store-issue-no-longer-owned') });
      }
    }
  }

  return issues;
}

const choiceWorn = <T>(choice: ClosetChoice<T>, known: boolean, worn: T | null, same: (a: T, b: T) => boolean) =>
  choice.mode === 'keep' || (known && (choice.mode === 'clear' ? worn === null : worn !== null && same(choice.value, worn)));

const choicesMade = (look: CosmeticLook): number =>
  [look.twitchBadge, look.seventvBadge, look.seventvPaint, look.chatColor, look.streamnookBadge].filter(
    (choice) => choice.mode !== 'keep',
  ).length;

/** Whether everything this look sets is what the person wears now. */
export function isWearingLook(
  look: CosmeticLook,
  ext: ExternalPickerView | null,
  sn: StreamNookPickerView | null,
): boolean {
  if (choicesMade(look) === 0) return false;
  const on7tv = Boolean(ext?.seventv_signed_in);
  const paint = ext?.paints.find((p) => p.worn);
  const badge = ext?.seventv_badges.find((b) => b.worn);
  const twitch = ext?.twitch_selectable.find((b) => b.is_selected);
  const member = sn && !sn.badge_hidden ? sn.badges.find((b) => b.worn) : undefined;
  const sameId = (a: ClosetSeventvCosmetic, b: ClosetSeventvCosmetic) => a.id === b.id;
  return (
    choiceWorn(look.seventvPaint, on7tv, paint ? { id: paint.id } : null, sameId) &&
    choiceWorn(look.seventvBadge, on7tv, badge ? { id: badge.badge.id } : null, sameId) &&
    choiceWorn(
      look.twitchBadge,
      Boolean(ext),
      twitch ? { setId: twitch.id, version: twitch.version } : null,
      (a, b) => a.setId === b.setId && a.version === b.version,
    ) &&
    choiceWorn(
      look.chatColor,
      Boolean(ext),
      ext?.chat_color || null,
      (a, b) => normalizeTwitchChatColor(a) === normalizeTwitchChatColor(b),
    ) &&
    choiceWorn(look.streamnookBadge, Boolean(sn), member?.slug ?? null, (a, b) => a === b)
  );
}

/** The look worn now. Of several that fit, the one that says the most about it. */
export function wornLookId(
  looks: readonly CosmeticLook[],
  ext: ExternalPickerView | null,
  sn: StreamNookPickerView | null,
): string | null {
  let best: CosmeticLook | null = null;
  for (const look of looks) {
    if (isWearingLook(look, ext, sn) && (!best || choicesMade(look) > choicesMade(best))) best = look;
  }
  return best?.id ?? null;
}

/** A name for the look worn now, for anyone who saves it without typing one. */
export function suggestLookName(looks: readonly CosmeticLook[], ext: ExternalPickerView | null, t: TranslateFn): string {
  const base = (
    ext?.paints.find((p) => p.worn)?.name ||
    ext?.seventv_badges.find((b) => b.worn)?.badge.title ||
    ext?.twitch_selectable.find((b) => b.is_selected)?.title ||
    t('cosmetics-closet-store-default-look-name')
  ).slice(0, 36);
  const taken = new Set(looks.map((look) => look.name));
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
  return name;
}

export function buildQuickSeventvBadgeSelection(
  nextId: string | null,
  entry: ExternalPickerView['seventv_badges'][number] | null,
): { badgeId: string | null; badge?: unknown } {
  if (!nextId) {
    return { badgeId: null, badge: null };
  }
  if (!entry?.badge.url) {
    return { badgeId: nextId };
  }
  return {
    badgeId: nextId,
    badge: {
      id: entry.badge.id,
      name: entry.badge.name ?? entry.badge.title ?? entry.badge.id,
      description: entry.badge.title,
      images: [{ url: entry.badge.url, scale: 4, mime: 'image/webp' }],
    },
  };
}

export function buildCosmeticCacheChange(
  result: ClosetApplyResult,
): { paintId?: string | null; badgeId?: string | null; paint?: unknown; badge?: unknown } {
  const change: { paintId?: string | null; badgeId?: string | null; paint?: unknown; badge?: unknown } = {};

  if (result.seventvPaint.status === 'cleared') {
    change.paintId = null;
    change.paint = null;
  } else if (result.seventvPaint.status === 'set') {
    change.paintId = result.seventvPaint.id;
    if (result.seventvPaint.def !== undefined && result.seventvPaint.def !== null) {
      change.paint = result.seventvPaint.def;
    }
  }

  if (result.seventvBadge.status === 'cleared') {
    change.badgeId = null;
    change.badge = null;
  } else if (result.seventvBadge.status === 'set') {
    change.badgeId = result.seventvBadge.id;
    if (result.seventvBadge.def !== undefined && result.seventvBadge.def !== null) {
      change.badge = result.seventvBadge.def;
    }
  }

  return change;
}

export function applyClosetResultToLocalCaches(result: ClosetApplyResult): void {
  const change = buildCosmeticCacheChange(result);
  if (Object.keys(change).length > 0 && result.userId) {
    applyLocalCosmeticSelection(result.userId, change);
  }

  const picks = usePicksStore.getState();
  if (picks.userId !== result.userId) return;

  if (picks.ext) {
    const paintSlot = result.seventvPaint;
    const badgeSlot = result.seventvBadge;
    const twBadge = result.twitchBadge;
    const colorHex = result.chatColor ? twitchChatColorHex(result.chatColor) ?? result.chatColor : undefined;

    if (
      paintSlot.status !== 'unchanged' ||
      badgeSlot.status !== 'unchanged' ||
      twBadge ||
      colorHex
    ) {
      picks.patchExt((ext) => ({
        ...ext,
        paints:
          paintSlot.status === 'unchanged'
            ? ext.paints
            : ext.paints.map((p) => ({
                ...p,
                worn: paintSlot.status === 'set' && p.id === paintSlot.id,
              })),
        seventv_badges:
          badgeSlot.status === 'unchanged'
            ? ext.seventv_badges
            : ext.seventv_badges.map((b) => ({
                ...b,
                worn: badgeSlot.status === 'set' && b.badge.id === badgeSlot.id,
              })),
        twitch_selectable: twBadge
          ? ext.twitch_selectable.map((b) => ({
              ...b,
              is_selected: b.id === twBadge.setId && b.version === twBadge.version,
            }))
          : ext.twitch_selectable,
        chat_color: colorHex ?? ext.chat_color,
      }));
    }
  }

  if (picks.sn && result.streamnookBadge.status !== 'unchanged') {
    const snSlot = result.streamnookBadge;
    picks.patchSn((sn) => ({
      ...sn,
      badge_hidden: snSlot.status === 'cleared',
      badges: sn.badges.map((b) => ({
        ...b,
        worn: snSlot.status === 'set' && b.slug === snSlot.id,
      })),
    }));
  }
}

export function formatClosetApplySummary(result: ClosetApplyResult, t: TranslateFn): {
  kind: 'success' | 'warning' | 'error';
  message: string;
} {
  if (result.failed.length === 0) {
    if (result.applied.length === 0) {
      return { kind: 'success', message: t('cosmetics-closet-store-apply-nothing', { name: result.lookName }) };
    }
    return { kind: 'success', message: t('cosmetics-closet-store-apply-success', { name: result.lookName }) };
  }
  const reasons = result.failed.map((f) => f.message).join(' ');
  if (result.applied.length > 0) {
    return {
      kind: 'warning',
      message: t('cosmetics-closet-store-apply-partial', { name: result.lookName, reasons }),
    };
  }
  return {
    kind: 'error',
    message: t('cosmetics-closet-store-apply-failed', { name: result.lookName, reasons }),
  };
}

interface CosmeticsClosetStoreState {
  looks: CosmeticLook[];
  hydrated: boolean;
  applyingLookId: string | null;
  lastResult: ClosetApplyResult | null;
  setLooks: (looks: CosmeticLook[]) => void;
  refreshLooks: () => Promise<CosmeticLook[]>;
  saveLook: (look: CosmeticLook) => Promise<CosmeticLook[]>;
  deleteLook: (id: string) => Promise<CosmeticLook[]>;
  reorderLooks: (orderedIds: string[]) => Promise<CosmeticLook[]>;
  applyLook: (id: string, userId: string, login: string) => Promise<ClosetApplyResult>;
  resetForTest: () => void;
}

export const useCosmeticsClosetStore = create<CosmeticsClosetStoreState>((set) => ({
  looks: [],
  hydrated: false,
  applyingLookId: null,
  lastResult: null,
  setLooks: (looks) => set({ looks, hydrated: true }),
  refreshLooks: async () => {
    const looks = await invoke<CosmeticLook[]>('cosmetics_closet_get');
    const list = Array.isArray(looks) ? looks : [];
    set({ looks: list, hydrated: true });
    return list;
  },
  saveLook: async (look) => {
    const looks = await invoke<CosmeticLook[]>('cosmetics_closet_save', { look });
    const list = Array.isArray(looks) ? looks : [];
    set({ looks: list, hydrated: true });
    return list;
  },
  deleteLook: async (id) => {
    const looks = await invoke<CosmeticLook[]>('cosmetics_closet_delete', { id });
    const list = Array.isArray(looks) ? looks : [];
    set({ looks: list, hydrated: true });
    return list;
  },
  reorderLooks: async (orderedIds) => {
    const looks = await invoke<CosmeticLook[]>('cosmetics_closet_reorder', { orderedIds });
    const list = Array.isArray(looks) ? looks : [];
    set({ looks: list, hydrated: true });
    return list;
  },
  applyLook: async (id, userId, login) => {
    set({ applyingLookId: id });
    try {
      const result = await invoke<ClosetApplyResult>('cosmetics_closet_apply', {
        id,
        userId,
        login,
      });
      applyClosetResultToLocalCaches(result);
      set({ lastResult: result });
      return result;
    } finally {
      set((s) => (s.applyingLookId === id ? { applyingLookId: null } : s));
    }
  },
  resetForTest: () =>
    set({
      looks: [],
      hydrated: false,
      applyingLookId: null,
      lastResult: null,
    }),
}));

let started = false;

export function ensureCosmeticsClosetStarted(): void {
  if (started) return;
  started = true;
  void Promise.resolve()
    .then(() => invoke<CosmeticLook[]>('cosmetics_closet_get'))
    .then((looks) => {
      if (Array.isArray(looks)) {
        useCosmeticsClosetStore.getState().setLooks(looks);
      }
    })
    .catch(() => {});
  void Promise.resolve()
    .then(() =>
      listen<CosmeticLook[]>('cosmetics-closet://changed', (event) => {
        if (Array.isArray(event?.payload)) {
          useCosmeticsClosetStore.getState().setLooks(event.payload);
        }
      }),
    )
    .catch(() => {});
  void Promise.resolve()
    .then(() =>
      listen<ClosetApplyResult>('cosmetics-closet://applied', (event) => {
        if (event?.payload && typeof event.payload === 'object') {
          applyClosetResultToLocalCaches(event.payload);
          useCosmeticsClosetStore.setState({ lastResult: event.payload });
        }
      }),
    )
    .catch(() => {});
}

export function resetCosmeticsClosetStartedForTest(): void {
  started = false;
  useCosmeticsClosetStore.getState().resetForTest();
}
