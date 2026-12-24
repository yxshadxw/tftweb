import type { ItemId } from './types';

/** One Bling cash-out result. Champion entries are [cost, star] for random ones and [id, star] for named ones. */
export interface BlingReward {
  gold?: number;
  items?: ItemId[];
  /** Random picks: components, completed items, Radiant items, emblems. */
  components?: number;
  completed?: number;
  radiant?: number;
  emblems?: number;
  artifact?: number;
  champs?: Array<[number | string, 1 | 2 | 3]>;
  /** Random True Damage champions of the given cost. */
  members?: number[];
}

const REMOVER = 'DA_Consumable_ItemRemover';
const REFORGER = 'DA_Consumable_Reforger';
const LESSER = 'DA_Consumable_LesserDuplicator';
const DUPLICATOR = 'DA_Consumable_ChampionDuplicator';
const CHEST = 'DA_LuckyItemChest';
const RADIANT_CHEST = 'DA_RadiantLuckyItemChest';
const CROWN = 'DA_TacticiansCrown';
const EMBLEM = 'DA_TrueDamage19_Emblem';
const QIYANA = 'DA_Qiyana19';
const AKALI = 'DA_Akali_TrueDamage19';
const many = (id: ItemId, n: number): ItemId[] => Array.from({ length: n }, () => id);

/** Every result of a tier is equally likely. */
export const BLING_TIERS: Array<{ at: number; results: BlingReward[] }> = [
  { at: 0, results: [{ items: [REMOVER] }, { items: [REFORGER] }] },
  { at: 30, results: [{ gold: 2 }, { champs: [[2, 1]] }, { champs: [[QIYANA, 1]] }] },
  { at: 60, results: [{ champs: [[2, 1], [3, 1]] }, { gold: 5 }, { items: [LESSER] }] },
  { at: 100, results: [{ components: 1 }, { gold: 9 }, { champs: [[3, 1], [3, 1], [3, 1]] }, { gold: 3, members: [3, 3] }] },
  {
    at: 150,
    results: [
      { gold: 6, champs: [[3, 1], [3, 1]] },
      { gold: 5, items: [LESSER] },
      { components: 1, gold: 4 },
      { components: 1, champs: [[QIYANA, 1], ['DA_Ekko19', 1]] },
    ],
  },
  { at: 225, results: [{ gold: 2, emblems: 1 }, { components: 1, gold: 4, champs: [[4, 1]] }, { components: 2 }, { components: 1, gold: 12 }] },
  {
    at: 300,
    results: [
      { components: 2, gold: 10 },
      { components: 1, gold: 7, champs: [[4, 1], [4, 1]] },
      { completed: 1, gold: 10, items: [REFORGER] },
      { components: 1, gold: 2, items: [EMBLEM] },
    ],
  },
  {
    at: 400,
    results: [
      { components: 4, gold: 8 },
      { completed: 1, items: [CHEST], champs: [[4, 1], [4, 1]] },
      { gold: 15, items: ['DA_Component_Spatula', 'DA_Component_FryingPan'] },
      { components: 2, items: [EMBLEM], champs: [[5, 1], [5, 1]] },
      { completed: 1, artifact: 1, gold: 4 },
    ],
  },
  {
    at: 500,
    results: [
      { gold: 55, items: [RADIANT_CHEST] },
      { gold: 10, items: [CROWN, RADIANT_CHEST] },
      { radiant: 1, items: [RADIANT_CHEST, REFORGER], champs: [[5, 1], [5, 1]] },
      { completed: 2, gold: 8, items: [RADIANT_CHEST] },
    ],
  },
  {
    at: 600,
    results: [
      { gold: 25, items: [CROWN, CHEST, RADIANT_CHEST, REMOVER] },
      { completed: 3, gold: 10, items: [RADIANT_CHEST, REMOVER], champs: [[5, 2]] },
      { gold: 20, items: ['DA_HandOfJustice', 'DA_SteraksGageRadiant', 'DA_Quicksilver', REMOVER, REMOVER], champs: [['DA_Yasuo19', 1], ['DA_Yone19', 1]] },
      { completed: 2, gold: 30, items: ['DA_InfinityEdgeRadiant', REMOVER], champs: [[AKALI, 1]] },
    ],
  },
  {
    at: 800,
    results: [
      {
        gold: 50,
        items: ['DA_Artifact_Mittens', 'DA_Item_Artifact_TalismanOfAscension', CROWN, CROWN, RADIANT_CHEST, RADIANT_CHEST],
        champs: [['DA_Nunu19', 1]],
      },
      { radiant: 5, gold: 30, items: ['DA_Consumable_GoldenItemRemover', ...many(REMOVER, 5)] },
      { gold: 45, items: ['DA_InfinityEdgeRadiant', 'DA_HandOfJusticeRadiant', 'DA_EdgeOfNightRadiant', CROWN], champs: [[5, 2], ['DA_Vi19', 1], [AKALI, 1]] },
    ],
  },
  // The exclusive Tactician that comes with this tier has no counterpart here.
  { at: 1000, results: [{ gold: 100, radiant: 3, items: many(DUPLICATOR, 8) }, { items: ['DA_BlueBuffRadiant'], champs: [[5, 3]] }] },
];

/** The five win/loss orders the prismatic quest can ask for (W = win, L = loss). */
export const TRUE_DAMAGE_SEQUENCES = ['LLWLWWL', 'LWLWWLW', 'LWWLWWL', 'WLLWLWW', 'WLWLWLW'] as const;
