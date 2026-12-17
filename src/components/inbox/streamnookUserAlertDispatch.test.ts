// Unit tests for cross-channel StreamNook-user alert dispatch across Desktop
// (Dynamic Island, Toast, Toast + Sound) and Android (foreground banner, PiP
// and hidden suppression, synced island-to-banner mapping, direct channel jump).
import { describe, expect, it, vi } from 'vitest';
import type { StreamnookUserAlert } from '../../types';
import {
  dispatchMobileStreamnookUserAlert,
  dispatchStreamnookUserAlert,
  formatStreamnookAlertText,
  formatStreamnookPreviewHeadline,
  jumpMobileStreamnookAlert,
} from './streamnookUserAlertDispatch';
import { StreamnookAlertToast } from './StreamnookAlertToast';
import { t } from '../../i18n';

function makeAlert(patch: Partial<StreamnookUserAlert> = {}): StreamnookUserAlert {
  return {
    id: 'msg-1',
    room: 'symfuhny',
    open_key: 'symfuhny',
    watch_url: 'https://twitch.tv/symfuhny',
    provider: 'twitch',
    channel: 'symfuhny',
    user_id: '101',
    display_name: 'BobTheBuilder',
    member_number: 1,
    tier: 'ethereal',
    body: 'yo check this out',
    mode: 'toast',
    silent: true,
    arrival_at_ms: 1760000000000,
    ...patch,
  };
}

describe('streamnookUserAlertDispatch', () => {
  it('formats headline and truncates long alert bodies past 80 characters', () => {
    const alert = makeAlert();
    expect(formatStreamnookPreviewHeadline(alert, t)).toBe('BobTheBuilder in #symfuhny');
    expect(formatStreamnookAlertText(alert, t)).toBe('BobTheBuilder in #symfuhny: yo check this out');

    const longBody = 'a'.repeat(100);
    const truncated = formatStreamnookAlertText(makeAlert({ body: longBody }), t);
    expect(truncated).toBe(`BobTheBuilder in #symfuhny: ${'a'.repeat(80)}...`);
  });

  it('dispatches island mode to Dynamic Island preview only, without toast or sound', () => {
    const showPreviewOf = vi.fn();
    const addToast = vi.fn();
    const playSound = vi.fn();
    const jump = vi.fn();

    dispatchStreamnookUserAlert({
      alert: makeAlert({ mode: 'island', silent: true }),
      showPreviewOf,
      addToast,
      playSound,
      soundVolume: 80,
      jumpToStreamnookAlert: jump,
    });

    expect(showPreviewOf).toHaveBeenCalledTimes(1);
    expect(showPreviewOf.mock.calls[0][0].type).toBe('streamnook_user');
    expect(addToast).not.toHaveBeenCalled();
    expect(playSound).not.toHaveBeenCalled();
  });

  it('dispatches toast mode with skipIsland and alwaysShow and direct channel jump action', () => {
    const showPreviewOf = vi.fn();
    const addToast = vi.fn();
    const playSound = vi.fn();
    const jump = vi.fn();
    const alert = makeAlert({ mode: 'toast', silent: true });

    dispatchStreamnookUserAlert({
      alert,
      showPreviewOf,
      addToast,
      playSound,
      soundVolume: 75,
      jumpToStreamnookAlert: jump,
    });

    expect(showPreviewOf).not.toHaveBeenCalled();
    expect(playSound).not.toHaveBeenCalled();
    expect(addToast).toHaveBeenCalledTimes(1);
    const [content, kind, action, options] = addToast.mock.calls[0];
    expect(content.type).toBe(StreamnookAlertToast);
    expect(content.props.alert).toBe(alert);
    expect(kind).toBe('info');
    expect(options).toEqual({ skipIsland: true, alwaysShow: true });
    expect(action.label).toBe('View');
    action.onClick();
    expect(jump).toHaveBeenCalledWith(alert);
  });

  it('dispatches sound mode to the alwaysShow toast alone, with no island preview, and plays the soft tone only when not silent', () => {
    const showPreviewOf = vi.fn();
    const addToast = vi.fn();
    const playSound = vi.fn();
    const jump = vi.fn();

    dispatchStreamnookUserAlert({
      alert: makeAlert({ mode: 'sound', silent: false }),
      showPreviewOf,
      addToast,
      playSound,
      soundVolume: 65,
      jumpToStreamnookAlert: jump,
    });

    expect(showPreviewOf).not.toHaveBeenCalled();
    expect(addToast).toHaveBeenCalledTimes(1);
    expect(addToast.mock.calls[0][3]).toEqual({ skipIsland: true, alwaysShow: true });
    expect(playSound).toHaveBeenCalledWith('soft', 65);

    playSound.mockClear();
    dispatchStreamnookUserAlert({
      alert: makeAlert({ mode: 'sound', silent: true }),
      showPreviewOf,
      addToast,
      playSound,
      soundVolume: 65,
      jumpToStreamnookAlert: jump,
    });
    expect(playSound).not.toHaveBeenCalled();
  });

  it('gates mobile dispatch on foreground non-PiP, maps synced island to silent banner, and jumps cleanly', () => {
    const addToast = vi.fn();
    const playSound = vi.fn();
    const jump = vi.fn();

    dispatchMobileStreamnookUserAlert({
      alert: makeAlert({ mode: 'sound', silent: false }),
      isVisible: false,
      inPip: false,
      addToast,
      playSound,
      soundVolume: 70,
      jumpMobileChannel: jump,
    });
    expect(addToast).not.toHaveBeenCalled();
    expect(playSound).not.toHaveBeenCalled();

    dispatchMobileStreamnookUserAlert({
      alert: makeAlert({ mode: 'sound', silent: false }),
      isVisible: true,
      inPip: true,
      addToast,
      playSound,
      soundVolume: 70,
      jumpMobileChannel: jump,
    });
    expect(addToast).not.toHaveBeenCalled();
    expect(playSound).not.toHaveBeenCalled();

    dispatchMobileStreamnookUserAlert({
      alert: makeAlert({ mode: 'island', silent: true }),
      isVisible: true,
      inPip: false,
      addToast,
      playSound,
      soundVolume: 70,
      jumpMobileChannel: jump,
    });
    expect(addToast).toHaveBeenCalledTimes(1);
    expect(addToast.mock.calls[0][3]).toEqual({ skipIsland: true, alwaysShow: true });
    expect(playSound).not.toHaveBeenCalled();

    dispatchMobileStreamnookUserAlert({
      alert: makeAlert({ mode: 'sound', silent: false }),
      isVisible: true,
      inPip: false,
      addToast,
      playSound,
      soundVolume: 70,
      jumpMobileChannel: jump,
    });
    expect(playSound).toHaveBeenCalledWith('soft', 70);

    const setActiveTab = vi.fn();
    const startStream = vi.fn();
    jumpMobileStreamnookAlert(makeAlert({ room: 'kick:xqc', open_key: 'kick:xqc' }), {
      isWatching: true,
      tabs: [{ channel: 'kick:xqc' }],
      setActiveTab,
      startStream,
    });
    expect(setActiveTab).toHaveBeenCalledWith('kick:xqc');
    expect(startStream).not.toHaveBeenCalled();

    setActiveTab.mockClear();
    jumpMobileStreamnookAlert(
      makeAlert({ room: 'youtube:abcdef123', open_key: 'youtube:AbCdEf123' }),
      {
        isWatching: false,
        tabs: [{ channel: 'youtube:abcdef123' }],
        setActiveTab,
        startStream,
      },
    );
    expect(setActiveTab).not.toHaveBeenCalled();
    expect(startStream).toHaveBeenCalledWith('youtube:AbCdEf123');
  });
});
