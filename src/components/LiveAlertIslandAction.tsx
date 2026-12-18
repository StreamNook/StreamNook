// A go-live row's "Turn off alerts" in the notification centre.
//
// Mounted quiet: it asks Rust nothing until the pointer or keyboard focus
// reaches it, so a long list of rows costs no calls. It is one button the whole
// time, so waking never drops keyboard focus or the pointer's tooltip.

import { useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { Tooltip } from './ui/Tooltip';
import { useLiveAlert } from '../hooks/useLiveAlert';
import { setLiveAlert } from '../utils/liveAlerts';
import { Logger } from '../utils/logger';
import { useT } from '../i18n';
import type { LiveNotificationData } from '../types';

// The row's other actions' level (60%): quieter than the row's text, still
// well over the 3:1 a control needs.
const BUTTON = 'text-white/60 hover:text-white transition-all p-0.5';

export function LiveAlertIslandAction({ data }: { data: LiveNotificationData }) {
  const t = useT();
  const [awake, setAwake] = useState(false);
  const channels = data.channels ?? [];
  const [first, ...rest] = channels;
  const { on, busy, setOn } = useLiveAlert(
    { provider: first?.provider ?? '', userId: first?.user_id ?? '', userLogin: first?.user_login ?? '' },
    awake,
  );
  if (data.is_test || !first) return null;
  const name = data.streamer_name;
  const known = awake && on !== null;
  const label = !known
    ? t('live-alert-island-action-label', { name })
    : on
      ? t('live-alert-island-action-turn-off', { name })
      : t('live-alert-island-action-turn-on', { name });
  const wake = () => setAwake(true);
  // aria-disabled, never disabled: a disabled button would drop the focus
  // that just woke it while its state is still being read.
  const unavailable = awake && (busy || !known);
  return (
    <Tooltip content={label} side="top">
      <button
        type="button"
        aria-label={label}
        aria-pressed={known ? on : undefined}
        aria-disabled={unavailable || undefined}
        onMouseEnter={wake}
        onFocus={wake}
        onClick={(e) => {
          e.stopPropagation();
          if (!awake) {
            wake();
            return;
          }
          if (!known || busy) return;
          const next = !on;
          setOn(next);
          for (const c of rest) {
            setLiveAlert({ provider: c.provider, userId: c.user_id, userLogin: c.user_login }, next).catch((err) =>
              Logger.warn('[LiveAlertIslandAction] change failed:', err),
            );
          }
        }}
        className={BUTTON}
        data-keeps-player-fullscreen
      >
        {known && on === false ? <BellOff size={14} /> : <Bell size={14} />}
      </button>
    </Tooltip>
  );
}
