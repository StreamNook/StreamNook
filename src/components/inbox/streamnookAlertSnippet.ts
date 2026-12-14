import type { StreamnookUserAlert } from '../../types';

const SNIPPET_MAX = 80;

export function streamnookAlertSnippet(alert: StreamnookUserAlert): string {
  const body = (alert.body ?? '').trim();
  return body.length > SNIPPET_MAX ? `${body.slice(0, SNIPPET_MAX)}...` : body;
}
