// Numbers, dates, times, relative times and lists in the app language (not the OS language).
// Components call useFormat() so the React Compiler re-renders them when the language changes;
// handlers, stores and toasts call formatNow().
import { getLocaleSnapshot, useLocale } from './index';
import { formatWhen } from '../utils/formatWhen';

export interface AppFormatter {
  locale: string;
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
  compact: (value: number) => string;
  percent: (fraction: number, digits?: number) => string;
  date: (at: Date | number, options?: Intl.DateTimeFormatOptions) => string;
  time: (at: Date | number, options?: Intl.DateTimeFormatOptions) => string;
  relative: (value: number, unit: Intl.RelativeTimeFormatUnit, style?: Intl.RelativeTimeFormatStyle) => string;
  list: (items: string[], type?: Intl.ListFormatType) => string;
  monthName: (monthIndex: number, style?: 'long' | 'short') => string;
  weekdayName: (weekdayIndex: number, style?: 'long' | 'short') => string;
}

const byLocale = new Map<string, AppFormatter>();
const numberFormats = new Map<string, Intl.NumberFormat>();
const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();
const listFormats = new Map<string, Intl.ListFormat>();

function cached<T>(cache: Map<string, T>, key: string, make: () => T): T {
  let value = cache.get(key);
  if (value === undefined) {
    value = make();
    cache.set(key, value);
  }
  return value;
}

function formatterFor(locale: string): AppFormatter {
  return cached(byLocale, locale, () => {
    const number = (value: number, options: Intl.NumberFormatOptions = {}) =>
      cached(numberFormats, `${locale}|${JSON.stringify(options)}`, () => new Intl.NumberFormat(locale, options)).format(value);
    return {
      locale,
      number,
      compact: (value) => number(value, { notation: 'compact', maximumFractionDigits: 1 }),
      percent: (fraction, digits = 0) => number(fraction, { style: 'percent', maximumFractionDigits: digits }),
      date: (at, options = { dateStyle: 'medium' }) => formatWhen(at, locale, options),
      time: (at, options = { timeStyle: 'short' }) => formatWhen(at, locale, options),
      relative: (value, unit, style = 'long') =>
        cached(relativeFormats, `${locale}|${style}`, () => new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style })).format(value, unit),
      list: (items, type = 'conjunction') =>
        cached(listFormats, `${locale}|${type}`, () => new Intl.ListFormat(locale, { style: 'long', type })).format(items),
      monthName: (monthIndex, style = 'long') => formatWhen(Date.UTC(2024, monthIndex, 15), locale, { month: style, timeZone: 'UTC' }),
      weekdayName: (weekdayIndex, style = 'long') => formatWhen(Date.UTC(2024, 0, 7 + weekdayIndex), locale, { weekday: style, timeZone: 'UTC' }),
    };
  });
}

export function useFormat(): AppFormatter {
  return formatterFor(useLocale().locale);
}

export function formatNow(): AppFormatter {
  return formatterFor(getLocaleSnapshot().locale);
}
