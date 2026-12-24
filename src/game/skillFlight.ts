// How long thrown skills travel. The projectile leaves the hand at the hit frame of the cast animation and its
// damage lands when it arrives, as in TFT, so the flight is long enough to see.

/** Skills that are one projectile: world units per second. */
export const THROWN: Readonly<Record<string, number>> = {
  DA_Teemo19: 14,
  DA_Ziggs19: 14,
  DA_Syndra19: 20,
  DA_Yuumi19: 17,
  DA_Elise19: 20,
  DA_Galio19: 16,
  DA_Gnar19: 18,
  DA_Ezreal19: 26,
  DA_Draven19: 17,
  DA_Zoe19: 20,
};

/** Taliyah's wave crosses the board in this time and hits each enemy as it reaches them. */
export const SURF_SECONDS = 0.7;

export function flightTime(from: { x: number; z: number }, to: { x: number; z: number }, speed: number, min = 0.16): number {
  return Math.max(min, Math.min(1.1, Math.hypot(from.x - to.x, from.z - to.z) / speed));
}
