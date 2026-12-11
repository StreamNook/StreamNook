/**
 * Centralized Logger that respects user diagnostic settings: warn() and error()
 * always log, info() reaches the log file only while diagnostics are on, and
 * debug() prints only in verbose console mode.
 */

const originalConsole = {
  log: console.log.bind(console),
  info: console.info.bind(console),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};

// Because those bindings are taken at module load (before logService's
// initLogCapture patches console), Logger output never reaches the patched
// console and was invisible to the backend log file. warn/error forward
// directly instead (their only path, so no duplicate lines); info goes
// through a small batch queue gated on diagnosticsEnabled; debug never
// forwards (per-frame firehose). forwardToRust's failure handler uses its own
// native console binding, so there is no recursion.
import { forwardToRust } from '../services/logService';

const INFO_FLUSH_MS = 500;
const INFO_FLUSH_CAP = 200;
let pendingInfo: unknown[][] = [];
let infoFlushTimer: ReturnType<typeof setInterval> | null = null;

const flushInfoQueue = (): void => {
  if (pendingInfo.length === 0) {
    if (infoFlushTimer !== null) {
      clearInterval(infoFlushTimer);
      infoFlushTimer = null;
    }
    return;
  }
  const batch = pendingInfo.slice(0, INFO_FLUSH_CAP);
  const dropped = pendingInfo.length - batch.length;
  pendingInfo = [];
  for (const args of batch) {
    void forwardToRust('info', args);
  }
  if (dropped > 0) {
    void forwardToRust('warn', [`[Logger] dropped ${dropped} queued info lines (flood cap)`]);
  }
};

const queueInfoForward = (args: unknown[]): void => {
  pendingInfo.push(args);
  if (infoFlushTimer === null) {
    infoFlushTimer = setInterval(flushInfoQueue, INFO_FLUSH_MS);
  }
};

let diagnosticsEnabled = true;

// Console verbosity is SEPARATE from diagnostics. The file-based capture
// (llDiagnostics) does not depend on console output at all, so the per-frame
// debug firehose can be silenced in the console — which both makes the console
// readable AND removes a real source of webview main-thread jank (thousands of
// console writes/sec go through the devtools protocol and can stall the JS
// thread; a 1.6s tick gap was observed). Default OFF. Re-enable live from the
// devtools console with `__snConsole(true)`, or set the localStorage key.
let consoleVerbose = false;
try {
  consoleVerbose = localStorage.getItem('streamnook_console_verbose') === 'true';
} catch {
  /* localStorage unavailable */
}

export const setConsoleVerbose = (on: boolean): void => {
  consoleVerbose = on;
  try {
    localStorage.setItem('streamnook_console_verbose', String(on));
  } catch {
    /* ignore */
  }
  originalConsole.warn(`[Logger] console verbose = ${on}`);
};
try {
  (window as unknown as { __snConsole?: (on: boolean) => void }).__snConsole = setConsoleVerbose;
} catch {
  /* no window */
}

// Read at module load so the cached choice holds before Tauri settings are loaded.
try {
  const cached = localStorage.getItem('streamnook_diagnostics_enabled');
  if (cached !== null) {
    diagnosticsEnabled = cached === 'true';
  }
} catch {
  /* localStorage unavailable */
}



export const setDiagnosticsEnabled = (enabled: boolean): void => {
  diagnosticsEnabled = enabled;
  try {
    localStorage.setItem('streamnook_diagnostics_enabled', String(enabled));
  } catch {
    /* ignore */
  }
};

export const isDiagnosticsEnabled = (): boolean => diagnosticsEnabled;

export const Logger = {
  debug: (...args: unknown[]): void => {
    // Console firehose gated behind consoleVerbose (default OFF), NOT
    // diagnosticsEnabled — the file capture is independent and stays full.
    if (consoleVerbose) {
      originalConsole.log(...args);
    }
  },

  info: (...args: unknown[]): void => {
    if (consoleVerbose) {
      originalConsole.info(...args);
    }
    if (diagnosticsEnabled) {
      queueInfoForward(args);
    }
  },

  warn: (...args: unknown[]): void => {
    originalConsole.warn(...args);
    void forwardToRust('warn', args);
  },

  error: (...args: unknown[]): void => {
    originalConsole.error(...args);
    void forwardToRust('error', args);
  },
};

export default Logger;
