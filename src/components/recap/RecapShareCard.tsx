// The share card, drawn last in every story. It shows the picture a share
// sends: Twitch's own share image when the story has one, else the PNG Rust
// draws and keeps for the year (`recap_share_preview`, the very bytes Copy,
// Save and Share send), and one button per share action the shell offers. A result shows in place on the pressed
// button for 1.5 s (D17): toasts would draw under the story. The emote line
// shows once Twitch granted the Recap emote, from the answer or the
// `recap-emote-granted` event the story passes in.
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AlertCircle, Check } from 'lucide-react';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import type { RecapSharePreview, RecapStory, ShareAction, ShareImage, ShareOutcome } from '../../types/recap';
import { sentenceFrom, shareResultText } from './recapStoryLogic';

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
  // offer, our picture shows and a share sends it, so a press never fetches an
  // image this window could not load (a refreshed URL tries again).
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
          <OurPicture story={story} />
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

const PICTURE_CLASS = 'max-h-full max-w-full rounded-xl object-contain';
const pictureAlt = (story: RecapStory) => `${story.name}'s ${story.year} Twitch Recap`;

/** Twitch's own share image; the card swaps in ours if it fails. */
function SharePreview({ url, story, onError }: { url: string; story: RecapStory; onError: () => void }) {
  return (
    <img
      src={url}
      alt={pictureAlt(story)}
      draggable={false}
      data-recap-share-preview="twitch"
      className={PICTURE_CLASS}
      onError={onError}
    />
  );
}

type Drawn = { kind: 'ready'; url: string } | { kind: 'failed'; text: string };

/** Our picture as Rust drew it: the PNG a share of ours sends, byte for byte.
 *  Held per story, so a refreshed story shows its own picture, never the last. */
function OurPicture({ story }: { story: RecapStory }) {
  const [drawn, setDrawn] = useState<{ story: RecapStory; result: Drawn } | null>(null);
  useEffect(() => {
    let live = true;
    const land = (result: Drawn) => {
      if (live) setDrawn({ story, result });
    };
    invoke<RecapSharePreview>('recap_share_preview', { year: story.year })
      .then((p) =>
        land(typeof p?.data_url === 'string' ? { kind: 'ready', url: p.data_url } : { kind: 'failed', text: sentenceFrom(null) }),
      )
      .catch((err: unknown) => land({ kind: 'failed', text: sentenceFrom(err) }));
    return () => {
      live = false;
    };
  }, [story]);

  const result = drawn?.story === story ? drawn.result : null;
  if (result?.kind === 'ready') {
    return <img src={result.url} alt={pictureAlt(story)} draggable={false} data-recap-share-preview="ours" className={PICTURE_CLASS} />;
  }
  // Drawing (the buttons' spinner) or failed (Rust's sentence; a share draws again).
  return (
    <div
      data-recap-share-preview={result ? 'failed' : 'drawing'}
      aria-busy={result === null}
      className="glaze-inset flex aspect-[9/16] h-full max-h-full max-w-full items-center justify-center overflow-hidden rounded-xl bg-white/[0.06] p-4"
    >
      {result ? (
        <p className="text-balance text-center text-sm text-textSecondary">{result.text}</p>
      ) : (
        <span aria-hidden className="h-5 w-5 animate-spin rounded-full border-2 border-textSecondary border-t-transparent" />
      )}
    </div>
  );
}
