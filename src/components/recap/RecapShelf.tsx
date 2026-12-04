// The Recap shelf: every year of your Twitch Recap as a small cover, any day of
// the year, so a past year is always one press away (the Following card only
// shows in its season). Desktop puts it on your own profile, the phone on the
// You tab; each screen gives it its own heading and opens the story its way.
// Rust says which years there are (`recap_shelf`); with none, nothing shows.
import { useAppStore } from '../../stores/AppStore';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import type { RecapShelfYear } from '../../types/recap';
import { useRecapShelf } from './useRecapShelf';

/** A year's two colors, kept by the year so it always wears the same ones. */
const YEAR_COLORS: readonly (readonly [string, string])[] = [
  ['#9146FF', '#FF6BD6'],
  ['#3D7BFF', '#38E1FF'],
  ['#FF7A1A', '#FFD23F'],
  ['#FF4F8B', '#FF9A3D'],
  ['#22D3EE', '#A3FF47'],
];

const STAGE = '#0b0a12';

/** Your own profile's Recap card (desktop Settings > Profile): the shelf
 *  under the Twitch mark, each cover opening the story over the app. */
export function RecapProfileSection() {
  const years = useRecapShelf();
  const openRecapStory = useAppStore((s) => s.openRecapStory);
  if (years.length === 0) return null;
  return (
    <section data-recap-profile-shelf="" className="settings-card p-4">
      <h4 className="mb-3 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-textPrimary">
        <TwitchGlyph size={14} className="text-[#9146FF]" /> Your Twitch Recap
      </h4>
      <RecapShelf years={years} onOpen={openRecapStory} size="lg" />
    </section>
  );
}

/** The covers in a row that scrolls sideways with no bar. Covers draw nothing
 *  outside their box; the row's small padding (cancelled by negative margins)
 *  only leaves room for the hover lift. `bleed` runs the row to the screen's
 *  edges (the phone), keeping the first cover on the page margin. */
export function RecapShelf({
  years,
  onOpen,
  size = 'md',
  bleed = false,
}: {
  years: readonly RecapShelfYear[];
  onOpen: (year: number) => void;
  size?: 'md' | 'lg';
  bleed?: boolean;
}) {
  return (
    <ol
      data-recap-shelf=""
      aria-label="Twitch Recap years"
      className={`-my-1 flex gap-3 overflow-x-auto py-1 ${bleed ? 'scroll-px-4 px-4' : '-mx-1 px-1'}`}
      style={{ scrollbarWidth: 'none' }}
    >
      {years.map((y) => (
        <li key={y.year} className="shrink-0">
          <RecapCover entry={y} onOpen={onOpen} size={size} />
        </li>
      ))}
    </ol>
  );
}

function RecapCover({ entry, onOpen, size }: { entry: RecapShelfYear; onOpen: (year: number) => void; size: 'md' | 'lg' }) {
  const [a, b] = YEAR_COLORS[((entry.year % YEAR_COLORS.length) + YEAR_COLORS.length) % YEAR_COLORS.length];
  return (
    <button
      type="button"
      data-recap-shelf-year={entry.year}
      onClick={() => onOpen(entry.year)}
      aria-label={`Open your ${entry.year} Twitch Recap, ${entry.hours_text}`}
      className={`group relative flex shrink-0 flex-col justify-between overflow-hidden rounded-2xl p-3 text-left transition-[transform,filter] duration-200 hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98] ${size === 'lg' ? 'h-[168px] w-[126px]' : 'h-[150px] w-[112px]'}`}
      style={{
        background: [
          `radial-gradient(120% 70% at 0% 0%, color-mix(in srgb, ${a} 75%, transparent), transparent 70%)`,
          `radial-gradient(110% 60% at 100% 100%, color-mix(in srgb, ${b} 55%, transparent), transparent 65%)`,
          STAGE,
        ].join(', '),
        // Depth stays inside the cover: nothing spills past it to be cut by the row.
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 -36px 48px -28px color-mix(in srgb, ${b} 45%, transparent)`,
      }}
    >
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 90 120" preserveAspectRatio="xMidYMid slice">
        {[14, 24, 36, 50, 66].map((r) => (
          <circle key={r} cx={78} cy={18} r={r} fill="none" stroke="white" strokeOpacity={0.1} strokeWidth={0.5} />
        ))}
      </svg>
      <span aria-hidden className="relative flex text-white">
        <TwitchGlyph size={18} />
      </span>
      <span className="relative flex flex-col">
        <span
          className="bg-clip-text text-[30px] font-black leading-none tracking-tight tabular-nums text-transparent"
          style={{ backgroundImage: `linear-gradient(100deg, #ffffff 30%, ${b})` }}
        >
          {entry.year}
        </span>
        <span className="mt-1 text-[12px] font-semibold leading-tight text-white/75">{entry.hours_text}</span>
      </span>
    </button>
  );
}
