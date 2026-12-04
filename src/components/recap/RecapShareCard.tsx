// The share card, drawn last in every story. It shows Twitch's own share
// image when the story has one, else a summary drawn here, and one button per
// share action the shell offers. A result shows in place on the pressed
// button for 1.5 s (D17): toasts would draw under the story. The emote line
// shows once Twitch granted the Recap emote, from the answer or the
// `recap-emote-granted` event the story passes in.
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AlertCircle, Check } from 'lucide-react';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import type { RecapStory, ShareAction, ShareImage, ShareOutcome } from '../../types/recap';
import { Picture } from './RecapCards';
import { cardOf, sentenceFrom, shareResultText, TWITCH_PURPLE } from './recapStoryLogic';

/** How long a share result stays on its button. */
export const SHARE_RESULT_MS = 1500;

const SHARE_LABELS: Record<ShareAction, string> = {
  copy: 'Copy image',
  save: 'Save image',
  share: 'Share',
  link: 'Copy link',
};

type ButtonState = { kind: 'busy' } | { kind: 'done'; text: string } | { kind: 'error'; text: string };

export interface RecapShareCardProps {
  story: RecapStory;
  /** The actions this shell offers, the first one filled. */
  actions: readonly ShareAction[];
  emoteGranted: boolean;
  /** Twitch's share image failed to load: the story refreshes once. */
  onMediaError: () => void;
}

export function RecapShareCard({ story, actions, emoteGranted, onMediaError }: RecapShareCardProps) {
  const twitchUrl = story.share.twitch_images[0]?.url ?? null;
  // The URL of Twitch's image that failed to load here. While it is the one on
  // offer, the summary shows and a share sends our picture, so a press never
  // fetches an image this window could not load (a refreshed URL tries again).
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const preview = twitchUrl !== null && twitchUrl !== failedUrl ? twitchUrl : null;
  const image: ShareImage = preview !== null ? 'twitch' : 'ours';
  const [states, setStates] = useState<Partial<Record<ShareAction, ButtonState>>>({});
  const timers = useRef(new Map<ShareAction, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const t of map.values()) clearTimeout(t);
      map.clear();
    };
  }, []);

  const show = (action: ShareAction, state: ButtonState) => {
    setStates((s) => ({ ...s, [action]: state }));
    const map = timers.current;
    clearTimeout(map.get(action));
    map.set(
      action,
      setTimeout(() => {
        map.delete(action);
        setStates((s) => {
          const next = { ...s };
          delete next[action];
          return next;
        });
      }, SHARE_RESULT_MS),
    );
  };

  const press = (action: ShareAction) => {
    if (states[action]?.kind === 'busy') return;
    clearTimeout(timers.current.get(action));
    setStates((s) => ({ ...s, [action]: { kind: 'busy' } }));
    invoke<ShareOutcome>('recap_share', { year: story.year, image, action })
      .then((outcome) => show(action, { kind: 'done', text: shareResultText(outcome.result) }))
      .catch((err: unknown) => show(action, { kind: 'error', text: sentenceFrom(err) }));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <h2 className="text-balance text-[clamp(20px,6.4cqw,28px)] font-bold leading-tight text-textPrimary">
        Share your {story.year} Recap
      </h2>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {preview ? (
          <SharePreview
            key={preview}
            url={preview}
            story={story}
            onError={() => {
              setFailedUrl(preview);
              onMediaError();
            }}
          />
        ) : (
          <SummaryPoster story={story} />
        )}
      </div>
      {emoteGranted && (
        <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-textPrimary">
          <Check size={15} className="text-success" aria-hidden />
          Recap emote unlocked
        </p>
      )}
      <div className="flex flex-col gap-2">
        {actions.map((action, i) => (
          <ShareButton key={action} action={action} primary={i === 0} state={states[action]} onPress={press} />
        ))}
      </div>
    </div>
  );
}

function ShareButton({
  action,
  primary,
  state,
  onPress,
}: {
  action: ShareAction;
  primary: boolean;
  state: ButtonState | undefined;
  onPress: (action: ShareAction) => void;
}) {
  const label = state && state.kind !== 'busy' ? state.text : SHARE_LABELS[action];
  return (
    <button
      type="button"
      data-share-action={action}
      aria-busy={state?.kind === 'busy'}
      onClick={() => onPress(action)}
      className={`${primary ? ACCENT_BUTTON : `${GLAZE_PILL} text-[13.5px]`} flex min-h-[40px] w-full items-center justify-center gap-2 px-4 py-2 text-balance`}
      style={primary ? ACCENT_FILL : undefined}
    >
      {state?.kind === 'busy' && (
        <span aria-hidden className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {state?.kind === 'done' && <Check size={16} className="shrink-0" aria-hidden />}
      {state?.kind === 'error' && <AlertCircle size={16} className="shrink-0" aria-hidden />}
      <span>{label}</span>
    </button>
  );
}

/** Twitch's own share image; the card swaps in the summary if it fails. */
function SharePreview({ url, story, onError }: { url: string; story: RecapStory; onError: () => void }) {
  return (
    <img
      src={url}
      alt={`${story.name}'s ${story.year} Twitch Recap`}
      draggable={false}
      className="max-h-full max-w-full rounded-xl object-contain"
      onError={onError}
    />
  );
}

/** The summary drawn here when Twitch has no share image of its own. */
function SummaryPoster({ story }: { story: RecapStory }) {
  const intro = cardOf(story, 'intro');
  const channels = cardOf(story, 'channels');
  return (
    <div className="glaze-inset flex aspect-[9/16] h-full max-h-full max-w-full flex-col gap-3 overflow-hidden rounded-xl bg-white/[0.06] p-4">
      <div className="flex items-center gap-2">
        <span aria-hidden style={{ color: TWITCH_PURPLE }}>
          <TwitchGlyph size={18} />
        </span>
        <span className="text-sm font-bold tabular-nums text-textPrimary">Recap {story.year}</span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Picture url={story.avatar_url} className="h-8 w-8 shrink-0 rounded-full" />
        <span className="truncate text-sm font-semibold text-textPrimary">{story.name}</span>
      </div>
      {intro && (
        <p className="break-words text-2xl font-extrabold leading-tight tabular-nums text-textPrimary">{intro.hours_text}</p>
      )}
      {channels && channels.channels.length > 0 && (
        <ol className="flex min-w-0 flex-col gap-1 text-xs text-textSecondary">
          {channels.channels.slice(0, 3).map((c, i) => (
            <li key={c.login} className="truncate">
              {i + 1}. {c.name}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
