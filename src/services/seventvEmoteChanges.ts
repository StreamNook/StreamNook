// The 7TV emote set changes a live update carries, as the stream overlay draws
// them. Pure, so it tests without the app's stores.

import type { Emote } from './emoteService';
import { seventvEmoteImageUrl, type SeventvEmoteChange } from '../components/overlay/overlayConfig';
import type { EmoteSetUpdatePayload } from './seventvEventApi';

/**
 * The payload's adds, removes and renames as the stream overlay draws them,
 * with each emote's 7TV image where it is known: an added emote from the
 * composed delta, a removed or renamed one from the set as it was before the
 * change (`before`), else from the composed removals' ids.
 */
export function seventvEmoteChanges(payload: EmoteSetUpdatePayload, before: readonly Emote[]): SeventvEmoteChange[] {
  const actor = payload.actor_name || 'Someone';
  const sevenTv = (e: { id: string; name: string; provider?: string }) => !e.provider || e.provider === '7tv';
  const addedRows = (payload.composed?.added ?? []).filter(sevenTv);
  const removedRows = payload.composed?.removed ?? [];
  type RowLike = { id: string; name: string; url?: string; provider?: string; isUnlisted?: boolean; is_unlisted?: boolean };
  const infoOf = (name: string, rows: readonly RowLike[]): { emoteUrl?: string; isUnlisted?: boolean } => {
    const row = rows.find((e) => e.name === name && sevenTv(e));
    if (!row) return {};
    const emoteUrl = row.id ? seventvEmoteImageUrl(row.id) : row.url || undefined;
    const isUnlisted = row.isUnlisted || row.is_unlisted ? true : undefined;
    return { emoteUrl, isUnlisted };
  };
  const out: SeventvEmoteChange[] = [];
  const push = (change: SeventvEmoteChange, info: { emoteUrl?: string; isUnlisted?: boolean }) =>
    out.push({
      ...change,
      ...(info.emoteUrl ? { emoteUrl: info.emoteUrl } : {}),
      ...(info.isUnlisted ? { isUnlisted: true } : {}),
    });
  for (const name of payload.added) push({ action: 'added', actor, name }, infoOf(name, addedRows));
  for (const name of payload.removed) {
    const fromBefore = infoOf(name, before);
    const fromRemoved = infoOf(name, removedRows);
    push(
      { action: 'removed', actor, name },
      {
        emoteUrl: fromBefore.emoteUrl ?? fromRemoved.emoteUrl,
        isUnlisted: fromBefore.isUnlisted || fromRemoved.isUnlisted ? true : undefined,
      },
    );
  }
  for (const r of payload.renamed) {
    const fromAdded = infoOf(r.new, addedRows);
    const fromBefore = infoOf(r.old, before);
    push(
      { action: 'renamed', actor, name: r.new, oldName: r.old },
      {
        emoteUrl: fromAdded.emoteUrl ?? fromBefore.emoteUrl,
        isUnlisted: fromAdded.isUnlisted || fromBefore.isUnlisted ? true : undefined,
      },
    );
  }
  return out;
}
