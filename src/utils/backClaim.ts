// The phones' Back button, claimed for a moment by something drawn inside a
// screen (Settings > Chat > Badge order while a row is picked up or selected
// for a swap, SN-296). Back then puts that away instead of closing the
// screen. The newest claim answers first; a claim that answers false passes
// Back on. navStore.handleBack (the phone shell) and inPlaceBack.ts (the
// adapted desktop shell) ask here before they close Settings.
const claims: Array<() => boolean> = [];

/** Claims Back until the returned release is called. */
export function claimBack(onBack: () => boolean): () => void {
  claims.push(onBack);
  return () => {
    const at = claims.lastIndexOf(onBack);
    if (at !== -1) claims.splice(at, 1);
  };
}

/** Offers Back to the claims, newest first; true when one took it. */
export function runBackClaim(): boolean {
  for (let i = claims.length - 1; i >= 0; i--) {
    if (claims[i]()) return true;
  }
  return false;
}
