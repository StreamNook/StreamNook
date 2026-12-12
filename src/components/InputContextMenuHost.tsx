import { useEffect } from 'react';

import { useContextMenuStore } from '../stores/contextMenuStore';
import { StreamContextMenu } from './StreamContextMenu';

/**
 * Replaces the webview's context menu with StreamNook's own, everywhere.
 * Mounted in BOTH roots: MultiChat popouts render MultiChatWindow rather than App (see main.tsx).
 */
export const InputContextMenuHost: React.FC = () => {
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable ||
        target.closest('input, textarea, [contenteditable]');

      if (isInput) {
        e.preventDefault();
        useContextMenuStore.getState().openInputMenu(e, target as HTMLElement);
        return;
      }

      const selection = window.getSelection();
      if (selection && selection.toString().trim().length > 0) {
        e.preventDefault();
        useContextMenuStore.getState().openSelectionMenu(e);
        return;
      }

      e.preventDefault();
    };

    document.addEventListener('contextmenu', handleContextMenu);
    return () => document.removeEventListener('contextmenu', handleContextMenu);
  }, []);

  return <StreamContextMenu />;
};

export default InputContextMenuHost;
