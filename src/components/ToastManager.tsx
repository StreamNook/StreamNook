import { AnimatePresence, motion } from 'framer-motion';
import { XCircle, AlertCircle, CheckCircle, Info, X } from 'lucide-react';
import { useAppStore, Toast } from '../stores/AppStore';
import { useEffect, useState, useRef, useCallback } from 'react';
import { listen } from '@tauri-apps/api/event';
import { parseEmojisProxied, EmojiSegment } from '../services/emojiService';
import { ToastPosition, DEFAULT_TOAST_POSITION, DEFAULT_TOAST_EDGE_OFFSET } from '../types';

import { Logger } from '../utils/logger';
import { playNotificationSound as playGatedNotificationSound } from '../utils/notificationSound';
import { liveActivityText } from '../utils/liveActivity';
import { IS_MOBILE } from '../utils/platform';
import { SevenTvAvatar } from './SevenTvAvatar';
import { t as translate, useT } from '../i18n';
interface LiveNotification {
  streamer_name: string;
  streamer_login: string;
  streamer_avatar?: string;
  game_name?: string;
  game_image?: string;
  stream_title?: string;
  stream_url: string;
  is_test?: boolean;
  /** The streamer's cosmetics id, for their 7TV picture. */
  seventv_id?: string | null;
  /** Set when a live favorite switched category: the one it switched from.
   *  `game_name` is then the one it switched to. */
  previous_game_name?: string;
}

const StreamTitleWithEmojis = ({ title }: { title: string }) => {
  const [segments, setSegments] = useState<EmojiSegment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    parseEmojisProxied(title)
      .then((result) => {
        if (mounted) {
          setSegments(result);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setSegments([{ type: 'text', content: title }]);
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [title]);

  if (isLoading) {
    return <>{title}</>;
  }

  return (
    <>
      {segments.map((segment, idx) =>
        segment.type === 'emoji' && segment.emojiUrl && segment.emojiUrl.startsWith('data:') ? (
          <img
            key={idx}
            src={segment.emojiUrl}
            alt={segment.content}
            className="inline-block w-3.5 h-3.5 object-contain mx-px"
            style={{ verticalAlign: '-2px' }}
            loading="lazy"
          />
        ) : (
          <span key={idx}>{segment.content}</span>
        )
      )}
    </>
  );
};

const TEST_NOTIFICATION_JOKE_KEYS = [
  'toast-manager-joke-01',
  'toast-manager-joke-02',
  'toast-manager-joke-03',
  'toast-manager-joke-04',
  'toast-manager-joke-05',
  'toast-manager-joke-06',
  'toast-manager-joke-07',
  'toast-manager-joke-08',
  'toast-manager-joke-09',
  'toast-manager-joke-10',
  'toast-manager-joke-11',
  'toast-manager-joke-12',
  'toast-manager-joke-13',
  'toast-manager-joke-14',
  'toast-manager-joke-15',
  'toast-manager-joke-16',
  'toast-manager-joke-17',
  'toast-manager-joke-18',
  'toast-manager-joke-19',
  'toast-manager-joke-20',
  'toast-manager-joke-21',
  'toast-manager-joke-22',
  'toast-manager-joke-23',
  'toast-manager-joke-24',
  'toast-manager-joke-25',
  'toast-manager-joke-26',
  'toast-manager-joke-27',
  'toast-manager-joke-28',
  'toast-manager-joke-29',
  'toast-manager-joke-30',
  'toast-manager-joke-31',
  'toast-manager-joke-32',
  'toast-manager-joke-33',
  'toast-manager-joke-34',
  'toast-manager-joke-35',
  'toast-manager-joke-36',
  'toast-manager-joke-37',
  'toast-manager-joke-38',
  'toast-manager-joke-39',
  'toast-manager-joke-40',
  'toast-manager-joke-41',
  'toast-manager-joke-42',
  'toast-manager-joke-43',
  'toast-manager-joke-44',
  'toast-manager-joke-45',
  'toast-manager-joke-46',
  'toast-manager-joke-47',
  'toast-manager-joke-48',
  'toast-manager-joke-49',
  'toast-manager-joke-50',
];

// Fixed gap from the left/right edge for corner anchors. The configurable
// offset only nudges the vertical (top/bottom) axis — that's the one that
// overlaps the chat input — so corners stay hugging their side.
const HORIZONTAL_MARGIN = 16;

interface ToastLayout {
  style: React.CSSProperties;
  align: string;
  /** Stack so the newest toast sits nearest the anchored edge. */
  direction: string;
  enter: { x?: number; y?: number };
}

const getToastLayout = (position: ToastPosition, offset: number | string): ToastLayout => {
  const isTop = position.startsWith('top');
  const isLeft = position.endsWith('left');
  const isRight = position.endsWith('right');

  const style: React.CSSProperties = {};
  if (isTop) style.top = offset;
  else style.bottom = offset;

  if (isLeft) style.left = HORIZONTAL_MARGIN;
  else if (isRight) style.right = HORIZONTAL_MARGIN;
  else {
    style.left = '50%';
    style.transform = 'translateX(-50%)';
  }

  const align = isLeft ? 'items-start' : isRight ? 'items-end' : 'items-center';
  // Bottom anchors grow upward (newest lowest); top anchors grow downward and
  // reverse so the newest sits at the top, nearest its edge.
  const direction = isTop ? 'flex-col-reverse' : 'flex-col';

  const enter =
    isLeft || isRight
      ? { x: isRight ? 300 : -300 }
      : { y: isTop ? -32 : 32 };

  return { style, align, direction, enter };
};

const ToastManager = () => {
  // Actions are stable, so read them without subscribing. This component does
  // need to re-render on new toasts, but not on every unrelated store tick.
  const { removeToast, addToast } = useAppStore.getState();
  const toasts = useAppStore((s) => s.toasts);
  const settings = useAppStore((s) => s.settings);

  // Mobile: toasts always anchor bottom-center, floated above the tab bar and
  // the gesture inset. The desktop position/offset settings drive everything
  // else unchanged.
  const layout = IS_MOBILE
    ? getToastLayout(
        'bottom-center',
        'calc(var(--sn-tabbar-h, 56px) + var(--sn-safe-b, 0px) + 12px)',
      )
    : getToastLayout(
        settings.live_notifications?.toast_position ?? DEFAULT_TOAST_POSITION,
        settings.live_notifications?.toast_edge_offset ?? DEFAULT_TOAST_EDGE_OFFSET,
      );

  // Sound generation lives in utils/notificationSound so chat highlights can
  // share the same AudioContext + envelope library.
  const playNotificationSound = useCallback((soundType?: string, volume?: number) => {
    playGatedNotificationSound(soundType, volume);
  }, []);

  // Only shows if use_toast is enabled (checked by DynamicIsland, which emits the custom event).
  useEffect(() => {
    const unlisten = listen<LiveNotification>('show-live-toast', (event) => {
      const notification = event.payload;

      // The Test button plays its own sound; a real go-live plays here, at the
      // chosen volume.
      if (settings.live_notifications?.play_sound && !notification.is_test) {
        playNotificationSound(settings.live_notifications?.sound_type, settings.live_notifications?.sound_volume);
      }

      const switchedText = translate('toast-manager-switched', { name: notification.streamer_name, game: notification.game_name ?? '' });
      const wasText = translate('toast-manager-was', { game: notification.previous_game_name ?? '' });
      const nowLiveText = translate('toast-manager-now-live', { name: notification.streamer_name });
      const gameAlt = notification.game_name || translate('toast-manager-game');
      const clickToWatchText = translate('toast-manager-click-to-watch');
      const activityText = liveActivityText(notification.game_name, translate);

      const toastContent = (
        <div className="flex flex-col gap-2 w-full max-w-full">
          <div className="flex items-start gap-3 w-full max-w-full">
            {notification.streamer_avatar && (
              <SevenTvAvatar
                cosmeticsId={notification.seventv_id}
                px={40}
                motion="animate"
                src={notification.streamer_avatar}
                alt={notification.streamer_name}
                className="w-10 h-10 rounded-full object-cover flex-shrink-0"
              />
            )}

            <div className="flex-1 min-w-0 overflow-hidden max-w-full space-y-1">
              {notification.previous_game_name ? (
                <>
                  <div className="text-base font-semibold truncate max-w-full text-textPrimary">
                    {switchedText}
                  </div>
                  <div className="text-xs font-normal text-textSecondary truncate max-w-full">
                    {wasText}
                  </div>
                </>
              ) : (
                <div className="text-base font-semibold truncate max-w-full text-textPrimary">{nowLiveText}</div>
              )}
              {!notification.previous_game_name && activityText && (
                <div className="text-xs font-normal text-textSecondary truncate max-w-full">{activityText}</div>
              )}
              {notification.stream_title && (
                <div className="text-[11px] text-textSecondary/60 truncate max-w-full">
                  <StreamTitleWithEmojis title={notification.stream_title} />
                </div>
              )}
            </div>

            {notification.game_image && (
              <img
                src={notification.game_image}
                alt={gameAlt}
                className="w-12 h-16 object-cover rounded flex-shrink-0"
              />
            )}
          </div>

          <div className="text-[10px] text-center select-none font-normal shimmer-text">
            {clickToWatchText}
          </div>
        </div>
      );

      addToast(toastContent, 'live', {
        label: notification.is_test ? translate('toast-manager-test') : translate('common-watch'),
        onClick: async () => {
          if (notification.is_test) {
            const randomJoke = translate(TEST_NOTIFICATION_JOKE_KEYS[Math.floor(Math.random() * TEST_NOTIFICATION_JOKE_KEYS.length)]);
            const { addToast: showJoke } = useAppStore.getState();
            showJoke(randomJoke, 'info');
            return;
          }

          try {
            const { startStream } = useAppStore.getState();

            // Built from the notification so the title, game, and avatar show even
            // if the Twitch API cache hasn't updated yet
            const partialStreamInfo = {
              id: '',
              user_id: '', // Will be fetched via get_channel_info fallback
              user_name: notification.streamer_name,
              user_login: notification.streamer_login,
              title: notification.stream_title || '',
              viewer_count: 0,
              game_name: notification.game_name || '',
              thumbnail_url: notification.game_image || '',
              profile_image_url: notification.streamer_avatar || '',
              started_at: new Date().toISOString(),
            } as any;
            
            await startStream(notification.streamer_login, partialStreamInfo);
          } catch (e) {
            Logger.error('Failed to open stream:', e);
            const { addToast: showError } = useAppStore.getState();
            showError(translate('toast-manager-open-failed'), 'error');
          }
        },
      });
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [addToast, settings.live_notifications?.play_sound, settings.live_notifications?.sound_type, settings.live_notifications?.sound_volume, playNotificationSound]);

  const getToastIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle size={18} />;
      case 'error': return <XCircle size={18} />;
      case 'warning': return <AlertCircle size={18} />;
      case 'live': return null;
      case 'channel_points': return null;
      case 'badge_ending_soon': return null;
      default: return <Info size={18} />;
    }
  };

  // On mobile, toasts are down to failures and anything actionable. Errors stay
  // because a silent failure is worse than a card, and a toast carrying an action
  // is the only route to Undo after a timeout or a ban.
  const visibleToasts = IS_MOBILE
    ? toasts.filter((t) => t.type === 'error' || !!t.action)
    : toasts;

  return (
    <div
      className={`fixed z-50 pointer-events-none flex ${layout.direction} ${layout.align} gap-2`}
      style={layout.style}
    >
      <AnimatePresence>
        {visibleToasts.map(toast => (
          <ToastItem
            key={toast.id}
            toast={toast}
            removeToast={removeToast}
            getToastIcon={getToastIcon}
            enter={layout.enter}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

interface ToastItemProps {
  toast: Toast;
  removeToast: (id: number) => void;
  getToastIcon: (type: string) => React.ReactNode;
  enter: { x?: number; y?: number };
}

const ToastItem = ({ toast, removeToast, getToastIcon, enter }: ToastItemProps) => {
  const t = useT();
  const [isPaused, setIsPaused] = useState(false);
  const remainingTimeRef = useRef(toast.duration);
  const startTimeRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isClickable = toast.type === 'live' && toast.action;
  // A live toast, and any toast with an action, holds while hovered (the
  // store leaves their timer to this item).
  const canPause = toast.type === 'live' || !!toast.action;

  useEffect(() => {
    const elapsed = Date.now() - toast.createdAt;
    remainingTimeRef.current = Math.max(0, toast.duration - elapsed);
    startTimeRef.current = Date.now();

    if (remainingTimeRef.current > 0) {
      timeoutRef.current = setTimeout(() => {
        removeToast(toast.id);
      }, remainingTimeRef.current);
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
    // Only run on mount - don't re-run when isPaused changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.id]);

  const handleMouseEnter = useCallback(() => {
    if (!canPause) return;

    setIsPaused(true);

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    const elapsed = Date.now() - startTimeRef.current;
    remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
  }, [canPause]);

  const handleMouseLeave = useCallback(() => {
    if (!canPause) return;

    setIsPaused(false);
    startTimeRef.current = Date.now();

    if (remainingTimeRef.current > 0) {
      timeoutRef.current = setTimeout(() => {
        removeToast(toast.id);
      }, remainingTimeRef.current);
    } else {
      removeToast(toast.id);
    }
  }, [canPause, toast.id, removeToast]);

  return (
    <motion.div
      initial={{ ...enter, opacity: 0 }}
      animate={{ x: 0, y: 0, opacity: 1 }}
      exit={{ ...enter, opacity: 0 }}
      onClick={isClickable ? () => {
        toast.action?.onClick();
        removeToast(toast.id);
      } : undefined}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`glass-panel sn-toast p-4 rounded-lg shadow-lg border w-[min(380px,calc(100vw-24px))] pointer-events-auto ${isClickable ? 'cursor-pointer' : ''} ${isPaused && isClickable ? 'shimmer-border' : ''}`}
    >
      <div className="flex items-start gap-3">
        {getToastIcon(toast.type) && (
          <div className="flex-shrink-0 mt-px text-textSecondary">{getToastIcon(toast.type)}</div>
        )}
        <div className="flex-1 min-w-0 overflow-hidden">
          {toast.title && <div className="text-sm font-semibold text-textPrimary">{toast.title}</div>}
          <div className={toast.title ? 'mt-0.5 text-[13px] leading-[18px] text-textSecondary text-pretty' : 'text-sm font-medium'}>
            {toast.message}
          </div>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            removeToast(toast.id);
          }}
          className="flex-shrink-0 rounded p-1 -mt-0.5 -mb-1 -ml-1 -mr-2 text-textSecondary hover:text-textPrimary transition-colors"
          aria-label={t('common-dismiss')}
        >
          <X size={16} />
        </button>
      </div>
      {toast.action && toast.type !== 'live' && (
        <div className="mt-3 flex justify-end">
          <button
            onClick={() => {
              toast.action?.onClick();
              removeToast(toast.id);
            }}
            className="glass-button px-3 py-1.5 text-xs font-medium text-textPrimary"
          >
            {toast.action.label}
          </button>
        </div>
      )}
    </motion.div>
  );
};

export default ToastManager;
