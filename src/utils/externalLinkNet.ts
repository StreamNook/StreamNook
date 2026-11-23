// A plain `<a href="https://..." target="_blank">` that no handler took opens
// in the viewer's browser, on every platform.
//
// The webview's own handling of `target="_blank"` differs by platform: some
// open the page externally, others ignore the click, so the link looks dead.
// The host's links go through `ExternalAnchor` or their own handlers and call
// preventDefault, so they never reach this. Plugin panels cannot import
// either; the Ad-Free Playback guide link was one of those plain anchors.
// This catches the click at the document, after every React handler has run.
import { openExternal } from './openExternal';

/** The url a click should open in the browser, or null to leave it alone. */
export function externalLinkTarget(e: MouseEvent): string | null {
  if (e.defaultPrevented) return null;
  if (e.type === 'click' && e.button !== 0) return null;
  if (e.type === 'auxclick' && e.button !== 1) return null;
  const el = e.target;
  if (!(el instanceof Element)) return null;
  const anchor = el.closest('a[href]');
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if (anchor.target !== '_blank') return null;
  if (anchor.protocol !== 'https:' && anchor.protocol !== 'http:') return null;
  return anchor.href;
}

let installed = false;

export function installExternalLinkNet(): void {
  if (installed) return;
  installed = true;
  const onClick = (e: MouseEvent) => {
    const url = externalLinkTarget(e);
    if (!url) return;
    e.preventDefault();
    void openExternal(url);
  };
  document.addEventListener('click', onClick);
  document.addEventListener('auxclick', onClick);
}
