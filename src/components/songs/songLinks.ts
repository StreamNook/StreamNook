// Which of a song's links each surface shows. Rust stores a song's links in
// display order, the track's own links first, then search pages
// (`search: true`), then services kept from older lookups (links.rs
// sort_providers). Pure, so it is tested without a page.

import type { SongEntry } from '../../utils/songHistory';
import type { SongMatch, SongProvider } from '../../utils/songId';
import { markOf } from './serviceMarks';
import { t as translate, type TranslateFn } from '../../i18n';

/** The answer card's service buttons: the track's own links whose service has
 *  a mark of its own (a link that would only draw the plain music note gets
 *  no button), at most `max`, in display order. */
export function markedLinks(providers: SongProvider[], max = 3): SongProvider[] {
  return providers.filter((p) => !p.search && markOf(p.name) !== 'music').slice(0, max);
}

export interface SongLinks {
  /** "Listen on": the track's own links, then its Shazam page. */
  listen: SongProvider[];
  /** "Search on": search pages, a quieter row of logos. */
  search: SongProvider[];
  /** "All services": the song.link page, only when one is stored. */
  allServices: string | null;
}

export function songLinks(
  song: Pick<SongEntry, 'providers' | 'shazam_url' | 'song_link' | 'links_are_searches'>,
): SongLinks {
  // An entry from before per-link searches marks them all at once.
  const isSearch = (p: SongProvider) => !!p.search || !!song.links_are_searches;
  const listen = song.providers.filter((p) => !isSearch(p));
  if (song.shazam_url) listen.push({ name: 'Shazam', url: song.shazam_url });
  return { listen, search: song.providers.filter(isSearch), allServices: song.song_link || null };
}

/**
 * The links the chat card shows, in order: the track's own links, or, only
 * when it has none, its search pages, then the song.link page when one is
 * kept. `search` says the service links are searches, which the card marks.
 */
export function cardLinks(card: Pick<SongMatch, 'providers' | 'song_link'>): { links: SongProvider[]; search: boolean } {
  const direct = card.providers.filter((p) => !p.search);
  const links = direct.length ? direct : card.providers.filter((p) => p.search);
  const out = [...links];
  if (card.song_link) out.push({ name: 'song.link', url: card.song_link });
  return { links: out, search: direct.length === 0 && links.length > 0 };
}

/**
 * The one link the player's toast offers for a match: the first of the
 * track's own links, else its song.link page, else its Shazam page, else its
 * first search page, which the label names as a search.
 */
export function toastLink(
  song: Pick<SongMatch, 'providers' | 'song_link' | 'shazam_url'>,
  t: TranslateFn = translate,
): { label: string; url: string } | null {
  const direct = song.providers.find((p) => !p.search && p.url);
  if (direct) return { label: t('songs-link-open-in', { name: direct.name }), url: direct.url };
  if (song.song_link) return { label: t('common-open'), url: song.song_link };
  if (song.shazam_url) return { label: t('songs-link-open-in', { name: 'Shazam' }), url: song.shazam_url };
  const search = song.providers.find((p) => p.search && p.url);
  return search ? { label: t('songs-link-search-on', { name: search.name }), url: search.url } : null;
}
