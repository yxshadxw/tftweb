// Skill-cast timing derived from the modelviewer.lol `tft.json` clipRows ("abilities" group).
// The clip durations are measured from the real Set 19 animation files, so the combat engine can hold a champion
// in its cast pose for the animation and land the damage at the cast point instead of instantly.

export interface ClipRowLite {
  key: string;
  duration?: number;
  group?: string;
  label?: string;
}

export type CastTimingSource = 'abilities' | 'any-spell' | 'attack2' | 'default';

export interface CastTiming {
  /** Name of the animation clip that visualises the cast, or null when only the default timing is known. */
  clip: string | null;
  /** Raw duration of that clip in seconds (0 when unknown). */
  clipSeconds: number;
  /** How long the champion is locked in the cast pose (no movement, no auto-attacks). */
  lockSeconds: number;
  /** Delay between the cast starting and the ability effect landing. */
  hitDelaySeconds: number;
  source: CastTimingSource;
}

export const DEFAULT_CAST_TIMING: CastTiming = {
  clip: null,
  clipSeconds: 0,
  lockSeconds: 0.9,
  hitDelaySeconds: 0.38,
  source: 'default',
};

const NOT_A_CAST = /(toidle|intoidle|to_idle|into_idle|spell_exit|activation|traitactivation|combineceremony|recall|dance|death|ceremony|celebration|idle|run)/i;
const SPELL_NAME = /(spell|ewarpattack|demonwindup|roar|ability|[qwer]activate|[qwer]dash)/i;
// Same priority the rig uses when binding the "cast" action, so the timing always describes the clip that actually plays.
const CAST_PRIORITY: readonly RegExp[] = [
  /_spell$/i,
  /spell1a|spell1$|spell$/i,
  /spell_loop/i,
  /spell_intro/i,
  /spell2/i,
  /ewarpattack01/i,
];
// Parts that finish or return from an ability, and parts that begin one (used when no priority name matches).
const CAST_TAIL_PART = /(end\d*$|exit|back$|out$|hit$|short$|fire$|shooting|loop|land|finale)/i;
const CAST_HEAD_PART = /(cast|windup|start|enter|charge|deploy|full|dash|jump|blink)/i;

function usable(row: ClipRowLite): boolean {
  return Number.isFinite(row.duration) && (row.duration ?? 0) > 0 && !NOT_A_CAST.test(row.key);
}

function pickByPriority(rows: readonly ClipRowLite[]): ClipRowLite | null {
  for (const rx of CAST_PRIORITY) {
    const hit = rows.find((r) => rx.test(r.key));
    if (hit) return hit;
  }
  // Multi-part abilities (wind-up / dash / end / back clips): take the clip that starts the cast, never a tail or return clip.
  const mainParts = rows.filter((r) => !CAST_TAIL_PART.test(r.key));
  const starter = mainParts.find((r) => CAST_HEAD_PART.test(r.key));
  if (starter) return starter;
  return mainParts[0] ?? rows[0] ?? null;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function deriveCastTiming(rows: readonly ClipRowLite[] | undefined | null): CastTiming {
  if (!rows || rows.length === 0) return DEFAULT_CAST_TIMING;

  const abilityRows = rows.filter((r) => r.group === 'abilities' && usable(r));
  const abilityPick = pickByPriority(abilityRows);
  if (abilityPick) return build(abilityPick, 'abilities', 1.3);

  const spellRows = rows.filter((r) => SPELL_NAME.test(r.key) && usable(r));
  const spellPick = pickByPriority(spellRows);
  if (spellPick) return build(spellPick, 'any-spell', 1.3);

  // Champions whose upstream model ships no spell clip fall back to their second attack animation.
  const attack2 = rows.find((r) => /attack0?2/i.test(r.key) && !/(toidle|to_idle|start$)/i.test(r.key) && usable(r));
  if (attack2) return build(attack2, 'attack2', 1.0);

  return DEFAULT_CAST_TIMING;
}

function build(row: ClipRowLite, source: CastTimingSource, maxLock: number): CastTiming {
  const clipSeconds = row.duration ?? 0;
  const lockSeconds = clamp(clipSeconds, 0.6, maxLock);
  return {
    clip: row.key,
    clipSeconds,
    lockSeconds,
    hitDelaySeconds: clamp(lockSeconds * 0.42, 0.25, 0.6),
    source,
  };
}

const registry = new Map<string, CastTiming>();

export function registerCastTiming(mvId: string, rows: readonly ClipRowLite[] | undefined | null): CastTiming {
  const timing = deriveCastTiming(rows);
  registry.set(mvId, timing);
  return timing;
}

export function getCastTimingForModel(mvId: string | null | undefined): CastTiming {
  if (!mvId) return DEFAULT_CAST_TIMING;
  return registry.get(mvId) ?? DEFAULT_CAST_TIMING;
}
