import { afterEach, describe, expect, it } from 'vitest';
import { __applyLocaleForTests, __resetI18nForTests, DEFAULT_AVAILABLE_LOCALES } from './index';
import { formatNow } from './format';

let revision = 1;

function useLanguage(locale: string) {
  revision += 1;
  __applyLocaleForTests({ revision, locale, requested: locale, detected: locale, ftl: '', available: DEFAULT_AVAILABLE_LOCALES });
}

describe('formatNow', () => {
  afterEach(() => __resetI18nForTests());

  it('formats in the app language, not the OS language', () => {
    useLanguage('de');
    const f = formatNow();
    expect(f.number(1234.5)).toBe('1.234,5');
    expect(f.relative(-1, 'day')).toBe('gestern');
    expect(f.monthName(8)).toBe('September');
    expect(f.weekdayName(0)).toBe('Sonntag');
    expect(f.list(['A', 'B', 'C'])).toBe('A, B und C');
  });

  it('switches with the language', () => {
    useLanguage('ja');
    expect(formatNow().relative(-1, 'day')).toBe('昨日');
    useLanguage('fr');
    expect(formatNow().monthName(0)).toBe('janvier');
  });
});
