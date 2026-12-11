// Pure view-mode type and derivation for the MultiChat title bar View picker.
export type MultiChatView = 'tabs' | 'columns' | 'splits' | 'blend' | 'mentions' | 'modroom';

export function deriveMultiChatView({
  modsMode,
  isMentionsMode,
  isBlendedMode,
  hasLayoutTree,
  layoutMode,
}: {
  modsMode: boolean;
  isMentionsMode: boolean;
  isBlendedMode: boolean;
  hasLayoutTree: boolean;
  layoutMode: number;
}): MultiChatView {
  if (modsMode) return 'modroom';
  if (isMentionsMode) return 'mentions';
  if (isBlendedMode) return 'blend';
  if (hasLayoutTree) return 'splits';
  return layoutMode === 1 ? 'tabs' : 'columns';
}
