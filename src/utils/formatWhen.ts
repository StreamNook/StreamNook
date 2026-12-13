// Dates and times as text. `Date.toLocale*String` with options builds a formatter on every call,
// about fifty times the cost of using one, so each kind of label keeps its own here.
const formatters = new Map<string, Intl.DateTimeFormat>();

export function formatWhen(
  at: Date | number,
  locale: Intl.LocalesArgument,
  options: Intl.DateTimeFormatOptions,
): string {
  if (Number.isNaN(Number(at))) return 'Invalid Date';
  const key = JSON.stringify([locale ?? null, options]);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatters.set(key, formatter);
  }
  return formatter.format(at);
}
