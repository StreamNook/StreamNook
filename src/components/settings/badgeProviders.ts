// Every badge service the viewer can turn on or off, with its label (SN-296:
// the rows of Settings > Chat > Badge order). Each id is a badge tier of
// `src/utils/badgeTierOrder.json` (every tier but `platform`), so the switch,
// the order row and Rust's `hidden_badge_providers` check all use one key.
// The order of this list decides nothing on screen: the rows follow the
// viewer's badge order. `badgeProviders.parity.test.ts` keeps it in step with
// the tier list and Rust's THIRD_PARTY_ORDER.
export const BADGE_PROVIDERS: readonly { id: string; label: string }[] = [
  { id: 'streamnook', label: 'StreamNook' },
  { id: '7tv', label: '7TV' },
  { id: 'ffz', label: 'FFZ' },
  { id: 'bttv', label: 'BTTV' },
  { id: 'chatterino', label: 'Chatterino' },
  { id: 'homies', label: 'Homies' },
  { id: 'homies-custom', label: 'Homies custom' },
  { id: 'moltorino', label: 'Moltorino' },
  { id: 'limerino', label: 'Limerino' },
  { id: 'jilchat', label: 'JilChat' },
  { id: 'bchat', label: 'bChat' },
  { id: 'chatsen', label: 'Chatsen' },
  { id: 'chatty', label: 'Chatty' },
  { id: 'dankchat', label: 'DankChat' },
  { id: 'badgehq', label: 'BadgeHQ' },
  { id: 'chatlee', label: 'Chatlee' },
];
