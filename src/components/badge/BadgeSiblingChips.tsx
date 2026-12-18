import { useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { CaretRight } from 'phosphor-react';
import { t as translate } from '../../i18n';
import { Logger } from '../../utils/logger';
import type { BadgeVersion } from '../../utils/badgeLinkOpen';

interface CachedSiblingEntry {
  image: string;
  setId?: string;
  badge?: BadgeVersion;
}

// Module-level cache of badge title -> image URL (+ navigable badge record when
// available), built once from the global badge set so every tiers list stays instant.
let titleEntryMap: Map<string, CachedSiblingEntry> | null = null;
let titleEntryPromise: Promise<Map<string, CachedSiblingEntry>> | null = null;

interface GlobalBadgeVersion {
  id?: string;
  title: string;
  description?: string;
  image_url_1x?: string;
  image_url_2x: string;
  image_url_4x?: string;
  click_action?: string | null;
  click_url?: string | null;
}
interface GlobalBadgeSet {
  set_id?: string;
  versions: GlobalBadgeVersion[];
}

async function getTitleEntryMap(): Promise<Map<string, CachedSiblingEntry>> {
  if (titleEntryMap) return titleEntryMap;
  if (!titleEntryPromise) {
    titleEntryPromise = (async () => {
      const map = new Map<string, CachedSiblingEntry>();
      try {
        const resp = await invoke<{ data: GlobalBadgeSet[] } | null>('get_cached_global_badges');
        for (const set of resp?.data ?? []) {
          for (const v of set.versions ?? []) {
            if (!v.title) continue;
            const fullBadge: BadgeVersion | undefined =
              set.set_id && v.id && v.image_url_1x && v.image_url_4x
                ? {
                    id: v.id,
                    title: v.title,
                    description: v.description ?? '',
                    image_url_1x: v.image_url_1x,
                    image_url_2x: v.image_url_2x,
                    image_url_4x: v.image_url_4x,
                    click_action: v.click_action ?? null,
                    click_url: v.click_url ?? null,
                  }
                : undefined;
            map.set(v.title.toLowerCase(), {
              image: v.image_url_2x,
              setId: set.set_id,
              badge: fullBadge,
            });
          }
        }
      } catch (err) {
        Logger.warn('[BadgeSiblingChips] failed to load global badges:', err);
      }
      titleEntryMap = map;
      return map;
    })();
  }
  return titleEntryPromise;
}

const DISCORD_TOKEN = /<a?:\w+:\d+>/g;
const WORD_NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};

function requirementLabel(text: string): string | null {
  const lower = text.toLowerCase();
  const level = lower.match(/\blevel\s+(\d+)\b/);
  if (level) return translate('hype-train-banner-level-label', { level: Number(level[1]) });
  const m = lower.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(hour|minute|sub)/);
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : WORD_NUM[m[1]] ?? 0;
  return `${n} ${m[2]}${n === 1 ? '' : 's'}`;
}

function parseSiblings(related: string): { name: string; requirement: string }[] {
  return related
    .split(/[\n,]/)
    .map((line) => {
      const clean = line.replace(DISCORD_TOKEN, '').replace(/^(?:[•\-*])\s+/, '').trim();
      const parts = clean.split(/\s+[·—–-]\s+/);
      let name = parts[0].trim();
      let requirement = (parts[1] || '').trim();
      if (!requirement) {
        const levelParen = name.match(/^(.*?)\s*\((Level\s+\d+)\)\s*$/i);
        if (levelParen) {
          name = levelParen[1].trim();
          requirement = levelParen[2].trim();
        }
      }
      return { name, requirement };
    })
    .filter((t) => t.name);
}

// Prefer a parenthetical tier label ("EWC 2026 (Bronze)" -> "Bronze").
function shortLabel(name: string): string {
  const m = name.match(/\(([^)]+)\)\s*$/);
  return (m ? m[1] : name).trim();
}

/** The sibling badge tiers of the same event as a refined responsive grid of
 *  stepped tiles: each tier's real icon on a subtle mini pedestal, its label,
 *  and a tabular requirement pill cleanly aligned beside it. When the full
 *  cached badge record is available and `onSelect` is supplied, clicking a tile
 *  navigates straight to that tier's detail view. */
export const BadgeSiblingChips = ({
  related,
  currentTitle,
  onSelect,
}: {
  related: string;
  currentTitle?: string;
  onSelect?: (badge: BadgeVersion, setId: string) => void;
}) => {
  const tiers = useMemo(() => parseSiblings(related), [related]);
  const [entries, setEntries] = useState<Map<string, CachedSiblingEntry>>(
    () => titleEntryMap ?? new Map(),
  );

  const prefix = useMemo(() => {
    const m = (currentTitle || '').match(/^(.*?)\s*\([^)]+\)\s*$/);
    return m ? m[1].trim() : '';
  }, [currentTitle]);

  useEffect(() => {
    if (titleEntryMap) return;
    let alive = true;
    getTitleEntryMap().then((map) => {
      if (alive) setEntries(new Map(map));
    });
    return () => {
      alive = false;
    };
  }, []);

  const resolveEntry = (name: string): CachedSiblingEntry | undefined => {
    const direct = entries.get(name.toLowerCase());
    if (direct) return direct;
    const base = name.replace(/\s*\([^)]+\)\s*$/, '').trim().toLowerCase();
    if (base && base !== name.toLowerCase()) {
      const baseHit = entries.get(base);
      if (baseHit) return baseHit;
    }
    if (prefix) return entries.get(`${prefix} (${name})`.toLowerCase());
    return undefined;
  };

  if (!tiers.length) return null;

  return (
    <div className={tiers.length >= 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'flex flex-col gap-2'}>
      {tiers.map((t, i) => {
        const entry = resolveEntry(t.name);
        const img = entry?.image;
        const req = requirementLabel(t.requirement);
        const clickable = Boolean(onSelect && entry?.badge && entry?.setId);

        const content = (
          <>
            <span className="h-9 w-9 rounded-lg border border-borderSubtle bg-surface/60 flex items-center justify-center shrink-0">
              {img ? (
                <img src={img} alt="" className="w-6 h-6 object-contain" />
              ) : (
                <span className="w-5 h-5 rounded bg-surface/70" />
              )}
            </span>
            <span className="flex-1 min-w-0 text-[13.5px] font-semibold text-textPrimary truncate group-hover:text-accent transition-colors">
              {shortLabel(t.name)}
            </span>
            {req && (
              <span className="rounded-full border border-accent/25 bg-accent/10 px-2.5 py-0.5 text-[11.5px] font-semibold text-accent-on-surface tabular-nums shrink-0">
                {req}
              </span>
            )}
            {clickable && (
              <CaretRight
                size={14}
                weight="bold"
                className="text-textMuted group-hover:text-accent group-hover:translate-x-0.5 transition-all shrink-0"
                aria-hidden
              />
            )}
          </>
        );

        if (clickable && entry?.badge && entry?.setId && onSelect) {
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(entry.badge!, entry.setId!)}
              className="group flex items-center gap-3 w-full text-left rounded-xl border border-borderSubtle bg-tertiary/45 hover:bg-surface/65 hover:border-borderLight px-3 py-2.5 transition-colors cursor-pointer"
            >
              {content}
            </button>
          );
        }

        return (
          <div
            key={i}
            className="flex items-center gap-3 rounded-xl border border-borderSubtle bg-tertiary/45 px-3 py-2.5"
          >
            {content}
          </div>
        );
      })}
    </div>
  );
};
