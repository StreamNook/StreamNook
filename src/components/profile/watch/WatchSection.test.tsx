import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ownerFixture from './fixtures/owner.json';
import publicFixture from './fixtures/public.json';
import someHiddenFixture from './fixtures/public-some-hidden.json';
import noneFixture from './fixtures/none.json';
import { WatchSection } from './WatchSection';
import type { WatchAnswer } from './watchStatsView';

describe('WatchSection', () => {
  it('renders all shown fixtures and renders nothing for none', () => {
    const ownerHtml = renderToStaticMarkup(<WatchSection answer={ownerFixture as WatchAnswer} mode="owner" />);
    expect(ownerHtml).toContain('How you watch');
    expect(ownerHtml).toContain('only you see these · the rest shows on your profile');
    expect(ownerHtml).toContain('Your rhythm');
    expect(ownerHtml).toContain('This month');
    expect(ownerHtml).toContain('Next up');
    expect(ownerHtml).toContain('Grassless');

    const pubHtml = renderToStaticMarkup(
      <WatchSection answer={publicFixture as WatchAnswer} mode="public" name="Tyler" skin="site" />,
    );
    expect(pubHtml).toContain('How Tyler watches');
    expect(pubHtml).toContain('3 platforms · 43 channels · since oct 10');
    expect(pubHtml).not.toContain('Only you see this');
    expect(pubHtml).not.toContain('This month');
    expect(pubHtml).not.toContain('Next up');

    const partialHtml = renderToStaticMarkup(
      <WatchSection answer={someHiddenFixture.answer as WatchAnswer} mode="public" name="Tyler" />,
    );
    expect(partialHtml).toContain('Rhythm');
    expect(partialHtml).not.toContain('Week');

    expect(renderToStaticMarkup(<WatchSection answer={noneFixture as WatchAnswer} mode="public" />)).toBe('');
  });

  it('varies persona line, titles, and week headline by mode', () => {
    const ownerHtml = renderToStaticMarkup(<WatchSection answer={ownerFixture as WatchAnswer} mode="owner" />);
    const pubHtml = renderToStaticMarkup(<WatchSection answer={publicFixture as WatchAnswer} mode="public" name="Tyler" />);

    expect(ownerHtml).toContain('Your rhythm');
    expect(ownerHtml).toContain('Your bedtime is more of a suggestion.');
    expect(ownerHtml).toContain('You watch most on Sundays');

    expect(pubHtml).toContain('>Rhythm<');
    expect(pubHtml).toContain('Bedtime is more of a suggestion here.');
    expect(pubHtml).toContain('Sunday is stream day');
  });

  it('omits the band without rhythm.curve, falls back to Longest streak card without week, and renders letter faces', () => {
    const base = structuredClone(publicFixture) as WatchAnswer;
    if (base.state !== 'shown') throw new Error('expected shown');
    delete base.view.rhythm;
    delete base.view.week;

    const html = renderToStaticMarkup(<WatchSection answer={base} mode="public" name="Tyler" />);
    expect(html).not.toContain('sn-watch-band');
    expect(html).toContain('Longest streak');
    expect(html).toContain('Oct 30 to Nov 21');
    expect(html).toContain('data-letter-face="true"');
  });

  it('drops grain and sheen in cheap mode, drops title with head=lockLineOnly, and adjusts lock line when hoursPublic=false', () => {
    const cheapHtml = renderToStaticMarkup(
      <WatchSection answer={ownerFixture as WatchAnswer} mode="owner" cheap head="lockLineOnly" hoursPublic={false} />,
    );
    expect(cheapHtml).not.toContain('sn-watch-grain');
    expect(cheapHtml).not.toContain('sn-watch-band-sheen');
    expect(cheapHtml).not.toContain('How you watch');
    expect(cheapHtml).toContain('only you see these');
    expect(cheapHtml).not.toContain('the rest shows on your profile');
  });
});
