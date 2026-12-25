/**
 * Set 19 unlockable champions: each stays out of the shop until its condition is met in the current game.
 * Conditions follow https://seemeta.com/en/tft/set-19/unlocks (read December 2026).
 * Akali, True Damage and Baron need counters kept by the engine (Bling, instruments).
 */
import { CHAMPIONS } from './data';
import { getUnitTraits, computeActiveTraits } from './rules';
import type { OwnedUnit, TraitId } from './types';

export interface UnlockContext {
  units: OwnedUnit[];
  level: number;
  gold: number;
  streak: number;
  unlocked: ReadonlySet<string>;
  stats: UnlockStats;
  instruments: number;
  malzaharDamage: number;
  collabInspirations: number;
  rerollsBeforeCarousel: number;
}

export interface UnlockStats {
  hyperpopCasts: number;
  hyperpopKills: number;
  captivatedSeconds: number;
  ionicCheers: number;
  hype: number;
  bling: number;
  xayahAllyDamage: number;
  xayahInterest: number;
  xayahPlayerDamage: number;
  /** A champion of every cost once started a combat next to a Beach Pop instrument. */
  beachEveryCost: boolean;
  /** A combat once started with exactly one champion in the two front rows. */
  loneFrontline: boolean;
}

export const emptyUnlockStats = (): UnlockStats => ({
  hyperpopCasts: 0,
  hyperpopKills: 0,
  captivatedSeconds: 0,
  ionicCheers: 0,
  hype: 0,
  bling: 0,
  xayahAllyDamage: 0,
  xayahInterest: 0,
  xayahPlayerDamage: 0,
  beachEveryCost: false,
  loneFrontline: false,
});

interface UnlockDef {
  champId: string;
  condition: string;
  /** The level the live quest also asks for. */
  level?: number;
  /** [current, goal]; the champion unlocks once current >= goal. */
  progress: (ctx: UnlockContext) => [number, number];
}

const board = (c: UnlockContext) => c.units.filter((u) => u.location === 'board');
const has = (u: OwnedUnit, traits: TraitId[]) => getUnitTraits(u).some((t) => traits.includes(t));
/** Most items held by one champion with any of the traits. */
const itemsOn = (c: UnlockContext, traits: TraitId[]) =>
  Math.max(0, ...c.units.filter((u) => has(u, traits)).map((u) => u.items.length));
const uniqueOnBoard = (c: UnlockContext, traits: TraitId[]) =>
  new Set(board(c).filter((u) => has(u, traits)).map((u) => u.champId)).size;
/** Sum of the highest star level of each different champion with any of the traits on board. */
const starsOnBoard = (c: UnlockContext, traits: TraitId[]) => {
  const best = new Map<string, number>();
  for (const u of board(c)) if (has(u, traits)) best.set(u.champId, Math.max(u.star, best.get(u.champId) ?? 0));
  return [...best.values()].reduce((a, b) => a + b, 0);
};
const flag = (v: boolean): [number, number] => [v ? 1 : 0, 1];
const starredWithItem = (c: UnlockContext, champId: string) =>
  flag(c.units.some((u) => u.champId === champId && u.star >= 2 && u.items.length >= 1));

export const UNLOCKS: UnlockDef[] = [
  { champId: 'DA_Kobuko19', condition: '아이템을 장착한 2성 직스', progress: (c) => starredWithItem(c, 'DA_Ziggs19') },
  { champId: 'DA_Ashe19', condition: '비치 팝 챔피언에게 아이템 2개', progress: (c) => [itemsOn(c, ['비치 팝']), 2] },
  { champId: 'DA_Lulu19', condition: '특성 활성화 상태로 하이퍼팝 스킬 10회', progress: (c) => [c.stats.hyperpopCasts, 10] },
  { champId: 'DA_Samira19', condition: '클래식·무법자·재주꾼에게 아이템 2개', progress: (c) => [itemsOn(c, ['클래식', '무법자', '재주꾼']), 2] },
  { champId: 'DA_Seraphine19_Indie', condition: '2-4 공동선택 전 새로고침 4회', progress: (c) => [c.rerollsBeforeCarousel, 4] },
  { champId: 'DA_Tristana19', condition: '하이퍼팝 활성화 상태로 처치 5회', progress: (c) => [c.stats.hyperpopKills, 5] },
  { champId: 'DA_Evelynn19', condition: 'K/DA·무법자 챔피언 3종 출전', progress: (c) => [uniqueOnBoard(c, ['K/DA', '무법자']), 3] },
  { champId: 'DA_Tibbers19', condition: '아이템을 장착한 2성 애니', progress: (c) => starredWithItem(c, 'DA_Annie19') },
  {
    champId: 'DA_Alistar19',
    condition: '마법사·원거리 딜러에게 쇠사슬 조끼 · 7레벨', level: 7,
    progress: (c) => flag(c.units.some((u) => ['caster', 'carry'].includes(CHAMPIONS[u.champId]?.role ?? '') && u.items.includes('DA_Component_ChainVest'))),
  },
  { champId: 'DA_Alune19', condition: 'HEARTSTEEL·신동 챔피언 4종 출전 · 7레벨', level: 7, progress: (c) => [uniqueOnBoard(c, ['HEARTSTEEL', '신동']), 4] },
  { champId: 'DA_Jinx19', condition: 'Ionic Spark·스타 제조기에게 아이템 3개 · 7레벨', level: 7, progress: (c) => [itemsOn(c, ['Ionic Spark', '스타 제조기']), 3] },
  { champId: 'DA_Kayle19', condition: '펜타킬·신속타격대 챔피언 4종 출전 · 7레벨', level: 7, progress: (c) => [uniqueOnBoard(c, ['펜타킬', '신속타격대']), 4] },
  { champId: 'DA_Thresh19', condition: '적이 클래식에게 매료된 시간 275초', progress: (c) => [Math.floor(c.stats.captivatedSeconds), 275] },
  { champId: 'DA_Vayne19', condition: '락·재주꾼 별 레벨 합 5 · 7레벨', level: 7, progress: (c) => [starsOnBoard(c, ['락', '재주꾼']), 5] },
  { champId: 'DA_Wukong19', condition: '자야 출전 중 아군 피해량 25,000', progress: (c) => [Math.round(c.stats.xayahAllyDamage), 25000] },
  { champId: 'DA_Yasuo19', condition: 'True Damage·학살자 별 레벨 합 6 · 7레벨', level: 7, progress: (c) => [starsOnBoard(c, ['True Damage', '학살자']), 6] },
  { champId: 'DA_Zac19', condition: '비치 팝·전쟁기계 챔피언 5종 출전 · 7레벨', level: 7, progress: (c) => [uniqueOnBoard(c, ['비치 팝', '전쟁기계']), 5] },
  {
    champId: 'DA_AkaliKDA19',
    condition: 'K/DA 별 레벨 합 12 (True Damage 아칼리 미해금)',
    progress: (c) => [c.unlocked.has('DA_Akali_TrueDamage19') ? 0 : starsOnBoard(c, ['K/DA']), 12],
  },
  {
    champId: 'DA_Akali_TrueDamage19',
    condition: 'True Damage 블링 320 (K/DA 아칼리 미해금)',
    progress: (c) => [c.unlocked.has('DA_AkaliKDA19') ? 0 : c.stats.bling, 320],
  },
  {
    champId: 'DA_Aphelios19',
    condition: '2성 알룬 또는 요네',
    progress: (c) => flag(c.units.some((u) => u.star >= 2 && (u.champId === 'DA_Alune19' || u.champId === 'DA_Yone19'))),
  },
  { champId: 'DA_Gwen19', condition: 'Ionic Spark 팬 응원 250회', progress: (c) => [c.stats.ionicCheers, 250] },
  { champId: 'DA_Janna19', condition: '자야 출전 중 이자 25G', progress: (c) => [c.stats.xayahInterest, 25] },
  { champId: 'DA_LeeSin19', condition: '자야 출전 중 플레이어 피해 40', progress: (c) => [c.stats.xayahPlayerDamage, 40] },
  { champId: 'DA_Mordekaiser19', condition: '펜타킬 별 레벨 합 9', progress: (c) => [starsOnBoard(c, ['펜타킬']), 9] },
  { champId: 'DA_Pyke19', condition: '전투 종료 시 85G 이상 · 7레벨', level: 7, progress: (c) => [c.gold, 85] },
  { champId: 'DA_Taliyah19', condition: '모든 비용의 챔피언이 비치 팝 칸에서 전투 시작', progress: (c) => flag(c.stats.beachEveryCost) },
  { champId: 'DA_Teemo19', condition: '하이퍼팝 열광 900', progress: (c) => [c.stats.hype, 900] },
  { champId: 'DA_Vladimir19', condition: '전방 2열에 챔피언 1명만 두고 전투 · 8레벨', level: 8, progress: (c) => flag(c.stats.loneFrontline) },
  {
    champId: 'DA_BaronNashor19',
    condition: '말자하 악기 5개 + 피해량 60,000',
    progress: (c) => flag(c.instruments >= 5 && c.malzaharDamage >= 60000),
  },
  {
    champId: 'DA_Rakan19',
    condition: 'Lv.8+ 연승 4회 또는 연패 3회',
    progress: (c) => flag(c.level >= 8 && (c.streak >= 4 || c.streak <= -3)),
  },
  {
    champId: 'DA_Smeech19',
    condition: '고유 특성이 아닌 시너지 9개 활성 · 9레벨', level: 9,
    progress: (c) => [computeActiveTraits(board(c)).filter((t) => t.tier > 0 && (t.breakpoints[0] ?? 1) > 1).length, 9],
  },
  { champId: 'DA_Sona19', condition: '콜라보 영감 20회 · 10레벨', level: 10, progress: (c) => [c.collabInspirations, 20] },
];

export const UNLOCKABLE_IDS: ReadonlySet<string> = new Set(UNLOCKS.map((u) => u.champId));


/** Hype milestones: https://tft-boost.net/tierlist/set-19/hyperpop-hype (patch 19.2b). */
export type HypeReward =
  | { gold: number }
  | { orb: 'common' | 'uncommon' }
  | { champs: Array<{ cost: number; star: 1 | 2 }> }
  | { component: number }
  | { lesserDuplicator: true }
  | { emblem: TraitId[] }
  | { artifact: true }
  | { crown: number }
  | { radiantItem: true }
  | { duplicator: true }
  | { radiantAll: true };

export const HYPE_REWARDS: Array<{ at: number; rewards: HypeReward[] }> = [
  { at: 5, rewards: [{ gold: 1 }] },
  { at: 15, rewards: [{ orb: 'common' }] },
  { at: 50, rewards: [{ gold: 2 }] },
  { at: 100, rewards: [{ gold: 3 }] },
  { at: 200, rewards: [{ orb: 'uncommon' }] },
  { at: 350, rewards: [{ champs: [{ cost: 1, star: 2 }] }] },
  { at: 450, rewards: [{ gold: 2 }, { lesserDuplicator: true }] },
  { at: 600, rewards: [{ orb: 'uncommon' }] },
  { at: 750, rewards: [{ component: 1 }] },
  { at: 900, rewards: [{ gold: 9 }] },
  { at: 1050, rewards: [{ champs: [{ cost: 4, star: 1 }] }] },
  { at: 1300, rewards: [{ gold: 3 }] },
  { at: 1600, rewards: [{ champs: [{ cost: 4, star: 1 }, { cost: 5, star: 1 }] }] },
  { at: 2050, rewards: [{ component: 2 }] },
  { at: 2500, rewards: [{ emblem: ['비전 마법사', '안무가', '프론트맨', '스타 제조기', '신속타격대'] }] },
  { at: 2900, rewards: [{ champs: [{ cost: 5, star: 1 }] }] },
  { at: 3350, rewards: [{ artifact: true }] },
  { at: 4100, rewards: [{ gold: 50 }] },
  { at: 4800, rewards: [{ gold: 20 }, { crown: 1 }] },
  { at: 5500, rewards: [{ gold: 50 }, { radiantItem: true }, { artifact: true }, { duplicator: true }] },
  { at: 6200, rewards: [{ gold: 80 }, { radiantAll: true }, { crown: 2 }] },
];
