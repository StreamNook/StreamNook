/** The red dot that says live, beside a viewer count. */
export function LiveDot({ className = '' }: { className?: string }) {
  return <span className={`blend-live-dot ${className}`} aria-hidden />;
}
