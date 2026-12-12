// @vitest-environment node
//
// The drops bar shows only in the chat that is earning, says the lead reward
// (or what a campaign here will start on), keeps its fill inset clear of the
// corners, closes its drawer on anything but its own click, and is memoized
// and mounted above the message box with nothing but primitives.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../stores/AppStore', () => ({ useAppStore: Object.assign(() => true, { getState: () => ({ addToast: vi.fn() }) }) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));

vi.mock('../../utils/openExternal', () => ({ openExternal: vi.fn() }));

import DropsChatBar, { barLine, drawerAfter, DropsChatBarView, DropsHairline, DropsPeekView, PREVIEW_LINE, showsHere } from './DropsChatBar';
import DropsDrawer, { rewardRows } from './DropsDrawer';
import { splitStatus } from './dropsStatusText';
import { type HereDrop, type WatchDrops } from '../../stores/watchDropsStore';

/** Rust's `watch_drops::link_prompt` for Rust, as it arrives on a campaign. */
const PROMPT = 'Link your Rust account to get these rewards';

const view = (over: Partial<WatchDrops> = {}): WatchDrops => ({
  channel_id: '111', login: 'Shroud', game_id: 'g1', game_name: 'Rust', lead: null, more: 0, more_art: [], campaigns: [],
  complete: false, stalled: false, stall_episode: 0, lip_hidden: false, ...over,
});

describe('DropsDrawer', () => {
  const tier = (over: Partial<HereDrop>): HereDrop => ({
    id: 't', instance_id: 'i', name: 'Hoodie', image: '', claimed: false, ready: true, pending: false, connect: false, watched: false,
    lead: false, status: 'Ready', detail: null, bar: 100, current_minutes: 60, required_minutes: 60, claim_label: 'Claim', ...over,
  });
  const drawer = (drop: HereDrop) =>
    renderToStaticMarkup(
      <DropsDrawer
        view={view({
          campaigns: [{
            id: 'c', name: 'Rust Drops', game_name: 'Rust', art: '', box_art: '', ends: '', claimed_label: '0 of 1 claimed', started: true,
            link_url: drop.connect ? 'https://example.com/link' : null, cumulative_minutes: 60, drops: [drop],
          }],
        })}
        maxHeight={300}
        claimingId={null}
        onClaim={() => {}}
      />,
    );

  it('offers Claim only on a ready tier nothing is waiting on', () => {
    expect(drawer(tier({}))).toContain('>Claim<');
    // A claim already sent: never a second Claim.
    const pending = drawer(tier({ pending: true, status: 'Claiming' }));
    expect(pending).not.toContain('>Claim<');
    expect(pending).toMatch(/disabled=""[^>]*>Claiming</);
    // The game account is not linked: a link out to the game's page, said
    // with the open-a-page arrow, in place of Claim.
    const connect = drawer(tier({ ready: false, connect: true, status: 'Connect' }));
    expect(connect).not.toContain('>Claim<');
    expect(connect).toMatch(/>Connect<svg/);
    expect(connect).toContain('Link your game account to claim');
    // Twitch took the claim but has not granted it, with nothing to link:
    // no button at all.
    const watched = drawer(tier({ ready: false, watched: true, status: 'Watched' }));
    expect(watched).not.toContain('<button');
    expect(watched).toContain('Watched, waiting on Twitch');
  });

  const needsLink = (drop: HereDrop) =>
    renderToStaticMarkup(
      <DropsDrawer
        view={view({
          campaigns: [{
            id: 'c', name: 'Rust Drops', game_name: 'Rust', art: '', box_art: '', ends: '', claimed_label: '0 of 1 claimed', started: true,
            link_url: 'https://example.com/link', needs_link: true, link_prompt: PROMPT, cumulative_minutes: drop.current_minutes, drops: [drop],
          }],
        })}
        maxHeight={300}
        claimingId={null}
        onClaim={() => {}}
      />,
    );

  it('says up front that the rewards need a linked game account, with Connect, before any is earned', () => {
    const earning = needsLink(tier({ ready: false, needs_link: true, status: '40m to watch', bar: 33, current_minutes: 20 }));
    expect(earning).toContain('Link your Rust account to get these rewards');
    expect(earning).toMatch(/>Connect<svg/);
    // Twitch's own minutes stay.
    expect(earning).toContain('20 of 60 min watched');
    // Nothing to say when the campaign does not need it.
    expect(drawer(tier({ ready: false, status: '40m to watch', bar: 33, current_minutes: 20 }))).not.toContain('Link your');
  });

  it('reads a watched reward that needs a link as watched, never ready, with one Connect', () => {
    const html = needsLink(tier({ ready: false, connect: true, needs_link: true, status: 'Watched · link to claim' }));
    expect(html).toContain('Watched · link to claim');
    expect(html).not.toContain('Ready to claim');
    expect(html).not.toContain('>Claim<');
    expect(html).not.toContain('is-ready');
    expect(html.match(/>Connect<svg/g)?.length).toBe(1);
  });
});

describe('showsHere', () => {
  it('matches ids when both are known', () => {
    expect(showsHere(view(), '111', 'anyone')).toBe(true);
    expect(showsHere(view(), '222', 'shroud')).toBe(false);
  });
  it('falls back to the login while the pane has no id yet', () => {
    expect(showsHere(view(), '', 'shroud')).toBe(true);
    expect(showsHere(view(), '', 'other')).toBe(false);
  });
  it('never shows for the empty view', () => {
    expect(showsHere(view({ channel_id: '', login: '' }), '', '')).toBe(false);
  });
});

describe('barLine', () => {
  const lead = {
    campaign_id: 'c1', drop_id: 'b', instance_id: null, name: 'Hoodie', image: '', trailing: '30m to watch',
    status: '30m to watch', line: '', percent: 75, complete: false, claim_label: 'Claim', spoken: 'Hoodie, 30 minutes left',
  };
  const tier = {
    id: 'n', instance_id: null, name: 'Jacket', image: '', claimed: false, ready: false, pending: false, connect: false, watched: false,
    lead: false, status: 'Starts when you watch', detail: null, bar: 0, current_minutes: 0, required_minutes: 60, claim_label: 'Claim',
  };
  const notStarted = {
    id: 'c2', name: 'Later', game_name: 'Rust', art: 'art', box_art: '', ends: '', claimed_label: '', started: false,
    link_url: null, cumulative_minutes: 0, drops: [tier],
  };
  it('says the lead', () => {
    expect(barLine(view({ lead, more: 2 }))).toMatchObject({ name: 'Hoodie', status: '30m to watch', percent: 75, more: 2, ready: false, connectUrl: null });
  });
  it("carries the campaign's link when the lead waits on the game account", () => {
    const row = { ...tier, id: 'b', lead: true, connect: true, status: 'Connect', bar: 100, current_minutes: 60 };
    const campaign = { ...notStarted, id: 'c1', started: true, link_url: 'https://game.example/link', drops: [row] };
    expect(barLine(view({ lead: { ...lead, status: 'Connect' }, campaigns: [campaign] }))?.connectUrl).toBe('https://game.example/link');
    const claimed = { ...campaign, drops: [{ ...row, claimed: true }] };
    expect(barLine(view({ lead, campaigns: [claimed] }))?.connectUrl).toBeNull();
  });
  it('says up front when the campaign needs a linked game account, with where to link it', () => {
    const row = { ...tier, id: 'b', lead: true, status: '30m to watch', bar: 75, current_minutes: 45 };
    const campaign = { ...notStarted, id: 'c1', started: true, link_url: 'https://game.example/link', needs_link: true, link_prompt: PROMPT, drops: [row] };
    const notice = { text: PROMPT, url: 'https://game.example/link' };
    expect(barLine(view({ lead, campaigns: [campaign] }))).toMatchObject({ status: '30m to watch', percent: 75, connectUrl: null, linkNotice: notice });
    // A campaign not started yet says it too.
    expect(barLine(view({ campaigns: [{ ...notStarted, link_url: 'https://game.example/link', needs_link: true, link_prompt: PROMPT }] }))?.linkNotice).toEqual(notice);
    // Linked, badge-only, or nowhere to link: nothing said.
    expect(barLine(view({ lead, campaigns: [{ ...campaign, needs_link: false }] }))?.linkNotice).toBeNull();
    expect(barLine(view({ lead, campaigns: [{ ...campaign, link_url: null }] }))?.linkNotice).toBeNull();
  });
  it('speaks the link cue in place of the progress when the lead reward needs a link', () => {
    const row = { ...tier, id: 'b', lead: true, needs_link: true, status: '30m to watch', bar: 75, current_minutes: 45 };
    const campaign = { ...notStarted, id: 'c1', started: true, link_url: 'https://game.example/link', needs_link: true, link_prompt: PROMPT, drops: [row] };
    expect(barLine(view({ lead, campaigns: [campaign] }))?.spoken).toBe('Hoodie, link account to claim');
    expect(barLine(view({ lead, campaigns: [{ ...campaign, needs_link: false }] }))?.spoken).toBe('Hoodie, 30 minutes left');
  });
  it('keeps the progress for a badge lead in a campaign that needs a link, and cues a game-item lead', () => {
    const badge = { ...tier, id: 'b', lead: true, needs_link: false, status: '30m to watch', bar: 75, current_minutes: 45 };
    const item = { ...tier, id: 'i', name: 'Rifle', needs_link: true };
    const mixed = { ...notStarted, id: 'c1', started: true, link_url: 'https://game.example/link', needs_link: true, link_prompt: PROMPT, drops: [badge, item] };
    const badgeLine = barLine(view({ lead, campaigns: [mixed] }));
    expect(badgeLine).toMatchObject({ linkCue: false, spoken: 'Hoodie, 30 minutes left' });
    expect(badgeLine?.linkNotice).not.toBeNull();
    expect(renderToStaticMarkup(<DropsChatBarView line={badgeLine!} open={false} />)).not.toContain('Link account to claim');
    const itemLead = { ...mixed, drops: [{ ...badge, lead: false }, { ...item, lead: true }] };
    const itemLine = barLine(view({ lead: { ...lead, drop_id: 'i', name: 'Rifle' }, campaigns: [itemLead] }));
    expect(itemLine).toMatchObject({ linkCue: true, spoken: 'Rifle, link account to claim' });
    expect(renderToStaticMarkup(<DropsChatBarView line={itemLine!} open={false} />)).toContain('>Link account to claim</span>');
  });
  it('cues the link on a waiting campaign only when its first reward is the game item', () => {
    const unlinked = { ...notStarted, link_url: 'https://game.example/link', needs_link: true, link_prompt: PROMPT };
    const badgeFirst = { ...unlinked, drops: [{ ...tier, needs_link: false }, { ...tier, id: 'i', name: 'Rifle', needs_link: true }] };
    expect(barLine(view({ campaigns: [badgeFirst] }))).toMatchObject({ linkCue: false });
    expect(barLine(view({ campaigns: [badgeFirst] }))?.linkNotice).not.toBeNull();
    const itemFirst = { ...unlinked, drops: [{ ...tier, needs_link: true }] };
    expect(barLine(view({ campaigns: [itemFirst] }))).toMatchObject({ linkCue: true, spoken: 'Jacket, link account to claim' });
  });
  it('says what a campaign here will start on', () => {
    expect(barLine(view({ campaigns: [notStarted] }))).toMatchObject({ name: 'Jacket', status: 'Starts when you watch', percent: 0 });
    expect(barLine(view({ campaigns: [notStarted, { ...notStarted, id: 'c3' }] }))?.name).toBe('2 rewards to earn here');
  });
  it('never brings the lip up for a reward that needs an earlier one first', () => {
    const locked = { ...tier, locked: true, status: '', detail: 'Needs the Gastly badge first', bar: null };
    expect(barLine(view({ campaigns: [{ ...notStarted, drops: [locked] }] }))).toBeNull();
  });
  it('shows no bar with nothing left here', () => {
    expect(barLine(view({ complete: true }))).toBeNull();
  });
  it('never counts a reward already owned on a campaign not started (a reissue)', () => {
    const owned = { ...tier, id: 'o', name: 'Cap', claimed: true, status: 'Claimed', bar: 100 };
    // Every reward already owned: nothing to earn by watching, so no lip.
    expect(barLine(view({ complete: true, campaigns: [{ ...notStarted, drops: [owned, { ...owned, id: 'o2' }] }] }))).toBeNull();
    // One left to earn: the lip names it, not the owned one, and counts only it.
    expect(barLine(view({ campaigns: [{ ...notStarted, drops: [owned, tier] }] }))).toMatchObject({ name: 'Jacket', status: 'Starts when you watch' });
  });
});

describe('drawerAfter', () => {
  it('opens only on its own click and closes on everything else', () => {
    expect(drawerAfter(false, 'toggle')).toBe(true);
    expect(drawerAfter(true, 'toggle')).toBe(false);
    for (const e of ['outside', 'escape', 'picker', 'gone'] as const) {
      expect(drawerAfter(true, e)).toBe(false);
      expect(drawerAfter(false, e)).toBe(false);
    }
  });
});

describe('DropsChatBarView (the lip)', () => {
  const lip = (over: Partial<typeof PREVIEW_LINE> = {}) =>
    renderToStaticMarkup(<DropsChatBarView line={{ ...PREVIEW_LINE, ...over }} open={false} />);
  it('is a slim glazed lip with an inset track, never an edge strip', () => {
    const html = lip();
    expect(html).toContain('chrome-glaze drops-bar drops-lip');
    expect(html).toContain('h-6');
    // Square at the bottom, where it meets the message box.
    expect(html).toContain('border-radius:10px 10px 0 0');
    // The glass warms with the reward's progress.
    expect(html).toContain('--drops-heat:0.72');
    expect(html).toContain('width:72%');
    expect(html).not.toContain('liquid-glass-panel drops-bar');
    expect(html).not.toMatch(/absolute left-0 right-0 bottom-0/);
  });
  it('says how far along and the time left at rest, and nothing about the other rewards', () => {
    const html = lip({ more: 2, moreArt: ['a.png', 'b.png'] });
    expect(html).toContain('<span class="font-semibold text-textPrimary">72%</span><span class="text-textSecondary"> · 12m</span>');
    expect(html).not.toContain('to watch');
    expect(html).not.toContain('drops-stack');
  });
  it('turns green and says Ready when the reward is ready, with Claim left to the card and drawer', () => {
    const html = lip({ ready: true, percent: 100 });
    expect(html).not.toContain('<button');
    expect(html).not.toContain('Claim');
    expect(html).toContain('text-success">Ready</span>');
    expect(html).toMatch(/drops-lip[^"]*is-ready/);
    expect(html).toContain('drops-bar-fill block h-full rounded-full is-ready');
  });
  it('says Link account to claim in place of the progress when the campaign needs a link, and the tucked line says it too', () => {
    const linkNotice = { text: 'Link your Rust account to get these rewards', url: 'https://x' };
    const spoken = 'Rust hoodie, link account to claim';
    const html = lip({ linkNotice, linkCue: true, spoken });
    expect(html).toContain('>Link account to claim</span>');
    expect(html).not.toContain('>72%</span>');
    expect(html).toContain(`aria-label="${spoken}"`);
    const hairline = renderToStaticMarkup(<DropsHairline line={{ ...PREVIEW_LINE, linkNotice, spoken }} onShow={() => {}} />);
    expect(hairline).toContain(`aria-label="${spoken}. Show the drops bar"`);
    expect(lip()).not.toContain('Link account to claim');
  });
});

describe('DropsPeekView (the hover card)', () => {
  const peek = (over: Partial<typeof PREVIEW_LINE> = {}, onClaim?: () => void) =>
    renderToStaticMarkup(<DropsPeekView line={{ ...PREVIEW_LINE, ...over }} claiming={false} onClaim={onClaim} />);
  it('says the reward in full with its time', () => {
    const html = peek();
    expect(html).toContain('chrome-glaze drops-bar drops-peek');
    expect(html).toContain('<span class="font-semibold text-textPrimary">12m</span> to watch');
    expect(html).toContain('2 more on this channel');
    expect(html).toContain('Click for all');
  });
  it('stacks the other rewards and counts only the ones beyond the pictures', () => {
    const two = peek({ more: 2, moreArt: ['a.png', 'b.png'] });
    expect(two.match(/<img/g)?.length).toBe(2);
    expect(two).not.toMatch(/>\+\d/);
    expect(peek({ more: 5, moreArt: ['a.png', 'b.png'] })).toContain('+3');
    expect(peek({ more: 1, moreArt: ['a.png'] })).toContain('1 more on this channel');
    const none = peek({ more: 0 });
    expect(none).not.toContain('drops-stack');
    expect(none).not.toContain('more on this channel');
  });
  it('offers Claim when the reward is ready', () => {
    expect(peek({ ready: true, percent: 100 }, () => {})).toContain('>Claim</button>');
  });
  it('offers Connect when the lead waits on the game account', () => {
    const html = peek({ status: 'Connect', connectUrl: 'https://game.example/link' });
    expect(html).toMatch(/>Connect<svg[^]*?<\/svg><\/button>/);
    expect(html).not.toContain('>Claim</button>');
    expect(peek({ status: 'Connect', connectUrl: null })).not.toContain('<button');
  });
  it('says the rewards need a linked game account, with Connect, and keeps the time', () => {
    const html = peek({ linkNotice: { text: 'Link your Rust account to get these rewards', url: 'https://game.example/link' } });
    expect(html).toContain('Link your Rust account to get these rewards');
    expect(html).toMatch(/>Connect<svg/);
    expect(html).toContain('<span class="font-semibold text-textPrimary">12m</span> to watch');
    expect(peek()).not.toContain('Link your');
  });
  it('never offers Connect on the lip itself', () => {
    expect(renderToStaticMarkup(<DropsChatBarView line={{ ...PREVIEW_LINE, status: 'Connect', connectUrl: 'https://x' }} open={false} />)).not.toContain('<button');
  });
  it('is square at the bottom like the lip it grows out of', () => {
    expect(peek()).toContain('border-radius:14px 14px 0 0');
  });
});

describe('the hover card wiring', () => {
  it('shows only for a mouse, after a beat, and never over the open drawer', () => {
    const src = readFileSync(resolve(__dirname, 'DropsChatBar.tsx'), 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain("if (e.pointerType !== 'mouse') return;");
    expect(src).toContain('{peek && !open && (');
    expect(src).toContain('if (next) setPeek(false);');
  });
  it('shows an arrow on the lip and a hand only on the card that takes the click', () => {
    const lip = renderToStaticMarkup(<DropsChatBarView line={PREVIEW_LINE} open={false} />);
    expect(lip).toContain('cursor-default');
    expect(lip).not.toContain('cursor-pointer');
    expect(renderToStaticMarkup(<DropsPeekView line={PREVIEW_LINE} claiming={false} />)).toContain('cursor-pointer');
  });
  it('appears at once under Motion Off and Performance mode', () => {
    const src = readFileSync(resolve(__dirname, 'DropsChatBar.tsx'), 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain("const motionOff = useAppStore((s) => s.settings.motion_mode) === 'off';");
    expect(src).toContain('const instant = motionOff || performanceQuiet;');
    expect(src).toContain('transition: instant ? INSTANT : PEEK_IN');
    expect(src).toContain('instant={instant}');
    const drawer = readFileSync(resolve(__dirname, 'DropsDrawer.tsx'), 'utf8');
    expect(drawer).toContain('transition: instant ? { duration: 0 }');
    const css = readFileSync(resolve(__dirname, '../../styles/globals.css'), 'utf8');
    expect(css).toContain('html[data-sn-perf] :is(.drops-bar-fill, .drops-tile, .chrome-glaze.drops-bar)');
  });
  it('closes the drawer on Escape wherever focus is, since the card it opened from goes away', () => {
    const src = readFileSync(resolve(__dirname, 'DropsChatBar.tsx'), 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain("window.addEventListener('keydown', onKey, true);");
    expect(src).toContain("window.removeEventListener('keydown', onKey, true);");
  });
  it('sits in the column above the message box, never over the message list', () => {
    const src = readFileSync(resolve(__dirname, 'DropsChatBar.tsx'), 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain("className={`relative z-[55] -mb-px flex-shrink-0 ${tucked ? '' : 'px-2 pt-1.5'} ${emotePickerOpen ? 'invisible pointer-events-none' : ''}`}");
  });
  it('ranks only inside chat, so it never draws over Settings or other dialogs (SN-264)', () => {
    const chat = readFileSync(resolve(__dirname, '../ChatWidget.tsx'), 'utf8');
    expect(chat).toContain('className="isolate h-full bg-secondary overflow-hidden flex flex-col relative"');
  });
  it('grows the hover card only once the mouse rests, not as it passes on to the message box (SN-264)', () => {
    const src = readFileSync(resolve(__dirname, 'DropsChatBar.tsx'), 'utf8').replace(/\r\n/g, '\n');
    expect(src).toContain('onPointerMove={rest}');
    expect(src).toContain("if (e.pointerType !== 'mouse' || peek) return;");
  });
});

describe('splitStatus', () => {
  it('takes a leading time and leaves words alone', () => {
    expect(splitStatus('12m to watch')).toEqual({ time: '12m', rest: ' to watch' });
    expect(splitStatus('2h 12m to watch')).toEqual({ time: '2h 12m', rest: ' to watch' });
    expect(splitStatus('1d 3h to watch')).toEqual({ time: '1d 3h', rest: ' to watch' });
    expect(splitStatus('5h')).toEqual({ time: '5h', rest: '' });
    expect(splitStatus('Ready')).toEqual({ time: '', rest: 'Ready' });
    expect(splitStatus('Starts when you watch')).toEqual({ time: '', rest: 'Starts when you watch' });
  });
});

describe('DropsDrawer layouts', () => {
  const drop = (id: string, over: Partial<HereDrop> = {}): HereDrop => ({
    id, instance_id: null, name: `Reward ${id}`, image: `${id}.png`, claimed: false, ready: false, pending: false, connect: false, watched: false,
    lead: false, status: '2h 12m to watch', detail: null, bar: 27, current_minutes: 48, required_minutes: 180, claim_label: 'Claim', ...over,
  });
  const campaign = (id: string, drops: HereDrop[]) => ({
    id, name: `Campaign ${id}`, game_name: 'Once Human', art: 'art.png', box_art: 'box.jpg', ends: '8d left',
    claimed_label: '', started: true, link_url: null, cumulative_minutes: 48, drops,
  });
  const html = (campaigns: ReturnType<typeof campaign>[]) =>
    renderToStaticMarkup(<DropsDrawer view={view({ campaigns })} maxHeight={400} claimingId={null} onClaim={() => {}} />);

  it('lays several rewards out as glazed tiles in rows of three, the next one ringed', () => {
    const out = html([campaign('a', [drop('1', { lead: true, status: '12m to watch', bar: 80 }), drop('2'), drop('3', { claimed: true })])]);
    expect(out).toContain('grid gap-2 grid-cols-3');
    expect(out.match(/glaze-inset drops-tile /g)?.length).toBe(3);
    expect(out).toContain('glaze-inset drops-tile flex min-w-0 flex-col gap-1.5 p-2 is-next');
    expect(out).toContain('is-claimed');
    expect(out).toContain('1 of 3');
    expect(out).toContain('src="box.jpg"');
  });
  it('keeps every row full: two wider tiles for two, a bar for one left over', () => {
    const n = (count: number) => Array.from({ length: count }, (_, k) => drop(String(k + 1), { lead: k === 0 }));
    const two = html([campaign('a', n(2))]);
    expect(two).toContain('grid gap-2 grid-cols-2');
    expect(two).not.toContain('grid-cols-3');
    expect(two).toContain('aspect-ratio:16 / 10');
    const four = html([campaign('a', n(4))]);
    expect(four.match(/grid gap-2 grid-cols-3/g)?.length).toBe(1);
    expect(four).not.toContain('grid-cols-2');
    expect(four.match(/glaze-inset drops-tile flex items-center/g)?.length).toBe(1);
    const five = html([campaign('a', n(5))]);
    expect(five).toContain('grid gap-2 grid-cols-3');
    expect(five).toContain('grid gap-2 grid-cols-2');
    const seven = html([campaign('a', n(7))]);
    expect(seven.match(/grid gap-2 grid-cols-3/g)?.length).toBe(2);
    expect(seven.match(/glaze-inset drops-tile flex items-center/g)?.length).toBe(1);
  });
  it('splits rewards into rows of three with the rest last', () => {
    expect(rewardRows([1, 2, 3, 4]).map((r) => r.length)).toEqual([3, 1]);
    expect(rewardRows([1, 2, 3, 4, 5]).map((r) => r.length)).toEqual([3, 2]);
    expect(rewardRows([1, 2]).map((r) => r.length)).toEqual([2]);
  });
  it('draws a lone reward as one wide tile with its minutes', () => {
    const out = html([campaign('a', [drop('1', { lead: true, status: '12m to watch', bar: 80, current_minutes: 48, required_minutes: 60 })])]);
    expect(out).not.toContain('grid-cols-3');
    expect(out).toContain('48 of 60 min watched');
    expect(out).not.toContain('1 of 1');
  });
  it('gives each one-reward campaign its own wide tile with its campaign line', () => {
    const out = html([campaign('a', [drop('1', { lead: true })]), campaign('b', [drop('2')])]);
    expect(out).toContain('Drops on this channel');
    expect(out).toContain('2 left');
    expect(out).toContain('Campaign a · 8d left');
    expect(out).toContain('Campaign b · 8d left');
    expect(out).not.toContain('grid-cols-3');
  });
});

describe('mounting', () => {
  it('is memoized', () => {
    expect((DropsChatBar as unknown as { $$typeof: symbol }).$$typeof).toBe(Symbol.for('react.memo'));
  });
  it('sits between the AutoMod strip and the composer with primitives and a stable close', () => {
    const src = readFileSync(resolve(__dirname, '../ChatWidget.tsx'), 'latin1');
    const strip = src.indexOf('<AutomodQueueStrip channel={panelChannelKey} />');
    const bar = src.indexOf('<DropsChatBar');
    const input = src.indexOf("{activeView === 'chat' && (hideComposer ? (");
    expect(strip).toBeGreaterThan(0);
    expect(bar).toBeGreaterThan(strip);
    expect(input).toBeGreaterThan(bar);
    expect(src.slice(bar, input)).toContain('onDrawerOpen={closeEmotePicker}');
    // The bar matches THIS widget's channel (a dock or MultiChat pane carries its
    // own), never the main window's stream for every pane.
    expect(src.slice(bar, input)).toContain('{...dropsChannel}');
    expect(src).toContain('channelId: (channelOverride ? channelOverride.user_id : currentStream?.user_id) ??');
    expect(src).toContain('login: (channelOverride ? channelOverride.user_login : currentStream?.user_login) ??');
    // Drops in the header stand in for the bar, so a channel never shows both.
    expect(src).toContain('isTwitch && !dropsInHeader && (');
    expect(src).toContain('drops: dropsInHeader && <ChatDropsButton');
    expect(src).toContain('const closeEmotePicker = useCallback(() => setShowEmotePicker(false), []);');
  });
});

describe('tucking the lip away', () => {
  it('the tucked lip fills the message box border itself, and a click brings the lip back', () => {
    const html = renderToStaticMarkup(<DropsHairline line={PREVIEW_LINE} onShow={() => {}} />);
    expect(html).toContain('drops-hairline');
    expect(html).toContain('absolute inset-x-0 bottom-0 h-[2px]');
    expect(html).toContain('width:72%');
    expect(html).toContain('Show the drops bar');
  });
  it('the hover card offers to tuck it, or to bring it back once tucked', () => {
    const open = renderToStaticMarkup(<DropsPeekView line={PREVIEW_LINE} claiming={false} onTuck={() => {}} />);
    expect(open).toContain('aria-label="Tuck the drops bar away"');
    const tucked = renderToStaticMarkup(<DropsPeekView line={PREVIEW_LINE} claiming={false} tucked onTuck={() => {}} />);
    expect(tucked).toContain('aria-label="Show the drops bar"');
    expect(renderToStaticMarkup(<DropsPeekView line={PREVIEW_LINE} claiming={false} />)).not.toContain('Tuck');
  });
  it('Rust holds the choice; the phone pulls the lip down to tuck it', () => {
    const src = readFileSync(resolve(__dirname, 'DropsChatBar.tsx'), 'utf8');
    expect(src).toContain("invoke('set_drops_lip_hidden', { hidden })");
    expect(src).toContain('const tucked = !!view.lip_hidden && !!lead;');
    const phone = readFileSync(resolve(__dirname, '../../mobile/chat/MobileDropsLip.tsx'), 'utf8');
    expect(phone).toContain('if (d?.swiped && pull >= TUCK_PX) tuckDropsLip(true);');
    expect(phone).toContain('onShow={() => tuckDropsLip(false)}');
  });
});

describe('the phone lip', () => {
  const lipSrc = () => readFileSync(resolve(__dirname, '../../mobile/chat/MobileDropsLip.tsx'), 'utf8');
  it('follows Drops progress and the same Rust model as desktop', () => {
    const src = lipSrc();
    expect(src).toContain('s.settings.chat_design?.show_drops_in_chat ?? true');
    expect(src).toContain('useWatchDrops(enabled)');
    expect(src).toContain('showsHere(view, channelId, login) ? barLine(view) : null');
  });
  it('is the touch lip, and a tap opens the list in a bottom sheet', () => {
    const src = lipSrc().replace(/\s+/g, ' ');
    expect(src).toContain('onToggle={() => setOpen(true)} touch');
    const sheet = src.indexOf('<MobileSheet open={open}');
    expect(sheet).toBeGreaterThan(0);
    expect(src.indexOf('<DrawerBody', sheet)).toBeGreaterThan(sheet);
    const html = renderToStaticMarkup(<DropsChatBarView line={PREVIEW_LINE} open={false} touch />);
    expect(html).toContain('h-9');
    expect(html).toContain('border-radius:12px 12px 0 0');
  });
  it('tucks into the line with a chevron of its own, as desktop does from its hover card', () => {
    const src = lipSrc().replace(/\s+/g, ' ');
    expect(src).toContain('onTuck={view.lead ? () => tuckDropsLip(true) : undefined}');
    const tuckable = renderToStaticMarkup(<DropsChatBarView line={PREVIEW_LINE} open={false} touch onTuck={() => {}} />);
    expect(tuckable).toContain('aria-label="Tuck the drops bar away"');
    // No lead reward, nothing to tuck: no chevron.
    expect(renderToStaticMarkup(<DropsChatBarView line={PREVIEW_LINE} open={false} touch />)).not.toContain('Tuck the drops bar away');
  });
  it('rises out of the composer for a live Twitch room only', () => {
    const pane = readFileSync(resolve(__dirname, '../../mobile/chat/MobileChatPane.tsx'), 'utf8');
    const lip = pane.indexOf('<MobileDropsLip');
    expect(lip).toBeGreaterThan(0);
    expect(pane.indexOf('<MobileChatInput')).toBeGreaterThan(lip);
    expect(pane.slice(lip - 120, lip)).toContain('!noSend && !vodHere && isTwitchRoom && activeTab');
  });
});
