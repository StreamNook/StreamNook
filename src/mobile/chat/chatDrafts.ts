export const MAX_ROOM_DRAFTS = 32;

export function capRoomDrafts(out: Record<string, { text: string }>, keepKey: string): void {
  const keys = Object.keys(out);
  let count = keys.length;
  for (let i = 0; i < keys.length && count > MAX_ROOM_DRAFTS; i++) {
    if (keys[i] !== keepKey) {
      delete out[keys[i]];
      count--;
    }
  }
}
