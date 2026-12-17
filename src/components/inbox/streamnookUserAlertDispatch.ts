// Cross-channel StreamNook-user alert dispatch for Desktop, MultiChat, and Android.
// Routes to island preview / toast / sound without touching the @mentions inbox.
// Toast + Sound shows the toast alone, with no island preview.
import { createElement, type ReactNode } from 'react';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type { StreamnookUserAlert } from '../../types';
import type { SoundRef } from '../../utils/notificationSound';
import { toStreamnookIslandItem, type StreamnookUserAlertItem } from './islandHistory';
import { StreamnookAlertToast } from './StreamnookAlertToast';
import { streamnookAlertSnippet } from './streamnookAlertSnippet';
import { t as translate, type TranslateFn } from '../../i18n';

export const STREAMNOOK_USER_ALERT_EVENT = 'streamnook-user-alert';

export function listenWindowStreamnookUserAlert(
  handler: (alert: StreamnookUserAlert) => void,
): Promise<() => void> {
  return getCurrentWebviewWindow().listen<StreamnookUserAlert>(
    STREAMNOOK_USER_ALERT_EVENT,
    (event) => handler(event.payload),
  );
}

export function formatStreamnookPreviewHeadline(alert: StreamnookUserAlert, t: TranslateFn): string {
  const sender = alert.display_name || alert.user_id;
  const channel = alert.channel || alert.room;
  return t('streamnook-user-alert-dispatch-headline', { name: sender, channel });
}

export function formatStreamnookAlertText(alert: StreamnookUserAlert, t: TranslateFn): string {
  const headline = formatStreamnookPreviewHeadline(alert, t);
  const snippet = streamnookAlertSnippet(alert);
  return snippet ? `${headline}: ${snippet}` : headline;
}

export type StreamnookAlertToastFn = (
  message: string | ReactNode,
  type: 'info',
  action: { label: string; onClick: () => void },
  options: { skipIsland: true; alwaysShow: true },
) => void;

export function dispatchStreamnookUserAlert(params: {
  alert: StreamnookUserAlert;
  showPreviewOf: (item: StreamnookUserAlertItem) => void;
  addToast: StreamnookAlertToastFn;
  playSound: (soundId: SoundRef | undefined | null, volume?: number | null) => void;
  soundVolume?: number | null;
  jumpToStreamnookAlert: (alert: StreamnookUserAlert) => void;
}): void {
  const { alert, showPreviewOf, addToast, playSound, soundVolume, jumpToStreamnookAlert } = params;
  if (!alert?.id || !alert?.open_key) return;

  if (alert.mode === 'island') {
    showPreviewOf(toStreamnookIslandItem(alert));
    return;
  }

  if (alert.mode === 'toast') {
    addToast(
      createElement(StreamnookAlertToast, { alert }),
      'info',
      { label: translate('streamnook-user-alert-dispatch-view'), onClick: () => jumpToStreamnookAlert(alert) },
      { skipIsland: true, alwaysShow: true },
    );
    return;
  }

  if (alert.mode === 'sound') {
    addToast(
      createElement(StreamnookAlertToast, { alert }),
      'info',
      { label: translate('streamnook-user-alert-dispatch-view'), onClick: () => jumpToStreamnookAlert(alert) },
      { skipIsland: true, alwaysShow: true },
    );
    if (!alert.silent) {
      playSound('soft', soundVolume);
    }
  }
}

export function jumpMobileStreamnookAlert(
  alert: StreamnookUserAlert,
  deps: {
    isWatching: boolean;
    tabs: Array<{ channel: string }>;
    setActiveTab: (channel: string) => void;
    startStream: (openKey: string) => void;
  },
): void {
  const roomLower = alert.room.toLowerCase();
  if (deps.isWatching) {
    const open = deps.tabs.find((t) => t.channel.toLowerCase() === roomLower);
    if (open) {
      deps.setActiveTab(open.channel);
      return;
    }
  }
  deps.startStream(alert.open_key);
}

export function dispatchMobileStreamnookUserAlert(params: {
  alert: StreamnookUserAlert;
  isVisible: boolean;
  inPip: boolean;
  addToast: StreamnookAlertToastFn;
  playSound: (soundId: SoundRef | undefined | null, volume?: number | null) => void;
  soundVolume?: number | null;
  jumpMobileChannel: (alert: StreamnookUserAlert) => void;
}): void {
  const { alert, isVisible, inPip, addToast, playSound, soundVolume, jumpMobileChannel } = params;
  if (!isVisible || inPip) return;
  if (!alert?.id || !alert?.open_key) return;
  if (alert.mode !== 'island' && alert.mode !== 'toast' && alert.mode !== 'sound') return;

  addToast(
    formatStreamnookAlertText(alert, translate),
    'info',
    { label: translate('streamnook-user-alert-dispatch-view'), onClick: () => jumpMobileChannel(alert) },
    { skipIsland: true, alwaysShow: true },
  );
  if (!alert.silent) {
    playSound('soft', soundVolume);
  }
}
