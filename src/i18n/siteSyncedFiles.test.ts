// Files that streamnook.app copies verbatim (C:/streamnook.app/scripts/sync-overlay.mjs) must not import src/i18n:
// the site has no catalog, so text there goes through the _primitives bridge (usePrimitiveT with an English fallback).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..');

const SYNCED_FILES = [
  'components/overlay/OverlayChat.tsx',
  'components/overlay/ProviderIcon.tsx',
  'components/overlay/AtmosphereChatWash.tsx',
  'components/overlay/overlayConfig.ts',
  'components/overlay/uploadedImage.ts',
  'components/overlay/currency.ts',
  'components/overlay/overlayLayout.ts',
  'components/overlay/sampleMessages.ts',
  'components/overlay/builder/OverlayBuilder.tsx',
  'components/overlay/builder/overlayHost.ts',
  'components/overlay/builder/profileSync.ts',
  'components/MajorCologneChrome.tsx',
  'services/paintStyle.ts',
  'services/profileVisibility.ts',
  'types/providers.ts',
  'utils/giftBombCollapse.ts',
  'utils/knownBots.ts',
  'utils/nameColor.ts',
  'utils/badgeFold.ts',
  'utils/fitNumber.ts',
  'utils/platform.ts',
  'utils/parseChannelInput.ts',
  'components/settings/_primitives.tsx',
  'components/settings/phoneGlyphs.ts',
  'components/settings/sectionId.ts',
  'components/settings/SectionNav.tsx',
  'mobile/ui/GroupedList.tsx',
  'mobile/ui/groupSurface.ts',
  'components/ui/Tooltip.tsx',
  'components/ui/TooltipManager.tsx',
  'components/ui/Dropdown.tsx',
  'components/ui/Toggle.tsx',
  'components/emotesets/SevenTVLogo.tsx',
  'stores/TooltipStore.ts',
];

function watchFiles(): string[] {
  const dir = join(SRC, 'components/profile/watch');
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name))
    .map((name) => `components/profile/watch/${name.replace(/\\/g, '/')}`);
}

describe('files synced to streamnook.app', () => {
  it('never import the app-only i18n module', () => {
    const offenders = [...SYNCED_FILES, ...watchFiles()].filter((file) =>
      /from\s+['"](?:\.\.?\/)+(?:\.\.\/)*i18n(?:\/[^'"]*)?['"]/.test(readFileSync(join(SRC, file), 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
