import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../nativeBridge', () => ({ setPipMuted: vi.fn() }));

import { setPipMuted } from '../nativeBridge';
import { holdLiveAudio, liveVideoMuted, setLiveVideo, toggleLiveMute } from './liveVideo';

/** A stand-in <video>: an event target with a `muted` flag that announces
 *  changes the way the element does. */
function fakeVideo(startMuted = false) {
  const el = new EventTarget() as EventTarget & { muted: boolean };
  let value = startMuted;
  Object.defineProperty(el, 'muted', {
    get: () => value,
    set: (next: boolean) => {
      value = next;
      el.dispatchEvent(new Event('volumechange'));
    },
  });
  return el;
}

function attach(el: ReturnType<typeof fakeVideo>) {
  setLiveVideo(el as unknown as HTMLVideoElement);
}

describe('live video mute', () => {
  afterEach(() => {
    setLiveVideo(null);
    vi.mocked(setPipMuted).mockClear();
  });

  it('toggles the element and keeps the PiP action in step', () => {
    attach(fakeVideo());
    expect(toggleLiveMute()).toBe(true);
    expect(liveVideoMuted()).toBe(true);
    expect(setPipMuted).toHaveBeenLastCalledWith(true);
    expect(toggleLiveMute()).toBe(false);
    expect(liveVideoMuted()).toBe(false);
    expect(setPipMuted).toHaveBeenLastCalledWith(false);
  });

  it('follows a mute made by anything else (a clip ducking it)', () => {
    const el = fakeVideo();
    attach(el);
    el.muted = true;
    expect(liveVideoMuted()).toBe(true);
  });

  it('reads an element that arrives already muted', () => {
    attach(fakeVideo(true));
    expect(liveVideoMuted()).toBe(true);
  });

  it('does nothing without a live element', () => {
    expect(toggleLiveMute()).toBeNull();
    expect(setPipMuted).not.toHaveBeenCalled();
  });

  it('stops following an element once it is detached', () => {
    const el = fakeVideo();
    attach(el);
    setLiveVideo(null);
    el.muted = true;
    expect(liveVideoMuted()).toBe(false);
  });
});

describe('a clip holding the live audio', () => {
  afterEach(() => setLiveVideo(null));

  it('two holds release in either order and the stream comes back as it was', () => {
    for (const order of [
      [0, 1],
      [1, 0],
    ]) {
      const el = fakeVideo(false);
      attach(el);
      const holds = [holdLiveAudio(), holdLiveAudio()];
      expect(el.muted).toBe(true);
      holds[order[0]]();
      expect(el.muted, 'still held by the other').toBe(true);
      holds[order[1]]();
      expect(el.muted).toBe(false);
      setLiveVideo(null);
    }
  });

  it('a viewer already watching muted stays muted', () => {
    const el = fakeVideo(true);
    attach(el);
    holdLiveAudio()();
    expect(el.muted).toBe(true);
  });

  it('a player rebuilt while held starts quiet and gets the sound back on release', () => {
    attach(fakeVideo(false));
    const release = holdLiveAudio();
    const rebuilt = fakeVideo(false);
    attach(rebuilt);
    expect(rebuilt.muted).toBe(true);
    release();
    expect(rebuilt.muted).toBe(false);
  });

  it('a mute press while held decides what comes back, and the stream stays quiet meanwhile', () => {
    const el = fakeVideo(false);
    attach(el);
    const release = holdLiveAudio();
    expect(toggleLiveMute()).toBe(true);
    expect(el.muted).toBe(true);
    release();
    expect(el.muted).toBe(true);
  });

  it('a release called twice counts once', () => {
    const el = fakeVideo(false);
    attach(el);
    const a = holdLiveAudio();
    const b = holdLiveAudio();
    a();
    a();
    expect(el.muted).toBe(true);
    b();
    expect(el.muted).toBe(false);
  });
});
