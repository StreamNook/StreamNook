// Types for the plugin host UI. Mirrors the Rust types in
// src-tauri/src/plugin_host/ and the contract in docs/plugins/.

import type { TranslateFn } from '../i18n';

export type PluginTier = 'A' | 'B' | 'C';

export interface GrantedCaps {
  events: string[];
  host_methods: string[];
  credentials: string[];
  network: string;
  ui: string[];
  actions?: string[];
  status?: string[];
  provides?: string[];
}

/** Why an installed plugin is not running (Rust: `OffReason`, tagged by `kind`). */
export type PluginOffReason =
  | { kind: 'you' }
  | { kind: 'crashed'; at: number; crashes: number; detail: string; retried?: boolean }
  | { kind: 'needs_app'; version: string }
  | { kind: 'permission'; what: string }
  | { kind: 'unknown' };

export type PluginState = 'on' | 'starting' | 'retrying' | 'off';

/** A prompt a plugin put into its status slot; the host renders it at the plugin's home. */
export interface PluginPrompt {
  title: string;
  body: string;
  action?: { label: string; action_id: string; args?: unknown };
}

/** Rust decides this; the UI only presents it. */
export interface PluginStatus {
  state: PluginState;
  /** Seconds until a crash-backoff restart, while `state` is `retrying`. */
  retry_in_secs: number | null;
  /** Unix milliseconds of that restart, for a live countdown. */
  retry_at_ms: number | null;
  reason: PluginOffReason | null;
  /** The plugin's own one-line status, at most 80 characters. */
  summary: string | null;
  prompt: PluginPrompt | null;
  /** Set when the plugin's own panel could not load in a window. */
  ui_error: string | null;
}

/** Where the plugin's own controls live: a host slot id and the place's name. */
export interface PluginHome {
  slot: string;
  place: string;
}

export interface PluginInfo {
  id: string;
  name: string;
  version: string;
  author: string;
  tier: PluginTier;
  description: string;
  homepage: string | null;
  enabled: boolean;
  running: boolean;
  /** Runtime kind: "process" (separate executable) or "ui" (in-app module).
   *  For ui plugins, running mirrors enabled (the frontend loads them). */
  kind: 'process' | 'ui';
  /** True when the plugin contributes an in-app UI module the frontend loads:
   *  a ui plugin, or a process plugin with a ui_entry (hybrid). */
  has_ui: boolean;
  source: string;
  granted: GrantedCaps;
  credential_consent: Record<string, string>;
  has_panel: boolean;
  status: PluginStatus;
  home: PluginHome | null;
  keywords: string[];
  /** True when the plugin's data folder holds something an uninstall removes. */
  data_has_content: boolean;
}

export type CatalogUpdateState = 'none' | 'available' | 'needs_app';

export interface CatalogEntry extends IndexEntry {
  installed_version: string | null;
  update: CatalogUpdateState;
  /** The StreamNook version this entry needs when the running app is older. */
  needs_app: string | null;
}

export interface CatalogSource {
  url: string;
  name: string;
  official: boolean;
  entries: CatalogEntry[];
  unavailableHere: number;
  platform: string;
  /** Set when this source could not be read; `entries` then holds its last good list. */
  error: string | null;
}

export interface CatalogUpdate {
  id: string;
  name: string;
  version: string;
  source_url: string;
}

export interface Catalog {
  sources: CatalogSource[];
  updates: CatalogUpdate[];
}

export type InstallPhase = 'downloading' | 'checking' | 'installing';

export interface InstallProgress {
  plugin_id: string;
  phase: InstallPhase;
  percent: number | null;
}

export interface SourceInfo {
  url: string;
  name: string;
  operator: string;
  fingerprint: string;
  official: boolean;
}

/**
 * `entries` is already filtered to plugins this platform can install.
 * `unavailableHere` is how many the filter removed: "your sources are
 * unreachable" and "nothing is built for your platform yet" need different
 * words, and both otherwise arrive as an empty array.
 */
export interface SourceListing {
  entries: IndexEntry[];
  unavailableHere: number;
  /** The `<os>-<arch>` the filter tested against, e.g. `linux-x86_64`. */
  platform: string;
}

export interface IndexEntry {
  id: string;
  name: string;
  version: string;
  tier: PluginTier;
  description: string;
  homepage: string | null;
  host_min: string;
  released_at: string | null;
  keywords?: string[];
  author: { name: string; pubkey: string; previous_pubkeys?: string[]; verified?: boolean };
  artifact: { url: string; sha256: string; size?: number; signature_url: string };
  icon_url?: string | null;
  banner_url?: string | null;
  readme_url?: string | null;
  /** Raw markdown of the plugin's CHANGELOG.md; Rust fetches and parses it by plugin id. */
  changelog_url?: string | null;
  downloads?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  /** First-party (built by StreamNook). Drives the "official" badge. Approved
   *  third-party plugins leave this false; being in the index is their approval. */
  official?: boolean;
}

export interface PluginRelease {
  version: string;
  date: string | null;
  body: string;
}

export interface ChangelogReply {
  listed: boolean;
  has_changelog: boolean;
  index_version: string | null;
  releases: PluginRelease[];
}

/** `capabilities_changed` is true for a fresh install, an update that asks for
 *  more than the installed version was granted, or a new source. */
export interface InstallPreview {
  token: string;
  record: PluginInfo;
  capabilities_changed: boolean;
  source_changed: boolean;
  new_caps: GrantedCaps;
}

export interface ConsentSubject {
  name: string;
  author: string;
  version: string;
  tier: PluginTier;
  caps: GrantedCaps;
  sourceName: string;
  /// An unreviewed community source (adds a trust note).
  community: boolean;
  action: 'Install' | 'Enable' | 'Update';
  home?: PluginHome | null;
  /// On an update: only what the new version adds, marked "New" in the list.
  newCaps?: GrantedCaps;
  sourceChanged?: boolean;
}

/** Positive when a is newer than b. Semver-ish, tolerant of short versions. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((p) => parseInt(p, 10) || 0);
  const pb = b.split('.').map((p) => parseInt(p, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export interface PanelField {
  key: string;
  type:
    | 'toggle'
    | 'number'
    | 'select'
    | 'text'
    | 'string_list' // add-and-remove chip rows (not a textarea)
    | 'channel_list' // Twitch channel search picker (avatars, live dots)
    | 'slider' // range with a value readout
    | 'folder'; // directory path with a native browse dialog
  label: string;
  description?: string;
  default?: unknown;
  min?: number;
  max?: number;
  step?: number;
  /** Unit suffix shown next to a slider's value, e.g. "min". */
  unit?: string;
  /** Divides a slider's raw value for display (e.g. 60 to show seconds as minutes). */
  display_divisor?: number;
  placeholder?: string;
  options?: { value: string; label: string }[];
}

export interface PanelChannel {
  channel_id: string;
  channel_login: string;
  display_name: string;
}

export interface PanelSection {
  label?: string;
  description?: string;
  fields: PanelField[];
}

export interface PanelSchema {
  title: string;
  sections: PanelSection[];
}

export type PanelValues = Record<string, boolean | number | string | string[]>;

// The exact consent lines from docs/plugins/CAPABILITIES.md, rendered verbatim.
export function homeLine(home: PluginHome | null | undefined, t: TranslateFn): string | null {
  if (!home) return null;
  if (home.slot === 'drops.settings') return t('plugins-home-drops', { place: home.place });
  if (home.slot === 'integrations.settings') return t('plugins-home-integrations');
  return null;
}

export function consentButtonLabel(action: ConsentSubject['action'], t: TranslateFn): string {
  if (action === 'Install') return t('plugins-consent-install');
  if (action === 'Enable') return t('plugins-consent-enable');
  return t('plugins-consent-update');
}

export function capabilityLines(
  caps: GrantedCaps,
  t: TranslateFn,
  home?: PluginHome | null,
): { text: string; warning: boolean }[] {
  const lines: { text: string; warning: boolean }[] = [];
  const watchEvents = ['on_stream_start', 'on_stream_stop', 'on_channel_change', 'on_watch_tick'];
  if (caps.events.some((e) => watchEvents.includes(e))) {
    lines.push({ text: t('plugins-cap-watching'), warning: false });
  }
  if (caps.events.includes('on_followed_live')) {
    lines.push({ text: t('plugins-cap-followed-live'), warning: false });
  }
  if (caps.events.includes('on_chat_message')) {
    lines.push({ text: t('plugins-cap-chat-messages'), warning: false });
  }
  if (caps.events.includes('on_settings_change')) {
    lines.push({ text: t('plugins-cap-settings-change'), warning: false });
  }
  if (caps.host_methods.includes('get_followed_live')) {
    lines.push({ text: t('plugins-cap-ask-followed-live'), warning: false });
  }
  if (caps.host_methods.includes('set_upstream')) {
    lines.push({ text: t('plugins-cap-video-source'), warning: false });
  }
  if (caps.host_methods.includes('notify')) {
    lines.push({ text: t('plugins-cap-notify'), warning: false });
  }
  const placed = homeLine(home, t);
  if (placed) {
    lines.push({ text: placed, warning: false });
  } else if (caps.ui.includes('panel') || caps.host_methods.includes('register_panel')) {
    lines.push({ text: t('plugins-cap-settings-panel'), warning: false });
  }
  for (const kind of caps.credentials) {
    if (kind === 'twitch.android') {
      lines.push({
        text: t('plugins-cap-twitch-login'),
        warning: true,
      });
    }
  }
  if (caps.network === 'external') {
    lines.push({
      text: t('plugins-cap-network-external'),
      warning: false,
    });
  } else if (caps.network === 'none') {
    lines.push({ text: t('plugins-cap-network-none'), warning: false });
  }
  if (caps.provides && caps.provides.length > 0) {
    lines.push({ text: t('plugins-cap-built-in-controls'), warning: false });
  }
  return lines;
}

export const TIER_LABEL_KEY: Record<PluginTier, string> = {
  A: 'plugins-tier-standard',
  B: 'plugins-tier-extended',
  C: 'plugins-tier-advanced',
};
