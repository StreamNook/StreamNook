import { useAppStore } from '../stores/AppStore';
import { confettiClearMs } from '../utils/confettiClear';

export function useConfettiClearMs(): number | null {
  return useAppStore((s) => confettiClearMs(s.settings.chat_design));
}
