import { useSyncExternalStore } from 'react';
import { useAppStore } from '../stores/AppStore';
import { IS_MOBILE, isPortrait, onOrientationChange } from '../utils/platform';

const watchNothing = () => () => {};
const neverTall = () => false;

/**
 * The setting is on and the window is taller than it is wide. It follows the
 * window, not the monitor. Hidden chat stays hidden, and Compact View keeps its
 * own layout. Phones have their own portrait layout and never use this.
 */
export const useVerticalLayout = (): boolean => {
  const enabled = useAppStore((s) => !IS_MOBILE && s.settings.vertical_screens?.enabled === true);
  const applies = useAppStore((s) => !s.isTheaterMode && s.chatPlacement !== 'hidden');
  // A resize fires many times a second while a window edge is dragged; the
  // snapshot is a boolean, so a caller only re-renders when the shape crosses
  // square.
  const tall = useSyncExternalStore(enabled ? onOrientationChange : watchNothing, enabled ? isPortrait : neverTall);
  return enabled && applies && tall;
};

export const useVerticalHidesTitleBar = (): boolean => {
  const vertical = useVerticalLayout();
  const hide = useAppStore((s) => s.settings.vertical_screens?.hide_title_bar ?? true);
  return vertical && hide;
};

export const useVerticalHidesSidebar = (): boolean => {
  const vertical = useVerticalLayout();
  const hide = useAppStore((s) => s.settings.vertical_screens?.hide_sidebar ?? true);
  return vertical && hide;
};
