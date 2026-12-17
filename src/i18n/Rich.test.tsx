import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Rich } from './Rich';

describe('Rich', () => {
  it('styles tagged words and keeps the sentence order of the message', () => {
    const html = renderToStaticMarkup(
      <Rich text="Drücke <kbd>Esc</kbd>, um <b>alles</b> zu schließen.<br/>Fertig" tags={{ kbd: (c) => <kbd>{c}</kbd>, b: (c) => <strong>{c}</strong> }} />,
    );
    expect(html).toBe('Drücke <kbd>Esc</kbd>, um <strong>alles</strong> zu schließen.<br/>Fertig');
  });

  it('shows the words of an unknown tag as plain text', () => {
    expect(renderToStaticMarkup(<Rich text="a <x>b</x> c" />)).toBe('a b c');
  });
});
