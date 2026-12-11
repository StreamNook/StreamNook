// What the app's own Stop controls send and say when Autopilot is the drops
// provider. Stop names the campaign it shows. In Missing badges or All drops,
// Autopilot (0.5.11 and later) stops collecting and holds there until Resume on
// its Right now card, and Skip goes last; an older Autopilot just stops.

/** The toast every Stop route shows while an Autopilot that can resume is running a mode. */
export const AUTOPILOT_PAUSED_TOAST =
  'Autopilot is paused. Press Resume on its Right now card to carry on.';

/** The toast of a plain stop on the Drops page. */
export const DROPS_PAGE_STOP_TOAST = 'Autopilot stopped.';

let autopilotResumes = false;

/** Whether the running Autopilot's status carries the stop and skip fields,
 *  which is what tells a build that can resume from an older one. */
export function setAutopilotResumes(resumes: boolean): void {
  autopilotResumes = resumes;
}

/** The toast of a plain stop on a game's own control (Home, chat). */
export function stoppedCollectingToast(game: string): string {
  return `Stopped collecting ${game} drops.`;
}

/** The args of a `drops.stop` action: the campaign the control shows, when it
 *  knows one. An older Autopilot ignores the key. */
export function stopArgs(campaignId?: string | null): { campaign_id?: string } {
  return campaignId ? { campaign_id: campaignId } : {};
}

/** The toast for a Stop: the route's own words, or the paused sentence while
 *  Autopilot is on in Missing badges or All drops and can resume. */
export function stopToast(
  drops: { collect_missing_badges?: boolean; automation_enabled?: boolean } | null | undefined,
  plain: string,
  resumes: boolean = autopilotResumes,
): string {
  const inMode = drops?.collect_missing_badges || drops?.automation_enabled;
  if (!inMode) return plain;
  return resumes ? AUTOPILOT_PAUSED_TOAST : DROPS_PAGE_STOP_TOAST;
}
