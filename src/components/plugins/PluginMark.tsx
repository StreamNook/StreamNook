// The mark that stands for an installed plugin beside its name: the icon the
// plugin registered for its own slot, else the icon its catalog entry ships,
// else a neutral puzzle piece. Never a guess at an author's avatar.

import { useState } from 'react';
import { PuzzlePiece } from 'phosphor-react';
import { usePluginUiRegistry } from '../../plugins-ui/registry';
import type { SlotContribution } from '../../plugins-ui/types';
import { catalogEntries, usePluginCatalog } from '../../stores/pluginCatalogStore';

export function usePluginSlotIcon(pluginId: string): SlotContribution['Icon'] | undefined {
  return usePluginUiRegistry((s) => {
    for (const list of Object.values(s.slots)) {
      const found = list.find((c) => c.pluginId === pluginId);
      if (found) return found.Icon;
    }
    return undefined;
  });
}

export const PluginMark = ({ pluginId, size = 22 }: { pluginId: string; size?: number }) => {
  const SlotIcon = usePluginSlotIcon(pluginId);
  const catalogIcon = usePluginCatalog((s) => catalogEntries(s.catalog).find((e) => e.id === pluginId)?.icon_url ?? null);
  const [failed, setFailed] = useState(false);
  if (SlotIcon) return <SlotIcon size={size} className="text-accent-on-surface" />;
  if (catalogIcon && !failed) {
    return (
      <img
        src={catalogIcon}
        alt=""
        width={size}
        height={size}
        className="flex-shrink-0 object-contain"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return <PuzzlePiece size={size} weight="fill" className="text-textSecondary" />;
};

export default PluginMark;
