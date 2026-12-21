import {
  CHAMPIONS,
  COMPLETED_ITEM_IDS,
  DEFAULT_CHAMPION_ID,
  ITEMS,
  ITEM_RECIPES,
  SEVEN_COST_CHAMPION_IDS,
  SHOP_ODDS,
  STANDARD_CHAMPION_IDS,
  TRAITS,
  XP_TO_NEXT,
} from './data';
import {
  ActiveTrait,
  AugmentDef,
  HexCoord,
  ItemId,
  OwnedUnit,
  TraitId,
} from './types';

export const BOARD_COLS = 7;
export const BOARD_ROWS = 8; // 0..3 enemy, 4..7 player
export const BENCH_SIZE = 9;
export const HEX_RADIUS = 1.05;
export const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS;
export const HEX_ROW_SPACING = 1.5 * HEX_RADIUS;

export function hexToWorld(col: number, row: number): { x: number; z: number } {
  // Odd-r offset layout centered on (0, 0)
  const xOffset = row % 2 === 1 ? HEX_WIDTH * 0.5 : 0;
  const totalWidth = (BOARD_COLS - 1) * HEX_WIDTH + HEX_WIDTH * 0.5;
  const totalDepth = (BOARD_ROWS - 1) * HEX_ROW_SPACING;
  const x = col * HEX_WIDTH + xOffset - totalWidth * 0.5;
  const z = row * HEX_ROW_SPACING - totalDepth * 0.5;
  return { x, z };
}

export function benchIndexToWorld(index: number, side: 'player' | 'enemy'): { x: number; z: number } {
  const slotSpacing = 1.62;
  const total = (BENCH_SIZE - 1) * slotSpacing;
  const x = index * slotSpacing - total * 0.5;
  const z = side === 'player' ? 8.15 : -8.15;
  return { x, z };
}

export function isPlayerHex(col: number, row: number): boolean {
  return col >= 0 && col < BOARD_COLS && row >= 4 && row < BOARD_ROWS;
}

export function offsetToCube(col: number, row: number): { q: number; r: number; s: number } {
  const q = col - Math.floor((row - (row & 1)) / 2);
  const r = row;
  return { q, r, s: -q - r };
}

export function hexDistance(a: HexCoord, b: HexCoord): number {
  const ca = offsetToCube(a.col, a.row);
  const cb = offsetToCube(b.col, b.row);
  return Math.max(Math.abs(ca.q - cb.q), Math.abs(ca.r - cb.r), Math.abs(ca.s - cb.s));
}

export function worldDistance(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

export interface SeparableActor {
  champId: string;
  x: number;
  z: number;
  alive: boolean;
}

export function getActorCollisionRadius(champId: string): number {
  const def = CHAMPIONS[champId];
  if (def?.isPvE) {
    return def.archetype === 'golem' ? 0.98 : 0.62;
  }
  if (def?.cost === 7) return 0.96;
  return 0.78;
}

export function separateCombatActors(
  actors: SeparableActor[],
  bounds = { minX: -6.6, maxX: 6.6, minZ: -6.4, maxZ: 6.4 },
  passes = 2,
): void {
  const alive = actors.filter((a) => a.alive);
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i];
      const ra = getActorCollisionRadius(a.champId);
      for (let j = i + 1; j < alive.length; j++) {
        const b = alive[j];
        const rb = getActorCollisionRadius(b.champId);
        const minDist = ra + rb;
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let dist = Math.hypot(dx, dz);
        if (dist < minDist) {
          if (dist < 1e-4) {
            // Deterministic fallback angle when perfectly stacked
            const angle = ((i * 2.39996 + j * 1.1) % (Math.PI * 2));
            dx = Math.cos(angle);
            dz = Math.sin(angle);
            dist = 1;
          }
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
    for (const a of alive) {
      if (a.x < bounds.minX) a.x = bounds.minX;
      else if (a.x > bounds.maxX) a.x = bounds.maxX;
      if (a.z < bounds.minZ) a.z = bounds.minZ;
      else if (a.z > bounds.maxZ) a.z = bounds.maxZ;
    }
  }
}

export function calcInterest(gold: number): number {
  if (gold < 10) return 0;
  return Math.min(5, Math.floor(gold / 10));
}

export function getBaseRoundIncome(roundLabel: string): number {
  if (roundLabel === '1-1') return 0;
  if (roundLabel === '1-2' || roundLabel === '1-3') return 2;
  if (roundLabel === '1-4') return 3;
  if (roundLabel === '2-1') return 4;
  return 5;
}

export function calcStreakBonus(streak: number): number {
  const abs = Math.abs(streak);
  if (abs >= 6) return 3;
  if (abs >= 5) return 2;
  if (abs >= 2) return 1;
  return 0;
}

export function getShopOddsForLevel(level: number): [number, number, number, number, number] {
  const clamped = Math.max(1, Math.min(10, Math.floor(level)));
  return SHOP_ODDS[clamped];
}

export function rollChampionForLevel(
  level: number,
  rng: () => number = Math.random,
): string {
  // Small special chance for real Set 19 7-cost units at levels 8-9
  if (SEVEN_COST_CHAMPION_IDS.length > 0 && level >= 8) {
    const sevenChance = level >= 10 ? 0.04 : 0.015;
    if (rng() < sevenChance) {
      return SEVEN_COST_CHAMPION_IDS[Math.floor(rng() * SEVEN_COST_CHAMPION_IDS.length) % SEVEN_COST_CHAMPION_IDS.length];
    }
  }

  const odds = getShopOddsForLevel(level);
  const roll = rng() * 100;
  let acc = 0;
  let chosenCost = 1;
  for (let i = 0; i < 5; i++) {
    acc += odds[i];
    if (roll < acc) {
      chosenCost = i + 1;
      break;
    }
  }
  const pool = STANDARD_CHAMPION_IDS.filter((id) => CHAMPIONS[id].cost === chosenCost);
  if (pool.length === 0) return STANDARD_CHAMPION_IDS[0] ?? DEFAULT_CHAMPION_ID;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

export function rollShop(
  level: number,
  size = 5,
  rng: () => number = Math.random,
): string[] {
  const out: string[] = [];
  for (let i = 0; i < size; i++) {
    out.push(rollChampionForLevel(level, rng));
  }
  return out;
}

export function applyXpGain(level: number, xp: number, gain: number): { level: number; xp: number } {
  let lv = Math.max(1, Math.min(10, level));
  let cur = xp + gain;
  while (lv < 10 && cur >= XP_TO_NEXT[lv]) {
    cur -= XP_TO_NEXT[lv];
    lv += 1;
  }
  if (lv === 10) cur = 0;
  return { level: lv, xp: cur };
}

export function getUnitSellValue(unit: Pick<OwnedUnit, 'champId' | 'star'>): number {
  const def = CHAMPIONS[unit.champId];
  if (!def) return 1;
  if (unit.star === 1) return def.cost;
  if (unit.star === 2) return def.cost === 1 ? 3 : def.cost * 3 - 1;
  return def.cost * 9 - 2;
}

export function combineItems(a: ItemId, b: ItemId): ItemId | null {
  if (!ITEMS[a]?.isComponent || !ITEMS[b]?.isComponent) return null;
  const direct = ITEM_RECIPES[`${a}+${b}`] ?? ITEM_RECIPES[`${b}+${a}`];
  if (direct && ITEMS[direct]) return direct;

  for (const cid of COMPLETED_ITEM_IDS) {
    const recipe = ITEMS[cid].recipe;
    if (!recipe) continue;
    if ((recipe[0] === a && recipe[1] === b) || (recipe[0] === b && recipe[1] === a)) {
      return cid;
    }
  }
  return null;
}

export function equipItemOnUnit(unit: OwnedUnit, item: ItemId): {
  unit: OwnedUnit;
  consumed: boolean;
  crafted: ItemId | null;
} {
  const items = [...unit.items];
  if (ITEMS[item]?.isComponent) {
    const compIdx = items.findIndex((existing) => combineItems(existing, item) !== null);
    if (compIdx !== -1) {
      const crafted = combineItems(items[compIdx], item)!;
      items[compIdx] = crafted;
      return { unit: { ...unit, items }, consumed: true, crafted };
    }
  }
  if (items.length >= 3) {
    return { unit, consumed: false, crafted: null };
  }
  items.push(item);
  return { unit: { ...unit, items }, consumed: true, crafted: null };
}

export function findEmptyBenchSlot(units: OwnedUnit[]): number {
  const occupied = new Set(units.filter((u) => u.location === 'bench').map((u) => u.benchIndex));
  for (let i = 0; i < BENCH_SIZE; i++) {
    if (!occupied.has(i)) return i;
  }
  return -1;
}

export function findBestBoardSlot(units: OwnedUnit[], champId: string): HexCoord | null {
  const def = CHAMPIONS[champId];
  const isRanged = (def?.range ?? 1) >= 2;
  const occupied = new Set(
    units.filter((u) => u.location === 'board').map((u) => `${u.col},${u.row}`),
  );
  const rows = isRanged ? [7, 6, 5, 4] : [4, 5, 6, 7];
  const cols = [3, 2, 4, 1, 5, 0, 6];
  for (const row of rows) {
    for (const col of cols) {
      if (!occupied.has(`${col},${row}`)) {
        return { col, row };
      }
    }
  }
  return null;
}

export interface MergeResult {
  units: OwnedUnit[];
  merged: Array<{ champId: string; newStar: 2 | 3; uid: string }>;
  overflowItems: ItemId[];
}

export function resolveAutoMerges(initialUnits: OwnedUnit[]): MergeResult {
  let units = initialUnits.map((u) => ({ ...u, items: [...u.items] }));
  const merged: Array<{ champId: string; newStar: 2 | 3; uid: string }> = [];
  const overflowItems: ItemId[] = [];

  let didMerge = true;
  while (didMerge) {
    didMerge = false;
    const byKey = new Map<string, OwnedUnit[]>();
    for (const u of units) {
      if (u.star >= 3) continue;
      const key = `${u.champId}:${u.star}`;
      const list = byKey.get(key) ?? [];
      list.push(u);
      byKey.set(key, list);
    }

    for (const group of byKey.values()) {
      if (group.length >= 3) {
        group.sort((a, b) => (a.location === 'board' ? 0 : 1) - (b.location === 'board' ? 0 : 1));
        const anchor = group[0];
        const consumed = [group[1], group[2]];
        const consumedIds = new Set(consumed.map((c) => c.uid));

        const combinedItems: ItemId[] = [...anchor.items];
        for (const c of consumed) {
          for (const item of c.items) {
            if (combinedItems.length < 3) {
              combinedItems.push(item);
            } else {
              overflowItems.push(item);
            }
          }
        }

        const newStar = (anchor.star + 1) as 2 | 3;
        units = units
          .filter((u) => !consumedIds.has(u.uid))
          .map((u) => (u.uid === anchor.uid ? { ...u, star: newStar, items: combinedItems } : u));

        merged.push({ champId: anchor.champId, newStar, uid: anchor.uid });
        didMerge = true;
        break;
      }
    }
  }

  return { units, merged, overflowItems };
}

export function computeActiveTraits(boardUnits: OwnedUnit[]): ActiveTrait[] {
  const uniqueByChamp = new Set<string>();
  const counts = new Map<TraitId, number>();

  for (const unit of boardUnits) {
    if (unit.location !== 'board') continue;
    if (uniqueByChamp.has(unit.champId)) continue;
    uniqueByChamp.add(unit.champId);
    const def = CHAMPIONS[unit.champId];
    if (!def) continue;
    for (const t of def.traits) {
      if (TRAITS[t]) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
  }

  const results: ActiveTrait[] = [];
  for (const [id, count] of counts.entries()) {
    const def = TRAITS[id];
    const bps = def.breakpoints;
    let tier: 0 | 1 | 2 | 3 | 4 = 0;
    for (let i = 0; i < bps.length; i++) {
      if (count >= bps[i]) {
        tier = Math.min(4, i + 1) as 1 | 2 | 3 | 4;
      }
    }
    const nextBp = bps.find((b) => b > count) ?? bps[bps.length - 1];
    results.push({
      id,
      name: def.name,
      iconUrl: def.iconUrl,
      count,
      tier,
      nextBreakpoint: nextBp,
      breakpoints: bps,
      color: def.color,
      bonusText: tier > 0 ? `${def.name} (${count}/${bps[tier - 1]})` : `${count}/${bps[0]}`,
    });
  }

  results.sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name, 'ko');
  });

  return results;
}

export interface ComputedUnitStats {
  maxHp: number;
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  attackSpeed: number;
  range: number;
  maxMana: number;
  startMana: number;
  critChance: number;
  lifesteal: number;
  regenPct: number;
  startShield: number;
  trueDmgBonus: number;
}

export function computeUnitStats(
  unit: OwnedUnit,
  activeTraits: ActiveTrait[],
  augments: AugmentDef[],
): ComputedUnitStats {
  const def = CHAMPIONS[unit.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
  const starIdx = Math.max(0, Math.min(2, unit.star - 1));
  const starHpMult = unit.star === 1 ? 1 : unit.star === 2 ? 1.8 : 3.24;
  const starAdMult = unit.star === 1 ? 1 : unit.star === 2 ? 1.5 : 2.25;

  let maxHp = def.hpByStar?.[starIdx] ?? Math.round(def.hp * starHpMult);
  let ad = def.adByStar?.[starIdx] ?? Math.round(def.ad * starAdMult);
  let ap = def.ap;
  let armor = def.armor;
  let mr = def.mr;
  let attackSpeed = def.attackSpeed;
  let startMana = def.startMana;
  let critChance = def.critChance ?? 0.25;
  let lifesteal = 0;
  let regenPct = 0;
  let startShield = 0;
  let trueDmgBonus = 0;

  // Equipped Set 19 items
  for (const itemId of unit.items) {
    const it = ITEMS[itemId];
    if (!it) continue;
    if (it.hp) maxHp += it.hp;
    if (it.ad) ad += it.ad;
    if (it.ap) ap += it.ap;
    if (it.armor) armor += it.armor;
    if (it.mr) mr += it.mr;
    if (it.attackSpeed) attackSpeed *= 1 + it.attackSpeed;
    if (it.startMana) startMana += it.startMana;
    if (it.critChance) critChance += it.critChance;
    if (it.lifesteal) lifesteal += it.lifesteal;
  }

  // Real Set 19 trait synergy combat bonuses
  const tierOf = (name: string) => activeTraits.find((t) => t.id === name)?.tier ?? 0;
  const has = (name: string) => def.traits.includes(name);

  // Defensive Classes
  const bg = tierOf('경호대');
  if (bg > 0 && has('경호대')) {
    armor += bg === 1 ? 30 : bg === 2 ? 60 : 110;
    mr += bg === 1 ? 20 : bg === 2 ? 45 : 85;
  }
  const jug = tierOf('전쟁기계');
  if (jug > 0 && has('전쟁기계')) {
    maxHp = Math.round(maxHp * (1 + (jug === 1 ? 0.14 : jug === 2 ? 0.28 : 0.5)));
    armor += jug * 18;
  }
  const fm = tierOf('프론트맨');
  if (fm > 0 && has('프론트맨')) {
    startShield += Math.round(maxHp * (fm === 1 ? 0.18 : fm === 2 ? 0.32 : 0.5));
  }

  // Offensive Classes
  const arc = tierOf('비전 마법사');
  if (arc > 0) {
    const b = arc === 1 ? 20 : arc === 2 ? 50 : 95;
    ap += has('비전 마법사') ? Math.round(b * 1.5) : b;
  }
  const swift = tierOf('신속타격대');
  if (swift > 0 && has('신속타격대')) {
    attackSpeed *= 1 + (swift === 1 ? 0.22 : swift === 2 ? 0.42 : 0.72);
  }
  const trick = tierOf('재주꾼');
  if (trick > 0 && has('재주꾼')) {
    ad = Math.round(ad * (1 + 0.14 * trick));
  }
  const slayer = tierOf('학살자');
  if (slayer > 0 && has('학살자')) {
    lifesteal += 0.12 + slayer * 0.05;
    critChance += 0.15 + slayer * 0.1;
  }
  const encore = tierOf('앙코르');
  if (encore > 0 && has('앙코르')) {
    startMana += 12 * encore;
    ap += 16 * encore;
  }
  const prodigy = tierOf('신동');
  if (prodigy > 0) {
    ap += 10 * prodigy;
    regenPct += 0.02 * prodigy;
  }

  // Band / Music Origin Traits
  const kda = tierOf('K/DA');
  if (kda > 0) {
    const m = kda === 1 ? 0.1 : kda === 2 ? 0.18 : 0.3;
    maxHp = Math.round(maxHp * (1 + m));
    ap += Math.round(m * 100);
    ad = Math.round(ad * (1 + m * 0.8));
  }
  const pentakill = tierOf('펜타킬');
  if (pentakill > 0 && has('펜타킬')) {
    ad = Math.round(ad * (1 + 0.15 * pentakill));
    armor += 12 * pentakill;
    mr += 12 * pentakill;
  }
  const td = tierOf('True Damage');
  if (td > 0 && has('True Damage')) {
    trueDmgBonus += 0.15 * td;
  }
  const ionic = tierOf('Ionic Spark');
  if (ionic > 0 && has('Ionic Spark')) {
    attackSpeed *= 1 + 0.12 * ionic;
    ap += 15 * ionic;
  }
  const beach = tierOf('비치 팝');
  if (beach > 0) {
    regenPct += 0.03 * beach;
    startShield += Math.round(maxHp * 0.08 * beach);
  }
  const rock = tierOf('락');
  if (rock > 0 && has('락')) {
    ad = Math.round(ad * (1 + 0.12 * rock));
    lifesteal += 0.08 * rock;
  }
  const classic = tierOf('클래식');
  if (classic > 0) {
    armor += 15 * classic;
    mr += 15 * classic;
    ap += 10 * classic;
  }
  const hyper = tierOf('하이퍼팝');
  if (hyper > 0) {
    attackSpeed *= 1 + 0.1 * hyper;
    startMana += 8 * hyper;
  }
  const jazz = tierOf('재즈');
  if (jazz > 0) {
    const activeCount = activeTraits.filter((t) => t.tier > 0).length;
    maxHp = Math.round(maxHp * (1 + activeCount * 0.03 * jazz));
    ad = Math.round(ad * (1 + activeCount * 0.025 * jazz));
  }
  const hs = tierOf('HEARTSTEEL');
  if (hs > 0 && has('HEARTSTEEL')) {
    maxHp = Math.round(maxHp * (1 + 0.08 * hs));
    ad = Math.round(ad * (1 + 0.08 * hs));
  }
  const edm = tierOf('EDM');
  if (edm > 0 && has('EDM')) {
    ap += 20;
    attackSpeed *= 1.16;
  }

  // Real Set 19 Augments combat effects
  for (const aug of augments) {
    const e = aug.effects;
    if (e.hp) maxHp += e.hp;
    if (e.adPct) ad = Math.round(ad * (1 + e.adPct));
    if (e.ap) ap += e.ap;
    if (e.asPct) attackSpeed *= 1 + e.asPct;
    if (e.startMana) startMana += e.startMana;
    if (e.armor) {
      armor += e.armor;
      mr += e.armor;
    }
  }

  return {
    maxHp,
    ad,
    ap,
    armor,
    mr,
    attackSpeed: Math.min(2.5, Number(attackSpeed.toFixed(2))),
    range: def.range,
    maxMana: def.maxMana,
    startMana: Math.min(def.maxMana, startMana),
    critChance: Math.min(0.95, critChance),
    lifesteal,
    regenPct,
    startShield,
    trueDmgBonus,
  };
}

export function calcRoundPlayerDamage(stage: number, survivingEnemies: number): number {
  if (survivingEnemies <= 0) return 0;
  const base = stage <= 1 ? 0 : stage === 2 ? 2 : stage === 3 ? 5 : stage === 4 ? 8 : 11;
  return base + survivingEnemies * 2;
}

export function generateAiBoard(stage: number, rng: () => number = Math.random): OwnedUnit[] {
  const unitCount = Math.min(7, Math.max(1, stage === 1 ? 1 : stage + 1));
  const maxCost = stage <= 1 ? 2 : stage === 2 ? 3 : stage === 3 ? 4 : 5;
  const pool = STANDARD_CHAMPION_IDS.filter((id) => CHAMPIONS[id].cost <= maxCost);
  const usedSlots = new Set<string>();
  const board: OwnedUnit[] = [];

  for (let i = 0; i < unitCount; i++) {
    const champId = pool[Math.floor(rng() * pool.length) % pool.length];
    const def = CHAMPIONS[champId];
    const isRanged = def.range >= 2;
    const rows = isRanged ? [0, 1, 2] : [3, 2, 1];
    let col = Math.floor(rng() * BOARD_COLS);
    let row = rows[Math.floor(rng() * rows.length) % rows.length];
    for (let tries = 0; tries < 20; tries++) {
      if (!usedSlots.has(`${col},${row}`)) break;
      col = (col + 1) % BOARD_COLS;
      if (col === 0) row = rows[(tries + 1) % rows.length];
    }
    usedSlots.add(`${col},${row}`);
    const star: 1 | 2 | 3 = stage >= 4 && rng() < 0.45 ? 2 : stage >= 3 && rng() < 0.2 ? 2 : 1;
    board.push({
      uid: `ai_${stage}_${i}_${Math.floor(rng() * 1e6)}`,
      champId,
      star,
      location: 'board',
      col,
      row,
      benchIndex: -1,
      items: stage >= 3 && i === 0 && COMPLETED_ITEM_IDS.length > 0
        ? [COMPLETED_ITEM_IDS[Math.floor(rng() * COMPLETED_ITEM_IDS.length)]]
        : [],
    });
  }
  return board;
}
