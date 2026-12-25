import { augmentStatBonus } from './augmentHooks';
import { UNLOCKABLE_IDS } from './unlocks';
import {
  CHAMPION_DUPLICATOR_ID,
  CHAMPIONS,
  COMPLETED_ITEM_IDS,
  COMPONENT_ITEM_IDS,
  DEFAULT_CHAMPION_ID,
  FRYING_PAN_ID,
  ITEMS,
  ITEM_RECIPES,
  ITEM_REMOVER_EXTRA_ID,
  LESSER_DUPLICATOR_ID,
  MAGNETIC_REMOVER_ID,
  MASTERWORK_UPGRADE_ID,
  RADIANT_LUCKY_CHEST_ID,
  REFORGER_ID,
  SHOP_ODDS,
  SPATULA_ID,
  STANDARD_CHAMPION_IDS,
  TRAITS,
  XP_TO_NEXT,
} from './data';
import {
  ActiveTrait,
  AugmentDef,
  HexCoord,
  ItemId,
  LootOrb,
  OwnedUnit,
  TraitId,
} from './types';

export const BOARD_COLS = 7;
export const BOARD_ROWS = 8; // 0..3 enemy, 4..7 player
export const BENCH_SIZE = 9;
export const HEX_RADIUS = 1.05;
export const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS;
export const HEX_ROW_SPACING = 1.5 * HEX_RADIUS;

/** The two extra manager hexes granted by the Stakeholder augments. */
export const MANAGER_HEXES = [
  { col: 1, row: 5 },
  { col: 5, row: 5 },
] as const;

export const onManagerHex = (u: { col: number; row: number }): boolean => MANAGER_HEXES.some((h) => h.col === u.col && h.row === u.row);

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

/** The six neighbours of a hex that lie on the board. */
export function hexNeighbors(h: HexCoord): HexCoord[] {
  const odd = h.row % 2 === 1 ? 1 : 0;
  return [[-1, 0], [1, 0], [odd - 1, -1], [odd, -1], [odd - 1, 1], [odd, 1]]
    .map(([c, r]) => ({ col: h.col + c, row: h.row + r }))
    .filter((n) => n.col >= 0 && n.col < BOARD_COLS && n.row >= 0 && n.row < BOARD_ROWS);
}

/** The free hex whose centre is nearest to a point. */
export function nearestFreeHex(x: number, z: number, taken: ReadonlySet<string>): HexCoord | null {
  let best: HexCoord | null = null;
  let bestDist = Infinity;
  for (let row = 0; row < BOARD_ROWS; row++) {
    for (let col = 0; col < BOARD_COLS; col++) {
      if (taken.has(`${col},${row}`)) continue;
      const p = hexToWorld(col, row);
      const d = worldDistance(x, z, p.x, p.z);
      if (d < bestDist) {
        bestDist = d;
        best = { col, row };
      }
    }
  }
  return best;
}

/**
 * First step of the shortest way over free hexes to one that `goal` accepts. Without such a way it is
 * the first step toward the reachable hex nearest to `toward`, or null when staying put is best.
 */
export function hexStep(from: HexCoord, taken: ReadonlySet<string>, goal: (h: HexCoord) => boolean, toward: { x: number; z: number }): { step: HexCoord | null; reached: HexCoord | null } {
  const away = (h: HexCoord) => {
    const p = hexToWorld(h.col, h.row);
    return worldDistance(p.x, p.z, toward.x, toward.z);
  };
  const seen = new Set([`${from.col},${from.row}`]);
  let ring: Array<{ at: HexCoord; first: HexCoord }> = [];
  const grow = (at: HexCoord, first: HexCoord | null, out: typeof ring) => {
    for (const n of hexNeighbors(at).sort((a, b) => away(a) - away(b))) {
      const key = `${n.col},${n.row}`;
      if (seen.has(key) || taken.has(key)) continue;
      seen.add(key);
      out.push({ at: n, first: first ?? n });
    }
  };
  grow(from, null, ring);
  let near: HexCoord | null = null;
  let nearDist = away(from) - 0.3;
  while (ring.length > 0) {
    const hits = ring.filter((n) => goal(n.at)).sort((a, b) => away(a.at) - away(b.at));
    if (hits.length > 0) return { step: hits[0].first, reached: hits[0].at };
    const next: typeof ring = [];
    for (const n of ring) {
      const d = away(n.at);
      if (d < nearDist) {
        nearDist = d;
        near = n.first;
      }
      grow(n.at, n.first, next);
    }
    ring = next;
  }
  return { step: near, reached: null };
}

export function calcInterest(gold: number, max = 5): number {
  if (gold < 10) return 0;
  return Math.min(max, Math.floor(gold / 10));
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

/** Copies of each champion in the shared pool, by cost (common values of recent TFT sets). */
export const POOL_SIZE_BY_COST: Record<number, number> = { 1: 30, 2: 25, 3: 18, 4: 10, 5: 9 };

/** Copies left in the shared pool after removing every held unit (a 2★ holds 3, a 3★ holds 9). */
export function getPoolRemaining(held: Array<Pick<OwnedUnit, 'champId' | 'star'>>): Map<string, number> {
  const left = new Map<string, number>(
    STANDARD_CHAMPION_IDS.map((id) => [id, POOL_SIZE_BY_COST[CHAMPIONS[id].cost]]),
  );
  for (const u of held) {
    const have = left.get(u.champId);
    if (have !== undefined) left.set(u.champId, Math.max(0, have - 3 ** (u.star - 1)));
  }
  return left;
}

/**
 * Rolls a cost by the level odds, then a champion of that cost weighted by the copies left.
 * A cost with nothing left drops out of the odds. Returns null only when the whole pool is empty.
 */
export function rollChampionForLevel(
  level: number,
  rng: () => number = Math.random,
  remaining: Map<string, number> = getPoolRemaining([]),
  weights: ReadonlyMap<string, number> = new Map(),
): string | null {
  // Set 19: 7-cost champions are unlock-only and never appear in the normal shop.
  // Unlocked 7-costs (added by rollShop) share the 5-cost odds.
  const stock = [1, 2, 3, 4, 5].map((cost) =>
    [...remaining.keys()].filter((id) => Math.min(5, CHAMPIONS[id].cost) === cost && (remaining.get(id) ?? 0) > 0),
  );
  const odds = getShopOddsForLevel(level).map((o, i) => (stock[i].length ? o : 0));
  const total = odds.reduce((sum, o) => sum + o, 0);
  if (total === 0) return null;
  let roll = rng() * total;
  let tier = 0;
  while (tier < 4 && roll >= odds[tier]) roll -= odds[tier++];
  const pool = stock[tier];
  const weight = (id: string) => remaining.get(id)! * (weights.get(id) ?? 1);
  let pick = rng() * pool.reduce((sum, id) => sum + weight(id), 0);
  for (const id of pool) {
    pick -= weight(id);
    if (pick < 0) return id;
  }
  return pool[pool.length - 1];
}

export function rollShop(
  level: number,
  size = 5,
  rng: () => number = Math.random,
  held: Array<Pick<OwnedUnit, 'champId' | 'star'>> = [],
  locked: ReadonlySet<string> = new Set(),
  unlocked: ReadonlySet<string> = new Set(),
  weights: ReadonlyMap<string, number> = new Map(),
): Array<string | null> {
  const remaining = getPoolRemaining(held);
  for (const id of locked) if (remaining.has(id)) remaining.set(id, 0);
  for (const id of unlocked) {
    if (CHAMPIONS[id]?.cost !== 7) continue;
    const taken = held.filter((u) => u.champId === id).reduce((sum, u) => sum + 3 ** (u.star - 1), 0);
    remaining.set(id, Math.max(0, POOL_SIZE_BY_COST[5] - taken));
  }
  const out: Array<string | null> = [];
  for (let i = 0; i < size; i++) {
    const id = rollChampionForLevel(level, rng, remaining, weights);
    // Cards already in this shop are out of the pool for the remaining slots.
    if (id) remaining.set(id, remaining.get(id)! - 1);
    out.push(id);
  }
  return out;
}

export function applyXpGain(level: number, xp: number, gain: number, discount = 0, cap = 10): { level: number; xp: number } {
  let lv = Math.max(1, Math.min(cap, level));
  let cur = xp + gain;
  while (lv < cap && cur >= Math.max(1, XP_TO_NEXT[lv] - discount)) {
    cur -= Math.max(1, XP_TO_NEXT[lv] - discount);
    lv += 1;
  }
  if (lv >= cap) cur = 0;
  return { level: lv, xp: cur };
}

export function getUnitSellValue(unit: Pick<OwnedUnit, 'champId' | 'star'>): number {
  const def = CHAMPIONS[unit.champId];
  if (!def) return 1;
  if (unit.star === 1) return def.cost;
  if (unit.star === 2) return def.cost === 1 ? 3 : def.cost * 3 - 1;
  if (unit.star === 4) return def.cost === 1 ? 27 : def.cost * 27 - 1;
  return def.cost === 1 ? 9 : def.cost * 9 - 1;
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
  merged: Array<{
    champId: string;
    newStar: 2 | 3 | 4;
    uid: string;
    sources: Array<Pick<OwnedUnit, 'location' | 'col' | 'row' | 'benchIndex'>>;
  }>;
  overflowItems: ItemId[];
}

export function resolveAutoMerges(initialUnits: OwnedUnit[], maxStar = 4): MergeResult {
  let units = initialUnits.map((u) => ({ ...u, items: [...u.items] }));
  const merged: MergeResult['merged'] = [];
  const overflowItems: ItemId[] = [];

  let didMerge = true;
  while (didMerge) {
    didMerge = false;
    const byKey = new Map<string, OwnedUnit[]>();
    for (const u of units) {
      if (u.star >= maxStar) continue;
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

        const newStar = (anchor.star + 1) as 2 | 3 | 4;
        units = units
          .filter((u) => !consumedIds.has(u.uid))
          .map((u) => (u.uid === anchor.uid ? { ...u, star: newStar, items: combinedItems } : u));

        merged.push({
          champId: anchor.champId,
          newStar,
          uid: anchor.uid,
          sources: consumed.map((c) => ({
            location: c.location,
            col: c.col,
            row: c.row,
            benchIndex: c.benchIndex,
          })),
        });
        didMerge = true;
        break;
      }
    }
  }

  return { units, merged, overflowItems };
}

/** Champion traits + traits granted by equipped emblems (real TFT emblem behavior). */
export function getUnitTraits(unit: OwnedUnit): TraitId[] {
  const def = CHAMPIONS[unit.champId];
  const set = new Set<TraitId>(def?.traits ?? []);
  for (const itemId of unit.items) {
    const granted = ITEMS[itemId]?.grantedTrait;
    if (granted && TRAITS[granted]) set.add(granted);
  }
  return Array.from(set);
}

/** Total K/DA star levels on board (unique champions: 1★=1, 2★=2, 3★=3, 4★=4). */
export function getKdaStarTotal(boardUnits: OwnedUnit[]): number {
  const bestByChamp = new Map<string, number>();
  for (const u of boardUnits) {
    if (u.location !== 'board') continue;
    if (!getUnitTraits(u).includes('K/DA')) continue;
    const prev = bestByChamp.get(u.champId) ?? 0;
    if (u.star > prev) bestByChamp.set(u.champId, u.star);
  }
  let total = 0;
  for (const star of bestByChamp.values()) total += star;
  return total;
}

/** Team slots used by these units. Baron Nashor (One Monster Band) takes two. */
export function countTeamSlots(units: Array<Pick<OwnedUnit, 'champId'>>): number {
  return units.reduce((sum, u) => sum + (u.champId === 'DA_BaronNashor19' ? 2 : 1), 0);
}

export function computeActiveTraits(boardUnits: OwnedUnit[]): ActiveTrait[] {
  const uniqueByChamp = new Set<string>();
  const counts = new Map<TraitId, number>();

  for (const unit of boardUnits) {
    if (unit.location !== 'board') continue;
    if (uniqueByChamp.has(unit.champId)) continue;
    uniqueByChamp.add(unit.champId);
    for (const t of getUnitTraits(unit)) {
      if (TRAITS[t]) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
  }

  // K/DA counts cumulative star levels of unique fielded K/DA champions (3/5/7/10/13/15/21).
  if (counts.has('K/DA')) {
    counts.set('K/DA', getKdaStarTotal(boardUnits));
  }

  if (uniqueByChamp.has('DA_Sona19')) {
    const band = ['락', '재즈', 'EDM', '하이퍼팝', '비치 팝', 'R&B', '클래식']
      .filter((t) => counts.has(t))
      .sort((a, b) => counts.get(b)! - counts.get(a)!)[0];
    if (band) counts.set(band, counts.get(band)! + 1);
  }

  const results: ActiveTrait[] = [];
  for (const [id, count] of counts.entries()) {
    const def = TRAITS[id];
    const bps = def.breakpoints;
    let activeIndex = -1;
    for (let i = 0; i < bps.length; i++) {
      if (count >= bps[i]) {
        activeIndex = i;
      }
    }
    const tier: 0 | 1 | 2 | 3 | 4 =
      activeIndex >= 0
        ? (def.breakpointStyles[activeIndex] ?? (Math.min(4, activeIndex + 1) as 1 | 2 | 3 | 4))
        : 0;
    const nextBp = bps.find((b) => b > count) ?? bps[bps.length - 1];
    results.push({
      id,
      name: def.name,
      iconUrl: def.iconUrl,
      count,
      tier,
      activeIndex,
      isStarCount: id === 'K/DA' ? true : undefined,
      nextBreakpoint: nextBp,
      breakpoints: bps,
      color: def.color,
      bonusText: activeIndex >= 0 ? `${def.name} (${count}/${bps[activeIndex]})` : `${count}/${bps[0]}`,
    });
  }

  results.sort((a, b) => {
    if (b.tier !== a.tier) return b.tier - a.tier;
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name, 'ko');
  });

  return results;
}

export interface UnitStatContext {
  playerLevel?: number;
  playerHp?: number;
  boardUnits?: OwnedUnit[];
  unitSide?: 'player' | 'enemy';
  /** Completed PvP combats (used by scaling augments like Early Learnings). */
  pvpCombats?: number;
  malzaharInstruments?: number;
  /** Extra share of the HEARTSTEEL bonuses this champion gets (Big Solo, Small Squad). */
  heartsteelBonus?: number;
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
  critMultiplier: number;
  lifesteal: number;
  manaRegen: number;
  durability: number;
  dmgAmp: number;
  healShieldPower: number;
  startShield: number;
  trueDmgBonus: number;
  precision: boolean;
  teamSize: number;
  skillDurability: number;
  adPct: number;
  apPct: number;
  asPct: number;
}

function hashLocal(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Real Set 19 stat calculation: champion base stats + recipe-based item stats + wording-verified
 * trait and augment effects. No placeholder bonuses exist here.
 */
export function computeUnitStats(
  unit: OwnedUnit,
  activeTraits: ActiveTrait[],
  augments: AugmentDef[],
  ctx: UnitStatContext = {},
): ComputedUnitStats {
  const def = CHAMPIONS[unit.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
  const starIdx = Math.max(0, Math.min(2, unit.star - 1));
  const starHpMult = unit.star === 1 ? 1 : unit.star === 2 ? 1.8 : 3.24;
  const starAdMult = unit.star === 1 ? 1 : unit.star === 2 ? 1.5 : 2.25;
  const baseHpRaw = def.hpByStar?.[starIdx] ?? Math.round(def.hp * starHpMult);
  const baseAdRaw = def.adByStar?.[starIdx] ?? Math.round(def.ad * starAdMult);
  // 4★ (three 3★ copies / K/DA 21★ ascension): 3★ stats ×1.5.
  const baseHp = unit.star >= 4 ? Math.round(baseHpRaw * 1.5) : baseHpRaw;
  const baseAd = unit.star >= 4 ? Math.round(baseAdRaw * 1.5) : baseAdRaw;
  const baseAs = def.attackSpeed;

  let flatHp = 0;
  let hpPct = 0;
  let adPct = 0;
  let apPct = 0;
  let asPct = 0;
  let armor = def.armor;
  let mr = def.mr;
  let startMana = def.startMana;
  let maxMana = def.maxMana;
  let critChance = def.critChance ?? 0.25;
  let critDamage = 0.0;
  let lifesteal = 0;
  let manaRegen = 0;
  let durability = 0;
  let dmgAmp = 0;
  let healShieldPower = 0;
  let shieldPct = 0;
  let startShield = 0;
  let trueDmgBonus = 0;
  let precision = false;
  let teamSize = 0;
  let skillDurability = 0;

  const teamUnits = ctx.boardUnits ?? [];
  const unitTraits = getUnitTraits(unit);
  const hasTrait = (id: string): boolean => unitTraits.includes(id);
  const traitCount = (id: string): number => activeTraits.find((t) => t.id === id)?.count ?? 0;
  const isFrontRow = (row: number): boolean => (ctx.unitSide === 'enemy' ? row >= 2 : row <= 5);

  // ---- Items: component recipe stats + verified passive stats ----
  for (const itemId of unit.items) {
    const it = ITEMS[itemId];
    if (!it || it.isConsumable) continue;
    if (it.hp) flatHp += it.hp;
    if (it.armor) armor += it.armor;
    if (it.mr) mr += it.mr;
    if (it.startMana) startMana += it.startMana;
    if (it.critChance) critChance += it.critChance;
    if (it.attackSpeed) asPct += it.attackSpeed;
    if (it.adPct) adPct += it.adPct;
    if (it.apPct) apPct += it.apPct;
    if (it.hpPct) hpPct += it.hpPct;
    if (it.durability) durability += it.durability;
    if (it.critDamage) critDamage += it.critDamage;
    if (it.healShieldPower) healShieldPower += it.healShieldPower;
    if (it.teamSize) teamSize += it.teamSize;
    if (it.dmgAmp) dmgAmp += it.dmgAmp;
    if (it.manaRegen) manaRegen += it.manaRegen;
    if (it.lifesteal) lifesteal += it.lifesteal;
    if (it.precision) precision = true;
    if (itemId === 'DA_AdaptiveHelm' || itemId === 'DA_AdaptiveHelm_Radiant') {
      const radiant = itemId === 'DA_AdaptiveHelm_Radiant';
      if (def.role === 'tank' || def.role === 'fighter') {
        armor += radiant ? 85 : 35;
        mr += radiant ? 85 : 35;
      } else {
        adPct += radiant ? 0.35 : 0.10;
        apPct += radiant ? 0.35 : 0.10;
      }
    }
    if (itemId === 'DA_HandOfJustice' || itemId === 'DA_HandOfJusticeRadiant') {
      // Planning value at full HP: AD/AP doubled while above 50% HP; omnivamp doubled below 50%.
      const radiant = itemId === 'DA_HandOfJusticeRadiant';
      const base = radiant ? 0.35 : 0.18;
      adPct += base * 2;
      apPct += base * 2;
      lifesteal += radiant ? 0.25 : 0.12;
    }
    // Radiant items: real improved passives (lolchess Set 19 tooltips).
    switch (itemId) {
      case 'DA_CrownguardRadiant':
        healShieldPower += 0.50;
        break;
      case 'DA_WarmogsArmorRadiant':
        hpPct += 0.36;
        break;
      case 'DA_SunfireCape_Radiant':
        hpPct += 0.16;
        break;
      case 'DA_DragonsClawRadiant':
        hpPct += 0.28;
        break;
      case 'DA_BrambleVestRadiant':
        hpPct += 0.12;
        break;
      case 'DA_SteadfastHeartRadiant':
        // Dynamic 30% (above 50% HP) / 10% (below) durability is applied in engine applyDamage.
        break;
      case 'DA_Choreographer19_Emblem':
        // Front two rows: 25% stronger healing and shields. Back two rows: 20% attack speed.
        if (isFrontRow(unit.row)) healShieldPower += 0.25;
        else asPct += 0.2;
        break;
      case 'DA_BlueBuffRadiant':
        startMana += 20;
        break;
      case 'DA_ProtectorsVowRadiant':
        startMana += 40;
        break;
      case 'DA_InfinityEdgeRadiant':
      case 'DA_JeweledGauntletRadiant':
        precision = true;
        break;
      case 'DA_Artifact_TheIndomitable':
        hpPct += 0.15;
        break;
      default:
        break;
    }
  }
  // Hullcrusher: no adjacent ally at combat start -> +500 HP, +15% AD/AP.
  if (unit.items.includes('DA_Artifact_Hullcrusher')) {
    const hasAdjacentAlly = teamUnits.some(
      (bu) => bu.uid !== unit.uid && hexDistance({ col: unit.col, row: unit.row }, { col: bu.col, row: bu.row }) <= 1,
    );
    if (!hasAdjacentAlly) {
      flatHp += 500;
      adPct += 0.15;
      apPct += 0.15;
    }
  }
  // Support items (real Set 19 auras): Zeke's Herald, Chalice of Power, Randuin's Omen.
  for (const bu of teamUnits) {
    if (!bu.items || bu.items.length === 0) continue;
    const dist = hexDistance({ col: unit.col, row: unit.row }, { col: bu.col, row: bu.row });
    if (bu.items.includes('DA_ZekesHerald') && bu.col === unit.col && dist <= 2) asPct += 0.33;
    if (bu.items.includes('DA_ChaliceOfPower') && bu.col === unit.col && dist <= 2) {
      apPct += 0.25;
      manaRegen += 1;
    }
    if (bu.items.includes('DA_RanduinsOmen') && dist <= 1) {
      armor += 40;
      mr += 40;
    }
  }
  // Real TFT precision: equipping both IE and JG (additional precision) adds +10% crit damage.
  const precisionSources = unit.items.filter((iid) => ITEMS[iid]?.precision).length;
  if (precisionSources >= 2) critDamage += 0.10;

  // ---- Traits (verified Set 19 values) ----
  // Arcanist: all allies +12/18/35% AP; Arcanists +25/50/80% AP.
  if (traitCount('비전 마법사') >= 2) {
    const c = traitCount('비전 마법사');
    const idx = c >= 6 ? 2 : c >= 4 ? 1 : 0;
    apPct += hasTrait('비전 마법사') ? [0.25, 0.50, 0.80][idx] : [0.12, 0.18, 0.35][idx];
  }
  // Bodyguard: all allies +15 Armor/MR while a Bodyguard lives; Bodyguards +22/55/105.
  if (traitCount('경호대') >= 2) {
    armor += 15;
    mr += 15;
    if (hasTrait('경호대')) {
      const c = traitCount('경호대');
      const b = c >= 6 ? 105 : c >= 4 ? 55 : 22;
      armor += b;
      mr += b;
    }
  }
  // Juggernaut: 18~25 / 28~35 / 35~48% damage reduction scaling with missing HP (base value applied here).
  if (traitCount('전쟁기계') >= 2 && hasTrait('전쟁기계')) {
    const c = traitCount('전쟁기계');
    durability += c >= 6 ? 0.35 : c >= 4 ? 0.28 : 0.18;
  }
  // Frontman: allies +100 HP; Frontmen +15/22/35% HP (25/40/60% after first cast).
  if (traitCount('프론트맨') >= 2) {
    flatHp += 100;
    if (hasTrait('프론트맨')) {
      const c = traitCount('프론트맨');
      hpPct += c >= 6 ? 0.35 : c >= 4 ? 0.22 : 0.15;
    }
  }
  // Choreographer: front two rows gain shield 150/225/375/550, back rows gain 6/9/13/18% damage amp.
  if (traitCount('안무가') >= 2) {
    const c = traitCount('안무가');
    const shieldVal = c >= 5 ? 550 : c >= 4 ? 375 : c >= 3 ? 225 : 150;
    const ampVal = c >= 5 ? 0.18 : c >= 4 ? 0.13 : c >= 3 ? 0.09 : 0.06;
    const mult = hasTrait('안무가') ? 2 : 1;
    if (isFrontRow(unit.row)) startShield += shieldVal * mult;
    else dmgAmp += ampVal * mult;
  }
  // Classical: Classical champions gain 8/20/38% damage amp.
  if (traitCount('클래식') >= 2 && hasTrait('클래식')) {
    const c = traitCount('클래식');
    dmgAmp += c >= 6 ? 0.38 : c >= 4 ? 0.20 : 0.08;
  }
  // Gu Feng: per player level +2% AD/AP, +2 Armor/MR; at 3+ also +2% HP per level.
  if (traitCount('고풍') >= 2 && hasTrait('고풍')) {
    const lv = Math.max(1, ctx.playerLevel ?? 1);
    adPct += 0.02 * lv;
    apPct += 0.02 * lv;
    armor += 2 * lv;
    mr += 2 * lv;
    if (traitCount('고풍') >= 3) hpPct += 0.02 * lv;
  }
  // HEARTSTEEL: each member grants the team its real bonus; 7-trait doubles it for Heartsteel champions.
  if (traitCount('HEARTSTEEL') >= 1) {
    const members = new Set<string>();
    let emblemCount = 0;
    for (const bu of teamUnits) {
      const bdef = CHAMPIONS[bu.champId];
      const bt = getUnitTraits(bu);
      if (bt.includes('HEARTSTEEL') && bdef) members.add(bdef.name);
      for (const iid of bu.items) if (ITEMS[iid]?.grantedTrait === 'HEARTSTEEL') emblemCount += 1;
    }
    let hsHp = 0;
    let hsAd = 0;
    let hsAp = 0;
    let hsCrit = 0;
    let hsRes = 0;
    let hsOmni = 0;
    let hsAs = 0;
    let hsDur = 0;
    let hsHeal = 0;
    if (members.has('세트')) hsHp += 75;
    if (members.has('케인')) hsAd += 0.07;
    if (members.has('이즈리얼')) hsCrit += 0.10;
    if (members.has('크산테')) hsRes += 8;
    if (members.has('알룬')) hsAp += 0.07;
    if (members.has('요네')) hsOmni += 0.05;
    if (members.has('아펠리오스')) hsAs += 0.06;
    if (members.has('소나')) hsHeal += 0.05;
    hsDur += 0.03 * emblemCount;
    const hsMult = ((traitCount('HEARTSTEEL') >= 7 && hasTrait('HEARTSTEEL') ? 2.4 : 1) + (hasTrait('HEARTSTEEL') ? ctx.heartsteelBonus ?? 0 : 0)) * (unit.items.includes('DA_Heartsteel19_Emblem') ? 1.25 : 1);
    flatHp += hsHp * hsMult;
    adPct += hsAd * hsMult;
    apPct += hsAp * hsMult;
    critChance += hsCrit * hsMult;
    armor += hsRes * hsMult;
    mr += hsRes * hsMult;
    lifesteal += hsOmni * hsMult;
    asPct += hsAs * hsMult;
    durability += hsDur * hsMult;
    healShieldPower += hsHeal * hsMult;
  }
  // Hyperpop: Hyperpop champions gain 100/150/200/350 HP and 10/15/20/33% AS.
  if (traitCount('하이퍼팝') >= 2 && hasTrait('하이퍼팝')) {
    const c = traitCount('하이퍼팝');
    const idx = c >= 5 ? 3 : c >= 4 ? 2 : c >= 3 ? 1 : 0;
    flatHp += [100, 150, 200, 350][idx];
    asPct += [0.10, 0.15, 0.20, 0.33][idx];
  }
  // Ionic Spark trait: members gain 100/225/400 HP (gifts simulated in combat).
  if (traitCount('Ionic Spark') >= 3 && hasTrait('Ionic Spark')) {
    const c = traitCount('Ionic Spark');
    flatHp += c >= 7 ? 400 : c >= 5 ? 225 : 100;
  }
  // Jazz: per active non-unique trait +1/1.5/1.5% HP and damage amp; at 4, Jazz champions gain 50% more.
  if (traitCount('재즈') >= 2) {
    const c = traitCount('재즈');
    const activeNonUnique = activeTraits.filter((t) => t.tier > 0 && (t.breakpoints[0] ?? 1) > 1).length;
    const per = (c >= 3 ? 0.015 : 0.01) * (c >= 4 && hasTrait('재즈') ? 1.5 : 1);
    hpPct += activeNonUnique * per;
    dmgAmp += activeNonUnique * per;
  }
  // K/DA songs from the team's unique star level sum (3/5/7/10/13/15/21).
  if (traitCount('K/DA') >= 3 && hasTrait('K/DA')) {
    const starSum = traitCount('K/DA');
    const boost = starSum >= 10 ? 1.25 : 1;
    if (starSum >= 3) maxMana = Math.round(maxMana * (1 - 0.08 * boost));
    if (starSum >= 5) shieldPct += 0.12 * boost;
  }
  // Pentakill: +15/35/40% AD/AP (executions handled in combat).
  if (traitCount('펜타킬') >= 3 && hasTrait('펜타킬')) {
    const c = traitCount('펜타킬');
    const b = c >= 7 ? 0.40 : c >= 5 ? 0.35 : 0.15;
    adPct += b;
    apPct += b;
  }
  // Prodigy: allies +1 mana regen per second; Prodigies 2/3/5/6.
  if (traitCount('신동') >= 2) {
    const c = traitCount('신동');
    if (hasTrait('신동')) {
      manaRegen += c >= 5 ? 6 : c >= 4 ? 5 : c >= 3 ? 3 : 2;
    } else {
      manaRegen += 1;
    }
  }
  // Renegade: precision + 15/20/25/35% crit chance + 12/16/20/22% crit damage; 5+ durability 10%.
  if (traitCount('무법자') >= 2 && hasTrait('무법자')) {
    const c = traitCount('무법자');
    const idx = c >= 5 ? 3 : c >= 4 ? 2 : c >= 3 ? 1 : 0;
    precision = true;
    critChance += [0.15, 0.20, 0.25, 0.35][idx];
    critDamage += [0.12, 0.16, 0.20, 0.22][idx];
    if (c >= 5) durability += 0.10;
  }
  // Slayer: +20/35/55% AS and 8/10/12% omnivamp; scales up to 2x with missing HP (combat handles ramp).
  if (traitCount('학살자') >= 2 && hasTrait('학살자')) {
    const c = traitCount('학살자');
    const idx = c >= 6 ? 2 : c >= 4 ? 1 : 0;
    asPct += [0.20, 0.35, 0.55][idx];
    lifesteal += [0.08, 0.10, 0.12][idx];
  }
  // Swiftstriker: all allies +10% AS; stacks handled in combat.
  if (traitCount('신속타격대') >= 2) asPct += 0.10;
  // True Damage: True Damage champions deal +18/30% true damage.
  if (traitCount('True Damage') >= 3 && hasTrait('True Damage')) {
    trueDmgBonus += traitCount('True Damage') >= 5 ? 0.30 : 0.18;
  }
  // Beach Pop: Beach Pop champions gain 25/45% AS (instruments/heals handled in combat).
  if (traitCount('비치 팝') >= 3 && hasTrait('비치 팝')) {
    asPct += traitCount('비치 팝') >= 5 ? 0.45 : 0.25;
  }
  // Rock 4+: Rock champions heal 10% of damage dealt.
  if (traitCount('락') >= 4 && hasTrait('락')) lifesteal += 0.10;
  // Star Maker: +12% AD; the member with the most items (magnate) gains an extra 20/40% AD.
  if (traitCount('스타 제조기') >= 2 && hasTrait('스타 제조기')) {
    adPct += 0.12;
    let bestUid: string | null = null;
    let maxItems = -1;
    for (const bu of teamUnits) {
      if (!getUnitTraits(bu).includes('스타 제조기')) continue;
      if (bu.items.length > maxItems) {
        maxItems = bu.items.length;
        bestUid = bu.uid;
      }
    }
    if (bestUid === unit.uid || unit.items.includes('DA_Hitmaker19_Emblem')) adPct += traitCount('스타 제조기') >= 4 ? 0.45 : 0.20;
  }
  // Emo: Amumu gains 25/40/55 Armor/MR when starting with no adjacent ally.
  if (traitCount('이모코어') >= 1 && def.name === '아무무') {
    const adjacent = teamUnits.some(
      (bu) => bu.uid !== unit.uid && hexDistance({ col: unit.col, row: unit.row }, { col: bu.col, row: bu.row }) <= 1,
    );
    if (!adjacent) {
      const b = unit.star === 1 ? 25 : unit.star === 2 ? 40 : 55;
      armor += b;
      mr += b;
    }
  }
  // R&B: all allies take 6% less damage from skills.
  if (traitCount('R&B') >= 1) skillDurability += 0.06;
  // Tango: Twisted Fate + nearest ally gain 15% AS.
  if (traitCount('탱고') >= 1) {
    const tf = teamUnits.find((bu) => CHAMPIONS[bu.champId]?.name === '트위스티드 페이트');
    if (tf) {
      let partner: OwnedUnit | null = null;
      let bestDist = Infinity;
      for (const bu of teamUnits) {
        if (bu.uid === tf.uid) continue;
        const d = worldDistance(hexToWorld(bu.col, bu.row).x, hexToWorld(bu.col, bu.row).z, hexToWorld(tf.col, tf.row).x, hexToWorld(tf.col, tf.row).z);
        if (d < bestDist) {
          bestDist = d;
          partner = bu;
        }
      }
      if (unit.uid === tf.uid || (partner && unit.uid === partner.uid)) asPct += 0.15;
    }
  }
  // Heart's Melody (Gwen): Gwen and adjacent allies gain 10% durability.
  if (traitCount('선율의 심장') >= 1) {
    const gwen = teamUnits.find((bu) => CHAMPIONS[bu.champId]?.name === '그웬');
    if (gwen) {
      const d = hexDistance({ col: unit.col, row: unit.row }, { col: gwen.col, row: gwen.row });
      if (unit.uid === gwen.uid || d <= 1) durability += 0.10;
    }
  }
  // Illbeats (2/3/4): balanced mix grants 10% / 16% / 27% HP, AD, AP (allies receive 50%).
  if (traitCount('일류 비트') >= 2) {
    const ic = traitCount('일류 비트');
    const mix = ic >= 4 ? 0.27 : ic >= 3 ? 0.16 : 0.10;
    const mult = hasTrait('일류 비트') ? 1 : 0.5;
    hpPct += mix * mult;
    adPct += mix * mult;
    apPct += mix * mult;
  }
  // Manager (2/3/4): spotlight unit (most items, tie-break highest cost) starts with +6% AD/AP.
  if (traitCount('매니저') >= 2 && teamUnits.length > 0) {
    let spot = teamUnits[0];
    for (const bu of teamUnits) {
      const buCost = CHAMPIONS[bu.champId]?.cost ?? 0;
      const spotCost = CHAMPIONS[spot.champId]?.cost ?? 0;
      if (bu.items.length > spot.items.length || (bu.items.length === spot.items.length && buCost > spotCost)) {
        spot = bu;
      }
    }
    if (unit.uid === spot.uid) {
      adPct += 0.06;
      apPct += 0.06;
    }
  }
  // EDM (2): faster, stronger casts for EDM champions.
  if (traitCount('EDM') >= 2 && hasTrait('EDM')) {
    asPct += 0.20;
    apPct += 0.25;
    maxMana = Math.max(20, maxMana - 15);
  }
  // Record Executive / 음반계 거물 (1): highest-cost non-Mundo ally gains 5% damage amp.
  if (traitCount('음반계 거물') >= 1) {
    const candidates = teamUnits.filter((bu) => CHAMPIONS[bu.champId]?.name !== '문도 박사');
    if (candidates.length > 0) {
      let lead = candidates[0];
      for (const bu of candidates) {
        if ((CHAMPIONS[bu.champId]?.cost ?? 0) > (CHAMPIONS[lead.champId]?.cost ?? 0)) lead = bu;
      }
      if (unit.uid === lead.uid) dmgAmp += 0.05;
    }
  }

  // ---- Augments ----
  // Augments count rows from the player's side; the enemy's board is the same one turned around.
  const ownSide = (u: OwnedUnit): OwnedUnit => (ctx.unitSide === 'enemy' ? { ...u, col: 6 - u.col, row: 7 - u.row } : u);
  for (const aug of augments) {
    const e = aug.effects;
    if (e.hp) flatHp += e.hp;
    if (e.hpPct) hpPct += e.hpPct;
    if (e.adPct) adPct += e.adPct;
    if (e.apPct) apPct += e.apPct;
    if (e.ap) apPct += e.ap / 100;
    if (e.asPct) asPct += e.asPct;
    if (e.startMana) startMana += e.startMana;
    if (e.armor) {
      armor += e.armor;
      mr += e.armor;
    }
    if (e.critChance) critChance += e.critChance;
    if (e.critDamage) critDamage += e.critDamage;
    if (e.lifesteal) lifesteal += e.lifesteal;
    if (e.durability) durability += e.durability;
    if (e.trueDmgBonus) trueDmgBonus += e.trueDmgBonus;
    if (e.precision) precision = true;
    if (e.teamSize) teamSize += e.teamSize;
    const bonus = augmentStatBonus(aug.id, ownSide(unit), teamUnits.map(ownSide), UNLOCKABLE_IDS);
    flatHp += bonus.flatHp ?? 0;
    hpPct += bonus.hpPct ?? 0;
    adPct += bonus.adPct ?? 0;
    apPct += bonus.apPct ?? 0;
    asPct += bonus.asPct ?? 0;
    dmgAmp += bonus.dmgAmp ?? 0;
    durability += bonus.durability ?? 0;
    critChance += bonus.critChance ?? 0;
    manaRegen += bonus.manaRegen ?? 0;
    switch (aug.id) {
      case 'DA_HoldTheLine': {
        const isBack = ctx.unitSide === 'enemy' ? unit.row <= 1 : unit.row >= 6;
        if (isBack) {
          const front = teamUnits.filter((bu) => isFrontRow(bu.row)).length;
          adPct += 0.11 * front;
          apPct += 0.11 * front;
        }
        break;
      }
      case 'DA_VerticalityI':
      case 'DA_VerticalityII':
      case 'DA_VerticalityIII': {
        const myTraits = new Set(unitTraits);
        let share = 0;
        for (const bu of teamUnits) {
          if (bu.uid === unit.uid) continue;
          if (getUnitTraits(bu).some((t) => myTraits.has(t))) share += 1;
        }
        const adPer = aug.id === 'DA_VerticalityIII' ? 0.035 : aug.id === 'DA_VerticalityII' ? 0.02 : 0.01;
        const resPer = aug.id === 'DA_VerticalityIII' ? 3 : aug.id === 'DA_VerticalityII' ? 2 : 1.5;
        adPct += adPer * share;
        apPct += adPer * share;
        armor += resPer * share;
        mr += resPer * share;
        break;
      }
      case 'DA_BodyguardTraining': {
        const lv = Math.max(1, ctx.playerLevel ?? 1);
        const val = 15 + 2 * lv;
        armor += val;
        mr += val;
        break;
      }
      case 'DA_MakeshiftArmorI':
        if (unit.items.length === 0) {
          armor += 30;
          mr += 30;
        }
        break;
      case 'DA_MakeshiftArmorII':
        if (unit.items.length === 0) {
          armor += 55;
          mr += 55;
        }
        break;
      case 'DA_PlotArmor':
        armor += 10;
        mr += 10;
        break;
      case 'DA_BoxingLessons': {
        const front = teamUnits.filter((bu) => isFrontRow(bu.row)).length;
        flatHp += 30 * front;
        break;
      }
      case 'DA_TwinGuardians': {
        const front = teamUnits.filter((bu) => isFrontRow(bu.row));
        if (front.length === 2 && isFrontRow(unit.row)) {
          flatHp += 100;
          armor += 35;
          mr += 35;
        }
        break;
      }
      case 'DA_StrangeDuet':
      case 'DA_StrangeDuetII':
      case 'DA_StrangeDuetIII': {
        const adjacent = teamUnits.filter(
          (bu) => bu.uid !== unit.uid && hexDistance({ col: unit.col, row: unit.row }, { col: bu.col, row: bu.row }) <= 1,
        ).length;
        if (adjacent === 1) {
          durability += aug.id === 'DA_StrangeDuetIII' ? 0.08 : aug.id === 'DA_StrangeDuetII' ? 0.05 : 0.03;
          dmgAmp += aug.id === 'DA_StrangeDuetIII' ? 0.14 : aug.id === 'DA_StrangeDuetII' ? 0.08 : 0.05;
        }
        break;
      }
      case 'DA_GroupHugI':
      case 'DA_GroupHugII': {
        const adjacent = teamUnits.filter(
          (bu) => bu.uid !== unit.uid && hexDistance({ col: unit.col, row: unit.row }, { col: bu.col, row: bu.row }) <= 1,
        ).length;
        const val = (aug.id === 'DA_GroupHugII' ? 10 : 7) * adjacent;
        armor += val;
        mr += val;
        break;
      }
      case 'DA_BattleOfTheBands': {
        const bands = new Set(['락', '재즈', 'EDM', '하이퍼팝', '비치 팝', 'R&B', '클래식']);
        const activeBands = activeTraits.filter((t) => bands.has(t.id) && t.tier > 0).length;
        if (activeBands >= 2) {
          adPct += 0.18;
          apPct += 0.18;
        }
        break;
      }
      case 'DA_DoubleTrouble': {
        const copies = teamUnits.filter((bu) => bu.champId === unit.champId && bu.location === 'board').length;
        if (copies === 2) {
          adPct += 0.30;
          apPct += 0.30;
          armor += 30;
          mr += 30;
        }
        break;
      }
      case 'DA_EarlyLearnings': {
        const pvp = Math.max(0, ctx.pvpCombats ?? 0);
        const mult = def.cost === 1 ? 2 : 1;
        adPct += (0.03 + 0.01 * pvp) * mult;
        apPct += (0.03 + 0.01 * pvp) * mult;
        break;
      }
      case 'DA_FocusedFire':
        adPct += 0.10;
        break;
      case 'DA_MadScience': {
        const roll = hashLocal(`${unit.uid}:${def.id}`) % 2;
        if (roll === 0) {
          hpPct += 0.12;
          adPct += 0.16;
          apPct += 0.16;
        } else {
          durability += 0.11;
          asPct += 0.16;
        }
        break;
      }
      case 'DA_ComebackStory': {
        const missing = Math.max(0, 100 - (ctx.playerHp ?? 100));
        flatHp += 4 * missing;
        asPct += 0.004 * missing;
        break;
      }
      case 'DA_Flexible': {
        flatHp += 18 * unit.items.filter((iid) => ITEMS[iid]?.isEmblem).length;
        break;
      }
      case 'DA_SweetTreats': {
        flatHp += 16 * unit.items.length;
        break;
      }
      case 'DA_BeltOverflow': {
        flatHp += 85 * unit.items.filter((iid) => iid === 'DA_Component_GiantsBelt').length;
        break;
      }
      case 'DA_SwordOverflow': {
        asPct += 0.04 * unit.items.filter((iid) => iid === 'DA_Component_BFSword').length;
        break;
      }
      case 'DA_WandOverflow': {
        asPct += 0.05 * unit.items.filter((iid) => iid === 'DA_Component_NeedlesslyLargeRod').length;
        break;
      }
      default:
        break;
    }
  }

  // Producer Sona: all bonus Attack Damage and Attack Speed convert into Ability Power.
  if (traitCount('프로듀서') >= 1 && def.name === '소나') apPct += adPct + Math.max(0, asPct);
  // Composer Malzahar: each owned instrument grants 3% AP to allies (6% to Malzahar).
  if (traitCount('작곡가') >= 1 && teamUnits.some((bu) => CHAMPIONS[bu.champId]?.name === '말자하')) {
    const instruments = Math.min(5, Math.max(0, ctx.malzaharInstruments ?? 0));
    if (instruments > 0) apPct += 0.03 * instruments * (def.name === '말자하' ? 2 : 1);
  }
  // Casters regenerate 2 mana per second.
  if (def.role === 'caster') manaRegen += 2;
  if (def.id === 'DA_Nunu19') manaRegen += unit.star >= 3 ? 40 : 10;
  const maxHp = Math.round((baseHp + flatHp) * (1 + hpPct));
  if (unit.items.includes('DA_Juggernaut19_Emblem')) dmgAmp += (maxHp / 1000) * 0.05;
  if (unit.items.includes('DA_Bodyguard19_Emblem')) {
    adPct += armor * 0.002;
    apPct += mr * 0.002;
  }
  // Country Alistar: 15% durability when his bonus HP is 450+.
  if (traitCount('컨트리') >= 1 && def.name === '알리스타' && maxHp - baseHp >= 450) durability += 0.15;
  startShield += Math.round(maxHp * shieldPct);
  const has = (id: string): boolean => unit.items.includes(id);
  const ad = Math.round(baseAd * (1 + adPct * (has('DA_DeathbladeRadiant') ? 1.3 : has('DA_Deathblade') ? 1.15 : 1)));
  const ap = Math.round(100 * (1 + apPct * (has('DA_RabadonsDeathcap_Radiant') ? 1.3 : has('DA_RabadonsDeathcap') ? 1.15 : 1)));
  const attackSpeed = Math.min(5, Number((baseAs * (1 + asPct)).toFixed(3)));
  const finalMaxMana = def.maxMana < 10 ? def.maxMana : Math.max(10, maxMana);
  return {
    maxHp,
    ad,
    ap,
    armor: Math.round(armor),
    mr: Math.round(mr),
    attackSpeed,
    range: def.range,
    maxMana: finalMaxMana,
    startMana: Math.min(finalMaxMana, Math.max(0, startMana)),
    critChance: Math.min(1, critChance),
    critMultiplier: 1.4 + critDamage,
    lifesteal,
    manaRegen,
    durability: Math.min(0.9, durability),
    dmgAmp,
    healShieldPower,
    startShield,
    trueDmgBonus,
    precision,
    teamSize,
    skillDurability,
    adPct,
    apPct,
    asPct,
  };
}

// TFT Set 19 player damage: base damage by stage + 1 per surviving enemy unit.
const STAGE_BASE_DAMAGE: Record<number, number> = {
  1: 0,
  2: 2,
  3: 6,
  4: 7,
  5: 10,
  6: 12,
  7: 17,
};

export function getStageBaseDamage(stage: number): number {
  if (stage >= 8) return 150;
  return STAGE_BASE_DAMAGE[Math.max(1, Math.floor(stage))] ?? 0;
}

export function calcRoundPlayerDamage(stage: number, survivingEnemies: number): number {
  return getStageBaseDamage(stage) + Math.max(0, Math.floor(survivingEnemies));
}

export interface PveLootSpec {
  rarity: LootOrb['rarity'];
  gold: number;
  itemId?: ItemId;
  itemIds?: ItemId[];
  champId?: string;
  champIds?: string[];
  orbKind?: LootOrb['orbKind'];
  anvils?: LootOrb['anvils'];
}

interface StageLootCombo {
  odds: number;
  components: number;
  orbs: Partial<Record<'gray' | 'blue' | 'gold' | 'prismatic', number>>;
}

// Set 19 PvE round loot distribution (tftips/littlebuddybot, patch 19.2b):
// orb tiers + component count per stage; every player gets the same tiers, contents differ.
const STAGE_LOOT_TABLES: Record<number, StageLootCombo[]> = {
  1: [
    { odds: 34.59, components: 3, orbs: { gray: 3 } },
    { odds: 34.59, components: 3, orbs: { blue: 1 } },
    { odds: 9.4, components: 2, orbs: { gray: 3, blue: 1 } },
    { odds: 9.4, components: 2, orbs: { blue: 2 } },
    { odds: 2.96, components: 5, orbs: { gray: 3 } },
    { odds: 2.96, components: 5, orbs: { blue: 1 } },
    { odds: 2.51, components: 4, orbs: { blue: 1 } },
    { odds: 2.39, components: 3, orbs: { blue: 2 } },
    { odds: 1.21, components: 3, orbs: { gray: 5 } },
  ],
  2: [
    { odds: 19.64, components: 3, orbs: { gray: 1 } },
    { odds: 16.8, components: 2, orbs: { gray: 1 } },
    { odds: 16.78, components: 2, orbs: { blue: 1 } },
    { odds: 14.68, components: 3, orbs: { blue: 1 } },
    { odds: 12.6, components: 2, orbs: { gray: 2 } },
    { odds: 5.43, components: 3, orbs: { gray: 3 } },
    { odds: 4.5, components: 2, orbs: { gray: 1, gold: 1 } },
    { odds: 4.19, components: 2, orbs: { gray: 1, blue: 1 } },
    { odds: 4.15, components: 2, orbs: { blue: 2 } },
    { odds: 1.22, components: 2, orbs: { blue: 1, gold: 1 } },
  ],
  3: [
    { odds: 19.94, components: 4, orbs: { gray: 1 } },
    { odds: 19.91, components: 4, orbs: { gray: 2 } },
    { odds: 16.94, components: 3, orbs: { gray: 1, blue: 1 } },
    { odds: 12.7, components: 3, orbs: { gray: 3 } },
    { odds: 12.7, components: 3, orbs: { blue: 2 } },
    { odds: 4.98, components: 4, orbs: { blue: 1 } },
    { odds: 3.57, components: 5, orbs: { gray: 1 } },
    { odds: 3.3, components: 3, orbs: { gray: 1, gold: 1 } },
    { odds: 2.22, components: 3, orbs: { gray: 1, prismatic: 1 } },
    { odds: 2.12, components: 2, orbs: { blue: 2 } },
    { odds: 1.38, components: 3, orbs: { blue: 1, gold: 1 } },
    { odds: 0.24, components: 4, orbs: { gray: 1, gold: 1 } },
  ],
  4: [
    { odds: 18.02, components: 3, orbs: { gray: 2 } },
    { odds: 17.97, components: 3, orbs: { gray: 1, blue: 1 } },
    { odds: 17.97, components: 3, orbs: { gray: 2, blue: 1 } },
    { odds: 15.01, components: 4, orbs: { gray: 1 } },
    { odds: 13.51, components: 3, orbs: { gray: 3 } },
    { odds: 4.86, components: 5, orbs: { gray: 1 } },
    { odds: 3.78, components: 4, orbs: { gray: 1, blue: 1 } },
    { odds: 3.58, components: 3, orbs: { gray: 1, gold: 1 } },
    { odds: 2.74, components: 4, orbs: { blue: 2 } },
    { odds: 1.66, components: 2, orbs: { gray: 2, prismatic: 1 } },
    { odds: 0.88, components: 3, orbs: { blue: 2, gold: 1 } },
    { odds: 0.03, components: 2, orbs: { gold: 1, prismatic: 1 } },
  ],
};

export function generatePveLootPlan(
  stage: number,
  pveRoundsInStage: number,
  rng: () => number = Math.random,
  unlocked: ReadonlySet<string> = new Set(),
): PveLootSpec[][] {
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];
  // Real TFT component bag: draw without replacement from the 8 components before refilling so a stage never floods duplicates.
  let compBag: ItemId[] = [];
  const comp = (): ItemId => {
    if (compBag.length === 0) {
      compBag = [...COMPONENT_ITEM_IDS];
      for (let i = compBag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [compBag[i], compBag[j]] = [compBag[j], compBag[i]];
      }
    }
    return compBag.pop()!;
  };
  const completed = (): ItemId => pick(COMPLETED_ITEM_IDS);
  const champOfCost = (cost: number): string | undefined => {
    const pool = STANDARD_CHAMPION_IDS.filter((id) => CHAMPIONS[id]?.cost === cost && (!UNLOCKABLE_IDS.has(id) || unlocked.has(id)));
    return pool.length > 0 ? pick(pool) : undefined;
  };
  const champsOfCost = (cost: number, count: number): string[] => {
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      const id = champOfCost(cost);
      if (id) out.push(id);
    }
    return out;
  };
  const completedAnvil = (): PveLootSpec => ({
    rarity: 'gold',
    gold: 0,
    itemIds: [completed()],
    orbKind: 'completed_anvil',
  });
  const componentAnvil = (): PveLootSpec => ({
    rarity: 'blue',
    gold: 0,
    itemIds: [comp()],
    orbKind: 'component_anvil',
  });

  const rollGray = (): PveLootSpec => {
    const r = rng();
    if (stage <= 2) {
      if (r < 0.48) return { rarity: 'common', gold: 0, champIds: champsOfCost(1, 2) };
      if (r < 0.94) return { rarity: 'common', gold: 0, champIds: champsOfCost(2, 1) };
      if (r < 0.97) return { rarity: 'common', gold: 2, itemIds: [REFORGER_ID] };
      if (r < 0.98) return { rarity: 'common', gold: 2, itemIds: [ITEM_REMOVER_EXTRA_ID] };
      return { rarity: 'common', gold: 0, itemIds: [LESSER_DUPLICATOR_ID] };
    }
    if (r < 0.49) return { rarity: 'common', gold: 0, champIds: champsOfCost(3, 1) };
    if (r < 0.94) return { rarity: 'common', gold: 1, champIds: champsOfCost(2, 1) };
    if (r < 0.97) return { rarity: 'common', gold: 3, itemIds: [REFORGER_ID] };
    if (r < 0.98) return { rarity: 'common', gold: 3, itemIds: [ITEM_REMOVER_EXTRA_ID] };
    return { rarity: 'common', gold: 0, itemIds: [LESSER_DUPLICATOR_ID] };
  };
  const rollBlue = (): PveLootSpec => {
    const r = rng();
    if (stage <= 3) {
      if (r < 0.33) return { rarity: 'blue', gold: 0, champIds: champsOfCost(3, 2) };
      if (r < 0.64) return { rarity: 'blue', gold: 3, champIds: champsOfCost(3, 1) };
      if (r < 0.95) return { rarity: 'blue', gold: 0, champIds: champsOfCost(2, 3) };
      if (r < 0.97) return { rarity: 'blue', gold: 0, champIds: champsOfCost(2, 2), itemIds: [LESSER_DUPLICATOR_ID] };
      if (r < 0.99) return { rarity: 'blue', gold: 6, itemIds: [REFORGER_ID] };
      return { rarity: 'blue', gold: 0, champIds: champsOfCost(3, 1), itemIds: [CHAMPION_DUPLICATOR_ID] };
    }
    if (r < 0.49) return { rarity: 'blue', gold: 4, champIds: champsOfCost(4, 1) };
    if (r < 0.96) return { rarity: 'blue', gold: 2, champIds: champsOfCost(3, 2) };
    if (r < 0.99) return { rarity: 'blue', gold: 8, itemIds: [REFORGER_ID] };
    return { rarity: 'blue', gold: 3, itemIds: [CHAMPION_DUPLICATOR_ID] };
  };
  const rollGold = (): PveLootSpec => {
    const r = rng();
    if (stage <= 3) {
      if (r < 0.2) return { rarity: 'gold', gold: 15 };
      if (r < 0.38) return completedAnvil();
      if (r < 0.53) return { rarity: 'gold', gold: 4, itemIds: [pick([SPATULA_ID, FRYING_PAN_ID]), REFORGER_ID] };
      if (r < 0.68) return { rarity: 'gold', gold: 6, champIds: champsOfCost(4, 2) };
      if (r < 0.81) return { rarity: 'gold', gold: 2, champIds: champsOfCost(3, 4) };
      if (r < 0.91) return { rarity: 'gold', gold: 1, itemIds: ['DA_ThiefsGloves'] };
      if (r < 0.94) return { rarity: 'gold', gold: 6, itemIds: [CHAMPION_DUPLICATOR_ID] };
      if (r < 0.97) return { rarity: 'gold', gold: 2, itemIds: [CHAMPION_DUPLICATOR_ID, LESSER_DUPLICATOR_ID] };
      return { rarity: 'gold', gold: 5, champIds: Array(3).fill(champsOfCost(3, 1)[0]).filter(Boolean) };
    }
    if (r < 0.21) return { rarity: 'gold', gold: 13, champIds: champsOfCost(5, 1) };
    if (r < 0.42) return { rarity: 'gold', gold: 2, anvils: ['component', 'component'] };
    if (r < 0.58) return { rarity: 'gold', gold: 10, champIds: champsOfCost(4, 2) };
    if (r < 0.74) return { rarity: 'gold', gold: 2, anvils: ['completed'] };
    if (r < 0.85) return { rarity: 'gold', gold: 3, itemIds: ['DA_ThiefsGloves'] };
    if (r < 0.903) return { rarity: 'gold', gold: 1, itemIds: [pick([SPATULA_ID, FRYING_PAN_ID]), REFORGER_ID], anvils: ['component'] };
    if (r < 0.956) return { rarity: 'gold', gold: 8, itemIds: [CHAMPION_DUPLICATOR_ID] };
    return { rarity: 'gold', gold: 7, champIds: champsOfCost(5, 2) };
  };
  // Seven equally likely sets, each worth 40 gold.
  const rollPrismatic = (): PveLootSpec =>
    pick<PveLootSpec>([
      { rarity: 'prismatic', gold: 10, itemIds: [RADIANT_LUCKY_CHEST_ID] },
      { rarity: 'prismatic', gold: 25, itemIds: [ITEM_REMOVER_EXTRA_ID], anvils: ['artifact'] },
      // The published table says 24 upgrades here, which cannot be worth 40 gold next to "24 gold and one upgrade"; two can.
      { rarity: 'prismatic', gold: 0, itemIds: [MASTERWORK_UPGRADE_ID, MASTERWORK_UPGRADE_ID, ITEM_REMOVER_EXTRA_ID], anvils: ['component'] },
      { rarity: 'prismatic', gold: 24, itemIds: [MASTERWORK_UPGRADE_ID] },
      { rarity: 'prismatic', gold: 18, itemIds: [REFORGER_ID, FRYING_PAN_ID], anvils: ['completed', 'component'] },
      { rarity: 'prismatic', gold: 0, itemIds: [ITEM_REMOVER_EXTRA_ID], anvils: ['artifact', 'artifact'] },
      { rarity: 'prismatic', gold: 18, itemIds: [REFORGER_ID, SPATULA_ID], anvils: ['completed', 'component'] },
    ]);

  const rounds: PveLootSpec[][] = Array.from({ length: Math.max(1, pveRoundsInStage) }, () => []);
  if (stage <= 4) {
    const table = STAGE_LOOT_TABLES[stage] ?? STAGE_LOOT_TABLES[4];
    const total = table.reduce((s, c) => s + c.odds, 0);
    let roll = rng() * total;
    let combo = table[table.length - 1];
    for (const c of table) {
      roll -= c.odds;
      if (roll < 0) {
        combo = c;
        break;
      }
    }
    const compOrbs: PveLootSpec[] = [];
    for (let i = 0; i < combo.components; i++) {
      const isAnvil = stage >= 4 && i === 0;
      compOrbs.push({
        // Real TFT: single component orbs are gray (common); component anvils are blue.
        rarity: isAnvil ? 'blue' : 'common',
        gold: 0,
        itemIds: [comp()],
        orbKind: isAnvil ? 'component_anvil' : 'component',
      });
    }
    const contentOrbs: PveLootSpec[] = [];
    for (let i = 0; i < (combo.orbs.gray ?? 0); i++) contentOrbs.push(rollGray());
    for (let i = 0; i < (combo.orbs.blue ?? 0); i++) contentOrbs.push(rollBlue());
    for (let i = 0; i < (combo.orbs.gold ?? 0); i++) contentOrbs.push(rollGold());
    for (let i = 0; i < (combo.orbs.prismatic ?? 0); i++) contentOrbs.push(rollPrismatic());
    const n = Math.max(1, pveRoundsInStage);
    compOrbs.forEach((orb, i) => rounds[i % n].push(orb));
    contentOrbs.forEach((orb, i) => rounds[i % n].push(orb));
    return rounds;
  }
  // Epic monsters from stage 5 onward: guaranteed completed item anvil + two orbs of champions/gold.
  const bossOrbs: PveLootSpec[] = [
    { ...completedAnvil(), rarity: 'gold' },
    { ...rollGray(), rarity: 'common' },
    { ...rollBlue(), rarity: 'blue' },
  ];
  return [bossOrbs];
}

interface AiComp {
  picks: string[];
}

export function generateAiBoard(
  stage: number,
  rng: () => number = Math.random,
  levelHint?: number,
  held: Array<Pick<OwnedUnit, 'champId' | 'star'>> = [],
): OwnedUnit[] {
  const remaining = getPoolRemaining(held);
  const level = Math.max(1, Math.min(10, Math.floor(levelHint ?? Math.min(9, stage + 2))));
  const unitCount = Math.min(8, Math.max(1, level));
  const maxCost = stage <= 1 ? 2 : stage === 2 ? 3 : stage === 3 ? 4 : 5;
  const pool = STANDARD_CHAMPION_IDS.filter((id) => {
    const c = CHAMPIONS[id];
    // Rivals have not finished any unlock quest during the first stage.
    if (stage <= 1 && UNLOCKABLE_IDS.has(id)) return false;
    return c && c.cost <= maxCost && c.cost >= 1 && c.cost <= 5 && (remaining.get(id) ?? 0) > 0;
  });
  if (pool.length === 0) return [];

  // AI drafts a coherent trait comp instead of random units.
  const traitPool = new Map<string, string[]>();
  for (const id of pool) {
    for (const t of CHAMPIONS[id].traits) {
      const list = traitPool.get(t) ?? [];
      list.push(id);
      traitPool.set(t, list);
    }
  }
  const themes = [...traitPool.entries()]
    .filter(([t, list]) => list.length >= 2 && (TRAITS[t]?.breakpoints?.[0] ?? 99) <= 6)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 14);
  const themeTrait = themes.length > 0
    ? themes[Math.floor(rng() * themes.length) % themes.length][0]
    : null;

  const comp: AiComp = { picks: [] };
  const addChamp = (id: string): void => {
    if (comp.picks.length >= unitCount || comp.picks.includes(id)) return;
    comp.picks.push(id);
  };
  if (themeTrait) {
    const mates = [...(traitPool.get(themeTrait) ?? [])].sort(
      (a, b) => CHAMPIONS[b].cost - CHAMPIONS[a].cost || (CHAMPIONS[b].range - CHAMPIONS[a].range),
    );
    for (const id of mates) addChamp(id);
  }
  // Fill remaining slots with units that share the most traits with already drafted units.
  let guard = 0;
  while (comp.picks.length < unitCount && guard < 80) {
    guard += 1;
    const activeTraitCounts = new Map<string, number>();
    for (const id of comp.picks) {
      for (const t of CHAMPIONS[id].traits) {
        activeTraitCounts.set(t, (activeTraitCounts.get(t) ?? 0) + 1);
      }
    }
    let bestId: string | null = null;
    let bestScore = -Infinity;
    for (const id of pool) {
      if (comp.picks.includes(id)) continue;
      let score = CHAMPIONS[id].cost * 1.6 + rng() * 1.1;
      for (const t of CHAMPIONS[id].traits) {
        score += (activeTraitCounts.get(t) ?? 0) * 2.4;
      }
      if (score > bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
    if (!bestId) break;
    addChamp(bestId);
  }

  const star2Chance = stage <= 2 ? 0.15 : stage === 3 ? 0.45 : stage === 4 ? 0.75 : 0.9;
  const star3Chance = stage >= 6 ? 0.4 : stage >= 5 ? 0.25 : stage >= 4 ? 0.1 : 0;
  const usedSlots = new Set<string>();
  const placed: OwnedUnit[] = [];

  // Sort so carries get placed first, with melee in front rows and ranged in back rows.
  const ordered = [...comp.picks].sort((a, b) => {
    const ca = CHAMPIONS[a];
    const cb = CHAMPIONS[b];
    return cb.cost - ca.cost;
  });

  ordered.forEach((champId, i) => {
    const def = CHAMPIONS[champId];
    const isRanged = def.range >= 2;
    const rows = isRanged ? [0, 1, 2] : [3, 2, 1];
    const cols = isRanged ? [3, 2, 4, 1, 5, 0, 6] : [3, 2, 4, 1, 5, 0, 6];
    let col = 3;
    let row = rows[0];
    let placedOk = false;
    for (const r of rows) {
      for (const c of cols) {
        if (!usedSlots.has(`${c},${r}`)) {
          col = c;
          row = r;
          placedOk = true;
          break;
        }
      }
      if (placedOk) break;
    }
    if (!placedOk) return;
    usedSlots.add(`${col},${row}`);

    const roll = rng();
    let star: 1 | 2 | 3 = 1;
    if (roll < star3Chance) star = 3;
    else if (roll < star3Chance + star2Chance) star = 2;
    if (star === 3 && def.cost >= 4 && stage < 5) star = 2;
    // Never field more copies than the pool still has.
    while (star > 1 && 3 ** (star - 1) > (remaining.get(champId) ?? 0)) star = (star - 1) as 1 | 2;

    placed.push({
      uid: `ai_${stage}_${i}_${Math.floor(rng() * 1e6)}`,
      champId,
      star,
      location: 'board',
      col,
      row,
      benchIndex: -1,
      items: [],
    });
  });

  // Itemize the strongest carries with role-appropriate completed items.
  const itemPool = COMPLETED_ITEM_IDS.filter((id) => ITEMS[id] && !ITEMS[id].isEmblem);
  const itemBudget = stage <= 1 ? 0 : Math.min(7, Math.floor(placed.length / 2) + (stage >= 4 ? 1 : 0));
  const carries = [...placed].sort((a, b) => CHAMPIONS[b.champId].cost - CHAMPIONS[a.champId].cost);
  let given = 0;
  for (const unit of carries) {
    if (given >= itemBudget || itemPool.length === 0) break;
    const def = CHAMPIONS[unit.champId];
    const wantsAp = def.damageType === 'magic' || def.traits.includes('비전 마법사') || def.archetype === 'mage';
    const preferred = itemPool.filter((id) => {
      const it = ITEMS[id];
      const tanky = (it.hp ?? 0) > 0 || (it.armor ?? 0) > 0 || (it.mr ?? 0) > 0;
      if (def.range <= 1) return tanky || (it.hpPct ?? 0) > 0 || (it.durability ?? 0) > 0;
      return wantsAp
        ? (it.apPct ?? 0) > 0 || (it.startMana ?? 0) > 0 || (it.healShieldPower ?? 0) > 0
        : (it.adPct ?? 0) > 0 || (it.attackSpeed ?? 0) > 0 || (it.critChance ?? 0) > 0;
    });
    const src = preferred.length > 0 ? preferred : itemPool;
    const maxOnUnit = unit.star >= 2 ? 3 : 2;
    for (let k = 0; k < maxOnUnit && given < itemBudget; k++) {
      const pick = src[Math.floor(rng() * src.length) % src.length];
      if (!pick || unit.items.includes(pick)) continue;
      unit.items.push(pick);
      given += 1;
    }
  }

  return placed.sort((a, b) => a.row - b.row || a.col - b.col);
}
