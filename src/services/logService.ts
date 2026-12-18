import { invoke } from '@tauri-apps/api/core';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const originalConsole = {
    log: console.log.bind(console),
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
};

const extractCategory = (message: string): { category: string; cleanMessage: string } => {
    const match = message.match(/^\[([^\]]+)\]\s*(.*)$/);
    if (match) {
        return { category: match[1], cleanMessage: match[2] };
    }
    return { category: 'App', cleanMessage: message };
};

// Forward queue: a library warn/error storm prints dozens of lines in one tick, so
// lines coalesce for up to 500ms into a single batched invoke; the cap flushes a
// storm early and pagehide flushes teardown. Worst case a hard webview crash
// loses the last <=500ms of lines; the Rust side keeps its own log.
type QueuedForwardLine = {
    level: LogLevel;
    category: string;
    message: string;
    data: string | null;
};
const forwardQueue: QueuedForwardLine[] = [];
let forwardTimer: ReturnType<typeof setTimeout> | null = null;
const FORWARD_FLUSH_MS = 500;
const FORWARD_QUEUE_CAP = 200;

const flushForwardQueue = (): void => {
    if (forwardTimer !== null) {
        clearTimeout(forwardTimer);
        forwardTimer = null;
    }
    if (forwardQueue.length === 0) return;
    const entries = forwardQueue.splice(0);
    Promise.resolve()
        .then(() => invoke('log_messages_batch', { entries }))
        .catch((err) => {
            originalConsole.warn('[LogService] Failed to forward log batch to Rust:', err);
        });
};

try {
    window.addEventListener('pagehide', flushForwardQueue);
} catch {
    /* non-DOM context */
}

const MAX_SERIALIZE_DEPTH = 6;
const MAX_SERIALIZE_KEYS = 50;
const MAX_SERIALIZE_ARRAY = 50;
const MAX_SERIALIZED_CHARS = 16_384;

type ErrorLike = {
    name?: unknown;
    message?: unknown;
    stack?: unknown;
    code?: unknown;
    cause?: unknown;
    errors?: unknown;
};

const isErrorLike = (value: unknown): value is ErrorLike => {
    if (!value || typeof value !== 'object') return false;
    if (value instanceof Error) return true;
    if (typeof DOMException !== 'undefined' && value instanceof DOMException) return true;
    try {
        const tag = Object.prototype.toString.call(value);
        return tag === '[object Error]' || tag === '[object DOMException]';
    } catch {
        return false;
    }
};

const formatErrorHeadline = (err: ErrorLike): string => {
    let name = '';
    let message = '';
    try {
        if (typeof err.name === 'string') name = err.name;
    } catch { /* ignore */ }
    try {
        if (typeof err.message === 'string') message = err.message;
    } catch { /* ignore */ }
    if (name && message) return `${name}: ${message}`;
    if (message) return message;
    if (name) return name;
    try {
        return String(err);
    } catch {
        return '[Error]';
    }
};

/**
 * Bounded, circular-safe JSON serializer that preserves non-enumerable Error
 * and DOMException fields (name, message, stack, code, cause, errors), honors
 * Date/URL/prototype toJSON(), and short-circuits DOM nodes / Window so React
 * fiber trees cannot stall the UI thread or flood the log file.
 */
export const serializeLogData = (data: unknown): string => {
    const ancestors = new WeakSet<object>();

    const normalize = (value: unknown, depth: number): unknown => {
        if (typeof value === 'bigint') {
            return value.toString();
        }
        if (typeof value === 'symbol') {
            return value.toString();
        }
        if (value === null || typeof value !== 'object') {
            return value;
        }
        if (typeof Window !== 'undefined' && value instanceof Window) {
            return '[Window]';
        }
        if (typeof Node !== 'undefined' && value instanceof Node) {
            if (value.nodeType === 1) {
                const tag = (value as Element).tagName?.toLowerCase() || 'element';
                return `[Element <${tag}>]`;
            }
            return `[Node ${value.nodeName || 'unknown'}]`;
        }
        if (value instanceof RegExp) {
            return String(value);
        }
        if (ancestors.has(value)) {
            return '[Circular]';
        }
        if (depth >= MAX_SERIALIZE_DEPTH) {
            return '[MaxDepth]';
        }

        ancestors.add(value);
        try {
            if (isErrorLike(value)) {
                const out: Record<string, unknown> = {};
                try {
                    if (typeof value.name === 'string' && value.name) out.name = value.name;
                } catch { /* ignore getter throw */ }
                try {
                    if (typeof value.message === 'string') out.message = value.message;
                } catch { /* ignore getter throw */ }
                try {
                    if (typeof value.stack === 'string' && value.stack) out.stack = value.stack;
                } catch { /* ignore getter throw */ }
                try {
                    if (value.code !== undefined && value.code !== 0) {
                        out.code = normalize(value.code, depth + 1);
                    }
                } catch { /* ignore getter throw */ }
                try {
                    if (value.cause !== undefined) {
                        out.cause = normalize(value.cause, depth + 1);
                    }
                } catch { /* ignore getter throw */ }
                try {
                    if (Array.isArray(value.errors)) {
                        out.errors = normalize(value.errors, depth + 1);
                    }
                } catch { /* ignore getter throw */ }
                let ownKeys: string[] = [];
                try {
                    ownKeys = Object.keys(value);
                } catch { /* ignore */ }
                const limit = Math.min(ownKeys.length, MAX_SERIALIZE_KEYS);
                for (let i = 0; i < limit; i++) {
                    const key = ownKeys[i];
                    if (!(key in out)) {
                        try {
                            out[key] = normalize((value as Record<string, unknown>)[key], depth + 1);
                        } catch {
                            out[key] = '[Unserializable]';
                        }
                    }
                }
                if (ownKeys.length > MAX_SERIALIZE_KEYS) {
                    out['[truncated]'] = `+${ownKeys.length - MAX_SERIALIZE_KEYS} more keys`;
                }
                return out;
            }

            if (Array.isArray(value)) {
                const limit = Math.min(value.length, MAX_SERIALIZE_ARRAY);
                const items: unknown[] = [];
                for (let i = 0; i < limit; i++) {
                    items.push(normalize(value[i], depth + 1));
                }
                if (value.length > MAX_SERIALIZE_ARRAY) {
                    items.push(`...(+${value.length - MAX_SERIALIZE_ARRAY} more)`);
                }
                return items;
            }

            // Honor Date.prototype.toJSON, URL.prototype.toJSON, and custom toJSON().
            let toJsonFn: unknown;
            try {
                toJsonFn = (value as { toJSON?: unknown }).toJSON;
            } catch {
                toJsonFn = undefined;
            }
            if (typeof toJsonFn === 'function') {
                try {
                    const jsonVal = (toJsonFn as () => unknown).call(value);
                    if (jsonVal !== value) {
                        return normalize(jsonVal, depth + 1);
                    }
                } catch {
                    return '[Unserializable]';
                }
            }

            let ownKeys: string[] = [];
            try {
                ownKeys = Object.keys(value);
            } catch {
                return '[Unserializable]';
            }
            const out: Record<string, unknown> = {};
            const limit = Math.min(ownKeys.length, MAX_SERIALIZE_KEYS);
            for (let i = 0; i < limit; i++) {
                const key = ownKeys[i];
                try {
                    out[key] = normalize((value as Record<string, unknown>)[key], depth + 1);
                } catch {
                    out[key] = '[Unserializable]';
                }
            }
            if (ownKeys.length > MAX_SERIALIZE_KEYS) {
                out['[truncated]'] = `+${ownKeys.length - MAX_SERIALIZE_KEYS} more keys`;
            }
            return out;
        } finally {
            ancestors.delete(value);
        }
    };

    try {
        const json = JSON.stringify(normalize(data, 0)) ?? 'null';
        if (json.length > MAX_SERIALIZED_CHARS) {
            return `${json.slice(0, MAX_SERIALIZED_CHARS)}... [truncated]`;
        }
        return json;
    } catch {
        try {
            return JSON.stringify(String(data));
        } catch {
            return '["[Unserializable]"]';
        }
    }
};

// Forward log to Rust backend. Exported so utils/logger.ts can forward its
// lines directly: Logger binds the native console at module load (before
// initLogCapture patches it), so its output never reaches the patched console
// and this is its only path into the backend log file.
export const forwardToRust = async (level: LogLevel, args: unknown[]): Promise<void> => {
    if (args.length === 0) return;
    try {
        const first = args[0];
        let category: string;
        let message: string;
        let dataArgs: unknown[] | undefined;

        if (typeof first === 'string') {
            const parsed = extractCategory(first);
            category = parsed.category;
            message = parsed.cleanMessage || first;
            dataArgs = args.length > 1 ? args.slice(1) : undefined;
        } else {
            category = 'App';
            if (isErrorLike(first)) {
                message = formatErrorHeadline(first);
            } else {
                try {
                    message = String(first);
                } catch {
                    message = '[Unserializable]';
                }
            }
            dataArgs = args;
        }

        forwardQueue.push({
            level,
            category,
            message,
            data: dataArgs ? serializeLogData(dataArgs) : null,
        });
        if (forwardQueue.length >= FORWARD_QUEUE_CAP) {
            flushForwardQueue();
        } else if (forwardTimer === null) {
            forwardTimer = setTimeout(flushForwardQueue, FORWARD_FLUSH_MS);
        }
    } catch (err) {
        originalConsole.warn('[LogService] Failed to queue log for Rust:', err);
    }
};

// Only warn and error are forwarded to the Rust backend for local storage and crash logging.
export const initLogCapture = (): void => {
    console.log = (...args: unknown[]) => {
        originalConsole.log(...args);
    };

    console.info = (...args: unknown[]) => {
        originalConsole.info(...args);
    };

    console.warn = (...args: unknown[]) => {
        forwardToRust('warn', args);
        originalConsole.warn(...args);
    };

    console.error = (...args: unknown[]) => {
        forwardToRust('error', args);
        originalConsole.error(...args);
    };
};

export const trackActivity = async (action: string): Promise<void> => {
    try {
        await invoke('track_activity', { action });
    } catch (err) {
        originalConsole.warn('[LogService] Failed to track activity:', err);
    }
};

