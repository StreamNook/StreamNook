// The quiet line under one of your own chat lines while Twitch has not simply
// taken it: still on its way, unanswered long enough that it may not have
// posted (Restore puts it back in the chat box), or refused with why (Resend
// sends it again through the normal send, Put in box hands it back). A line
// a moderator turned down offers Put in box only.
import { memo, useState } from 'react';
import { WarningCircle } from 'phosphor-react';
import { useT } from '../../i18n';
import type { OwnSendState } from '../../services/twitchChat';
import { putOwnLineInBox, resendOwnLine } from '../../stores/chatConnectionStore';

interface OwnSendRowProps {
  rowId: string;
  own: OwnSendState;
}

function OwnSendRow({ rowId, own }: OwnSendRowProps) {
  const t = useT();
  const [busy, setBusy] = useState(false);

  if (own.state === 'sending') {
    return (
      <div className="px-3 pb-1 text-[11px] leading-snug text-textMuted" aria-live="polite">
        {t('own-send-row-sending')}
      </div>
    );
  }

  if (own.state === 'held') {
    return (
      <div className="px-3 pb-1 text-[11px] leading-snug text-textMuted" role="status">
        {t('own-send-row-held')}
      </div>
    );
  }

  const resend = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await resendOwnLine(own.channel, rowId);
    } finally {
      setBusy(false);
    }
  };

  const refused = own.state === 'refused';
  return (
    <div className="flex items-center gap-1.5 px-3 pb-1 text-[12px] leading-snug" role="status">
      <WarningCircle size={12} weight="fill" className="shrink-0 text-warning" aria-hidden />
      <span className="min-w-0 flex-1 text-textSecondary">
        {refused
          ? t('own-send-row-not-sent', { reason: own.reason || t('own-send-row-not-posted') })
          : t('own-send-row-may-not-have-posted')}
      </span>
      {refused && !own.putOnly && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void resend()}
          className="shrink-0 px-1 font-semibold text-accent hover:opacity-80 disabled:opacity-50"
        >
          {t('own-send-row-resend')}
        </button>
      )}
      <button
        type="button"
        onClick={() => putOwnLineInBox(own.channel, rowId)}
        className="shrink-0 px-1 text-textMuted hover:text-textPrimary"
      >
        {refused ? t('own-send-row-put-in-box') : t('own-send-row-restore')}
      </button>
    </div>
  );
}

export default memo(OwnSendRow);
