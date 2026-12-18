// Placement estimate for the in-window UserProfileCard fallback. Member
// cards can hold "How you watch" at the end, so they reserve their 88vh cap
// up front rather than shifting up once late sections land.

export function estimateProfileCardHeight(innerHeight: number, showMessages: boolean, isMemberCard: boolean): number {
  if (isMemberCard) return Math.round(innerHeight * 0.88);
  return showMessages ? 700 : 400;
}

export function initialProfileCardPosition(
  position: { x: number; y: number },
  cardWidth: number,
  viewport: { height: number },
  showMessages: boolean,
  isMemberCard: boolean,
): { x: number; y: number } {
  const padding = 10;
  const gap = 10;
  const estimatedHeight = estimateProfileCardHeight(viewport.height, showMessages, isMemberCard);
  let x = position.x - cardWidth - gap;
  let y = position.y;
  if (x < padding) x = position.x + gap;
  if (y + estimatedHeight > viewport.height - padding) y = viewport.height - estimatedHeight - padding;
  y = Math.max(padding, y);
  return { x, y };
}

export type RememberedSpot = { x: number; y: number };
export type MonitorBounds = { position: { x: number; y: number }; size: { width: number; height: number } };

const POPUP_SPOT_KEY = 'sn.profileCard.popupSpot';
const IN_WINDOW_SPOT_KEY = 'sn.profileCard.inWindowSpot';

const readSpot = (key: string): RememberedSpot | null => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<RememberedSpot> | null;
    if (parsed && Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) return { x: parsed.x as number, y: parsed.y as number };
  } catch {
    return null;
  }
  return null;
};

const writeSpot = (key: string, spot: RememberedSpot) => {
  try {
    localStorage.setItem(key, JSON.stringify({ x: Math.round(spot.x), y: Math.round(spot.y) }));
  } catch {
    return;
  }
};

export const readPopupSpot = () => readSpot(POPUP_SPOT_KEY);
export const rememberPopupSpot = (spot: RememberedSpot) => writeSpot(POPUP_SPOT_KEY, spot);
export const readInWindowSpot = () => readSpot(IN_WINDOW_SPOT_KEY);
export const rememberInWindowSpot = (spot: RememberedSpot) => writeSpot(IN_WINDOW_SPOT_KEY, spot);

/** Where a popup card reopens: the spot it was last dragged to, kept inside the
 *  monitor that spot is on. Null when no monitor holds the spot any more
 *  (a display was unplugged), so the caller falls back to the cursor. */
export function placeRememberedPopup(
  spot: RememberedSpot | null,
  card: { width: number; height: number },
  monitors: MonitorBounds[],
  margin: number,
): RememberedSpot | null {
  if (!spot) return null;
  const monitor = monitors.find(
    (m) =>
      spot.x >= m.position.x &&
      spot.x < m.position.x + m.size.width &&
      spot.y >= m.position.y &&
      spot.y < m.position.y + m.size.height,
  );
  if (!monitor) return null;
  const maxX = monitor.position.x + monitor.size.width - card.width - margin;
  const maxY = monitor.position.y + monitor.size.height - card.height - margin;
  return {
    x: Math.max(monitor.position.x + margin, Math.min(spot.x, maxX)),
    y: Math.max(monitor.position.y + margin, Math.min(spot.y, maxY)),
  };
}

export function placeRememberedInWindow(
  spot: RememberedSpot | null,
  card: { width: number; height: number },
  viewport: { width: number; height: number },
): RememberedSpot | null {
  if (!spot) return null;
  const padding = 10;
  return {
    x: Math.max(padding, Math.min(spot.x, viewport.width - card.width - padding)),
    y: Math.max(padding, Math.min(spot.y, viewport.height - card.height - padding)),
  };
}
