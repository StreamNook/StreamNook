import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { __applyLocaleForTests, __resetI18nForTests, DEFAULT_AVAILABLE_LOCALES } from './index';
import { Rich } from './Rich';

const FTL = [
  'rich-test-keys = Drücke <kbd>Esc</kbd>, um <b>alles</b> zu schließen.<br/>Fertig',
  'rich-test-name = Angemeldet als <b>{ $name }</b> ({ $count })',
  'rich-test-unknown = a <x>b</x> c',
].join('\n');

describe('Rich', () => {
  afterEach(() => __resetI18nForTests());

  const german = () =>
    __applyLocaleForTests({ revision: Date.now(), locale: 'de', requested: 'de', detected: 'de', ftl: FTL, available: DEFAULT_AVAILABLE_LOCALES });

  it('styles tagged words and keeps the sentence order of the message', () => {
    german();
    const html = renderToStaticMarkup(<Rich id="rich-test-keys" tags={{ kbd: (c) => <kbd>{c}</kbd>, b: (c) => <strong>{c}</strong> }} />);
    expect(html).toBe('Drücke <kbd>Esc</kbd>, um <strong>alles</strong> zu schließen.<br/>Fertig');
  });

  it('shows an argument that contains tag-like text as plain text, inside its tag', () => {
    german();
    const html = renderToStaticMarkup(<Rich id="rich-test-name" args={{ name: '<b>x</b>', count: 3 }} tags={{ b: (c) => <strong>{c}</strong> }} />);
    expect(html).toBe('Angemeldet als <strong>&lt;b&gt;x&lt;/b&gt;</strong> (3)');
  });

  it('shows the words of an unknown tag as plain text', () => {
    german();
    expect(renderToStaticMarkup(<Rich id="rich-test-unknown" />)).toBe('a b c');
  });
});
