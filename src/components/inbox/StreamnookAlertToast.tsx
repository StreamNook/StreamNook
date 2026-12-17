import type { StreamnookUserAlert } from '../../types';
import streamNookLogo from '../../assets/streamnook-logo-128.webp';
import { isThemeDark } from '../../themes';
import { streamnookTierColor, streamnookTierKey } from '../../utils/streamnookTierHighlight';
import { streamnookAlertSnippet } from './streamnookAlertSnippet';
import { Rich } from '../../i18n/Rich';

/** The toast for a StreamNook member's message: their tier badge, "Name in
 *  #channel" on the first line and what they said under it. */
export function StreamnookAlertToast({ alert }: { alert: StreamnookUserAlert }) {
  const tier = streamnookTierKey(alert.tier);
  const ring = tier ? streamnookTierColor(tier, isThemeDark()) : null;
  const snippet = streamnookAlertSnippet(alert);
  return (
    <div className="flex items-start gap-2.5" data-streamnook-alert-toast="">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface"
        style={ring ? { boxShadow: `inset 0 0 0 2px ${ring}` } : undefined}
        data-tier={tier ?? undefined}
      >
        <img src={streamNookLogo} alt="" className="h-5 w-5 object-contain" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm leading-5 font-normal text-textSecondary">
          <Rich
            id="streamnook-alert-toast-headline"
            args={{ name: alert.display_name || alert.user_id, channel: alert.channel || alert.room }}
            tags={{ name: (c) => <span className="font-semibold text-textPrimary">{c}</span> }}
          />
        </div>
        {snippet && <div className="mt-0.5 break-words text-[13px] font-normal leading-[18px] text-textSecondary text-pretty">{snippet}</div>}
      </div>
    </div>
  );
}
