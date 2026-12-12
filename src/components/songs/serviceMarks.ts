// serviceMarks.test.ts holds this table to Rust's (src-tauri/src/services/song_id/services.rs).
// Deezer and Amazon Music have no mark that reads at this size, so they take the plain music note.
export const SERVICE_MARK: Readonly<Record<string, string>> = {
  Spotify: 'spotify',
  'Apple Music': 'applemusic',
  'YouTube Music': 'youtubemusic',
  YouTube: 'youtube',
  SoundCloud: 'soundcloud',
  Tidal: 'tidal',
  Beatport: 'beatport',
  Deezer: 'music',
  'Amazon Music': 'music',
  Pandora: 'pandora',
  Shazam: 'shazam',
  'song.link': 'links',
};

export const markOf = (name: string): string => SERVICE_MARK[name] ?? 'music';

/** Apple Music's square fills more of its box than the round marks beside it. */
export const markSize = (name: string, px: number): number => (name === 'Apple Music' ? px - 1.5 : px);
