import { MagnifyingGlass } from 'phosphor-react';
import { useAppStore } from '../../stores/AppStore';
import { IS_MAC } from '../../utils/platform';
import { Tooltip } from '../ui/Tooltip';

export default function TitleBarSearch({ folded }: { folded: boolean }) {
  const openCommandPalette = useAppStore((s) => s.openCommandPalette);
  const keyHint = IS_MAC ? '⌘K' : 'Ctrl K';
  const ariaShortcut = IS_MAC ? 'Meta+K' : 'Control+K';

  if (folded) {
    return (
      <Tooltip content={`Search (${IS_MAC ? '⌘K' : 'Ctrl+K'})`} delay={200}>
        <button
          type="button"
          aria-label="Search"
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
      aria-label="Search"
      aria-keyshortcuts={ariaShortcut}
      data-tauri-drag-region="false"
      onClick={() => openCommandPalette()}
      className="sn-bar-search chrome-glaze chrome-glaze--control pointer-events-auto"
    >
      <MagnifyingGlass size={15} weight="bold" className="sn-bar-search-glyph" />
      <span data-titlebar-search-label className="sn-bar-search-label">
        <span className="sn-bar-search-placeholder">Search</span>
        <kbd className="sn-bar-search-key">{keyHint}</kbd>
      </span>
    </button>
  );
}
