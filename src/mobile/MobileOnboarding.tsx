// Logged-out landing for the mobile shell. Sign-in drives the existing
// AppStore mobile login path (native in-app WebView via the Kotlin plugin, with
// DeviceLoginOverlay as the device-code fallback rendered by MobileApp).
import React from 'react';
import { useAppStore } from '../stores/AppStore';
import { signInReasonText, useTwitchSignInReason } from '../utils/twitchSignIn';
import { TwitchSignInButton } from '../components/ui/TwitchSignInButton';
import { useT } from '../i18n';

export const MobileOnboarding: React.FC = () => {
  const t = useT();
  const loginToTwitch = useAppStore((s) => s.loginToTwitch);
  const isLoading = useAppStore((s) => s.isLoading);
  const signInReason = useTwitchSignInReason();

  // Stays centred, full width, including on a foldable: unfolding is a request
  // for MORE screen. Aligning a split that already exists to the hinge is still
  // worth doing (see AdaptiveGrid and WatchScreen's splitX) because it costs
  // nothing; relocating or shrinking content to avoid the hinge costs the whole
  // point of the device.
  return (
    <div
      className="flex-1 min-h-0 flex flex-col items-center justify-center px-8"
      style={{ paddingTop: 'var(--sn-safe-t, 0px)', paddingBottom: 'var(--sn-safe-b, 0px)' }}
    >
      <div className="text-2xl font-bold text-textPrimary mb-2">StreamNook</div>
      <div className="text-sm text-textMuted text-center mb-10 max-w-[280px]">
        {signInReason
          ? signInReasonText(signInReason, t)
          : t('m-mobile-onboarding-tagline')}
      </div>
      <TwitchSignInButton
        label={
          isLoading
            ? t('m-mobile-onboarding-waiting')
            : signInReason
              ? t('m-mobile-onboarding-sign-in-again')
              : t('m-mobile-onboarding-sign-in')
        }
        onClick={() => void loginToTwitch()}
        busy={isLoading}
        className="sn-touch w-full max-w-[320px] py-4 text-base"
      />
    </div>
  );
};
