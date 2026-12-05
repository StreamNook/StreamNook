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
