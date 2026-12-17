// The Emote Chest, drawn at the app's lucide line weight so it can stand in
// for the collection gem in the emote menu's top row, the Island, the phones'
// strip and the collection's chest row. Not the amber Channel Points chest.
export function EmoteChestGlyph({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 11V9a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2" />
      <rect x="3" y="11" width="18" height="9" rx="2" />
      <path d="M3 14.5h7.5M13.5 14.5H21" />
      <rect x="10.5" y="12.5" width="3" height="4.5" rx="1" />
    </svg>
  );
}
