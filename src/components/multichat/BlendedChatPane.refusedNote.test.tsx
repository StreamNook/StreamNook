// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { BlendedChatPane } from './BlendedChatPane';
import { useChatRestrictions } from '../../hooks/useChatRestriction';
import { useAppStore } from '../../stores/AppStore';
import { OwnLineRefusedError, type OwnLineComposer } from '../../stores/chatConnectionStore';
import { usePlatformAccountStore } from '../../stores/platformAccountStore';
import * as outgoing from '../../utils/sendToSource';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const composers = vi.hoisted(() => new Set<import('../../stores/chatConnectionStore').OwnLineComposer>());
const injected = vi.hoisted(() => vi.fn());
vi.mock('../../stores/chatConnectionStore', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../stores/chatConnectionStore')>(),
  injectSystemMessage: injected,
  subscribeOwnLines: (c: OwnLineComposer) => {
    composers.add(c);
    return () => composers.delete(c);
  },
}));
vi.mock('../../hooks/useChatRestriction', () => ({ useChatRestrictions: vi.fn() }));
vi.mock('../ChatMessageList', () => ({ default: () => null }));
vi.mock('../chat/ChatOverlayStack', () => ({ ChatOverlayStack: () => null }));
vi.mock('../chat/chatTopStack', () => ({ useChatTopStack: () => ({ control: {} }) }));
vi.mock('./useBlendedHypeTrains', () => ({ useBlendedHypeTrains: () => new Map() }));
vi.mock('../../services/twitchBadges', () => ({ initializeBadgeCache: vi.fn() }));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (command: string) => command === 'sn_registry_snapshot'
    ? { membersLoaded: true, cosmeticsLoaded: true, atmospheresLoaded: true }
    : null),
  Channel: class {},
  convertFileSrc: (s: string) => s,
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

const refusedLine = (text: string) => ({ key: 'alpha', tempId: 'local-1', text, replyTo: null, reason: 'you are sending messages too quickly' });

function typeText(input: HTMLInputElement, text: string) {
  return act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pressEnter(input: HTMLInputElement) {
  return act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
}

async function mount(others: { channel: string; channelName: string; provider?: 'youtube' }[] = []) {
  const alpha = { channel: 'alpha', channelName: 'Alpha' };
  const rootEl = document.createElement('div');
  document.body.appendChild(rootEl);
  const root = createRoot(rootEl);
  vi.mocked(useChatRestrictions).mockReturnValue(new Map());
  const previousUser = useAppStore.getState().currentUser;
  const previousAuth = useAppStore.getState().isAuthenticated;
  useAppStore.setState({ isAuthenticated: true, currentUser: { username: 'viewer', user_id: '1', access_token: '' } });
  const send = vi.spyOn(outgoing, 'sendToSource').mockResolvedValue(undefined);
  await act(async () => root.render(<BlendedChatPane channels={[alpha, ...others]} />));
  const input = rootEl.querySelector('input')!;
  const done = () => {
    act(() => root.unmount());
    rootEl.remove();
    useAppStore.setState({ currentUser: previousUser, isAuthenticated: previousAuth });
    send.mockRestore();
  };
  return { rootEl, input, send, alpha, done };
}

it('the Not sent note does not come back when the same words are typed again after a good send', async () => {
  const ui = await mount();
  try {
    ui.send.mockImplementationOnce(async (_room, text) => {
      await new Promise((r) => setTimeout(r, 0));
      for (const c of composers) if (c.refused(refusedLine(text))) break;
      throw new OwnLineRefusedError('Twitch refused it');
    });
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await vi.waitFor(() => expect(ui.rootEl.textContent).toContain('Not sent: you are sending messages too quickly'));
    expect(ui.input.value).toBe('hello');
    await pressEnter(ui.input);
    expect(ui.send).toHaveBeenCalledTimes(2);
    expect(ui.input.value).toBe('');
    await typeText(ui.input, 'hello');
    expect(ui.rootEl.textContent).not.toContain('Not sent:');
  } finally {
    ui.done();
  }
});

it('a line one room refuses stays in the box when the other room answers last', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    ui.send
      .mockRejectedValueOnce(new Error('Twitch refused it'))
      .mockRejectedValueOnce(new Error('Twitch refused it'));
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await vi.waitFor(() => expect(ui.input.value).toBe('hello'));

    let answerBeta!: () => void;
    ui.send
      .mockImplementationOnce(async (_room, text) => {
        for (const c of composers) if (c.refused(refusedLine(text))) break;
      })
      .mockImplementationOnce(() => new Promise<void>((resolve) => { answerBeta = resolve; }));
    await pressEnter(ui.input);
    expect(ui.send).toHaveBeenCalledTimes(4);
    await act(async () => {
      answerBeta();
      await Promise.allSettled(ui.send.mock.results.map((r) => r.value));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(ui.input.value).toBe('hello');
    expect(ui.rootEl.textContent).toContain('Not sent: you are sending messages too quickly');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});

const handBack = async (_room: unknown, text: string) => {
  for (const c of composers) if (c.refused(refusedLine(text))) break;
};

const roomsFrom = (send: { mock: { calls: unknown[][] } }, first: number) =>
  send.mock.calls.slice(first).map(([room]) => (room as { channel: string }).channel);

async function settle(send: { mock: { results: { value: unknown }[] } }) {
  await act(async () => {
    await Promise.allSettled(send.mock.results.map((r) => r.value));
    await new Promise((r) => setTimeout(r, 0));
  });
}

it('Send again goes only to the room that refused the last round', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    ui.send
      .mockRejectedValueOnce(new Error('Twitch refused it'))
      .mockRejectedValueOnce(new Error('Twitch refused it'));
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 0)).toEqual(['alpha', 'beta']);
    expect(ui.input.value).toBe('hello');

    ui.send.mockImplementationOnce(handBack).mockResolvedValueOnce(undefined);
    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 2)).toEqual(['alpha', 'beta']);
    expect(ui.input.value).toBe('hello');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});

it('a room handed back and a room that rejects are both in the next send', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    ui.send.mockImplementationOnce(handBack).mockRejectedValueOnce(new Error('Twitch refused it'));
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await settle(ui.send);
    expect(ui.input.value).toBe('hello');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 2)).toEqual(['alpha', 'beta']);
    expect(ui.input.value).toBe('');
  } finally {
    ui.done();
  }
});

function answerLater() {
  const answer: { post: () => void; refuse: () => void; promise: Promise<void> } = {
    post: () => {},
    refuse: () => {},
    promise: Promise.resolve(),
  };
  answer.promise = new Promise<void>((resolve, reject) => {
    answer.post = () => resolve();
    answer.refuse = () => reject(new Error('Twitch refused it'));
  });
  return answer;
}

async function refuseBothRooms(ui: Awaited<ReturnType<typeof mount>>) {
  ui.send
    .mockRejectedValueOnce(new Error('Twitch refused it'))
    .mockRejectedValueOnce(new Error('Twitch refused it'));
  await typeText(ui.input, 'hello');
  await pressEnter(ui.input);
  await settle(ui.send);
  expect(ui.input.value).toBe('hello');
}

it('an edit during Send again still narrows the next send to the room that refused', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    await refuseBothRooms(ui);
    const alpha = answerLater();
    const beta = answerLater();
    ui.send.mockReturnValueOnce(alpha.promise).mockReturnValueOnce(beta.promise);
    await pressEnter(ui.input);
    expect(roomsFrom(ui.send, 2)).toEqual(['alpha', 'beta']);
    await typeText(ui.input, 'hello there');
    beta.post();
    alpha.refuse();
    await settle(ui.send);
    expect(ui.input.value).toBe('hello there');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});

it('an edit before and during Send again still narrows the next send to the room that refused', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    await refuseBothRooms(ui);
    await typeText(ui.input, 'hello there');
    const alpha = answerLater();
    const beta = answerLater();
    ui.send.mockReturnValueOnce(alpha.promise).mockReturnValueOnce(beta.promise);
    await pressEnter(ui.input);
    expect(ui.send.mock.calls.slice(2)).toEqual([[expect.objectContaining({ channel: 'alpha' }), 'hello there'], [expect.objectContaining({ channel: 'beta' }), 'hello there']]);
    await typeText(ui.input, 'hello there again');
    beta.post();
    alpha.refuse();
    await settle(ui.send);
    expect(ui.input.value).toBe('hello there again');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});

it('a box cleared during Send again gets the line back with only the refusing room', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    await refuseBothRooms(ui);
    const alpha = answerLater();
    const beta = answerLater();
    ui.send.mockReturnValueOnce(alpha.promise).mockReturnValueOnce(beta.promise);
    await pressEnter(ui.input);
    await typeText(ui.input, '');
    beta.post();
    alpha.refuse();
    await settle(ui.send);
    expect(ui.input.value).toBe('hello');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});

it('a line handed back after a clean round goes only to that room next', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await settle(ui.send);
    expect(ui.input.value).toBe('');

    await act(async () => { await handBack(null, 'hello'); });
    expect(ui.input.value).toBe('hello');
    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 2)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});

it('a send that fails outright puts the words back with why', async () => {
  const ui = await mount();
  try {
    ui.send.mockRejectedValueOnce(new Error('Chat is not connected.'));
    await typeText(ui.input, 'are you there');
    await pressEnter(ui.input);
    expect(ui.input.value).toBe('are you there');
    expect(ui.rootEl.textContent).toContain('Not sent: Chat is not connected');
  } finally {
    ui.done();
  }
});

it('the Not sent note goes as soon as the restored words are edited', async () => {
  const ui = await mount();
  try {
    ui.send.mockImplementationOnce(async (_room, text) => {
      await new Promise((r) => setTimeout(r, 0));
      for (const c of composers) if (c.refused(refusedLine(text))) break;
      throw new OwnLineRefusedError('Twitch refused it');
    });
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await vi.waitFor(() => expect(ui.rootEl.textContent).toContain('Not sent:'));
    await typeText(ui.input, 'hello!');
    await typeText(ui.input, 'hello');
    expect(ui.rootEl.textContent).not.toContain('Not sent:');
  } finally {
    ui.done();
  }
});

async function mountWithYouTube() {
  const previous = usePlatformAccountStore.getState().youtube;
  usePlatformAccountStore.setState({ youtube: { ...previous, connected: true } });
  injected.mockClear();
  const ui = await mount([{ channel: 'yt', channelName: 'YT', provider: 'youtube' }]);
  const notes = () => injected.mock.calls
    .filter(([, message]) => String(message).startsWith('Your message was not sent'))
    .map(([key, message]) => [key, message]);
  return {
    ...ui,
    notes,
    done: () => {
      ui.done();
      usePlatformAccountStore.setState({ youtube: previous });
    },
  };
}

it('a YouTube refusal with the line back in the box leaves one note without the words', async () => {
  const ui = await mountWithYouTube();
  try {
    ui.send
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new outgoing.SourceSendRefused('youtube:yt', 'Chat is in members-only mode'));
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await settle(ui.send);
    expect(ui.input.value).toBe('hello');
    expect(ui.notes()).toEqual([['youtube:yt', 'Your message was not sent: Chat is in members-only mode.']]);
  } finally {
    ui.done();
  }
});

it('a YouTube refusal while a new line is typed leaves one note with the words', async () => {
  const ui = await mountWithYouTube();
  try {
    const youtube = answerLater();
    ui.send.mockResolvedValueOnce(undefined).mockReturnValueOnce(youtube.promise.catch(() => {
      throw new outgoing.SourceSendRefused('youtube:yt', 'Chat is in members-only mode');
    }));
    await typeText(ui.input, 'hello');
    await pressEnter(ui.input);
    await typeText(ui.input, 'something new');
    youtube.refuse();
    await settle(ui.send);
    expect(ui.input.value).toBe('something new');
    expect(ui.notes()).toEqual([['youtube:yt', 'Your message was not sent: Chat is in members-only mode. It said: hello']]);
  } finally {
    ui.done();
  }
});

const youtubeRefusal = (answer: ReturnType<typeof answerLater>) => answer.promise.catch(() => {
  throw new outgoing.SourceSendRefused('youtube:yt', 'Chat is in members-only mode');
});

async function flush() {
  await act(async () => {
    for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
}

async function sendTwoLines(ui: Awaited<ReturnType<typeof mountWithYouTube>>) {
  const answers = { hi: [answerLater(), answerLater()], yo: [answerLater(), answerLater()] };
  ui.send
    .mockReturnValueOnce(answers.hi[0].promise)
    .mockReturnValueOnce(youtubeRefusal(answers.hi[1]))
    .mockReturnValueOnce(answers.yo[0].promise)
    .mockReturnValueOnce(youtubeRefusal(answers.yo[1]));
  await typeText(ui.input, 'hi');
  await pressEnter(ui.input);
  await typeText(ui.input, 'yo');
  await pressEnter(ui.input);
  expect(roomsFrom(ui.send, 0)).toEqual(['alpha', 'yt', 'alpha']);
  expect(ui.input.value).toBe('');
  return answers;
}

it('two lines refused in YouTube in turn: the first comes back for YouTube, the second is kept in its note', async () => {
  const ui = await mountWithYouTube();
  try {
    const answers = await sendTwoLines(ui);
    answers.hi[0].post();
    answers.hi[1].refuse();
    await flush();
    expect(ui.input.value).toBe('hi');
    answers.yo[0].post();
    answers.yo[1].refuse();
    await settle(ui.send);
    expect(ui.input.value).toBe('hi');
    expect(ui.notes()).toEqual([
      ['youtube:yt', 'Your message was not sent: Chat is in members-only mode.'],
      ['youtube:yt', 'Your message was not sent: Chat is in members-only mode. It said: yo'],
    ]);

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['yt']);
  } finally {
    ui.done();
  }
});

it('a first line refused in one room keeps that room when the next line posts everywhere', async () => {
  const ui = await mountWithYouTube();
  try {
    const answers = await sendTwoLines(ui);
    answers.hi[0].refuse();
    answers.hi[1].post();
    await flush();
    expect(ui.input.value).toBe('hi');
    answers.yo[0].post();
    answers.yo[1].post();
    await settle(ui.send);
    expect(ui.input.value).toBe('hi');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});

it('a later line refused elsewhere does not move the rooms of an earlier line being edited', async () => {
  const ui = await mountWithYouTube();
  try {
    const answers = await sendTwoLines(ui);
    answers.hi[0].post();
    answers.hi[1].refuse();
    await flush();
    expect(ui.input.value).toBe('hi');
    await typeText(ui.input, 'hi!');
    answers.yo[0].refuse();
    answers.yo[1].post();
    await settle(ui.send);
    expect(ui.input.value).toBe('hi!');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['yt']);
  } finally {
    ui.done();
  }
});

it('an older line handed back during a newer send keeps its own room after an edit', async () => {
  const ui = await mount([{ channel: 'beta', channelName: 'Beta' }]);
  try {
    await typeText(ui.input, 'old');
    await pressEnter(ui.input);
    await settle(ui.send);
    expect(ui.input.value).toBe('');

    const alpha = answerLater();
    const beta = answerLater();
    ui.send.mockReturnValueOnce(alpha.promise).mockReturnValueOnce(beta.promise);
    await typeText(ui.input, 'new');
    await pressEnter(ui.input);
    expect(roomsFrom(ui.send, 2)).toEqual(['alpha', 'beta']);
    await act(async () => { await handBack(null, 'old'); });
    expect(ui.input.value).toBe('old');
    await typeText(ui.input, 'old!');
    alpha.post();
    beta.refuse();
    await settle(ui.send);
    expect(ui.input.value).toBe('old!');

    await pressEnter(ui.input);
    await settle(ui.send);
    expect(roomsFrom(ui.send, 4)).toEqual(['alpha']);
  } finally {
    ui.done();
  }
});
