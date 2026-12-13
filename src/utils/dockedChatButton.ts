// The solo player's chat button in the window: docked chat away, or back where it was.
import { useAppStore } from '../stores/AppStore';
import { injectPlyrControl } from './plyrControls';

const DOCKED_CHAT_ATTR = 'data-streamnook-dockchat';

const ICON =
  'class="plyr__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" style="fill:none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

const CHAT_HTML = `
  <svg ${ICON}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>
  <span class="plyr__tooltip" role="tooltip">Hide chat</span>
`;

const SIDE_KEY = 'sn-chat-side';
const SIDES = ['right', 'left', 'bottom'];

/** Puts docked chat away, or brings it back where it was. */
export function toggleDockedChat(): void {
  const { settings, updateSettings } = useAppStore.getState();
  const at = settings.chat_placement;
  if (at === 'hidden') {
    const last = localStorage.getItem(SIDE_KEY) ?? '';
    void updateSettings({ ...settings, chat_placement: SIDES.includes(last) ? last : 'right' });
    return;
  }
  localStorage.setItem(SIDE_KEY, at);
  void updateSettings({ ...settings, chat_placement: 'hidden' });
}

function paint(btn: Element | null, hidden: boolean): void {
  if (!btn) return;
  const label = hidden ? 'Show chat' : 'Hide chat';
  btn.setAttribute('aria-label', label);
  const tip = btn.querySelector('.plyr__tooltip');
  if (tip) tip.textContent = label;
}

export function mountDockedChatButton(container: HTMLElement): () => void {
  const hidden = () => useAppStore.getState().settings.chat_placement === 'hidden';
  const cancel = injectPlyrControl(container, {
    attr: DOCKED_CHAT_ATTR,
    className: '',
    html: CHAT_HTML,
    onClick: toggleDockedChat,
    place: (controls) => {
      const fullscreen = controls.querySelector(':scope > [data-plyr="fullscreen"]');
      return fullscreen ? { before: fullscreen } : null;
    },
    onInserted: (btn) => paint(btn, hidden()),
  });
  const unsubscribe = useAppStore.subscribe((s, prev) => {
    if (s.settings.chat_placement === prev.settings.chat_placement) return;
    paint(container.querySelector(`[${DOCKED_CHAT_ATTR}]`), hidden());
  });
  return () => {
    cancel();
    unsubscribe();
  };
}
