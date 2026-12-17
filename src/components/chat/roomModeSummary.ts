import type { RoomMode, RoomModeKind, RoomModeView } from '../../stores/chatConnectionStore';

export type HardBarrierKind = 'subs_only' | 'followers_only';

export const BARRIER_PRIORITY: Record<RoomModeKind, number> = {
  subs_only: 0,
  followers_only: 1,
  emote_only: 2,
  slow: 3,
  unique: 4,
};

export function isHardBarrier(kind: RoomModeKind): kind is HardBarrierKind {
  return kind === 'subs_only' || kind === 'followers_only';
}

export interface RoomModeSummary {
  /** Every active mode: binding modes (applies_to_you !== false) first, then exempt
   *  modes, each group ordered strictly by BARRIER_PRIORITY so a softer mode (like
   *  slow mode) can never overshadow a hard barrier (sub-only or followers-only). */
  ordered: RoomMode[];
  /** Modes that apply to the viewer (or whose status is unknown). */
  binding: RoomMode[];
  /** Proven hard barrier that prevents sending outright (never guessed when unknown). */
  hardBlocked: HardBarrierKind | null;
  /** All active modes other than the primary/blocking mode, for secondary pills. */
  secondaryModes: RoomMode[];
  /** Multi-mode prompt joining the top binding barriers cleanly. */
  prompt: string | null;
  /** Compact narrow-row prompt naming the top barrier plus remaining count. */
  promptShort: string | null;
  /** Primary chip text, always honoring hard-barrier priority. */
  chipText: string | null;
}

const EMPTY: RoomModeSummary = {
  ordered: [],
  binding: [],
  hardBlocked: null,
  secondaryModes: [],
  prompt: null,
  promptShort: null,
  chipText: null,
};

export function summarizeRoomModes(view: RoomModeView | null | undefined): RoomModeSummary {
  if (!view || !view.modes || view.modes.length === 0) return EMPTY;

  const binding: RoomMode[] = [];
  const spared: RoomMode[] = [];
  for (const mode of view.modes) {
    if (mode.applies_to_you === false) spared.push(mode);
    else binding.push(mode);
  }

  const byPriority = (a: RoomMode, b: RoomMode) => BARRIER_PRIORITY[a.kind] - BARRIER_PRIORITY[b.kind];
  binding.sort(byPriority);
  spared.sort(byPriority);

  const ordered = [...binding, ...spared];
  const hardBlocked: HardBarrierKind | null =
    view.blocked === 'subs_only' || view.blocked === 'followers_only' ? view.blocked : null;

  const primary =
    (hardBlocked ? ordered.find((m) => m.kind === hardBlocked) : null) ??
    binding[0] ??
    ordered[0] ??
    null;

  const secondaryModes = primary ? ordered.filter((m) => m.kind !== primary.kind) : [];

  let prompt: string | null = null;
  let promptShort: string | null = null;

  if (binding.length === 1) {
    prompt = view.prompt ?? binding[0].label;
    promptShort = view.prompt_short ?? binding[0].short;
  } else if (binding.length >= 2) {
    const first = binding[0];
    // Preserve Rust's actionable follow prompt ("Follow to chat" / "You can chat in 4m")
    // when it leads the binding list; otherwise use the compact mode name.
    const primaryLabel =
      hardBlocked === 'followers_only' && first.kind === 'followers_only' && view.prompt
        ? view.prompt
        : first.compact;
    const primaryShort =
      hardBlocked === 'followers_only' && first.kind === 'followers_only' && view.prompt_short
        ? view.prompt_short
        : first.short;

    const rest = binding.slice(1);
    const secondShort = rest[0].short;
    const more = rest.length - 1;
    prompt = more > 0 ? `${primaryLabel} · ${secondShort} · +${more}` : `${primaryLabel} · ${secondShort}`;
    promptShort = `${primaryShort} +${rest.length}`;
  }

  const chipText = primary?.short ?? view.chip ?? null;

  return {
    ordered,
    binding,
    hardBlocked,
    secondaryModes,
    prompt,
    promptShort,
    chipText,
  };
}
