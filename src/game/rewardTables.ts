import type { AugmentTier, ItemId } from './types';

/** Set 19 reward tables (patch 19.2): what the Golden Egg, Thief's Gloves and booster packs give, and how augment tiers go together. */

const item = (n: string): ItemId => `DA_${n}`;
const part = (n: string): ItemId => `DA_Component_${n}`;

const COMPLETED = [
  'AdaptiveHelm', 'ArchangelsStaff', 'Bloodthirster', 'BlueBuff', 'BrambleVest', 'Crownguard', 'Deathblade', 'DragonsClaw', 'EdgeOfNight', 'Evenshroud',
  'GargoyleStoneplate', 'GiantSlayer', 'GuinsoosRageblade', 'HandOfJustice', 'HextechGunblade', 'InfinityEdge', 'IonicSpark', 'JeweledGauntlet', 'KrakensFury',
  'LastWhisper', 'Morellonomicon', 'NashorsTooth', 'ProtectorsVow', 'Quicksilver', 'RabadonsDeathcap', 'RedBuff', 'SpearOfShojin', 'SpiritVisage',
  'SteadfastHeart', 'SteraksGage', 'StrikersFlail', 'SunfireCape', 'TitansResolve', 'VoidStaff', 'WarmogsArmor',
].map(item);
const PARTS: Record<string, ItemId> = {
  g: part('GiantsBelt'), n: part('NegatronCloak'), r: part('NeedlesslyLargeRod'), t: part('TearOfTheGoddess'),
  s: part('BFSword'), b: part('RecurveBow'), c: part('ChainVest'), k: part('SparringGloves'),
};

/** "a-b" pairs: a letter is a component, a number the place in COMPLETED. */
const pairs = (text: string): Array<[ItemId, ItemId]> =>
  text.split(' ').map((p) => p.split('-').map((x) => PARTS[x] ?? COMPLETED[Number(x)]) as [ItemId, ItemId]);

export const GLOVE_PAIRS: Record<number, Array<[ItemId, ItemId]>> = {
  2: pairs('g-19 n-6 n-13 r-21 g-24 t-30 s-20 n-17 g-11 r-2 g-23 n-15 s-5 b-0 s-22 n-25 c-14 g-12 c-21 n-33 k-1 g-3 r-8 r-32 s-9 r-4 g-18 b-16 g-10 n-7 t-29 n-27 c-31 k-28 r-34'),
  3: pairs('b-6 b-32 b-12 b-18 b-11 b-33 b-28 b-13 b-21 g-9 g-34 g-27 g-31 g-7 g-10 s-19 s-25 s-2 s-29 t-8 t-14 t-21 t-3 t-20 t-22 r-24 r-1 r-17 c-5 c-4 c-16 k-0 k-15 k-23 g-30'),
  4: pairs('0-18 0-30 2-7 2-14 5-12 3-8 9-8 9-13 16-20 17-18 17-28 21-6 21-13 23-24 23-28 25-1 29-12 29-24 29-25 3-30 22-30 31-10 32-1 32-11 32-27 33-19 34-20 31-15 16-33 20-15 18-1 27-19 21-32 14-24 3-18'),
  5: pairs('7-6 8-6 19-30 2-13 14-13 25-2 34-4 32-4 21-33 3-12 24-28 22-30 21-20 1-20 23-18 11-18 25-12 27-22 34-7 15-2 8-20 11-12 15-25 14-3 14-24 14-1 33-12 17-24 1-28 17-1 0-30 8-32 5-24 29-23 29-2 34-16 3-18 10-28 23-7 9-28 34-21 8-27 31-10 11-31 15-11 29-27 29-7 29-18 9-5 9-27 9-16 0-5 0-34 0-17 4-28 29-28 5-8 16-6 18-32 33-6 25-26 15-17 21-30 21-31 22-8 5-10 21-4'),
};

const GLOVE_TIERS: Array<Array<[number, number]>> = [
  [[2, 1]], [[2, 1]], [[2, 0.6], [3, 0.3], [4, 0.1]], [[3, 0.3], [4, 0.6], [5, 0.1]], [[4, 0.6], [5, 0.4]], [[4, 0.4], [5, 0.6]],
];

export function weighted<T>(rows: ReadonlyArray<readonly [T, number]>, rng: () => number): T {
  let r = rng() * rows.reduce((sum, [, w]) => sum + w, 0);
  for (const [value, w] of rows) if ((r -= w) < 0) return value;
  return rows[rows.length - 1][0];
}

/** The pair Thief's Gloves hand out this round; `fits` narrows it to pairs whose items all suit the wearer, if there are any. */
export function rollGloves(stage: number, rng: () => number, fits: (id: ItemId) => boolean = () => true): ItemId[] {
  const pool = GLOVE_PAIRS[weighted(GLOVE_TIERS[Math.max(1, Math.min(6, stage)) - 1], rng)];
  const good = pool.filter((p) => p.every(fits));
  const from = good.length ? good : pool;
  return [...from[Math.floor(rng() * from.length)]];
}

const TIER: Record<string, AugmentTier> = { S: 'silver', G: 'gold', P: 'prismatic' };
const TIER_COMBOS: Array<[string, number]> = [
  ['GGG', 20.18], ['GSG', 16.51], ['SGG', 11.01], ['GGP', 11.01], ['GPG', 9.17], ['GPS', 5.5], ['SSG', 4.59], ['SSP', 4.59], ['SGP', 4.59], ['PSG', 3.67],
  ['GSP', 1.83], ['PGG', 1.83], ['PPP', 0.92], ['PSP', 0.92], ['SPP', 0.92], ['GPP', 0.92], ['PGP', 0.92], ['PPG', 0.92],
];

/** The tiers of all three augment rounds are drawn together. */
export function rollAugmentTiers(rng: () => number): AugmentTier[] {
  return [...weighted(TIER_COMBOS, rng)].map((c) => TIER[c]);
}

/** One line of a champion pack: how many, of which cost, and whether they are all the same champion. */
export type PackLine = [count: number, cost: number, same: boolean];
/** "3x2=" is three copies of one 2-cost champion, "3x2" three random ones. */
const packs = (...rows: Array<[number, string]>): Array<[PackLine[], number]> =>
  rows.map(([w, text]) => [
    text.split(' ').map((p) => {
      const [, n, cost, same] = /^(\d+)x(\d)(=?)$/.exec(p)!;
      return [Number(n), Number(cost), same === '='] as PackLine;
    }),
    w,
  ]);

export const BOOSTER_PACKS: Record<string, Array<[PackLine[], number]>> = {
  DA_BoosterPack: packs(
    [16, '1x1 4x2= 1x3'], [1.5, '1x1 1x2 3x3='], [1.5, '3x1 1x2 1x3 1x4'], [13.5, '1x1 1x2 3x3'], [13.5, '5x1 2x2 1x3'],
    [27, '2x1 2x2 2x3'], [13.5, '6x1 2x3'], [13.5, '7x1 1x2 1x3'],
  ),
  DA_BoosterPackPlus: packs(
    [8, '1x1 2x2 3x3= 1x4'], [8, '1x2 4x3 1x4'], [3, '3x3 1x4 1x5'], [5, '3x2 3x4'], [11, '5x2 2x4'], [22, '4x2 2x3 1x4'],
    [11, '12x1= 1x2 1x4'], [11, '1x1 3x3 2x4'], [11, '6x1= 2x2 2x4'], [10, '9x1= 1x2 1x3 1x4'],
  ),
  DA_BoosterPackPlusPlus: packs(
    [4, '3x3= 3x4= 1x5'], [3, '3x2= 1x3 3x4= 1x5'], [1, '1x1 2x3 1x4 3x5='], [4, '18x1= 1x2 1x3 1x5'], [4, '2x3 4x5'], [12, '9x2= 1x3 1x5'],
    [12, '1x1 1x2 6x3= 1x5'], [12, '6x1= 3x2= 3x3= 1x5'], [12, '6x2= 1x4 2x5'], [12, '4x4 2x5'], [12, '3x1= 3x2= 3x4 1x5'], [12, '10x1 2x3 2x5'],
  ),
  // The tables hold three more packs without a name, rising in value like the three packs of the Booster Box.
  box0: packs(
    [16, '1x1 3x2= 1x3'], [1.5, '1x1 3x3='], [1.5, '1x1 1x2 1x3 1x4'], [13.5, '1x1 3x3'], [13.5, '3x1= 2x2 1x3'], [13.5, '2x1 1x2 2x3'],
    [13.5, '4x1 2x3'], [13.5, '2x1 2x2 2x3'], [13.5, '8x1 1x2'],
  ),
  box1: packs(
    [8, '1x1 1x2 3x3= 1x4'], [8, '4x3 1x4'], [3, '3x3 1x4 1x5'], [5, '2x2 3x4'], [11, '4x2 2x4'], [22, '3x2= 2x3 1x4'],
    [11, '12x1= 1x4'], [11, '2x1 2x3 2x4'], [11, '6x1= 1x2 2x4'], [10, '9x1= 1x3 1x4'],
  ),
  box2: packs(
    [7, '1x3 3x4= 1x5'], [1, '1x1 1x4 3x5='], [4, '9x1= 2x3 1x5'], [4, '4x5'], [12, '9x2= 1x5'], [12, '2x1 2x2 3x3= 1x5'],
    [12, '6x1= 3x3= 1x5'], [12, '3x2= 1x4 2x5'], [12, '2x1 2x4 2x5'], [12, '1x1 3x2= 2x4 1x5'], [12, '10x1 2x5'],
  ),
};

/** What hatches from the Golden Egg; `radiant`, `completed` and `artifact` stand for a random one, `five` for a random 5-cost champion. */
const CROWN = item('TacticiansCrown');
const REMOVER = 'DA_Consumable_ItemRemover';
const DUPLICATOR = 'DA_Consumable_ChampionDuplicator';
const GLOVES = item('ThiefsGloves');
export const EGG_REWARDS: Array<[{ gold: number; items: string[] }, number]> = [
  [{ gold: 88, items: [CROWN] }, 15],
  [{ gold: 30, items: [CROWN, CROWN, GLOVES] }, 15],
  [{ gold: 25, items: [item('Artifact_InfinityForce'), item('Artifact_ZhonyasParadox'), item('Artifact_TheIndomitable'), DUPLICATOR, REMOVER, REMOVER] }, 10],
  [{ gold: 25, items: [CROWN, item('ThiefsGlovesRadiant'), GLOVES] }, 15],
  [{ gold: 10, items: ['completed', 'artifact', REMOVER, CROWN, 'radiant'] }, 10],
  [{ gold: 30, items: [CROWN, DUPLICATOR, DUPLICATOR, 'five', 'five', 'five', 'five'] }, 10],
  [{ gold: 10, items: ['radiant', 'radiant', CROWN] }, 15],
  [{ gold: 10, items: ['InfinityEdge', 'JeweledGauntlet', 'StrikersFlail', 'TacticiansCrown', 'HandOfJustice', 'Quicksilver'].map(item).concat(REMOVER) }, 10],
];
