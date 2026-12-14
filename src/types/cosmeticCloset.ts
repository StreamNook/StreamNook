// Shared types for Cosmetic Look Presets ("Closet") mirrored from Rust models/settings.rs and services/cosmetic_closet.rs.

export type ClosetChoice<T> =
  | { mode: 'keep' }
  | { mode: 'clear' }
  | { mode: 'set'; value: T };

export interface ClosetTwitchBadge {
  setId: string;
  version: string;
  title?: string;
  imageUrl?: string;
}

export interface ClosetSeventvCosmetic {
  id: string;
  name?: string;
  imageUrl?: string;
}

export interface CosmeticLook {
  id: string;
  name: string;
  twitchBadge: ClosetChoice<ClosetTwitchBadge>;
  seventvBadge: ClosetChoice<ClosetSeventvCosmetic>;
  seventvPaint: ClosetChoice<ClosetSeventvCosmetic>;
  chatColor: ClosetChoice<string>;
  streamnookBadge: ClosetChoice<string>;
  createdAtMs: number;
  updatedAtMs: number;
}

export type ClosetAppliedSlot =
  | { status: 'unchanged' }
  | { status: 'cleared' }
  | { status: 'set'; id: string; def?: unknown };

export interface ClosetSlotError {
  slot: string;
  message: string;
}

export interface ClosetApplyResult {
  lookId: string;
  lookName: string;
  userId: string;
  applied: string[];
  skipped: string[];
  failed: ClosetSlotError[];
  seventvPaint: ClosetAppliedSlot;
  seventvBadge: ClosetAppliedSlot;
  chatColor?: string;
  twitchBadge?: ClosetTwitchBadge;
  streamnookBadge: ClosetAppliedSlot;
}

export interface ClosetLookIssue {
  slot: 'twitch_badge' | 'seventv_badge' | 'seventv_paint' | 'chat_color' | 'streamnook_badge';
  label: string;
}
