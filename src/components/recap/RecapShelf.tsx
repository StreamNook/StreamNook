// Where your Twitch Recap years live outside the story. Each year keeps its
// own two colors everywhere it shows. Two pieces, desktop and phone alike:
// - the season card: while the newest year is news (Rust's `fresh`, 1
//   December to 15 January) a card in the year's colors leads the profile
//   (desktop) or the You tab (phone), one press from the story;
// - the years: every year, any day, kept quiet. On desktop that is a row of
//   chips at the foot of the Your Twitch card; the phone has a list row.
// Rust says which years there are (`recap_shelf`); with none, nothing shows.
import { ChevronRight } from 'lucide-react';
import { useAppStore } from '../../stores/AppStore';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { Tooltip } from '../ui/Tooltip';
import type { RecapShelfYear } from '../../types/recap';
import { useRecapShelf } from './useRecapShelf';
import recapGrain from '../../assets/recap-grain.png';

/** A year's two colors, kept by the year so it always wears the same ones. */
const YEAR_COLORS: readonly (readonly [string, string])[] = [
  ['#9146FF', '#FF6BD6'],
  ['#3D7BFF', '#38E1FF'],
  ['#FF7A1A', '#FFD23F'],
  ['#FF4F8B', '#FF9A3D'],
  ['#22D3EE', '#A3FF47'],
];

function recapYearColors(year: number): readonly [string, string] {
  return YEAR_COLORS[((year % YEAR_COLORS.length) + YEAR_COLORS.length) % YEAR_COLORS.length];
}

const STAGE = '#0b0a12';
const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace';

/** The year's mark: its two colors with the Twitch glyph, for chips and rows. */
export function RecapYearMark({ year, size, round = true }: { year: number; size: number; round?: boolean }) {
  const [a, b] = recapYearColors(year);
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center text-white ${round ? 'rounded-full' : 'rounded-md'}`}
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      <TwitchGlyph size={Math.round(size * 0.52)} className="translate-y-[0.5px]" />
    </span>
  );
}

/** The newest year while it is news, as one big press: the year's stage
 *  (its colors, the story's grain, rings), the year as a poster number and
 *  its hours. Desktop adds a labeled pill; the phone a chevron. */
export function RecapSeasonCard({
  entry,
  onOpen,
  size,
}: {
  entry: RecapShelfYear;
  onOpen: (year: number) => void;
  size: 'desktop' | 'phone';
}) {
  const [a, b] = recapYearColors(entry.year);
  const desktop = size === 'desktop';
  return (
    <button
      type="button"
      data-recap-season={entry.year}
      onClick={() => onOpen(entry.year)}
      aria-label={`Open your ${entry.year} Twitch Recap, ${entry.hours_text}`}
      className="relative block w-full overflow-hidden rounded-2xl text-left transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.99]"
      style={{
        background: [
          `radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, ${a} 70%, transparent), transparent 70%)`,
          `radial-gradient(80% 110% at 100% 100%, color-mix(in srgb, ${b} 55%, transparent), transparent 65%)`,
          STAGE,
        ].join(', '),
        // Depth stays inside the card.
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 -40px 60px -36px color-mix(in srgb, ${b} 45%, transparent)`,
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: `url(${recapGrain})`, backgroundSize: '128px 128px', opacity: 0.7 }}
      />
      <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 300 100" preserveAspectRatio="xMidYMid slice">
        {[16, 28, 42, 58, 76, 96].map((r) => (
          <circle key={r} cx={desktop ? 262 : 270} cy={desktop ? 20 : 18} r={r} fill="none" stroke="white" strokeOpacity={0.1} strokeWidth={0.6} />
        ))}
      </svg>
      <span className={`relative flex items-center ${desktop ? 'gap-5 px-5 py-4' : 'gap-3 px-4 py-3.5'}`}>
        <span className="min-w-0 flex-1">
          <span
            className={`flex items-center gap-1.5 font-bold uppercase text-white/75 ${desktop ? 'text-[11px]' : 'text-[10.5px]'}`}
            style={{ fontFamily: MONO, letterSpacing: '0.12em' }}
          >
            <TwitchGlyph size={desktop ? 13 : 12} /> Twitch Recap · just out
          </span>
          <span className={`flex items-baseline ${desktop ? 'mt-2.5 gap-3' : 'mt-2 gap-2.5'}`}>
            <span
              className="bg-clip-text font-black leading-none tracking-tight tabular-nums text-transparent"
              style={{ fontSize: desktop ? 46 : 36, backgroundImage: `linear-gradient(100deg, #ffffff 35%, ${b})` }}
            >
              {entry.year}
            </span>
            <span className={`min-w-0 truncate font-semibold text-white/80 ${desktop ? 'text-[14px]' : 'text-[13px]'}`}>
              {desktop ? entry.hours_text : entry.hours_text.replace(/ watched$/, '')}
            </span>
          </span>
        </span>
        {desktop ? (
          <span className="shrink-0 rounded-full bg-white px-4 py-2 text-[13px] font-bold" style={{ color: STAGE }}>
            Open your Recap
          </span>
        ) : (
          <ChevronRight size={20} aria-hidden className="shrink-0 text-white/80" />
        )}
      </span>
    </button>
  );
}

/** Desktop Settings > Profile: the newest year's card at the top while it is
 *  news. The rest of the year, nothing here (the years sit in Your Twitch). */
export function RecapProfileSeason() {
  const years = useRecapShelf();
  const openRecapStory = useAppStore((s) => s.openRecapStory);
  const newest = years[0];
  if (!newest?.fresh) return null;
  return <RecapSeasonCard entry={newest} onOpen={openRecapStory} size="desktop" />;
}

/** Desktop: every year as a quiet chip, the last row of your own Your Twitch
 *  card, each opening that year's story over the app. */
export function RecapProfileYears() {
  const years = useRecapShelf();
  const openRecapStory = useAppStore((s) => s.openRecapStory);
  if (years.length === 0) return null;
  return (
    <div data-recap-profile-years="" className="mt-4 flex flex-wrap items-center gap-2 border-t border-borderSubtle pt-3.5">
      <span className="mr-1 text-[11px] font-semibold uppercase leading-none tracking-[0.14em] text-textMuted">Recap</span>
      {years.map((y) => (
        <Tooltip key={y.year} content={y.hours_text} side="top">
          <button
            type="button"
            data-recap-shelf-year={y.year}
            onClick={() => openRecapStory(y.year)}
            aria-label={`Open your ${y.year} Twitch Recap, ${y.hours_text}`}
            className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-hover pl-1 pr-2.5 text-[12px] font-semibold leading-none tabular-nums text-textPrimary transition-colors hover:bg-surface-active"
          >
            <RecapYearMark year={y.year} size={20} />
            <span className="leading-none">{y.year}</span>
          </button>
        </Tooltip>
      ))}
    </div>
  );
}
