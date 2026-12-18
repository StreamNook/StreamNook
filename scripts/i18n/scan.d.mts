export interface Finding {
  file: string;
  line: number;
  kind: string;
  text: string;
}

export interface AllowlistEntry {
  file: string;
  text?: string;
  kind?: string;
  reason: string;
  count?: number;
}

export const ROOT: string;
export const SRC: string;
export const LOCALES_DIR: string;
export const LOCALES: string[];
export const ALLOWLIST_PATH: string;
export const UNTRANSLATED_WORDS: { words: string[]; reason: string }[];
export function slugifyKey(raw: string): string;
export function descKey(raw: string): string;
export function needsTranslation(text: string): boolean;
export function catalogKeys(locale?: string): Set<string>;
export function readAllowlist(): AllowlistEntry[];
export function repoPath(file: string): string;
export function sourceFiles(directory?: string): string[];
export function scanSource(path: string, text: string, keys: Set<string>): Finding[];
export function scanFiles(files: string[], options?: { keys?: Set<string>; allowlist?: AllowlistEntry[] }): Map<string, Finding[]>;
