export type RustSink = 'TITLE' | 'TRAY' | 'OSNOTIF' | 'CHAT' | 'ERR' | 'RETURN' | 'DISCORD' | 'IMAGE' | 'CATALOG' | 'DYNKEY' | 'KEY';

export interface RustFinding {
  file: string;
  line: number;
  sink: RustSink;
  text: string;
}

export interface RustScanResult {
  findings: RustFinding[];
  keyProblems: RustFinding[];
}

export interface RustAllowlistEntry {
  file: string;
  text: string;
  reason: string;
  note?: string;
}

export type KeySets = Record<string, Set<string>>;

export const RUST_ROOTS: string[];
export const BASELINE_PATH: string;
export const ALLOWLIST_PATH: string;
export const ALLOWLIST_REASONS: string[];
export const SINKS: RustSink[];
export const BRAND_WORDS: string[];
export const RUST_KEY_PREFIXES: string[];
export const ERR_SERVICE_FILES: string[];
export const CATALOG_JSON_FILES: string[];
export function repoRel(file: string): string;
export function rustSourceFiles(): string[];
export function isEnglish(raw: string): boolean;
export function lexRust(text: string): { masked: string; literals: Map<number, { start: number; end: number; value: string; byte: boolean }> };
export function matchBracket(masked: string, open: number): number;
export function readKeySets(): KeySets;
export function scanRustSource(rel: string, source: string, keySets?: KeySets): RustScanResult;
export function scanRustFile(file: string, keySets?: KeySets): RustScanResult;
export function readRustAllowlist(): RustAllowlistEntry[];
export function scanRustFiles(files?: string[], options?: { keySets?: KeySets; allowlist?: RustAllowlistEntry[] }): Map<string, RustScanResult>;
