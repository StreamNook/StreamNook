import { MagnifyingGlass } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { IS_MAC } from '../../utils/platform';
import { Tooltip } from '../ui/Tooltip';
import { useT } from '../../i18n';

export default function TitleBarSearch({ folded }: { folded: boolean }) {
  const t = useT();
  const openCommandPalette = useAppStore((s) => s.openCommandPalette);
  const keyHint = IS_MAC ? '⌘K' : 'Ctrl K';
  const ariaShortcut = IS_MAC ? 'Meta+K' : 'Control+K';

  if (folded) {
    return (
      <Tooltip content={t('title-bar-search-tip', { shortcut: IS_MAC ? '⌘K' : 'Ctrl+K' })} delay={200}>
        <button
          type="button"
          aria-label={t('common-search')}
          aria-keyshortcuts={ariaShortcut}
          data-tauri-drag-region="false"
          onClick={() => openCommandPalette()}
          className="sn-bar-search sn-bar-search--folded chrome-glaze chrome-glaze--control pointer-events-auto"
        >
          <MagnifyingGlass size={15} weight="bold" className="sn-bar-search-glyph" />
        </button>
      </Tooltip>
    );
  }

  return (
    <button
      type="button"
      aria-label={t('common-search')}
      aria-keyshortcuts={ariaShortcut}
      data-tauri-drag-region="false"
      onClick={() => openCommandPalette()}
      className="sn-bar-search chrome-glaze chrome-glaze--control pointer-events-auto"
    >
      <MagnifyingGlass size={15} weight="bold" className="sn-bar-search-glyph" />
      <span data-titlebar-search-label className="sn-bar-search-label">
        <span className="sn-bar-search-placeholder">{t('common-search')}</span>
        <kbd className="sn-bar-search-key">{keyHint}</kbd>
      </span>
    </button>
  );
}
