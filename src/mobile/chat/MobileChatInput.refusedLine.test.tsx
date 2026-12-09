// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MobileChatInput } from './MobileChatInput';
import { useAppStore } from '../../stores/AppStore';
import * as chat from '../../stores/chatConnectionStore';
import { sentOutcome } from '../../test/fixtures/sendOutcome';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (cmd: string) => {
    if (cmd === 'match_emote_tokens') return { rows: [], counts: {} };
    return null;
  }),
  convertFileSrc: (p: string) => p,
  Channel: class {},
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

let host: HTMLDivElement;
let root: Root;
let originalUser: ReturnType<typeof useAppStore.getState>['currentUser'];
const composers = new Set<chat.OwnLineComposer>();

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  originalUser = useAppStore.getState().currentUser;
  useAppStore.setState({ currentUser: { username: 'viewer', user_id: 'u1', access_token: '' } });
  vi.spyOn(chat, 'subscribeOwnLines').mockImplementation((c) => {
    composers.add(c);
    return () => composers.delete(c);
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAppStore.setState({ currentUser: originalUser });
  vi.restoreAllMocks();
  composers.clear();
});

const field = () => host.querySelector('textarea')!;
const pressEnter = () => act(async () => {
  field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
const type = (text: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field(), text);
  field().dispatchEvent(new Event('input', { bubbles: true }));
});
const render = () => act(async () => {
  root.render(<MobileChatInput channel="alpha" provider="twitch" channelId={null} channelLabel="alpha"
    gating={{ blocked: null, reason: null, labels: [], restriction: null }} emotes={null} isModerator={false}
    modToolsOn={false} onToggleModTools={() => {}} onAddChat={() => {}} onReload={() => {}} />);
});
const refuse = (text: string) => act(async () => {
  for (const c of composers) if (c.refused({ key: 'alpha', tempId: 'local-1', text, replyTo: null, reason: 'it matches the message you just sent' })) break;
});

it('a refused line that matches the draft survives the send that then reports it went out', async () => {
  let finish!: (outcome: chat.SendChannelOutcome) => void;
  vi.spyOn(chat, 'sendChannelMessage').mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  await render();
  await type('hello chat');
  await pressEnter();
  await refuse('hello chat');
  await act(async () => finish(sentOutcome('real')));
  expect(field().value).toBe('hello chat');
});

it('Put in box adds the typed words, without the duplicate-bypass tail', async () => {
  await render();
  await type('first');
  await act(async () => {
    for (const c of composers) if (c.put({ key: 'alpha', tempId: 'local-1', text: 'more \u{E0000}', replyTo: null, reason: '' })) break;
  });
  expect(field().value).toBe('first more');
});

it('a refused line comes back as the typed words, without the duplicate-bypass tail', async () => {
  await render();
  await refuse('same again \u{E0000}');
  expect(field().value).toBe('same again');
});
