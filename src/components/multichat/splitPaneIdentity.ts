// Canonical split-pane identity helpers shared by MultiChat's split layout,
// shared input router, and synchronized scroll coordinator.

import { leafCount, leaves, type SplitLeaf, type SplitNode } from '../../utils/splitTree';
import { makeKey } from '../../utils/providerKey';
import { sourceKeyOf } from '../../utils/sendToSource';
import type { ProviderId } from '../../types/providers';

export interface SplitChannelEntry {
  channel: string;
  provider?: ProviderId;
  channelId: string | null;
  channelName: string;
}

export interface VisibleSplitPane<T extends SplitChannelEntry = SplitChannelEntry> {
  paneKey: string;
  entryKey: string;
  entry: T;
}

export function splitEntryKey(entry: Pick<SplitChannelEntry, 'provider' | 'channel'>): string {
  return makeKey(entry.provider ?? 'twitch', entry.channel);
}

export function resolveLeafEntry<T extends SplitChannelEntry>(
  leaf: SplitLeaf,
  activeKey: string | null,
  channels: readonly T[],
): T | null {
  if (channels.length === 0) return null;
  const resolvedKey = leaf.key ?? activeKey;
  return channels.find((c) => splitEntryKey(c) === resolvedKey) ?? channels[0] ?? null;
}

export function deriveVisibleSplitPanes<T extends SplitChannelEntry>(params: {
  modsMode: boolean;
  isMentionsMode: boolean;
  isBlendedMode: boolean;
  layoutTree: SplitNode | null;
  layoutMode: 1 | 2 | 3 | 4;
  activeKey: string | null;
  channels: readonly T[];
  visibleChannels: readonly T[];
}): VisibleSplitPane<T>[] {
  if (params.modsMode || params.isMentionsMode || params.isBlendedMode) return [];
  if (params.layoutTree) {
    if (leafCount(params.layoutTree) < 2 || params.channels.length === 0) return [];
    const resolved: VisibleSplitPane<T>[] = [];
    for (const l of leaves(params.layoutTree)) {
      const entry = resolveLeafEntry(l, params.activeKey, params.channels);
      if (entry) {
        resolved.push({
          paneKey: l.id,
          entryKey: splitEntryKey(entry),
          entry,
        });
      }
    }
    return resolved.length >= 2 ? resolved : [];
  }
  if (params.layoutMode >= 2 && params.visibleChannels.length >= 2) {
    return params.visibleChannels.map((entry) => {
      const k = splitEntryKey(entry);
      return { paneKey: k, entryKey: k, entry };
    });
  }
  return [];
}

export function dedupeSplitPanesByRoom<T extends SplitChannelEntry>(
  panes: readonly VisibleSplitPane<T>[],
): VisibleSplitPane<T>[] {
  const seen = new Set<string>();
  const unique: VisibleSplitPane<T>[] = [];
  for (const pane of panes) {
    const destKey = sourceKeyOf(pane.entry);
    if (seen.has(destKey)) continue;
    seen.add(destKey);
    unique.push(pane);
  }
  return unique;
}
