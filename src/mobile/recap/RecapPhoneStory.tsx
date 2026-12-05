// The Twitch Recap story on the phone: one year of the viewer's Recap, a card
// at a time, inside a full-screen cover sheet. The cards, the progress, the
// year chips, the state cards and the share card are the desktop story's own
// views (components/recap); this is the phone's shell around them. A tap on
// the right two thirds of a card or a swipe left shows the next card, a tap on
// the left third or a swipe right the one before; nothing moves by itself. A
// press that starts on a control (a button, a link, the video, a year chip)
// is the control's alone, wherever it ends. In landscape and on an unfolded
// Fold the story is a 9:16 column in the middle, and a tap beside it closes
// the story, as a sheet's backdrop does. While the thank-you video plays, the
// live stream is ducked (one phone, one speaker).
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import PenroseMarch from '../../components/PenroseMarch';
import {
  RecapCardView,
  RecapField,
  RecapProgress,
  RecapStateCard,
  RecapYearChips,
} from '../../components/recap/RecapCards';
import { RecapShareCard } from '../../components/recap/RecapShareCard';
import {
  insideRecapControl,
  recapStateCopy,
  recapSwipeStep,
  recapZoneStep,
  RECAP_STAGE_TEXT,
  storyPages,
  TWITCH_PURPLE,
} from '../../components/recap/recapStoryLogic';
import { TwitchGlyph } from '../../components/ui/TwitchGlyph';
import { useAppStore } from '../../stores/AppStore';
import type { RecapClip, RecapStoryAnswer, ShareAction } from '../../types/recap';
import { duckLiveAudio } from '../player/liveVideo';
import { useHoldStill } from '../profile/useHoldStill';
import { usePageState } from '../ui/usePageState';

/** The phone shares through the system sheet first, then Downloads, then the link. */
const PHONE_SHARE: readonly ShareAction[] = ['share', 'save', 'link'];
const INTRO_HINT = 'Tap or swipe for the next card';
const FAILED: RecapStoryAnswer = { state: 'failed' };
/** 9:16, as tall as the screen allows; the card views size their type to it. */
const COLUMN_STYLE = { aspectRatio: '9 / 16', containerType: 'inline-size', ...RECAP_STAGE_TEXT } as React.CSSProperties;

/** The answer on screen and the year it was asked for. */
interface Loaded {
  year: number;
  answer: RecapStoryAnswer;
}

/** Where a press on the card started, and whether a control took it. */
interface Press {
  id: number;
  x: number;
  y: number;
  fromControl: boolean;
}

export const RecapPhoneStory: React.FC<{ initialYear: number; onClose: () => void }> = ({ initialYear, onClose }) => {
  const [year, setYear] = useState(initialYear);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // The year chips stay while another year loads.
  const [years, setYears] = useState<readonly number[]>([]);
  const [index, setIndex] = useState(0);
  // Years whose emote Twitch granted while the story is open.
  const [granted, setGranted] = useState<readonly number[]>([]);
  // Every ask is numbered and only the newest one's answer is drawn, so a slow
  // answer for a year the viewer already left never replaces the one on screen.
  const asked = useRef(0);
  // Years whose media links were already refreshed once.
  const refreshed = useRef(new Set<number>());
  const press = useRef<Press | null>(null);
  const swiped = useRef(false);
  const columnRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const duck = useRef<(() => void) | null>(null);
  const still = useHoldStill();
  const page = usePageState();
  const onScreen = page.visible && !page.pip;
  const openClipModal = useAppStore((s) => s.openClipModal);
  const loginToTwitch = useAppStore((s) => s.loginToTwitch);

  const load = useCallback((y: number, refresh: boolean) => {
    asked.current += 1;
    const mine = asked.current;
    void invoke<RecapStoryAnswer>('recap_story', { year: y, refresh })
      .catch(() => FAILED)
      .then((raw) => {
        if (mine !== asked.current) return;
        const answer = raw ?? FAILED;
        if (answer.state === 'ready') setYears(answer.story.years);
        // A refresh that fails keeps the story on screen.
        setLoaded((prev) =>
          refresh && prev?.year === y && prev.answer.state === 'ready' && answer.state !== 'ready'
            ? prev
            : { year: y, answer },
        );
      });
  }, []);

  useEffect(() => {
    load(year, false);
  }, [year, load]);

  // Twitch granted the emote after a share (Rust's grant task).
  useEffect(() => {
    let live = true;
    let off: (() => void) | undefined;
    void listen<{ year: number }>('recap-emote-granted', (event) => {
      const y = event.payload?.year;
      if (typeof y !== 'number') return;
      setGranted((prev) => (prev.includes(y) ? prev : [...prev, y]));
    }).then((unlisten) => {
      if (live) off = unlisten;
      else unlisten();
    });
    return () => {
      live = false;
      off?.();
    };
  }, []);

  // The live stream stays ducked from the thank-you video's play to its pause,
  // end or unmount (the card view reports each one).
  const onPlayingChange = useCallback((playing: boolean) => {
    if (playing) {
      if (!duck.current) duck.current = duckLiveAudio();
      return;
    }
    duck.current?.();
    duck.current = null;
  }, []);
  useEffect(
    () => () => {
      duck.current?.();
      duck.current = null;
    },
    [],
  );
  // Picture in picture shows the live stream alone: the video stops (the card
  // view already stops it when the app goes to the background).
  useEffect(() => {
    if (!onScreen) columnRef.current?.querySelector('video')?.pause();
  }, [onScreen]);

  const answer = loaded?.year === year ? loaded.answer : null;
  const story = answer?.state === 'ready' ? answer.story : null;
  const storyCards = story ? storyPages(story) : [];
  const pages = story ? storyCards.length + 1 : 1;
  const at = Math.max(0, Math.min(index, pages - 1));
  const card = story && at < storyCards.length ? storyCards[at] : null;
  const onShareCard = story !== null && at === storyCards.length;
  const kind = onShareCard ? 'share' : (card?.kind ?? answer?.state ?? 'loading');
  const cardKey = `${year}:${story ? at : (answer?.state ?? 'loading')}`;
  useLayoutEffect(() => {
    if (stageRef.current) stageRef.current.scrollTop = 0;
  }, [cardKey]);
  const emoteGranted = story !== null && (story.share.emote === 'granted' || granted.includes(story.year));
  const stateCopy = answer && answer.state !== 'ready' ? recapStateCopy(answer.state, year) : null;

  const turn = (step: 'next' | 'back') => {
    if (!story) return;
    setIndex(Math.max(0, Math.min(pages - 1, at + (step === 'next' ? 1 : -1))));
  };
  const chooseYear = (y: number) => {
    if (y === year) return;
    setIndex(0);
    setYear(y);
  };
  const retry = () => {
    setLoaded(null);
    load(year, false);
  };
  // A clip thumbnail, the video or Twitch's share image failed: their links may
  // have expired, so the story asks Rust for fresh ones, once per year.
  const mediaError = () => {
    if (refreshed.current.has(year)) return;
    refreshed.current.add(year);
    load(year, true);
  };
  const openClip = (clip: RecapClip) =>
    openClipModal(clip.url, { title: clip.title, thumbnail_url: clip.thumb_url ?? undefined });
  // The story goes first, then the app's normal Twitch sign-in.
  const signIn = () => {
    onClose();
    void loginToTwitch();
  };

  const onStageDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swiped.current = false;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, fromControl: insideRecapControl(e.target) };
  };
  const onStageUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = press.current;
    if (!s || s.id !== e.pointerId) return;
    const step = recapSwipeStep(e.clientX - s.x, e.clientY - s.y, s.fromControl);
    if (step === null) return;
    swiped.current = true;
    turn(step);
  };
  const onStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const s = press.current;
    press.current = null;
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    // A press that started on a control stays the control's even when its
    // click lands on card space (the common parent of where it went down and up).
    if (s?.fromControl || insideRecapControl(e.target)) return;
    const box = e.currentTarget.getBoundingClientRect();
    turn(recapZoneStep(e.clientX, box.left, box.width));
  };

  let body: React.ReactNode = null;
  if (story === null) {
    body = stateCopy ? (
      <RecapStateCard copy={stateCopy} onAction={stateCopy.action === 'retry' ? retry : signIn} />
    ) : (
      <div className="flex flex-1 flex-col items-center justify-center gap-3" role="status">
        <PenroseMarch size={48} />
        <p className="text-sm text-textSecondary">Rounding up your year…</p>
      </div>
    );
  } else if (onShareCard) {
    body = <RecapShareCard story={story} actions={PHONE_SHARE} emoteGranted={emoteGranted} onMediaError={mediaError} />;
  } else if (card) {
    body = (
      <RecapCardView
        card={card}
        story={story}
        hint={at === 0 ? INTRO_HINT : undefined}
        onMediaError={mediaError}
        onOpenClip={openClip}
        onPlayingChange={onPlayingChange}
      />
    );
  }

  return (
    <div
      data-recap-story=""
      className="relative flex min-h-0 flex-1 justify-center"
      // Beside the 9:16 column (landscape, an unfolded Fold) is the story's
      // backdrop: a tap there closes it.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={columnRef}
        data-recap-column=""
        role="group"
        aria-label={`Twitch Recap ${year}`}
        className="relative flex h-full max-w-full flex-col overflow-hidden"
        style={COLUMN_STYLE}
      >
        <RecapField kind={onShareCard ? 'share' : (card?.kind ?? null)} />
        <header data-recap-control="" className="relative flex shrink-0 flex-col gap-2.5 px-4 pt-2">
          <RecapProgress count={pages} index={at} />
          <div className="flex h-10 min-w-0 items-center gap-2">
            <span aria-hidden className="flex shrink-0" style={{ color: TWITCH_PURPLE }}>
              <TwitchGlyph size={18} />
            </span>
            {years.length > 1 ? (
              // The year chips take the title's place, so the header never grows.
              <div className="min-w-0 flex-1">
                <RecapYearChips years={years} selected={year} onPick={chooseYear} />
              </div>
            ) : (
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-textPrimary">{`Your ${year} Recap`}</span>
            )}
            <button
              type="button"
              data-recap-close=""
              aria-label="Close Recap"
              onClick={onClose}
              className="chrome-glaze chrome-glaze--control flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-textPrimary active:opacity-75"
            >
              <X size={20} aria-hidden />
            </button>
          </div>
        </header>
        <div
          ref={stageRef}
          data-recap-stage=""
          className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain select-none"
          // Vertical pans scroll a tall card; sideways moves stay ours (swipes).
          style={{ touchAction: 'pan-y' }}
          onPointerDown={onStageDown}
          onPointerUp={onStageUp}
          onPointerCancel={() => {
            press.current = null;
          }}
          onClick={onStageClick}
        >
          <motion.div
            key={cardKey}
            data-recap-card={kind}
            className="flex min-h-full flex-col px-5 pb-5 pt-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: still ? 0 : 0.18, ease: 'easeOut' }}
          >
            {body}
          </motion.div>
        </div>
      </div>
    </div>
  );
};
