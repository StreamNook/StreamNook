// Development-only: switch off React 19's per-element dev instrumentation (Performance
// Tracks and owner tasks) before react-dom evaluates. This module MUST stay the first
// import in main.tsx, or react-dom is pulled in before it runs. Set localStorage
// 'sn-react-devtracks' = '1' before reload to keep the instrumentation for profiling.
if (import.meta.env.DEV) {
  let keep = false;
  try {
    keep = localStorage.getItem('sn-react-devtracks') === '1';
  } catch {
    keep = false;
  }
  if (!keep) {
    const c = console as unknown as Record<string, unknown>;
    c.timeStamp = undefined;
    c.createTask = undefined;
  }
}

export {};
