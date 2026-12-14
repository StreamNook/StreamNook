// Extracts the active word touching the chat composer caret so an open desktop
// emote picker can mirror it as a live filter query.

export interface LivePickerToken {
  token: string;
  start: number;
  end: number;
}

export function extractLivePickerToken(text: string, caret: number): LivePickerToken | null {
  if (!text || text.startsWith('/')) return null;
  const pos = Math.max(0, Math.min(caret, text.length));
  if (pos === 0 || /\s/.test(text.charAt(pos - 1))) return null;

  let start = pos;
  while (start > 0 && !/\s/.test(text.charAt(start - 1))) start--;

  let end = pos;
  while (end < text.length && !/\s/.test(text.charAt(end))) end++;

  const raw = text.slice(start, end);
  if (!raw || raw.startsWith('@')) return null;

  const stripped = raw.startsWith(':') ? raw.slice(1) : raw;
  if (stripped.length < 2) return null;

  return { token: stripped, start, end };
}
