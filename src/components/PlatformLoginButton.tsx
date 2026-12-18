// The one "connect this platform" button, wherever the app asks for an account.
// The brand colour is a light source rather than a fill: a low wash and a
// hairline of it, with the real mark carrying the identity at full strength.
// A saturated brand slab is louder than anything else in a dark app with a
// user-chosen accent. Same rule the title-bar platform switcher follows.

import { ProviderMark } from './ProviderLogo';
import { PROVIDERS, providerLabel, type ProviderId } from '../types/providers';
import { useT } from '../i18n';

export function PlatformLoginButton({
  provider,
  onClick,
  busy = false,
  busyLabel,
  label,
  size = 'md',
}: {
  provider: ProviderId;
  onClick: () => void;
  busy?: boolean;
  busyLabel?: string;
  /** Defaults to "Login with <Platform>". */
  label?: string;
  size?: 'sm' | 'md';
}) {
  const t = useT();
  const tint = PROVIDERS[provider].color;
  const wash = (pct: number) => `color-mix(in srgb, ${tint} ${pct}%, transparent)`;
  const small = size === 'sm';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`group inline-flex items-center justify-center rounded-lg font-medium text-textPrimary transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
        small ? 'gap-1.5 px-2.5 py-1 text-xs' : 'gap-2 px-4 py-2 text-sm'
      }`}
      style={{
        backgroundColor: wash(13),
        // An inset ring rather than a border, so the button's box does not grow
        // by 2px against everything laid out beside it.
        boxShadow: `inset 0 0 0 1px ${wash(30)}`,
      }}
      onMouseEnter={(e) => {
        if (busy) return;
        e.currentTarget.style.backgroundColor = wash(22);
        e.currentTarget.style.boxShadow = `inset 0 0 0 1px ${wash(48)}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = wash(13);
        e.currentTarget.style.boxShadow = `inset 0 0 0 1px ${wash(30)}`;
      }}
    >
      <ProviderMark provider={provider} size={small ? 13 : 16} />
      <span>{busy
        ? (busyLabel ?? t('platform-login-button-connecting'))
        : (label ?? t('platform-login-button-login-with', { platform: providerLabel(provider) }))}</span>
    </button>
  );
}

export default PlatformLoginButton;
