// You > Your clips: the clips made in StreamNook on this account, newest first,
// as the core keeps them (`my_clips_list`, worded by Rust: age, length, link).
// A tap plays one in the clip sheet over the list; a hold copies its link or
// takes it off the list (the clip stays on Twitch). The iPhone's twin is
// You/MyClipsScreen.swift.
import React, { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ArrowLeft, LinkSimple, MinusCircle } from 'phosphor-react';
import { t as translate, useT } from '../../i18n';
import { useAppStore } from '../../stores/AppStore';
import { useMobileNavStore } from '../navStore';
import { DrillInScreen } from '../ui/DrillInScreen';
import { EmptyNote } from '../ui/EmptyNote';
import { MediaRowButton } from '../ui/MediaRowButton';
import { MobileSheet } from '../ui/MobileSheet';
import { Logger } from '../../utils/logger';

interface MyClip {
  slug: string;
  title: string;
  channelId: string;
  channelLogin: string;
  channelName: string;
  madeAt: number;
  durationSeconds: number;
  source: string;
  thumbnailUrl?: string;
  url: string;
  ageLabel: string;
  lengthLabel: string;
}

const MY_CLIPS_CHANGED = 'my-clips://changed';

function readClips(set: React.Dispatch<React.SetStateAction<MyClip[] | null>>): Promise<void> {
  return invoke<MyClip[]>('my_clips_list').then(set, (e: unknown) => {
    Logger.warn('[MyClips] could not read Your clips:', e);
    set((before) => before ?? []);
  });
}

export const MyClipsScreen: React.FC = () => {
  const t = useT();
  const open = useMobileNavStore((s) => s.myClipsOpen);
  const setOpen = useMobileNavStore((s) => s.setMyClipsOpen);

  return (
    <DrillInScreen
      open={open}
      layerKey="my-clips"
      className="absolute inset-0 z-50 bg-background flex flex-col"
      style={{ paddingTop: 'var(--sn-safe-t, 0px)' }}
    >
      <div className="flex items-center gap-1 px-2 py-2 shrink-0">
        <button
          onClick={() => setOpen(false)}
          className="sn-touch flex items-center justify-center text-textSecondary"
          aria-label={t('common-back')}
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-[17px] font-bold text-textPrimary">{t('m-my-clips-screen-title')}</h1>
      </div>
      {open && <MyClipsList />}
    </DrillInScreen>
  );
};

const MyClipsList: React.FC = () => {
  const t = useT();
  // null until the first answer, so "No clips yet" never flashes before it.
  const [clips, setClips] = useState<MyClip[] | null>(null);
  const [held, setHeld] = useState<MyClip | null>(null);

  const load = useCallback(() => readClips(setClips), []);

  useEffect(() => {
    void readClips(setClips);
    // A clip made meanwhile, or its thumbnail arriving after Twitch renders it,
    // shows without a refresh.
    let stop: (() => void) | null = null;
    let gone = false;
    void listen(MY_CLIPS_CHANGED, () => void load())
      .then((unlisten) => {
        if (gone) unlisten();
        else stop = unlisten;
      })
      .catch((e) => Logger.warn('[MyClips] could not listen for changes:', e));
    return () => {
      gone = true;
      stop?.();
    };
  }, [load]);

  const play = (clip: MyClip) => {
    useAppStore.getState().openClipModal(clip.url, {
      id: clip.slug,
      title: clip.title,
      thumbnail_url: clip.thumbnailUrl,
      broadcaster_id: clip.channelId,
      broadcaster_name: clip.channelName,
    });
  };

  const copyLink = (clip: MyClip) => {
    void navigator.clipboard?.writeText(clip.url).catch(() => {});
    useAppStore.getState().addToast(translate('m-my-clips-screen-link-copied'), 'success', undefined, { notice: 'copied' });
  };

  const forget = async (clip: MyClip) => {
    // Off the list at once; the answer that follows is Rust's list.
    setClips((list) => list?.filter((c) => c.slug !== clip.slug) ?? list);
    try {
      await invoke('my_clips_forget', { slug: clip.slug });
    } catch (e) {
      Logger.warn('[MyClips] could not remove a clip:', e);
      useAppStore.getState().addToast(translate('m-my-clips-screen-remove-failed'), 'error');
    }
    await load();
  };

  return (
    <div
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
      style={{ paddingBottom: 'calc(var(--sn-safe-b, 0px) + 16px)' }}
    >
      {clips?.length === 0 && (
        <EmptyNote text={t('m-my-clips-screen-empty')} hint={t('m-my-clips-screen-empty-hint')} />
      )}
      {!!clips?.length && (
        <div className="flex flex-col gap-2.5 px-4 py-2">
          {clips.map((clip) => (
            <MediaRowButton
              key={clip.slug}
              thumbnailUrl={clip.thumbnailUrl}
              title={clip.title}
              kind="clip"
              durationLabel={clip.lengthLabel}
              lines={[`${clip.channelName || clip.channelLogin} · ${clip.ageLabel}`]}
              onOpen={() => play(clip)}
              onHold={() => setHeld(clip)}
            />
          ))}
        </div>
      )}

      <MobileSheet open={!!held} onClose={() => setHeld(null)} title={held?.title}>
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => {
              if (held) copyLink(held);
              setHeld(null);
            }}
            className="flex min-h-12 items-center gap-3 text-[15px] text-textPrimary"
          >
            <LinkSimple size={18} />
            {t('common-copy-link')}
          </button>
          <button
            type="button"
            onClick={() => {
              const clip = held;
              setHeld(null);
              if (clip) void forget(clip);
            }}
            className="flex min-h-12 items-center gap-3 text-[15px] text-error"
          >
            <MinusCircle size={18} />
            {t('m-my-clips-screen-remove')}
          </button>
        </div>
      </MobileSheet>
    </div>
  );
};
