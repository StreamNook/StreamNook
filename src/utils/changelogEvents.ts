/**
 * The popup lives in `App`, which also decides when it opens after an update. Settings, the
 * command palette and the update notification only ask for it, so there is one changelog surface.
 */
export const OPEN_CHANGELOG_EVENT = 'streamnook:open-changelog';

export interface OpenChangelogDetail {
  /** Which release to open on. Omitted means the installed version. */
  version?: string;
}

export function requestChangelog(version?: string): void {
  window.dispatchEvent(
    new CustomEvent<OpenChangelogDetail>(OPEN_CHANGELOG_EVENT, { detail: { version } }),
  );
}
