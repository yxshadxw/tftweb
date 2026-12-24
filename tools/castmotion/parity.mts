// Compares total skill damage and healing of every champion with another checkout of this repo.
//   git worktree add ../tft-old <commit>          (the version to compare with)
//   npx tsx tools/castmotion/parity.mts ../tft-old
// Splitting or retiming hits must not change these totals; a deliberate balance change will show up here.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/* eslint-disable @typescript-eslint/no-explicit-any */
Math.random = () => 0.5;
const bridge = new Proxy({}, { get: () => () => undefined });

async function measure(root: string): Promise<Record<string, [number, number]>> {
  const load = (file: string): Promise<any> => import(pathToFileURL(path.resolve(root, 'src/game', file)).href);
  const { TftGameEngine } = await load('engine.ts');
  const { CHAMPIONS } = await load('data.ts');
  const out: Record<string, [number, number]> = {};
  for (const [id, def] of Object.entries(CHAMPIONS) as Array<[string, any]>) {
    if (def.isPvE) continue;
    for (const star of [1, 3]) {
      for (const cast of [1, 2, 3, 4, 5]) {
        const e = new TftGameEngine(() => undefined) as any;
        e.attachBridge(bridge);
        e.startMatch('t');
        e.scheduleIndex = 1;
        e.phase = 'planning';
        e.level = 9;
        const unit = (uid: string, champId: string, col: number, row: number, s: number) => ({ uid, champId, star: s, location: 'board', col, row, benchIndex: -1, items: [] });
        e.units = [unit('me', id, 3, 0, star)];
        e.currentEnemyUnits = [[3, 0], [4, 0], [2, 0], [3, 1]].map(([c, r], i) => unit(`f${i}`, 'DA_Gnar19', c, r, 1));
        e.startCombat();
        const me = e.combatActors.find((a: any) => a.uid === 'me');
        const foes = e.combatActors.filter((a: any) => a.team !== me.team);
        me.spellCastCount = cast - 1;
        me.critChance = 0;
        me.hp = me.maxHp;
        me.x = 0;
        me.z = 0.8;
        foes.forEach((f: any, i: number) => {
          Object.assign(f, { maxHp: 1e6, hp: 1e6, armor: 0, mr: 0, baseArmor: 0, baseMr: 0, x: [0, 1.5, -1.5, 0.5][i], z: [-1, -1.2, -1.4, -2.8][i] });
        });
        let damage = 0;
        let heal = 0;
        const apply = e.applyDamage.bind(e);
        e.applyDamage = (...a: any[]) => {
          a[1].armorShredPct = 0;
          a[1].mrShredPct = 0;
          const dealt = apply(...a);
          if (a[0] === me) damage += dealt;
          return dealt;
        };
        const healActor = e.healActor.bind(e);
        e.healActor = (source: any, target: any, raw: number, ...rest: any[]) => {
          if (source === me && target === me) heal += raw;
          return healActor(source, target, raw, ...rest);
        };
        me.castLockTimer = 1;
        e.castSpell(me, foes[0], foes, true);
        if (e.tickPendingHits) for (let i = 0; i < 60 * 50; i++) e.tickPendingHits(1 / 60);
        out[`${id} ${star}* cast ${cast}`] = [damage, heal];
      }
    }
  }
  return out;
}

const other = process.argv[2];
if (!other) {
  console.error('usage: npx tsx tools/castmotion/parity.mts <other checkout>');
  process.exit(2);
}
const before = await measure(other);
const after = await measure(path.resolve(import.meta.dirname, '../..'));
let diffs = 0;
for (const [key, [d0, h0]] of Object.entries(before)) {
  const [d1, h1] = after[key] ?? [NaN, NaN];
  // Per-hit rounding may shift a few points.
  if (!(Math.abs(d0 - d1) <= Math.max(6, d0 * 0.02) && Math.abs(h0 - h1) <= Math.max(4, h0 * 0.02))) {
    diffs += 1;
    console.log(`DIFF ${key}: damage ${d0} -> ${d1}, heal ${Math.round(h0)} -> ${Math.round(h1)}`);
  }
}
console.log(`cases=${Object.keys(before).length} diffs=${diffs}`);
process.exit(diffs ? 1 : 0);
