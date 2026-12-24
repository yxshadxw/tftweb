// Simulates every champion casting in the real combat engine and checks that skills land on their animation.
//   npx tsx tools/castmotion/check.ts
import { getCastVariant, type CastVariant } from '../../src/game/castTimings';
import { CHAMPIONS } from '../../src/game/data';
import { TftGameEngine } from '../../src/game/engine';
import { getModelViewerId } from '../../src/game/modelviewerMap';
import { THROWN } from '../../src/game/skillFlight';

const DT = 1 / 60;
let fails = 0;
const fail = (msg: string): void => {
  fails += 1;
  console.log('FAIL', msg);
};

let events: Array<{ uid: string; lock?: number; variant?: CastVariant }> = [];
let interrupted: string[] = [];
// Thrown skills: the projectile has to leave the hand on the hit frame; its damage lands after the flight.
let releases = 0;
const bridge = new Proxy({}, {
  get: (_t, key) =>
    key === 'onCast'
      ? (uid: string, _k: string, lock?: number, variant?: CastVariant) => events.push({ uid, lock, variant })
      : key === 'onCastInterrupted'
        ? (uid: string) => interrupted.push(uid)
        : key === 'onVfx'
          ? (ev: { champId?: string; flight?: number }) => { if (ev.flight && ev.champId && ev.champId in THROWN) releases += 1; }
          : () => undefined,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function setup(champId: string, star: 1 | 3): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const e = new TftGameEngine(() => undefined) as any;
  e.attachBridge(bridge);
  e.startMatch('t');
  e.scheduleIndex = 1;
  e.phase = 'planning';
  const unit = (uid: string, id: string, col: number, row: number, s: number) => ({ uid, champId: id, star: s, location: 'board', col, row, benchIndex: -1, items: [] });
  e.level = 9;
  e.units = [unit('me', champId, 3, 0, star)];
  e.currentEnemyUnits = [unit('foe1', 'DA_Braum19', 3, 0, 2), unit('foe2', 'DA_Leona19', 4, 0, 2)];
  e.startCombat();
  events = [];
  interrupted = [];
  return e;
}

let checked = 0;
let casts = 0;
for (const [champId, def] of Object.entries(CHAMPIONS)) {
  const mvId = getModelViewerId(def.apiName);
  // Olaf and Kennen only have a passive, so they never cast.
  if (def.isPvE || def.maxMana === 0 || !getCastVariant(mvId, 1, 1)) continue;
  checked += 1;
  for (const star of [1, 3] as const) {
    const e = setup(champId, star);
    const me = e.combatActors.find((a: { uid: string }) => a.uid === 'me');
    if (!me) {
      fail(`${champId}: not spawned`);
      continue;
    }
    for (let n = 1; n <= 5; n++) {
      const before = events.length;
      const releasesBefore = releases;
      let landed = -1;
      let released = -1;
      let t = -1;
      let castAt = me.spellCastCount;
      for (let f = 0; f < 900 && landed < 0; f++) {
        for (const a of e.combatActors) {
          a.hp = a.maxHp;
          a.stunTimer = 0;
          a.alive = true;
          if (a.uid !== 'me') a.mana = 0;
        }
        if (t < 0) {
          me.mana = me.maxMana;
          castAt = me.spellCastCount;
        }
        e.timerSec = 30;
        e.tick(DT);
        if (t < 0 && events.slice(before).some((ev) => ev.uid === 'me')) t = 0;
        else if (t >= 0) t += DT;
        if (t >= 0 && released < 0 && releases > releasesBefore) released = t;
        if (t >= 0 && me.spellCastCount > castAt) landed = t;
      }
      const ev = events.slice(before).find((x) => x.uid === 'me');
      const want = getCastVariant(mvId, castAt + 1, star);
      if (!ev || !want || landed < 0) {
        fail(`${champId} ${star}* cast ${n}: never landed`);
        break;
      }
      casts += 1;
      if (ev.variant !== want) fail(`${champId} ${star}* cast ${n}: wrong variant`);
      if (champId in THROWN && (released < 0 || landed <= released)) fail(`${champId} ${star}* cast ${n}: no flight`);
      const beat = champId in THROWN ? released : landed;
      if (Math.abs(beat - want.hit) > 0.05) fail(`${champId} ${star}* cast ${n}: landed ${beat.toFixed(2)} expected ${want.hit}`);
      if (want.hit >= want.lock) fail(`${champId}: hit after lock`);
    }
  }
}

// A stun during the wind-up cancels the skill at once and keeps the mana.
{
  const e = setup('DA_Zac19', 1);
  const me = e.combatActors.find((a: { uid: string }) => a.uid === 'me');
  for (let f = 0; f < 900 && !events.some((x) => x.uid === 'me'); f++) {
    for (const a of e.combatActors) a.hp = a.maxHp;
    me.mana = me.maxMana;
    e.tick(DT);
  }
  me.stunTimer = 0.5;
  e.tick(DT);
  if (!interrupted.includes('me') || me.spellCastCount !== 0 || me.mana < me.maxMana) fail('stun does not interrupt the wind-up');
}

/** Casts `champId` once at dummies that cannot die; returns when each hit of the skill landed after the first one. */
function hitTimes(champId: string, disturb?: (me: { alive: boolean; stunTimer: number }, t: number) => void): number[] {
  const e = setup(champId, 1);
  const me = e.combatActors.find((a: { uid: string }) => a.uid === 'me');
  const times: number[] = [];
  let t = 0;
  let casting = false;
  const apply = e.applyDamage.bind(e);
  e.applyDamage = (a: unknown, b: unknown, n: number, type: string, opts: { isSkill?: boolean } = {}) => {
    const dealt = apply(a, b, n, type, opts);
    if (casting && a === me && opts.isSkill && dealt > 0) times.push(t);
    return dealt;
  };
  for (const a of e.combatActors) if (a !== me) a.maxHp = a.hp = 1e7;
  const foes = e.combatActors.filter((a: { team: string }) => a.team !== me.team);
  me.castLockTimer = 1;
  casting = true;
  e.castSpell(me, foes[0], foes, true);
  for (; t < 50; t += DT) {
    disturb?.(me, t);
    e.tickPendingHits(DT);
  }
  return times;
}

// Multi-hit skills land one hit at a time (hits, and seconds until the last one).
const MULTI: Record<string, [number, number, number]> = {
  DA_Samira19: [10, 0.7, 1.3], DA_Jinx19: [5, 0.8, 1.5], DA_Xayah19: [30, 0.5, 1], DA_Mel19: [30, 1.2, 1.9], DA_Yone19: [11, 0.8, 1.1],
  DA_MissFortune19: [12, 1.2, 1.6], DA_Viego19: [10, 0.6, 0.9], DA_DrMundo19: [5, 3.5, 5], DA_Malzahar19: [12, 1.3, 1.6], DA_Seraphine19_Indie: [25, 0.9, 1.6],
};
for (const [id, [hits, min, max]] of Object.entries(MULTI)) {
  const times = hitTimes(id);
  const last = times[times.length - 1] ?? 0;
  if (times.length < hits || last < min || last > max) fail(`${id}: ${times.length} hits, last at ${last.toFixed(2)}`);
  const moments = new Set(times.map((x) => x.toFixed(2))).size;
  if (moments < Math.min(hits, 4)) fail(`${id}: hits land together (${moments} moments)`);
}
// A stun or death ends a channel; a zone or thrown projectile outlives a stun but not its caster.
const full = hitTimes('DA_Samira19').length;
if (hitTimes('DA_Samira19', (me, t) => { me.stunTimer = t > 0.4 ? 1 : 0; }).length >= full) fail('stun does not end a channel');
if (hitTimes('DA_Samira19', (me, t) => { me.alive = t < 0.4; }).length >= full) fail('death does not end a skill');
if (hitTimes('DA_Nasus19', (me) => { me.stunTimer = 1; }).length !== hitTimes('DA_Nasus19').length) fail('stun ends a ground zone');

console.log(`champions=${checked} casts=${casts} fails=${fails}`);
process.exit(fails ? 1 : 0);
