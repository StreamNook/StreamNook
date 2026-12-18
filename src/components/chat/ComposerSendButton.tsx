import { useEffect, useState, type ButtonHTMLAttributes, type CSSProperties } from 'react';
import { LockSimple, PaperPlaneTilt } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { useLowPower } from '../../utils/lowPower';
import { fitSeconds } from '../../utils/fitNumber';
import { resolveSendVisualState, sendButtonClass, type SendVisualState } from './composerParts';

export interface ComposerSendButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  ready?: boolean;
  locked?: boolean;
  watchStreak?: boolean;
  resub?: boolean;
  commandValid?: boolean;
  replyTint?: string;
  cheerIconUrl?: string | null;
  slowRemaining?: number;
  slowTotal?: number;
  slowCountLabel?: string;
  restricted?: boolean;
  launchTick?: number;
  iconSize?: number;
}

const LAUNCH_MS = 260;
// Rounded-square perimeter starting at 12 o'clock (top-center) and tracing clockwise.
const RING_PATH =
  'M 18 1.5 H 25.5 A 9 9 0 0 1 34.5 10.5 V 25.5 A 9 9 0 0 1 25.5 34.5 H 10.5 A 9 9 0 0 1 1.5 25.5 V 10.5 A 9 9 0 0 1 10.5 1.5 Z';

export function ComposerSendButton({
  disabled = false,
  ready = false,
  locked = false,
  watchStreak = false,
  resub = false,
  commandValid = false,
  replyTint,
  cheerIconUrl,
  slowRemaining = 0,
  slowTotal = 0,
  slowCountLabel,
  restricted = false,
  launchTick = 0,
  iconSize = 19,
  className = '',
  style,
  type = 'button',
  ...rest
}: ComposerSendButtonProps) {
  const motionMode = useAppStore((s) => s.settings.motion_mode ?? 'full');
  const lowPower = useLowPower();
  const [settledLaunchTick, setSettledLaunchTick] = useState(0);
  const launching = motionMode === 'full' && !lowPower && launchTick > 0 && launchTick !== settledLaunchTick;

  useEffect(() => {
    if (!launching) return;
    const tick = launchTick;
    const timer = window.setTimeout(() => setSettledLaunchTick(tick), LAUNCH_MS);
    return () => window.clearTimeout(timer);
  }, [launching, launchTick]);

  const visualState: SendVisualState = resolveSendVisualState({
    disabled,
    ready,
    locked,
    watchStreak,
    resub,
    commandValid,
    replyTint,
    cheerActive: !!cheerIconUrl,
    slowRemaining,
    restricted,
  });

  const showSlow = visualState === 'slow';
  const showLocked = visualState === 'locked';
  const showCheer = !restricted && !showLocked && !showSlow && !watchStreak && !!cheerIconUrl;
  const filledPlane = !disabled && !restricted && !showLocked && visualState !== 'idle' && !showSlow;
  const denom = Math.max(slowTotal, slowRemaining, 1);
  const progress = showSlow ? Math.max(0, Math.min(1, slowRemaining / denom)) : 0;
  const ringFill = Number((progress * 100).toFixed(2));

  const mergedStyle: CSSProperties = {
    ...(replyTint ? ({ '--sn-send-tint': replyTint } as CSSProperties) : {}),
    ...style,
  };

  return (
    <button
      type={type}
      disabled={disabled}
      data-chat-restricted={restricted ? '' : undefined}
      data-send-state={visualState}
      data-send-launch={launching ? 'true' : undefined}
      className={`${sendButtonClass(visualState === 'streak')}${className ? ` ${className}` : ''}`}
      style={mergedStyle}
      {...rest}
    >
      {showSlow && (
        <svg className="sn-send-ring" viewBox="0 0 36 36" aria-hidden="true">
          <path className="sn-send-ring-track" d={RING_PATH} />
          <path
            className="sn-send-ring-arc"
            d={RING_PATH}
            pathLength={100}
            strokeDasharray={`${ringFill} 100`}
            strokeDashoffset={0}
          />
        </svg>
      )}
      {showSlow ? (
        <span
          className="sn-send-count text-[13px] font-semibold tabular-nums leading-none text-textPrimary"
          aria-label={slowCountLabel}
        >
          {fitSeconds(slowRemaining)}
        </span>
      ) : showLocked ? (
        <LockSimple size={17} weight="bold" className="sn-send-lock" aria-hidden />
      ) : showCheer ? (
        <img src={cheerIconUrl!} alt="" className="sn-send-gem h-5 w-5 object-contain" />
      ) : (
        <PaperPlaneTilt
          size={iconSize}
          weight={filledPlane ? 'fill' : 'bold'}
          className="sn-send-plane"
          aria-hidden
        />
      )}
    </button>
  );
}
