// The share card, drawn last in every story. With StreamNook's part it offers
// three pictures to pick from: Twitch's Recap, StreamNook's own, and the two
// together. It shows the picture a share sends: for Twitch's Recap, Twitch's
// own share image when the story has one, else the PNG Rust draws and keeps
// for the year; StreamNook's and the two together are always Rust's
// (`recap_share_preview`, the very bytes Copy, Save and Share send). One
// button per share action the shell offers. A result shows in place on the
// pressed button for 1.5 s (D17): toasts would draw under the story. The emote
// line shows once Twitch granted the Recap emote, from the answer or the
// `recap-emote-granted` event the story passes in.
import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { AlertCircle, Check, ExternalLink } from 'lucide-react';
import { ACCENT_BUTTON, ACCENT_FILL, GLAZE_PILL } from '../ui/glazeButtons';
import { TwitchGlyph } from '../ui/TwitchGlyph';
import { openExternal } from '../../utils/openExternal';
import type { RecapSharePreview, RecapStory, ShareAction, ShareImage, ShareOutcome } from '../../types/recap';
import { StreamNookMark } from './RecapCards';
import { sentenceFrom, shareResultText, sharePicks, TWITCH_PURPLE, type SharePick } from './recapStoryLogic';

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
  const reported = useRef(new Set<string>());
  const picks = sharePicks(story);
  const [picked, setPicked] = useState<SharePick>('twitch');
  const pick = picks.includes(picked) ? picked : 'twitch';
  // Twitch's own image while it loads here; ours stands in for it otherwise.
  const twitchShown = twitchUrl !== null && twitchUrl !== failedUrl ? twitchUrl : null;
  const imageOf = (p: SharePick): ShareImage => (p !== 'twitch' ? p : twitchShown !== null ? 'twitch' : 'ours');
  const image = imageOf(pick);
  // Every picture on offer is drawn at once: the choices show them small.
  const ours = useOurPictures(
    story,
    picks.map(imageOf).filter((i): i is OurImage => i !== 'twitch'),
  );
  const twitchFailed = (url: string) => {
    if (reported.current.has(url)) return;
    reported.current.add(url);
    setFailedUrl(url);
    onMediaError();
  };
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
      {picks.length > 1 && (
        <div role="radiogroup" aria-label="Picture to share" className="grid shrink-0 grid-cols-3 gap-2">
          {picks.map((p) => {
            const of = imageOf(p);
            return (
              <PictureChoice
                key={p}
                pick={p}
                year={story.year}
                on={p === pick}
                onPick={setPicked}
                src={of === 'twitch' ? twitchShown : ours[of]?.kind === 'ready' ? ours[of].url : null}
                failed={of !== 'twitch' && ours[of]?.kind === 'failed'}
                onError={of === 'twitch' && twitchShown !== null ? () => twitchFailed(twitchShown) : undefined}
              />
            );
          })}
        </div>
      )}
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {image === 'twitch' && twitchShown !== null ? (
          <SharePreview key={twitchShown} url={twitchShown} story={story} onError={() => twitchFailed(twitchShown)} />
        ) : (
          <OurPicture story={story} image={image === 'twitch' ? 'ours' : image} drawn={ours[image === 'twitch' ? 'ours' : image]} />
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
      <OpenOnTwitch link={story.share.link} />
    </div>
  );
}

const PICK_LABELS: Record<SharePick, string> = {
  twitch: 'Twitch',
  streamnook: 'StreamNook',
  both: 'Both',
};

function pickScope(pick: SharePick, year: number): string {
  if (pick === 'twitch') return String(year);
  if (pick === 'streamnook') return 'All time';
  return 'Side by side';
}

/** Each pick's own color, for its tinted glass when chosen. */
const PICK_TINT: Record<SharePick, string> = {
  twitch: TWITCH_PURPLE,
  streamnook: '#4FD1C5',
  both: '#B57BFF',
};

function PickMark({ pick, size = 14 }: { pick: SharePick; size?: number }) {
  if (pick === 'twitch') return <TwitchGlyph size={size} className="shrink-0 text-[#B18CFF]" />;
  if (pick === 'streamnook') return <StreamNookMark size={size + 1} />;
  return (
    // A real gap: overlapped, the triangle (its weight on its left side) ran
    // into the Twitch glyph and the pair read as one smudge.
    <span aria-hidden className="flex shrink-0 items-center gap-[3px]">
      <TwitchGlyph size={size - 1} className="shrink-0 text-[#B18CFF]" />
      <StreamNookMark size={size} />
    </span>
  );
}

/** One picture to pick: the picture itself, small (its top, where the name
 *  and the year are), and its name. The chosen one sits in its own tinted
 *  glass; the others are a little quieter until hovered. */
function PictureChoice({
  pick,
  year,
  on,
  onPick,
  src,
  failed,
  onError,
}: {
  pick: SharePick;
  year: number;
  on: boolean;
  onPick: (pick: SharePick) => void;
  src: string | null;
  failed: boolean;
  onError?: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      data-share-pick={pick}
      onClick={() => onPick(pick)}
      className={`group flex min-w-0 flex-col gap-1.5 rounded-2xl p-1.5 transition-[background-color,box-shadow,color] duration-200 ${
        on ? 'text-textPrimary' : 'text-textSecondary hover:bg-white/[0.05] hover:text-textPrimary'
      }`}
      style={
        on
          ? {
              backgroundColor: `color-mix(in srgb, ${PICK_TINT[pick]} 22%, transparent)`,
              boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${PICK_TINT[pick]} 60%, transparent)`,
            }
          : undefined
      }
    >
      <span className="glaze-inset relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl bg-white/[0.05]">
        {src ? (
          <img
            src={src}
            alt=""
            aria-hidden
            draggable={false}
            data-share-thumb=""
            onError={onError}
            className={`h-full w-full object-cover object-top transition-opacity duration-200 ${on ? '' : 'opacity-70 group-hover:opacity-100'}`}
          />
        ) : failed ? (
          <span className="opacity-60">
            <PickMark pick={pick} size={22} />
          </span>
        ) : (
          <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-textSecondary border-t-transparent" />
        )}
      </span>
      {/* Scales with the story's column, so "StreamNook" stays whole on a
          narrow phone, with its time-scope line right underneath. */}
      <span className="flex min-w-0 flex-col items-center leading-tight">
        <span className="flex max-w-full min-w-0 items-center justify-center gap-1 text-[min(12.5px,3.2cqw)] font-semibold">
          <PickMark pick={pick} />
          <span className="truncate">{PICK_LABELS[pick]}</span>
        </span>
        <span className="max-w-full truncate text-[10px] font-medium text-textSecondary">
          {pickScope(pick, year)}
        </span>
      </span>
    </button>
  );
}

/** The viewer's own Recap on Twitch (Rust's link), for after the story: a
 *  quieter line under the share buttons. A link the system would not open
 *  says so in place for the same 1.5 s as a share result. */
function OpenOnTwitch({ link }: { link: string }) {
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  if (!link.startsWith('https://')) return null;
  const open = () => {
    void openExternal(link).then((ok) => {
      if (ok) return;
      setFailed(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setFailed(false), SHARE_RESULT_MS);
    });
  };
  return (
    <button
      type="button"
      data-recap-open-twitch=""
      onClick={open}
      className="mx-auto flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-textSecondary transition-colors hover:bg-white/[0.08] hover:text-textPrimary"
    >
      {failed ? (
        <>
          <AlertCircle size={14} className="shrink-0" aria-hidden />
          Could not open Twitch.
        </>
      ) : (
        <>
          <TwitchGlyph size={14} className="shrink-0 text-[#9146FF]" />
          Open your Recap on Twitch
          <ExternalLink size={13} className="shrink-0 opacity-70" aria-hidden />
        </>
      )}
    </button>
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
const PICTURE_NAMES: Record<ShareImage, string> = {
  twitch: 'Twitch Recap',
  ours: 'Twitch Recap',
  streamnook: 'StreamNook Recap',
  both: 'Twitch and StreamNook Recap',
};
const pictureAlt = (story: RecapStory, image: ShareImage = 'twitch') => `${story.name}'s ${story.year} ${PICTURE_NAMES[image]}`;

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
type OurImage = Exclude<ShareImage, 'twitch'>;

/** Our pictures as Rust drew them (the PNG a share of each sends, byte for
 *  byte), each asked for once per story the first time it is on offer. Held
 *  per story, so a refreshed story shows its own pictures, never the last. */
function useOurPictures(story: RecapStory, images: readonly OurImage[]): Partial<Record<OurImage, Drawn>> {
  const [got, setGot] = useState<{ story: RecapStory; map: Partial<Record<OurImage, Drawn>> }>({ story, map: {} });
  const asked = useRef<{ story: RecapStory | null; images: Set<OurImage> }>({ story: null, images: new Set() });
  const current = useRef<RecapStory | null>(story);
  const key = images.join(',');
  useEffect(() => {
    current.current = story;
    if (asked.current.story !== story) asked.current = { story, images: new Set() };
    for (const image of key.split(',').filter(Boolean) as OurImage[]) {
      if (asked.current.images.has(image)) continue;
      asked.current.images.add(image);
      const land = (result: Drawn) => {
        if (current.current !== story) return;
        setGot((g) => ({ story, map: { ...(g.story === story ? g.map : {}), [image]: result } }));
      };
      invoke<RecapSharePreview>('recap_share_preview', { year: story.year, image })
        .then((p) =>
          land(typeof p?.data_url === 'string' ? { kind: 'ready', url: p.data_url } : { kind: 'failed', text: sentenceFrom(null) }),
        )
        .catch((err: unknown) => land({ kind: 'failed', text: sentenceFrom(err) }));
    }
  }, [story, key]);
  useEffect(
    () => () => {
      current.current = null;
    },
    [],
  );
  return got.story === story ? got.map : {};
}

/** The picked one of our pictures, large. */
function OurPicture({ story, image, drawn }: { story: RecapStory; image: OurImage; drawn: Drawn | undefined }) {
  const result = drawn ?? null;
  if (result?.kind === 'ready') {
    return (
      <img
        src={result.url}
        alt={pictureAlt(story, image)}
        draggable={false}
        data-recap-share-preview={image}
        className={PICTURE_CLASS}
      />
    );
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
