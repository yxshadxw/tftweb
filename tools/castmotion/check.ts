// Simulates every champion casting in the real combat engine and checks that skills land on their animation.
//   npx tsx tools/castmotion/check.ts
import { getCastVariant, type CastVariant } from '../../src/game/castTimings';
import { CHAMPIONS } from '../../src/game/data';
import { TftGameEngine } from '../../src/game/engine';
import { getModelViewerId } from '../../src/game/modelviewerMap';

const DT = 1 / 60;
let fails = 0;
const fail = (msg: string): void => {
  fails += 1;
  console.log('FAIL', msg);
};

let events: Array<{ uid: string; lock?: number; variant?: CastVariant }> = [];
let interrupted: string[] = [];
const bridge = new Proxy({}, {
  get: (_t, key) =>
    key === 'onCast'
      ? (uid: string, _k: string, lock?: number, variant?: CastVariant) => events.push({ uid, lock, variant })
      : key === 'onCastInterrupted'
        ? (uid: string) => interrupted.push(uid)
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
  if (def.isPvE || !getCastVariant(mvId, 1, 1)) continue;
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
      let landed = -1;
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
      if (Math.abs(landed - want.hit) > 0.05) fail(`${champId} ${star}* cast ${n}: landed ${landed.toFixed(2)} expected ${want.hit}`);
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

console.log(`champions=${checked} casts=${casts} fails=${fails}`);
process.exit(fails ? 1 : 0);
