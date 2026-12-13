// Quiet inline status notice shown when Twitch inventory sync failed and saved
// drop progress is being displayed from the local fallback cache.
import { ClockCounterClockwise } from 'phosphor-react';

interface InventoryStalePillProps {
  className?: string;
}

export function InventoryStalePill({ className = '' }: InventoryStalePillProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-full bg-textPrimary/[0.06] px-2.5 py-1 text-[11px] font-medium leading-tight text-textSecondary ${className}`.trim()}
    >
      <ClockCounterClockwise size={12} weight="bold" aria-hidden="true" className="shrink-0" />
      <span>Showing your saved progress while Twitch catches up</span>
    </div>
  );
}
