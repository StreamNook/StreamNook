// A raid opens the raided stream with the viewer's current session volume instead of Start volume.

const RAID_CARRY_MS = 20000;
let audioCarryAt = 0;

export function carrySessionAudioToNextStream(now = Date.now()): void {
  audioCarryAt = now;
}

export function takeSessionAudioCarry(now = Date.now()): boolean {
  const live = audioCarryAt > 0 && now - audioCarryAt <= RAID_CARRY_MS;
  audioCarryAt = 0;
  return live;
}
