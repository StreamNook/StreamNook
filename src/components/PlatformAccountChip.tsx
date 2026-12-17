// In-composer quick-connect pill: renders nothing once connected. Connecting
// from here runs the SAME flow as Settings > Profile > Accounts (via
// platformAccountStore), not a shortcut version of it.

import { PlatformLoginButton } from './PlatformLoginButton';
import { PROVIDERS, type ProviderId } from '../types/providers';
import { useT } from '../i18n';

interface Props {
  connected: boolean;
  busy?: boolean;
  onConnect: () => void;
  provider?: ProviderId;
}

export function PlatformAccountChip({ connected, busy, onConnect, provider = 'kick' }: Props) {
  const t = useT();
  if (connected) return null;
  // The same button the empty states use, at its small size.
  return (
    <PlatformLoginButton
      provider={provider}
      onClick={onConnect}
      busy={busy}
      label={t('platform-account-chip-connect', { platform: PROVIDERS[provider].label })}
      size="sm"
    />
  );
}

export default PlatformAccountChip;
