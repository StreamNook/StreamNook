export type AttainableTab =
  | 'twitch-badges'
  | 'twitch-emotes'
  | '7tv-badges'
  | '7tv-paints'
  | 'streamnook'
  | 'bttv'
  | 'chat-clients';

const VALID_ATTAINABLE_TABS = new Set<AttainableTab>([
  'twitch-badges',
  'twitch-emotes',
  '7tv-badges',
  '7tv-paints',
  'streamnook',
  'bttv',
  'chat-clients',
]);

export function resolveInitialBadgesTab(props: {
  initialTarget?: { tab: string; query?: string } | null;
  initialStreamNook?: boolean | string;
  initialPaintId?: string | null;
  initialBadgeId?: string | null;
}): AttainableTab {
  if (props.initialTarget?.tab && VALID_ATTAINABLE_TABS.has(props.initialTarget.tab as AttainableTab)) {
    return props.initialTarget.tab as AttainableTab;
  }
  if (props.initialStreamNook) return 'streamnook';
  if (props.initialPaintId) return '7tv-paints';
  if (props.initialBadgeId) return '7tv-badges';
  return 'twitch-badges';
}
