// The material of the rich hover cards (the sidebar's stream card, the Home
// card's category, streamer and title pop-ups). Solid, no see-through (Brandon
// 2026-12-04: "they shouldn't have any transparency"): the theme's raised
// surface, a step above the page. In a light theme the tooltip layer hands its
// content Frosted Glass's colors, so this stays a dark card with light ink
// there too. A custom theme may give that surface some alpha, so it is painted
// over solid ink and can never show through. Size and corners are the caller's.
export const HOVER_CARD_SKIN =
    'overflow-hidden bg-glass-ink [background-image:linear-gradient(var(--color-background-tertiary),var(--color-background-tertiary))] text-left shadow-xl border border-white/10 pointer-events-none';
