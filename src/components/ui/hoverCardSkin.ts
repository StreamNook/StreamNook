// The material of the rich hover cards (the sidebar's stream card, the Home
// card's category, streamer and title pop-ups). Solid, no see-through: the
// theme's raised surface, painted over solid ink so a custom theme's alpha can
// never show through. In a light theme the tooltip layer hands its content
// Frosted Glass's colors, so this stays a dark card with light ink there too.
export const HOVER_CARD_SKIN =
    'overflow-hidden bg-glass-ink [background-image:linear-gradient(var(--color-background-tertiary),var(--color-background-tertiary))] text-left shadow-xl border border-white/10 pointer-events-none';
