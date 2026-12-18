// Where one Left-arrow press on a live stream should take the playhead: back
// inside what the live playlist still holds, or over to the recording.

export interface LiveKeyRewindInput {
  currentTime: number;
  step: number;
  bufferStart: number;
  bufferEnd: number;
  /** Start of the live playlist's sliding window, when known. hls.js jumps a
   *  playhead that sits before it straight back to the live edge (SN-910). */
  windowStart: number | null;
  maxBehind: number;
}

export type LiveKeyRewind = { kind: 'seek'; to: number } | { kind: 'recording' };

const MARGIN = 1;

export function liveKeyRewind(i: LiveKeyRewindInput): LiveKeyRewind {
  const floor = Math.max(i.bufferStart + 0.5, i.windowStart != null ? i.windowStart + MARGIN : -Infinity, i.bufferEnd - i.maxBehind + MARGIN);
  const desired = i.currentTime - i.step;
  if (desired >= floor) return { kind: 'seek', to: desired };
  if (i.currentTime - floor >= MARGIN) return { kind: 'seek', to: floor };
  return { kind: 'recording' };
}
