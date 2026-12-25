import type { BoardStage } from './boardFx';
import { audio } from './audio';
import { CombatEventVfx } from './arenaScene';
import {
  AI_NAMES,
  ARTIFACT_ANVIL_POOL,
  AUGMENTS,
  carouselReleaseDelay,
  CHAMPION_DUPLICATOR_ID,
  ARTIFACT_ITEM_IDS,
  CHAMPIONS,
  PURE_AD_SKILLS,
  ROLE_ATTACK_MANA,
  INFERNAL_IDOL_ID,
  GHOUL_ID,
  MAIDEN_ID,
  BIAS_SELECTOR_IDS,
  BEAST_SCROLL_ID,
  CHARMS,
  ENCORE_IDS,
  INSTRUMENT_IDS,
  PRAYER_SCROLL_ID,
  COMPLETED_ITEM_IDS,
  COMPONENT_ITEM_IDS,
  DEFAULT_CHAMPION_ID,
  EMBLEM_ITEM_IDS,
  FRYING_PAN_ID,
  GOLDEN_REMOVER_ID,
  GOLD_ARTIFACT_POOL,
  ITEMS,
  ITEM_REMOVER_EXTRA_ID,
  LESSER_DUPLICATOR_ID,
  LUCKY_ITEM_CHEST_ID,
  MAGNETIC_REMOVER_ID,
  MASTERWORK_UPGRADE_ID,
  RADIANT_ITEM_IDS,
  RADIANT_LUCKY_CHEST_ID,
  REFORGER_ID,
  ROUND_SCHEDULE,
  SCISSOR_SALVAGER_ID,
  SERAPHINE_ALL_IDS,
  SET_LABEL,
  SPATULA_ID,
  STANDARD_CHAMPION_IDS,
  TRAITS,
  XP_TO_NEXT,
  generateRandomCarouselOffers,
  getRadiantVersion,
  getEncounterStartingChampions,
  getLiveTimelineState,
  hashSeed,
  mulberry32,
  rollOpeningEncounter,
} from './data';
import {
  HEX_ROW_SPACING,
  onManagerHex,
  PveLootSpec,
  applyXpGain,
  calcInterest,
  calcRoundPlayerDamage,
  calcStreakBonus,
  computeActiveTraits,

  HEX_WIDTH,
  BOARD_COLS,
  BOARD_ROWS,
  countTeamSlots,
  computeUnitStats,
  equipItemOnUnit,
  findBestBoardSlot,
  findEmptyBenchSlot,
  generateAiBoard,
  generatePveLootPlan,
  getBaseRoundIncome,
  getKdaStarTotal,
  getShopOddsForLevel,
  getUnitSellValue,
  getUnitTraits,
  benchIndexToWorld,
  hexToWorld,
  hexDistance,
  resolveAutoMerges,
  rollShop,
  hexStep,
  nearestFreeHex,
  worldDistance,
  BENCH_SIZE,
} from './rules';
import { findRow, rowValue } from './skillNumbers';
import { ActiveTrait } from './types';
import { CastVariant, getCastTimingForModel, getCastVariant } from './castTimings';
import { getModelViewerId } from './modelviewerMap';
import {
  AppScreen,
  AugmentDef,
  AugmentTier,
  CameraPreset,
  ChampionDef,
  CarouselOffer,
  CombatUnitSnapshot,
  EndGameSummary,
  ChampionDamageEntry,
  GameHudSnapshot,
  ItemId,
  LootOrb,
  MultiplayerRoomState,
  OpeningEncounterDef,
  OwnedUnit,
  PlayerSummary,
  FightMark,
  RoundPhase,
  RoundScheduleEntry,
  ShopSlot,
  TraitId,
  HexCoord,
} from './types';
import { HYPE_REWARDS, HypeReward, UNLOCKABLE_IDS, UNLOCKS, UnlockContext, UnlockStats, emptyUnlockStats } from './unlocks';
import { SURF_SECONDS, THROWN, flightTime } from './skillFlight';
import { BLING_TIERS, TRUE_DAMAGE_SEQUENCES } from './trueDamage';
import { DELAYED_ITEM_AUGMENTS, THRESHOLD_AUGMENTS, isSkirmisher } from './augmentHooks';
import { BOOSTER_PACKS, EGG_REWARDS, rollAugmentTiers, rollGloves, weighted } from './rewardTables';

export interface MultiplayerEngineHooks {
  onPushState: (state: {
    hp: number;
    level: number;
    gold: number;
    streak: number;
    eliminated: boolean;
    boardUnits: OwnedUnit[];
  }) => void;
  onClaimCarousel: (offerId: string) => void;
  now?: () => number;
}

type HeroId = 'Annie' | 'Elise' | 'Kennen' | 'Lillia' | 'Olaf' | 'Renekton' | 'Sett';

/**
 * Riot shows no numbers for these prismatic effects and no guide lists them, so they are estimates.
 * Everything else about the bands comes from the live tables.
 */
const PRISM_GUESS = {
  truckDamage: 0.15, truckStun: 1.5, moshDamage: 0.03, moshHeal: 0.03, fanDamage: 90, fanHp: 400, beat: 2, beatDamage: 0.03, giantHeal: 0.06,
};
/** HEARTSTEEL rides in: the truck hits the enemies, then the band jumps out. */
const TRUCK_HIT = 1.9;
const TRUCK_OUT = 2.9;
const HEARTSTEEL_QUEST = { physical: 125000, magic: 75000, mitigated: 130000, healed: 32000 };
/** Left end of the front row, next to the stage: Ionic Spark members sign the album here. */
const FANSIGN_HEX: HexCoord = { col: 0, row: 4 };

/** What the bands remember between fights. */
const freshBands = () => ({
  bias: [null, null] as Array<string | null>,
  biasGiven: [false, false],
  charms: {} as Record<string, ItemId[]>,
  deliveryFights: 0,
  bundles: [] as ItemId[],
  signed: [] as string[],
  heartsteel: { physical: 0, magic: 0, mitigated: 0, healed: 0 },
  lightbringer: null as string | null,
  lightKills: 0,
  instruments: [] as HexCoord[],
  /** Which two of the six instruments this player brings. */
  instrumentKinds: [...INSTRUMENT_IDS].sort(() => Math.random() - 0.5).slice(0, 2),
  scrollOffered: false,
  /** The beast that swallows songs is watching: two player losses in a row end the game. */
  beast: false,
  beastLosses: 0,
  prismatic: [] as TraitId[],
});

interface SimCombatActor {
  /** Started in one of the two back rows. */
  backLine: boolean;
  /** Weaken: this unit deals less damage. */
  weaken?: { pct: number; left: number };
  /** Slow: this unit attacks slower. */
  slow?: { pct: number; left: number };
  /** Mel's Blues stacks. */
  blues?: number;
  /** Damage this unit has dealt this fight (Galio and Elise pick the enemy with the most). */
  dealtTotal?: number;
  /** Yuumi's discs hanging over this unit, and the damage they dealt. */
  discs?: { count: number; damage: number; from: string };
  /** Teemo's word of mouth: damage a second until it runs out. */
  rumor?: { perSec: number; left: number; from: string };
  leeMark?: boolean;
  sennaMark?: string;
  /** Swain's demon form: magic damage a second to everyone next to him. */
  demonAura?: number;
  /** Nunu's disco ball keeps rolling; this counts to its next pass. */
  ballTimer?: number;
  /** Chosen as a HEARTSTEEL Bias: the ability upgrade is on. */
  bias?: boolean;
  /** Bias Kayn below 70% health. */
  shadowForm?: boolean;
  /** Already got this fight's personal gift from the Ionic Spark fans. */
  gifted?: boolean;
  /** Who damaged this unit, and when they last did. */
  hurtBy?: Map<string, number>;
  /** Immortalized in Theater: a fallen champion standing as a statue. */
  statue?: boolean;
  /** Fell to the Pentakill execution: a ghoul (or the Iron Maiden) rises here. */
  executed?: 'ghoul' | 'maiden';
  /** Iron Maiden: enemies fallen since she rose; she screams once. */
  maidenKills?: number;
  screamed?: boolean;
  giant?: boolean;
  ascended?: boolean;
  /** Set when a hero augment has turned this champion into its hero form. */
  hero?: HeroId;
  /** Hero Renekton sunbathes (and does nothing) until an ally is in danger. */
  heroWaiting?: boolean;
  /** Punched off the board by hero Sett. */
  launched?: boolean;
  /** Where it stood when the fight began. */
  startHex?: HexCoord;
  /** Position the hex movement last gave it; anything else means a skill has moved it. */
  heldX?: number;
  heldZ?: number;
  uid: string;
  champId: string;
  team: 'player' | 'enemy';
  star: 1 | 2 | 3 | 4;
  col: number;
  row: number;
  x: number;
  z: number;
  facing: number;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  hpPct: number;
  shield: number;
  mana: number;
  maxMana: number;
  baseAd: number;
  baseAp: number;
  baseAs: number;
  adPct: number;
  apPct: number;
  asPct: number;
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  baseArmor: number;
  baseMr: number;
  attackSpeed: number;
  rangeWorld: number;
  critChance: number;
  critMultiplier: number;
  baseLifesteal: number;
  lifesteal: number;
  manaRegen: number;
  durability: number;
  dmgAmp: number;
  healShieldPower: number;
  trueDmgBonus: number;
  precision: boolean;
  skillDurability: number;
  regenPct: number;
  cooldown: number;
  alive: boolean;
  items: ItemId[];
  traits: TraitId[];
  // Dynamic combat state (shown as live numbers in the inspector)
  hasHoJ: boolean;
  hasGuinsoo: boolean;
  hasArchangel: boolean;
  hasQuicksilver: boolean;
  hasKraken: boolean;
  hasTitans: boolean;
  hasStrikers: boolean;
  hasGiantSlayer: boolean;
  hasWhisper: boolean;
  hasVoid: boolean;
  hasIonicItem: boolean;
  hasSunfire: boolean;
  hasMorello: boolean;
  hasRedBuff: boolean;
  hasDClaw: boolean;
  hasSpiritVisage: boolean;
  hasCrownguard: boolean;
  hasBT: boolean;
  hasGunblade: boolean;
  hasSterak: boolean;
  hasEdge: boolean;
  hasBramble: boolean;
  hasGargoyle: boolean;
  hasProtectorsVow: boolean;
  hasBlueBuff: boolean;
  hasShojin: boolean;
  hasNashor: boolean;
  hasAdaptiveHelm: boolean;
  hasWarmog: boolean;
  hasSteadfast: boolean;
  guinsooStacks: number;
  archangelStacks: number;
  archangelTimer: number;
  quicksilverTimer: number;
  quicksilverAs: number;
  krakenStacks: number;
  titansStacks: number;
  strikersStacks: number;
  swiftStacks: number;
  swiftTimer: number;
  swiftAsPer: number;
  kdaAsTimer: number;
  kdaAsBonus: number;
  discoBuff: boolean;
  slayerAsBase: number;
  slayerOmniBase: number;
  juggExtra: number;
  frontmanCast: boolean;
  sterakUsed: boolean;
  vowUsed: boolean;
  edgeUsed: boolean;
  edgeShieldTimer: number;
  btShieldUsed: boolean;
  stunTimer: number;
  castLockTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  burnDmgPerSec: number;
  woundTimer: number;
  armorShredTimer: number;
  mrShredTimer: number;
  armorShredPct: number;
  mrShredPct: number;
  targetCount: number;
  spellCastCount: number;
  lastSpellDamage: number;
  ludenSpent?: boolean;
  dclawTimer: number;
  beachTimer: number;
  ionicTraitTimer: number;
  // Artifact / Radiant dynamic state
  invulnTimer: number;
  lichArmed: boolean;
  manazaneUsed: boolean;
  manazaneTimer: number;
  dawnTimer: number;
  duskTimer: number;
  lightshieldTimer: number;
  mogulStacks: number;
  mogulTimer: number;
  delayedDmg: number;
  talismanTimer: number;
  talismanDone: boolean;
  zhonyaUsed: boolean;
  rfcStacks: number;
  seekerStacks: number;
  cappaHats: number;
  statikkCount: number;
  navoriCount: number;
  navoriStacks: number;
  voidStored: number;
  bondUid: string | null;
  dawncoreCasts: number;
  titansMaxed: boolean;
  ccImmune: boolean;
  brambleCd: number;
  sunfireTimer: number;
  spiritTimer: number;
  eternalTimer: number;
  // Set 19 unique-trait / special champion state
  tfCardsLeft: number;
  tangoActive: boolean;
  outgoingScale: number;
  untargetableTimer: number;
  akaliCount: number;
  rellMounted: boolean;
  rellHealLeft: number;
  rellAttackCount: number;
  synthShieldBank: number;
  synthShieldLeft?: number;
  synthShieldTimer?: number;
  kayleTimer?: number;
  ekkoRewind?: number;
  /** Seconds left in which no mana can be gained (after a cast). */
  manaLock?: number;
  /** Shields that run out, soonest first. */
  timedShields?: Array<{ amt: number; left: number }>;
  /** Attack speed / attack damage buffs that run out; `decay` ones fade over their duration. */
  tempBuffs?: Array<{ as: number; ad: number; left: number; dur: number; decay: boolean }>;
  tempDur?: { pct: number; left: number };
  timedResist?: { amt: number; left: number };
  strikersLeft?: number;
  /** Basic attacks made this combat, for champions and items that count them. */
  attackCount?: number;
  emblemTimer?: number;
  /** Extra magic damage on basic attacks for a while. */
  onHitBuff?: { dmg: number; left: number };
  infRange?: number;
  veil?: number;
  morde?: boolean;
  raged?: boolean;
  mundoUp?: boolean;
  throwables?: number;
  orbs?: number;
  lockeMarks?: number;
  beats?: number;
  dragon?: boolean;
  dragonHits?: number;
  synthUsed: boolean;
  zeriStolen: boolean;
  baronStolen: boolean;
  soulStacks: number;
  soulTimer: number;
  soulMaxed: boolean;
  hasSoulAwakening: boolean;
  electroHits: number;
  electroCd: number;
  electroTier: number;
  ascensionDone: boolean;
  hasPlotArmor: boolean;
  plotArmorTriggered: boolean;
  excessShieldCap: number;
  focusedFireTimer: number;
  focusedFireStacks: number;
  hasFocusedFire: boolean;
  sonaTimer: number;
  nidaleeCougar: boolean;
  collabHits: number;
  collabInspired: boolean;
  managerTimer: number;
  isClone?: boolean;
}

interface AugmentQuest {
  id: string;
  augmentId: string;
  augmentName: string;
  trait: TraitId;
  traitName: string;
  desc: string;
  progress: number;
  goal: number;
  unit: string;
  done: boolean;
  /** True Damage: the win/loss order to follow (W/L). */
  sequence?: string;
}

export interface EngineSceneBridge {
  onPhaseChange: (phase: RoundPhase, isTitle: boolean) => void;
  onCarouselRunTarget: (offerId: string | null) => void;
  onTacticianEmote: (kind: 'victory' | 'defeat') => void;
  /** The winner's surviving units hurl their damage at the losing Tactician. */
  onRoundMissiles?: (from: Array<{ x: number; z: number }>, playerWon: boolean, damage: number) => void;
  /** The opponent's Tactician stands on the far side during player combats. */
  onOpponentTactician?: (visible: boolean) => void;
  /** Unit count and trait stages drawn on the board floor. */
  onBoardStage?: (stage: BoardStage) => void;
  /** The visiting team (the own one when away) steps out of a portal as the fight begins. */
  onPortal?: (away: boolean) => void;
  /** Prismatic HEARTSTEEL: the truck crosses the board. */
  onTruck?: () => void;
  onSyncPlanning: (playerUnits: OwnedUnit[], enemyUnits: OwnedUnit[]) => void;
  /** Bench changes made while a fight is on screen; the fighting champions stay untouched. */
  onSyncBench?: (playerUnits: OwnedUnit[], enemyUnits: OwnedUnit[]) => void;
  onSyncCombat: (units: CombatUnitSnapshot[]) => void;
  onRemoveUnit: (uid: string) => void;
  onSyncCarousel: (offers: CarouselOffer[]) => void;
  onSyncOrbs: (orbs: LootOrb[]) => void;
  onSelection: (uid: string | null, hasItem: boolean) => void;
  onVfx: (ev: CombatEventVfx) => void;
  onSwing: (uid: string) => void;
  onCast: (uid: string, spellKind: NonNullable<import('./types').ChampionDef['spellKind']>, lockSeconds?: number, variant?: CastVariant) => void;
  onCastInterrupted: (uid: string) => void;
  onFlash: (uid: string) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onHighQuality: (high: boolean) => void;
  onMergeSuck?: (
    targetUid: string,
    champId: string,
    newStar: 2 | 3 | 4,
    target: { x: number; z: number },
    sources: Array<{ x: number; z: number }>,
  ) => void;
  onCarouselSuck?: (offerId: string) => void;
  onOrbOpen?: (orbId: string, items: ItemId[], gold: number) => void;
  onEquipSuck?: (uid: string, color: string) => void;
}

/** Champions whose own skill block already heals or shields; the generic pass from the skill text skips them. */
const OWN_HEAL = new Set(
  'Alistar Amumu Briar DrMundo Ekko Elise Garen Gragas Illaoi Kobuko Lillia Nasus Olaf Renekton Sett Swain Thresh Wukong Yorick Zac'
    .split(' ')
    .map((n) => `DA_${n}19`),
);
const OWN_SHIELD = new Set('Braum Galio Rell Taric Tibbers'.split(' ').map((n) => `DA_${n}19`));

/** A fight between two opponents, played out so that it can be watched and so that it decides who loses health. */
interface SideFight {
  aId: string;
  bId: string;
  sim: TftGameEngine;
}

/** Bridge calls that draw the board on screen; while another board is watched the own one stays off it. */
const BOARD_CALLS: ReadonlySet<string> = new Set([
  'onSyncPlanning', 'onSyncBench', 'onSyncCombat', 'onVfx', 'onSwing', 'onCast', 'onCastInterrupted', 'onFlash',
  'onBoardStage', 'onRemoveUnit', 'onRoundMissiles', 'onPortal', 'onTruck', 'onOpponentTactician', 'onSyncOrbs', 'onMergeSuck',
]);

/** Time to pick from an item choice, read off the live bar. */
const ANVIL_SECONDS = 30;

export class TftGameEngine {
  private onHudUpdate: (snap: GameHudSnapshot) => void;
  private bridge: EngineSceneBridge | null = null;

  private uidSeq = 1;
  private screen: AppScreen = 'title';
  private phase: RoundPhase = 'carousel';
  private playerName = '전략가';
  private scheduleIndex = 0;
  private timerSec = 20;
  private timerTotalSec = 22;

  private gold = 6;
  private level = 1;
  private xp = 0;
  private streak = 0;
  private playerHp = 100;
  private roundsWon = 0;
  private roundsPlayed = 0;

  private shopLocked = false;
  private shop: ShopSlot[] = [];
  private units: OwnedUnit[] = [];
  private currentEnemyUnits: OwnedUnit[] = [];
  private currentEnemyName = '미니언 무리';
  private currentEnemyId = 'pve';
  private itemBench: ItemId[] = [];
  private readonly maxItemBench = 15;
  private selectedItemIndex: number | null = null;
  private selectedUnitUid: string | null = null;

  private augments: AugmentDef[] = [];
  private augmentChoices: AugmentDef[] = [];
  private carouselOffers: CarouselOffer[] = [];
  private ahriFoxfires = new Map<string, number>();
  private ahriFlow = new Map<string, boolean>();
  private akaliPainted = new Set<string>();
  /** Floor hexes under K/DA Akali's paint, as "col,row". */
  private paintedHexes = new Set<string>();
  private akaliTeam: 'player' | 'enemy' | null = null;
  private lockedTargetUid = new Map<string, string>();
  private pendingCasts: Array<{ casterUid: string; targetUid: string; remaining: number; flying?: boolean }> = [];
  /** Hits of multi-hit skills still to land. `channel` ones need the champion to keep casting. */
  private pendingHits: Array<{ caster: SimCombatActor; remaining: number; channel: boolean; flying?: boolean; run: () => number }> = [];
  private showSpellNumbers = false;
  private spellNumbers = new Map<string, { target: SimCombatActor; age: number; physical: number; magic: number; pure: number; crit: boolean }>();
  private overtime = false;
  /** Real TFT overtime: once the round timer expires both boards keep fighting under overtime rules for this long. */
  private readonly overtimeSeconds = 15;
  /** Tier of every augment round so far; the whole lobby shares it. */
  private augmentTiers: AugmentTier[] = [];
  private matchSeed = Math.random();
  /** What the opponent of this fight has taken. */
  private enemyAugments: AugmentDef[] = [];
  private lootOrbs: LootOrb[] = [];
  /** Monsters slain this fight, and how much of the round's loot they have dropped. */
  private pveSlain = 0;
  private pveDropped = 0;
  private players: PlayerSummary[] = [];
  private lostRounds = new Set<string>();
  private fightMarks: Record<string, FightMark> = {};
  private upgradeNotices: Array<{ playerId: string; champId?: string; star?: number; wins?: number; unlock?: boolean; in: number; left: number }> = [];
  /** Champions whose unlock an AI player has already announced. */
  private botUnlocks = new Map<string, Set<string>>();
  private matchClock = 0;
  private away = false;
  private anvilOffer?: ItemId[];
  private anvilLeft = ANVIL_SECONDS;
  private scoutingId: string | null = null;
  /** The bridge itself, for drawing a watched board. */
  private stageBridge: EngineSceneBridge | null = null;
  private sideFights: SideFight[] = [];
  /** Set on the engines that play out other players' fights. */
  private isSideFight = false;
  private sideResult: { aWon: boolean; survivors: number } | null = null;

  private combatActors: SimCombatActor[] = [];
  private resolutionTimer = 0;
  private regenTickTimer = 0;
  private freeRerolls = 0;
  private hudDirty = true;
  private lastHudEmit = 0;
  private lastHudSec = -1;

  private roundBanner: GameHudSnapshot['roundBanner'] = null;
  private bannerTimer = 0;
  private toast: string | null = null;
  private toastTimer = 0;
  private endGame: EndGameSummary | null = null;

  private cameraPreset: CameraPreset = 'iso';
  private muted = false;
  private highQuality = true;

  private mpRoomCode: string | null = null;
  private mpRoomName: string | null = null;
  private mpSelfId: string | null = null;
  private mpHumanIds = new Set<string>();
  private mpHooks: MultiplayerEngineHooks | null = null;
  private mpLastPushAt = 0;
  private liveStartedAt: number | null = null;
  private isLiveRoom = false;
  private mpNow: (() => number) | null = null;
  private mpTimeline = false;
  private aiFill = false;
  private carouselPicked = false;
  private pendingCarouselOfferId: string | null = null;
  private grantedCarouselOffers = new Set<string>();
  private carouselElapsed = 0;
  private carouselRunTargetId: string | null = null;
  private carouselBotPicked = new Set<string>();
  private quests: AugmentQuest[] = [];
  private encounter: OpeningEncounterDef | null = null;
  private augmentRerolls = 0;
  private augmentSlotRerolls: number[] = [0, 0, 0];
  private augmentSeenIds = new Set<string>();
  private pendingAutoMerge = false;
  private liveFinished = false;
  private startChampionId: string | null = null;
  private superstarCombats = 0;
  private beatDropGiven = false;
  private gwenGiftGiven = false;
  private itemForgeGiven = false;
  private luckyTreasureGiven = false;
  private forgedExtraGiven = false;
  private livingForgeCounter = 0;
  private latentForgeCounter = 0;
  private latentForgeDone = false;
  private shimmerscaleCounter = 0;
  private shimmerscaleDone = false;
  private worldTourCounter = 0;
  private caretakersGiven = new Set<number>();
  private shopRerolledThisRound = false;
  private purchasedThisRound = false;
  private purchasedLastRound = false;
  private pvpCombatsPlayed = 0;
  private tfFiveOfKindCount = 0;
  private seraphineBank = 0;
  private seraphineGiftHistory: string[] = [];
  private seraphineRisingGiven = false;
  private seraphineSuperstarGiven = false;
  private seraphineFielded = false;
  private malzaharInstruments = 0;
  private malzaharDamage = 0;
  private malzaharBaronGiven = false;
  private rerollsBeforeStage2Carousel = 0;
  private xayahAllyDamage = 0;
  private unlockedSet19Champs = new Set<string>();
  private unlockStats: UnlockStats = emptyUnlockStats();
  /** Unlocked champions waiting for the rightmost slot of the next shop. */
  private pendingUnlocks: string[] = [];
  private hypeRewardIndex = 0;
  private delayedItemGrants: Array<{ combatsLeft: number; items: string[]; label: string; anyFight?: boolean }> = [];
  private thresholdProgress = new Map<string, number>();
  private capitalStored = 0;
  private airdrop = { roundsLeft: 0, delay: 5, count: 3 };
  private lateGameSpecialistPaid = false;
  private takedownBonus = { ad: 0, ap: 0 };
  /** Permanent per-unit growth from augments (lost if the unit is combined or sold). */
  private unitGrowth = new Map<string, { hp: number; power: number }>();
  private investHp = 0;
  private pilferId: string | null = null;
  private pilferGold = 0;
  private hardCommitTrait: string | null = null;
  private replication = { item: '', rounds: 0 };
  private sliceCount = 0;
  private luxuryLeft = 0;
  private cutsPaid = 0;
  private cutsAttacks = 0;
  private rockTakedowns = 0;
  private heartHp = 0;
  private heartsAligned = 0;
  private gatheringHp = 0;
  private kennenStacks = 0;
  /** Viego gains a sword for good with every eighth takedown. */
  private viegoTakedowns = new Map<string, number>();
  /** Neeko keeps 1% Ability Power for every enemy she kills. */
  private neekoKills = new Map<string, number>();
  private bots: { pinata?: SimCombatActor; omelas?: SimCombatActor; tower?: SimCombatActor } = {};
  private statueDeaths = 0;
  private rageActors = new Set<string>();
  private quest = this.freshQuest();
  /** Shops rolled per unlocked champion while the player owns no copy. */
  private ignoredUnlockRolls = new Map<string, number>();
  private hyperpopDamageBank = 0;
  private bitScore = 0;
  private bitTierIndex = 0;
  private delayedChampGrants: Array<{ roundsLeft: number; cost: number; count: number; label: string }> = [];
  private caretakersAllyChampId: string | null = null;
  private worthTheWaitId: string | null = null;
  private worthTheWaitCopies = 1;
  private futureFocusedCounter = 0;
  private futureFocusedDone = false;
  private epicRolldownDone = false;
  private weightTheWorth = new Map<string, number>();
  private starOfShowChampId: string | null = null;
  private starOfShowGranted = false;
  private carvePhysicalDealt = 0;
  private carveExtraGiven = false;
  private nextOneCostThreeStar = false;
  private augmentTierUp = false;
  private augmentTierDown = false;
  private boosterBoxPending = 0;
  private diceStagePending = 0;
  private buriedPending = 0;
  private corruptionTimer = 0;
  private ascensionTimer = 0;
  private ascensionGiven = false;
  private bands = freshBands();
  /** Kills per Pentakill champion this fight: the first to reach five becomes the Lightbringer. */
  private pentaKills = new Map<string, number>();
  private roundResult: GameHudSnapshot['roundResult'] = null;
  private roundResultTimer = 0;
  private combatDealt = 0;
  private combatTaken = 0;
  private combatDamageByUid = new Map<string, number>();
  private combatElapsed = 0;
  /** Classical: captivated enemy uids, and when each team first captivated one. */
  /** True Damage: record side, unspent Bling, combats since the last cash-out offer and losses in a row on side B. */
  private record: { side: 'A' | 'B'; bling: number; combats: number; offer: boolean; losses: number; prismatic: boolean } = {
    side: 'A',
    bling: 0,
    combats: 0,
    offer: false,
    losses: 0,
    prismatic: false,
  };
  private captivated = new Map<string, number>();
  /** Smeech: beats released so far and emblems handed out this game. */
  private smeechBeats = 0;
  private smeechEmblems = 0;
  private captivatedSince: Partial<Record<'player' | 'enemy', number>> = {};
  private kdaStars = { player: 0, enemy: 0 };
  /** Seconds left of FIRESTARTER burning the other team. */
  private kdaBurn = { player: 0, enemy: 0 };
  private instruments: Record<'player' | 'enemy', HexCoord[]> = { player: [], enemy: [] };
  private combatStatsByUid = new Map<string, { physical: number; magic: number; true: number; taken: number; healed: number; row?: ChampionDamageEntry }>();
  private lastFight: GameHudSnapshot['lastFight'] = null;
  /** Per idol uid: blast/bolt timers and the Rock damage waiting to be echoed. */
  private idols = new Map<string, { stars: number; blast: number; bolt: number; echo: number }>();
  private pveLootPlans = new Map<number, PveLootSpec[][]>();
  private combatPlayerTraits: ActiveTrait[] = [];
  private combatEnemyTraits: ActiveTrait[] = [];
  private teamDiscoCasts: { player: number; enemy: number } = { player: 0, enemy: 0 };
  private teamExecutions: { player: number; enemy: number } = { player: 0, enemy: 0 };
  private teamCollabHits: { player: number; enemy: number } = { player: 0, enemy: 0 };
  private mundoContractHp = 0;
  private collabInspirationRewardCounter = 0;
  private top4Reached = false;
  private finalStandings: import('./types').StandingEntry[] = [];
  private lastSelectedSpellText: string[] = [];
  private combatStatsTimer = 0;

  constructor(onHudUpdate: (snap: GameHudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.initLobbyPreview();
  }

  public attachBridge(bridge: EngineSceneBridge): void {
    this.stageBridge = bridge;
    // Everything the own board draws goes through here, so that watching another board can hold it back.
    this.bridge = new Proxy(bridge, {
      get: (target, key) => {
        const call = Reflect.get(target, key) as unknown;
        if (typeof call !== 'function') return call;
        return (...args: unknown[]) => (this.watchingOther() && BOARD_CALLS.has(String(key)) ? undefined : call.apply(target, args));
      },
    });
    this.syncBodyState();
    this.pushSceneAll();
    this.emitHud(true);
  }

  private nextUid(prefix = 'u'): string {
    this.uidSeq += 1;
    return `${prefix}_${this.uidSeq}`;
  }

  private grantItemToBench(itemId: ItemId): boolean {
    if (!ITEMS[itemId]) return false;
    if (ITEMS[itemId].isComponent && this.augments.some((a) => a.id === 'DA_ComponentBuffet')) {
      const rest = [...COMPONENT_ITEM_IDS].sort(() => Math.random() - 0.5).filter((id) => id !== itemId);
      this.quest.anvils.push([itemId, ...rest.slice(0, 3)]);
      return true;
    }
    if (this.itemBench.length < this.maxItemBench) {
      this.itemBench.push(itemId);
      return true;
    }
    this.gold += 1;
    return false;
  }

  /** The contents of a random grey orb of this stage. */
  private greyOrb(): PveLootSpec | undefined {
    for (let i = 0; i < 20; i++) {
      const orb = generatePveLootPlan(Math.min(4, this.currentStage()), 1, Math.random, this.unlockedSet19Champs).flat().find((o) => o.rarity === 'common' && o.orbKind !== 'component');
      if (orb) return orb;
    }
    return undefined;
  }

  private collectOrbLoot(orb: LootOrb): string[] {
    orb.collected = true;
    const parts: string[] = [];
    // A bonus orb is not dropped by a monster, so it brings another one less often (half as often here; the amount is not published).
    if ((this.hasAugment('DA_BonusGift') || this.hasAugment('DA_BonusGiftPlus')) && Math.random() < (orb.fromX === undefined ? 0.175 : 0.35)) {
      const grey = this.greyOrb();
      if (grey) {
        this.lootOrbs.push(this.lootOrb(grey, orb.col, Math.max(0, orb.row - 1)));
        parts.push('추가 선물: 회색 전리품 구');
      }
    }
    for (const kind of orb.anvils ?? []) {
      if (kind === 'artifact') this.openArtifactAnvil();
      else if (kind === 'completed') this.openCompletedAnvil();
      else this.openComponentAnvil();
      parts.push(kind === 'artifact' ? '유물 모루' : kind === 'completed' ? '완성 아이템 모루' : '조합 아이템 모루');
    }
    if (orb.gold > 0) {
      this.gold += orb.gold;
      parts.push(`+${orb.gold}G`);
    }
    const itemList = orb.itemIds && orb.itemIds.length > 0 ? orb.itemIds : orb.itemId ? [orb.itemId] : [];
    for (const itemId of itemList) {
      if (!ITEMS[itemId]) continue;
      // An anvil lets you pick one of four instead of handing the item over.
      const pool = orb.orbKind === 'component_anvil' ? COMPONENT_ITEM_IDS : orb.orbKind === 'completed_anvil' ? this.completedPool() : [];
      if (pool.includes(itemId)) {
        const rest = [...pool].sort(() => Math.random() - 0.5).filter((id) => id !== itemId);
        this.quest.anvils.push([itemId, ...rest.slice(0, 3)]);
        parts.push(orb.orbKind === 'component_anvil' ? '조합 아이템 모루' : '완성 아이템 모루');
        continue;
      }
      if (this.itemBench.length < this.maxItemBench) {
        this.itemBench.push(itemId);
        parts.push(ITEMS[itemId].name);
      } else {
        this.gold += 1;
        parts.push(`${ITEMS[itemId].name} → +1G`);
      }
    }
    const champList = orb.champIds && orb.champIds.length > 0 ? orb.champIds : orb.champId ? [orb.champId] : [];
    for (const champId of champList) {
      if (this.addUnitToRoster(champId)) {
        parts.push(CHAMPIONS[champId]?.name ?? champId);
      } else {
        const cost = CHAMPIONS[champId]?.cost ?? 1;
        this.gold += cost;
        parts.push(`+${cost}G`);
      }
    }
    return parts;
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.screen;
    }
  }

  private initLobbyPreview(): void {
    this.carouselOffers = this.generateCarouselOffers();
    this.players = this.createPlayers();
  }

  private createPlayers(): PlayerSummary[] {
    const human: PlayerSummary = {
      id: 'human',
      name: this.playerName.trim() || '전략가',
      hp: 100,
      maxHp: 100,
      level: 1,
      gold: 0,
      streak: 0,
      isHuman: true,
      eliminated: false,
      avatarColor: '#0ac8b9',
      boardUnits: [],
    };
    // Solo matches always field 7 AI opponents so real pairing and player damage apply.
    const bots: PlayerSummary[] = AI_NAMES.slice(0, 7).map((bot, idx) => ({
      id: `bot_${idx}`,
      name: bot.name,
      hp: 100,
      maxHp: 100,
      level: 1,
      gold: 0,
      streak: 0,
      isHuman: false,
      eliminated: false,
      avatarColor: bot.color,
      avatarUrl: bot.avatarUrl,
      boardUnits: this.buildBotStartingUnits(
        this.encounter,
        mulberry32(hashSeed(`bot_start_${idx}:${this.encounter?.id ?? 'none'}`)),
        `botstart_${idx}`,
      ),
    }));
    return [human, ...bots];
  }

  private generateCarouselOffers(): CarouselOffer[] {
    // Real Set 19 carousel tables by stage (shared with the multiplayer server).
    const stage = ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 2;
    const rng = this.mpRoomCode
      ? mulberry32(hashSeed(`${this.mpRoomCode}:carousel:${this.scheduleIndex}:${this.carouselOffers.length}`))
      : Math.random;
    return generateRandomCarouselOffers(rng, stage).map((offer) => {
      if (!UNLOCKABLE_IDS.has(offer.champId) || this.unlockedSet19Champs.has(offer.champId)) return offer;
      const swap = this.openChampions().filter(
        (id) => CHAMPIONS[id].cost === CHAMPIONS[offer.champId].cost,
      );
      return swap.length ? { ...offer, champId: swap[Math.floor(rng() * swap.length)] } : offer;
    });
  }

  public setAiFill(enabled: boolean): void {
    if (this.aiFill === enabled) return;
    this.aiFill = enabled;
    if (this.screen === 'title') {
      this.players = this.createPlayers();
      this.hudDirty = true;
      this.emitHud(true);
    }
  }

  private buildPvEBoard(roundLabel: string): { name: string; units: OwnedUnit[] } {
    if (roundLabel === '1-2') {
      return {
        name: '미니언 무리',
        units: [
          { uid: 'pve_m1', champId: 'pve_minion', star: 1, location: 'board', col: 2, row: 2, benchIndex: -1, items: [] },
          { uid: 'pve_m2', champId: 'pve_minion', star: 1, location: 'board', col: 4, row: 2, benchIndex: -1, items: [] },
        ],
      };
    }
    if (roundLabel === '1-3') {
      return {
        name: '미니언 정찰대',
        units: [
          { uid: 'pve_m3', champId: 'pve_minion', star: 1, location: 'board', col: 2, row: 2, benchIndex: -1, items: [] },
          { uid: 'pve_m4', champId: 'pve_caster', star: 1, location: 'board', col: 1, row: 1, benchIndex: -1, items: [] },
          { uid: 'pve_m5', champId: 'pve_minion', star: 1, location: 'board', col: 4, row: 2, benchIndex: -1, items: [] },
        ],
      };
    }
    if (roundLabel === '1-4') {
      return {
        name: '미니언 수호대',
        units: [
          { uid: 'pve_k1', champId: 'pve_minion', star: 1, location: 'board', col: 2, row: 2, benchIndex: -1, items: [] },
          { uid: 'pve_k2', champId: 'pve_minion', star: 1, location: 'board', col: 4, row: 2, benchIndex: -1, items: [] },
          { uid: 'pve_m6', champId: 'pve_caster', star: 1, location: 'board', col: 1, row: 1, benchIndex: -1, items: [] },
          { uid: 'pve_m7', champId: 'pve_caster', star: 1, location: 'board', col: 4, row: 1, benchIndex: -1, items: [] },
        ],
      };
    }
    if (roundLabel === '2-7') {
      return {
        name: '돌거북',
        units: [
          { uid: 'pve_ek1', champId: 'pve_krug', star: 1, location: 'board', col: 1, row: 2, benchIndex: -1, items: [] },
          { uid: 'pve_ek2', champId: 'pve_krug', star: 1, location: 'board', col: 3, row: 1, benchIndex: -1, items: [] },
          { uid: 'pve_ek3', champId: 'pve_krug', star: 1, location: 'board', col: 5, row: 2, benchIndex: -1, items: [] },
        ],
      };
    }
    const at = (champId: string, col: number, row: number, i: number): OwnedUnit => ({ uid: `pve_${champId}_${i}`, champId, star: 1, location: 'board', col, row, benchIndex: -1, items: [] });
    const pack = (name: string, big: string, small: string) => ({
      name,
      units: [at(big, 3, 1, 0), ...([[1, 2], [2, 2], [4, 2], [5, 2]] as const).map(([col, row], i) => at(small, col, row, i + 1))],
    });
    if (roundLabel === '3-7') return pack('어스름 늑대', 'pve_wolf_big', 'pve_wolf');
    if (roundLabel === '4-7') return pack('칼날부리', 'pve_raptor_big', 'pve_raptor');
    if (roundLabel === '5-7') return { name: '구름 드래곤', units: [at('pve_dragon', 3, 1, 0)] };
    if (roundLabel === '6-7') return { name: '장로 드래곤', units: [at('pve_elder', 3, 1, 0)] };
    return { name: '협곡의 전령', units: [at('pve_herald', 3, 1, 0)] };
  }

  /** Adds a unit to the bench (or board when the bench is full). */
  private addUnitToRoster(champId: string, star: 1 | 2 | 3 | 4 = 1): boolean {
    if (!CHAMPIONS[champId]) return false;
    const benchSlot = findEmptyBenchSlot(this.units);
    if (benchSlot !== -1) {
      this.units.push({
        uid: this.nextUid('u'),
        champId,
        star,
        location: 'bench',
        col: 0,
        row: 0,
        benchIndex: benchSlot,
        items: [],
      });
      return true;
    }
    // Nobody joins a fight that is already going on.
    const boardSlot = this.isFighting() ? null : findBestBoardSlot(this.units, champId);
    if (boardSlot) {
      this.units.push({
        uid: this.nextUid('u'),
        champId,
        star,
        location: 'board',
        col: boardSlot.col,
        row: boardSlot.row,
        benchIndex: -1,
        items: [],
      });
      return true;
    }
    return false;
  }

  private pickRandom<T>(arr: T[], rng: () => number): T | undefined {
    if (arr.length === 0) return undefined;
    return arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];
  }

  private completedPool(): ItemId[] {
    return COMPLETED_ITEM_IDS.filter((id) => ITEMS[id] && !ITEMS[id].isEmblem && !ITEMS[id].isConsumable);
  }

  private componentPool(): ItemId[] {
    return COMPONENT_ITEM_IDS.filter((id) => ITEMS[id]?.isComponent);
  }

  private grantRandomCompleted(count = 1): string[] {
    const names: string[] = [];
    const pool = this.completedPool();
    for (let i = 0; i < count; i++) {
      const id = this.pickRandom(pool, Math.random);
      if (!id) break;
      this.grantItemToBench(id);
      names.push(ITEMS[id].name);
    }
    return names;
  }

  private grantRandomComponents(count = 1): string[] {
    const names: string[] = [];
    const pool = this.componentPool();
    for (let i = 0; i < count; i++) {
      const id = this.pickRandom(pool, Math.random);
      if (!id) break;
      this.grantItemToBench(id);
      names.push(ITEMS[id].name);
    }
    return names;
  }

  private grantRandomRadiant(count = 1): string[] {
    const names: string[] = [];
    const pool = RADIANT_ITEM_IDS.filter((id) => ITEMS[id] && id !== 'DA_ThiefsGlovesRadiant');
    for (let i = 0; i < count; i++) {
      const id = this.pickRandom(pool, Math.random);
      if (!id) continue;
      this.grantItemToBench(id);
      names.push(ITEMS[id].name);
    }
    return names;
  }

  private grantRandomArtifact(pool: ItemId[] = ARTIFACT_ANVIL_POOL): string[] {
    const names: string[] = [];
    const valid = pool.filter((id) => ITEMS[id]?.isArtifact);
    if (valid.length === 0) return names;
    const id = this.pickRandom(valid, Math.random);
    if (!id) return names;
    this.grantItemToBench(id);
    names.push(ITEMS[id].name);
    return names;
  }

  /** What happens once the item of an offer has been taken. */
  private anvilFollowUp = new WeakMap<ItemId[], (picked: ItemId) => void>();

  /** An anvil or armory: the player picks one item out of a few. */
  private offerChoice(pool: ItemId[], options = 4, then?: (picked: ItemId) => void): void {
    const offer = [...new Set(pool)].filter((id) => ITEMS[id]).sort(() => Math.random() - 0.5).slice(0, options);
    if (offer.length === 0) return;
    if (then) this.anvilFollowUp.set(offer, then);
    this.quest.anvils.push(offer);
  }

  private openArtifactAnvil(): string[] {
    this.offerChoice(ARTIFACT_ANVIL_POOL.filter((id) => ITEMS[id]?.isArtifact));
    return ['하나 선택'];
  }

  private openCompletedAnvil(count = 1): string[] {
    for (let i = 0; i < count; i++) this.offerChoice(this.completedPool());
    return ['하나 선택'];
  }

  private openComponentAnvil(then?: () => void): string[] {
    this.offerChoice(this.componentPool(), 4, then);
    return ['하나 선택'];
  }

  private maxInterest(): number {
    return this.hasAugment('DA_HedgeFund') ? 10 : this.hasAugment('DA_InvestmentStrategy') ? 7 : 5;
  }

  private recommendedItemFromPool(champId: string, pool: ItemId[]): ItemId | undefined {
    const def = CHAMPIONS[champId];
    if (!def || pool.length === 0) return this.pickRandom(pool, Math.random);
    const isMage = def.archetype === 'mage' || def.range >= 3 && def.damageType === 'magic';
    const isTank = def.range <= 1 && ['knight', 'paladin', 'beast', 'golem'].includes(def.archetype);
    const scored = pool.map((id) => {
      const it = ITEMS[id];
      let score = Math.random() * 0.4;
      if (isMage) score += (it.apPct ?? 0) * 4 + (it.manaRegen ?? 0) * 0.15 + (it.manaRegen ? 0.4 : 0);
      else if (isTank) score += ((it.hp ?? 0) / 300) + (it.armor ?? 0) / 25 + (it.mr ?? 0) / 25 + (it.durability ?? 0) * 3;
      else score += (it.adPct ?? 0) * 3 + (it.attackSpeed ?? 0) * 3 + (it.critChance ?? 0) * 2;
      return { id, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.id;
  }

  /** Pandora's Items: bench items reroll into another item of the same category at round start. */
  private applyPandoraItems(): void {
    const hasPandora = this.augments.some((a) => a.id.startsWith('DA_PandorasItems'));
    if (!hasPandora || this.itemBench.length === 0) return;
    let changed = 0;
    this.itemBench = this.itemBench.map((id) => {
      const it = ITEMS[id];
      if (!it || it.isConsumable || it.isEmblem || it.isUnique) return id;
      let pool: ItemId[] = [];
      if (it.isRadiant) pool = RADIANT_ITEM_IDS.filter((x) => ITEMS[x]?.isRadiant && x !== id);
      else if (it.isArtifact) pool = ARTIFACT_ANVIL_POOL.filter((x) => x !== id);
      else if (it.isComponent) pool = COMPONENT_ITEM_IDS.filter((x) => x !== id);
      else pool = this.completedPool().filter((x) => x !== id);
      const pick = this.pickRandom(pool, Math.random);
      if (!pick) return id;
      changed += 1;
      return pick;
    });
    if (changed > 0) this.showToast(`판도라의 아이템: 대기석 아이템 ${changed}개가 변했습니다.`);
  }

  /** Living Forge / Latent Forge: artifact anvil after PvP combat counts. */
  private tickForgeAugments(): void {
    const ids = new Set(this.augments.map((a) => a.id));
    if (ids.has('DA_LivingForge')) {
      this.livingForgeCounter += 1;
      if (this.livingForgeCounter >= 10) {
        this.livingForgeCounter = 0;
        const names = this.openArtifactAnvil();
        audio.artifactAnvil();
        this.showToast(`간이 대장간: 유물 모루 → ${names.join(', ')}`);
      }
    }
    if (ids.has('DA_LatentForge') && !this.latentForgeDone) {
      this.latentForgeCounter += 1;
      if (this.latentForgeCounter >= 8) {
        this.latentForgeDone = true;
        const names = this.openArtifactAnvil();
        audio.artifactAnvil();
        this.showToast(`신중한 제작: 유물 모루 → ${names.join(', ')}`);
      }
    }
    if (ids.has('DA_ShimmerscaleEssence') && !this.shimmerscaleDone) {
      this.shimmerscaleCounter += 1;
      if (this.shimmerscaleCounter >= 6) {
        this.shimmerscaleDone = true;
        this.grantItemToBench('DA_Artifact_MogulsMail');
        audio.artifactAnvil();
        this.showToast(`빛비늘 정수: 6번째 전투 후 거물의 갑옷 획득`);
      }
    }
    if (ids.has('DA_WorldTour')) {
      this.worldTourCounter += 1;
      if (this.worldTourCounter >= 7) {
        this.worldTourCounter = 0;
        const names = this.openCompletedAnvil();
        audio.chestOpen();
        this.showToast(`월드 투어: 완성 아이템 모루 → ${names.join(', ')}`);
      }
    }
  }

  /** Level-up augment triggers (Caretaker's Favor, Epic Rolldown, Upward Mobility, Shopping Spree, Birthday Present, Caretaker's Ally). */
  private handleLevelUp(prevLevel: number, newLevel: number): void {
    if (prevLevel < 9 && newLevel >= 9 && this.hasAugment('DA_MaxBuild')) {
      this.freeRerolls += 3;
      this.grantItemToBench(CHAMPION_DUPLICATOR_ID);
    }
    if (newLevel >= 9 && !this.lateGameSpecialistPaid && this.hasAugment('DA_LateGameSpecialist')) {
      this.lateGameSpecialistPaid = true;
      this.gold += 27;
      this.showToast('후반 전문가: +27G');
    }
    if (newLevel <= prevLevel) return;
    this.maybeGrantCaretakersFavor(prevLevel, newLevel);
    const has = (id: string): boolean => this.augments.some((a) => a.id === id);
    for (let lv = prevLevel + 1; lv <= newLevel; lv++) {
      if (has('DA_EpicRolldown') && lv >= 8 && !this.epicRolldownDone) {
        this.epicRolldownDone = true;
        this.freeRerolls += 20;
        this.showToast('서사적 새로고침: 8레벨 도달 → 무료 새로고침 +20');
      }
      if (has('DA_UpwardMobility')) {
        this.playerHp = Math.min(100, this.playerHp + 2);
        this.freeRerolls += 2;
      }
      if (has('DA_ShoppingSpree')) {
        this.freeRerolls += lv;
      }
      if (has('DA_BirthdayPresent')) {
        const cost = Math.max(1, Math.min(5, this.level - 4));
        const got = this.grantChampionOfCost(cost, 1, 2);
        this.gold += 1;
        this.showToast(`생일 선물: ${got.join(', ') || `${cost}단계 챔피언`} + 1G`);
      }
      if (has('DA_CaretakersAlly') && this.caretakersAllyChampId) {
        this.addUnitToRoster(this.caretakersAllyChampId);
      }
      if (has('DA_BirthdayReunion') && lv === 6) {
        this.grantRandomComponents(1);
        this.showToast('생일 모임: 6레벨 도달 → 조합 아이템 1개');
      }
      if (has('DA_BirthdayReunion') && lv === 9) {
        const got = this.grantChampionOfCost(5, 1, 2);
        this.showToast(`생일 모임: 9레벨 도달 → ${got.join(', ')}`);
      }
    }
    this.runAutoMerges();
  }

  /** Caretaker's Favor: component anvil at levels 5, 6, 7 and 8. */
  private maybeGrantCaretakersFavor(prevLevel: number, newLevel: number): void {
    if (!this.augments.some((a) => a.id === 'DA_CaretakersFavor')) return;
    for (let lv = Math.max(5, prevLevel + 1); lv <= Math.min(8, newLevel); lv++) {
      if (this.caretakersGiven.has(lv)) continue;
      this.caretakersGiven.add(lv);
      const comp = this.openComponentAnvil();
      audio.chestOpen();
      this.showToast(`수호자의 호의: ${lv}레벨 도달 → 조합 아이템 모루 (${comp.join(', ')})`);
    }
  }

  /** Forged in Strength: at 35 player HP or less, gain extra artifact + completed item + 3 components. */
  private maybeTriggerForgedInStrength(): void {
    if (this.forgedExtraGiven || this.playerHp > 35 || this.playerHp <= 0) return;
    const hasAug = this.augments.some((a) => a.id === 'DA_ForgedInStrength');
    if (!hasAug) return;
    this.forgedExtraGiven = true;
    const artifact = this.grantRandomArtifact();
    const completed = this.grantRandomCompleted(1);
    const comps = this.grantRandomComponents(3);
    const parts = [...artifact, ...completed, ...comps];
    audio.artifactAnvil();
    this.showBanner('힘을 실은 제련!', `체력 35 이하 — ${parts.join(', ')}`, 'gold', 3.4);
  }

  private grantChampionOfCost(cost: number, count = 1, star: 1 | 2 | 3 | 4 = 1): string[] {
    const names: string[] = [];
    const pool = this.openChampions().filter((id) => CHAMPIONS[id]?.cost === cost);
    for (let i = 0; i < count && pool.length > 0; i++) {
      const id = this.pickRandom(pool, Math.random);
      if (!id) break;
      if (this.addUnitToRoster(id, star)) {
        names.push(`${CHAMPIONS[id].name}${star > 1 ? ` ${star}성` : ''}`);
      }
    }
    return names;
  }

  private grantRandomAugmentOfTier(tier: AugmentTier): string {
    const owned = new Set(this.augments.map((a) => a.id));
    const pool = AUGMENTS.filter((a) => a.tier === tier && !owned.has(a.id));
    const pick = this.pickRandom(pool, Math.random);
    if (!pick) return '';
    this.augments.push(pick);
    return pick.name;
  }

  /** Opens one champion pack of the reward tables; a champion that finds no room pays its price. */
  private openPack(id: string): string[] {
    const names: string[] = [];
    for (const [count, cost, same] of weighted(BOOSTER_PACKS[id], Math.random)) {
      const pool = this.openChampions().filter((c) => CHAMPIONS[c]?.cost === cost);
      const one = this.pickRandom(pool, Math.random);
      for (let i = 0; i < count; i++) {
        const champ = same ? one : this.pickRandom(pool, Math.random);
        if (champ && this.addUnitToRoster(champ)) names.push(CHAMPIONS[champ].name);
        else this.gold += cost;
      }
    }
    return names;
  }

  private grantDiceReward(diceCount: number, label: string): void {
    let sum = 0;
    for (let i = 0; i < diceCount; i++) sum += 1 + Math.floor(Math.random() * 6);
    this.gold += 2;
    const parts = ['+2G'];
    if (sum >= diceCount * 4) {
      const got = this.grantRandomCompleted(1);
      parts.push(...got);
    } else if (sum >= diceCount * 3) {
      const comp = this.grantRandomComponents(1);
      parts.push(...comp);
      this.gold += 2;
      parts.push('+2G');
    } else {
      this.gold += 1;
      parts.push('+1G');
    }
    this.showToast(`${label} (합 ${sum}): ${parts.join(', ')}`);
  }

  /** Seraphine Indie: transforms between Indie / Rising Star / Superstar on 3-star champions. */
  private updateSeraphineForm(): void {
    const serUnits = this.units.filter((u) => SERAPHINE_ALL_IDS.includes(u.champId));
    if (serUnits.length === 0) return;
    const threeStarChamps = new Set(
      this.units.filter((u) => u.star >= 3 && !SERAPHINE_ALL_IDS.includes(u.champId)).map((u) => u.champId),
    );
    const target = threeStarChamps.size >= 4 ? 'SeraphineSuperstar' : threeStarChamps.size >= 1 ? 'SeraphineRisingStar' : 'DA_Seraphine19_Indie';
    if (target === 'SeraphineSuperstar') this.seraphineRisingGiven = true;
    let changed = false;
    for (const u of this.units) {
      if (SERAPHINE_ALL_IDS.includes(u.champId) && u.champId !== target) {
        u.champId = target;
        changed = true;
      }
    }
    if (changed) {
      audio.levelUp();
      this.showBanner('세라핀 변신!', `${CHAMPIONS[target]?.name ?? '세라핀'} — 스킬이 강화되었습니다`, 'gold', 2.8);
    }
    if (target !== 'DA_Seraphine19_Indie' && !this.seraphineRisingGiven) {
      this.seraphineRisingGiven = true;
      this.grantItemToBench(LESSER_DUPLICATOR_ID);
      this.showToast('라이징 스타 구독자 보상: 하급 챔피언 복제기');
    }
    if (target === 'SeraphineSuperstar' && !this.seraphineSuperstarGiven) {
      this.seraphineSuperstarGiven = true;
      this.openComponentAnvil();
      this.gold += 5;
      this.showBanner(
        '슈퍼스타 세라핀!',
        `구독자 보상: 조합 아이템 모루 + 5G`,
        'gold',
        3.0,
      );
    }
  }

  private onUnitsMerged(merged: Array<{ champId: string; newStar: 2 | 3 | 4 }>): void {
    const has = (id: string): boolean => this.augments.some((a) => a.id === id);
    for (const m of merged) {
      if (m.newStar === 4) {
        audio.levelUp();
        this.showBanner('4★ 전설 승급!', `${CHAMPIONS[m.champId]?.name ?? m.champId} 4성 달성!`, 'gold', 3.4);
        continue;
      }
      if (m.newStar !== 3) continue;
      if (has('DA_CountingStars')) {
        const distinct3 = new Set(this.units.filter((u) => u.star === 3).map((u) => u.champId)).size;
        const bonus = 5 * distinct3;
        this.gold += bonus;
        this.showToast(`별 헤아리기: 3성 ${distinct3}명 → +${bonus}G`);
      }
      if (has('DA_18_WeightTheWorth')) {
        const prev = this.weightTheWorth.get(m.champId) ?? 0;
        if (prev === 0) {
          this.weightTheWorth.set(m.champId, 1);
          this.showToast(`미학의 기다림: ${CHAMPIONS[m.champId]?.name ?? m.champId} 3성 — 매 라운드 복사본 1개`);
        } else {
          this.weightTheWorth.set(m.champId, prev + 1);
          this.addUnitToRoster(m.champId);
          this.showToast(`미학의 기다림: ${CHAMPIONS[m.champId]?.name ?? m.champId} 재3성 — 복사본 추가`);
        }
      }
      if (has('DA_DoubleTrouble')) {
        this.addUnitToRoster(m.champId, 2);
        this.showToast(`문제가 두 배: ${CHAMPIONS[m.champId]?.name ?? m.champId} 2성 복사본 획득`);
      }
    }
    this.updateSeraphineForm();
  }

  private grantSeraphineGift(stage: number, round: number): void {
    if (!this.seraphineFielded) return;
    this.seraphineFielded = false;
    if (!this.units.some((u) => SERAPHINE_ALL_IDS.includes(u.champId))) return;
    const contrib = stage <= 2 ? 1 : stage <= 4 ? 1.5 : stage === 5 ? 2 : 2.5;
    this.seraphineBank += contrib;
    const before32 = stage < 3 || (stage === 3 && round < 2);
    const recent = new Set(this.seraphineGiftHistory.slice(-4));
    const ownedCount = (cid: string): number =>
      this.units.filter((u) => u.champId === cid).reduce((sum, u) => sum + (u.star === 1 ? 1 : u.star === 2 ? 3 : 9), 0);
    const tailoredCost = (cost: number): number => (cost === 1 ? 1.5 : cost === 2 ? 3 : cost === 3 ? 4 : cost === 4 ? 5 : 6);
    let chosen: string | null = null;
    let costPaid = 0;
    if (!before32) {
      const tailoredOdds = stage === 2 ? 0 : stage === 3 ? 0.4 : stage === 4 ? 0.5 : stage === 5 ? 0.55 : 0.6;
      if (Math.random() < tailoredOdds) {
        const seen = new Set<string>();
        const cands: string[] = [];
        for (const u of this.units) {
          if (u.location !== 'board' || SERAPHINE_ALL_IDS.includes(u.champId)) continue;
          if (seen.has(u.champId) || recent.has(u.champId)) continue;
          const def = CHAMPIONS[u.champId];
          if (!def) continue;
          if (this.seraphineBank < tailoredCost(def.cost)) continue;
          const owned = ownedCount(u.champId);
          if (def.cost <= 3 ? owned >= 7 : owned >= 2) continue;
          seen.add(u.champId);
          cands.push(u.champId);
        }
        const pick = this.pickRandom(cands, Math.random);
        if (pick) {
          chosen = pick;
          costPaid = tailoredCost(CHAMPIONS[pick].cost);
        }
      }
      if (!chosen) {
        const pool = this.openChampions().filter((id) => {
          if (recent.has(id) || ownedCount(id) > 0) return false;
          const cost = CHAMPIONS[id].cost;
          return cost === 1 ? this.seraphineBank >= 1 : this.seraphineBank >= cost * 2;
        });
        const pick = this.pickRandom(pool, Math.random) ?? null;
        if (pick) {
          chosen = pick;
          costPaid = CHAMPIONS[pick].cost;
        }
      }
    }
    if (!chosen) {
      const pool = this.openChampions().filter(
        (id) => CHAMPIONS[id]?.cost === 1 && ownedCount(id) === 0 && !recent.has(id),
      );
      const fallback = this.openChampions().filter((id) => CHAMPIONS[id]?.cost === 1 && !recent.has(id));
      const pick = this.pickRandom(pool.length > 0 ? pool : fallback, Math.random) ?? null;
      if (pick) {
        chosen = pick;
        costPaid = 1;
      }
    }
    if (!chosen) return;
    this.seraphineBank = Math.max(0, this.seraphineBank - costPaid);
    this.seraphineGiftHistory.push(chosen);
    if (this.seraphineGiftHistory.length > 8) this.seraphineGiftHistory.shift();
    this.addUnitToRoster(chosen);
    this.runAutoMerges();
    this.showToast(`세라핀 특성 '인디': 전투 후 ${CHAMPIONS[chosen].name} 획득`);
  }

  private resolveTwistedFatePassive(): void {
    const tf = this.combatActors.find((a) => a.team === 'player' && a.champId === 'DA_TwistedFate19');
    if (!tf) return;
    const cards = this.shop.filter((s) => s.champId && !s.purchased).map((s) => s.champId as string);
    if (cards.length === 0) return;
    const idCounts = new Map<string, number>();
    const costCounts = new Map<number, number>();
    for (const c of cards) {
      idCounts.set(c, (idCounts.get(c) ?? 0) + 1);
      const cost = CHAMPIONS[c]?.cost ?? 1;
      costCounts.set(cost, (costCounts.get(cost) ?? 0) + 1);
    }
    if (!this.shopRerolledThisRound) {
      this.showToast(`트위스티드 페이트: ${cards.length}장 뽑음 (상점 새로고침 없음 — 보상 없음)`);
      return;
    }
    const parts: string[] = [];
    const addGold = (g: number): void => {
      this.gold += g;
      parts.push(`+${g}G`);
    };
    const grantRandomChamp = (cost: number): void => {
      const pool = this.openChampions().filter((id) => CHAMPIONS[id]?.cost === cost);
      const id = this.pickRandom(pool, Math.random);
      if (id) {
        this.addUnitToRoster(id);
        parts.push(CHAMPIONS[id].name);
      }
    };
    const maxCostCount = Math.max(...costCounts.values());
    const maxIdCount = Math.max(...idCounts.values());
    const gravesId = Object.values(CHAMPIONS).find((c) => c.name === '그레이브스')?.id ?? 'DA_Graves19';
    const jhinCount = idCounts.get('DA_Jhin19') ?? 0;
    const gravesCount = idCounts.get(gravesId) ?? 0;
    const tfCount = idCounts.get('DA_TwistedFate19') ?? 0;
    const royalIds = new Set([
      'DA_Ashe19',
      'DA_Viego19',
      'DA_Qiyana19',
      'DA_Wukong19',
      'DA_Elise19',
      'DA_BaronNashor19',
      'DA_Swain19',
      'DA_Mel19',
    ]);
    const uniqueRoyals = new Set(cards.filter((c) => royalIds.has(c))).size;
    let hand = '';
    if (tfCount >= 5) {
      hand = '조커 한 다발';
      this.addUnitToRoster('DA_TwistedFate19');
      parts.push('트위스티드 페이트', ...this.grantRandomComponents(1));
      addGold(12);
    } else if (maxIdCount >= 5) {
      hand = '퍼펙트 파이브';
      const cid = [...idCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      for (let i = 0; i < 9; i++) this.addUnitToRoster(cid);
      parts.push(`${CHAMPIONS[cid]?.name ?? cid} 3성`);
      parts.push(...this.grantRandomCompleted(1));
    } else if (gravesCount >= 4) {
      hand = '공범자';
      this.addUnitToRoster(gravesId, 2);
      parts.push('그레이브스 2성');
      this.grantItemToBench('DA_Oceansong19_Emblem');
      this.grantItemToBench(REFORGER_ID);
      this.grantItemToBench('DA_Artifact_EternalPact');
      parts.push('비치 팝 상징 · 재조합기 · 영원한 서약');
    } else if (jhinCount >= 4) {
      hand = 'FOUR!';
      for (let i = 0; i < 4; i++) this.grantItemToBench('DA_Component_BFSword');
      this.freeRerolls += 4;
      addGold(4);
      parts.push('B.F. 대검 ×4 · 무료 새로고침 +4');
    } else if ([...costCounts.entries()].some(([cost, n]) => cost === 7 && n >= 3)) {
      hand = '럭키 세븐';
      addGold(40);
    } else if (uniqueRoyals >= 5) {
      hand = '로열 플러시';
      this.grantItemToBench('DA_TacticiansCrown');
      parts.push('전략가의 왕관');
    } else if (maxCostCount >= 5) {
      hand = '파이브 오브 어 카인드';
      this.tfFiveOfKindCount += 1;
      if (this.tfFiveOfKindCount === 1) {
        const roll = Math.floor(Math.random() * 3);
        if (roll === 0) parts.push(...this.grantRandomCompleted(1));
        else if (roll === 1) addGold(12);
        else {
          parts.push(...this.grantRandomComponents(2));
          addGold(5);
        }
      } else {
        const roll = Math.floor(Math.random() * 3);
        if (roll === 0) grantRandomChamp(1 + Math.floor(Math.random() * 4));
        else if (roll === 1) addGold(12);
        else {
          grantRandomChamp(5);
          addGold(6);
        }
      }
    } else if (maxCostCount === 4) {
      hand = '포 오브 어 카인드';
      const roll = Math.floor(Math.random() * 3);
      if (roll === 0) {
        grantRandomChamp(4);
        grantRandomChamp(3);
      } else if (roll === 1) addGold(6);
      else parts.push(...this.grantRandomComponents(1));
    } else if (maxCostCount === 3) {
      hand = '쓰리 오브 어 카인드';
      const r = Math.random();
      grantRandomChamp(r < 0.75 ? 3 : r < 0.95 ? 4 : 5);
    } else {
      hand = '원/투 오브 어 카인드';
      addGold(tf.star >= 3 ? 100 : 1);
    }
    this.runAutoMerges();
    this.showToast(`트위스티드 페이트 — ${hand}: ${parts.join(', ')}`);
  }

  private rollEncounter(): OpeningEncounterDef {
    // Lobby-wide encounter: every client in a room derives the same roll from the room code.
    const rng = this.mpRoomCode
      ? mulberry32(hashSeed(`${this.mpRoomCode}:opening-encounter`))
      : Math.random;
    return rollOpeningEncounter(rng);
  }

  private isUnitLocked(unit: OwnedUnit): boolean {
    if (!unit.lockedUntil) return false;
    const unlockIdx = ROUND_SCHEDULE.findIndex((r) => r.label === unit.lockedUntil);
    return unlockIdx >= 0 && this.scheduleIndex < unlockIdx;
  }

  private grantStartingUnit(champId: string, star: 1 | 2 | 3 | 4, items: ItemId[] = [], lockedUntil?: string): void {
    if (!CHAMPIONS[champId]) return;
    // Real TFT: the opening-encounter champion is placed on the board (center) so it
    // fights in the first PvE round instead of sitting on the bench. Locked units
    // (e.g. Star Attraction 5-cost, gated until 4-6) stay on the bench.
    if (!lockedUntil) {
      const boardSlot = findBestBoardSlot(this.units, champId);
      if (boardSlot) {
        this.units.push({
          uid: this.nextUid('u'),
          champId,
          star,
          location: 'board',
          col: boardSlot.col,
          row: boardSlot.row,
          benchIndex: -1,
          items: [...items],
        });
        return;
      }
    }
    const benchSlot = findEmptyBenchSlot(this.units);
    if (benchSlot !== -1) {
      this.units.push({
        uid: this.nextUid('u'),
        champId,
        star,
        location: 'bench',
        col: 0,
        row: 0,
        benchIndex: benchSlot,
        items: [...items],
        ...(lockedUntil ? { lockedUntil } : {}),
      });
      return;
    }
    this.addUnitToRoster(champId, star);
  }

  private recommendedItemFor(champId: string): ItemId {
    const def = CHAMPIONS[champId];
    if (!def) return 'DA_InfinityEdge';
    if (def.damageType === 'physical') return def.range >= 2 ? 'DA_InfinityEdge' : 'DA_Bloodthirster';
    return 'DA_JeweledGauntlet';
  }

  private buildBotStartingUnits(
    enc: OpeningEncounterDef | null,
    rng: () => number,
    prefix: string,
  ): OwnedUnit[] {
    const start = getEncounterStartingChampions(enc, rng, UNLOCKABLE_IDS);
    const spots: Array<[number, number]> = [[3, 3], [2, 2], [4, 2]];
    return start.ids.slice(0, 3).map((champId, i) => ({
      uid: `${prefix}_${i}`,
      champId,
      star: start.star,
      location: 'board',
      col: spots[i]?.[0] ?? 3,
      row: spots[i]?.[1] ?? 3,
      benchIndex: -1,
      items: [],
    }));
  }

  // Real Set 19 Opening Encounter: one encounter is rolled per game (25 entries, real odds).
  // Default start = 1 random 1-cost champion on the bench (no items, no carousel).
  private unlockContext(): UnlockContext {
    return {
      units: this.units,
      level: this.level,
      gold: this.gold,
      streak: this.streak,
      unlocked: this.unlockedSet19Champs,
      stats: this.unlockStats,
      instruments: this.malzaharInstruments,
      malzaharDamage: this.malzaharDamage,
      collabInspirations: this.teamCollabHits.player,
      rerollsBeforeCarousel: this.rerollsBeforeStage2Carousel,
    };
  }

  /** Champions random rewards may give: everyone but the ones still behind an unlock quest. */
  private openChampions(): string[] {
    return STANDARD_CHAMPION_IDS.filter((id) => !UNLOCKABLE_IDS.has(id) || this.unlockedSet19Champs.has(id));
  }

  /** Unlocks every champion whose condition is met; a copy arrives in the next shop. */
  private checkSet19ChampionUnlocks(): void {
    const ctx = this.unlockContext();
    for (const def of UNLOCKS) {
      const champ = CHAMPIONS[def.champId];
      if (!champ || this.unlockedSet19Champs.has(def.champId)) continue;
      if (ctx.level < (def.level ?? 0)) continue;
      const [current, goal] = def.progress(ctx);
      if (current < goal) continue;
      this.unlockedSet19Champs.add(def.champId);
      this.pendingUnlocks.push(def.champId);
      audio.questComplete();
      this.showBanner(champ.name, '해금했습니다!', 'gold', 3.4);
      this.roundBanner!.champId = def.champId;
    }
  }

  /** End of a player combat: Hype, Bling and the Xayah counters that unlocks read. */
  private settleTraitCounters(playerWon: boolean, damageToOpponent: number): void {
    const count = (id: string) => this.combatPlayerTraits.find((t) => t.id === id)?.count ?? 0;
    const fielded = this.units.filter((u) => u.location === 'board');
    const stats = this.unlockStats;
    if (fielded.some((u) => u.champId === 'DA_Xayah19')) {
      stats.xayahAllyDamage += this.combatDealt;
      stats.xayahInterest += calcInterest(this.gold, this.maxInterest());
      stats.xayahPlayerDamage += damageToOpponent;
    }
    const damageCount = count('True Damage');
    if (damageCount >= 3) this.settleRecord(playerWon, damageCount);
    const hyperpop = count('하이퍼팝');
    if (hyperpop < 2) return;
    const multiplier = hyperpop >= 5 ? 3 : hyperpop >= 4 ? 2.5 : hyperpop >= 3 ? 1.5 : 1;
    let gained = 0;
    for (const u of fielded) {
      if (getUnitTraits(u).includes('하이퍼팝')) gained += [3, 6, 12, 40][u.star - 1];
    }
    stats.hype += Math.round(gained * multiplier);
  }

  private addXp(amount: number): void {
    const before = this.level;
    const next = applyXpGain(this.level, this.xp, amount, this.xpDiscount(), this.levelCap());
    this.level = next.level;
    this.xp = next.xp;
    if (this.level > before) this.handleLevelUp(before, this.level);
  }

  private addBling(amount: number): void {
    const gain = amount * (this.record.prismatic && this.record.side === 'A' ? 2 : 1);
    this.record.bling += gain;
    this.unlockStats.bling += gain;
  }

  /** True Damage after a player combat: Bling for the chosen side, quest order, and an offer every fourth combat. */
  private settleRecord(won: boolean, count: number): void {
    const r = this.record;
    if (r.side === 'A') {
      if (won) this.addBling(count >= 5 ? 20 : 15);
    } else {
      if (won) {
        r.bling = Math.floor(r.bling * 0.9);
        r.losses = 0;
      } else {
        this.addBling(22 + 4 * r.losses);
        r.losses += 1;
      }
      if (count >= 5) {
        this.playerHp = Math.min(100, this.playerHp + 2);
        this.addXp(2);
      }
    }
    if (++r.combats >= 4) {
      r.combats = 0;
      r.offer = true;
      this.showToast(`블링 ${r.bling}: 보상으로 바꾸거나 계속 모으세요`);
    }
    const q = this.quests.find((x) => !x.done && x.sequence);
    if (q?.sequence && count >= 5 && q.sequence[q.progress] === (won ? 'W' : 'L')) {
      q.progress += 1;
      if (q.progress >= q.goal) this.completeQuest(q);
    }
  }

  /** Turns the record over; only while planning. */
  public flipRecord(): void {
    if (this.phase !== 'planning') return;
    this.record.side = this.record.side === 'A' ? 'B' : 'A';
    this.record.losses = 0;
    this.showToast(this.record.side === 'A' ? 'True Damage A면: 승리' : 'True Damage B면: 패배');
    this.emitHud(true);
  }

  /** Answers the cash-out offer: take the reward for the Bling saved so far, or keep saving. */
  public answerBlingOffer(cashOut: boolean): void {
    const r = this.record;
    if (!r.offer) return;
    r.offer = false;
    if (cashOut) {
      const tier = [...BLING_TIERS].reverse().find((t) => r.bling >= t.at) ?? BLING_TIERS[0];
      const reward = tier.results[Math.floor(Math.random() * tier.results.length)];
      r.bling = 0;
      const got: string[] = [];
      if (reward.gold) {
        this.gold += reward.gold;
        got.push(`${reward.gold}G`);
      }
      if (reward.components) got.push(...this.grantRandomComponents(reward.components));
      if (reward.completed) got.push(...this.grantRandomCompleted(reward.completed));
      if (reward.radiant) got.push(...this.grantRandomRadiant(reward.radiant));
      if (reward.artifact) got.push(...this.grantRandomArtifact());
      got.push(...this.grantNamedItems([...(reward.items ?? []), ...Array.from({ length: reward.emblems ?? 0 }, () => 'emblem')]));
      const picks: Array<[string | undefined, 1 | 2 | 3]> = (reward.champs ?? []).map(([who, star]) => [
        typeof who === 'string' ? who : this.pickRandom(this.openChampions().filter((id) => CHAMPIONS[id].cost === who), Math.random) ?? undefined,
        star,
      ]);
      for (const cost of reward.members ?? []) {
        const pool = this.openChampions().filter((id) => CHAMPIONS[id].cost === cost && CHAMPIONS[id].traits.includes('True Damage'));
        picks.push([this.pickRandom(pool, Math.random) ?? undefined, 1]);
      }
      for (const [id, star] of picks) if (id && this.addUnitToRoster(id, star)) got.push(`${CHAMPIONS[id].name}${star > 1 ? ` ${star}성` : ''}`);
      this.showBanner('블링 전환', got.join(' · '), 'gold', 3.2);
    }
    this.pushSceneAll();
    this.emitHud(true);
  }

  private grantHypeRewards(): void {
    while (this.hypeRewardIndex < HYPE_REWARDS.length && this.unlockStats.hype >= HYPE_REWARDS[this.hypeRewardIndex].at) {
      const { at, rewards } = HYPE_REWARDS[this.hypeRewardIndex++];
      const got = rewards.flatMap((r) => this.applyHypeReward(r));
      this.showToast(`하이퍼팝 열광 ${at}: ${got.join(', ')}`);
    }
  }

  private applyHypeReward(reward: HypeReward): string[] {
    const gold = (n: number) => {
      this.gold += n;
      return [`${n}G`];
    };
    const item = (id: ItemId) => (this.grantItemToBench(id) ? [ITEMS[id]?.name ?? id] : []);
    if ('gold' in reward) return gold(reward.gold);
    // Orb contents are not published; these are stand-ins of similar value.
    if ('orb' in reward) return reward.orb === 'common' ? gold(3) : [...gold(2), ...this.grantRandomComponents(1)];
    if ('component' in reward) return this.grantRandomComponents(reward.component);
    if ('artifact' in reward) return this.grantRandomArtifact();
    if ('radiantItem' in reward) return this.grantRandomRadiant(1);
    if ('lesserDuplicator' in reward) return item(LESSER_DUPLICATOR_ID);
    if ('duplicator' in reward) return item(CHAMPION_DUPLICATOR_ID);
    if ('crown' in reward) return Array.from({ length: reward.crown }, () => item('DA_TacticiansCrown')).flat();
    if ('emblem' in reward) {
      const pool = EMBLEM_ITEM_IDS.filter((id) => reward.emblem.includes(ITEMS[id]?.grantedTrait as TraitId));
      return pool.length ? item(pool[Math.floor(Math.random() * pool.length)]) : [];
    }
    if ('champs' in reward) {
      return reward.champs.flatMap(({ cost, star }) => {
        const pool = this.openChampions().filter((id) => CHAMPIONS[id].cost === cost);
        const id = pool[Math.floor(Math.random() * pool.length)];
        return id && this.addUnitToRoster(id, star) ? [`${CHAMPIONS[id].name}${star > 1 ? ' 2성' : ''}`] : [];
      });
    }
    const toRadiant = (id: ItemId): ItemId => (RADIANT_ITEM_IDS.includes(`${id}Radiant`) ? `${id}Radiant` : id);
    this.itemBench = this.itemBench.map(toRadiant);
    for (const u of this.units) u.items = u.items.map(toRadiant);
    return ['모든 아이템 찬란화'];
  }

  private grantStartingRemovers(): void {
    for (let i = 0; i < 5; i++) {
      this.grantItemToBench(MAGNETIC_REMOVER_ID);
    }
  }

  private grantOpeningEncounter(): void {
    const enc = this.encounter;
    if (!enc) return;
    const rng = this.mpRoomCode
      ? mulberry32(hashSeed(`${this.mpRoomCode}:start:${this.mpSelfId ?? 'self'}`))
      : Math.random;
    const start = getEncounterStartingChampions(enc, rng, UNLOCKABLE_IDS);
    for (const id of start.ids) this.grantStartingUnit(id, start.star);
    this.startChampionId = start.ids[0] ?? null;

    for (let i = 0; i < (enc.startCompletedAnvil ?? 0); i++) {
      this.openCompletedAnvil();
    }
    for (let i = 0; i < (enc.startComponentAnvils ?? 0); i++) {
      this.openComponentAnvil();
    }
    for (let i = 0; i < (enc.startEmblems ?? 0); i++) {
      const it = this.pickRandom(EMBLEM_ITEM_IDS, rng);
      if (it) this.grantItemToBench(it);
    }
    if (enc.starAttraction) {
      const fivePool = this.openChampions().filter((id) => CHAMPIONS[id]?.cost === 5);
      const id = this.pickRandom(fivePool, rng);
      if (id) this.grantStartingUnit(id, 1, [this.recommendedItemFor(id)], '4-6');
    }
    this.runAutoMerges();
  }

  public setPlayerName(name: string): void {
    this.playerName = name;
    const humanSummary = this.players.find((p) => p.isHuman);
    if (humanSummary) humanSummary.name = name.trim() || '전략가';
    const h = this.players.find((p) => p.isHuman);
    if (h) h.name = name.trim() || '전략가';
    this.hudDirty = true;
    this.emitHud(true);
  }

  public startMatch(name?: string): void {
    if (name !== undefined) this.playerName = name.trim() || '전략가';
    this.screen = 'playing';
    this.scheduleIndex = 0;
    // Set 19: 1-1 is the opening round (Opening Encounter) - there is NO opening carousel.
    this.phase = 'planning';
    this.timerSec = ROUND_SCHEDULE[0].durationSec;
    this.timerTotalSec = ROUND_SCHEDULE[0].durationSec;
    this.gold = 0;
    this.level = 1; // Real TFT starts at 0G / Level 1 on the 1-1 opening round, then +2G / +2 XP entering 1-2
    this.xp = 0;
    this.streak = 0;
    this.playerHp = 100;
    this.roundsWon = 0;
    this.roundsPlayed = 0;
    this.shopLocked = false;
    this.units = [];
    this.itemBench = [];
    this.selectedItemIndex = null;
    this.selectedUnitUid = null;
    this.augments = [];
    this.augmentChoices = [];
    this.lootOrbs = [];
    this.augmentTiers = [];
    this.matchSeed = Math.random();
    this.scoutingId = null;
    this.endGame = null;
    this.matchClock = 0;
    this.botUnlocks.clear();
    this.combatActors = [];
    this.ahriFoxfires.clear();
    this.ahriFlow.clear();
    this.akaliPainted.clear();
    this.lockedTargetUid.clear();
    // Set 19: no carousel on 1-1 — offers are rolled when a carousel round (x-4) begins.
    this.carouselOffers = [];
    this.rollShopSlots();
    this.roundBanner = null;
    this.bannerTimer = 0;
    this.mpRoomCode = null;
    this.mpRoomName = null;
    this.mpSelfId = null;
    this.mpHumanIds.clear();
    this.mpHooks = null;
    this.liveStartedAt = null;
    this.isLiveRoom = false;
    this.mpNow = null;
    this.mpTimeline = false;
    this.carouselPicked = false;
    this.pendingCarouselOfferId = null;
    this.grantedCarouselOffers.clear();
    this.carouselElapsed = 0;
    this.carouselRunTargetId = null;
    this.carouselBotPicked.clear();
    this.quests = [];
    this.encounter = null;
    this.augmentRerolls = 0;
    this.pendingAutoMerge = false;
    this.liveFinished = false;
    this.startChampionId = null;
    this.superstarCombats = 0;
    this.beatDropGiven = false;
    this.gwenGiftGiven = false;
    this.itemForgeGiven = false;
    this.luckyTreasureGiven = false;
    this.forgedExtraGiven = false;
    this.livingForgeCounter = 0;
    this.latentForgeCounter = 0;
    this.latentForgeDone = false;
    this.shimmerscaleCounter = 0;
    this.shimmerscaleDone = false;
    this.worldTourCounter = 0;
    this.caretakersGiven = new Set<number>();
    this.shopRerolledThisRound = false;
    this.purchasedThisRound = false;
    this.purchasedLastRound = false;
    this.pvpCombatsPlayed = 0;
    this.tfFiveOfKindCount = 0;
    this.seraphineBank = 0;
    this.seraphineGiftHistory = [];
    this.seraphineRisingGiven = false;
    this.seraphineSuperstarGiven = false;
    this.seraphineFielded = false;
    this.malzaharInstruments = 0;
    this.malzaharDamage = 0;
    this.mundoContractHp = 0;
    this.collabInspirationRewardCounter = 0;
    this.malzaharBaronGiven = false;
    this.rerollsBeforeStage2Carousel = 0;
    this.xayahAllyDamage = 0;
    this.unlockedSet19Champs.clear();
    this.unlockStats = emptyUnlockStats();
    this.record = { side: 'A', bling: 0, combats: 0, offer: false, losses: 0, prismatic: false };
    this.smeechBeats = 0;
    this.smeechEmblems = 0;
    this.pendingUnlocks = [];
    this.hypeRewardIndex = 0;
    this.hyperpopDamageBank = 0;
    this.delayedItemGrants = [];
    this.thresholdProgress.clear();
    this.capitalStored = 0;
    this.airdrop = { roundsLeft: 0, delay: 5, count: 3 };
    this.lateGameSpecialistPaid = false;
    this.takedownBonus = { ad: 0, ap: 0 };
    this.unitGrowth.clear();
    this.investHp = 0;
    this.pilferId = null;
    this.pilferGold = 0;
    this.hardCommitTrait = null;
    this.replication = { item: '', rounds: 0 };
    this.sliceCount = 0;
    this.luxuryLeft = 0;
    this.cutsPaid = 0;
    this.cutsAttacks = 0;
    this.rockTakedowns = 0;
    this.heartHp = 0;
    this.heartsAligned = 0;
    this.gatheringHp = 0;
    this.kennenStacks = 0;
    this.viegoTakedowns.clear();
    this.neekoKills.clear();
    this.quest = this.freshQuest();
    this.ignoredUnlockRolls.clear();
    this.bitScore = 0;
    this.bitTierIndex = 0;
    this.delayedChampGrants = [];
    this.caretakersAllyChampId = null;
    this.worthTheWaitId = null;
    this.worthTheWaitCopies = 1;
    this.futureFocusedCounter = 0;
    this.futureFocusedDone = false;
    this.epicRolldownDone = false;
    this.weightTheWorth.clear();
    this.starOfShowChampId = null;
    this.starOfShowGranted = false;
    this.carvePhysicalDealt = 0;
    this.carveExtraGiven = false;
    this.nextOneCostThreeStar = false;
    this.augmentTierUp = false;
    this.augmentTierDown = false;
    this.boosterBoxPending = 0;
    this.buriedPending = 0;
    this.corruptionTimer = 0;
    this.ascensionTimer = 0;
    this.ascensionGiven = false;
    this.bands = freshBands();
    this.freeRerolls = 0;
    this.roundResult = null;
    this.roundResultTimer = 0;
    this.combatDealt = 0;
    this.combatTaken = 0;
    this.combatDamageByUid.clear();
    this.combatStatsByUid.clear();
    this.lastFight = null;
    this.pveLootPlans.clear();
    this.top4Reached = false;
    this.lostRounds.clear();
    this.fightMarks = {};
    this.upgradeNotices = [];
    this.finalStandings = [];
    this.teamDiscoCasts = { player: 0, enemy: 0 };
    this.teamExecutions = { player: 0, enemy: 0 };
    this.teamCollabHits = { player: 0, enemy: 0 };
    this.combatPlayerTraits = [];
    this.combatEnemyTraits = [];
    this.encounter = this.rollEncounter();
    this.augmentRerolls = this.encounter.augmentRerolls ?? 0;
    this.players = this.createPlayers();
    this.grantOpeningEncounter();
    audio.startMusic();
    audio.roundStart();
    this.syncBodyState();
    this.pushSceneAll();
    this.emitHud(true);
  }

  public startMultiplayerMatch(
    room: MultiplayerRoomState,
    selfId: string,
    hooks: MultiplayerEngineHooks,
  ): void {
    const selfPlayer = room.players.find((p) => p.id === selfId);
    this.playerName = selfPlayer?.name ?? this.playerName;
    this.mpRoomCode = room.code;
    this.mpRoomName = room.name;
    this.mpSelfId = selfId;
    this.mpHumanIds = new Set(room.players.map((p) => p.id));
    this.mpHooks = hooks;
    this.isLiveRoom = Boolean(room.isLive);
    // Multiplayer rooms own their AI-fill setting (set by the host in the lobby).
    this.aiFill = Boolean(room.aiFill);
    this.liveStartedAt = room.startedAt ?? room.startAt ?? Date.now();
    this.mpNow = hooks.now ?? (() => Date.now());
    this.mpTimeline = Boolean(room.startedAt);
    this.carouselPicked = false;
    this.pendingCarouselOfferId = null;
    this.grantedCarouselOffers.clear();
    this.carouselElapsed = 0;
    this.carouselRunTargetId = null;
    this.carouselBotPicked.clear();
    this.quests = [];
    this.encounter = null;
    this.augmentRerolls = 0;
    this.pendingAutoMerge = false;
    this.liveFinished = false;
    this.startChampionId = null;
    this.superstarCombats = 0;
    this.beatDropGiven = false;
    this.gwenGiftGiven = false;
    this.itemForgeGiven = false;
    this.luckyTreasureGiven = false;
    this.forgedExtraGiven = false;
    this.livingForgeCounter = 0;
    this.latentForgeCounter = 0;
    this.latentForgeDone = false;
    this.shimmerscaleCounter = 0;
    this.shimmerscaleDone = false;
    this.worldTourCounter = 0;
    this.caretakersGiven = new Set<number>();
    this.shopRerolledThisRound = false;
    this.purchasedThisRound = false;
    this.purchasedLastRound = false;
    this.pvpCombatsPlayed = 0;
    this.tfFiveOfKindCount = 0;
    this.seraphineBank = 0;
    this.seraphineGiftHistory = [];
    this.seraphineRisingGiven = false;
    this.seraphineSuperstarGiven = false;
    this.seraphineFielded = false;
    this.malzaharInstruments = 0;
    this.malzaharDamage = 0;
    this.mundoContractHp = 0;
    this.collabInspirationRewardCounter = 0;
    this.malzaharBaronGiven = false;
    this.rerollsBeforeStage2Carousel = 0;
    this.xayahAllyDamage = 0;
    this.unlockedSet19Champs.clear();
    this.unlockStats = emptyUnlockStats();
    this.record = { side: 'A', bling: 0, combats: 0, offer: false, losses: 0, prismatic: false };
    this.smeechBeats = 0;
    this.smeechEmblems = 0;
    this.pendingUnlocks = [];
    this.hypeRewardIndex = 0;
    this.hyperpopDamageBank = 0;
    this.delayedItemGrants = [];
    this.thresholdProgress.clear();
    this.capitalStored = 0;
    this.airdrop = { roundsLeft: 0, delay: 5, count: 3 };
    this.lateGameSpecialistPaid = false;
    this.takedownBonus = { ad: 0, ap: 0 };
    this.unitGrowth.clear();
    this.investHp = 0;
    this.pilferId = null;
    this.pilferGold = 0;
    this.hardCommitTrait = null;
    this.replication = { item: '', rounds: 0 };
    this.sliceCount = 0;
    this.luxuryLeft = 0;
    this.cutsPaid = 0;
    this.cutsAttacks = 0;
    this.rockTakedowns = 0;
    this.heartHp = 0;
    this.heartsAligned = 0;
    this.gatheringHp = 0;
    this.kennenStacks = 0;
    this.viegoTakedowns.clear();
    this.neekoKills.clear();
    this.quest = this.freshQuest();
    this.ignoredUnlockRolls.clear();
    this.bitScore = 0;
    this.bitTierIndex = 0;
    this.delayedChampGrants = [];
    this.caretakersAllyChampId = null;
    this.worthTheWaitId = null;
    this.worthTheWaitCopies = 1;
    this.futureFocusedCounter = 0;
    this.futureFocusedDone = false;
    this.epicRolldownDone = false;
    this.weightTheWorth.clear();
    this.starOfShowChampId = null;
    this.starOfShowGranted = false;
    this.carvePhysicalDealt = 0;
    this.carveExtraGiven = false;
    this.nextOneCostThreeStar = false;
    this.augmentTierUp = false;
    this.augmentTierDown = false;
    this.boosterBoxPending = 0;
    this.buriedPending = 0;
    this.corruptionTimer = 0;
    this.ascensionTimer = 0;
    this.ascensionGiven = false;
    this.bands = freshBands();
    this.freeRerolls = 0;
    this.roundResult = null;
    this.roundResultTimer = 0;
    this.combatDealt = 0;
    this.combatTaken = 0;
    this.combatDamageByUid.clear();
    this.combatStatsByUid.clear();
    this.lastFight = null;
    this.pveLootPlans.clear();
    this.top4Reached = false;
    this.lostRounds.clear();
    this.fightMarks = {};
    this.upgradeNotices = [];
    this.finalStandings = [];
    this.teamDiscoCasts = { player: 0, enemy: 0 };
    this.teamExecutions = { player: 0, enemy: 0 };
    this.teamCollabHits = { player: 0, enemy: 0 };
    this.combatPlayerTraits = [];
    this.combatEnemyTraits = [];

    this.screen = 'playing';
    this.scheduleIndex = 0;
    // Set 19: 1-1 is the opening round (Opening Encounter) - there is NO opening carousel.
    this.phase = 'planning';
    this.timerSec = ROUND_SCHEDULE[0].durationSec;
    this.timerTotalSec = ROUND_SCHEDULE[0].durationSec;
    this.gold = 0;
    this.level = 1;
    this.xp = 0;
    this.streak = 0;
    this.playerHp = 100;
    this.roundsWon = 0;
    this.roundsPlayed = 0;
    this.shopLocked = false;
    this.units = [];
    this.itemBench = [];
    this.selectedItemIndex = null;
    this.selectedUnitUid = null;
    this.augments = [];
    this.augmentChoices = [];
    this.lootOrbs = [];
    this.augmentTiers = [];
    this.matchSeed = Math.random();
    this.scoutingId = null;
    this.endGame = null;
    this.matchClock = 0;
    this.botUnlocks.clear();
    this.combatActors = [];
    this.carouselOffers = room.carouselOffers.map((o) => ({ ...o }));
    this.encounter = this.rollEncounter();
    this.augmentRerolls = this.encounter.augmentRerolls ?? 0;
    this.players = this.buildPlayersFromRoom(room, selfId);
    this.rollShopSlots();
    this.roundBanner = null;
    this.bannerTimer = 0;
    this.grantOpeningEncounter();
    audio.startMusic();
    audio.roundStart();
    this.syncBodyState();
    this.pushSceneAll();
    this.pushMpState(true);
    this.emitHud(true);
    if (this.mpTimeline) {
      // Late join / reconnect: jump to the shared live timeline position.
      this.tickLive(0);
      this.emitHud(true);
    }
  }

  private buildPlayersFromRoom(room: MultiplayerRoomState, selfId: string): PlayerSummary[] {
    const humans: PlayerSummary[] = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      hp: p.hp,
      maxHp: 100,
      level: p.level,
      gold: p.gold,
      streak: p.streak,
      isHuman: p.id === selfId,
      eliminated: p.eliminated,
      avatarColor: p.avatarColor,
      avatarUrl: p.avatarUrl,
      boardUnits: p.boardUnits.map((u) => ({ ...u, items: [...u.items] })),
    }));
    // Always field at least 7 AI opponents when a room has only one human (no phantom challenger).
    const botsNeeded = this.aiFill || humans.length < 2 ? Math.max(0, 8 - humans.length) : 0;
    const bots: PlayerSummary[] = AI_NAMES.slice(0, botsNeeded).map((bot, idx) => ({
      id: `bot_${idx}`,
      name: bot.name,
      hp: 100,
      maxHp: 100,
      level: 1,
      gold: 0,
      streak: 0,
      isHuman: false,
      eliminated: false,
      avatarColor: bot.color,
      avatarUrl: bot.avatarUrl,
      boardUnits: this.buildBotStartingUnits(
        this.encounter,
        mulberry32(hashSeed(`mpbot_start_${idx}:${this.encounter?.id ?? 'none'}`)),
        `mpbotstart_${idx}`,
      ),
    }));
    return [...humans, ...bots];
  }

  public applyRemoteRoomState(room: MultiplayerRoomState): void {
    if (!this.mpRoomCode || room.code !== this.mpRoomCode) return;
    this.mpRoomName = room.name;
    this.mpHumanIds = new Set(room.players.map((p) => p.id));
    this.aiFill = Boolean(room.aiFill);

    if (this.phase === 'carousel') {
      this.carouselOffers = room.carouselOffers.map((o) => ({ ...o }));
      this.bridge?.onSyncCarousel(this.carouselOffers);
    }

    const remoteMap = new Map(room.players.map((p) => [p.id, p]));
    const existingBots = this.players.filter((p) => p.id.startsWith('bot_'));
    const nextHumans: PlayerSummary[] = room.players.map((rp) => {
      if (rp.id === this.mpSelfId) {
        return {
          id: rp.id,
          name: rp.name,
          hp: this.playerHp,
          maxHp: 100,
          level: this.level,
          gold: this.gold,
          streak: this.streak,
          isHuman: true,
          eliminated: this.playerHp <= 0,
          avatarColor: rp.avatarColor,
          avatarUrl: rp.avatarUrl,
          boardUnits: this.units.filter((u) => u.location === 'board'),
        };
      }
      return {
        id: rp.id,
        name: rp.name,
        hp: rp.hp,
        maxHp: 100,
        level: rp.level,
        gold: rp.gold,
        streak: rp.streak,
        isHuman: false,
        eliminated: rp.eliminated,
        avatarColor: rp.avatarColor,
        avatarUrl: rp.avatarUrl,
        boardUnits: rp.boardUnits.map((u) => ({ ...u, items: [...u.items] })),
      };
    });
    // Only keep AI bots when the AI-fill toggle is on; otherwise match real participants only.
    const keepBots = this.aiFill || nextHumans.length < 2 ? existingBots.slice(0, Math.max(0, 8 - nextHumans.length)) : [];
    this.players = [...nextHumans, ...keepBots];

    if (this.scoutingId && remoteMap.has(this.scoutingId) && this.scoutingId !== this.mpSelfId) {
      const target = remoteMap.get(this.scoutingId);
      if (target) {
        this.bridge?.onSyncPlanning(target.boardUnits, []);
      }
    }

    this.hudDirty = true;
    this.emitHud(false);
  }

  public leaveMultiplayerMatch(): void {
    this.mpRoomCode = null;
    this.mpRoomName = null;
    this.mpSelfId = null;
    this.mpHumanIds.clear();
    this.mpHooks = null;
    this.liveStartedAt = null;
    this.isLiveRoom = false;
    this.mpNow = null;
    this.mpTimeline = false;
    this.returnToTitle();
  }

  private pushMpState(force = false): void {
    if (!this.mpHooks || !this.mpRoomCode) return;
    const now = performance.now();
    if (!force && now - this.mpLastPushAt < 250) return;
    this.mpLastPushAt = now;
    this.mpHooks.onPushState({
      hp: this.playerHp,
      level: this.level,
      gold: this.gold,
      streak: this.streak,
      eliminated: this.playerHp <= 0,
      boardUnits: this.units.filter((u) => u.location === 'board'),
    });
  }

  public returnToTitle(): void {
    this.screen = 'title';
    audio.stopMusic();
    this.syncBodyState();
    this.bridge?.onPhaseChange(this.phase, true);
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.screen === 'playing') {
      this.screen = 'paused';
      audio.stopMusic();
    } else if (this.screen === 'paused') {
      this.screen = 'playing';
      audio.startMusic();
    }
    this.syncBodyState();
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    audio.setMuted(this.muted);
    if (!this.muted && this.screen === 'playing') audio.startMusic();
    this.emitHud(true);
  }

  public toggleQuality(): void {
    this.highQuality = !this.highQuality;
    this.bridge?.onHighQuality(this.highQuality);
    this.showToast(this.highQuality ? 'PBR 고화질 그래픽' : '경량 그래픽 모드');
    this.emitHud(true);
  }

  public cycleCamera(): void {
    const order: CameraPreset[] = ['iso', 'close', 'orbit'];
    const idx = (order.indexOf(this.cameraPreset) + 1) % order.length;
    this.cameraPreset = order[idx];
    this.bridge?.onCameraPreset(this.cameraPreset);
    this.showToast(`카메라: ${this.getCameraLabel()}`);
    this.emitHud(true);
  }

  private getCameraLabel(): string {
    return this.cameraPreset === 'iso' ? '기본 뷰' : this.cameraPreset === 'close' ? '근접 뷰' : '회전 뷰';
  }

  /** Every unit drawn from the shared pool: mine (board and bench) and living opponents' boards. */
  private pooledUnits(): Array<Pick<OwnedUnit, 'champId' | 'star'>> {
    return [...this.units, ...this.players.filter((p) => !p.isHuman && !p.eliminated).flatMap((p) => [...p.boardUnits, ...(p.benchUnits ?? [])])];
  }

  /**
   * Redraws the AI boards one at a time, each from what the pool has left.
   * Multiplayer clients must derive identical bot boards, so there the local holdings are not counted.
   */
  private redrawBotBoards(bots: PlayerSummary[], stage: number, rng: () => number): void {
    this.noteFallen();
    const before = new Map(bots.map((p) => [p.id, new Map(p.boardUnits.map((u) => [u.champId, u.star]))]));
    for (const p of bots) p.boardUnits = p.benchUnits = [];
    for (const p of bots) p.boardUnits = generateAiBoard(stage, rng, p.level, this.mpRoomCode ? [] : this.pooledUnits());
    for (const p of bots) p.benchUnits = this.botBench(p, stage, rng);
    // The best new upgrade of a few of them is announced over the player list, one after another.
    this.upgradeNotices = bots
      .filter((p) => !p.eliminated)
      .flatMap((p): Array<Omit<(typeof this.upgradeNotices)[number], never>> => {
        const known = this.botUnlocks.get(p.id) ?? new Set<string>();
        this.botUnlocks.set(p.id, known);
        const fresh = p.boardUnits.map((u) => u.champId).filter((id) => UNLOCKABLE_IDS.has(id) && !known.has(id));
        for (const id of fresh) known.add(id);
        if (fresh.length > 0) return [{ playerId: p.id, champId: fresh[0], unlock: true, in: 0, left: 3.5 }];
        const up = p.boardUnits.filter((u) => u.star > 1 && u.star > (before.get(p.id)?.get(u.champId) ?? 1)).sort((a, b) => b.star - a.star || (CHAMPIONS[b.champId]?.cost ?? 0) - (CHAMPIONS[a.champId]?.cost ?? 0))[0];
        return up ? [{ playerId: p.id, champId: up.champId, star: up.star, in: 0, left: 3.5 }] : [];
      })
      .slice(0, 4)
      .map((n, i) => ({ ...n, in: 4 + i * 3 }));
  }

  /** Keeps the last board of everyone who has just gone out, for the final table. */
  private noteFallen(): void {
    for (const p of this.players) {
      if (!p.eliminated || p.outAt !== undefined) continue;
      p.outAt = this.scheduleIndex;
      p.lastBoard = p.boardUnits;
    }
  }

  private standingUnits(units: OwnedUnit[]): import('./types').StandingEntry['units'] {
    return units
      .filter((u) => u.location === 'board' && CHAMPIONS[u.champId] && !CHAMPIONS[u.champId].isPvE)
      .sort((a, b) => b.star - a.star || CHAMPIONS[b.champId].cost - CHAMPIONS[a.champId].cost)
      .map((u) => ({ champId: u.champId, star: u.star, items: u.items.slice(0, 3) }));
  }

  /** Spare copies of what it plays, and a few champions it is still thinking about. */
  private botBench(p: PlayerSummary, stage: number, rng: () => number): OwnedUnit[] {
    if (stage < 2) return [];
    const copies = p.boardUnits.filter((u) => u.star < 3 && (CHAMPIONS[u.champId]?.cost ?? 9) <= 4).map((u) => u.champId);
    const others = Object.values(CHAMPIONS).filter((c) => !c.isPvE && !UNLOCKABLE_IDS.has(c.id) && c.cost >= 1 && c.cost <= Math.min(4, stage)).map((c) => c.id);
    return Array.from({ length: Math.min(BENCH_SIZE, 1 + Math.floor(rng() * (1 + stage))) }, (_, i) => {
      const from = copies.length > 0 && rng() < 0.6 ? copies : others;
      return { uid: `botbench_${p.id}_${i}`, champId: from[Math.floor(rng() * from.length)], star: 1 as const, location: 'bench' as const, col: 0, row: 0, benchIndex: i, items: [] };
    });
  }

  private enemyBench(): OwnedUnit[] {
    if (ROUND_SCHEDULE[this.scheduleIndex]?.type !== 'pvp') return [];
    return this.players.find((p) => p.id === this.currentEnemyId)?.benchUnits ?? [];
  }

  /** Long winning streaks are announced over the player list. */
  private announceStreak(p: PlayerSummary): void {
    if (p.streak >= 5 && !p.isHuman) this.upgradeNotices.push({ playerId: p.id, wins: p.streak, in: 0.2, left: 3.5 });
  }

  private setFightMarks(mark: FightMark | null): void {
    this.fightMarks = {};
    if (mark) for (const p of this.players) if (!p.eliminated && !(mark === 'maybe' && p.isHuman)) this.fightMarks[p.id] = mark;
  }

  private rollShopSlots(): void {
    const locked = new Set([...UNLOCKABLE_IDS].filter((id) => !this.unlockedSet19Champs.has(id)));
    // An unlocked champion nobody here owns drifts down to 20% of its normal rate.
    const owned = new Set(this.units.map((u) => u.champId));
    const weights = new Map<string, number>();
    for (const id of this.unlockedSet19Champs) {
      const ignored = owned.has(id) ? 0 : (this.ignoredUnlockRolls.get(id) ?? 0);
      // 4/5-cost unlockables get rarer once three copies are held (the exact factor is not published).
      const cost = CHAMPIONS[id]?.cost ?? 0;
      const copies = this.units.filter((u) => u.champId === id).reduce((sum, u) => sum + 3 ** (u.star - 1), 0);
      const hoarded = (cost === 4 || cost === 5) && copies >= 3 ? 0.5 : 1;
      weights.set(id, Math.max(0.2, 1 - ignored * 0.1) * hoarded);
      this.ignoredUnlockRolls.set(id, owned.has(id) ? 0 : ignored + 1);
    }
    const ids = rollShop(this.level, 5, Math.random, this.pooledUnits(), locked, this.unlockedSet19Champs, weights);
    const fresh = this.pendingUnlocks.shift();
    if (fresh) ids[ids.length - 1] = fresh;
    this.shop = ids.map((champId, idx) => ({
      slotIndex: idx,
      champId,
      purchased: false,
    }));
  }

  private grantCarouselOffer(offer: CarouselOffer): void {
    offer.taken = true;
    offer.takenBy = this.playerName;
    this.carouselPicked = true;
    audio.carouselPick();
        const def = CHAMPIONS[offer.champId];
    const pickedItem = offer.itemId && ITEMS[offer.itemId] ? offer.itemId : null;
    // Real TFT: carousel gives the champion on the bench AND the held item separately in the item bench.
    const benchSlot = findEmptyBenchSlot(this.units);
    const boardSlot = benchSlot === -1 ? findBestBoardSlot(this.units, offer.champId) : null;
    const unit: OwnedUnit =
      benchSlot !== -1
        ? {
            uid: this.nextUid('u'),
            champId: offer.champId,
            star: 1,
            location: 'bench',
            col: 0,
            row: 0,
            benchIndex: benchSlot,
            items: [],
          }
        : {
            uid: this.nextUid('u'),
            champId: offer.champId,
            star: 1,
            location: 'board',
            col: boardSlot?.col ?? 3,
            row: boardSlot?.row ?? (def.range >= 2 ? 6 : 4),
            benchIndex: -1,
            items: [],
          };
    this.units.push(unit);
    let itemNote = '';
    if (pickedItem) {
      if (this.itemBench.length < this.maxItemBench) {
        this.itemBench.push(pickedItem);
        itemNote = ` + ${ITEMS[pickedItem].name}`;
      } else {
        this.gold += 1;
        itemNote = ` + ${ITEMS[pickedItem].name}(벤치 만석 → +1G)`;
      }
    }
    this.runAutoMerges();
    this.syncHumanSummary();

    this.showToast(`공동 선택 획득: ${def.name}${itemNote}`);
  }

  /** Alive participants ordered by HP (lowest first); ties keep seat order (same as the room server). */
  private getCarouselReleaseOrder(): PlayerSummary[] {
    const alive = this.players.filter((p) => !p.eliminated);
    return [...alive].sort((a, b) => a.hp - b.hp);
  }

  private getCarouselElapsed(): number {
    if (this.mpTimeline) return Math.max(0, this.timerTotalSec - this.timerSec);
    return this.carouselElapsed;
  }

  /** Seconds until the human player is released to run for a champion (lowest HP goes first). */
  public getCarouselReleaseRemaining(): number {
    if (this.phase !== 'carousel' || this.hasAugment('DA_YoungAndWildAndFree')) return 0;
    const order = this.getCarouselReleaseOrder();
    const idx = order.findIndex((p) => p.isHuman);
    if (idx < 0) return 0;
    const delay = carouselReleaseDelay(idx);
    return Math.max(0, delay - this.getCarouselElapsed());
  }

  public getCarouselOrderInfo(): { position: number; total: number } | null {
    if (this.phase !== 'carousel') return null;
    const order = this.getCarouselReleaseOrder();
    const idx = order.findIndex((p) => p.isHuman);
    if (idx < 0) return null;
    return { position: idx + 1, total: order.length };
  }

  /** AI bots are released in the same lowest-HP-first order and grab a champion + item after their release delay. */
  private simulateCarouselBots(elapsed: number): void {
    const order = this.getCarouselReleaseOrder();
    let changed = false;
    for (let i = 0; i < order.length; i++) {
      const p = order[i];
      if (p.isHuman || this.carouselBotPicked.has(p.id)) continue;
      if (elapsed < carouselReleaseDelay(i) + 0.85 + (i % 2) * 0.7) continue;
      const available = this.carouselOffers.filter((o) => !o.taken);
      const humanStillWaiting = order.some((q) => q.isHuman) && !this.carouselPicked;
      if (available.length <= (humanStillWaiting ? 1 : 0)) continue;
      const rng = mulberry32(
        hashSeed(`${this.mpRoomCode ?? 'solo'}:carbot:${this.scheduleIndex}:${p.id}:${Math.floor(elapsed * 2)}:${available.map((o) => o.id).join(',')}`),
      );
      const pick = available[Math.floor(rng() * available.length) % available.length];
      pick.taken = true;
      pick.takenBy = p.name;
      this.carouselBotPicked.add(p.id);
      // The AI actually receives both the champion (added to its board/bench pool) and the item.
      const slot = this.findBotBoardSlot(p);
      if (slot) {
        p.boardUnits.push({
          uid: `botcar_${this.nextUid('b')}`,
          champId: pick.champId,
          star: 1,
          location: 'board',
          col: slot.col,
          row: slot.row,
          benchIndex: -1,
          items: [],
        });
      }
      if (pick.itemId && ITEMS[pick.itemId]) {
        // Bots equip their own picked item on their strongest unit (separate from the champion grant).
        const host = [...p.boardUnits].sort(
          (a, b) => (CHAMPIONS[b.champId]?.cost ?? 1) - (CHAMPIONS[a.champId]?.cost ?? 1),
        )[0];
        if (host && host.items.length < 3) host.items = [...host.items, pick.itemId];
      }
      changed = true;
    }
    if (changed) {
      this.bridge?.onSyncCarousel(this.carouselOffers);
      this.hudDirty = true;
    }
  }

  private findBotBoardSlot(p: PlayerSummary): { col: number; row: number } | null {
    const used = new Set(p.boardUnits.filter((u) => u.location === 'board').map((u) => `${u.col},${u.row}`));
    for (const row of [3, 2, 1, 0]) {
      for (const col of [3, 2, 4, 1, 5, 0, 6]) {
        if (!used.has(`${col},${row}`)) return { col, row };
      }
    }
    return null;
  }

  /** Click on a carousel champion: the Tactician runs to it and grabs it on touch (not an instant click-pick). */
  public requestCarouselPick(offerId: string): boolean {
    if (this.screen !== 'playing' || this.phase !== 'carousel') return false;
    const offer = this.carouselOffers.find((o) => o.id === offerId && !o.taken);
    if (!offer) return false;
    const wait = this.getCarouselReleaseRemaining();
    if (wait > 0) {
      this.showToast(`체력이 낮은 순서대로 출전합니다 · ${Math.ceil(wait)}초 후 출전`);
      return false;
    }
    if (this.hasAugment('DA_HardBargain')) {
      this.showToast('유리한 조건: 공동 선택에서 직접 고를 수 없습니다. 남은 챔피언을 받습니다.');
      return false;
    }
    if (this.pendingCarouselOfferId) return false;
    this.carouselRunTargetId = offer.id;
    this.bridge?.onCarouselRunTarget(offer.id);
    return true;
  }

  public pickCarousel(offerId: string): void {
    if (this.screen !== 'playing' || this.phase !== 'carousel' || this.carouselPicked) return;
    const offer = this.carouselOffers.find((o) => o.id === offerId && !o.taken);
    if (!offer) return;
    if (this.getCarouselReleaseRemaining() > 0 && this.carouselRunTargetId !== offerId) {
      this.showToast(`체력이 낮은 순서대로 출전합니다 · ${Math.ceil(this.getCarouselReleaseRemaining())}초 후 출전`);
      return;
    }
    if (this.mpRoomCode && this.mpHooks) {
      // Shared carousel: the server accepts the first claim in real time. Wait for the confirmation
      // so two players can never both receive the same champion.
      if (this.pendingCarouselOfferId) return;
      this.pendingCarouselOfferId = offer.id;
      this.mpHooks.onClaimCarousel(offer.id);
      return;
    }
    this.carouselRunTargetId = null;
    this.bridge?.onCarouselRunTarget(null);
    this.bridge?.onCarouselSuck?.(offer.id);
    this.grantCarouselOffer(offer);
    // Everybody else still picks; the round ends for all together.
    this.emitHud(true);
  }

  /** Server confirmed our shared-carousel claim: grant the champion and move to planning. */
  public confirmCarouselClaim(offerId: string): void {
    if (this.screen !== 'playing' || this.phase !== 'carousel') return;
    if (this.pendingCarouselOfferId !== offerId) return;
    this.pendingCarouselOfferId = null;
    this.carouselRunTargetId = null;
    this.bridge?.onCarouselRunTarget(null);
    if (this.grantedCarouselOffers.has(offerId)) return;
    const offer = this.carouselOffers.find((o) => o.id === offerId);
    if (!offer || !offer.taken) return;
    this.grantedCarouselOffers.add(offerId);
    this.bridge?.onCarouselSuck?.(offerId);
    this.grantCarouselOffer(offer);
    if (this.mpTimeline) {
      // Back to the own panel until the draft is over for everybody. The shared live timeline owns the remaining countdown until the next round.
      this.tickLive(0);
    } else {
      this.advanceToNextRound(true);
      return;
    }
    this.pushSceneAll();
    this.emitHud(true);
  }

  /** Another player grabbed the offer first. */
  public rejectCarouselClaim(offerId: string): void {
    if (this.pendingCarouselOfferId === offerId) this.pendingCarouselOfferId = null;
    this.carouselRunTargetId = null;
    this.bridge?.onCarouselRunTarget(null);
    this.showToast('이미 다른 플레이어가 가져간 챔피언입니다.');
    this.emitHud(true);
  }

  public buyShopSlot(slotIndex: number): void {
    if (this.screen !== 'playing' || this.phase === 'carousel') return;
    if (this.quest.shopLocked > 0) {
      this.showToast(`시간 건너뛰기: ${this.quest.shopLocked}라운드 동안 상점을 쓸 수 없습니다.`);
      return;
    }
    const slot = this.shop[slotIndex];
    if (!slot || slot.purchased || !slot.champId) return;
    const def = CHAMPIONS[slot.champId];
    if (!def) return;
    const price = def.cost * 3 ** ((slot.star ?? 1) - 1);
    if (this.gold < price) {
      this.showToast('골드가 부족합니다.');
      return;
    }

    const ownedSame = this.units.filter((u) => u.champId === def.id && u.star === 1).length;
    const benchSlot = findEmptyBenchSlot(this.units);
    if (benchSlot === -1 && (ownedSame < 2 || slot.star)) {
      this.showToast('대기석이 가득 찼습니다.');
      return;
    }

    this.gold -= price;
    slot.purchased = true;
    if (slot.star) for (const other of this.shop) other.purchased = true;
    this.recordAction('챔피언 구매');
    if (def.cost === 5 && UNLOCKABLE_IDS.has(def.id) && this.hasAugment('DA_19_AimHigh') && this.quest.fivesBought < 2) {
      this.quest.fivesBought += 1;
      this.grantNamedItems([this.recommendedItemFromPool(def.id, this.completedPool()) ?? 'component']);
      this.gold += 7;
    }
    this.purchasedThisRound = true;
    audio.buy();
    let buyStar: 1 | 2 | 3 = slot.star ?? 1;
    if (def.cost === 1 && this.nextOneCostThreeStar) {
      buyStar = 3;
      this.nextOneCostThreeStar = false;
      this.showToast(`${def.name} — 3성으로 구매!`);
    }

    const newUnit: OwnedUnit = {
      uid: this.nextUid('u'),
      champId: def.id,
      star: buyStar,
      location: 'bench',
      col: 0,
      row: 0,
      benchIndex: benchSlot === -1 ? 0 : benchSlot,
      items: [],
    };
    this.units.push(newUnit);
    // Avoid overlapping benchIndex 0 during combat when the bench was full and a 3rd copy completes a merge.
    this.runAutoMerges(benchSlot === -1 && ownedSame >= 2);
    this.syncHumanSummary();
    this.pushScenePlanning();
    this.emitHud(true);
  }

  private runAutoMerges(force = false): void {
    // During a fight only copies waiting on the bench combine; a merge with a fielded copy waits for planning.
    const fighting = !force && this.isFighting();
    if (fighting) this.pendingAutoMerge = true;
    const fielded = fighting ? this.units.filter((u) => u.location === 'board') : [];
    const res = resolveAutoMerges(
      fighting ? this.units.filter((u) => u.location === 'bench') : this.units,
      this.hasAugment('DA_DuplicatorDeal') ? 2 : 4,
    );
    this.units = [...fielded, ...res.units];
    if (res.overflowItems.length > 0) {
      this.itemBench.push(...res.overflowItems.slice(0, Math.max(0, this.maxItemBench - this.itemBench.length)));
    }
    for (const m of res.merged) {
      audio.merge(m.newStar);
      const target = this.units.find((u) => u.uid === m.uid);
      if (target) {
        const pos =
          target.location === 'board'
            ? hexToWorld(target.col, target.row)
            : benchIndexToWorld(target.benchIndex, 'player');
        const sources = m.sources.map((s) =>
          s.location === 'board' ? hexToWorld(s.col, s.row) : benchIndexToWorld(s.benchIndex, 'player'),
        );
        this.bridge?.onMergeSuck?.(m.uid, m.champId, m.newStar, pos, sources);
        this.bridge?.onVfx({
          kind: 'merge',
          fromX: pos.x,
          fromZ: pos.z,
          toX: pos.x,
          toZ: pos.z,
          color: '#ffd452',
          text: `${m.newStar}★ 승급!`,
          isCrit: true,
        });
      }
      this.showToast(`${CHAMPIONS[m.champId].name} ${m.newStar}성 달성!`);
    }
    if (res.merged.length > 0) {
      this.onUnitsMerged(res.merged.map((m) => ({ champId: m.champId, newStar: m.newStar })));
    }
    this.updateBands();
  }

  /** Only the beast scroll opens the way past level 10. */
  private levelCap(): number {
    return this.bands.beast ? 11 : 10;
  }

  private xpDiscount(): number {
    return this.encounter?.xpDiscount ?? 0;
  }

  public buyXp(): void {
    if (this.screen !== 'playing' || this.phase === 'carousel') return;
    if (this.level >= this.levelCap()) return;
    const xpCost = this.augments.some((a) => a.id === 'DA_UpwardMobility') ? 3 : 4;
    if (this.gold < xpCost) {
      this.showToast(`골드가 부족합니다 (${xpCost}G 필요).`);
      return;
    }
    this.gold -= xpCost;
    this.recordAction('XP 구매');
    const prevLv = this.level;
    const next = applyXpGain(this.level, this.xp, 4, this.xpDiscount(), this.levelCap());
    this.level = next.level;
    this.xp = next.xp;
    if (this.level > prevLv) {
      audio.levelUp();
      this.handleLevelUp(prevLv, this.level);
      this.showToast(`레벨 업! 이제 ${this.level}명의 기물을 배치할 수 있습니다.`);
    } else {
      audio.buy();
    }
    this.syncHumanSummary();
    this.emitHud(true);
  }

  public rerollShop(): void {
    if (this.screen !== 'playing' || this.phase === 'carousel' || this.quest.shopLocked > 0) return;
    this.recordAction('새로고침');
    if (this.freeRerolls > 0) {
      this.freeRerolls -= 1;
    } else if (this.gold < 2) {
      this.showToast('골드가 부족합니다 (2G 필요).');
      return;
    } else {
      this.gold -= 2;
    }
    this.rollShopSlots();
    this.shopRerolledThisRound = true;
    const curRound = ROUND_SCHEDULE[this.scheduleIndex];
    if (!this.unlockedSet19Champs.has('DA_Seraphine19_Indie') && curRound && (curRound.stage < 2 || (curRound.stage === 2 && curRound.round < 4))) {
      this.rerollsBeforeStage2Carousel += 1;
      if (this.rerollsBeforeStage2Carousel < 4) {
        this.showToast(`세라핀 해금 퀘스트: 새로고침 ${this.rerollsBeforeStage2Carousel}/4`);
      } else {
        this.checkSet19ChampionUnlocks();
      }
    }
    if (this.augments.some((a) => a.id === 'DA_PrismaticTicket') && Math.random() < 0.45) {
      this.freeRerolls += 1;
      this.showToast('프리즘 티켓: 무료 새로고침 +1');
    }
    audio.reroll();
    this.syncHumanSummary();
    this.emitHud(true);
  }

  public toggleShopLock(): void {
    this.shopLocked = !this.shopLocked;
    this.emitHud(true);
  }

  /** Unit under the mouse; hotkeys prefer it over the clicked selection, as in TFT. */
  private hoveredUnitUid: string | null = null;

  public hoverUnit(uid: string | null): void {
    this.hoveredUnitUid = uid;
  }

  private hotkeyUnit(): OwnedUnit | undefined {
    return (
      this.units.find((u) => u.uid === this.hoveredUnitUid) ?? this.units.find((u) => u.uid === this.selectedUnitUid)
    );
  }

  public selectUnit(uid: string | null): void {
    if (uid?.startsWith('instrument_')) uid = null;
    this.selectedUnitUid = uid;
    this.bridge?.onSelection(uid, this.selectedItemIndex !== null);
    this.emitHud(true);
  }

  public selectItem(index: number | null): void {
    this.selectedItemIndex = index;
    this.bridge?.onSelection(this.selectedUnitUid, index !== null);
    this.emitHud(true);
  }

  public equipSelectedItemOnUnit(uid: string): void {
    if (this.selectedItemIndex === null) return;
    this.equipItemIndexOnUnit(this.selectedItemIndex, uid);
  }

  public equipItemIndexOnUnit(itemIndex: number, uid: string): void {
    const itemId = this.itemBench[itemIndex];
    if (!itemId) return;
    // A clone stands for the champion it was made from.
    uid = uid.replace(/_bb\d$/, '');
    const idx = this.units.findIndex((u) => u.uid === uid);
    if (idx === -1) return;

    // Consumable: Magnetic Remover / Item Remover unequips every item from the target champion.
    if (itemId === MAGNETIC_REMOVER_ID || itemId === ITEM_REMOVER_EXTRA_ID) {
      const target = this.units[idx];
      if (target.items.length === 0) {
        this.showToast('제거할 아이템이 없습니다.');
        return;
      }
      if (this.phase === 'combat' && target.location === 'board') {
        this.showToast('전투 중인 챔피언에게는 자석 제거기를 사용할 수 없습니다.');
        return;
      }
      if (this.itemBench.length - 1 + target.items.length > this.maxItemBench) {
        this.showToast('아이템 칸이 부족합니다.');
        return;
      }
      const removed = [...target.items];
      this.units[idx] = { ...target, items: [] };
      this.itemBench.splice(itemIndex, 1);
      this.itemBench.push(...removed);
      this.selectedItemIndex = null;
      audio.equip();
      this.showToast(
        `${ITEMS[itemId].name} 사용: ${CHAMPIONS[target.champId].name}의 아이템 ${removed.length}개를 제거했습니다.`,
      );
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.syncHumanSummary();
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }

    // Consumable: Golden Item Remover is reusable and converts every Magnetic Remover into a Reforger.
    if (itemId === GOLDEN_REMOVER_ID) {
      const target = this.units[idx];
      if (target.items.length === 0) {
        this.showToast('제거할 아이템이 없습니다.');
        return;
      }
      if (this.phase === 'combat' && target.location === 'board') {
        this.showToast('전투 중인 챔피언에게는 황금 아이템 제거기를 사용할 수 없습니다.');
        return;
      }
      if (this.itemBench.length + target.items.length > this.maxItemBench) {
        this.showToast('아이템 칸이 부족합니다.');
        return;
      }
      const removed = [...target.items];
      this.units[idx] = { ...target, items: [] };
      this.itemBench.push(...removed);
      let converted = 0;
      this.itemBench = this.itemBench.map((iid) => {
        if (iid === MAGNETIC_REMOVER_ID) {
          converted += 1;
          return REFORGER_ID;
        }
        return iid;
      });
      this.selectedItemIndex = null;
      audio.equip();
      this.showToast(
        `황금 아이템 제거기 사용: ${CHAMPIONS[target.champId].name}의 아이템 ${removed.length}개 제거` +
          (converted > 0 ? ` · 자석 제거기 ${converted}개 → 재조합기` : ''),
      );
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.syncHumanSummary();
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }

    // Consumable: Gwen's Scissors (Scissor Salvager) removes all items and salvages craftable items into components.
    if (itemId === SCISSOR_SALVAGER_ID) {
      const target = this.units[idx];
      if (target.items.length === 0) {
        this.showToast('분해할 아이템이 없습니다.');
        return;
      }
      if (this.phase === 'combat' && target.location === 'board') {
        this.showToast('전투 중인 챔피언에게는 가위를 사용할 수 없습니다.');
        return;
      }
      const salvaged: ItemId[] = [];
      for (const iid of target.items) {
        const it = ITEMS[iid];
        if (!it) continue;
        if (it.isEmblem || /Tacticians/i.test(iid) || it.isConsumable) {
          salvaged.push(iid);
        } else if (it.recipe && ITEMS[it.recipe[0]] && ITEMS[it.recipe[1]]) {
          salvaged.push(it.recipe[0], it.recipe[1]);
        } else {
          salvaged.push(iid);
        }
      }
      if (this.itemBench.length - 1 + salvaged.length > this.maxItemBench) {
        this.showToast('아이템 칸이 부족합니다.');
        return;
      }
      this.units[idx] = { ...target, items: [] };
      this.itemBench.splice(itemIndex, 1);
      this.itemBench.push(...salvaged);
      this.selectedItemIndex = null;
      audio.scissor();
      this.showToast(
        `그웬의 가위: ${CHAMPIONS[target.champId].name}의 아이템을 분해해 조합 아이템 ${salvaged.length}개로 만들었습니다.`,
      );
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.syncHumanSummary();
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }

    // Consumable: Lucky Item Chest / Radiant Lucky Item Chest opens a recommended armory for the champion.
    if (itemId === LUCKY_ITEM_CHEST_ID || itemId === RADIANT_LUCKY_CHEST_ID) {
      const target = this.units[idx];
      const radiant = itemId === RADIANT_LUCKY_CHEST_ID;
      const pool = radiant
        ? RADIANT_ITEM_IDS.filter((rid) => ITEMS[rid] && rid !== 'DA_ThiefsGlovesRadiant')
        : this.completedPool();
      const picks: ItemId[] = [];
      while (picks.length < 4) {
        const next = this.recommendedItemFromPool(target.champId, pool.filter((id) => !picks.includes(id)));
        if (!next) break;
        picks.push(next);
      }
      if (picks.length === 0) return;
      this.itemBench.splice(itemIndex, 1);
      this.offerChoice(picks);
      this.selectedItemIndex = null;
      audio.chestOpen();
      this.showToast(`${ITEMS[itemId].name}: ${CHAMPIONS[target.champId].name} 추천 아이템 중 하나를 고르세요.`);
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.syncHumanSummary();
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }

    // Consumable: Masterwork Upgrade upgrades a craftable completed item to its Radiant form and unequips it.
    if (itemId === MASTERWORK_UPGRADE_ID) {
      const target = this.units[idx];
      if (this.phase === 'combat' && target.location === 'board') {
        this.showToast('전투 중인 챔피언에게는 걸작 업그레이드를 사용할 수 없습니다.');
        return;
      }
      const upgrades = target.items.map((iid) => getRadiantVersion(iid)).filter((x): x is ItemId => !!x);
      if (upgrades.length > 1) {
        // Several items could be upgraded: the player picks which.
        this.itemBench.splice(itemIndex, 1);
        this.offerChoice(upgrades, upgrades.length, (picked) => {
          const wearer = this.units.find((u) => u.uid === target.uid);
          if (!wearer) return;
          const at = wearer.items.findIndex((iid) => getRadiantVersion(iid) === picked);
          if (at >= 0) wearer.items = wearer.items.filter((_, i) => i !== at);
        });
        this.selectedItemIndex = null;
        audio.artifactAnvil();
        this.bridge?.onSelection(this.selectedUnitUid, false);
        this.syncHumanSummary();
        this.pushScenePlanning();
        this.emitHud(true);
        return;
      }
      const upIdx = target.items.findIndex((iid) => Boolean(getRadiantVersion(iid)));
      if (upIdx === -1) {
        this.showToast('업그레이드할 수 있는 완성 아이템을 장착하고 있지 않습니다.');
        return;
      }
      const baseId = target.items[upIdx];
      const radiantId = getRadiantVersion(baseId)!;
      const items = [...target.items];
      items.splice(upIdx, 1);
      this.units[idx] = { ...target, items };
      this.itemBench.splice(itemIndex, 1);
      this.itemBench.push(radiantId);
      this.selectedItemIndex = null;
      audio.artifactAnvil();
      this.showToast(`걸작 업그레이드: ${ITEMS[baseId].name} → ${ITEMS[radiantId].name} (장착 해제됨)`);
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.syncHumanSummary();
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }

    // Consumable: Reforger rerolls every item on the item bench into a different item of the same tier.
    if (itemId === REFORGER_ID) {
      if (this.itemBench.length <= 1) {
        this.showToast('재조합할 아이템이 없습니다.');
        return;
      }
      const compPool = COMPONENT_ITEM_IDS.filter((c) => c !== itemId);
      const fullPool = COMPLETED_ITEM_IDS.filter((c) => ITEMS[c] && !ITEMS[c].isEmblem && !ITEMS[c].isConsumable);
      const nextBench: ItemId[] = [];
      const replaced: string[] = [];
      for (let i = 0; i < this.itemBench.length; i++) {
        if (i === itemIndex) continue;
        const curId = this.itemBench[i];
        const it = ITEMS[curId];
        if (!it || it.isConsumable || it.isEmblem) {
          nextBench.push(curId);
          continue;
        }
        const pool = it.isComponent ? compPool.filter((c) => c !== curId) : fullPool.filter((c) => c !== curId);
        if (pool.length === 0) {
          nextBench.push(curId);
          continue;
        }
        const pick = pool[Math.floor(Math.random() * pool.length) % pool.length];
        nextBench.push(pick);
        replaced.push(`${it.name}→${ITEMS[pick].name}`);
      }
      this.itemBench = nextBench;
      this.selectedItemIndex = null;
      audio.equip();
      this.showToast(`재조합기: ${replaced.join(', ') || '재조합할 아이템 없음'}`);
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.syncHumanSummary();
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }

    // Consumable: Champion Duplicator / Lesser Duplicator create a 1-star copy on the bench.
    if (itemId === LESSER_DUPLICATOR_ID || itemId === CHAMPION_DUPLICATOR_ID || ENCORE_IDS.includes(itemId)) {
      const target = this.units[idx];
      const def = CHAMPIONS[target.champId];
      if (!def) return;
      if (ENCORE_IDS.includes(itemId) && !getUnitTraits(target).includes('Ionic Spark')) {
        this.showToast('Ionic Spark 챔피언에게만 사용할 수 있습니다.');
        return;
      }
      if ((itemId === LESSER_DUPLICATOR_ID || itemId === ENCORE_IDS[0]) && def.cost > 3) {
        this.showToast(`${ITEMS[itemId].name}: 3단계 이하 챔피언에게만 사용할 수 있습니다.`);
        return;
      }
      const free = findEmptyBenchSlot(this.units);
      if (free === -1) {
        this.showToast('대기석이 가득 찼습니다.');
        return;
      }
      this.units.push({
        uid: this.nextUid('u'),
        champId: target.champId,
        star: 1,
        location: 'bench',
        col: 0,
        row: 0,
        benchIndex: free,
        items: [],
      });
      this.itemBench.splice(itemIndex, 1);
      this.selectedItemIndex = null;
      audio.equip();
      this.showToast(`${ITEMS[itemId].name} 사용: ${def.name} 1성 복사본 생성`);
      this.runAutoMerges();
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.syncHumanSummary();
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }

    if (BIAS_SELECTOR_IDS.includes(itemId) || CHARMS[itemId]) {
      const target = this.units[idx];
      const slot = BIAS_SELECTOR_IDS.indexOf(itemId);
      const need = slot >= 0 ? 'HEARTSTEEL' : 'Ionic Spark';
      const name = CHAMPIONS[target.champId]?.name ?? '';
      // Only a real member can be a Bias: an emblem holder has no upgrade to unlock.
      if (!(slot >= 0 ? CHAMPIONS[target.champId]?.traits ?? [] : getUnitTraits(target)).includes(need)) {
        this.showToast(`${need} 챔피언에게만 사용할 수 있습니다.`);
        return;
      }
      if (slot >= 0) {
        if (this.bands.bias[1 - slot] === target.champId) {
          this.showToast(`${name}은(는) 이미 최애입니다. 다른 챔피언을 고르세요.`);
          return;
        }
        this.bands.bias[slot] = target.champId;
        this.showToast(`최애 선택: ${name}의 스킬이 강화됩니다`);
      } else {
        (this.bands.charms[target.champId] ??= []).push(itemId);
        this.showToast(`${name}에게 ${ITEMS[itemId].name} 사용`);
      }
      this.itemBench.splice(itemIndex, 1);
      this.selectedItemIndex = null;
      audio.equip();
      this.bridge?.onSelection(this.selectedUnitUid, false);
      this.emitHud(true);
      return;
    }

    if ((itemId === BEAST_SCROLL_ID || itemId === PRAYER_SCROLL_ID) && !getUnitTraits(this.units[idx]).includes('고풍')) {
      this.showToast('고풍 챔피언만 이 아이템을 장착할 수 있습니다.');
      return;
    }

    const res = equipItemOnUnit(this.units[idx], itemId);
    if (!res.consumed) {
      this.showToast('이 챔피언은 이미 아이템 3개를 장착했습니다.');
      return;
    }
    const before = this.units[idx];
    this.units[idx] = res.unit;
    this.equipInCombat(before, res.unit);
    this.itemBench.splice(itemIndex, 1);
    this.selectedItemIndex = null;
    audio.equip();
    if (res.crafted) {
      this.showToast(`아이템 완성: ${ITEMS[res.crafted].name}!`);
      if (this.augments.some((a) => a.id === 'DA_CraftedCrafting')) {
        this.freeRerolls += 2;
        this.showToast('정교한 공예: 완성 아이템 제작 → 무료 새로고침 +2');
      }
    } else {
      this.showToast(`${CHAMPIONS[res.unit.champId].name}에게 ${ITEMS[itemId].name} 장착`);
    }
    this.bridge?.onSelection(this.selectedUnitUid, false);
    this.bridge?.onEquipSuck?.(
      uid,
      (res.crafted ? ITEMS[res.crafted] : ITEMS[itemId])?.color ?? '#ffd966',
    );
    this.syncHumanSummary();
    this.pushScenePlanning();
    this.emitHud(true);
  }

  /**
   * An item put on a fighting champion works from that moment on. Whatever only happens when the
   * fight starts (opening shields, starting mana, Quicksilver's timer) waits for the next one.
   */
  private equipInCombat(before: OwnedUnit, after: OwnedUnit): void {
    const actor = this.phase === 'combat' && after.location === 'board' ? this.combatActors.find((a) => a.uid === after.uid) : undefined;
    if (!actor?.alive) return;
    const board = this.units.filter((u) => u.location === 'board');
    const make = (u: OwnedUnit): SimCombatActor =>
      this.spawnCombatActor(u, 'player', this.combatPlayerTraits, this.augments, board, this.level, this.playerHp);
    const was = make(before);
    const now = make(after);
    const added = [
      'maxHp', 'baseMaxHp', 'maxMana', 'adPct', 'apPct', 'asPct', 'baseArmor', 'baseMr', 'critChance', 'critMultiplier', 'baseLifesteal',
      'manaRegen', 'durability', 'dmgAmp', 'healShieldPower', 'trueDmgBonus', 'skillDurability',
    ] as const;
    const stats = actor as unknown as Record<string, number>;
    for (const key of added) stats[key] += (now as unknown as Record<string, number>)[key] - (was as unknown as Record<string, number>)[key];
    actor.hp = Math.min(actor.maxHp, actor.hp + Math.max(0, now.maxHp - was.maxHp));
    const flags = actor as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(now)) if (/^has[A-Z]/.test(key) && typeof value === 'boolean') flags[key] = value;
    actor.precision ||= now.precision;
    actor.ccImmune ||= now.ccImmune;
    actor.items = now.items;
    actor.traits = [...new Set([...actor.traits, ...now.traits])];
    this.refreshActorDerived(actor);
    this.bridge?.onSyncCombat(this.toCombatSnapshots());
  }

  public moveUnit(
    uid: string,
    dest: { location: 'board'; col: number; row: number } | { location: 'bench'; benchIndex: number },
  ): void {
    if (uid.startsWith('instrument_player_')) {
      if (dest.location === 'board' && !this.isFighting() && !this.units.some((u) => u.location === 'board' && u.col === dest.col && u.row === dest.row)) {
        const i = Number(uid.slice(-1));
        const other = this.bands.instruments.findIndex((h, n) => n !== i && h.col === dest.col && h.row === dest.row);
        if (other >= 0) this.bands.instruments[other] = this.bands.instruments[i];
        this.bands.instruments[i] = { col: dest.col, row: dest.row };
        audio.place();
      }
      this.pushScenePlanning();
      this.emitHud(true);
      return;
    }
    const unit = this.units.find((u) => u.uid === uid);
    if (!unit) return;
    if (this.isFighting() && (unit.location !== 'bench' || dest.location !== 'bench')) {
      if (unit.location === 'bench') this.showToast('전투 중에는 전장에 배치할 수 없습니다.');
      this.pushScenePlanning();
      return;
    }

    // Swapping a fielded champion with one on the bench also takes it off the board.
    const leaving = dest.location === 'bench'
      ? unit.location === 'board' ? unit : undefined
      : unit.location === 'bench' ? this.units.find((u) => u.location === 'board' && u.col === dest.col && u.row === dest.row) : undefined;
    if (leaving && this.isCommitted(leaving)) {
      this.pushScenePlanning();
      return;
    }
    if (dest.location === 'board') {
      if (this.isUnitLocked(unit)) {
        this.showToast(`이 유닛은 스테이지 ${unit.lockedUntil}부터 배치할 수 있습니다.`);
        this.pushScenePlanning();
        return;
      }
      const occupant = this.units.find(
        (u) => u.uid !== uid && u.location === 'board' && u.col === dest.col && u.row === dest.row,
      );
      // Dropping a champion on an instrument swaps the two.
      const prop = this.bands.instruments.findIndex((h) => h.col === dest.col && h.row === dest.row);
      if (prop >= 0 && unit.location === 'board') this.bands.instruments[prop] = { col: unit.col, row: unit.row };
      const boardCount = countTeamSlots(this.units.filter((u) => u.location === 'board'));
      const boardCap = this.boardCap(unit);
      const slotsAfter = boardCount + countTeamSlots([unit]) - (occupant ? countTeamSlots([occupant]) : 0);
      if (unit.location === 'bench' && slotsAfter > boardCap) {
        this.showToast('최대 팀 규모를 초과할 수 없습니다. 팀 규모를 늘리려면 XP를 구매하세요!');
        this.pushScenePlanning();
        return;
      }
      if (occupant) {
        if (unit.location === 'board') {
          occupant.col = unit.col;
          occupant.row = unit.row;
        } else {
          occupant.location = 'bench';
          occupant.benchIndex = unit.benchIndex;
        }
      }
      unit.location = 'board';
      unit.col = dest.col;
      unit.row = dest.row;
      unit.benchIndex = -1;
    } else {
      const occupant = this.units.find(
        (u) => u.uid !== uid && u.location === 'bench' && u.benchIndex === dest.benchIndex,
      );
      if (occupant) {
        if (unit.location === 'bench') {
          occupant.benchIndex = unit.benchIndex;
        } else {
          occupant.location = 'board';
          occupant.col = unit.col;
          occupant.row = unit.row;
        }
      }
      unit.location = 'bench';
      unit.benchIndex = dest.benchIndex;
    }

    audio.place();
    this.syncHumanSummary();
    this.pushScenePlanning();
    this.emitHud(true);
  }

  public toggleSelectedUnitLocation(): void {
    if (this.isFighting()) return;
    const unit = this.hotkeyUnit();
    if (!unit) return;
    if (unit.location === 'board') {
      const b = findEmptyBenchSlot(this.units);
      if (b === -1) {
        this.showToast('대기석이 가득 찼습니다.');
        return;
      }
      this.moveUnit(unit.uid, { location: 'bench', benchIndex: b });
    } else {
      const slot = findBestBoardSlot(this.units, unit.champId);
      if (!slot) {
        this.showToast('빈 전장 타일이 없습니다.');
        return;
      }
      this.moveUnit(unit.uid, { location: 'board', col: slot.col, row: slot.row });
    }
  }

  /** The board is out of reach while its fight is on screen; every other moment it can be changed. */
  private isFighting(): boolean {
    return this.phase === 'combat' || this.phase === 'resolution';
  }

  public getUnitSellInfo(uid: string): { name: string; sellValue: number } | null {
    const unit = this.units.find((u) => u.uid === uid);
    if (!unit) return null;
    if (this.isFighting() && unit.location !== 'bench') return null;
    const def = CHAMPIONS[unit.champId];
    return {
      name: def?.name ?? unit.champId,
      sellValue: getUnitSellValue(unit),
    };
  }

  /** One Comp Only: whoever fought a player combat can neither be benched nor sold. */
  private isCommitted(unit: OwnedUnit): boolean {
    if (!this.hasAugment('DA_NoScoutNoPivot') || !this.quest.lockedIn.has(unit.uid)) return false;
    this.showToast('단일 조합 사수: 전투에 참여한 챔피언은 대기석에 놓거나 판매할 수 없습니다.');
    return true;
  }

  public sellUnitByUid(uid: string): void {
    const idx = this.units.findIndex((u) => u.uid === uid);
    if (idx === -1) return;
    const unit = this.units[idx];
    if (this.isFighting() && unit.location !== 'bench') {
      this.showToast('전투 중에는 대기석 챔피언만 판매할 수 있습니다.');
      return;
    }
    if (this.isCommitted(unit)) return;
    const value = getUnitSellValue(unit);
    this.gold += value;
    this.recordAction('챔피언 판매');
    const salvage = this.hasAugment('DA_SalvageBin') || this.hasAugment('DA_SalvageBinPlus');
    const returned = unit.items.flatMap((id) => {
      const it = ITEMS[id];
      return salvage && it?.recipe && !it.isComponent && !it.isEmblem && !it.isRadiant && !id.startsWith('DA_Tacticians') ? [...it.recipe] : [id];
    });
    for (const it of returned) {
      if (this.itemBench.length < this.maxItemBench) this.itemBench.push(it);
    }
    this.units.splice(idx, 1);
    if (this.selectedUnitUid === uid) this.selectedUnitUid = null;
    audio.sell();
    this.showToast(`${CHAMPIONS[unit.champId].name} 판매 (+${value}G)`);
    this.bridge?.onSelection(this.selectedUnitUid, this.selectedItemIndex !== null);
    this.syncHumanSummary();
    this.pushScenePlanning();
    this.emitHud(true);
  }

  public sellSelectedUnit(): void {
    const unit = this.hotkeyUnit();
    if (unit) this.sellUnitByUid(unit.uid);
  }

  public pickupOrb(orbId: string): void {
    const orb = this.lootOrbs.find((o) => o.id === orbId && !o.collected);
    if (!orb) return;
    const [benched, gold] = [this.itemBench.length, this.gold];
    this.collectOrbLoot(orb);
    audio.orbPickup();
    this.bridge?.onOrbOpen?.(orbId, this.itemBench.slice(benched), Math.max(0, this.gold - gold));
    this.runAutoMerges();
    this.syncHumanSummary();
    this.bridge?.onSyncOrbs(this.lootOrbs);
    this.pushScenePlanning();
    this.emitHud(true);
  }

  public chooseAugment(augId: string): void {
    if (this.screen !== 'playing' || this.phase !== 'augment') return;
    const aug = this.augmentChoices.find((a) => a.id === augId);
    if (!aug) return;
    this.augments.push(aug);
    this.augmentChoices = [];
    audio.levelUp();

    const e = aug.effects;
    if (e.gold) this.gold += e.gold;
    if (e.playerHp) this.playerHp = Math.min(100, this.playerHp + e.playerHp);
    if (e.xp) {
      const prevLv = this.level;
      const next = applyXpGain(this.level, this.xp, e.xp, this.xpDiscount(), this.levelCap());
      this.level = next.level;
      this.xp = next.xp;
      this.handleLevelUp(prevLv, this.level);
    }
    if (e.freeRolls) {
      this.freeRerolls += e.freeRolls;
    }
    if (e.rerolls) {
      this.gold += e.rerolls * 2;
    }
    if (e.completedItems) {
      for (let i = 0; i < e.completedItems; i++) {
        if (this.itemBench.length < this.maxItemBench && COMPLETED_ITEM_IDS.length > 0) {
          this.itemBench.push(COMPLETED_ITEM_IDS[Math.floor(Math.random() * COMPLETED_ITEM_IDS.length)]);
        }
      }
    }
    if (e.components) {
      for (let i = 0; i < e.components; i++) {
        if (this.itemBench.length < this.maxItemBench && COMPONENT_ITEM_IDS.length > 0) {
          this.grantItemToBench(COMPONENT_ITEM_IDS[Math.floor(Math.random() * COMPONENT_ITEM_IDS.length)]);
        }
      }
    }
    // Real Set 19 Radiant / Artifact rewards parsed from the augment wording.
    const rewardParts: string[] = [];
    if (e.gamble) {
      const heads = Math.random() < 0.5;
      if (heads) {
        this.grantItemToBench(RADIANT_LUCKY_CHEST_ID);
        rewardParts.push('앞면! 찬란한 행운의 아이템 상자');
      } else {
        this.openCompletedAnvil(2);
        rewardParts.push('뒷면! 완성 아이템 모루 2개');
      }
      audio.chestOpen();
    }
    if (e.radiantItems) {
      const got = this.grantRandomRadiant(e.radiantItems);
      rewardParts.push(`찬란한 아이템: ${got.join(', ')}`);
      audio.chestOpen();
    }
    if (e.radiantChoice) {
      this.offerChoice(RADIANT_ITEM_IDS.filter((id) => id !== 'DA_ThiefsGlovesRadiant'), 5);
      rewardParts.push('찬란한 아이템 5개 중 하나 선택');
      audio.chestOpen();
    }
    if (e.artifacts) {
      const got = this.grantRandomArtifact(ARTIFACT_ANVIL_POOL);
      for (let i = 1; i < e.artifacts; i++) got.push(...this.grantRandomArtifact(ARTIFACT_ANVIL_POOL));
      rewardParts.push(`유물 아이템: ${got.join(', ')}`);
      audio.artifactAnvil();
    }
    if (e.artifactAnvils) {
      const nested = aug.id.startsWith('DA_NestingAnvils') ? (aug.id.includes('Plus') ? 8 : 6) : 0;
      for (let i = 0; i < e.artifactAnvils; i++) {
        this.offerChoice(
          ARTIFACT_ANVIL_POOL,
          4,
          nested ? () => this.openComponentAnvil(() => (this.gold += nested)) : undefined,
        );
      }
      rewardParts.push('유물 모루');
      audio.artifactAnvil();
    }
    if (e.artifactChoice) {
      const pool = aug.id.startsWith('DA_AllThatShimmers') ? GOLD_ARTIFACT_POOL : ARTIFACT_ANVIL_POOL;
      this.offerChoice(pool);
      rewardParts.push('유물 중 하나 선택');
      audio.artifactAnvil();
    }
    if (rewardParts.length > 0) {
      this.showToast(`${aug.name}: ${rewardParts.join(' · ')}`);
    }
    const hasNamedRemover = (e.grantItems ?? []).some(
      (g) => g.itemId === MAGNETIC_REMOVER_ID || g.itemId === GOLDEN_REMOVER_ID || g.itemId === ITEM_REMOVER_EXTRA_ID,
    );
    if (e.removers && !hasNamedRemover) {
      for (let i = 0; i < e.removers; i++) this.grantItemToBench(MAGNETIC_REMOVER_ID);
    }
    if (e.grantItems) {
      for (const grant of e.grantItems) {
        for (let i = 0; i < grant.count; i++) this.grantItemToBench(grant.itemId);
      }
    }
    if (e.randomEmblems) {
      const pool = EMBLEM_ITEM_IDS.filter((id) => ITEMS[id]);
      for (let i = 0; i < e.randomEmblems && pool.length > 0; i++) {
        const pick = pool[Math.floor(Math.random() * pool.length) % pool.length];
        this.grantItemToBench(pick);
      }
    }
    if (e.grantChamps) {
      for (const champId of e.grantChamps) {
        if (CHAMPIONS[champId]) this.addUnitToRoster(champId, e.grantStars?.[champId] ?? 1);
      }
    }

    // Set 19 special augment rewards whose wording is conditional or delayed.
    const grantParts: string[] = [];
    if (aug.id === 'DA_ThreeFourTime' || aug.id === 'DA_FourFourTime') {
      this.delayedChampGrants.push({
        roundsLeft: 4,
        cost: aug.id === 'DA_ThreeFourTime' ? 3 : 4,
        count: 1,
        label: aug.name,
      });
    }
    if (aug.id === 'DA_ChampDelivery' || aug.id === 'DA_ChampDeliveryPlus' || aug.id === 'DA_ChampDeliveryPlusPlus') {
      const cost = aug.id === 'DA_ChampDelivery' ? 2 : aug.id === 'DA_ChampDeliveryPlus' ? 3 : 4;
      const got = this.grantChampionOfCost(cost, 3);
      this.delayedChampGrants.push({ roundsLeft: 6, cost, count: 3, label: aug.name });
      grantParts.push(`챔피언 ${got.join(', ')}`);
    }
    if (aug.id === 'DA_CaretakersAlly') {
      const pool = this.openChampions().filter((id) => CHAMPIONS[id]?.cost === 2);
      const id = this.pickRandom(pool, Math.random) ?? null;
      this.caretakersAllyChampId = id;
      if (id) {
        this.addUnitToRoster(id);
        grantParts.push(CHAMPIONS[id].name);
      }
    }
    if (aug.id === 'DA_WorththeWait' || aug.id === 'DA_WorththeWaitII') {
      const cost = aug.id === 'DA_WorththeWait' ? 1 : 2;
      const pool = this.openChampions().filter((id) => CHAMPIONS[id]?.cost === cost);
      const id = this.pickRandom(pool, Math.random) ?? null;
      if (id) {
        this.worthTheWaitId = id;
        const initialCopies = aug.id === 'DA_WorththeWait' ? 1 : 2;
        this.worthTheWaitCopies = 1;
        for (let i = 0; i < initialCopies; i++) this.addUnitToRoster(id);
        grantParts.push(`${CHAMPIONS[id].name}${initialCopies > 1 ? ` ×${initialCopies}` : ''}`);
      }
    }
    if (aug.id === 'DA_OneTwosThree') {
      const got = [
        ...this.grantChampionOfCost(1, 2),
        ...this.grantChampionOfCost(2, 2),
        ...this.grantChampionOfCost(3, 1),
      ];
      grantParts.push(got.join(', '));
    }
    if (aug.id === 'DA_MissedConnections') {
      const distinct = this.openChampions().filter((cid) => CHAMPIONS[cid]?.cost === 1);
      for (const cid of distinct) if (!this.addUnitToRoster(cid)) this.gold += 1;
      grantParts.push(`1단계 복사본 ${distinct.length}명`);
    }
    if (aug.id === 'DA_BuildABud') {
      const id = this.pickRandom(
        this.openChampions().filter((cid) => CHAMPIONS[cid]?.cost === 1),
        Math.random,
      );
      if (id) {
        this.addUnitToRoster(id, 3);
        grantParts.push(`${CHAMPIONS[id].name} 3성`);
      }
    }
    if (aug.id === 'DA_CognitiveOverload') {
      const got = [
        ...this.grantChampionOfCost(1, 1, 2),
        ...this.grantChampionOfCost(2, 1),
        ...this.grantChampionOfCost(3, 2),
      ];
      grantParts.push(got.join(', '));
    }
    if (aug.id === 'DA_GoodFOURtune') {
      const pool = this.openChampions().filter((cid) => CHAMPIONS[cid]?.cost === 4).sort(() => Math.random() - 0.5);
      this.shop = pool.slice(0, 5).map((champId, slotIndex) => ({ slotIndex, champId, purchased: false, star: 2 as const }));
      grantParts.push('2성 4단계 챔피언 상점: 하나만 구매할 수 있습니다');
    }
    if (aug.id === 'DA_FutureFocused') {
      this.playerHp = Math.max(1, this.playerHp - 20);
    }
    if (aug.id === 'DA_CarveAPath') {
      this.carvePhysicalDealt = 0;
      this.carveExtraGiven = false;
      grantParts.push('B.F. 대검 +1');
    }
    if (aug.id === 'DA_ClutteredMind') {
      grantParts.push(...this.grantChampionOfCost(1, 4));
    }
    if (aug.id === 'DA_FeelingLucky' || aug.id === 'DA_FeelingLuckyPlus') {
      const extra = aug.id === 'DA_FeelingLucky' ? 4 : 6;
      if (Math.random() < 0.5) {
        this.gold += extra;
        grantParts.push(`앞면! +${extra}G`);
      } else {
        grantParts.push('뒷면');
      }
      audio.chestOpen();
    }
    if (aug.id === 'DA_ExpectedUnexpectedness') {
      this.grantDiceReward(3, aug.name);
      this.diceStagePending = 2;
    }
    if (aug.id === 'DA_MagicRoll') this.grantDiceReward(3, aug.name);
    if (aug.id === 'DA_SlightlyMagicRoll') this.grantDiceReward(1, aug.name);
    if (aug.id === 'DA_CallToChaos') {
      const roll = Math.floor(Math.random() * 3);
      if (roll === 0) {
        this.gold += 15;
        grantParts.push('+15G');
      } else if (roll === 1) {
        grantParts.push(...this.grantRandomCompleted(1));
      } else {
        const id = this.pickRandom(
          this.openChampions().filter((cid) => CHAMPIONS[cid]?.cost === 4),
          Math.random,
        );
        if (id) {
          this.addUnitToRoster(id, 2);
          grantParts.push(`${CHAMPIONS[id].name} 2성`);
        }
      }
    }
    if (aug.id === 'DA_BoosterBox') {
      this.boosterBoxPending = 2;
      grantParts.push(...this.openPack('box0'));
    }
    if (aug.id === 'DA_BoosterPack' || aug.id === 'DA_BoosterPackPlus' || aug.id === 'DA_BoosterPackPlusPlus') {
      grantParts.push(...this.openPack(aug.id));
    }
    if (aug.id === 'DA_BuriedTreasuresIII') this.buriedPending = 6;
    if (aug.id === 'DA_ConstructACompanion' || aug.id === 'DA_ForgeAFriend') {
      this.nextOneCostThreeStar = true;
    }
    if (/^DA_(SilverDestiny|GoldDestiny|PrismaticDestiny|BlindBox)/.test(aug.id)) {
      const tier: AugmentTier = aug.id.startsWith('DA_Silver') ? 'silver' : /^DA_(Prismatic|BlindBoxII)/.test(aug.id) ? 'prismatic' : 'gold';
      const name = this.grantRandomAugmentOfTier(tier);
      if (name) grantParts.push(`무작위 증강: ${name}`);
    }
    this.applyPickReward(aug, grantParts);
    if (aug.id === 'DA_AugmentedPower') this.augmentTierUp = true;
    if (aug.id === 'DA_AdvancedLoan' || aug.id === 'DA_AdvancedLoanPlus') this.augmentTierDown = true;
    if (aug.id === 'DA_BacklineBlueprint' || aug.id === 'DA_FrontlineFoundation' || aug.id === 'DA_StarOfTheShow') {
      const wantTank = aug.id === 'DA_FrontlineFoundation';
      const cost = aug.id === 'DA_BacklineBlueprint' ? 3 : 1;
      const pool = this.openChampions().filter((cid) => {
        const c = CHAMPIONS[cid];
        if (!c || c.cost !== cost) return false;
        const tanky = c.range <= 1 && ['knight', 'paladin', 'beast', 'golem'].includes(c.archetype);
        return wantTank ? tanky : !tanky;
      });
      const fallbackPool = this.openChampions().filter((cid) => CHAMPIONS[cid]?.cost === cost);
      const id = this.pickRandom(pool.length > 0 ? pool : fallbackPool, Math.random) ?? null;
      if (id) {
        const star: 1 | 2 = aug.id === 'DA_BacklineBlueprint' ? 1 : 2;
        this.addUnitToRoster(id, star);
        grantParts.push(`${CHAMPIONS[id].name}${star === 2 ? ' 2성' : ''}`);
        let emblemTrait: string | undefined;
        if (aug.id === 'DA_StarOfTheShow') {
          emblemTrait = CHAMPIONS[id].traits[0];
          this.starOfShowChampId = id;
          this.starOfShowGranted = false;
        } else {
          const classTraits = CHAMPIONS[id].traits.filter((t) =>
            ['경호대', '전쟁기계', '프론트맨', '비전 마법사', '신동', '앙코르', '학살자', '무법자', '재주꾼', '신속타격대', '안무가'].includes(t),
          );
          emblemTrait = classTraits[0] ?? CHAMPIONS[id].traits[0];
        }
        const emblemId = EMBLEM_ITEM_IDS.find((eid) => ITEMS[eid]?.grantedTrait === emblemTrait);
        if (emblemId) {
          this.grantItemToBench(emblemId);
          grantParts.push(ITEMS[emblemId].name);
        }
      }
    }
    if (aug.id === 'DA_BirthdayReunion' || aug.id === 'DA_KickStart') {
      grantParts.push(...this.grantChampionOfCost(2, 1, 2));
    }
    if (grantParts.length > 0) this.showToast(`${aug.name}: ${grantParts.join(' · ')}`);
    this.runAutoMerges();

    this.maybeStartQuestAugment(aug);

    this.phase = 'planning';
    this.showToast(`증강 선택: ${aug.name}`);
    this.syncHumanSummary();
    this.pushSceneAll();
    this.emitHud(true);
  }

  // Prismatic trait quest augments (Set 19 Prismatic Tour): immediate grants + a tracked quest
  // whose completion plays a quest-complete banner, VFX pillar burst and reward items.
  private maybeStartQuestAugment(aug: AugmentDef): void {
    const QUEST_DEFS: Record<string, { trait: TraitId; goal: number; unit: string; desc: string }> = {
      DA_19_HeartsteelPrismaticTour: {
        trait: 'HEARTSTEEL',
        goal: 100,
        unit: '%',
        desc: 'HEARTSTEEL을 활성화한 상태에서 HEARTSTEEL 아군으로 피해를 입히고, 피해를 막고 체력을 회복하세요!',
      },
      DA_19_HeartsteelPrismaticTourPlus: {
        trait: 'HEARTSTEEL',
        goal: 100,
        unit: '%',
        desc: 'HEARTSTEEL을 활성화한 상태에서 HEARTSTEEL 아군으로 피해를 입히고, 피해를 막고 체력을 회복하세요!',
      },
      DA_19_IonicSparkPrismaticTour: {
        trait: 'Ionic Spark',
        goal: 11,
        unit: '사인',
        desc: 'Ionic Spark를 활성화하고 10라운드 동안 앨범 사인을 수집하세요!',
      },
      DA_19_IonicSparkPrismaticTourPlus: {
        trait: 'Ionic Spark',
        goal: 11,
        unit: '사인',
        desc: 'Ionic Spark를 활성화하고 10라운드 동안 앨범 사인을 수집하세요!',
      },
      DA_19_KDAPrismaticTour: {
        trait: 'K/DA',
        goal: 21,
        unit: '별 레벨 합',
        desc: 'K/DA 챔피언 별 레벨 총합 21 달성!',
      },
      DA_19_KDAPrismaticTourPlus: {
        trait: 'K/DA',
        goal: 21,
        unit: '별 레벨 합',
        desc: 'K/DA 챔피언 별 레벨 총합 21 달성!',
      },
      DA_19_PentakillPrismaticTour: {
        trait: '펜타킬',
        goal: 56,
        unit: '처치',
        desc: '펜타킬이 활성화된 상태에서 10레벨에 도달하세요!',
      },
      DA_19_PentakillPrismaticTourPlus: {
        trait: '펜타킬',
        goal: 56,
        unit: '처치',
        desc: '펜타킬이 활성화된 상태에서 10레벨에 도달하세요!',
      },
      DA_19_TrueDamagePrismaticTour: {
        trait: 'True Damage',
        goal: 5,
        unit: '승패 교차',
        desc: 'True Damage가 활성화된 상태에서 승리와 패배를 올바른 순서로 달성하세요!',
      },
      DA_19_TrueDamagePrismaticTourPlus: {
        trait: 'True Damage',
        goal: 5,
        unit: '승패 교차',
        desc: 'True Damage가 활성화된 상태에서 승리와 패배를 올바른 순서로 달성하세요!',
      },
    };
    const def = QUEST_DEFS[aug.id];
    if (!def) return;
    // Use the exact in-game quest goal sentence (the paragraph after the reward line in the augment text).
    const rawDesc = aug.desc ?? '';
    const exactGoal = rawDesc.includes('\n\n') ? rawDesc.split('\n\n').slice(1).join('\n\n').trim() : '';
    const quest: AugmentQuest = {
      id: `quest_${this.quests.length + 1}`,
      augmentId: aug.id,
      augmentName: aug.name,
      trait: def.trait,
      traitName: TRAITS[def.trait]?.name ?? def.trait,
      desc: exactGoal || def.desc,
      progress: 0,
      goal: def.goal,
      unit: def.unit,
      done: false,
    };
    if (def.trait === 'True Damage') {
      quest.sequence = TRUE_DAMAGE_SEQUENCES[Math.floor(Math.random() * TRUE_DAMAGE_SEQUENCES.length)];
      quest.goal = quest.sequence.length;
      quest.desc = `(5) True Damage 활성화 후 순서대로: ${[...quest.sequence].map((x) => (x === 'W' ? '승' : '패')).join(' → ')}`;
    }
    this.quests.push(quest);

    // Immediate gold / items / rolls are already granted by chooseAugment via parsed real augment effects.
    // Only trait-champion grants written as "X 챔피언 N명" are handled here.
    const desc = aug.desc;
    const traitPicks = desc.match(/(K\/DA|펜타킬|HEARTSTEEL|True Damage|Ionic Spark)\s*챔피언\s*(\d+)\s*명/);
    if (traitPicks) {
      const traitKey = traitPicks[1] as TraitId;
      const want = Math.min(5, Number(traitPicks[2]) || 3);
      const pool = this.openChampions().filter((id) => CHAMPIONS[id].traits.includes(traitKey));
      for (let i = 0; i < want && pool.length > 0; i++) {
        const id = pool[Math.floor(Math.random() * pool.length)];
        if (this.addUnitToRoster(id)) {
          const idx = pool.indexOf(id);
          if (idx >= 0) pool.splice(idx, 1);
        }
      }
    }
    this.runAutoMerges();
    this.updateQuestProgress();
    this.showToast(`프리즘 퀘스트 시작: ${quest.traitName} — ${quest.desc}`);
  }

  /** The HEARTSTEEL quest only counts while seven are fielded. */
  private countsForHeartsteel(a: SimCombatActor): boolean {
    return a.team === 'player' && a.traits.includes('HEARTSTEEL') && this.traitCount('player', 'HEARTSTEEL') >= 7
      && this.quests.some((q) => !q.done && q.trait === 'HEARTSTEEL');
  }

  private completeQuest(q: AugmentQuest): void {
    if (q.done) return;
    q.done = true;
    q.progress = q.goal;
    // The reward is the prismatic tier itself.
    if (q.trait === 'True Damage') this.record.prismatic = true;
    if (!this.bands.prismatic.includes(q.trait)) this.bands.prismatic.push(q.trait);
    audio.questComplete();
    this.bridge?.onVfx({
      kind: 'quest',
      fromX: 0,
      fromZ: 4.2,
      toX: 0,
      toZ: 4.2,
      color: '#ffe066',
      text: '프리즘 퀘스트 완료!',
      isCrit: true,
    });
    this.showBanner(
      '프리즘 퀘스트 완료!',
      {
        'K/DA': 'K/DA 멤버가 전투 중 차례로 4성으로 승천합니다',
        펜타킬: '(7) 펜타킬: 모시핏이 매초 적을 공격하고 멤버를 치유합니다',
        HEARTSTEEL: 'HEARTSTEEL 컴백! 전투마다 트럭을 타고 등장합니다',
        'Ionic Spark': '(10) Ionic Spark: 팬들이 무대로 난입합니다',
        'True Damage': '추가 고정 피해 99% · A면 KNOW MY NAME · B면 GIANTS',
      }[q.trait as string] ?? `${q.traitName} 프리즘 단계`,
      'gold',
      3.4,
    );
    this.hudDirty = true;
  }

  private updateQuestProgress(): void {
    if (this.quests.length === 0) return;
    for (const q of this.quests) {
      if (q.done) continue;
      const b = this.bands;
      if (q.trait === 'K/DA') {
        q.progress = Math.min(q.goal, getKdaStarTotal(this.units.filter((u) => u.location === 'board')));
      } else if (q.trait === 'Ionic Spark') {
        // Ten signatures, then ten members on the board.
        const fielded = new Set(this.units.filter((u) => u.location === 'board' && getUnitTraits(u).includes('Ionic Spark')).map((u) => u.champId)).size;
        q.progress = Math.min(10, b.signed.length) + (b.signed.length >= 10 && fielded >= 10 ? 1 : 0);
        q.desc = b.signed.length >= 10
          ? 'Ionic Spark 챔피언 10명을 배치하세요!'
          : '(7) 활성화 후 2성 Ionic Spark 챔피언을 별 모양 칸에 세우고 전투를 시작해 사인 10개를 모으세요!';
      } else if (q.trait === '펜타킬') {
        q.progress = Math.min(55, b.lightKills) + (this.level >= 10 ? 1 : 0);
        q.desc = b.lightbringer
          ? `(7) 활성화 상태에서 빛의 인도자 ${CHAMPIONS[b.lightbringer]?.name ?? ''} 처치 ${Math.min(55, b.lightKills)}/55 · 레벨 ${Math.min(10, this.level)}/10`
          : '(7) 활성화 상태에서 펜타킬 챔피언 한 명이 한 전투에 적 5명을 처치하면 빛의 인도자가 됩니다!';
      } else if (q.trait === 'HEARTSTEEL') {
        const share = (k: keyof typeof HEARTSTEEL_QUEST) => Math.min(1, b.heartsteel[k] / HEARTSTEEL_QUEST[k]);
        const part = (label: string, k: keyof typeof HEARTSTEEL_QUEST) =>
          `${label} ${(Math.min(b.heartsteel[k], HEARTSTEEL_QUEST[k]) / 1000).toFixed(1)}/${HEARTSTEEL_QUEST[k] / 1000}k`;
        q.progress = Math.floor(25 * (share('physical') + share('magic') + share('mitigated') + share('healed')));
        q.desc = `(7) 활성화 시: ${part('물리 피해', 'physical')} · ${part('마법 피해', 'magic')} · ${part('피해 감소', 'mitigated')} · ${part('회복', 'healed')}`;
      }
      // True Damage is followed in settleRecord, which only sees player combats.
      if (!q.done && q.progress >= q.goal) this.completeQuest(q);
    }
    this.hudDirty = true;
  }

  public scoutPlayer(id: string | null): void {
    const target = id ? this.players.find((p) => p.id === id && !p.isHuman) : undefined;
    this.unwatchSideFights();
    this.scoutingId = target?.id ?? null;
    // Own loot stays on the own board.
    this.stageBridge?.onSyncOrbs(this.watchingOther() ? [] : this.lootOrbs);
    if (!this.watchingOther()) {
      // Back home, or looking at the current opponent, who is on the own board.
      if (this.isFighting()) {
        this.pushScenePlanning();
        this.bridge?.onSyncCombat(this.toCombatSnapshots());
        this.pushBoardStage();
      } else {
        this.pushScenePlanning();
      }
    } else if (target && !this.watchSideFight(target.id)) {
      // No fight to show: their board as they have placed it.
      this.stageBridge?.onSyncPlanning(target.boardUnits, []);
      this.stageBridge?.onBoardStage?.({ count: null, beach: [], spark: { player: false, enemy: false }, fansign: null, mosh: null, gold: false, beast: false, paint: [], kda: false });
    }
    if (target) this.showToast(`${target.name}의 전장을 정찰 중 (Space: 복귀)`);
    this.emitHud(true);
  }

  /** Looking at a board that is not the one the own fight is on. */
  private watchingOther(): boolean {
    return Boolean(this.scoutingId) && !(this.isFighting() && this.scoutingId === this.currentEnemyId);
  }

  private unwatchSideFights(): void {
    for (const f of this.sideFights) f.sim.bridge = null;
  }

  /** Draws the fight `id` is in from here on. The one who fights from the top is turned round to stand at the bottom. */
  private watchSideFight(id: string): boolean {
    const stage = this.stageBridge;
    const fight = this.isFighting() ? this.sideFights.find((f) => f.aId === id || f.bId === id) : undefined;
    if (!stage || !fight) return false;
    const turned = fight.bId === id;
    const view = (units: CombatUnitSnapshot[]): CombatUnitSnapshot[] =>
      turned ? units.map((u) => ({ ...u, x: -u.x, z: -u.z, facing: u.facing + Math.PI, team: u.team === 'player' ? 'enemy' : 'player' })) : units;
    fight.sim.bridge = new Proxy(stage, {
      get: (target, key) => {
        if (key === 'onSyncCombat') return (units: CombatUnitSnapshot[]) => target.onSyncCombat(view(units));
        if (key === 'onVfx') return (ev: CombatEventVfx) => target.onVfx(turned ? { ...ev, fromX: -ev.fromX, fromZ: -ev.fromZ, toX: -ev.toX, toZ: -ev.toZ } : ev);
        if (key === 'onSwing' || key === 'onCast' || key === 'onCastInterrupted' || key === 'onFlash' || key === 'onRemoveUnit') {
          const call = Reflect.get(target, key) as (...args: unknown[]) => void;
          return (...args: unknown[]) => call.apply(target, args);
        }
        return () => undefined;
      },
    });
    stage.onSyncPlanning([], []);
    stage.onSyncCombat(view(fight.sim.toCombatSnapshots()));
    return true;
  }

  /** Pairs the other players and starts their fights. Rooms keep the shared formula, so every client agrees. */
  private startSideFights(): void {
    this.sideFights = [];
    if (this.isSideFight || this.mpRoomCode || this.isLiveRoom) return;
    const pool = this.players.filter((p) => !p.isHuman && !p.eliminated && p.id !== this.currentEnemyId && p.boardUnits.length > 0);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    for (let i = 0; i + 1 < pool.length; i += 2) {
      const [a, b] = [pool[i], pool[i + 1]];
      const sim = new TftGameEngine(() => undefined);
      sim.isSideFight = true;
      sim.emitHud = () => undefined;
      sim.screen = 'playing';
      sim.phase = 'planning';
      sim.scheduleIndex = this.scheduleIndex;
      sim.encounter = this.encounter;
      sim.matchSeed = this.matchSeed;
      sim.augmentTiers = [...this.augmentTiers];
      sim.augments = this.botAugments(a.id);
      sim.level = a.level;
      sim.playerHp = a.hp;
      sim.players = this.players.map((p) => ({ ...p, isHuman: p.id === a.id, boardUnits: p.boardUnits.map((u) => ({ ...u, items: [...u.items] })) }));
      sim.units = a.boardUnits.map((u) => ({
        ...u, uid: `s_${a.id}_${u.uid}`, location: 'board', items: [...u.items],
        col: 6 - Math.max(0, Math.min(6, u.col)), row: Math.max(4, Math.min(7, 7 - u.row)),
      }));
      sim.currentEnemyId = b.id;
      sim.currentEnemyName = b.name;
      sim.currentEnemyUnits = b.boardUnits.map((u) => ({ ...u, uid: `s_${b.id}_${u.uid}`, items: [...u.items] }));
      audio.silently(() => sim.startCombat());
      if ((sim.phase as RoundPhase) === 'combat') this.sideFights.push({ aId: a.id, bId: b.id, sim });
    }
    this.syncBodyState();
  }

  private tickSideFights(dt: number): void {
    for (const f of this.sideFights) if (!f.sim.sideResult) audio.silently(() => f.sim.tick(dt));
  }

  /** How a side fight ends, playing whatever is left of it at once. */
  private settleSideFight(fight: SideFight): { aWon: boolean; survivors: number } {
    fight.sim.bridge = null;
    audio.silently(() => {
      for (let i = 0; !fight.sim.sideResult && i < 4000; i++) fight.sim.tick(0.05);
    });
    return fight.sim.sideResult ?? { aWon: false, survivors: 1 };
  }

  public startCombat(): void {
    if (this.screen !== 'playing' || this.phase !== 'planning') return;
    const schedEntry = ROUND_SCHEDULE[this.scheduleIndex];
    // Opening round (1-1) and carousel rounds never start a player combat.
    if (!schedEntry || schedEntry.type === 'opening' || schedEntry.type === 'carousel') return;
    this.scoutingId = null;

    // Auto-deploy bench units if board has free slots and player hasn't placed them
    let boardCount = this.units.filter((u) => u.location === 'board').length;
    if (boardCount === 0) {
      const bench = this.units.filter((u) => u.location === 'bench');
      for (const u of bench) {
        if (this.isUnitLocked(u)) continue;
        if (boardCount + countTeamSlots([u]) > this.boardCap(u)) continue;
        const slot = findBestBoardSlot(this.units, u.champId);
        if (!slot) break;
        u.location = 'board';
        u.col = slot.col;
        u.row = slot.row;
        u.benchIndex = -1;
        boardCount += countTeamSlots([u]);
      }
    }

    const pBoard = this.units.filter((u) => u.location === 'board');
    const pTraits = computeActiveTraits(pBoard);
    const eTraits = computeActiveTraits(this.currentEnemyUnits);
    this.combatPlayerTraits = pTraits;
    this.combatEnemyTraits = eTraits;
    this.pveSlain = 0;
    this.pveDropped = 0;
    this.teamDiscoCasts = { player: 0, enemy: 0 };
    this.teamExecutions = { player: 0, enemy: 0 };
    this.teamCollabHits = { player: 0, enemy: 0 };

    const stage = ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1;
    const playerLevelCtx = this.level;
    const enemyLevelCtx = Math.max(1, stage + 1);
    this.enemyAugments = this.botAugments(this.currentEnemyId);
    this.combatActors = [
      ...pBoard.map((u) =>
        this.spawnCombatActor(u, 'player', pTraits, this.augments, pBoard, playerLevelCtx, this.playerHp),
      ),
      ...this.currentEnemyUnits.map((u) =>
        this.spawnCombatActor(u, 'enemy', eTraits, this.enemyAugments, this.currentEnemyUnits, enemyLevelCtx, 100),
      ),
    ];

    // K/DA sings when the fight starts and once more 8 seconds in.
    this.kdaStars = { player: 0, enemy: 0 };
    this.kdaBurn = { player: 0, enemy: 0 };
    for (const team of ['player', 'enemy'] as const) {
      const traits = team === 'player' ? pTraits : eTraits;
      const kdaActive = (traits.find((t) => t.id === 'K/DA')?.count ?? 0) >= 3;
      if (!kdaActive) continue;
      const allies = this.combatActors.filter((a) => a.team === team);
      const kdaMembers = allies.filter((a) => a.traits.includes('K/DA'));
      if (kdaMembers.length === 0) continue;
      const starSum = team === 'player'
        ? getKdaStarTotal(pBoard)
        : getKdaStarTotal(this.currentEnemyUnits);
      this.kdaStars[team] = starSum;
      this.singKda(team, true);
    }
    // Boy Band (Rakan 7-cost): spawn 2 clones (50% max HP, 30% damage, copied items).
    const rakanBases = this.combatActors.filter((a) => a.champId === 'DA_Rakan19' && !a.isClone);
    for (const rakan of rakanBases) {
      const sourceBoard = rakan.team === 'player' ? pBoard : this.currentEnemyUnits;
      const sourceUnit = sourceBoard.find((u) => u.uid === rakan.uid);
      if (!sourceUnit) continue;
      for (let ci = 1; ci <= 2; ci++) {
        const cloneUnit: OwnedUnit = {
          uid: `${rakan.uid}_bb${ci}`,
          champId: rakan.champId,
          star: rakan.star,
          location: 'board',
          col: Math.max(0, Math.min(6, sourceUnit.col + (ci === 1 ? -1 : 1))),
          row: sourceUnit.row,
          benchIndex: -1,
          // Clones copy completed, radiant and emblem items only.
          items: sourceUnit.items.filter((iid) => {
            const it = ITEMS[iid];
            return Boolean(it) && !it.isComponent && !it.isConsumable && !it.isArtifact && !it.isSupport && !it.isUnique;
          }),
        };
        const cloneTraits = rakan.team === 'player' ? pTraits : eTraits;
        const cloneAugs = rakan.team === 'player' ? this.augments : this.enemyAugments;
        const cloneLvl = rakan.team === 'player' ? playerLevelCtx : enemyLevelCtx;
        const cloneHpCtx = rakan.team === 'player' ? this.playerHp : 100;
        const cloneActor = this.spawnCombatActor(cloneUnit, rakan.team, cloneTraits, cloneAugs, sourceBoard, cloneLvl, cloneHpCtx);
        cloneActor.isClone = true;
        cloneActor.maxHp = Math.max(1, Math.round(cloneActor.maxHp * 0.5));
        cloneActor.baseMaxHp = cloneActor.maxHp;
        cloneActor.hp = cloneActor.maxHp;
        cloneActor.baseAd = Math.max(1, cloneActor.baseAd * 0.3);
        cloneActor.outgoingScale = 0.3;
        this.refreshActorDerived(cloneActor);
        this.combatActors.push(cloneActor);
      }
    }
    // Record Executive (Dr. Mundo): apply accumulated permanent bonus HP at combat start.
    if (this.mundoContractHp > 0) {
      for (const a of this.combatActors) {
        if (a.team === 'player' && a.champId === 'DA_DrMundo19') {
          a.maxHp += this.mundoContractHp;
          a.baseMaxHp += this.mundoContractHp;
          a.hp += this.mundoContractHp;
        }
      }
    }
    // Zz'Rot Portal: summon a stage-scaling Voidspawn beside each wearer.
    const zzrotUsers = pBoard.filter((u) => u.items.includes('DA_ZZRotPortal'));
    zzrotUsers.forEach((u, i) => {
      const voidUnit: OwnedUnit = {
        uid: `zzrot_${u.uid}_${i}`,
        champId: 'pve_voidspawn',
        star: stage >= 5 ? 3 : stage >= 3 ? 2 : 1,
        location: 'board',
        col: Math.max(0, Math.min(6, u.col + (i % 2 === 0 ? 0 : 1))),
        row: Math.min(7, u.row + 1),
        benchIndex: -1,
        items: [],
      };
      this.combatActors.push(this.spawnCombatActor(voidUnit, 'player', pTraits, this.augments, pBoard, playerLevelCtx, this.playerHp));
    });
    this.idols.clear();
    this.combatElapsed = 0;
    this.captivated.clear();
    this.akaliPainted.clear();
    this.paintedHexes.clear();
    this.akaliTeam = null;
    this.captivatedSince = {};
    this.placeInstruments('player', pBoard);
    this.placeInstruments('enemy', this.currentEnemyUnits);
    for (const a of this.combatActors) {
      if (a.row !== (a.team === 'player' ? 7 : 0)) continue;
      if (this.teamHas(a.team, 'DA_GlassCannon_Silver') || this.teamHas(a.team, 'DA_GlassCannon_Gold')) a.hp = Math.round(a.maxHp * 0.8);
    }
    this.spawnTrainingBots();
    this.applyGrowthBonuses();
    this.applyQuestBonuses();
    this.applyHeroForms();
    const beachCosts = new Set(
      pBoard.filter((u) => this.instruments.player.some((spot) => hexDistance(spot, u) === 1)).map((u) => CHAMPIONS[u.champId]?.cost),
    );
    if ([1, 2, 3, 4, 5].every((cost) => beachCosts.has(cost))) this.unlockStats.beachEveryCost = true;
    if (pBoard.filter((u) => u.row <= 5).length === 1) this.unlockStats.loneFrontline = true;
    this.spawnInfernalIdol('player', pBoard, playerLevelCtx);
    this.spawnInfernalIdol('enemy', this.currentEnemyUnits, enemyLevelCtx);
    this.startBands();
    // Eternal Pact: bond each wearer to the highest-max-HP ally on the same team.
    for (const a of this.combatActors) {
      if (!a.items.includes('DA_Artifact_EternalPact')) continue;
      let best: SimCombatActor | null = null;
      for (const f of this.combatActors) {
        if (f.uid === a.uid || f.team !== a.team || !f.alive) continue;
        if (!best || f.maxHp > best.maxHp) best = f;
      }
      a.bondUid = best?.uid ?? null;
    }
    this.refreshAllActors();
    this.seraphineFielded = pBoard.some((u) => SERAPHINE_ALL_IDS.includes(u.champId));
    this.setupSpecialCombatStart();

    this.phase = 'combat';
    this.overtime = false;
    this.pendingCasts = [];
    this.pendingHits = [];
    this.spellNumbers.clear();
    this.timerSec = 30;
    this.setFightMarks('busy');
    this.away = schedEntry.type === 'pvp' && Math.random() < 0.5;
    this.bridge?.onSyncBench?.(this.units.filter((u) => u.location === 'bench'), this.enemyBench());
    this.timerTotalSec = 32;
    this.regenTickTimer = 0;
    this.combatDealt = 0;
    this.combatTaken = 0;
    this.combatDamageByUid.clear();
    this.combatStatsByUid.clear();
    // Keep the selected unit during combat so its live stats/stacks stay visible.
    if (this.selectedUnitUid && !this.combatActors.some((a) => a.uid === this.selectedUnitUid)) {
      this.selectedUnitUid = null;
    }
    this.refreshAllActors();
    this.bridge?.onPhaseChange('combat', false);
    this.bridge?.onSelection(this.selectedUnitUid, false);
    this.bridge?.onSyncCombat(this.toCombatSnapshots());
    audio.roundStart();
    this.bridge?.onOpponentTactician?.(schedEntry.type === 'pvp');
    if (schedEntry.type === 'pvp' || schedEntry.label === '1-2') this.bridge?.onPortal?.(this.away);
    this.pushBoardStage();
    if (schedEntry.type === 'pvp') this.startSideFights();
    else this.sideFights = [];
    this.lastFight = {
      opponent: this.currentEnemyName,
      opponentHp: this.players.find((p) => p.id === this.currentEnemyId)?.hp ?? 0,
      won: null,
    };
    this.showBanner('전투', undefined, 'teal', 1.6);
    this.emitHud(true);
  }

  /** Set 19 unique-trait combat start effects: Tango, TF passive, Gwen mist, Janna tornado. */
  private setupSpecialCombatStart(): void {
    for (const team of ['player', 'enemy'] as const) {
      const tf = this.combatActors.find((a) => a.team === team && a.champId === 'DA_TwistedFate19');
      if (!tf) continue;
      let partner: SimCombatActor | null = null;
      let best = Infinity;
      for (const a of this.combatActors) {
        if (a.uid === tf.uid || a.team !== team) continue;
        const d = worldDistance(tf.x, tf.z, a.x, a.z);
        if (d < best) {
          best = d;
          partner = a;
        }
      }
      tf.tangoActive = true;
      if (partner) partner.tangoActive = true;
    }
    this.resolveTwistedFatePassive();
    for (const eve of this.combatActors) {
      if (eve.champId !== 'DA_Evelynn19') continue;
      const aim = this.pickCombatTarget(eve, this.combatActors.filter((f) => f.alive && f.team !== eve.team));
      if (aim) {
        const away = eve.team === 'player' ? -1 : 1;
        eve.x = aim.x;
        eve.z = Math.max(-6.2, Math.min(6.2, aim.z + away * 1.6));
      }
      eve.veil = 15;
    }
    for (const team of ['player', 'enemy'] as const) {
      const gwen = this.combatActors.find(
        (a) => a.team === team && a.champId === 'DA_Gwen19' && a.traits.includes('선율의 심장'),
      );
      if (!gwen) continue;
      gwen.untargetableTimer = 12;
      for (const a of this.combatActors) {
        if (a.alive && a.team === team && hexDistance({ col: gwen.col, row: gwen.row }, { col: a.col, row: a.row }) <= 2) {
          a.durability += 0.10;
        }
      }
    }
    for (const team of ['player', 'enemy'] as const) {
      const janna = this.combatActors.find(
        (a) => a.team === team && a.champId === 'DA_Janna19' && a.traits.includes('바람의 축복'),
      );
      if (!janna) continue;
      const dur = janna.star >= 3 ? 99 : janna.star === 2 ? 1.75 : 1.25;
      const foes = this.combatActors
        .filter((f) => f.alive && f.team !== team)
        .sort((a, b) => worldDistance(janna.x, janna.z, a.x, a.z) - worldDistance(janna.x, janna.z, b.x, b.z))
        .slice(0, 3);
      for (const f of foes) this.applyStun(null, f, dur);
    }
  }

  /** Rock (3+): a non-champion Infernal Idol that grows with the star levels of the fielded Rock champions. */
  private spawnInfernalIdol(team: 'player' | 'enemy', board: OwnedUnit[], level: number): void {
    const traits = team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
    if ((traits.find((t) => t.id === '락')?.count ?? 0) < 3) return;
    const rock = new Map<string, number>();
    for (const u of board) {
      if (getUnitTraits(u).includes('락')) rock.set(u.champId, Math.max(u.star, rock.get(u.champId) ?? 0));
    }
    const stars = Array.from(rock.values()).reduce((sum, v) => sum + v, 0);
    const row = team === 'player' ? BOARD_ROWS - 1 : 0;
    const col = [0, 6, 1, 5, 2, 4, 3].find((c) => !board.some((u) => u.col === c && u.row === row)) ?? 0;
    const unit: OwnedUnit = { uid: `idol_${team}`, champId: INFERNAL_IDOL_ID, star: 1, location: 'board', col, row, benchIndex: -1, items: [] };
    const idol = this.spawnCombatActor(unit, team, [], [], board, level, this.playerHp);
    // Base line from the live table (350 health, 40 attack damage, 0.7 attack speed, 60 resists); growth per star is estimated.
    idol.maxHp = idol.baseMaxHp = idol.hp = 350 + 150 * stars;
    idol.baseAd = 40 + 5 * stars;
    idol.baseAs = 0.7;
    idol.baseArmor = idol.baseMr = 60;
    this.refreshActorDerived(idol);
    this.combatActors.push(idol);
    this.idols.set(idol.uid, { stars, blast: 6, bolt: 3, echo: 0 });
  }

  /** One K/DA number: shield (5★), attack speed (7★), stun (13★) and FIRESTARTER (15★), all 1.25x from 10★. */
  private singKda(team: 'player' | 'enemy', opening: boolean): void {
    const stars = this.kdaStars[team];
    if (stars < 3) return;
    const boost = stars >= 10 ? 1.25 : 1;
    for (const a of this.combatActors) {
      if (!a.alive || a.team !== team || !a.traits.includes('K/DA')) continue;
      // The opening shield is part of the starting stats; like the encore's it only lasts 8 seconds.
      if (stars >= 5 && opening) (a.timedShields ??= []).push({ amt: Math.round(a.maxHp * 0.12 * boost), left: 8 });
      else if (stars >= 5) this.addShield(null, a, a.maxHp * 0.12 * boost, '', 8);
      if (stars >= 7) {
        a.kdaAsBonus = 0.45 * boost;
        a.kdaAsTimer = 8;
      }
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_kda', part: stars >= 5 ? 'shield' : '', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ff7bd5' });
    }
    if (stars >= 13) {
      for (const f of this.combatActors) if (f.alive && f.team !== team) this.applyStun(null, f, 0.8);
    }
    if (stars >= 15) this.kdaBurn[team] = 8;
  }

  private tickKda(dt: number): void {
    const encore = this.combatElapsed >= 8 && this.combatElapsed - dt < 8;
    for (const team of ['player', 'enemy'] as const) {
      if (encore) this.singKda(team, false);
      if (this.kdaBurn[team] <= 0) continue;
      const before = this.kdaBurn[team];
      this.kdaBurn[team] = Math.max(0, before - dt);
      if (Math.ceil(before) === Math.ceil(this.kdaBurn[team])) continue;
      // 8% of maximum health over 8 seconds, once per second.
      const boost = this.kdaStars[team] >= 10 ? 1.25 : 1;
      const singer = this.combatActors.find((a) => a.alive && a.team === team && a.traits.includes('K/DA'));
      if (!singer) continue;
      for (const f of this.combatActors) {
        if (f.alive && f.team !== team) this.applyDamage(singer, f, f.maxHp * 0.01 * boost, 'magic', { isSkill: true, dotTick: true });
      }
    }
  }

  /** A band's prismatic tier: its quest is done and enough of it is fielded. */
  private isPrismatic(team: 'player' | 'enemy', trait: TraitId, need: number): boolean {
    return team === 'player' && this.bands.prismatic.includes(trait) && this.traitCount(team, trait) >= need;
  }

  private isSummon(a: SimCombatActor): boolean {
    return a.champId === GHOUL_ID || a.champId === MAIDEN_ID || a.champId === INFERNAL_IDOL_ID || a.champId === 'pve_voidspawn' || !!a.isClone || this.isBot(a);
  }

  private isRidingTruck(a: SimCombatActor): boolean {
    return this.combatElapsed < TRUCK_OUT && this.phase === 'combat' && a.traits.includes('HEARTSTEEL') && this.isPrismatic(a.team, 'HEARTSTEEL', 7);
  }

  private bandVfx(champId: string, from: { x: number; z: number }, to: { x: number; z: number }, color: string, part?: string): void {
    this.bridge?.onVfx({ kind: 'spell', champId, part, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, color });
  }

  /** Big Solo: Biases get 150% more of the bonuses. Small Squad: three or fewer members get 140% more. */
  private heartsteelBonus(u: OwnedUnit, board: OwnedUnit[]): number {
    if (!getUnitTraits(u).includes('HEARTSTEEL')) return 0;
    let bonus = 0;
    if (this.hasAugment('DA_Augment19_Heartsteel_BigSolo') && this.activeBiases(board).includes(u.champId)) bonus += 1.5;
    if (this.hasAugment('DA_Augment19_Heartsteel_SmallSquad')) {
      const members = new Set(board.filter((x) => getUnitTraits(x).includes('HEARTSTEEL')).map((x) => x.champId));
      if (members.size <= 3) bonus += 1.4;
    }
    return bonus;
  }

  /** The Biases whose tier is active: the first at 3 HEARTSTEEL, the second at 5. */
  private activeBiases(board: OwnedUnit[]): string[] {
    const count = new Set(board.filter((u) => getUnitTraits(u).includes('HEARTSTEEL')).map((u) => u.champId)).size;
    return this.bands.bias.filter((id, i): id is string => !!id && count >= (i ? 5 : 3));
  }

  /** Keeps what depends on the roster up to date: Bias selectors appear with 3 and 5 HEARTSTEEL. */
  private updateBands(): void {
    if (this.screen !== 'playing' || this.isFighting()) return;
    const b = this.bands;
    const board = this.units.filter((u) => u.location === 'board');
    const count = new Set(board.filter((u) => getUnitTraits(u).includes('HEARTSTEEL')).map((u) => u.champId)).size;
    for (const i of [0, 1]) {
      // Selling a Bias frees the choice again.
      if (b.bias[i] && !this.units.some((u) => u.champId === b.bias[i])) {
        b.bias[i] = null;
        b.biasGiven[i] = false;
      }
      if (!b.biasGiven[i] && count >= (i ? 5 : 3) && this.grantItemToBench(BIAS_SELECTOR_IDS[i])) {
        b.biasGiven[i] = true;
        this.showToast(`최애를 고르세요: ${ITEMS[BIAS_SELECTOR_IDS[i]].name}을 HEARTSTEEL 챔피언에게 사용`);
      }
    }
    if (!b.scrollOffered && (computeActiveTraits(board).find((t) => t.id === '고풍')?.count ?? 0) >= 4) {
      b.scrollOffered = true;
      this.quest.anvils.push([BEAST_SCROLL_ID, PRAYER_SCROLL_ID]);
    }
  }

  /** Everything the bands do as a fight starts. */
  private startBands(): void {
    this.pentaKills.clear();
    const b = this.bands;
    const best = (list: SimCombatActor[]) => [...list].sort((x, y) => y.items.length - x.items.length || y.star - x.star || (CHAMPIONS[y.champId]?.cost ?? 0) - (CHAMPIONS[x.champId]?.cost ?? 0));
    for (const team of ['player', 'enemy'] as const) {
      const allies = this.combatActors.filter((a) => a.team === team && !this.isSummon(a));
      const members = allies.filter((a) => CHAMPIONS[a.champId]?.traits.includes('HEARTSTEEL'));
      const count = this.traitCount(team, 'HEARTSTEEL');
      // Opponents simply favour their best-equipped members.
      const biases = team === 'player'
        ? b.bias.filter((id, i) => id && count >= (i ? 5 : 3)).map((id) => best(members.filter((a) => a.champId === id))[0])
        : best(members).slice(0, count >= 5 ? 2 : count >= 3 ? 1 : 0);
      for (const a of biases) {
        if (!a) continue;
        a.bias = true;
        if (a.champId === 'DA_Aphelios19') a.throwables = Math.max(5, a.throwables ?? 0);
        if (a.champId === 'DA_KSante19') {
          a.baseArmor += 25;
          a.baseMr += 25;
        }
      }
    }

    const extraHp = (a: SimCombatActor, hp: number) => {
      a.maxHp += hp;
      a.baseMaxHp += hp;
      a.hp += hp;
    };
    const eternal = this.hasAugment('DA_IonicSpark19_ForeverBurningBrighter') ? 0.01 * Math.floor(this.unlockStats.ionicCheers / 50) : 0;
    const fans = this.isPrismatic('player', 'Ionic Spark', 10);
    const giants = this.record.side === 'B' && this.isPrismatic('player', 'True Damage', 5);
    const ride = this.isPrismatic('player', 'HEARTSTEEL', 7);
    for (const a of this.combatActors) {
      if (a.team !== 'player' || this.isBot(a)) continue;
      if (a.traits.includes('Ionic Spark')) {
        a.adPct += eternal;
        a.apPct += eternal;
        for (const id of b.charms[a.champId] ?? []) {
          const c = CHARMS[id];
          a.adPct += c.ad ?? 0;
          a.apPct += c.ap ?? 0;
          a.asPct += c.as ?? 0;
          a.critChance += c.crit ?? 0;
          if (c.hp) extraHp(a, Math.round(a.baseMaxHp * c.hp));
        }
        if (fans) extraHp(a, PRISM_GUESS.fanHp);
      }
      if (giants && a.traits.includes('True Damage')) {
        a.giant = true;
        extraHp(a, 2000);
      }
      if (ride && a.traits.includes('HEARTSTEEL')) {
        a.untargetableTimer = Math.max(a.untargetableTimer, TRUCK_OUT);
        a.invulnTimer = Math.max(a.invulnTimer, TRUCK_OUT);
        a.castLockTimer = Math.max(a.castLockTimer, TRUCK_OUT);
      }
      this.refreshActorDerived(a);
    }
    if (ride) this.bridge?.onTruck?.();

    // A 2-star Ionic Spark member on the fansign hex signs the album (creep rounds count too).
    if (this.traitCount('player', 'Ionic Spark') >= 7 && this.quests.some((q) => !q.done && q.trait === 'Ionic Spark')) {
      const signer = this.units.find((u) => u.location === 'board' && u.col === FANSIGN_HEX.col && u.row === FANSIGN_HEX.row && u.star >= 2 && getUnitTraits(u).includes('Ionic Spark'));
      if (signer && !b.signed.includes(signer.champId)) {
        b.signed.push(signer.champId);
        this.showToast(`${CHAMPIONS[signer.champId].name}의 사인 획득! (${b.signed.length}/10)`);
        this.updateQuestProgress();
      }
    }
  }

  private tickBands(dt: number): void {
    const t = this.combatElapsed;
    const every = (s: number, from = 0) => t > from && Math.floor((t - from) / s) > Math.floor((t - dt - from) / s);
    const living = (team: 'player' | 'enemy', trait?: string) => this.combatActors.filter((a) => a.alive && a.team === team && (!trait || a.traits.includes(trait)));

    for (const a of this.combatActors) {
      if (!a.alive || !a.bias) continue;
      if (a.champId === 'DA_Sett19' && every(4)) this.healActor(a, a, a.maxHp * 0.04 * (2 - a.hp / Math.max(1, a.maxHp)));
      if (a.champId === 'DA_Kayn19' && !a.shadowForm && a.hp <= a.maxHp * 0.7) {
        a.shadowForm = true;
        a.untargetableTimer = Math.max(a.untargetableTimer, 0.8);
        this.bandVfx('fx_shadow', a, a, '#7a3aff');
      }
    }

    // Ionic Spark: every 4 seconds a letter for each member, and from 5 a personal gift for one of them.
    if (every(4)) {
      for (const team of ['player', 'enemy'] as const) {
        const count = this.traitCount(team, 'Ionic Spark');
        if (count < 3) continue;
        const stage = { x: team === 'player' ? -9.6 : 9.6, z: team === 'player' ? -1.2 : -2.6 };
        const members = living(team, 'Ionic Spark');
        let gifts = members.length;
        for (const a of members) {
          this.healActor(null, a, a.maxHp * 0.02, false);
          a.asPct += 0.07;
          this.bandVfx('fx_letter', stage, a, '#ff9ad8');
        }
        const lucky = count >= 5
          ? members.filter((a) => !a.gifted).sort((x, y) => y.items.length - x.items.length || y.star - x.star || (CHAMPIONS[y.champId]?.cost ?? 0) - (CHAMPIONS[x.champId]?.cost ?? 0))[0]
          : undefined;
        if (lucky) {
          lucky.gifted = true;
          gifts += 1;
          const kind = CHAMPIONS[lucky.champId]?.roleDamage;
          if (kind === 'ad' || kind === 'hybrid') lucky.adPct += 0.25;
          else lucky.apPct += 0.25;
          this.bandVfx('fx_gift', stage, lucky, '#ffd23a');
        }
        if (team === 'player') this.unlockStats.ionicCheers += gifts;
      }
    }

    // Prismatic tiers.
    const foes = living('enemy');
    const hurt = (by: SimCombatActor | undefined, amount: (f: SimCombatActor) => number, type: 'physical' | 'magic' | 'true') => {
      if (by) for (const f of foes) if (f.alive) this.applyDamage(by, f, amount(f), type, { isSkill: true, dotTick: true, echo: true });
    };
    if (this.isPrismatic('player', 'Ionic Spark', 10) && every(1.5)) {
      for (const f of foes) this.bandVfx('fx_fanrush', { x: f.x - 2.2, z: f.z + 0.8 }, f, '#ff7ac8');
      hurt(living('player', 'Ionic Spark')[0], () => PRISM_GUESS.fanDamage, 'magic');
    }
    if (this.isPrismatic('player', '펜타킬', 7) && every(1)) {
      const band = living('player', '펜타킬');
      hurt(band[0], (f) => f.maxHp * PRISM_GUESS.moshDamage, 'physical');
      for (const a of band) this.healActor(null, a, a.maxHp * PRISM_GUESS.moshHeal, false);
    }
    if (this.isPrismatic('player', 'True Damage', 5) && every(PRISM_GUESS.beat)) {
      const band = living('player', 'True Damage');
      if (this.record.side === 'A') {
        if (band[0]) for (const f of foes) this.bandVfx('fx_knowmyname', band[0], f, '#36e0c8');
        hurt(band[0], (f) => f.maxHp * PRISM_GUESS.beatDamage, 'true');
      } else for (const a of band) this.healActor(null, a, a.maxHp * PRISM_GUESS.giantHeal);
    }
    if (this.isPrismatic('player', 'HEARTSTEEL', 7)) {
      const band = living('player', 'HEARTSTEEL');
      if (t >= TRUCK_HIT && t - dt < TRUCK_HIT) {
        const cx = foes.reduce((n, f) => n + f.x, 0) / Math.max(1, foes.length);
        for (const f of foes) {
          this.applyStun(null, f, PRISM_GUESS.truckStun);
          this.bandVfx('fx_truckhit', { x: cx, z: f.z }, f, '#ffb03a');
        }
        hurt(band[0], (f) => f.maxHp * PRISM_GUESS.truckDamage, 'physical');
      }
      if (t >= TRUCK_OUT && t - dt < TRUCK_OUT) {
        for (const a of band) {
          a.adPct += 0.75;
          a.apPct += 0.75;
          a.baseArmor += 75;
          a.baseMr += 75;
          a.baseAs *= 1.5;
          this.refreshActorDerived(a);
          this.bandVfx('fx_summon', a, a, '#ff5f87');
        }
      }
    }
    // K/DA 21★: the band ascends to 4 stars one by one, cheapest first.
    if (this.bands.prismatic.includes('K/DA') && this.kdaStars.player >= 21 && every(2.5)) {
      const next = living('player', 'K/DA').filter((a) => !a.ascended && a.star < 4).sort((x, y) => (CHAMPIONS[x.champId]?.cost ?? 0) - (CHAMPIONS[y.champId]?.cost ?? 0))[0];
      if (next) this.ascendToFour(next);
    }
    this.pushMosh(dt);
  }

  /** The mosh pit follows the band around. */
  private pushMosh(dt: number): void {
    if (this.isPrismatic('player', '펜타킬', 7) && Math.floor(this.combatElapsed * 4) > Math.floor((this.combatElapsed - dt) * 4)) this.pushBoardStage();
  }

  /** Four stars are worth half again a three-star's health and attack damage; lower stars catch up first. */
  private ascendToFour(a: SimCombatActor): void {
    const def = CHAMPIONS[a.champId];
    const at = (list: number[] | undefined, base: number, steps: number[], star: number) => (list?.[Math.min(3, star) - 1] ?? base * steps[Math.min(3, star) - 1]) * (star >= 4 ? 1.5 : 1);
    const hp = at(def.hpByStar, def.hp, [1, 1.8, 3.24], 4) / Math.max(1, at(def.hpByStar, def.hp, [1, 1.8, 3.24], a.star));
    const ad = at(def.adByStar, def.ad, [1, 1.5, 2.25], 4) / Math.max(1, at(def.adByStar, def.ad, [1, 1.5, 2.25], a.star));
    a.ascended = true;
    a.star = 4;
    const gain = Math.round(a.maxHp * (hp - 1));
    a.maxHp += gain;
    a.baseMaxHp += gain;
    a.hp += gain;
    a.baseAd *= ad;
    this.refreshActorDerived(a);
    audio.levelUp();
    this.bandVfx('fx_ascend', a, a, '#ffd36b');
  }

  /** Pentakill bookkeeping on every death: risen summons, the Iron Maiden's scream and the Lightbringer. */
  private settlePentakillDeath(dead: SimCombatActor, killer: SimCombatActor | null): void {
    for (const m of [...this.combatActors]) {
      if (m.champId !== MAIDEN_ID || m.team === dead.team || m.screamed) continue;
      m.maidenKills = (m.maidenKills ?? 0) + 1;
      if (m.maidenKills < 5) continue;
      m.screamed = true;
      m.alive = true;
      m.hp = m.maxHp;
      for (const a of this.combatActors) if (a.alive && a.team === m.team) a.asPct += 0.3;
      this.bandVfx('fx_scream', m, m, '#5fffd0');
    }
    if (dead.executed) this.raiseFallen(dead);
    if (killer?.team !== 'player' || dead.team !== 'enemy' || !killer.traits.includes('펜타킬')) return;
    if (this.traitCount('player', '펜타킬') < 7 || ROUND_SCHEDULE[this.scheduleIndex]?.type !== 'pvp') return;
    if (!this.quests.some((q) => !q.done && q.trait === '펜타킬')) return;
    const b = this.bands;
    if (b.lightbringer === killer.champId) b.lightKills += 1;
    else if (!b.lightbringer) {
      const kills = (this.pentaKills.get(killer.uid) ?? 0) + 1;
      this.pentaKills.set(killer.uid, kills);
      if (kills >= 5) {
        b.lightbringer = killer.champId;
        this.showBanner('펜타킬!', `${CHAMPIONS[killer.champId]?.name}이(가) 빛의 인도자가 되었습니다`, 'gold', 2.4);
      }
    }
  }

  /** An executed enemy rises as a ghoul, or as the Iron Maiden for the first one at 7 Pentakill. */
  private raiseFallen(dead: SimCombatActor): void {
    const team = dead.team === 'player' ? 'enemy' : 'player';
    const maiden = dead.executed === 'maiden';
    const stage = Math.max(1, Math.min(6, ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1));
    const unit: OwnedUnit = {
      uid: `penta_${team}_${this.combatActors.length}`, champId: maiden ? MAIDEN_ID : GHOUL_ID, star: 1, location: 'board', col: dead.col, row: dead.row, benchIndex: -1, items: [],
    };
    const risen = this.spawnCombatActor(unit, team, [], [], [], this.level, this.playerHp);
    risen.x = dead.x;
    risen.z = dead.z;
    risen.maxHp = risen.baseMaxHp = risen.hp = (maiden ? [1000, 1200, 1300, 1750, 2500, 3000] : [300, 300, 400, 500, 650, 800])[stage - 1];
    if (!maiden) this.tempBuff(risen, 4, 2, 0, true);
    this.refreshActorDerived(risen);
    this.combatActors.push(risen);
    this.bandVfx('fx_raise', risen, risen, '#5fffd0', maiden ? 'maiden' : undefined);
  }

  /** Each tactician item in the list has a 10% chance of a gold. */
  private tacticianGold(itemId: ItemId, holders: SimCombatActor[]): void {
    for (const a of holders) {
      if (a.team !== 'player' || a.isClone) continue;
      for (const id of a.items) {
        if (id !== itemId || Math.random() >= 0.1) continue;
        this.gold += 1;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_gold', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ffd452', text: '+1' });
      }
    }
  }

  /** Ionic Spark 7: every second player combat brings 5 gold and a charm; the five small ones come in random order. */
  private settleDeliveries(): void {
    const b = this.bands;
    if (this.traitCount('player', 'Ionic Spark') < 7 || ++b.deliveryFights % 2) return;
    if (b.bundles.length === 0) b.bundles = Object.keys(CHARMS).filter((id) => id.includes('Small')).sort(() => Math.random() - 0.5);
    const charm = b.bundles.pop() as ItemId;
    this.gold += 5;
    this.showToast(`팬들의 배송: 5G${this.grantItemToBench(charm) ? ` + ${ITEMS[charm].name}` : ''}`);
  }

  /** Rock 5: a piercing blast through the most enemies. Rock 7: two bolts every 3s echoing 18% of Rock damage. */
  private tickInfernalIdols(dt: number): void {
    for (const [uid, state] of this.idols) {
      const idol = this.combatActors.find((a) => a.uid === uid && a.alive);
      if (!idol) continue;
      const traits = idol.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
      const rock = traits.find((t) => t.id === '락')?.count ?? 0;
      const foes = this.combatActors.filter((a) => a.alive && a.team !== idol.team);
      if (!foes.length) continue;
      const bolt = (foe: SimCombatActor, color: string): void => {
        this.bridge?.onVfx({ kind: 'attack', fromX: idol.x, fromZ: idol.z, toX: foe.x, toZ: foe.z, color });
      };
      if (rock >= 5 && (state.blast -= dt) <= 0) {
        state.blast += 6;
        // Foes within one hex width of the idol-to-target line; aim at the line holding the most.
        const onLine = (aim: SimCombatActor) => {
          const dx = aim.x - idol.x;
          const dz = aim.z - idol.z;
          const len = Math.hypot(dx, dz) || 1;
          return foes.filter((f) => {
            const along = ((f.x - idol.x) * dx + (f.z - idol.z) * dz) / len;
            const off = Math.abs((f.x - idol.x) * dz - (f.z - idol.z) * dx) / len;
            return along > 0 && off <= HEX_WIDTH / 2;
          });
        };
        const line = foes.map(onLine).reduce((best, l) => (l.length > best.length ? l : best), [] as SimCombatActor[]);
        for (const f of line) {
          bolt(f, '#ff5a1f');
          this.applyDamage(idol, f, 60 * state.stars, 'magic', { isSkill: true });
        }
      }
      if (rock >= 7 && (state.bolt -= dt) <= 0) {
        state.bolt += 3;
        const share = (state.echo * 0.18) / 2;
        state.echo = 0;
        const near = [...foes].sort((a, b) => worldDistance(idol.x, idol.z, a.x, a.z) - worldDistance(idol.x, idol.z, b.x, b.z));
        for (let i = 0; i < 2 && share > 0; i++) {
          const f = near[i % near.length];
          bolt(f, '#ffc14d');
          this.applyDamage(idol, f, share, 'magic', { isSkill: true });
        }
      }
    }
  }

  private traitCount(team: 'player' | 'enemy', id: string): number {
    return (team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits).find((t) => t.id === id)?.count ?? 0;
  }

  /**
   * Beach Pop 3/5 brings 1/2 instruments. Each fills a hex of its own; the player drags them where they
   * like, and one whose hex is missing or taken moves to the free hex next to the most allies.
   */
  private placeInstruments(team: 'player' | 'enemy', board: OwnedUnit[]): void {
    const count = this.traitCount(team, '비치 팝');
    const want = count >= 5 ? 2 : count >= 3 ? 1 : 0;
    const spots: HexCoord[] = [];
    const free = (h: HexCoord) => !board.some((u) => u.col === h.col && u.row === h.row) && !spots.some((s) => s.col === h.col && s.row === h.row);
    const reach = (h: HexCoord) => board.reduce(
      (n, u) => n + (hexDistance(u, h) === 1 && !spots.some((s) => hexDistance(u, s) === 1) ? (getUnitTraits(u).includes('비치 팝') ? 2 : 1) : 0), 0);
    const rows = team === 'player' ? [4, 5, 6, 7] : [3, 2, 1, 0];
    for (let i = 0; i < want; i++) {
      const kept = team === 'player' ? this.bands.instruments[i] : undefined;
      if (kept && free(kept)) {
        spots.push(kept);
        continue;
      }
      let best: HexCoord | null = null;
      for (const row of rows) {
        for (let col = 0; col < BOARD_COLS; col++) {
          const h = { col, row };
          if (free(h) && (!best || reach(h) > reach(best))) best = h;
        }
      }
      if (best) spots.push(best);
    }
    this.instruments[team] = spots;
    if (team === 'player' && want > 0) this.bands.instruments = spots;
  }

  /** Instruments as things the scene can draw (and the player can drag). */
  private instrumentUnits(team: 'player' | 'enemy'): OwnedUnit[] {
    return this.instruments[team].map((h, i) => ({
      uid: `instrument_${team}_${i}`, champId: team === 'player' ? this.bands.instrumentKinds[i] : INSTRUMENT_IDS[(this.scheduleIndex + i * 3) % INSTRUMENT_IDS.length], star: 1, location: 'board', col: h.col, row: h.row, benchIndex: -1, items: [],
    }));
  }

  private itemSuits(itemId: ItemId, champId: string): boolean {
    const item = ITEMS[itemId];
    const champ = CHAMPIONS[champId];
    if (!item || !champ) return false;
    if (champ.range <= 1 && champ.armor >= 45) return !!(item.hp || item.hpPct || item.armor || item.mr || item.durability);
    if (champ.damageType === 'magic') return !!(item.apPct || item.manaRegen || item.startMana);
    return !!(item.adPct || item.attackSpeed || item.critChance);
  }

  private spawnCombatActor(
    u: OwnedUnit,
    team: 'player' | 'enemy',
    traits: ReturnType<typeof computeActiveTraits>,
    augs: AugmentDef[],
    boardUnits: OwnedUnit[],
    playerLevelCtx: number,
    playerHpCtx: number,
  ): SimCombatActor {
    const def = CHAMPIONS[u.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    // Thief's Gloves: grants 2 random completed (Radiant Gloves: 2 random Radiant) items for this combat only.
    const combatUnit: OwnedUnit = { ...u, items: [...u.items] };
    const tgIdx = combatUnit.items.indexOf('DA_ThiefsGloves');
    const rtgIdx = combatUnit.items.indexOf('DA_ThiefsGlovesRadiant');
    if (tgIdx !== -1 || rtgIdx !== -1) {
      const radiantGloves = rtgIdx !== -1;
      const tgRng = this.mpRoomCode
        ? mulberry32(hashSeed(`${this.mpRoomCode}:tg:${u.uid}:${this.scheduleIndex}`))
        : mulberry32(hashSeed(`tg:${u.uid}:${this.scheduleIndex}`));
      const lucky = team === 'player' && augs.some((a) => a.id.startsWith('DA_LuckyGloves'));
      const fits = (id: ItemId): boolean => !lucky || this.itemSuits(id, u.champId);
      let extra: ItemId[] = [];
      if (radiantGloves) {
        const pool = RADIANT_ITEM_IDS.filter((id) => ITEMS[id]?.isRadiant && id !== 'DA_ThiefsGlovesRadiant');
        const fitting = pool.filter(fits);
        const choices = fitting.length >= 2 ? fitting : pool;
        while (extra.length < 2) {
          const pick = choices[Math.floor(tgRng() * choices.length) % choices.length];
          if (!extra.includes(pick)) extra.push(pick);
        }
      } else extra = rollGloves(this.currentStage(), tgRng, fits);
      combatUnit.items = [radiantGloves ? 'DA_ThiefsGlovesRadiant' : 'DA_ThiefsGloves', ...extra] as ItemId[];
    }
    if (team === 'player' && this.hasAugment('DA_KDA19_RunningWild') && this.runningWild(boardUnits).includes(u.uid)) {
      const rec = this.recommendedItemFromPool(u.champId, this.completedPool().filter((id) => !combatUnit.items.includes(id)));
      if (rec) combatUnit.items = [...combatUnit.items, rec];
    }
    if (combatUnit.items.includes(PRAYER_SCROLL_ID)) {
      const seeded = mulberry32(hashSeed(`${this.mpRoomCode ?? ''}:prayer:${u.uid}:${this.scheduleIndex}`));
      const fitting = COMPLETED_ITEM_IDS.filter((id) => !ITEMS[id].isEmblem && id !== 'DA_ThiefsGloves' && !combatUnit.items.includes(id) && this.itemSuits(id, u.champId));
      if (fitting.length) combatUnit.items.push(fitting[Math.floor(seeded() * fitting.length)]);
    }
    const stats = computeUnitStats(combatUnit, traits, augs, {
      playerLevel: playerLevelCtx,
      playerHp: playerHpCtx,
      boardUnits,
      unitSide: team,
      pvpCombats: this.pvpCombatsPlayed,
      malzaharInstruments: team === 'player' ? this.malzaharInstruments : 0,
      heartsteelBonus: team === 'player' ? this.heartsteelBonus(u, boardUnits) : 0,
    });
    const hasAug = (id: string): boolean => augs.some((a) => a.id === id);
    const excessShieldCap = augs.reduce((sum, a) => sum + (a.effects.excessHealShield ?? 0), 0);
    const pos = hexToWorld(u.col, u.row);
    const traitsOfUnit = getUnitTraits(combatUnit);
    const items = [...combatUnit.items];
    const has = (id: string): boolean => items.includes(id);
    const anyItem = (...ids: string[]): boolean => ids.some((id) => has(id));
    const traitCount = (id: string): number => traits.find((t) => t.id === id)?.count ?? 0;
    const traitIdx = (c: number, min: number): number => Math.max(0, Math.min(2, c - min));

    // Split out Slayer's missing-HP scaling and Juggernaut's missing-HP DR from the static stats.
    let slayerAsBase = 0;
    let slayerOmniBase = 0;
    const slayerCount = traitCount('학살자');
    if (slayerCount >= 2 && traitsOfUnit.includes('학살자')) {
      const idx = slayerCount >= 6 ? 2 : slayerCount >= 4 ? 1 : 0;
      slayerAsBase = [0.2, 0.35, 0.55][traitIdx(idx + 2, 2)];
      slayerOmniBase = [0.08, 0.1, 0.12][traitIdx(idx + 2, 2)];
    }
    const asPctBase = stats.asPct - slayerAsBase + (has('DA_Artifact_GamblersBlade') ? Math.min(30, Math.max(0, this.gold)) * 0.01 : 0);
    let juggExtra = 0;
    const juggCount = traitCount('전쟁기계');
    if (juggCount >= 2 && traitsOfUnit.includes('전쟁기계')) {
      const idx = juggCount >= 6 ? 2 : juggCount >= 4 ? 1 : 0;
      const minDr = [0.18, 0.28, 0.35][idx];
      const maxDr = [0.25, 0.35, 0.48][idx];
      juggExtra = maxDr - minDr;
    }
    const swiftCount = traitCount('신속타격대');
    const swiftAsPer = swiftCount >= 2 && traitsOfUnit.includes('신속타격대')
      ? [0.05, 0.08, 0.15, 0.22][Math.min(3, swiftCount - 2)]
      : 0;
    const kdaCount = traitCount('K/DA');
    let kdaAsBonus = 0;
    let kdaAsTimer = 0;
    if (kdaCount >= 3 && traitsOfUnit.includes('K/DA')) {
      const starSum = getKdaStarTotal(boardUnits);
      const boost = starSum >= 10 ? 1.25 : 1;
      if (starSum >= 7) {
        kdaAsBonus = 0.45 * boost;
        kdaAsTimer = 8;
      }
    }
    const itemsWithLifesteal = stats.lifesteal;
    const baseLifesteal = itemsWithLifesteal - slayerOmniBase;
    const evenshroudBonus = has('DA_EvenshroudRadiant') ? 50 : has('DA_Evenshroud') ? 15 : 0;
    const crownShield = has('DA_CrownguardRadiant') ? Math.round(stats.maxHp * 0.3) : has('DA_Crownguard') ? Math.round(stats.maxHp * 0.2) : 0;
    // Fighters gain attack speed with the stage.
    const fighterAs = def.role === 'fighter' ? 0.05 * Math.min(6, Math.max(1, ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1)) : 0;
    const extraRange = (has('DA_Artifact_Fishbones') ? 2 : 0) + (has('DA_Artifact_RapidFireCannon') ? 1 : 0);
    const actor: SimCombatActor = {
      uid: u.uid,
      champId: u.champId,
      team,
      star: u.star,
      col: u.col,
      row: u.row,
      startHex: { col: u.col, row: u.row },
      x: pos.x,
      z: pos.z,
      facing: team === 'player' ? Math.PI : 0,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      baseMaxHp: stats.maxHp,
      hpPct: 0,
      shield:
        stats.startShield + crownShield,
      timedShields: crownShield > 0 ? [{ amt: crownShield, left: 8 }] : undefined,
      timedResist: evenshroudBonus > 0 ? { amt: evenshroudBonus, left: has('DA_EvenshroudRadiant') ? 20 : 15 } : undefined,
      mana: u.champId === 'DA_Jhin19' ? 1 : def.maxMana < 10 ? 0 : stats.startMana,
      maxMana: stats.maxMana,
      baseAd: def.adByStar?.[Math.max(0, Math.min(2, u.star - 1))] ?? def.ad,
      baseAp: 100,
      baseAs: def.attackSpeed,
      adPct: stats.adPct + (team === 'player' && has('DA_Deathblade') ? this.takedownBonus.ad : 0),
      apPct: stats.apPct + (team === 'player' && has('DA_RabadonsDeathcap') ? this.takedownBonus.ap : 0) + (this.neekoKills.get(u.uid) ?? 0) * 0.01,
      asPct: asPctBase + fighterAs,
      ad: stats.ad,
      ap: stats.ap,
      armor: stats.armor,
      mr: stats.mr,
      baseArmor: stats.armor,
      baseMr: stats.mr,
      attackSpeed: stats.attackSpeed,
      rangeWorld: Math.max(1.85, (stats.range + extraRange) * 2.05),
      critChance: stats.critChance,
      critMultiplier: stats.critMultiplier,
      baseLifesteal,
      lifesteal: itemsWithLifesteal,
      manaRegen: stats.manaRegen,
      durability: stats.durability,
      dmgAmp: stats.dmgAmp,
      healShieldPower: stats.healShieldPower,
      trueDmgBonus: this.recordTrueDamage(team, stats.trueDmgBonus),
      precision: stats.precision,
      skillDurability: stats.skillDurability,
      regenPct: 0,
      cooldown: 0.2 + Math.random() * 0.25,
      alive: true,
      items,
      traits: traitsOfUnit,
      hasHoJ: anyItem('DA_HandOfJustice', 'DA_HandOfJusticeRadiant'),
      hasGuinsoo: anyItem('DA_GuinsoosRageblade', 'DA_GuinsoosRagebladeRadiant'),
      hasArchangel: anyItem('DA_ArchangelsStaff', 'DA_ArchangelsStaffRadiant'),
      hasQuicksilver: anyItem('DA_Quicksilver', 'DA_QuicksilverRadiant'),
      hasKraken: anyItem('DA_KrakenSlayer', 'DA_KrakensFury', 'DA_KrakensFury_Radiant'),
      hasTitans: anyItem('DA_TitansResolve', 'DA_TitansResolve_Radiant'),
      hasStrikers: anyItem('DA_StrikersFlail', 'DA_StrikersFlailRadiant'),
      hasGiantSlayer: anyItem('DA_GiantSlayer', 'DA_GiantSlayer_Radiant'),
      hasWhisper: anyItem('DA_LastWhisper', 'DA_LastWhisperRadiant'),
      hasVoid: anyItem('DA_VoidStaff', 'DA_VoidStaffRadiant'),
      hasIonicItem: has('DA_IonicSpark'),
      hasSunfire: anyItem('DA_SunfireCape', 'DA_SunfireCape_Radiant'),
      hasMorello: anyItem('DA_Morellonomicon', 'DA_MorellonomiconRadiant'),
      hasRedBuff: anyItem('DA_RedBuff', 'DA_RedBuffRadiant'),
      hasDClaw: anyItem('DA_DragonsClaw', 'DA_DragonsClawRadiant'),
      hasSpiritVisage: anyItem('DA_SpiritVisage', 'DA_SpiritVisage_Radiant'),
      hasCrownguard: anyItem('DA_Crownguard', 'DA_CrownguardRadiant'),
      hasBT: anyItem('DA_Bloodthirster', 'DA_BloodthirsterRadiant'),
      hasGunblade: anyItem('DA_HextechGunblade', 'DA_HextechGunbladeRadiant'),
      hasSterak: anyItem('DA_SteraksGage', 'DA_SteraksGageRadiant'),
      hasEdge: anyItem('DA_EdgeOfNight', 'DA_EdgeOfNightRadiant'),
      hasBramble: anyItem('DA_BrambleVest', 'DA_BrambleVestRadiant'),
      hasGargoyle: anyItem('DA_GargoyleStoneplate', 'DA_GargoyleStoneplate_Radiant'),
      hasProtectorsVow: anyItem('DA_ProtectorsVow', 'DA_ProtectorsVowRadiant'),
      hasBlueBuff: anyItem('DA_BlueBuff', 'DA_BlueBuffRadiant'),
      hasShojin: anyItem('DA_SpearOfShojin', 'DA_SpearOfShojinRadiant'),
      hasNashor: anyItem('DA_NashorsTooth', 'DA_NashorsToothRadiant'),
      hasAdaptiveHelm: anyItem('DA_AdaptiveHelm', 'DA_AdaptiveHelm_Radiant'),
      hasWarmog: anyItem('DA_WarmogsArmor', 'DA_WarmogsArmorRadiant'),
      hasSteadfast: anyItem('DA_SteadfastHeart', 'DA_SteadfastHeartRadiant'),
      guinsooStacks: 0,
      archangelStacks: 0,
      archangelTimer: 0,
      quicksilverTimer: has('DA_QuicksilverRadiant') ? 45 : has('DA_Quicksilver') ? 18 : 0,
      quicksilverAs: 0,
      krakenStacks: 0,
      titansStacks: 0,
      strikersStacks: 0,
      swiftStacks: 0,
      swiftTimer: 0,
      swiftAsPer,
      kdaAsTimer,
      kdaAsBonus,
      discoBuff: false,
      slayerAsBase,
      slayerOmniBase,
      juggExtra,
      frontmanCast: false,
      sterakUsed: false,
      vowUsed: false,
      edgeUsed: false,
      edgeShieldTimer: 0,
      btShieldUsed: false,
      stunTimer: 0,
      castLockTimer: 0,
      backLine: u.row >= 6 || u.row <= 1,
      burnTimer: 0,
      burnTickTimer: 0,
      burnDmgPerSec: 0,
      woundTimer: 0,
      armorShredTimer: 0,
      mrShredTimer: 0,
      armorShredPct: 0,
      mrShredPct: 0,
      targetCount: 0,
      spellCastCount: 0,
      lastSpellDamage: 0,
      dclawTimer: 0,
      beachTimer: 0,
      ionicTraitTimer: 0,
      invulnTimer: 0,
      lichArmed: false,
      manazaneUsed: false,
      manazaneTimer: 0,
      dawnTimer: 0,
      duskTimer: 0,
      lightshieldTimer: 0,
      mogulStacks: 0,
      mogulTimer: 0,
      delayedDmg: 0,
      talismanTimer: 0,
      talismanDone: false,
      zhonyaUsed: false,
      rfcStacks: 0,
      seekerStacks: 0,
      cappaHats: 0,
      statikkCount: 0,
      navoriCount: 0,
      navoriStacks: 0,
      voidStored: has('DA_Artifact_VoidGauntlet') ? Math.round(stats.maxHp * 0.30) : 0,
      bondUid: null,
      dawncoreCasts: 0,
      titansMaxed: false,
      ccImmune:
        has('DA_Artifact_TheIndomitable') || has('DA_Artifact_SilvermereDawn') || has('DA_Juggernaut19_Emblem') || u.champId === 'DA_BaronNashor19' || u.champId === 'DA_Sona19',
      brambleCd: 0,
      sunfireTimer: 0,
      spiritTimer: 0,
      eternalTimer: 0,
      tfCardsLeft: 0,
      tangoActive: false,
      outgoingScale: 1,
      untargetableTimer: 0,
      akaliCount: 0,
      rellMounted: false,
      rellHealLeft: 0,
      rellAttackCount: 0,
      synthShieldBank: 0,
      synthUsed: false,
      zeriStolen: false,
      baronStolen: false,
      soulStacks: 0,
      soulTimer: 0,
      soulMaxed: false,
      hasSoulAwakening: hasAug('DA_SoulAwakening'),
      electroHits: 0,
      electroCd: 0,
      electroTier: hasAug('DA_ElectrochargeII') ? 2 : hasAug('DA_ElectrochargeI') ? 1 : 0,
      ascensionDone: false,
      hasPlotArmor: hasAug('DA_PlotArmor'),
      plotArmorTriggered: false,
      excessShieldCap,
      focusedFireTimer: 0,
      focusedFireStacks: 0,
      hasFocusedFire: hasAug('DA_FocusedFire'),
      sonaTimer: 0,
      nidaleeCougar: false,
      collabHits: 0,
      collabInspired: false,
      managerTimer: 0,
    };
    return actor;
  }

  /** Computes live stats from stacks/buffs/debuffs; called every tick and before actions. */
  private refreshActorDerived(a: SimCombatActor): void {
    const item = (id: string): boolean => a.items.includes(id);
    const missing = 1 - a.hp / Math.max(1, a.maxHp);
    const hpRatio = a.hp / Math.max(1, a.maxHp);
    const titansRate = item('DA_TitansResolve_Radiant') ? 0.04 : 0.02;
    const krakenRate = item('DA_KrakensFury_Radiant') ? 0.07 : 0.035;
    const archangelRate = item('DA_ArchangelsStaffRadiant') ? 0.4 : 0.2;
    let adPct = a.adPct + a.titansStacks * titansRate + a.krakenStacks * krakenRate;
    let apPct = a.apPct + a.titansStacks * titansRate + a.archangelStacks * archangelRate;
    // Artifact / Radiant stacking stats.
    const navStacks = Math.floor(a.navoriCount / 3);
    adPct += navStacks * 0.02 + a.cappaHats * 0.01 + a.soulStacks * 0.015;
    apPct += navStacks * 0.02 + a.cappaHats * 0.01 + a.seekerStacks * 0.20 + a.soulStacks * 0.015;
    if (a.hasFocusedFire) adPct += a.focusedFireStacks * 0.04;
    for (const t of a.tempBuffs ?? []) adPct += t.ad * (t.decay ? t.left / t.dur : 1);
    if (a.champId === 'DA_Aphelios19' && (a.throwables ?? 0) >= 15) adPct += a.star >= 3 ? 5 : 0.3;
    // Jhin attacks at a fixed rate: bonus attack speed becomes attack damage.
    if (a.champId === 'DA_Jhin19') adPct += Math.max(0, a.asPct + a.guinsooStacks * 0.07 + a.quicksilverAs) * 0.8;
    // Deathblade / Deathcap amplify AD / AP from every source by 15% (Radiant 30%).
    if (item('DA_DeathbladeRadiant')) adPct *= 1.3;
    else if (item('DA_Deathblade')) adPct *= 1.15;
    if (item('DA_RabadonsDeathcap_Radiant')) apPct *= 1.3;
    else if (item('DA_RabadonsDeathcap')) apPct *= 1.15;
    if (a.hasHoJ && hpRatio <= 0.5) {
      const hojDelta = item('DA_HandOfJusticeRadiant') ? 0.35 : 0.18;
      adPct -= hojDelta;
      apPct -= hojDelta;
    }
    a.ad = Math.round(a.baseAd * (1 + adPct));
    a.ap = Math.round(a.baseAp * (1 + apPct));
    if (this.overtime) a.ap = Math.round(a.ap * 2);
    let asPct =
      a.asPct +
      a.guinsooStacks * (item('DA_GuinsoosRagebladeRadiant') ? 0.16 : 0.07) +
      a.quicksilverAs +
      a.swiftStacks * a.swiftAsPer +
      a.navoriStacks * 0.04;
    if (a.krakenStacks >= 15) asPct += item('DA_KrakensFury_Radiant') ? 0.30 : 0.15;
    if (item('DA_Artifact_HellfireHatchet')) asPct += missing * 1.5;
    if (a.slayerAsBase > 0) asPct += a.slayerAsBase * missing;
    if (a.kdaAsTimer > 0) asPct += a.kdaAsBonus * Math.max(0, Math.min(1, a.kdaAsTimer / 8));
    if (a.discoBuff) asPct += 1.25;
    if (a.tangoActive) asPct += 0.15;
    if (a.tfCardsLeft > 0) asPct += 1.0;
    for (const t of a.tempBuffs ?? []) asPct += t.as * (t.decay ? t.left / t.dur : 1);
    if (a.champId === 'DA_Jhin19') asPct = 0;
    a.attackSpeed = Math.min(5, Number((a.baseAs * (1 + asPct) * (1 - (a.slow?.pct ?? 0))).toFixed(3)));
    if (item('DA_Artifact_SilvermereDawn')) a.attackSpeed = 0.5;
    if (this.overtime) a.attackSpeed = Math.min(10, Number((a.attackSpeed * 4).toFixed(3)));
    const gargoylePer = item('DA_GargoyleStoneplate_Radiant') ? 20 : 10;
    const extraRes = a.timedResist && a.timedResist.left > 0 ? a.timedResist.amt : 0;
    let armor = a.baseArmor + extraRes + (a.hasGargoyle ? gargoylePer * a.targetCount : 0) + a.seekerStacks * 20;
    let mr = a.baseMr + extraRes + (a.hasGargoyle ? gargoylePer * a.targetCount : 0) + a.seekerStacks * 20;
    if (a.armorShredTimer > 0 && a.armorShredPct > 0) armor *= 1 - a.armorShredPct;
    if (a.mrShredTimer > 0 && a.mrShredPct > 0) mr *= 1 - a.mrShredPct;
    a.armor = Math.max(0, Math.round(armor));
    a.mr = Math.max(0, Math.round(mr));
    const hojLifesteal = item('DA_HandOfJusticeRadiant') ? 0.25 : 0.12;
    let ls = a.baseLifesteal + (a.hasHoJ && hpRatio <= 0.5 ? hojLifesteal : 0);
    if (a.btShieldUsed) ls += item('DA_BloodthirsterRadiant') ? 0.3 : item('DA_Bloodthirster') ? 0.15 : 0;
    if (a.slayerOmniBase > 0) ls += a.slayerOmniBase * missing;
    if (a.morde) ls += 0.2;
    if (a.champId === 'DA_Vladimir19') ls += a.star >= 3 ? 1 : 0.3;
    a.lifesteal = ls;
    // Rapid Firecannon / Fishbones range bonuses (RF range grows per takedown).
    const defRange = CHAMPIONS[a.champId]?.range ?? 1;
    let extraRange = 0;
    if (item('DA_Artifact_Fishbones')) extraRange += 2;
    if (item('DA_Artifact_RapidFireCannon')) extraRange += 1 + a.rfcStacks;
    a.rangeWorld = Math.max(1.85, ((a.hero === 'Olaf' ? 4 : defRange) + extraRange + (a.morde ? 1 : 0)) * 2.05);
    if ((a.infRange ?? 0) > 0 || (a.champId === 'DA_Aphelios19' && (a.throwables ?? 0) >= 15)) a.rangeWorld = 99;
  }

  private refreshAllActors(): void {
    for (const a of this.combatActors) {
      if (a.alive) this.refreshActorDerived(a);
    }
  }

  private toCombatSnapshots(): CombatUnitSnapshot[] {
    return this.combatActors.map((a) => ({
      uid: a.uid,
      champId: a.champId,
      team: a.team,
      star: a.star,
      col: a.col,
      row: a.row,
      x: a.x,
      z: a.z,
      facing: a.facing,
      hp: a.hp,
      maxHp: a.maxHp,
      shield: a.shield,
      mana: Math.round(a.mana),
      maxMana: a.maxMana,
      alive: a.alive,
      items: a.items,
      ad: a.ad,
      ap: a.ap,
      armor: a.armor,
      mr: a.mr,
      attackSpeed: a.attackSpeed,
      critChance: Math.round(a.critChance * 100) / 100,
      durability: a.durability + a.juggExtra * (1 - a.hp / Math.max(1, a.maxHp)),
      lifesteal: a.lifesteal,
      dynamicStacks: this.getActorStacks(a),
      goldShield: a.btShieldUsed,
      songShield: this.kdaStars[a.team] >= 5 && a.traits.includes('K/DA') && this.combatElapsed < 16,
      hero: !!a.hero,
      lift: this.isMounted(a) ? 1.15 : 0,
      hidden: this.isRidingTruck(a),
      giant: !!a.giant,
      gilded: a.zhonyaUsed && a.invulnTimer > 0,
      statue: !!a.statue,
      sizeMul: a.giant ? 1.55 : this.isMounted(a) ? 0.9 : a.hero ? 1.18 : a.dragon ? 1.35 : 1,
      lying: a.hero === 'Renekton' && !!a.heroWaiting,
      launched: !!a.launched,
    }));
  }

  private getActorStacks(a: SimCombatActor): Array<{ label: string; value: string }> {
    const out: Array<{ label: string; value: string }> = [];
    if (a.hasGuinsoo) out.push({ label: '격노검 공격속도', value: `+${Math.round(a.guinsooStacks * (a.items.includes('DA_GuinsoosRagebladeRadiant') ? 16 : 7))}% (${a.guinsooStacks}초)` });
    if (a.hasArchangel) out.push({ label: '대천사 주문력', value: `+${Math.round(a.archangelStacks * 20)}% (${a.archangelStacks}중첩)` });
    if (a.hasKraken) out.push({ label: '크라켄 공격력', value: `+${Math.round(a.krakenStacks * 3.5 * 10) / 10}% (${a.krakenStacks}/15)` });
    if (a.hasTitans) out.push({ label: '거인 결의', value: `+${Math.round(a.titansStacks * 2)}% AD/AP (${a.titansStacks}/25)` });
    if (a.hasStrikers) out.push({ label: '선봉대 채찍', value: `+${Math.round(a.strikersStacks * 5)}% 피해증폭 (${a.strikersStacks}/4)` });
    if (a.swiftAsPer > 0) out.push({ label: '신속타격대', value: `+${Math.round(a.swiftStacks * a.swiftAsPer * 100)}% 공속 (${a.swiftStacks}/5)` });
    if (a.hasQuicksilver) out.push({ label: '수은 장식띠', value: a.quicksilverTimer > 0 ? `${a.quicksilverAs.toFixed(2)} 공속 · ${Math.ceil(a.quicksilverTimer)}초` : '종료' });
    if (a.hasHoJ) out.push({ label: '정의의 손길', value: a.hp / Math.max(1, a.maxHp) <= 0.5 ? '흡혈 24%' : 'AD/AP +36%' });
    if (a.kdaAsTimer > 0) out.push({ label: 'K/DA 공속', value: `+${Math.round(a.kdaAsBonus * 100)}% (${Math.ceil(a.kdaAsTimer)}초)` });
    if (this.viegoTakedowns.has(a.uid)) out.push({ label: '처치 관여', value: `${this.viegoTakedowns.get(a.uid)} · 검 ${10 + Math.floor(this.viegoTakedowns.get(a.uid)! / 8)}개` });
    if (a.throwables) out.push({ label: '투척 무기', value: `${a.throwables}/15` });
    if (a.beats) out.push({ label: '비트', value: `${a.beats}` });
    if (a.discoBuff) out.push({ label: '디스코', value: '공속 +125%' });
    if (a.slayerAsBase > 0) out.push({ label: '학살자', value: `잃은 체력 비례 최대 2배` });
    if (a.spellCastCount > 0) out.push({ label: '시전 횟수', value: `${a.spellCastCount}회` });
    return out;
  }

  public tick(dt: number): void {
    if (this.screen === 'playing') this.matchClock += dt;
    if (this.sideFights.length > 0 && this.isFighting()) this.tickSideFights(dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.roundBanner = null;
        this.hudDirty = true;
      }
    }
    // An item choice left open picks for itself.
    const offer = this.phase === 'carousel' ? undefined : this.quest.anvils[0];
    if (offer) {
      if (offer !== this.anvilOffer) this.anvilLeft = ANVIL_SECONDS;
      const shown = Math.ceil(this.anvilLeft);
      this.anvilLeft -= dt;
      if (Math.ceil(this.anvilLeft) !== shown) this.hudDirty = true;
      if (this.anvilLeft <= 0) this.chooseAnvil(offer[Math.floor(Math.random() * offer.length)]);
    }
    this.anvilOffer = offer;
    for (const n of this.upgradeNotices) {
      const [wait, left] = [n.in, n.left];
      if (n.in > 0) n.in -= dt;
      else n.left -= dt;
      if ((wait > 0 && n.in <= 0) || (left > 0 && n.left <= 0)) this.hudDirty = true;
    }
    if (this.upgradeNotices.some((n) => n.left <= 0)) this.upgradeNotices = this.upgradeNotices.filter((n) => n.left > 0);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.hudDirty = true;
      }
    }
    if (this.roundResultTimer > 0) {
      this.roundResultTimer -= dt;
      if (this.roundResultTimer <= 0) {
        this.roundResult = null;
        this.hudDirty = true;
      }
    }

    if (this.screen !== 'playing') return;

    if (this.mpTimeline) {
      this.tickLive(dt);
      const liveNow = performance.now();
      if (this.hudDirty && liveNow - this.lastHudEmit > 110) this.emitHud(false);
      return;
    }

    // Only push HUD updates when the visible timer second changes: avoids 60fps React re-renders.
    if (this.phase !== 'resolution') {
      const timerSecond = Math.ceil(this.timerSec);
      if (timerSecond !== this.lastHudSec) {
        this.lastHudSec = timerSecond;
        this.hudDirty = true;
      }
    }

    if (this.phase === 'carousel') {
      this.timerSec -= dt;
      this.carouselElapsed += dt;
      // Solo mode: AI bots are released in HP order and grab champions after their release delay.
      if (!this.mpRoomCode) this.simulateCarouselBots(this.carouselElapsed);
      const leftover = !this.carouselPicked && this.hasAugment('DA_HardBargain') && !this.mpRoomCode && this.getCarouselReleaseOrder().every((p) => p.isHuman || this.carouselBotPicked.has(p.id));
      if (this.carouselPicked && this.timerSec > 2.5 && this.getCarouselReleaseOrder().every((p) => p.isHuman || this.carouselBotPicked.has(p.id))) this.timerSec = 2.5;
      if (this.timerSec <= 0 && this.carouselPicked) this.advanceToNextRound(true);
      else if (this.timerSec <= 0 || leftover) {
        const first = this.carouselOffers.find((o) => !o.taken);
        if (first) {
          this.carouselRunTargetId = first.id;
          this.pickCarousel(first.id);
        }
        if (this.timerSec <= 0) this.timerSec = 0.05;
      }
    } else if (this.phase === 'planning' || this.phase === 'augment') {
      this.timerSec -= dt;
      if (this.timerSec <= 0) {
        // Out of time while still choosing: the first card is taken.
        if (this.phase === 'augment' && this.augmentChoices.length > 0) this.chooseAugment(this.augmentChoices[0].id);
        const curEntry = ROUND_SCHEDULE[this.scheduleIndex];
        if (curEntry?.type === 'opening') {
          this.advanceToNextRound(false);
        } else {
          this.startCombat();
        }
      }
    } else if (this.phase === 'combat') {
      this.timerSec -= dt;
      this.tickCombat(dt);
    } else if (this.phase === 'resolution') {
      this.resolutionTimer -= dt;
      if (this.resolutionTimer <= 0) {
        this.advanceToNextRound(false);
      }
    }

    const now = performance.now();
    if (this.hudDirty && now - this.lastHudEmit > 110) {
      this.emitHud(false);
    }
  }

  // Live multiplayer: every client follows the same server-time timeline (round / phase / countdown).
  private tickLive(dt: number): void {
    const startedAt = this.liveStartedAt ?? Date.now();
    const nowMs = this.mpNow ? this.mpNow() : Date.now();
    const elapsed = Math.max(0, (nowMs - startedAt) / 1000);
    const tl = getLiveTimelineState(elapsed);

    if (tl.phase === 'done') {
      if (this.liveFinished) return;
      this.liveFinished = true;
      if (this.phase === 'combat') {
        const enemies = this.combatActors.filter((a) => a.team === 'enemy' && a.alive).length;
        const players = this.combatActors.filter((a) => a.team === 'player' && a.alive).length;
        this.finishCombat(enemies === 0 || players > enemies, enemies);
      }
      if (this.screen === 'playing') {
        const aliveOthers = this.players.filter((p) => !p.isHuman && !p.eliminated && p.hp > 0);
        const victory = this.playerHp > 0 && (aliveOthers.length === 0 || aliveOthers.every((p) => p.hp <= this.playerHp));
        this.triggerGameOver(victory);
      }
      return;
    }

    if (tl.index > this.scheduleIndex) {
      // The shared clock already moved on: close the current round, then catch up round by round.
      if (this.phase === 'carousel') {
        // The shared carousel clock ran out (or skipped ahead): take the first remaining champion.
        const first = this.carouselOffers.find((o) => !o.taken);
        if (first) {
          this.grantedCarouselOffers.add(first.id);
          this.grantCarouselOffer(first);
        }
        this.carouselRunTargetId = null;
        this.bridge?.onCarouselRunTarget(null);
      } else if (this.phase === 'combat') {
        const enemies = this.combatActors.filter((a) => a.team === 'enemy' && a.alive).length;
        const players = this.combatActors.filter((a) => a.team === 'player' && a.alive).length;
        this.finishCombat(enemies === 0 || players > enemies, enemies);
      }
      if (this.screen !== 'playing') return;
      while (this.scheduleIndex < tl.index && this.screen === 'playing') {
        this.advanceToNextRound(false);
      }
      if (this.screen !== 'playing') return;
      if (tl.phase === 'combat' && this.phase !== 'combat') {
        if (this.phase === 'augment' && this.augmentChoices.length > 0) {
          this.chooseAugment(this.augmentChoices[0].id);
        }
        if (this.phase === 'planning') this.startCombat();
      }
    } else if (tl.index === this.scheduleIndex) {
      if (tl.phase === 'combat' && this.phase !== 'combat' && this.phase !== 'resolution') {
        if (this.phase === 'augment' && this.augmentChoices.length > 0) {
          this.chooseAugment(this.augmentChoices[0].id);
        }
        if (this.phase === 'planning') this.startCombat();
      }
    }

    // The shared clock owns the visible countdown in live matches.
    this.timerSec = Math.max(0, tl.remainingSec);
    this.timerTotalSec = Math.max(1, tl.totalSec);

    if (this.phase === 'carousel' && tl.phase === 'carousel') {
      this.carouselElapsed = Math.max(0, tl.totalSec - tl.remainingSec);
      this.simulateCarouselBots(this.carouselElapsed);
    }

    if (this.phase === 'combat') {
      this.tickCombat(dt);
    } else if (
      this.phase === 'augment' &&
      tl.phase === 'planning' &&
      tl.remainingSec <= 1
    ) {
      // If the player waits, auto-pick an augment so the shared round keeps moving.
      if (this.augmentChoices.length > 0) this.chooseAugment(this.augmentChoices[0].id);
    }

    const sec = Math.ceil(this.timerSec);
    if (sec !== this.lastHudSec) {
      this.lastHudSec = sec;
      this.hudDirty = true;
    }
  }

  /** Hero Annie rides on Tibbers' back: she takes no room on the floor and goes where he goes. */
  private isMounted(a: SimCombatActor): boolean {
    return a.hero === 'Annie' && a.untargetableTimer > 100;
  }

  private pickCombatTarget(actor: SimCombatActor, foes: SimCombatActor[]): SimCombatActor | null {
    const reachable = foes.filter((f) => f.alive && f.untargetableTimer <= 0);
    const unveiled = reachable.filter((f) => !((f.veil ?? 0) > 0));
    const targetable = unveiled.length > 0 ? unveiled : reachable;
    const pool = targetable.length > 0 ? targetable : foes.filter((f) => f.alive);
    if (pool.length === 0) return null;

    // Authentic TFT targeting: stay locked on the current target until it dies or becomes untargetable.
    const lockedId = this.lockedTargetUid.get(actor.uid);
    if (lockedId) {
      const existing = pool.find((f) => f.uid === lockedId);
      if (existing) return existing;
    }

    // Acquire the nearest living targetable enemy (distance-first, no tick-by-tick snapping to low-HP backliners).
    let best: SimCombatActor | null = null;
    let bestDist = Infinity;
    for (const f of pool) {
      // Tanks draw attacks: they win over an enemy that is only slightly closer.
      const d = worldDistance(actor.x, actor.z, f.x, f.z) - (CHAMPIONS[f.champId]?.role === 'tank' ? 0.8 : 0);
      if (d < bestDist) {
        bestDist = d;
        best = f;
      }
    }
    if (best) this.lockedTargetUid.set(actor.uid, best.uid);
    return best;
  }

  /** Hexes nobody may walk onto: every fighter holds the one it stands on or is walking to. */
  private takenHexes(except?: SimCombatActor): Set<string> {
    const taken = new Set<string>();
    for (const a of this.combatActors) if (a.alive && a !== except && a.heldX !== undefined && !this.isMounted(a)) taken.add(`${a.col},${a.row}`);
    for (const team of ['player', 'enemy'] as const) for (const h of this.instruments[team]) taken.add(`${h.col},${h.row}`);
    return taken;
  }

  private inHexRange(a: SimCombatActor, from: HexCoord, foe: SimCombatActor): boolean {
    return a.rangeWorld > 50 || hexDistance(from, foe) <= Math.max(1, Math.round(a.rangeWorld / 2.05));
  }

  /**
   * One tick of walking from hex to hex. Returns false once the fighter stands on its hex with the
   * target in reach, or when it has nowhere to go; nobody is ever pushed aside.
   */
  private walkHexes(a: SimCombatActor, target: SimCombatActor, foes: SimCombatActor[], reach: number): boolean {
    let left = reach;
    let moved = false;
    for (let i = 0; i < 3; i++) {
      const at = hexToWorld(a.col, a.row);
      const d = worldDistance(a.x, a.z, at.x, at.z);
      if (d > 0.001) {
        const k = Math.min(1, left / d);
        a.facing = Math.atan2(at.x - a.x, at.z - a.z);
        a.x = a.heldX = a.x + (at.x - a.x) * k;
        a.z = a.heldZ = a.z + (at.z - a.z) * k;
        moved = true;
        left -= d;
        if (left <= 0) return true;
      }
      if (this.inHexRange(a, a, target)) break;
      const taken = this.takenHexes(a);
      let way = hexStep(a, taken, (h) => this.inHexRange(a, h, target), target);
      if (!way.reached) {
        // Every hex around the target is taken: turn to an enemy that can be reached.
        const open = foes.filter((f) => f !== target && f.untargetableTimer <= 0 && !((f.veil ?? 0) > 0));
        const other = open.find((f) => this.inHexRange(a, a, f));
        const round = other ? null : hexStep(a, taken, (h) => open.some((f) => this.inHexRange(a, h, f)), target);
        const next = other ?? (round?.reached ? open.find((f) => this.inHexRange(a, round.reached!, f)) : undefined);
        if (next) {
          this.lockedTargetUid.set(a.uid, next.uid);
          if (other) return true;
          way = round!;
        }
      }
      if (!way.step) return !this.inHexRange(a, a, target);
      a.col = way.step.col;
      a.row = way.step.row;
    }
    if (moved) a.facing = Math.atan2(target.x - a.x, target.z - a.z);
    return false;
  }

  /** Fighters that a skill has moved, or that have just appeared, take the nearest free hex. */
  private settleHexes(): void {
    for (const a of this.combatActors) {
      if (!a.alive || this.isMounted(a)) {
        // Whoever comes back finds a new hex.
        a.heldX = a.heldZ = undefined;
        continue;
      }
      if (a.heldX !== undefined && Math.abs(a.x - a.heldX) < 0.001 && Math.abs(a.z - a.heldZ!) < 0.001) continue;
      const hex = nearestFreeHex(a.x, a.z, this.takenHexes(a));
      if (!hex) continue;
      a.col = hex.col;
      a.row = hex.row;
      const at = hexToWorld(hex.col, hex.row);
      a.x = a.heldX = at.x;
      a.z = a.heldZ = at.z;
    }
  }

  private tickCombat(dt: number): void {
    const alivePlayers = this.combatActors.filter((a) => a.team === 'player' && a.alive);
    const aliveEnemies = this.combatActors.filter((a) => a.team === 'enemy' && a.alive);

    const bothAlive = alivePlayers.length > 0 && aliveEnemies.length > 0;
    if (!bothAlive) {
      this.finishCombat(alivePlayers.length > 0 && aliveEnemies.length === 0, aliveEnemies.length);
      return;
    }
    if (this.timerSec <= 0) {
      if (!this.overtime && !this.mpTimeline) {
        this.beginOvertime();
      } else {
        // Overtime expired with both boards still alive: the round is a draw and counts as a loss for the player.
        this.finishCombat(false, aliveEnemies.length);
        return;
      }
    }

    for (const a of this.combatActors) {
      if (!a.alive) continue;
      if (a.stunTimer > 0) a.stunTimer = Math.max(0, a.stunTimer - dt);
      if (a.burnTimer > 0) {
        a.burnTimer -= dt;
        if (a.burnTimer <= 0) a.burnDmgPerSec = 0;
      }
      if (a.woundTimer > 0) a.woundTimer = Math.max(0, a.woundTimer - dt);
      this.tickTimedEffects(a, dt);
      if (a.armorShredTimer > 0) a.armorShredTimer = Math.max(0, a.armorShredTimer - dt);
      if (a.mrShredTimer > 0) a.mrShredTimer = Math.max(0, a.mrShredTimer - dt);
      if (a.edgeShieldTimer > 0) a.edgeShieldTimer = Math.max(0, a.edgeShieldTimer - dt);
      if (a.kdaAsTimer > 0) a.kdaAsTimer = Math.max(0, a.kdaAsTimer - dt);
      if (a.hasArchangel) {
        a.archangelTimer += dt;
        if (a.archangelTimer >= 5) {
          a.archangelTimer -= 5;
          a.archangelStacks += 1;
          this.bridge?.onVfx({
            kind: 'spell',
            champId: 'fx_power',
            fromX: a.x,
            fromZ: a.z,
            toX: a.x,
            toZ: a.z,
            color: '#9b7bff',
          });
        }
      }
      if (a.hasQuicksilver && a.quicksilverTimer > 0) {
        a.quicksilverTimer = Math.max(0, a.quicksilverTimer - dt);
        const qsRadiant = a.items.includes('DA_QuicksilverRadiant');
        const qsPerSec = qsRadiant ? 0.06 : 0.03;
        a.quicksilverAs = Math.min(qsRadiant ? 2.7 : 0.54, a.quicksilverAs + qsPerSec * dt);
      }
      if (a.hasDClaw) {
        a.dclawTimer += dt;
        if (a.dclawTimer >= 2) {
          a.dclawTimer -= 2;
          this.healActor(a, a, a.maxHp * (a.items.includes('DA_DragonsClawRadiant') ? 0.05 : 0.025), true);
        }
      }
      if (a.swiftAsPer > 0) {
        a.swiftTimer += dt;
        if (a.swiftTimer >= 2) {
          a.swiftTimer -= 2;
          if (a.swiftStacks < 5) a.swiftStacks += 1;
        }
      }
      // Special champion timers (Gwen mist, Rell mount heal, Soul Awakening, Focused Fire, Electro cooldown).
      if (a.untargetableTimer > 0) a.untargetableTimer = Math.max(0, a.untargetableTimer - dt);
      if (a.electroCd > 0) a.electroCd = Math.max(0, a.electroCd - dt);
      if (a.rellHealLeft > 0) {
        const healAmt = Math.min(a.rellHealLeft, a.maxHp * (dt / 1.5));
        const healed = this.healActor(a, a, healAmt, false);
        a.rellHealLeft = Math.max(0, a.rellHealLeft - healed);
      }
      if (a.hasSoulAwakening && !a.soulMaxed) {
        a.soulTimer += dt;
        if (a.soulTimer >= 1) {
          a.soulTimer -= 1;
          if (a.soulStacks < 10) {
            a.soulStacks += 1;
            if (a.soulStacks >= 10) {
              a.soulMaxed = true;
              a.trueDmgBonus += 0.10;
              this.bridge?.onVfx({ kind: 'spell', champId: 'fx_soul', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#9b7bff' });
            }
            this.refreshActorDerived(a);
          }
        }
      }
      if (a.hasFocusedFire) {
        a.focusedFireTimer += dt;
        if (a.focusedFireTimer >= 5 && a.focusedFireStacks < 5) {
          a.focusedFireTimer -= 5;
          a.focusedFireStacks += 1;
          this.refreshActorDerived(a);
        }
      }
      // Producer Sona passive: every 3s gain mana, hit the nearest 3/3/10 enemies, shield 2/2/5 allies.
      if (a.champId === 'DA_Sona19' && a.alive) {
        a.sonaTimer += dt;
        if (a.sonaTimer >= 3 && a.stunTimer <= 0) {
          a.sonaTimer -= 3;
          const si = Math.max(0, Math.min(2, a.star - 1));
          this.gainMana(a, [30, 30, 100][si]);
          const apScale = a.ap / 100;
          const bolt = Math.max(1, Math.round([120, 180, 1000][si] * apScale));
          const nearFoes = this.combatActors
            .filter((f) => f.alive && f.team !== a.team)
            .sort((x, y) => worldDistance(a.x, a.z, x.x, x.z) - worldDistance(a.x, a.z, y.x, y.z))
            .slice(0, a.star >= 3 ? 10 : 3);
          for (const f of nearFoes) this.applyDamage(a, f, bolt, 'magic', { isSkill: true });
          const lowAllies = this.combatActors
            .filter((x) => x.alive && x.team === a.team)
            .sort((x, y) => x.hp / Math.max(1, x.maxHp) - y.hp / Math.max(1, y.maxHp))
            .slice(0, a.star >= 3 ? 5 : 2);
          const shieldAmt = Math.max(1, Math.round([40, 65, 9999][si] * apScale));
          for (const x of lowAllies) this.addShield(a, x, shieldAmt, '소나', a.star >= 3 ? 10 : 3);
          this.bridge?.onVfx({ kind: 'spell', champId: 'fx_feat', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#7fd7ff' });
        }
      }
      // Artifact / Radiant timers and passives.
      if (a.invulnTimer > 0) a.invulnTimer = Math.max(0, a.invulnTimer - dt);
      if (a.brambleCd > 0) a.brambleCd = Math.max(0, a.brambleCd - dt);
      if (a.lightshieldTimer > 0) a.lightshieldTimer = Math.max(0, a.lightshieldTimer - dt);
      if (a.items.includes('DA_Artifact_VoidGauntlet')) {
        a.voidStored += a.maxHp * 0.025 * dt;
      }
      if (a.items.includes('DA_Artifact_MogulsMail') && a.mogulStacks >= 35) {
        a.mogulTimer += dt;
        if (a.mogulTimer >= 11) {
          a.mogulTimer -= 11;
          if (a.team === 'player') {
            this.gold += 1;
            this.bridge?.onVfx({ kind: 'spell', champId: 'fx_gold', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ffd36b', text: '+1' });
          }
        }
      }
      if (a.items.includes('DA_Item_Artifact_TalismanOfAscension') && !a.talismanDone) {
        a.talismanTimer += dt;
        if (a.talismanTimer >= 22) {
          a.talismanDone = true;
          const bonusHp = Math.round(a.maxHp * 1.0);
          a.maxHp += bonusHp;
          a.hp += bonusHp;
          a.manaRegen += 12;
          a.dmgAmp += 1.2;
          this.bridge?.onVfx({ kind: 'spell', champId: 'fx_ascend', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ffd36b' });
        }
      }
      if (a.manazaneTimer > 0) {
        const manaGain = Math.min(a.manazaneTimer, dt) * 22;
        a.manazaneTimer = Math.max(0, a.manazaneTimer - dt);
        this.gainMana(a, manaGain);
      }
      if (a.items.includes('DA_Artifact_DeathsDefiance') && a.delayedDmg > 0.5) {
        const drain = Math.min(Math.max(0, a.hp - 1), a.delayedDmg * 0.25 * dt);
        a.hp -= drain;
        a.delayedDmg = Math.max(0, a.delayedDmg - drain);
      }
      const hasDawnShield = a.items.includes('DA_Artifact_AegisOfDawn');
      const hasDuskShield = a.items.includes('DA_Artifact_AegisOfDusk');
      if (hasDawnShield || hasDuskShield) {
        const interval = hasDawnShield && hasDuskShield ? 1.25 : 2.5;
        const stageNow = ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1;
        if (hasDawnShield) {
          a.dawnTimer += dt;
          if (a.dawnTimer >= interval) {
            a.dawnTimer -= interval;
            const adjacent = this.combatActors.filter(
              (f) => f.alive && f.team !== a.team && hexDistance({ col: a.col, row: a.row }, { col: f.col, row: f.row }) <= 1,
            );
            for (const f of adjacent.slice(0, 3)) {
              f.baseArmor = Math.max(0, f.baseArmor - 3);
              a.baseArmor += 3;
            }
            this.refreshActorDerived(a);
            const healAmt = Math.round(a.armor * 1.2 + stageNow * 30);
            const ally = this.combatActors
              .filter((x) => x.alive && x.team === a.team)
              .sort((x, y) => x.hp / Math.max(1, x.maxHp) - y.hp / Math.max(1, y.maxHp))[0] ?? a;
            this.healActor(a, ally, healAmt, true);
          }
        }
        if (hasDuskShield) {
          a.duskTimer += dt;
          if (a.duskTimer >= interval) {
            a.duskTimer -= interval;
            const adjacent = this.combatActors.filter(
              (f) => f.alive && f.team !== a.team && hexDistance({ col: a.col, row: a.row }, { col: f.col, row: f.row }) <= 1,
            );
            for (const f of adjacent.slice(0, 3)) {
              f.baseMr = Math.max(0, f.baseMr - 3);
              a.baseMr += 3;
            }
            for (const f of adjacent.slice(0, 2)) {
              this.applyDamage(a, f, a.baseMr * 0.3 + stageNow * 35, 'magic', { isSkill: true });
            }
          }
        }
      }
      if (a.items.includes('DA_Artifact_LightshieldCrest')) {
        a.lightshieldTimer += dt;
        if (a.lightshieldTimer >= 3) {
          a.lightshieldTimer -= 3;
          const ally = this.combatActors
            .filter((x) => x.alive && x.team === a.team)
            .sort((x, y) => x.hp / Math.max(1, x.maxHp) - y.hp / Math.max(1, y.maxHp))[0];
          if (ally) this.addShield(a, ally, (a.armor + a.mr) * 0.7, '라이트실드');
        }
      }
      if (a.items.includes('DA_Artifact_EternalPact')) {
        a.eternalTimer += dt;
        if (a.eternalTimer >= 6) {
          a.eternalTimer -= 6;
          const bond = this.combatActors.find((x) => x.uid === a.bondUid && x.alive);
          if (bond) this.addShield(a, bond, a.ap * 2, '서약');
        }
      }
      if (a.hasSpiritVisage) {
        a.spiritTimer += dt;
        if (a.spiritTimer >= 1) {
          a.spiritTimer -= 1;
          const missingHp = a.maxHp - a.hp;
          if (missingHp > 0) this.healActor(a, a, missingHp * (a.items.includes('DA_SpiritVisage_Radiant') ? 0.04 : 0.02), false);
        }
      }
      if (a.hasSunfire) {
        a.sunfireTimer += dt;
        if (a.sunfireTimer >= 2) {
          a.sunfireTimer -= 2;
          const near = this.combatActors
            .filter(
              (f) => f.alive && f.team !== a.team && hexDistance({ col: a.col, row: a.row }, { col: f.col, row: f.row }) <= 2,
            )
            .sort((x, y) => x.burnTimer - y.burnTimer || worldDistance(a.x, a.z, x.x, x.z) - worldDistance(a.x, a.z, y.x, y.z))[0];
          if (near) this.applyBurn(near, a.items.includes('DA_SunfireCape_Radiant') ? 0.02 : 0.01, true, 10);
        }
      }
    }

    // Augment team timers: Ascension (12s) and Corrosion (every 2s on the enemy front two rows).
    const hasCombatAug = (id: string): boolean => this.augments.some((a) => a.id === id);
    if (!this.ascensionGiven && (hasCombatAug('DA_Ascension') || hasCombatAug('DA_PartialAscension'))) {
      this.ascensionTimer += dt;
      if (this.ascensionTimer >= 12) {
        this.ascensionGiven = true;
        const amp = hasCombatAug('DA_Ascension') ? 0.35 : 0.20;
        for (const a of this.combatActors) {
          if (a.alive && a.team === 'player' && !a.ascensionDone) {
            a.ascensionDone = true;
            a.dmgAmp += amp;
          }
        }
        this.showToast(`초월 발동: 아군 피해 증폭 +${Math.round(amp * 100)}%`);
      }
    }
    if (hasCombatAug('DA_Corrosion')) {
      this.corruptionTimer += dt;
      if (this.corruptionTimer >= 2) {
        this.corruptionTimer -= 2;
        for (const f of this.combatActors) {
          if (f.alive && f.team === 'enemy' && (f.row === 2 || f.row === 3)) {
            f.baseArmor = Math.max(0, f.baseArmor - 3);
            f.baseMr = Math.max(0, f.baseMr - 3);
          }
        }
        this.refreshAllActors();
      }
    }
    // Periodic timers: burns (0.5s), Disco regen (1s), Beach Pop (3s).
    this.regenTickTimer += dt;
    if (this.regenTickTimer >= 0.5) {
      this.regenTickTimer -= 0.5;
      for (const a of this.combatActors) {
        if (!a.alive || a.burnTimer <= 0 || a.burnDmgPerSec <= 0) continue;
        this.dealRawDamage(a, a.burnDmgPerSec * 0.5, 'true');
      }
    }
    for (const team of ['player', 'enemy'] as const) {
      const traits = team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
      const allies = this.combatActors.filter((a) => a.alive && a.team === team);
      const discoCount = traits.find((t) => t.id === '디스코')?.count ?? 0;
      const beachCount = traits.find((t) => t.id === '비치 팝')?.count ?? 0;
      const managerCount = traits.find((t) => t.id === '매니저')?.count ?? 0;
      let spotlightActor: SimCombatActor | null = null;
      const hexManager = this.hasManagerHexes() ? allies.find((al) => al.team === 'player' && onManagerHex(al)) : undefined;
      if (hexManager && managerCount >= 2) {
        spotlightActor = hexManager;
      } else if (managerCount >= 2 && allies.length > 0) {
        spotlightActor = allies[0];
        for (const al of allies) {
          const alCost = CHAMPIONS[al.champId]?.cost ?? 0;
          const spCost = CHAMPIONS[spotlightActor.champId]?.cost ?? 0;
          if (al.items.length > spotlightActor.items.length || (al.items.length === spotlightActor.items.length && alCost > spCost)) {
            spotlightActor = al;
          }
        }
      }
      for (const a of allies) {
        if (spotlightActor && a.uid === spotlightActor.uid && managerCount >= 2) {
          a.managerTimer += dt;
          if (a.managerTimer >= 5) {
            a.managerTimer -= 5;
            // A spotlight on a manager hex is 50% stronger.
            const boost = a.uid === hexManager?.uid ? 1.5 : 1;
            a.adPct += 0.06 * boost;
            a.apPct += 0.06 * boost;
            if (managerCount >= 3) this.gainMana(a, 8 * boost);
            this.refreshActorDerived(a);
            if (managerCount >= 4 && a.team === 'player') {
              this.gold += 1;
              this.bridge?.onVfx({ kind: 'spell', champId: 'fx_gold', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ffd452', text: '+1' });
              this.addManagerGold(1);
            } else {
              this.bridge?.onVfx({ kind: 'spell', champId: 'fx_spotlight', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#f0b841' });
            }
          }
        }
        if (discoCount >= 1) {
          this.healActor(a, a, a.maxHp * 0.008 * dt, false);
        }
        if (beachCount >= 3 && this.instruments[team].some((spot) => hexDistance(spot, a.startHex ?? a) === 1)) {
          a.beachTimer += dt;
          if (a.beachTimer >= 3) {
            a.beachTimer -= 3;
            const healed = this.healActor(a, a, a.maxHp * 0.02, false);
            if (healed > 0) {
              this.bridge?.onVfx({ kind: 'heal', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#7ff0c8', text: `+${healed}` });
            }
            if (a.traits.includes('비치 팝')) {
              this.gainMana(a, beachCount >= 5 ? 9 : 5);
            }
          }
        }
        // Beach Pop 7: an ocean breeze every 10s.
        if (beachCount >= 7 && a.traits.includes('비치 팝') && Math.floor(this.combatElapsed / 10) > Math.floor((this.combatElapsed - dt) / 10)) {
          this.healActor(a, a, a.maxHp * 0.2, true);
          this.gainMana(a, 30);
        }
        const shroud = a.items.includes('DA_EvenshroudRadiant') ? 3 : a.items.includes('DA_Evenshroud') ? 2 : 0;
        if (shroud > 0) {
          // Evenshroud sunders every enemy within reach for as long as it stays there.
          for (const f of this.combatActors) {
            if (!f.alive || f.team === a.team || hexDistance({ col: a.col, row: a.row }, { col: f.col, row: f.row }) > shroud) continue;
            f.armorShredPct = Math.max(f.armorShredPct, 0.3);
            f.armorShredTimer = Math.max(f.armorShredTimer, 0.25);
          }
        }
        if (a.hasIonicItem || a.items.includes('DA_IonicSparkRadiant')) {
          const foes = this.combatActors.filter((f) => f.alive && f.team !== a.team);
          for (const f of foes) {
            if (hexDistance({ col: a.col, row: a.row }, { col: f.col, row: f.row }) <= 2) {
              f.mrShredPct = Math.max(f.mrShredPct, 0.3);
              f.mrShredTimer = Math.max(f.mrShredTimer, 0.25);
            }
          }
        }
      }
    }

    this.refreshAllActors();
    for (const a of this.combatActors) a.targetCount = 0;
    this.tickPendingCasts(dt);
    this.tickPendingHits(dt);
    this.combatElapsed += dt;
    if (this.combatElapsed >= 10 && this.combatElapsed - dt < 10) this.tacticianGold('DA_TacticiansCape', this.combatActors.filter((a) => a.alive));
    this.tickAugmentTimers(dt);
    this.unlockStats.captivatedSeconds += dt * this.combatActors.filter((a) => a.alive && a.team === 'enemy' && this.isCaptivated(a)).length;
    this.tickInfernalIdols(dt);
    this.tickKda(dt);
    this.tickBands(dt);
    this.tickChampionPassives(dt);
    this.tickSpellNumbers(dt);
    this.settleHexes();

    for (const actor of this.combatActors) {
      if (!actor.alive) continue;
      if (actor.stunTimer > 0 || actor.heroWaiting) continue;
      if (actor.castLockTimer > 0) {
        // Held in the real cast animation: no moving or auto-attacking until it finishes.
        actor.castLockTimer = Math.max(0, actor.castLockTimer - dt);
        continue;
      }

      // Re-read the living enemies every actor turn: dead units are never attacked or targeted.
      const foes = this.combatActors.filter((a) => a.alive && a.team !== actor.team);
      if (foes.length === 0) continue;
      const def = CHAMPIONS[actor.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
      const target = this.pickCombatTarget(actor, foes);
      if (!target) continue;
      target.targetCount += 1;
      this.refreshActorDerived(actor);
      const bestDist = worldDistance(actor.x, actor.z, target.x, target.z);
      actor.facing = Math.atan2(target.x - actor.x, target.z - actor.z);

      let moving = false;
      if (this.isMounted(actor)) moving = bestDist > actor.rangeWorld;
      else {
        // The Choreographer emblem speeds up the back rows, and Nunu gets faster with every cast and Fighter Flight speeds up its roles (all amounts estimated).
        const quick = (actor.items.includes('DA_Choreographer19_Emblem') && actor.backLine ? 0.2 : 0) + (actor.champId === 'DA_Nunu19' ? Math.min(1, actor.spellCastCount * 0.2) : 0)
          + (isSkirmisher(actor.champId) && (this.teamHas(actor.team, 'DA_FighterFlight') || this.teamHas(actor.team, 'DA_FighterFlightII')) ? (actor.hp < actor.maxHp * 0.5 ? 0.4 : 0.2) : 0);
        moving = this.walkHexes(actor, target, foes, (def.role === 'fighter' || def.role === 'reaper' ? 3.9 : 3.5) * (1 + quick) * dt);
      }

      if (!moving) {
        actor.cooldown -= dt;
        if (actor.cooldown <= 0) {
          const role = def.role;
          if (actor.champId === 'DA_Gnar19') {
            // Every third basic attack is a boulder.
            actor.mana += 1;
            if (actor.mana >= actor.maxMana) {
              this.beginSpellCast(actor, target);
              actor.mana = 0;
            } else this.performAttack(actor, target);
            actor.cooldown = 1 / actor.attackSpeed;
          } else if (actor.maxMana > 0 && actor.mana >= actor.maxMana) {
            const spent = actor.maxMana;
            this.beginSpellCast(actor, target);
            actor.mana = 0;
            this.emblemCast(actor, spent);
            actor.cooldown = actor.champId === 'DA_Jhin19' ? 1 / actor.attackSpeed : Math.max(0.45, 0.75 / actor.attackSpeed);
          } else {
            this.performAttack(actor, target);
            const shojinGain = actor.items.includes('DA_SpearOfShojinRadiant') ? 10 : actor.hasShojin ? 5 : 0;
            const nashorGain = actor.items.includes('DA_NashorsToothRadiant') ? 4 : actor.hasNashor ? 2 : 0;
            this.gainMana(actor, (role ? ROLE_ATTACK_MANA[role] : 10) + (role === 'specialist' ? 0 : shojinGain + nashorGain));
            actor.cooldown = 1 / actor.attackSpeed;
          }
          this.refreshActorDerived(actor);
        }
      }
    }

    this.settleHexes();

    // Live HUD refresh for the selected unit's stack numbers.
    this.combatStatsTimer += dt;
    if (this.combatStatsTimer >= 0.15) {
      this.combatStatsTimer = 0;
      if (this.selectedUnitUid) this.hudDirty = true;
    }
    this.bridge?.onSyncCombat(this.toCombatSnapshots());
  }

  /** On-hit effects for skill hits that replace basic attacks, at `eff` effectiveness. */
  private applyOnHit(attacker: SimCombatActor, target: SimCombatActor, eff: number): void {
    if (!target.alive) return;
    if (attacker.hasKraken) attacker.krakenStacks = Math.min(15, attacker.krakenStacks + 1);
    if (attacker.hasTitans) {
      attacker.titansStacks = Math.min(25, attacker.titansStacks + 1);
      this.checkTitansMax(attacker);
    }
    const stage = ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1;
    if (attacker.items.includes('DA_Artifact_HellfireHatchet')) this.applyDamage(attacker, target, attacker.maxHp * 0.03 * eff, 'physical', {});
    if (attacker.items.includes('DA_Artifact_WitsEnd')) this.applyDamage(attacker, target, (45 + stage * 25 + attacker.ap * 0.1) * eff, 'magic', {});
    if (attacker.items.includes('DA_Artifact_TitanicHydra')) this.applyDamage(attacker, target, (attacker.maxHp * 0.02 + attacker.ad * 0.04) * 0.5 * eff, 'physical', {});
    if (attacker.items.includes('DA_Artifact_StatikkShiv') && ++attacker.statikkCount % 3 === 0) {
      for (const f of this.combatActors.filter((a) => a.alive && a.team !== attacker.team).slice(0, 6)) {
        this.applyDamage(attacker, f, (15 + attacker.ap * 0.35) * eff, 'magic', {});
      }
    }
    this.refreshActorDerived(attacker);
  }

  private performAttack(attacker: SimCombatActor, target: SimCombatActor): void {
    // Producer Sona cannot attack; her passive pulses at 3-second intervals instead.
    if (attacker.champId === 'DA_Sona19') return;
    const def = CHAMPIONS[attacker.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    const stageNow = ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1;
    this.refreshActorDerived(attacker);
    if (attacker.dragon && (attacker.dragonHits = (attacker.dragonHits ?? 0) + 1) % 3 === 0) {
      const breath = ([100, 150, 3000][Math.max(0, Math.min(2, attacker.star - 1))] * attacker.ap) / 100;
      for (const f of this.combatActors.filter((o) => o.alive && o.team !== attacker.team && worldDistance(target.x, target.z, o.x, o.z) <= 2.2)) {
        this.applyDamage(attacker, f, breath, 'magic', {});
      }
    }
    attacker.attackCount = (attacker.attackCount ?? 0) + 1;
    if (attacker.hero === 'Olaf') {
      this.bridge?.onVfx({ kind: 'attack', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#ff6036' });
    }
    // Fishbones: basic attacks target a random enemy instead of the current target.
    if (attacker.items.includes('DA_Artifact_Fishbones')) {
      const pool = this.combatActors.filter((a) => a.alive && a.team !== attacker.team);
      if (pool.length > 0) target = pool[Math.floor(Math.random() * pool.length) % pool.length];
    }
    const starIdx = Math.max(0, Math.min(2, attacker.star - 1));
    const isCrit = Math.random() < attacker.critChance;
    // Renegade emblem: half of the critical hits deal 40% more.
    const critMult = isCrit ? attacker.critMultiplier + (attacker.items.includes('DA_Renegade19_Emblem') && Math.random() < 0.5 ? 0.4 : 0) : 1;
    const rawDmg = attacker.ad * critMult;
    let dmg: number;
    const tfCardAttack = attacker.champId === 'DA_TwistedFate19' && attacker.tfCardsLeft > 0;
    if (tfCardAttack) {
      // Twisted Fate active: the next 5 attacks are cards (magic damage to target + 2 nearby enemies).
      attacker.tfCardsLeft -= 1;
      const apScale = attacker.ap / 100;
      const cardDmg = Math.max(1, Math.round([125, 190, 2000][starIdx] * apScale));
      const sideDmg = Math.max(1, Math.round([30, 45, 1000][starIdx] * apScale));
      dmg = this.applyDamage(attacker, target, cardDmg, 'magic', { isSkill: true });
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_card', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#ff5f87', text: `${dmg}` });
      const near = this.combatActors
        .filter((f) => f.alive && f.team !== attacker.team && f.uid !== target.uid)
        .sort((a, b) => worldDistance(target.x, target.z, a.x, a.z) - worldDistance(target.x, target.z, b.x, b.z))
        .slice(0, 2);
      for (const f of near) {
        const sd = this.applyDamage(attacker, f, sideDmg, 'magic', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_card', fromX: attacker.x, fromZ: attacker.z, toX: f.x, toZ: f.z, color: '#ffb347', text: `${sd}` });
      }
      this.refreshActorDerived(attacker);
    } else if (attacker.champId === 'DA_Jhin19') {
      dmg = this.jhinAttack(attacker, target, starIdx, isCrit, critMult);
    } else if (attacker.morde) {
      const ap = attacker.ap / 100;
      dmg = this.applyDamage(attacker, target, this.skillNum(attacker, [315, 500, 3000], starIdx) * critMult, 'magic', { isBasic: true, crit: isCrit });
      for (const f of this.combatActors) {
        if (f.alive && f.team !== attacker.team && f !== target && worldDistance(target.x, target.z, f.x, f.z) <= 3.6) {
          this.applyDamage(attacker, f, this.skillNum(attacker, [70, 105, 1500], starIdx), 'magic', { isSkill: true });
        }
      }
    } else {
      dmg = this.applyDamage(attacker, target, rawDmg, 'physical', { isBasic: true, crit: isCrit });
    }
    // Infernal Idol: every third attack is a slam down the line that also heals it.
    if (attacker.champId === INFERNAL_IDOL_ID && attacker.attackCount % 3 === 0) {
      const dx = target.x - attacker.x;
      const dz = target.z - attacker.z;
      const len = Math.hypot(dx, dz) || 1;
      const slam = Math.round(attacker.baseAd * 1.25);
      for (const f of this.combatActors) {
        if (!f.alive || f.team === attacker.team) continue;
        const along = ((f.x - attacker.x) * dx + (f.z - attacker.z) * dz) / len;
        const off = Math.abs((f.x - attacker.x) * dz - (f.z - attacker.z) * dx) / len;
        if (along > 0 && along <= HEX_WIDTH * 3.2 && off <= HEX_WIDTH / 2) this.applyDamage(attacker, f, slam, 'physical', { isSkill: true });
      }
      this.healActor(attacker, attacker, attacker.baseAd * 0.8);
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_beatline', fromX: attacker.x, fromZ: attacker.z, toX: attacker.x + (dx / len) * HEX_WIDTH * 3, toZ: attacker.z + (dz / len) * HEX_WIDTH * 3, color: '#ff5a1f' });
    }
    this.attackPassives(attacker, target, starIdx);
    // Rell (Beat Drop): every 3rd basic attack blasts a line for a % of armor + MR.
    if (attacker.champId === 'DA_Rell19' && attacker.traits.includes('비트의 대가') && !tfCardAttack) {
      attacker.rellAttackCount += 1;
      if (attacker.rellAttackCount % 3 === 0 && target.alive) {
        const mult = attacker.star >= 3 ? 5.0 : attacker.star === 2 ? 1.05 : 0.7;
        const lineDmg = (attacker.armor + attacker.mr) * mult;
        const extraFoes = this.combatActors
          .filter((f) => f.alive && f.team !== attacker.team && f.uid !== target.uid)
          .sort((a, b) => worldDistance(target.x, target.z, a.x, a.z) - worldDistance(target.x, target.z, b.x, b.z))
          .slice(0, 2);
        this.applyDamage(attacker, target, lineDmg, 'magic', { isSkill: true });
        for (const f of extraFoes) this.applyDamage(attacker, f, lineDmg, 'magic', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_beatline', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#ff7bd5', text: `${Math.round(lineDmg)}` });
      }
    }

    // On-attack stacking items (numbers update live in the inspector).
    if (attacker.hasKraken) attacker.krakenStacks = Math.min(15, attacker.krakenStacks + 1);
    if (attacker.hasTitans) {
      attacker.titansStacks = Math.min(25, attacker.titansStacks + 1);
      this.checkTitansMax(attacker);
    }
    if (attacker.hasStrikers && isCrit) {
      attacker.strikersStacks = Math.min(4, attacker.strikersStacks + 1);
      attacker.strikersLeft = 5;
    }
    if (attacker.items.includes('DA_Artifact_NavoriFlickerblade')) {
      attacker.navoriCount += 1;
      attacker.navoriStacks = Math.min(15, attacker.navoriStacks + 1);
    }
    // Artifact on-hit effects.
    if (attacker.items.includes('DA_Artifact_LichBane') && attacker.lichArmed && target.alive) {
      attacker.lichArmed = false;
      // Patch 19.2: damage by stage.
      const lichDmg = Math.round([175, 175, 275, 375, 475, 575][Math.min(6, Math.max(1, stageNow)) - 1] + attacker.ap * 0.2);
      const ld = this.applyDamage(attacker, target, lichDmg, 'magic', { isSkill: true });
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_lichbane', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#b58cff', text: `${ld}` });
    }
    if (attacker.items.includes('DA_Artifact_HellfireHatchet') && target.alive) {
      this.applyDamage(attacker, target, attacker.maxHp * 0.03, 'physical', {});
    }
    if (attacker.items.includes('DA_Artifact_WitsEnd') && target.alive) {
      const wd = this.applyDamage(attacker, target, 45 + stageNow * 25 + attacker.ap * 0.1, 'magic', {});
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_witsend', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#b48cff', text: `${wd}` });
    }
    if (attacker.items.includes('DA_Artifact_TitanicHydra')) {
      const titanic = attacker.maxHp * 0.02 + attacker.ad * 0.04;
      const splash = this.combatActors.filter(
        (f) => f.alive && f.team !== attacker.team && f.uid !== target.uid && hexDistance({ col: target.col, row: target.row }, { col: f.col, row: f.row }) <= 1,
      );
      for (const f of splash) this.applyDamage(attacker, f, titanic, 'physical', {});
      if (target.alive) this.applyDamage(attacker, target, titanic * 0.5, 'physical', {});
    }
    if (attacker.items.includes('DA_Artifact_StatikkShiv')) {
      attacker.statikkCount += 1;
      if (attacker.statikkCount % 3 === 0) {
        const boltDmg = 15 + attacker.ap * 0.35;
        const targetsBolt = this.combatActors
          .filter((a) => a.alive && a.team !== attacker.team)
          .sort((a, b) => worldDistance(target.x, target.z, a.x, a.z) - worldDistance(target.x, target.z, b.x, b.z))
          .slice(0, 6);
        // The chain runs from enemy to enemy.
        let link: { x: number; z: number } = attacker;
        for (const f of targetsBolt) {
          this.applyDamage(attacker, f, boltDmg, 'magic', {});
          this.bridge?.onVfx({ kind: 'spell', champId: 'fx_statikk', fromX: link.x, fromZ: link.z, toX: f.x, toZ: f.z, color: '#ffd23a', text: `${Math.round(boltDmg)}` });
          link = { x: f.x, z: f.z };
        }
      }
    }
    if (attacker.items.includes('DA_Artifact_SilvermereDawn') && target.alive) {
      this.applyStun(attacker, target, 0.8);
    }
    if (attacker.items.includes('DA_Artifact_GamblersBlade') && Math.random() < 0.06) {
      if (attacker.team === 'player') {
        this.gold += 1;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_gold', fromX: attacker.x, fromZ: attacker.z, toX: attacker.x, toZ: attacker.z, color: '#ffd36b', text: '+1' });
      }
    }
    this.refreshActorDerived(attacker);

    const teamTraits = attacker.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
    // Trickshot: bounce to nearby enemies for a % of the attack damage.
    const trickCount = teamTraits.find((t) => t.id === '재주꾼')?.count ?? 0;
    if (attacker.traits.includes('재주꾼') && trickCount >= 2 && target.alive) {
      const idx = Math.min(2, Math.max(0, trickCount - 2));
      const pct = [0.22, 0.3, 0.3][idx];
      const others = this.combatActors
        .filter((a) => a.alive && a.team !== attacker.team && a.uid !== target.uid)
        .sort((a, b) => worldDistance(target.x, target.z, a.x, a.z) - worldDistance(target.x, target.z, b.x, b.z));
      const bounces = Math.min(others.length, trickCount >= 4 ? 2 : 1);
      for (let i = 0; i < bounces; i++) {
        const b = others[i];
        if (!b.alive) continue;
        const bd = this.applyDamage(attacker, b, rawDmg * pct, 'physical', {});
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_ricochet', fromX: target.x, fromZ: target.z, toX: b.x, toZ: b.z, color: '#ffd36b', text: `${bd}` });
      }
    }

    this.bridge?.onSwing(attacker.uid);
    this.bridge?.onFlash(target.uid);
    if (def.range >= 2) audio.attackRanged();
    else audio.attackMelee();

    this.bridge?.onVfx({
      kind: 'attack',
      fromX: attacker.x,
      fromZ: attacker.z,
      toX: target.x,
      toZ: target.z,
      color: def.palette.glow,
      isRanged: def.range >= 2,
    });
    this.bridge?.onVfx({
      kind: 'hit',
      fromX: attacker.x,
      fromZ: attacker.z,
      toX: target.x,
      toZ: target.z,
      color: isCrit ? '#ffd84f' : '#ffffff',
      text: isCrit ? `${dmg}!` : `${dmg}`,
      isCrit,
    });
  }

  private beginOvertime(): void {
    this.overtime = true;
    this.timerSec = this.overtimeSeconds;
    this.timerTotalSec = this.overtimeSeconds;
    this.showToast('연장전! 공격 속도·주문력 대폭 증가, 군중 제어·회복 감소');
    audio.roundStart();
    this.refreshAllActors();
    this.hudDirty = true;
  }

  /** Starts a skill cast: the champion is held in its real cast animation and the ability lands at the cast point. */
  private beginSpellCast(caster: SimCombatActor, target: SimCombatActor): void {
    const def = CHAMPIONS[caster.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    const mvId = getModelViewerId(def.apiName);
    const variant = getCastVariant(mvId, caster.spellCastCount + 1, caster.star);
    const timing = getCastTimingForModel(mvId);
    const lockSeconds = variant?.lock ?? timing.lockSeconds;
    caster.castLockTimer = lockSeconds;
    // No mana can be gained for a second after a cast starts, or for the whole cast if that is longer.
    caster.manaLock = Math.max(1, lockSeconds);
    audio.spellCast(def.spellKind);
    this.bridge?.onCast(caster.uid, def.spellKind, lockSeconds, variant ?? undefined);
    this.pendingCasts.push({ casterUid: caster.uid, targetUid: target.uid, remaining: variant?.hit ?? timing.hitDelaySeconds });
  }

  /** Who a thrown skill flies at: some pick the strongest or the farthest enemy instead of the attack target. */
  /** The enemy that has dealt the most damage this fight. */
  private topDealer(foes: SimCombatActor[]): SimCombatActor | undefined {
    return [...foes].filter((f) => f.alive).sort((a, b) => (b.dealtTotal ?? 0) - (a.dealtTotal ?? 0) || b.ad - a.ad)[0];
  }

  private thrownSkillTarget(caster: SimCombatActor, target: SimCombatActor, foes: SimCombatActor[]): SimCombatActor {
    if (caster.champId === 'DA_Zoe19') {
      // Zoe's bubble flies at the farthest enemy and hits the first one on the way.
      const far = [...foes].sort((a, b) => worldDistance(caster.x, caster.z, b.x, b.z) - worldDistance(caster.x, caster.z, a.x, a.z))[0] ?? target;
      return this.onLine(caster, far)[0] ?? far;
    }
    if (caster.champId === 'DA_Elise19' || caster.champId === 'DA_Galio19') {
      const top = this.topDealer(foes) ?? target;
      // Elise's web stops on the first enemy in its way.
      return caster.champId === 'DA_Elise19' ? this.onLine(caster, top)[0] ?? top : top;
    }
    return target;
  }

  private tickPendingCasts(dt: number): void {
    if (this.pendingCasts.length === 0) return;
    const waiting: typeof this.pendingCasts = [];
    for (const p of this.pendingCasts) {
      p.remaining -= dt;
      const caster = this.combatActors.find((a) => a.uid === p.casterUid);
      // A projectile already in the air still lands after its caster dies.
      if (!caster || (!caster.alive && !p.flying)) continue;
      if (caster.stunTimer > 0 && !p.flying) {
        // Crowd control during the wind-up interrupts the cast; the mana is kept so it recasts once the CC ends.
        caster.castLockTimer = 0;
        caster.mana = caster.maxMana;
        caster.manaLock = 0;
        this.bridge?.onCastInterrupted(caster.uid);
        continue;
      }
      if (p.remaining > 0) {
        waiting.push(p);
        continue;
      }
      const foes = this.combatActors.filter((a) => a.alive && a.team !== caster.team);
      if (foes.length === 0) continue;
      const target = foes.find((f) => f.uid === p.targetUid && f.untargetableTimer <= 0) ?? this.pickCombatTarget(caster, foes);
      if (!target) continue;
      caster.facing = Math.atan2(target.x - caster.x, target.z - caster.z);
      const speed = caster.hero ? undefined : THROWN[caster.champId];
      if (speed !== undefined && !p.flying) {
        // The projectile leaves the hand now; everything the skill does waits for it to arrive.
        const aim = this.thrownSkillTarget(caster, target, foes);
        const flight = flightTime(caster, aim, speed);
        const big = caster.champId === 'DA_Ezreal19' && caster.bias && (caster.spellCastCount + 1) % 3 === 0;
        this.bridge?.onVfx({
          kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: aim.x, toZ: aim.z,
          color: CHAMPIONS[caster.champId]?.palette.glow ?? '#ffffff', flight, part: big ? 'big' : undefined,
        });
        caster.castLockTimer = Math.max(caster.castLockTimer, flight + 0.05);
        waiting.push({ casterUid: p.casterUid, targetUid: target.uid, remaining: flight, flying: true });
        continue;
      }
      this.castSpell(caster, target, foes, true);
      this.refreshActorDerived(caster);
    }
    this.pendingCasts = waiting;
  }

  /** Lands the later hits of multi-hit skills. Death ends a skill; a stun ends the ones the champion is channelling. */
  private tickPendingHits(dt: number): void {
    if (this.pendingHits.length === 0) return;
    const queue = this.pendingHits;
    this.pendingHits = [];
    const waiting: typeof queue = [];
    for (const h of queue) {
      if (!h.caster.alive && !h.flying) continue;
      if (h.channel && h.caster.stunTimer > 0) {
        if (h.caster.castLockTimer > 0) {
          h.caster.castLockTimer = 0;
          this.bridge?.onCastInterrupted(h.caster.uid);
        }
        continue;
      }
      h.remaining -= dt;
      if (h.remaining > 1e-6) {
        waiting.push(h);
        continue;
      }
      this.showSpellNumbers = true;
      const dealt = h.run();
      this.showSpellNumbers = false;
      h.caster.lastSpellDamage += dealt;
      this.healFromSpellDamage(h.caster, dealt);
    }
    this.pendingHits = [...waiting, ...this.pendingHits];
  }

  /** TFT-style damage numbers: hits on the same target within a tenth of a second read as one number. */
  private tickSpellNumbers(dt: number): void {
    for (const [uid, n] of this.spellNumbers) {
      n.age += dt;
      if (n.age < 0.1) continue;
      this.spellNumbers.delete(uid);
      const { physical, magic, pure } = n;
      const color = magic >= physical && magic >= pure ? '#7cc4ff' : physical >= pure ? '#ffa04d' : '#ffffff';
      this.bridge?.onVfx({ kind: 'number', fromX: n.target.x, fromZ: n.target.z, toX: n.target.x, toZ: n.target.z, color, text: `${physical + magic + pure}`, isCrit: n.crit });
    }
  }

  private castSpell(caster: SimCombatActor, target: SimCombatActor, foes: SimCombatActor[], windupDone = false): void {
    const def = CHAMPIONS[caster.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    const starIdx = Math.max(0, Math.min(2, caster.star - 1));
    // Artifact cast triggers: Dawncore cost reduction, Manazane mana surge, Lich Bane arming.
    if (caster.items.includes('DA_Artifact_Dawncore')) {
      caster.dawncoreCasts += 1;
      if (caster.dawncoreCasts === 1) caster.maxMana = Math.max(15, caster.maxMana - 10);
      else caster.maxMana = Math.max(15, Math.round(caster.maxMana * 0.95));
    }
    if (caster.items.includes('DA_Artifact_Manazane') && !caster.manazaneUsed) {
      caster.manazaneUsed = true;
      caster.manazaneTimer = 5;
    }
    if (caster.items.includes('DA_Artifact_LichBane')) caster.lichArmed = true;
    // Physical skill damage follows bonus Attack Damage; magic damage, healing and shields follow Ability Power.
    const scale = this.skillScale(caster);
    const healScale = caster.ap / 100;
    /** A "1 / 2 / 3 star" number of the skill text with its own Attack Damage, Ability Power and health shares. */
    const num = (t: readonly number[], fallback = scale): number => this.skillNum(caster, t, starIdx, fallback);
    if (!windupDone) {
      audio.spellCast(def.spellKind);
      this.bridge?.onCast(caster.uid, def.spellKind);
    }
    caster.spellCastCount += 1;
    const seraForm =
      caster.champId === 'SeraphineRisingStar'
        ? 'rising'
        : caster.champId === 'SeraphineSuperstar'
          ? 'superstar'
          : caster.champId === 'DA_Seraphine19_Indie'
            ? 'indie'
            : null;
    const isTwistedFate = caster.champId === 'DA_TwistedFate19';
    if (isTwistedFate) {
      caster.tfCardsLeft = 5;
      this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#ff5f87', text: '와일드카드 코르타도 — 다음 5회 공격' });
    }
    // Ahri alternates fireballs (primary) and the empowered heart (secondary) each cast.
    const useAlt = def.name === '아리' && caster.spellCastCount % 2 === 0 && Boolean(def.secondaryDamage);
    const activeTuple =
      seraForm === 'rising' || seraForm === 'superstar'
          ? (([520, 780, 1150] as unknown) as [number, number, number])
          : useAlt
            ? def.secondaryDamage
            : def.baseDamage;
    const baseDmg = isTwistedFate ? 0 : activeTuple?.[starIdx] ?? def.spellPower;
    const power = Math.max(1, Math.round(activeTuple ? num(activeTuple) : baseDmg * scale));

    const teamTraits = caster.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
    const traitCount = (id: string): number => teamTraits.find((t) => t.id === id)?.count ?? 0;
    const allies = (includeSelf = true): SimCombatActor[] => {
      const list = this.combatActors.filter((a) => a.alive && a.team === caster.team && (includeSelf || a.uid !== caster.uid));
      list.sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp) || a.hp - b.hp);
      return list;
    };
    const lowestAlly = (): SimCombatActor => allies(true)[0] ?? caster;
    const showHeal = (t: SimCombatActor, healed: number): void => {
      if (healed > 0) {
        this.bridge?.onVfx({
          kind: 'heal',
          fromX: caster.x,
          fromZ: caster.z,
          toX: t.x,
          toZ: t.z,
          color: '#64f090',
          text: `+${healed}`,
        });
      }
    };

    // Frontman: first cast grants the upgraded HP bonus (25/40/60%).
    if (caster.team === 'player') this.addThresholdProgress('manaSpent', caster.maxMana, caster);
    if (caster.team === 'player' && this.hasAugment('DA_WovenMagic') && this.quest.wovenPaid < 3) {
      this.quest.wovenMana += caster.maxMana;
      if (this.quest.wovenMana >= 2200) {
        this.quest.wovenMana -= 2200;
        this.quest.wovenPaid += 1;
        this.grantRandomComponents(1);
      }
    }
    if (caster.team === 'player' && caster.traits.includes('하이퍼팝') && traitCount('하이퍼팝') >= 2) this.unlockStats.hyperpopCasts += 1;
    if (caster.traits.includes('프론트맨') && !caster.frontmanCast) {
      const c = traitCount('프론트맨');
      if (c >= 2) {
        caster.frontmanCast = true;
        const extra = c >= 6 ? 0.25 : c >= 4 ? 0.18 : 0.1;
        const inc = Math.round(caster.maxHp * extra);
        caster.maxHp += inc;
        caster.hp += inc;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_growth', fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#ffd36b' });
      }
    }

    // Disco: after 6 team casts, all allies gain +125% attack speed.
    if (caster.traits.includes('디스코') && traitCount('디스코') >= 1) {
      this.teamDiscoCasts[caster.team] += 1;
      if (this.teamDiscoCasts[caster.team] === 5) {
        for (const a of this.combatActors) {
          if (a.alive && a.team === caster.team) a.discoBuff = true;
        }
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_disco', fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#ff7bd5' });
      }
    }

    // Shields from parsed ability text.
    const ownHeal = OWN_HEAL.has(caster.champId);
    const ownShield = OWN_SHIELD.has(caster.champId);
    if (def.abilityShield?.[starIdx] && !ownShield) {
      const amt = Math.round(num(def.abilityShield, healScale));
      if (def.abilityShieldTarget === 'allAllies') {
        for (const a of allies(true)) this.addShield(caster, a, amt, '보호막', def.abilityShieldSec);
      } else {
        this.addShield(caster, caster, amt, '보호막', def.abilityShieldSec);
      }
    }
    if (def.abilityAllyShield?.[starIdx] && !ownShield && caster.champId !== 'DA_Vi19') {
      const amt = Math.round(num(def.abilityAllyShield, healScale));
      if (def.abilityShieldTarget === 'allAllies') {
        for (const a of allies(true)) this.addShield(caster, a, amt, '보호막', def.abilityShieldSec);
      } else {
        const t = lowestAlly();
        this.addShield(caster, t, amt, '보호막', def.abilityShieldSec);
      }
    }
    // Heals from parsed ability text.
    if (def.abilityHeal?.[starIdx] && !ownHeal) {
      let amt = num(def.abilityHeal, healScale);
      if (def.abilityHealMissingBonus) {
        const t = def.abilityHealTarget === 'self' ? caster : lowestAlly();
        amt *= 1 + (1 - t.hp / Math.max(1, t.maxHp));
      }
      if (def.abilityHealTarget === 'allAllies') {
        for (const a of allies(true)) showHeal(a, this.healActor(caster, a, amt, false));
      } else if (def.abilityHealTarget === 'lowestAlly') {
        const t = lowestAlly();
        showHeal(t, this.healActor(caster, t, amt, false));
      } else {
        showHeal(caster, this.healActor(caster, caster, amt, false));
      }
    }
    if (def.abilityAttackHeal?.[starIdx]) {
      const amt = Math.round(num(def.abilityAttackHeal, healScale));
      showHeal(caster, this.healActor(caster, caster, amt, false));
    }

    // Damage targets from parsed ability tuples (physical scales with AD, magic/true with AP).
    const isAoE =
      def.abilityAoe ||
      (def.abilityTargets ?? 1) > 1 ||
      (def.aoeRadius ?? 0) > 0 ||
      def.spellKind === 'arcane_nova' ||
      def.spellKind === 'fire_pillar' ||
      def.spellKind === 'meteor_crash' ||
      def.spellKind === 'arrow_volley';
    const isBespokeSpell =
      caster.champId === 'DA_19_Ahri' ||
      caster.champId === 'DA_Akali_TrueDamage19' ||
      caster.champId === 'DA_AkaliKDA19' ||
      caster.champId === 'DA_Alistar19' ||
      caster.champId === 'DA_Yasuo19' ||
      caster.champId === 'DA_Sett19' ||
      caster.champId === 'DA_Jinx19' ||
      caster.champId === 'DA_Jhin19' ||
      caster.champId === 'DA_Aphelios19' ||
      caster.champId === 'DA_DrMundo19' ||
      caster.champId === 'DA_Gwen19' ||
      caster.champId === 'DA_Janna19' ||
      caster.champId === 'DA_LeeSin19' ||
      caster.champId === 'DA_MissFortune19' ||
      caster.champId === 'DA_Mordekaiser19' ||
      caster.champId === 'DA_Nunu19' ||
      caster.champId === 'DA_Pyke19' ||
      caster.champId === 'DA_Rakan19' ||
      caster.champId === 'DA_Rell19' ||
      caster.champId === 'DA_Smeech19' ||
      caster.champId === 'DA_Taliyah19' ||
      caster.champId === 'DA_Teemo19' ||
      caster.champId === 'DA_Vi19' ||
      caster.champId === 'DA_Vladimir19' ||
      caster.champId === 'DA_Zeri19' ||
      caster.champId === 'DA_Alune19' ||
      caster.champId === 'DA_Aurora19' ||
      caster.champId === 'DA_Garen19' ||
      caster.champId === 'DA_Graves19' ||
      caster.champId === 'DA_Kayle19' ||
      caster.champId === 'DA_Leona19' ||
      caster.champId === 'DA_Locke19' ||
      caster.champId === 'DA_Mel19' ||
      caster.champId === 'DA_Shyvana19' ||
      caster.champId === 'DA_Thresh19' ||
      caster.champId === 'DA_Vayne19' ||
      caster.champId === 'DA_Wukong19' ||
      caster.champId === 'DA_Xayah19' ||
      caster.champId === 'DA_Yone19' ||
      caster.champId === 'DA_Yorick19' ||
      caster.champId === 'DA_Yuumi19' ||
      caster.champId === 'DA_Zac19' ||
      caster.champId === 'DA_Amumu19' ||
      caster.champId === 'DA_Bard19' ||
      caster.champId === 'DA_Braum19' ||
      caster.champId === 'DA_Briar19' ||
      caster.champId === 'DA_Draven19' ||
      caster.champId === 'DA_Ekko19' ||
      caster.champId === 'DA_Evelynn19' ||
      caster.champId === 'DA_Galio19' ||
      caster.champId === 'DA_Kaisa19' ||
      caster.champId === 'DA_KSante19' ||
      caster.champId === 'DA_Malzahar19' ||
      caster.champId === 'DA_Senna19' ||
      caster.champId === 'DA_Swain19' ||
      caster.champId === 'DA_Syndra19' ||
      caster.champId === 'DA_Tibbers19' ||
      caster.champId === 'DA_Viego19' ||
      caster.champId === 'DA_Annie19' ||
      caster.champId === 'DA_Ashe19' ||
      caster.champId === 'DA_Camille19' ||
      caster.champId === 'DA_Elise19' ||
      caster.champId === 'DA_Ezreal19' ||
      caster.champId === 'DA_Gnar19' ||
      caster.champId === 'DA_Gragas19' ||
      caster.champId === 'DA_Illaoi19' ||
      caster.champId === 'DA_Jax19' ||
      caster.champId === 'DA_Karthus19' ||
      caster.champId === 'DA_Katarina19' ||
      caster.champId === 'DA_Kayn19' ||
      caster.champId === 'DA_Kennen19' ||
      caster.champId === 'DA_Kobuko19' ||
      caster.champId === 'DA_Lillia19' ||
      caster.champId === 'DA_Lucian19' ||
      caster.champId === 'DA_Lulu19' ||
      caster.champId === 'DA_Lux19' ||
      caster.champId === 'DA_Nasus19' ||
      caster.champId === 'DA_Neeko19' ||
      caster.champId === 'DA_Olaf19' ||
      caster.champId === 'DA_Qiyana19' ||
      caster.champId === 'DA_RenataGlasc19' ||
      caster.champId === 'DA_Renekton19' ||
      caster.champId === 'DA_Samira19' ||
      caster.champId === 'DA_Taric19' ||
      caster.champId === 'DA_Tristana19' ||
      caster.champId === 'DA_Varus19' ||
      caster.champId === 'DA_Yunara19' ||
      caster.champId === 'DA_Ziggs19' ||
      caster.champId === 'DA_Zoe19' ||
      caster.champId === 'DA_Nidalee19' ||
      caster.champId === 'DA_BaronNashor19' ||
      caster.champId === 'DA_Sona19';

    // Data-driven execution for ALL 96 champions using real SET19_RAW ability archetypes:
    const rawArch = def.rawAbilityArchetype;
    if (!isBespokeSpell && !isTwistedFate && rawArch === 'DASH_STRIKE') {
      const ddx = target.x - caster.x;
      const ddz = target.z - caster.z;
      const dlen = Math.hypot(ddx, ddz) || 1;
      const fromX = caster.x;
      const fromZ = caster.z;
      // Dash right across/next to target so every DASH_STRIKE champion physically dashes in 3D.
      caster.x = Math.max(-6.4, Math.min(6.4, target.x + (ddx / dlen) * 0.95));
      caster.z = Math.max(-6.2, Math.min(6.2, target.z + (ddz / dlen) * 0.95));
      caster.facing = Math.atan2(target.x - caster.x, target.z - caster.z);
      caster.untargetableTimer = Math.max(caster.untargetableTimer, 0.35);
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_dash', fromX, fromZ, toX: caster.x, toZ: caster.z, color: def.palette.glow });
    } else if (!isBespokeSpell && !isTwistedFate && rawArch === 'SELF_SHIELD_BUFF') {
      this.tempDurability(caster, 0.15, 2.5);
    }

    let totalDealt = 0;
    // ---- Hit helpers: every hit of a multi-hit skill lands (and is drawn) on its own beat ----
    const channelTime = Math.max(0.3, caster.castLockTimer - 0.06);
    let focus = target;
    const enemiesNear = (p: { x: number; z: number }, radius: number): SimCombatActor[] =>
      this.combatActors
        .filter((f) => f.alive && f.team !== caster.team && worldDistance(p.x, p.z, f.x, f.z) <= radius)
        .sort((a, b) => worldDistance(p.x, p.z, a.x, a.z) - worldDistance(p.x, p.z, b.x, b.z));
    const enemiesByDistance = (p: { x: number; z: number }): SimCombatActor[] => enemiesNear(p, 99);
    /** The skill's target; once it dies the remaining hits move on to the closest enemy. */
    const focusTarget = (): SimCombatActor | null => {
      if (!focus.alive) focus = enemiesNear(focus, 99)[0] ?? focus;
      return focus.alive ? focus : null;
    };
    const hurt = (f: SimCombatActor, amount: number, type: 'physical' | 'magic' | 'true', crit = false, dotTick = false): number =>
      this.applyDamage(caster, f, amount, type, { isSkill: true, crit, dotTick });
    const hurtAll = (list: SimCombatActor[], amount: number, type: 'physical' | 'magic' | 'true', dotTick = false, crit = false): number =>
      list.reduce((sum, f) => sum + hurt(f, amount, type, crit, dotTick), 0);
    const fx = (to: { x: number; z: number }, color: string, extra: Partial<CombatEventVfx> = {}): void =>
      this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: to.x, toZ: to.z, color, ...extra });
    /** Sends a projectile at `t`; its damage lands when it arrives, even if the caster has died or been stunned. */
    const shoot = (
      t: SimCombatActor, amount: number, type: 'physical' | 'magic' | 'true', color: string, speed: number,
      extra: Partial<CombatEventVfx> = {}, opts: { flight?: number; quiet?: boolean } = {},
    ): number => {
      const flight = opts.flight ?? flightTime(caster, t, speed);
      fx(t, color, { ...extra, flight });
      this.pendingHits.push({ caster, remaining: flight, channel: false, flying: true, run: () => (t.alive ? hurt(t, amount, type, false, Boolean(opts.quiet)) : 0) });
      return 0;
    };
    const strikeFocus = (i: number, hits: number, amount: number, type: 'physical' | 'magic' | 'true', color: string, speed = 0): number => {
      const t = focusTarget();
      if (!t) return 0;
      if (speed > 0) return shoot(t, amount, type, color, speed, { hit: i, hits });
      fx(t, color, { hit: i, hits });
      return hurt(t, amount, type);
    };
    /** Spreads `count` hits over `seconds`, the first one `start` seconds after the skill lands. `lasting` hits no longer need the caster: bombs, poison, bounces. */
    const seq = (count: number, seconds: number, hit: (i: number) => number, opts: { start?: number; channel?: boolean; lasting?: boolean } = {}): void => {
      for (let i = 0; i < count; i++) {
        const delay = (opts.start ?? 0) + (i * seconds) / count;
        if (delay <= 0) totalDealt += hit(i);
        else this.pendingHits.push({ caster, remaining: delay, channel: Boolean(opts.channel), flying: opts.lasting, run: () => hit(i) });
      }
    };

    if (caster.hero) {
      this.showSpellNumbers = true;
      const dealt = this.castHeroSkill(caster, target, foes);
      this.showSpellNumbers = false;
      caster.lastSpellDamage = dealt;
      this.healFromSpellDamage(caster, dealt);
      return;
    }

    let targets: SimCombatActor[];
    if (isTwistedFate || isBespokeSpell) {
      targets = [];
    } else if (seraForm === 'superstar') {
      targets = foes.filter((f) => f.alive);
    } else if (seraForm === 'rising' || seraForm === 'indie') {
      targets = [target];
    } else if (rawArch === 'LINE_SKILLSHOT') {
      // Real directional line-pierce hitbox: hits every enemy within 1.25 units of the ray from caster through target.
      const ldx = target.x - caster.x;
      const ldz = target.z - caster.z;
      const llen = Math.hypot(ldx, ldz) || 1;
      const ux = ldx / llen;
      const uz = ldz / llen;
      const maxLen = Math.max(llen + 3.5, 9.5);
      targets = foes.filter((f) => {
        if (!f.alive) return false;
        const px = f.x - caster.x;
        const pz = f.z - caster.z;
        const proj = px * ux + pz * uz;
        if (proj < -0.3 || proj > maxLen) return false;
        const perp = Math.abs(px * -uz + pz * ux);
        return perp <= 1.25 || f.uid === target.uid;
      });
      if (targets.length === 0) targets = [target];
    } else if (isAoE || rawArch === 'AOE_BLAST') {
      const maxTargets = Math.max(1, def.abilityTargets ?? 5);
      const radius = def.aoeRadius ? Math.max(2.6, Math.min(4.4, def.aoeRadius * 1.7 + 1)) : 3.2;
      targets = foes
        .filter((f) => f.alive)
        .map((f) => ({ f, d: worldDistance(target.x, target.z, f.x, f.z) }))
        .filter((x) => x.d <= radius || x.f.uid === target.uid)
        .sort((a, b) => a.d - b.d)
        .slice(0, maxTargets)
        .map((x) => x.f);
      if (targets.length === 0) targets = [target];
    } else {
      targets = [target];
    }
    this.showSpellNumbers = true;
    if (seraForm !== null) {
      // Livestream of Note: 25 notes, ten a second, pour out while she poses.
      const notes = 25;
      const speed = 11;
      fx(target, def.palette.glow, { part: 'stage', seconds: channelTime });
      seq(notes, channelTime, (i) => {
        const t = focusTarget();
        return t ? shoot(t, power / notes, def.damageType, def.palette.glow, speed, { hit: i, hits: notes }, { quiet: i > 0 }) : 0;
      }, { channel: true });
      if (seraForm === 'superstar') {
        // Twice per cast a high note goes out to every enemy.
        const high = Math.max(1, num([70, 105, 160]));
        seq(2, channelTime * 0.8, () => {
          for (const f of enemiesNear(caster, 99)) shoot(f, high, 'magic', '#5fd8ff', speed, { part: 'high' });
          return 0;
        }, { start: channelTime * 0.35, channel: true });
      }
      targets = [];
    }
    for (const t of targets) {
      if (!t.alive) continue;
      let spellPower = power;
      let spellCrit = false;
      if (caster.precision && Math.random() < caster.critChance) {
        spellPower *= caster.critMultiplier;
        spellCrit = true;
      }
      const dmg = this.applyDamage(caster, t, spellPower, def.damageType, { isSkill: true, crit: spellCrit });
      totalDealt += dmg;
      this.bridge?.onFlash(t.uid);
      this.bridge?.onVfx({
        kind: 'spell',
        champId: caster.champId,
        fromX: caster.x,
        fromZ: caster.z,
        toX: t.x,
        toZ: t.z,
        color: def.palette.glow,
        text: `${dmg}`,
        isCrit: spellCrit,
        spellKind: def.spellKind,
      });
    }
    if (seraForm === 'rising' || seraForm === 'superstar') {
      // Rising Star: 6 bonus notes fly at enemies near the target, each 20/30/45 AP magic damage.
      const noteDmg = Math.max(1, Math.round(num([20, 30, 45])));
      seq(6, channelTime, (i) => {
        const others = enemiesNear(target, 99).filter((f) => f.uid !== target.uid).slice(0, 3);
        const t = others.length > 0 ? others[i % others.length] : focusTarget();
        if (!t) return 0;
        return shoot(t, noteDmg, 'magic', '#ff9ef0', 11, { part: 'note', hit: i, hits: 6 });
      }, { start: 0.15, channel: true });
    }
    if (isBespokeSpell) {
      if (caster.champId === 'DA_Nidalee19') {
        // Mariachi Nidalee: cougar form at 75%+ HP (Pounce Party), human form below 50% HP (Dance of Life).
        const ratio = caster.hp / Math.max(1, caster.maxHp);
        if (ratio >= 0.75) caster.nidaleeCougar = true;
        else if (ratio < 0.5) caster.nidaleeCougar = false;
        if (caster.nidaleeCougar) {
          const strikes = starIdx >= 2 ? 99 : 4;
          const growth = [1.4, 1.4, 1.75][starIdx];
          const first = num([150, 225, 4000]);
          const time = starIdx >= 2 ? 8 : channelTime;
          caster.castLockTimer = Math.max(caster.castLockTimer, time);
          seq(strikes, time, (i) => strikeFocus(i, strikes, first * growth ** Math.min(i, 12), 'magic', '#ffb347'), { channel: true });
        } else {
          showHeal(caster, this.healActor(caster, caster, num([350, 525, 2000], healScale), false));
          fx(target, def.palette.glow, { part: 'spear' });
          totalDealt += hurt(target, num([360, 540, 8000]), 'magic');
          const flower = num([80, 120, 500]);
          // Three flowers scatter around the target and bloom a moment later.
          const beds = [0, 1, 2].map((i) => ({ x: target.x + Math.sin(i * 2.1 + 0.4) * HEX_WIDTH, z: target.z + Math.cos(i * 2.1 + 0.4) * HEX_WIDTH }));
          for (const bed of beds) fx(bed, '#7bd88f', { part: 'flower', fromX: target.x, fromZ: target.z });
          seq(1, 0, () => beds.reduce((sum, bed) => sum + hurtAll(enemiesNear(bed, 2.2), flower, 'magic'), 0), { start: 0.6, lasting: true });
        }
      } else if (caster.champId === 'DA_BaronNashor19') {
        const all = enemiesByDistance(caster);
        const physical = num([550, 825, 2475]) / Math.max(1, all.length);
        const magic = num([650, 1000, 3000]) / Math.max(1, all.length);
        for (const f of all) {
          this.applyStun(caster, f, 1);
          fx(f, def.palette.glow);
          totalDealt += hurt(f, physical, 'physical') + hurt(f, magic, 'magic');
        }
        // The eight players of the orchestra strike four times each.
        const minion = num([35, 55, 250]);
        seq(4, 4, (i) => {
          let dealt = 0;
          for (let m = 0; m < 8; m++) {
            const pool = enemiesByDistance(caster);
            const f = pool[(m + i) % Math.max(1, pool.length)];
            if (!f) break;
            if (m < pool.length) fx(f, '#c084fc', { part: 'minion', hit: i, hits: 4 });
            dealt += hurt(f, minion, 'physical', false, true);
          }
          return dealt;
        }, { start: 1, lasting: true });
      } else if (caster.champId === 'DA_Sona19') {
        const all = enemiesByDistance(caster);
        for (const f of all) {
          fx(f, def.palette.glow);
          this.applyStun(caster, f, starIdx >= 2 ? 30 : 2);
          totalDealt += hurt(f, num([1750, 2750, 9999999]) / all.length, 'magic');
        }
        const team = allies(true);
        for (const al of team) this.addShield(caster, al, num([300, 650, 99999], healScale) / team.length, '보호막', starIdx >= 2 ? 10 : 5);
      } else if (caster.champId === 'DA_19_Ahri') {
        // Set 19 Ahri: starts with 6 foxfires, +2/+2/+4 per cast (max 14), enters Flow to empower next cast.
        const prevFire = this.ahriFoxfires.get(caster.uid) ?? 6;
        const inFlow = this.ahriFlow.get(caster.uid) ?? false;
        const fireDmg = Math.max(1, Math.round(num([27, 40, 400])));
        if (inFlow) {
          const heartDmg = Math.max(1, Math.round(num([235, 350, 2000])));
          shoot(target, heartDmg, 'magic', '#ff66c4', 13, { part: 'heart', isCrit: true });
          seq(prevFire, prevFire * 0.05, (i) => {
            const around = enemiesNear(target, 3.8);
            const ft = around.length > 0 ? around[i % around.length] : focusTarget();
            if (!ft) return 0;
            return shoot(ft, fireDmg, 'magic', '#ff8ad8', 13, { hit: i, hits: prevFire });
          }, { start: 0.12 });
          this.ahriFlow.set(caster.uid, false);
        } else {
          seq(prevFire, prevFire * 0.05, (i) => {
            const ft = focusTarget();
            if (!ft) return 0;
            return shoot(ft, fireDmg, 'magic', '#ff8ad8', 13, { hit: i, hits: prevFire });
          });
          this.ahriFlow.set(caster.uid, true);
        }
        const gain = [2, 2, 4][starIdx];
        this.ahriFoxfires.set(caster.uid, Math.min(14, prevFire + gain));
      } else if (caster.champId === 'DA_Akali_TrueDamage19') {
        // Set 19 True Damage Akali: slash (+50% vs high-HP tanks), 30% durability, untargetable blink behind target & split bomb.
        const isTank = CHAMPIONS[target.champId]?.role === 'tank';
        const slashBase = num([550, 835, 9999]) * (isTank ? 1.5 : 1);
        const sd = this.applyDamage(caster, target, Math.max(1, Math.round(slashBase)), 'magic', { isSkill: true });
        totalDealt += sd;
        this.tempDurability(caster, 0.3, 2.5);
        caster.untargetableTimer = Math.max(caster.untargetableTimer, 0.6);
        const bx = target.x - caster.x;
        const bz = target.z - caster.z;
        const blen = Math.hypot(bx, bz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, target.x + (bx / blen) * 1.15));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z + (bz / blen) * 1.15));
        caster.facing = Math.atan2(target.x - caster.x, target.z - caster.z);
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#34f2c3', text: `${sd}${isTank ? ' (탱커+50%)' : ''}`, spellKind: 'shadow_strike' });
        const bombRadius = starIdx >= 2 ? 12 : 3.8;
        const bombFoes = foes.filter((f) => f.alive && worldDistance(target.x, target.z, f.x, f.z) <= bombRadius);
        const bombPool = bombFoes.length > 0 ? bombFoes : (target.alive ? [target] : []);
        if (bombPool.length > 0) {
          const perTarget = Math.max(1, Math.round((num([560, 875, 9999])) / bombPool.length));
          const bombAt = { x: target.x, z: target.z };
          seq(1, 0, () => {
            fx(bombAt, '#52ffda', { part: 'bomb', radius: bombRadius });
            return hurtAll(bombPool, perTarget, 'magic');
          }, { start: 0.3, lasting: true });
        }
      } else if (caster.champId === 'DA_AkaliKDA19') {
        // The skateboard run follows the line with the most unpainted enemies and paints everything it crosses.
        const lineDmg = num([80, 120, 5999]);
        this.akaliTeam = caster.team;
        const start = { x: caster.x, z: caster.z };
        const best = enemiesByDistance(caster)
          .map((f) => this.onLine(caster, f, 9))
          .sort((a, b) => b.filter((f) => !this.akaliPainted.has(f.uid)).length - a.filter((f) => !this.akaliPainted.has(f.uid)).length || b.length - a.length)[0] ?? [];
        const far = best[best.length - 1];
        if (far) {
          const len = worldDistance(start.x, start.z, far.x, far.z) || 1;
          caster.x = Math.max(-6.4, Math.min(6.4, far.x + ((far.x - start.x) / len) * 0.9));
          caster.z = Math.max(-6.2, Math.min(6.2, far.z + ((far.z - start.z) / len) * 0.9));
          caster.facing = Math.atan2(target.x - caster.x, target.z - caster.z);
          fx(caster, '#d96bff', { fromX: start.x, fromZ: start.z });
          const run = worldDistance(start.x, start.z, caster.x, caster.z);
          for (let step = 0; step <= run; step += 0.4) {
            const x = start.x + ((caster.x - start.x) * step) / run;
            const z = start.z + ((caster.z - start.z) * step) / run;
            for (let row = 0; row < BOARD_ROWS; row++) {
              for (let col = 0; col < BOARD_COLS; col++) {
                const h = hexToWorld(col, row);
                if (worldDistance(x, z, h.x, h.z) <= HEX_WIDTH / 2) this.paintedHexes.add(`${col},${row}`);
              }
            }
          }
          this.pushBoardStage();
        }
        for (const f of best) {
          this.akaliPainted.add(f.uid);
          totalDealt += hurt(f, lineDmg, 'physical');
        }
        if (caster.spellCastCount % 3 === 0) {
          const ignite = num([260, 390, 19497]);
          for (const f of enemiesByDistance(caster)) {
            if (!this.isPainted(f)) continue;
            totalDealt += hurt(f, ignite, 'physical', true);
            fx(f, '#ff66ff', { part: 'ignite', isCrit: true });
          }
        }
      } else if (caster.champId === 'DA_Alistar19') {
        // Set 19 Alistar: missing-HP heal (up to +100%), then AoE knockup/stun within 3 hexes.
        const missingRatio = 1 - Math.max(0, Math.min(1, caster.hp / Math.max(1, caster.maxHp)));
        const healAmt = Math.round(num([285, 320, 2000]) * (1 + missingRatio));
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        const stunDur = [1.5, 1.75, 8][starIdx];
        const slamDmg = Math.max(1, Math.round(num([100, 150, 2500])));
        const slamFoes = foes.filter((f) => f.alive && worldDistance(caster.x, caster.z, f.x, f.z) <= 5.2);
        for (const sf of slamFoes) {
          this.applyStun(caster, sf, stunDur);
          totalDealt += this.applyDamage(caster, sf, slamDmg, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#4db3ff', text: `공중 ${stunDur}초!` });
      } else if (caster.champId === 'DA_Yasuo19') {
        // Set 19 Yasuo: line thrust; every 3rd cast knocks up target, then slams down with it.
        if (caster.spellCastCount % 3 === 0) {
          const liftDmg = Math.max(1, Math.round(num([400, 600, 2500])));
          const slamDmg = Math.max(1, Math.round(num([210, 315, 2200])));
          this.applyStun(caster, target, 1.25);
          fx(target, '#7cf5ff', { part: 'lift', isCrit: true });
          totalDealt += hurt(target, liftDmg, 'physical', true);
          seq(1, 0, () => {
            fx(target, '#7cf5ff', { part: 'slam', isCrit: true });
            return hurtAll(enemiesNear(target, starIdx >= 2 ? 3.8 : 2.2), slamDmg, 'physical');
          }, { start: 0.88, channel: true });
        } else {
          const thrustDmg = Math.max(1, Math.round(num([180, 270, 1400])));
          const lineFoes = this.onLine(caster, target);
          fx(target, '#6ff3ff');
          const ydx = target.x - caster.x;
          const ydz = target.z - caster.z;
          const ydlen = Math.hypot(ydx, ydz) || 1;
          caster.x = Math.max(-6.4, Math.min(6.4, target.x - (ydx / ydlen) * 0.85));
          caster.z = Math.max(-6.2, Math.min(6.2, target.z - (ydz / ydlen) * 0.85));
          caster.facing = Math.atan2(target.x - caster.x, target.z - caster.z);
          totalDealt += hurtAll(lineFoes, thrustDmg, 'physical');
        }
      } else if (caster.champId === 'DA_Sett19') {
        // Set 19 Sett: heal 228/260/311, strike target twice for 49/88/159 physical each.
        const healAmt = Math.round(num([228, 260, 311], healScale));
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        const hitDmg = Math.max(1, Math.round(num([49, 88, 159])));
        seq(2, 0.4, (i) => strikeFocus(i, 2, hitDmg, 'physical', '#ff5f87'), { channel: true });
      } else if (caster.champId === 'DA_Jinx19') {
        // Set 19 Jinx: rapidly fires missiles at nearby enemies for 51/77/380 physical damage each.
        const missileDmg = Math.max(1, Math.round(num([51, 77, 380])));
        const missileCount = [5, 6, 10][starIdx];
        seq(missileCount, channelTime, (i) => {
          const pool = enemiesByDistance(caster);
          const mt = pool[i % Math.max(1, pool.length)];
          if (!mt) return 0;
          return shoot(mt, missileDmg, 'physical', '#66e3ff', 12, { hit: i, hits: missileCount }, { flight: flightTime(caster, mt, 12, 0.35) });
        }, { channel: true });
      } else if (caster.champId === 'DA_Jhin19') {
        // The finale is his fourth basic attack: it crits, applies on-hit effects and brings the violins.
        this.performAttack(caster, target);
      } else if (caster.champId === 'DA_Aphelios19') {
        const mainDmg = Math.max(1, Math.round(num([375, 565, 8300])));
        const shardDmg = Math.max(1, Math.round(num([56, 85, 8300])));
        const close3 = enemiesByDistance(caster).slice(0, 3);
        for (const f of close3) {
          shoot(f, mainDmg, 'physical', '#ff5f87', 22, { part: 'main' });
        }
        // The three rounds burst into 16 shards that fly on through the enemies behind.
        if (close3.length > 0) {
          seq(16, 0.32, (i) => {
            const sf = close3[i % close3.length];
            fx(sf, '#c9a2ff', { hit: i, hits: 16, part: 'shard', fromX: sf.x, fromZ: sf.z });
            return hurt(sf, shardDmg, 'physical');
          }, { start: flightTime(caster, close3[0], 22) + 0.05, lasting: true });
        }
        this.tempBuff(caster, 4, 0.75);
      } else if (caster.champId === 'DA_DrMundo19') {
        const seconds = starIdx >= 2 ? 3.5 : 5;
        // The heal is spread over the skill; damage lands once a second.
        const healTick = (num([606, 831, 7212])) / 5;
        const rad = starIdx >= 2 ? 9 : 3.8;
        const tickDmg = Math.max(1, Math.round(num([25, 39, 218])));
        seq(5, seconds, (i) => {
          showHeal(caster, this.healActor(caster, caster, healTick, false));
          fx(caster, '#7bd88f', { hit: i, hits: 5, radius: rad });
          return hurtAll(enemiesNear(caster, rad), tickDmg, 'magic', i > 0);
        });
      } else if (caster.champId === 'DA_Gwen19') {
        const hitFoes = foes.filter((f) => f.alive && Math.abs(f.z - target.z) <= HEX_ROW_SPACING * 0.5);
        const pool = hitFoes.length > 0 ? hitFoes : [target];
        const flat = Math.max(1, Math.round(num([90, 135, 4000])));
        const split = Math.max(1, Math.round((num([870, 1375, 8000])) / pool.length));
        for (const f of pool) {
          totalDealt += this.applyDamage(caster, f, flat + split, 'magic', { isSkill: true });
        }
        if (pool.length <= 1) caster.mana = Math.min(caster.maxMana, [50, 50, 200][starIdx]);
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#66e3ff', text: '가위질!' });
      } else if (caster.champId === 'DA_Janna19') {
        const trig = starIdx >= 2 ? 1 : 4;
        const dragon = num([155, 250, 9999]);
        const pool = enemiesByDistance(caster).slice(0, 3);
        seq(pool.length, pool.length * 0.12, (i) => shoot(pool[i], dragon, 'magic', '#a8e6cf', 14, { hit: i, hits: pool.length }));
        if (caster.spellCastCount % trig === 0) {
          // The gale blankets the whole arena and deals its damage over 45 seconds.
          const gale = num([1950, 3000, 9000]);
          seq(90, 45, (i) => {
            if (i % 2 === 0) fx({ x: 0, z: 0 }, '#9ff8ff', { part: 'gale', hit: i, hits: 90 });
            return hurtAll(enemiesNear(caster, 99), gale / 90, 'magic', i > 0);
          }, { lasting: true });
        }
      } else if (caster.champId === 'DA_LeeSin19') {
        // The combo always opens with Dragon Strike and grows by one move with every cast.
        const moves = Math.min(99, [2, 2, 99][starIdx] + caster.spellCastCount - 1);
        const beat = starIdx >= 2 ? 0.12 : 0.42;
        caster.castLockTimer = Math.max(caster.castLockTimer, moves * beat);
        seq(moves, moves * beat, (i) => {
          const t = focusTarget();
          if (!t) return 0;
          let dealt = 0;
          if (i % 3 === 0) {
            const dmg = num([215, 340, 10560]);
            fx(t, '#ffe066');
            dealt += hurt(t, dmg, 'physical');
            dealt += hurtAll(enemiesNear(t, 3.8).filter((f) => f !== t), dmg * 0.4, 'physical');
          } else if (i % 3 === 1) {
            const dmg = num([290, 459, 14256]);
            fx(t, '#ffd24c', { part: 'spin' });
            this.applyStun(caster, t, starIdx >= 2 ? 10 : 1);
            dealt += hurt(t, dmg, 'physical');
            dealt += hurtAll(enemiesNear(t, 2.2).filter((f) => f !== t), dmg * 0.5, 'physical');
          } else {
            const dmg = num([484, 765, 23760]);
            fx(t, '#ffae33', { part: 'fist', isCrit: true });
            dealt += hurt(t, dmg, 'physical', true);
            // A target already marked is struck through the centre.
            if (t.leeMark) dealt += hurt(t, dmg * 4, 'true', true);
            t.leeMark = true;
          }
          return dealt;
        }, { channel: true });
      } else if (caster.champId === 'DA_MissFortune19') {
        // One pinball ricochets from enemy to enemy until it has hit 12 times.
        const base = num([165, 250, 2245]);
        let mult = 1;
        let ball: { x: number; z: number; uid?: string } = { x: caster.x, z: caster.z };
        seq(12, 12 * 0.13, (i) => {
          const pool = enemiesNear(ball, 99);
          const next = i === 0 && target.alive ? target : pool.find((f) => f.uid !== ball.uid) ?? pool[0];
          if (!next) return 0;
          shoot(next, Math.max(1, Math.round(base * mult)), 'physical', '#ff8a5b', 0, { hit: i, hits: 12, fromX: ball.x, fromZ: ball.z }, { flight: 0.15 });
          ball = { x: next.x, z: next.z, uid: next.uid };
          mult = Math.max(0.2, mult * 0.7);
          return 0;
        });
      } else if (caster.champId === 'DA_Mordekaiser19') {
        this.tempDurability(caster, 0.4, 2.5);
        caster.morde = true;
        const pullDmg = Math.max(1, Math.round(num([100, 150, 800])));
        fx(target, '#4dffb0', { part: 'claw' });
        for (const f of enemiesByDistance(caster).slice(0, 4)) {
          const px = caster.x - f.x;
          const pz = caster.z - f.z;
          const plen = Math.hypot(px, pz) || 1;
          f.x = Math.max(-6.4, Math.min(6.4, caster.x - (px / plen) * 1.1));
          f.z = Math.max(-6.2, Math.min(6.2, caster.z - (pz / plen) * 1.1));
          totalDealt += hurt(f, Math.round(pullDmg * 1.25), 'magic');
        }
      } else if (caster.champId === 'DA_Nunu19') {
        // The cast only makes the ball bigger; it keeps rolling on its own.
        fx(caster, '#d96bff', { part: 'grow' });
      } else if (caster.champId === 'DA_Pyke19') {
        const pdx = target.x - caster.x;
        const pdz = target.z - caster.z;
        const plen = Math.hypot(pdx, pdz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, target.x + (pdx / plen) * 0.9));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z + (pdz / plen) * 0.9));
        totalDealt += this.pykeSlash(caster, target);
      } else if (caster.champId === 'DA_Rakan19') {
        fx(target, '#ffd452', { part: 'dash' });
        const rdx = target.x - caster.x;
        const rdz = target.z - caster.z;
        const rlen = Math.hypot(rdx, rdz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, target.x - (rdx / rlen) * 0.8));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z - (rdz / rlen) * 0.8));
        const feathers = [8, 8, 32][starIdx];
        const fDmg = Math.max(1, Math.round(num([125, 210, 2400])));
        const usePool = enemiesNear(caster, 3.6);
        if (usePool.length === 0) usePool.push(target);
        for (const f of usePool) this.applyStun(caster, f, 0.9);
        seq(feathers, Math.min(0.75, channelTime), (i) => {
          const alive = usePool.filter((f) => f.alive);
          const ft = alive.length > 0 ? alive[i % alive.length] : focusTarget();
          if (!ft) return 0;
          fx(ft, '#ffd452', { hit: i, hits: feathers });
          return hurt(ft, fDmg, 'magic');
        }, { channel: true });
      } else if (caster.champId === 'DA_Rell19') {
        if (caster.spellCastCount % 2 === 1) {
          // Rhythm Overload: three speakers pulse a sound wave every second for 4 seconds.
          this.addShield(caster, caster, num([650, 800, 2000], healScale), '보호막', 4);
          const wave = Math.max(1, Math.round((num([104, 156, 1950])) / 2));
          seq(4, 4, (i) => {
            const pool = enemiesByDistance(caster).slice(0, 3);
            fx(caster, '#c496ff', { part: 'speaker', hit: i, hits: 4 });
            return hurtAll(pool, wave, 'magic', i > 0);
          });
        } else {
          const core = Math.max(1, Math.round(num([125, 187, 39000])));
          const splitPool = enemiesNear(target, 3.6);
          const splitDmg = Math.max(1, Math.round((num([187, 281, 39000])) / Math.max(1, splitPool.length)));
          fx(target, '#ff8be6', { part: 'charge', isCrit: true });
          totalDealt += hurt(target, core, 'magic', true);
          totalDealt += hurtAll(splitPool, splitDmg, 'magic');
        }
      } else if (caster.champId === 'DA_Smeech19') {
        const aoe = Math.max(1, Math.round(num([225, 350, 6600])));
        fx(caster, '#f2b84b', { part: 'nova' });
        totalDealt += hurtAll(enemiesNear(caster, 3.8), aoe, 'physical');
        // Beats gathered by attacks are released into the four hits.
        const beats = caster.beats ?? 0;
        caster.beats = 0;
        this.releaseBeats(caster, beats);
        const hit = Math.max(1, Math.round(num([215, 330, 2600]) + beats * num([10, 15, 350])));
        seq(4, channelTime - 0.12, (i) => strikeFocus(i, 4, hit, 'physical', '#f2b84b'), { start: 0.12, channel: true });
      } else if (caster.champId === 'DA_Taliyah19') {
        const surfEvery = starIdx >= 2 ? 1 : 3;
        if (caster.spellCastCount % surfEvery === 0) {
          // Surfs along the line; every enemy is thrown up as the wave reaches it.
          const base = Math.max(1, Math.round(num([160, 240, 2000])));
          const hpPct = ([0.03, 0.04, 0.5][starIdx] * caster.ap) / 100;
          const pool = this.onLine(caster, target);
          fx(pool[pool.length - 1] ?? target, '#d9a066', { part: 'surf' });
          const reach = Math.max(1, ...pool.map((f) => worldDistance(caster.x, caster.z, f.x, f.z)));
          pool.forEach((f, i) => {
            seq(1, 0, () => {
              if (!f.alive) return 0;
              this.applyStun(caster, f, 0.9);
              fx(f, '#d9a066', { part: 'surfhit', hit: i, hits: pool.length });
              return hurt(f, base + Math.round(f.maxHp * hpPct), 'magic');
            }, { start: (worldDistance(caster.x, caster.z, f.x, f.z) / reach) * SURF_SECONDS, lasting: true });
          });
        } else {
          const rock = Math.max(1, Math.round(num([200, 300, 2000])));
          seq(3, channelTime, (i) => strikeFocus(i, 3, rock, 'magic', '#d9a066', 15), { channel: true });
        }
      } else if (caster.champId === 'DA_Teemo19') {
        const shroom = Math.max(1, Math.round(num([460, 725, 13337])));
        for (const f of foes.filter((x) => x.alive && worldDistance(target.x, target.z, x.x, x.z) <= 5.2)) {
          const distHex = Math.min(3, worldDistance(target.x, target.z, f.x, f.z) / 1.8);
          const falloff = Math.max(0.4, 1 - distHex * 0.2);
          this.spreadRumor(caster, f);
          totalDealt += this.applyDamage(caster, f, Math.max(1, Math.round(shroom * falloff)), 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff8be6', text: '버섯!' });
      } else if (caster.champId === 'DA_Vi19') {
        const allies = this.combatActors.filter((a) => a.alive && a.team === caster.team && a.uid !== caster.uid).slice(0, starIdx >= 2 ? 10 : 2);
        const aShield = Math.round(num([125, 165, 215], healScale));
        for (const al of allies) this.addShield(caster, al, aShield, '보호막', 2);
        const punches = (starIdx >= 2 ? 40 : 5) + (caster.traits.includes('EDM') && traitCount('EDM') >= 2 ? 1 : 0);
        const pDmg = Math.max(1, Math.round(num([130, 200, 8000])));
        const splash = Math.max(1, Math.round(num([35, 55, 500])));
        seq(punches, channelTime, (i) => {
          // Every punch sends a shockwave two hexes out.
          return strikeFocus(i, punches, pDmg, 'physical', '#4cf0ff') + hurtAll(enemiesNear(focus, 3.8).filter((f) => f !== focus), splash, 'physical');
        }, { channel: true });
      } else if (caster.champId === 'DA_Vladimir19') {
        const drain = num([110, 165, 1500]);
        for (const f of enemiesByDistance(caster).slice(0, 3)) {
          fx(f, '#c43652');
          this.captivate(f, 3);
          totalDealt += hurt(f, drain, 'magic');
        }
        if (caster.spellCastCount % (starIdx >= 2 ? 1 : 5) === 0) {
          // The chandelier falls on the middle of the board and loses 10% a hex.
          const drop = num([400, 640, 9999]);
          fx(target, '#e6c57a', { part: 'chandelier', isCrit: true });
          seq(1, 0, () => enemiesByDistance({ x: 0, z: 0 }).reduce(
            (sum, f) => sum + hurt(f, drop * Math.max(0.1, 1 - 0.1 * Math.round(worldDistance(0, 0, f.x, f.z) / HEX_WIDTH)), 'magic', true), 0), { start: 0.22, lasting: true });
        }
      } else if (caster.champId === 'DA_Zeri19') {
        const zdx = target.x - caster.x;
        const zdz = target.z - caster.z;
        caster.x = Math.max(-6.4, Math.min(6.4, caster.x + (Math.random() - 0.5) * 1.4 - Math.sign(zdx) * 0.4));
        caster.z = Math.max(-6.2, Math.min(6.2, caster.z + (Math.random() - 0.5) * 1.4 - Math.sign(zdz) * 0.4));
        const laser = Math.max(1, Math.round(num([155, 235, 1500])));
        seq(6, channelTime, (i) => {
          const zt = focusTarget();
          if (!zt) return 0;
          zt.armorShredPct = Math.max(zt.armorShredPct, 0.35);
          zt.armorShredTimer = Math.max(zt.armorShredTimer, 4);
          return strikeFocus(i, 6, laser, 'physical', '#f5d451');
        }, { channel: true });
      } else if (caster.champId === 'DA_Alune19') {
        const direct = Math.max(1, Math.round(num([315, 475, 2250])));
        const before = target.hp + target.shield;
        const d0 = this.applyDamage(caster, target, direct, 'magic', { isSkill: true });
        totalDealt += d0;
        if (!target.alive && d0 > before) {
          const next = enemiesNear(target, 99).filter((f) => f !== target).slice(0, 2);
          totalDealt += hurtAll(next, (d0 - before) / Math.max(1, next.length), 'magic');
        }
        const splashPool = foes.filter((x) => x.alive && worldDistance(target.x, target.z, x.x, x.z) <= 3.6);
        const usePool = splashPool.length > 0 ? splashPool : (target.alive ? [target] : []);
        if (usePool.length > 0) {
          const per = Math.max(1, Math.round((num([340, 510, 2750])) / usePool.length));
          for (const f of usePool) totalDealt += this.applyDamage(caster, f, per, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff86a4', text: '스포트라이트!' });
        if (caster.bias) {
          const blast = Math.max(1, Math.round(num([35, 52, 72])));
          seq(5, 0.6, (i) => {
            const at = focusTarget();
            return at ? shoot(at, blast, 'magic', '#ff86a4', 16, { hit: i, hits: 5, part: 'blast' }) : 0;
          }, { start: 0.25, lasting: true });
        }
      } else if (caster.champId === 'DA_Aurora19') {
        const hi = Math.max(1, Math.round(num([320, 480, 2000])));
        const lo = Math.max(1, Math.round(num([95, 145, 1500])));
        const home = { x: caster.x, z: caster.z };
        const away = Math.hypot(caster.x - target.x, caster.z - target.z) || 1;
        // Leap range 4 hexes (patch 19.2).
        caster.x = Math.max(-6.4, Math.min(6.4, caster.x + ((caster.x - target.x) / away) * 4));
        caster.z = Math.max(-6.2, Math.min(6.2, caster.z + ((caster.z - target.z) / away) * 4));
        seq(1, 0, () => {
          caster.x = home.x;
          caster.z = home.z;
          return 0;
        }, { start: 0.6 });
        const byHp = [...foes.filter((x) => x.alive)].sort((a, b) => b.hp - a.hp);
        byHp.forEach((f, idx) => {
          totalDealt += this.applyDamage(caster, f, idx < 2 ? hi : lo, 'magic', { isSkill: true });
        });
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#b78cff', text: '경계 폭발!' });
      } else if (caster.champId === 'DA_Garen19') {
        const healAmt = Math.round(num([531, 716, 2005], healScale));
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        const wave = Math.max(1, Math.round(num([70, 105, 1500])));
        for (const f of this.onLine(caster, target)) {
          totalDealt += this.applyDamage(caster, f, wave, 'physical', { isSkill: true });
          this.applyWeaken(f, 0.1, 4);
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#6ff3ff', text: '진실의 검!' });
      } else if (caster.champId === 'DA_Graves19') {
        const gdx = target.x - caster.x;
        const gdz = target.z - caster.z;
        const glen = Math.hypot(gdx, gdz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, target.x - (gdx / glen) * 1.1));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z - (gdz / glen) * 1.1));
        const pellet = Math.max(1, Math.round(num([47, 70, 360])));
        // Two shotgun blasts of five pellets each.
        let extra = false;
        const volley = (blast: number): number => {
          const cone = enemiesNear(caster, 3.6).slice(0, 3);
          if (cone.length === 0) {
            const gt = focusTarget();
            if (gt) cone.push(gt);
          }
          if (cone.length === 0) return 0;
          fx(cone[0], '#36d9d9', { hit: blast, hits: 2 });
          let d = 0;
          for (let i = 0; i < 5; i++) {
            const hit = cone[(blast * 5 + i) % cone.length];
            d += hurt(hit, pellet, 'physical');
            this.applyOnHit(caster, hit, 0.4);
          }
          // Taking an enemy down empowers one more attack.
          if (!extra && cone.some((f) => !f.alive)) {
            extra = true;
            seq(1, 0, () => volley(2), { start: 0.3 });
          }
          return d;
        };
        seq(2, 0.6, volley);
      } else if (caster.champId === 'DA_Kayle19') {
        caster.infRange = 4;
        this.tempBuff(caster, 4, 0.8);
        const swordAoe = Math.max(1, Math.round(num([180, 270, 2000])));
        const bonus = Math.max(1, Math.round(num([45, 68, 480])));
        fx(target, '#ffd452', { part: 'swords' });
        totalDealt += hurtAll(enemiesNear(target, 3.6), swordAoe, 'magic');
        seq(3, 0.36, (i) => strikeFocus(i, 3, bonus, 'magic', '#ffd452'), { start: 0.12 });
      } else if (caster.champId === 'DA_Leona19') {
        const beams = starIdx >= 2 ? 25 : 7;
        const bDmg = Math.max(1, Math.round(num([50, 75, 1500])));
        seq(beams, starIdx >= 2 ? 1.5 : 0.9, (i) => {
          const pool = enemiesByDistance(caster);
          const lf = pool[i % Math.max(1, pool.length)];
          if (!lf) return 0;
          lf.baseMr = Math.max(0, lf.baseMr - 4);
          this.refreshActorDerived(lf);
          fx(lf, '#ff8bd8', { hit: i, hits: beams });
          return hurt(lf, bDmg, 'magic');
        });
      } else if (caster.champId === 'DA_Locke19') {
        const spike = Math.max(1, Math.round(num([15, 22, 400])));
        const farFoe = enemiesNear(caster, HEX_WIDTH * 4.2).pop() ?? target;
        const fromSpike = { x: caster.x, z: caster.z };
        seq(3, 0.18, (i) => {
          fx(farFoe, '#ff4f4f', { hit: i, hits: 3, part: 'spike', fromX: fromSpike.x, fromZ: fromSpike.z });
          farFoe.lockeMarks = (farFoe.lockeMarks ?? 0) + 1;
          return hurt(farFoe, spike, 'magic');
        });
        const fdx = farFoe.x - caster.x;
        const fdz = farFoe.z - caster.z;
        const flen = Math.hypot(fdx, fdz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, farFoe.x - (fdx / flen) * 0.9));
        caster.z = Math.max(-6.2, Math.min(6.2, farFoe.z - (fdz / flen) * 0.9));
        const fin = Math.max(1, Math.round(num([125, 185, 2500])));
        seq(1, 0, () => {
          fx(farFoe, '#ff4f4f', { part: 'finish', isCrit: true });
          return hurt(farFoe, fin, 'magic', true);
        }, { start: 0.22 });
      } else if (caster.champId === 'DA_Mel19') {
        const bolts = starIdx >= 2 ? 60 : 30;
        const bDmg = Math.max(1, Math.round(num([19, 29, 200])));
        seq(bolts, starIdx >= 2 ? 1.6 : 1.2, (i) => {
          const pool = enemiesByDistance(caster).slice(0, 3);
          const mf = pool[i % Math.max(1, pool.length)];
          if (!mf) return 0;
          // Three stacks of Blues are worth 5% more damage from this skill.
          const blue = 1 + 0.05 * Math.floor((mf.blues ?? 0) / 3);
          mf.blues = (mf.blues ?? 0) + 1;
          return shoot(mf, bDmg * blue, 'magic', '#c496ff', 0, { hit: i, hits: bolts }, { flight: flightTime(caster, mf, 12, 0.4) });
        });
      } else if (caster.champId === 'DA_Shyvana19') {
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#66e3ff', text: '드래곤의 힘!' });
      } else if (caster.champId === 'DA_Thresh19') {
        const healAmt = Math.round(num([340, 475, 1500]));
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        this.tempDurability(caster, 0.15, 3);
        // Three seconds of stealing max health from the three closest enemies.
        const drain = num([50, 75, 1000]) / 3;
        const pool = enemiesByDistance(caster).slice(0, 3);
        seq(3, 3, (i) => {
          let stolen = 0;
          for (const f of pool) {
            if (!f.alive) continue;
            fx(f, '#7bd88f', { hit: i, hits: 3, seconds: 1 });
            const take = Math.min(drain, f.maxHp - 1);
            f.maxHp -= take;
            f.hp = Math.max(1, Math.min(f.hp, f.maxHp));
            caster.maxHp += take;
            caster.hp += take;
            stolen += take;
          }
          return stolen;
        });
      } else if (caster.champId === 'DA_Vayne19') {
        this.tempDurability(caster, 0.9, 2);
        const phys = Math.max(1, Math.round(num([175, 265, 2400])));
        const pct = [0.015, 0.025, 0.2][starIdx];
        seq(3, 0.9, (i) => {
          const d = strikeFocus(i, 3, phys, 'physical', '#ff4f4f');
          return d + (focus.alive ? hurt(focus, Math.max(1, Math.round(focus.maxHp * pct)), 'true') : 0);
        });
      } else if (caster.champId === 'DA_Wukong19') {
        const healAmt = Math.round(num([508, 694, 2350], healScale));
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        const cloneDmg = Math.max(1, Math.round(num([30, 45, 2500])));
        // Six clones rush outwards, then run back through the same enemies.
        seq(2, 1, (i) => {
          fx(caster, '#ffd452', { hit: i, hits: 2, part: i === 0 ? 'out' : 'back', radius: 3.8 });
          const hitPool = enemiesNear(caster, 3.8);
          if (i === 0) {
            for (const f of hitPool) {
              f.baseArmor = Math.max(0, f.baseArmor - 5);
              f.baseMr = Math.max(0, f.baseMr - 5);
              this.refreshActorDerived(f);
            }
          } else {
            caster.baseArmor += 5 * hitPool.length;
            caster.baseMr += 5 * hitPool.length;
          }
          return hurtAll(hitPool, cloneDmg, 'physical');
        });
      } else if (caster.champId === 'DA_Xayah19') {
        const feathers = starIdx >= 2 ? 60 : 30;
        const fDmg = Math.max(1, Math.round(num([26, 40, 166])));
        // The feathers gather above her first, then fly in the same order.
        const gather = channelTime * 0.45;
        seq(feathers, gather, (i) => {
          const xt = focusTarget();
          if (!xt) return 0;
          xt.baseArmor = Math.max(0, xt.baseArmor - 1);
          this.refreshActorDerived(xt);
          return shoot(xt, fDmg, 'physical', '#ffd86b', 0, { hit: i, hits: feathers }, { flight: gather + flightTime(caster, xt, 22) });
        }, { channel: true });
      } else if (caster.champId === 'DA_Yone19') {
        const strikes = (starIdx >= 2 ? 30 : 10) + (caster.bias ? 2 : 0);
        const pierce = (f: SimCombatActor) => {
          if (!caster.bias) return;
          f.armorShredPct = Math.max(f.armorShredPct, 0.3);
          f.armorShredTimer = Math.max(f.armorShredTimer, 0.3);
          this.refreshActorDerived(f);
        };
        const sDmg = Math.max(1, Math.round(num([42, 63, 350])));
        seq(strikes, 0.95, (i) => {
          const pool = enemiesByDistance(caster).slice(0, 3);
          const primary = focusTarget();
          const others = pool.filter((f) => f !== primary);
          const yf = i % 5 < 3 || others.length === 0 ? primary : others[i % others.length];
          if (!yf) return 0;
          pierce(yf);
          fx(yf, i % 2 === 0 ? '#ff5f87' : '#6fb8ff', { hit: i, hits: strikes });
          return hurt(yf, sDmg, 'physical');
        }, { channel: true });
        const cleave = Math.max(1, Math.round(num([235, 350, 1500])));
        seq(1, 0, () => {
          const ct = focusTarget();
          if (!ct) return 0;
          fx(ct, '#ff5f87', { part: 'cleave', isCrit: true });
          pierce(ct);
          return hurt(ct, cleave, 'physical', true);
        }, { start: 1.0, channel: true });
      } else if (caster.champId === 'DA_Yorick19') {
        const healAmt = Math.round(num([579, 752, 1837]));
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        const finalDmg = Math.max(1, Math.round(num([100, 150, 2400])));
        const dot = Math.max(1, Math.round(num([25, 40, 1250])));
        const stage = { x: caster.x, z: caster.z };
        fx(stage, '#5affc8', { part: 'zone', radius: 3.8, seconds: channelTime });
        seq(3, channelTime - 0.1, (i) => {
          fx(stage, '#5affc8', { part: 'beat', hit: i, hits: 3, radius: 3.8 });
          return hurtAll(enemiesNear(stage, 3.8), dot, 'magic', i > 0);
        }, { channel: true });
        seq(1, 0, () => {
          fx(stage, '#5affc8', { part: 'final', radius: 3.8 });
          for (const f of enemiesNear(stage, 3.8)) this.applySlow(f, 0.2, 4);
          return hurtAll(enemiesNear(stage, 3.8), finalDmg, 'magic');
        }, { start: channelTime - 0.08, channel: true });
      } else if (caster.champId === 'DA_Yuumi19') {
        const disc = Math.max(1, Math.round(num([200, 300, 1500])));
        fx(target, '#7a8bff');
        totalDealt += hurt(target, disc, 'magic');
        const stack = { count: (target.discs?.count ?? 0) + 1, damage: (target.discs?.damage ?? 0) + disc, from: caster.uid };
        target.discs = stack.count >= 4 ? undefined : stack;
        // The fourth disc brings the pile down: 45% of it on the target, 45% split among four neighbours.
        if (stack.count >= 4) {
          seq(1, 0, () => {
            fx(target, '#ff8be6', { part: 'collapse', isCrit: true });
            const near = enemiesNear(target, 99).filter((f) => f !== target).slice(0, 4);
            return (target.alive ? hurt(target, stack.damage * 0.45, 'magic', true) : 0) + hurtAll(near, (stack.damage * 0.45) / Math.max(1, near.length), 'magic', false, true);
          }, { start: 0.3, lasting: true });
        }
      } else if (caster.champId === 'DA_Zac19') {
        // Gathers himself while healing, then leaps.
        const charge = starIdx >= 2 ? 1 : 2;
        caster.castLockTimer = Math.max(caster.castLockTimer, charge + 0.3);
        this.tempDurability(caster, starIdx >= 2 ? 0.5 : 0.15, charge);
        const healTick = num([631, 806, 2005]) / 4;
        seq(4, charge, () => {
          fx(caster, '#36f0e1', { part: 'charge' });
          showHeal(caster, this.healActor(caster, caster, healTick, false));
          return 0;
        }, { channel: true });
        const smash = num([250, 375, 3500]);
        seq(1, 0, () => {
          const zt = focusTarget();
          if (!zt) return 0;
          const from = { x: caster.x, z: caster.z };
          const zlen = worldDistance(from.x, from.z, zt.x, zt.z) || 1;
          caster.x = Math.max(-6.4, Math.min(6.4, zt.x - ((zt.x - from.x) / zlen) * 0.9));
          caster.z = Math.max(-6.2, Math.min(6.2, zt.z - ((zt.z - from.z) / zlen) * 0.9));
          fx(zt, '#36f0e1', { fromX: from.x, fromZ: from.z });
          const hit = enemiesNear(caster, 2.8);
          for (const f of hit) this.applyStun(caster, f, 0.9);
          return hurtAll(hit, smash, 'magic');
        }, { start: charge, channel: true });
      } else if (caster.champId === 'DA_Amumu19') {
        const healAmt = Math.round(num([450, 575, 725]));
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        const stunDur = [1.25, 1.5, 1.75][starIdx];
        const dmg = Math.max(1, Math.round(num([100, 150, 240])));
        for (const f of enemiesByDistance(caster).slice(0, 4)) {
          fx(f, '#b9f2a0');
          this.applyStun(caster, f, stunDur);
          totalDealt += hurt(f, dmg, 'magic');
        }
      } else if (caster.champId === 'DA_Bard19') {
        // The spirit herd stampedes through the line, losing 30% damage per enemy pierced.
        let mult = 1;
        const base = num([265, 400, 690]);
        const line = enemiesByDistance(caster).slice(0, 4);
        fx(line[line.length - 1] ?? target, '#f2b84b');
        seq(line.length, line.length * 0.1, (i) => {
          const d = hurt(line[i], Math.max(1, Math.round(base * mult)), 'magic');
          mult = Math.max(0.25, mult * 0.7);
          return d;
        });
      } else if (caster.champId === 'DA_Braum19') {
        this.addShield(caster, caster, num([385, 523, 731], healScale), '보호막', 4);
        const dmg = Math.max(1, Math.round(num([120, 180, 300])));
        for (const f of foes.filter((x) => x.alive && worldDistance(caster.x, caster.z, x.x, x.z) <= 2.4)) {
          this.applyStun(caster, f, 1);
          totalDealt += this.applyDamage(caster, f, dmg, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#7a8bff', text: '리듬 강타!' });
      } else if (caster.champId === 'DA_Briar19') {
        showHeal(caster, this.healActor(caster, caster, Math.round(num([80, 120, 160], healScale)), false));
        const farFoe = enemiesNear(caster, HEX_WIDTH * 3.2).pop() ?? target;
        const bdx = farFoe.x - caster.x;
        const bdz = farFoe.z - caster.z;
        const blen = Math.hypot(bdx, bdz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, farFoe.x - (bdx / blen) * 0.9));
        caster.z = Math.max(-6.2, Math.min(6.2, farFoe.z - (bdz / blen) * 0.9));
        fx(farFoe, '#ff5268', { part: 'land' });
        const land = Math.max(1, Math.round(num([95, 145, 230])));
        totalDealt += hurtAll(enemiesNear(caster, 2.4), land, 'physical');
        const cleave = Math.max(1, Math.round(num([83, 125, 210])));
        focus = farFoe;
        seq(3, 0.75, (i) => strikeFocus(i, 3, cleave, 'physical', '#ff5268'), { start: 0.3 });
      } else if (caster.champId === 'DA_Draven19') {
        // The giant record strikes, then leaves a whirl that keeps cutting for 3 seconds.
        const direct = Math.max(1, Math.round(num([155, 235, 370])));
        const whirl = { x: target.x, z: target.z };
        fx(target, '#ffd452');
        totalDealt += hurt(target, direct, 'physical');
        const spinTotal = num([140, 215, 335]) * 2;
        seq(6, 3, (i) => {
          if (i === 0) fx(whirl, '#ffd452', { part: 'whirl', seconds: 3, radius: 2.4 });
          const pool = enemiesNear(whirl, 2.4);
          return pool.length > 0 ? hurtAll(pool, spinTotal / 6 / pool.length, 'physical', i > 0) : 0;
        }, { lasting: true });
      } else if (caster.champId === 'DA_Ekko19') {
        const healAmt = Math.round(num([125, 150, 200]) + (caster.ekkoRewind ?? 0));
        caster.ekkoRewind = 0;
        showHeal(caster, this.healActor(caster, caster, healAmt, false));
        const slam = Math.max(1, Math.round(num([230, 345, 675])));
        totalDealt += this.applyDamage(caster, target, slam, 'magic', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#34f2c3', text: '시간 되돌리기!' });
      } else if (caster.champId === 'DA_Evelynn19') {
        const edx = target.x - caster.x;
        const edz = target.z - caster.z;
        const elen = Math.hypot(edx, edz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, target.x + (edx / elen) * 0.9));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z + (edz / elen) * 0.9));
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(num([230, 345, 550]))), 'magic', { isSkill: true, ignoreResist: 0.35 });
        const arc = Math.max(1, Math.round(num([90, 135, 215])));
        for (const f of foes.filter((x) => x.alive && x.uid !== target.uid && worldDistance(caster.x, caster.z, x.x, x.z) <= 2.8)) {
          totalDealt += this.applyDamage(caster, f, arc, 'magic', { isSkill: true, ignoreResist: 0.35 });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#d96bff', text: '악당!', spellKind: 'shadow_strike' });
      } else if (caster.champId === 'DA_Galio19') {
        this.addShield(caster, caster, num([410, 548, 906], healScale), '보호막', 4);
        const topFoe = this.topDealer(foes) ?? target;
        this.applyStun(caster, topFoe, 1.0);
        totalDealt += this.applyDamage(caster, topFoe, Math.max(1, Math.round(num([120, 180, 300]))), 'magic', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: topFoe.x, toZ: topFoe.z, color: '#e6c57a', text: '몰아치는 폭풍!' });
      } else if (caster.champId === 'DA_Kaisa19') {
        caster.asPct += 0.15;
        fx(caster, '#d96bff');
      } else if (caster.champId === 'DA_KSante19') {
        const kdx = target.x - caster.x;
        const kdz = target.z - caster.z;
        const klen = Math.hypot(kdx, kdz) || 1;
        this.addShield(caster, caster, num([600, 700, 850], healScale), '', 4);
        fx(target, '#ffb347', { part: 'dash' });
        caster.x = Math.max(-6.4, Math.min(6.4, target.x - (kdx / klen) * 0.9));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z - (kdz / klen) * 0.9));
        this.applyStun(caster, target, 1.25);
        // Everyone he lands next to turns on him.
        for (const f of enemiesNear(caster, 2.4)) this.lockedTargetUid.set(f.uid, caster.uid);
        const kSlam = Math.max(1, Math.round(num([150, 225, 360])));
        seq(1, 0, () => {
          const kt = focusTarget();
          if (!kt) return 0;
          fx(kt, '#ffb347', { part: 'slam' });
          return hurt(kt, kSlam, 'physical');
        }, { start: 0.76, channel: true });
      } else if (caster.champId === 'DA_Malzahar19') {
        // Two-second beam; the energy bursts four times in rhythm around the target.
        const beam = (num([275, 415, 660])) / 4;
        const pulse = Math.max(1, Math.round(num([36, 54, 86])));
        const hold = Math.max(2, channelTime);
        caster.castLockTimer = Math.max(caster.castLockTimer, hold);
        seq(4, hold, (i) => {
          const mt = focusTarget();
          if (!mt) return 0;
          fx(mt, '#b87dff', { hit: i, hits: 4, seconds: hold / 4 });
          let d = hurt(mt, beam, 'magic', false, i > 0);
          for (const f of enemiesNear(mt, 2.4)) {
            f.mrShredPct = Math.max(f.mrShredPct, 0.3);
            f.mrShredTimer = Math.max(f.mrShredTimer, 4);
            d += hurt(f, pulse, 'magic', false, i > 0);
          }
          return d;
        }, { channel: true });
      } else if (caster.champId === 'DA_Senna19') {
        const marked = target.sennaMark === caster.uid;
        target.sennaMark = marked ? undefined : caster.uid;
        const dmg = Math.max(1, Math.round(num(marked ? [300, 450, 765] : [200, 300, 510])));
        totalDealt += this.applyDamage(caster, target, dmg, 'physical', { isSkill: true, crit: marked });
        if (marked) caster.dmgAmp += 0.08;
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#34f2c3', part: marked ? 'marked' : undefined });
      } else if (caster.champId === 'DA_Swain19') {
        if (caster.spellCastCount === 1) {
          const hpBonus = Math.round(num([220, 275, 400]));
          caster.maxHp += hpBonus;
          caster.hp += hpBonus;
          caster.demonAura = num([20, 30, 48]);
        } else {
          showHeal(caster, this.healActor(caster, caster, Math.round(num([275, 350, 475])), false));
          caster.demonAura = (caster.demonAura ?? 0) + num([5, 8, 12]);
        }
        fx(caster, '#f04c4c', { part: 'form' });
      } else if (caster.champId === 'DA_Syndra19') {
        totalDealt += hurt(target, Math.max(1, Math.round(num([350, 525, 850]))), 'magic');
        fx(target, '#b98bff');
        const bDmg = Math.max(1, Math.round(num([110, 165, 265])));
        seq(1, 0, () => {
          const others = enemiesNear(caster, 99).filter((x) => x.uid !== target.uid);
          const behind = others.filter((x) => (x.x - target.x) * (target.x - caster.x) + (x.z - target.z) * (target.z - caster.z) > 0);
          const bounce = (behind.length > 0 ? behind : others).sort((a, b) => a.items.length - b.items.length)[0];
          if (!bounce) return 0;
          fx(bounce, '#b98bff', { part: 'bounce', fromX: target.x, fromZ: target.z });
          return hurt(bounce, bDmg, 'magic');
        }, { start: 0.28, lasting: true });
      } else if (caster.champId === 'DA_Tibbers19') {
        this.addShield(caster, caster, num([550, 650, 800], healScale), '보호막', 4);
        // Casting while enraged restarts the fading attack speed.
        if (caster.raged) this.tempBuff(caster, 6, 2, 0, true, true);
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#ff6b3d', text: '소녀의 단짝!' });
      } else if (caster.champId === 'DA_Viego19') {
        // Ten swords, and those won for good, gather around the target, hang for a moment, then run it through.
        const swords = 10 + Math.floor((this.viegoTakedowns.get(caster.uid) ?? 0) / 8);
        const swordDmg = Math.max(1, Math.round(num([29, 45, 70])));
        fx(target, '#4dffb0', { part: 'summon', seconds: 0.4 });
        seq(swords, 0.4, (i) => strikeFocus(i, swords, swordDmg, 'physical', '#4dffb0'), { start: 0.4, lasting: true });
      } else if (caster.champId === 'DA_Annie19') {
        const cone = Math.max(1, Math.round(num([80, 120, 180])));
        for (const f of this.inCone(caster, target, 4.4, 0.6)) {
          this.applyBurn(f, 0.01, true, 4);
          totalDealt += this.applyDamage(caster, f, cone, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff6b3d', text: '불꽃!' });
      } else if (caster.champId === 'DA_Ashe19') {
        // Six attacks of three arrows each.
        const arrow = Math.max(1, Math.round(num([35, 53, 80]) * 3));
        seq(6, channelTime, (i) => {
          const dealt = strikeFocus(i, 6, arrow, 'physical', '#7fe0ff', 24);
          const t = focusTarget();
          // Three arrows per replaced attack, 45% on-hit each.
          if (t) for (let k = 0; k < 3; k++) this.applyOnHit(caster, t, 0.45 / 3);
          return dealt;
        }, { channel: true });
      } else if (caster.champId === 'DA_Camille19') {
        const kick = Math.max(1, Math.round(num([255, 380, 610])));
        for (const f of this.inCone(caster, target, 3.6, 0.8)) {
          totalDealt += this.applyDamage(caster, f, kick, 'physical', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff4f4f', text: '갈고리 발차기!' });
      } else if (caster.champId === 'DA_Elise19') {
        if (caster.spellCastCount === 1 && caster.alive) {
          const hpBonus = Math.round(num([280, 330, 400]));
          caster.maxHp += hpBonus;
          caster.hp += hpBonus;
        } else {
          showHeal(caster, this.healActor(caster, caster, Math.round(num([230, 300, 350])), false));
        }
        const top = this.topDealer(foes) ?? target;
        const topFoe = this.onLine(caster, top)[0] ?? top;
        this.applyStun(caster, topFoe, 1.5);
        totalDealt += this.applyDamage(caster, topFoe, Math.max(1, Math.round(num([90, 135, 200]))), 'magic', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: topFoe.x, toZ: topFoe.z, color: '#66e3ff', text: '고치!' });
      } else if (caster.champId === 'DA_Ezreal19') {
        const boom = caster.bias ? 1.25 : 1;
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(num([230, 345, 530]) * boom)), 'physical', { isSkill: true });
        const rad = caster.bias && caster.spellCastCount % 3 === 0 ? 3.6 : 2.2;
        const spl = Math.max(1, Math.round(num([76, 114, 175]) * boom));
        for (const f of foes.filter((x) => x.alive && x.uid !== target.uid && worldDistance(target.x, target.z, x.x, x.z) <= rad)) {
          totalDealt += this.applyDamage(caster, f, spl, 'physical', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff5f87', part: rad > 3 ? 'big' : undefined });
      } else if (caster.champId === 'DA_Gnar19') {
        caster.asPct += (0.09 * caster.ap) / 100;
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(num([120, 180, 270]))), 'physical', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff9447', text: '단단한 바위!' });
      } else if (caster.champId === 'DA_Gragas19') {
        // 12% stronger for every three-star K/DA ally.
        const fans = 1 + 0.12 * this.combatActors.filter((x) => x.alive && x.team === caster.team && x !== caster && x.star >= 3 && x.traits.includes('K/DA')).length;
        const cheer = num([74, 94, 127]) * fans;
        seq(5, 5, (i) => {
          fx(caster, '#d96bff', { part: 'cheer', hit: i, hits: 5 });
          showHeal(caster, this.healActor(caster, caster, cheer, false));
          return 0;
        });
        fx(target, '#d96bff');
        caster.onHitBuff = { dmg: num([117, 183, 285]) * fans, left: 5 };
      } else if (caster.champId === 'DA_Illaoi19') {
        if (caster.team === 'player' && this.quest.fame >= 175) {
          // Platinum: durability and a gold instead of the heal.
          this.tempDurability(caster, 0.15, 2.5);
          this.gold += 1;
        } else {
          showHeal(caster, this.healActor(caster, caster, Math.round(num([300, 350, 550])), false));
          if (caster.team === 'player' && ROUND_SCHEDULE[this.scheduleIndex]?.type === 'pvp') {
            this.quest.fame += 3 + Math.floor(Math.min(70, this.gold) / 10);
          }
        }
        const slam = Math.max(1, Math.round(num([120, 180, 270])));
        for (const f of this.onLine(caster, target, HEX_WIDTH * 2.4)) {
          totalDealt += this.applyDamage(caster, f, slam, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#7a8bff', text: '저작권료!' });
      } else if (caster.champId === 'DA_Jax19') {
        const jDmg = this.applyDamage(caster, target, Math.max(1, Math.round(num([190, 285, 450]))), 'magic', { isSkill: true });
        totalDealt += jDmg;
        caster.asPct += 0.1;
        if (caster.traits.includes('EDM') && traitCount('EDM') >= 2) {
          const laser = Math.max(1, Math.round(num([42, 63, 100])));
          for (const f of enemiesByDistance(caster).slice(0, 2)) {
            fx(f, '#5affc8');
            totalDealt += hurt(f, laser, 'magic');
          }
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#4cf0ff', text: '즉시 분쇄!' });
      } else if (caster.champId === 'DA_Karthus19') {
        const dmg = Math.max(1, Math.round(num([440, 660, 1000])));
        fx(target, '#52b8ff');
        totalDealt += hurt(target, dmg, 'magic');
        if (!target.alive) {
          seq(1, 0, () => {
            const next = focusTarget();
            if (!next) return 0;
            fx(next, '#52b8ff');
            return hurt(next, Math.round(dmg * 0.7), 'magic');
          }, { start: 0.35 });
        }
      } else if (caster.champId === 'DA_Katarina19') {
        const spin = Math.max(1, Math.round(num([120, 180, 285])));
        fx(caster, '#ff5268', { part: 'spin', radius: 2.4 });
        for (const f of enemiesNear(caster, 2.4)) this.captivate(f, 8);
        totalDealt += hurtAll(enemiesNear(caster, 2.4), spin, 'magic');
        const rip = Math.max(1, Math.round(num([240, 360, 610])));
        seq(1, 0, () => {
          const kt = focusTarget();
          if (!kt) return 0;
          this.captivate(kt, 8);
          fx(kt, '#ff5268', { part: 'rip', isCrit: true });
          return hurt(kt, rip, 'magic');
        }, { start: 0.3, channel: true });
      } else if (caster.champId === 'DA_Kayn19') {
        const kdx = target.x - caster.x;
        const kdz = target.z - caster.z;
        const klen = Math.hypot(kdx, kdz) || 1;
        const swept = this.onLine(caster, target, klen + HEX_WIDTH * 1.2);
        caster.x = Math.max(-6.4, Math.min(6.4, target.x + (kdx / klen) * 0.9));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z + (kdz / klen) * 0.9));
        const sweep = Math.max(1, Math.round(num([120, 185, 285])));
        for (const f of swept) {
          totalDealt += this.applyDamage(caster, f, sweep, 'physical', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff5f87', text: '밤의 그림자!', spellKind: 'shadow_strike' });
      } else if (caster.champId === 'DA_Kennen19') {
        const zap = Math.max(1, Math.round(num([12, 18, 30])));
        seq(3, 3, (i) => {
          const near = enemiesNear(caster, 2.4);
          for (const f of near) fx(f, '#8be9ff', { hit: i, hits: 3 });
          return hurtAll(near, zap, 'magic', i > 0);
        });
      } else if (caster.champId === 'DA_Kobuko19') {
        const perk = num([42, 58, 83]);
        seq(8, 8, (i) => {
          fx(caster, '#ff8be6', { hit: i, hits: 8 });
          showHeal(caster, this.healActor(caster, caster, perk, false));
          return 0;
        });
      } else if (caster.champId === 'DA_Lillia19') {
        showHeal(caster, this.healActor(caster, caster, Math.round(num([330, 400, 600])), false));
        const slam = Math.max(1, Math.round(num([120, 180, 270])));
        for (const f of foes.filter((x) => x.alive && worldDistance(target.x, target.z, x.x, x.z) <= 2.2)) {
          this.applyWeaken(f, 0.1, 5);
          totalDealt += this.applyDamage(caster, f, slam, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#d96bff', text: '릴리아!' });
      } else if (caster.champId === 'DA_Lucian19') {
        caster.x = Math.max(-6.4, Math.min(6.4, caster.x + (Math.random() - 0.5) * 1.4));
        caster.z = Math.max(-6.2, Math.min(6.2, caster.z + (Math.random() - 0.5) * 1.4));
        const shot = Math.max(1, Math.round(num([98, 147, 223])));
        seq(2, 0.44, (i) => strikeFocus(i, 2, shot, 'physical', '#ff86a4', 22), { channel: true });
      } else if (caster.champId === 'DA_Lulu19') {
        const ally = this.combatActors.filter((a) => a.alive && a.team === caster.team).sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp))[0] ?? caster;
        if (caster.spellCastCount % 2 === 1) {
          this.tempBuff(ally, 5, num([0.8, 0.9, 1], healScale), 0, true);
          ally.onHitBuff = { dmg: num([20, 30, 45]), left: 5 };
          this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: ally.x, toZ: ally.z, color: '#ff8be6', text: '변덕쟁이!' });
        } else {
          const hpB = Math.round(num([175, 260, 395]));
          ally.maxHp += hpB;
          ally.hp += hpB;
          this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: ally.x, toZ: ally.z, color: '#7bd88f', part: 'grow' });
          const stomp = num([20, 30, 45]);
          seq(5, 5, (i) => (ally.alive ? hurtAll(enemiesNear(ally, 2.4), stomp, 'magic', i > 0) : 0), { start: 1, lasting: true });
          seq(1, 0, () => {
            ally.maxHp = Math.max(1, ally.maxHp - hpB);
            ally.hp = Math.min(ally.hp, ally.maxHp);
            return 0;
          }, { start: 5, lasting: true });
        }
      } else if (caster.champId === 'DA_Lux19') {
        const standing = foes.filter((x) => x.alive);
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(num([300, 450, 675]))), 'magic', { isSkill: true });
        const spl = Math.max(1, Math.round(num([160, 240, 360])));
        for (const f of foes.filter((x) => x.alive && x.uid !== target.uid && worldDistance(target.x, target.z, x.x, x.z) <= 3.0)) {
          totalDealt += this.applyDamage(caster, f, spl, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#66e3ff', text: '빛의 광선!' });
        caster.mana = Math.min(caster.maxMana, caster.mana + 8 * standing.filter((x) => !x.alive).length);
      } else if (caster.champId === 'DA_Nasus19') {
        // A two-hex sanctuary stays on the ground for 5 seconds.
        const zone = { x: caster.x, z: caster.z };
        const zHeal = num([100, 130, 225]);
        const zDmg = num([30, 45, 70]);
        fx(zone, '#e6c57a', { part: 'zone', radius: 3.6, seconds: 5 });
        seq(5, 5, (i) => {
          showHeal(caster, this.healActor(caster, caster, zHeal, false));
          for (const al of this.combatActors) {
            if (al.alive && al.team === caster.team && al !== caster && worldDistance(zone.x, zone.z, al.x, al.z) <= 3.6) this.healActor(caster, al, num([20, 30, 50]), false);
          }
          for (const f of enemiesNear(zone, 3.6)) if (f.maxHp < caster.maxHp) this.captivate(f);
          return hurtAll(enemiesNear(zone, 3.6), zDmg, 'magic', i > 0);
        });
      } else if (caster.champId === 'DA_Neeko19') {
        const pollen = Math.max(1, Math.round(num([74, 110, 165])));
        seq(3, 0.45, (i) => strikeFocus(i, 3, pollen, 'magic', '#ff8bd8', 13));
      } else if (caster.champId === 'DA_Olaf19') {
        showHeal(caster, this.healActor(caster, caster, Math.round(num([19, 28, 46]) * 2), false));
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(caster.ad * 1.4)), 'physical', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff6036', text: '광전사!' });
      } else if (caster.champId === 'DA_Qiyana19') {
        const qdx = target.x - caster.x;
        const qdz = target.z - caster.z;
        const qlen = Math.hypot(qdx, qdz) || 1;
        caster.x = Math.max(-6.4, Math.min(6.4, target.x + (qdx / qlen) * 0.85));
        caster.z = Math.max(-6.2, Math.min(6.2, target.z + (qdz / qlen) * 0.85));
        // The game does not say how often the colour changes; here it turns with every cast. Gold adds one of the others.
        const colour = (caster.spellCastCount - 1) % 4;
        const second = colour === 3 ? Math.floor(Math.random() * 3) : -1;
        const has = (i: number): boolean => colour === i || second === i;
        const boost = has(0) ? 1.2 : 1;
        let dealt = this.applyDamage(caster, target, Math.max(1, Math.round(num([240, 360, 545]) * boost)), 'physical', { isSkill: true });
        const side = Math.max(1, Math.round(num([120, 180, 273]) * boost));
        for (const f of foes.filter((x) => x.alive && x.uid !== target.uid && worldDistance(caster.x, caster.z, x.x, x.z) <= 2.6)) {
          dealt += this.applyDamage(caster, f, side, 'physical', { isSkill: true });
        }
        totalDealt += dealt;
        if (has(1)) showHeal(caster, this.healActor(caster, caster, dealt * 0.2, false));
        if (has(2)) caster.mana = Math.min(caster.maxMana, caster.mana + 10);
        if (colour === 3 && caster.team === 'player' && !this.isBot(caster)) this.gold += 1;
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#34f2c3', text: '재생목록!', spellKind: 'shadow_strike' });
      } else if (caster.champId === 'DA_RenataGlasc19') {
        // Two poison stacks on the target and one on two others, ticking for 15 seconds.
        const dot = num([175, 260, 600]);
        const pool = [target, ...enemiesNear(target, 99).filter((x) => x.uid !== target.uid)].slice(0, 3);
        for (const f of pool) {
          fx(f, '#c4ff5a');
          this.captivate(f, f.star < caster.star ? 6 : 3);
        }
        seq(15, 15, (i) => {
          let d = 0;
          pool.forEach((f, idx) => {
            if (!f.alive) return;
            if (i > 0) fx(f, '#c4ff5a', { part: 'tick', hit: i, hits: 15 });
            d += hurt(f, (idx === 0 ? dot : dot * 0.5) / 15, 'magic', false, i > 0);
          });
          return d;
        }, { lasting: true });
      } else if (caster.champId === 'DA_Renekton19') {
        const hpB = [180, 230, 325][starIdx];
        caster.maxHp += hpB;
        caster.hp += hpB;
        const spin = Math.max(1, Math.round(num([176, 282, 486])));
        for (const f of foes.filter((x) => x.alive && worldDistance(caster.x, caster.z, x.x, x.z) <= 2.4)) {
          totalDealt += this.applyDamage(caster, f, spin, 'physical', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#36f0e1', text: '악어 락!' });
      } else if (caster.champId === 'DA_Samira19') {
        const bullet = Math.max(1, Math.round(num([35, 53, 79])));
        seq(10, channelTime, (i) => strikeFocus(i, 10, bullet, 'physical', '#ff5f87', 26), { channel: true });
      } else if (caster.champId === 'DA_Taric19') {
        const sh = Math.round(num([275, 350, 500]));
        for (const al of this.combatActors.filter((a) => a.alive && a.team === caster.team && (a === caster || (a.hp < a.maxHp && worldDistance(caster.x, caster.z, a.x, a.z) <= 3.6)))) {
          this.addShield(caster, al, sh, '보호막', 4);
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#36d9d9', text: '보호막!' });
      } else if (caster.champId === 'DA_Tristana19') {
        const bomb = Math.max(1, Math.round(num([155, 230, 345])));
        const big = Math.max(1, Math.round(num([310, 460, 690])));
        const pool = enemiesByDistance(caster).slice(0, 3);
        for (const f of pool) fx(f, '#ff8be6', { part: 'throw' });
        seq(pool.length, pool.length * 0.18, (i) => {
          const last = i === pool.length - 1;
          fx(pool[i], '#ff8be6', { part: last ? 'big' : 'boom', isCrit: last });
          return hurt(pool[i], last ? big : bomb, 'physical');
        }, { start: 0.4, lasting: true });
      } else if (caster.champId === 'DA_Varus19') {
        this.applySlow(target, 0.2, 4);
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(num([275, 415, 660]))), 'physical', { isSkill: true });
        const adj = Math.max(1, Math.round(num([138, 208, 330])));
        for (const f of foes.filter((x) => x.alive && x.uid !== target.uid && worldDistance(target.x, target.z, x.x, x.z) <= 2.2)) {
          this.applySlow(f, 0.2, 4);
          totalDealt += this.applyDamage(caster, f, adj, 'physical', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff4f4f', text: '천 발의 화살!', spellKind: 'arrow_volley' });
      } else if (caster.champId === 'DA_Yunara19') {
        // One more orb per attack for the rest of the combat.
        caster.orbs = (caster.orbs ?? 0) + 1;
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(num([17, 26, 40]))), 'physical', { isSkill: true });
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#66e3ff', text: '영혼 단련!' });
      } else if (caster.champId === 'DA_Ziggs19') {
        totalDealt += this.applyDamage(caster, target, Math.max(1, Math.round(num([155, 235, 355]))), 'magic', { isSkill: true });
        const adj = Math.max(1, Math.round(num([70, 105, 160])));
        for (const f of foes.filter((x) => x.alive && x.uid !== target.uid && worldDistance(target.x, target.z, x.x, x.z) <= 2.2)) {
          totalDealt += this.applyDamage(caster, f, adj, 'magic', { isSkill: true });
        }
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: target.x, toZ: target.z, color: '#ff8be6', text: '글ㄹ1터밤!' });
      } else if (caster.champId === 'DA_Zoe19') {
        const farFoe = enemiesByDistance(caster).pop() ?? target;
        const dmg = Math.max(1, Math.round(num([470, 705, 1200])));
        const before = farFoe.hp + farFoe.shield;
        fx(farFoe, '#ffb3f0');
        totalDealt += hurt(farFoe, dmg, 'magic');
        if (!farFoe.alive && dmg > before) {
          seq(1, 0, () => {
            const next = enemiesNear(farFoe, 99)[0];
            if (!next) return 0;
            fx(next, '#ffb3f0', { part: 'bounce', fromX: farFoe.x, fromZ: farFoe.z });
            return hurt(next, dmg - before, 'magic');
          }, { start: 0.25, lasting: true });
        }
      }
      caster.lastSpellDamage = totalDealt;
    }
    if (!isTwistedFate && !isBespokeSpell && seraForm === null && def.secondaryDamage?.[starIdx] && def.name !== '아리') {
      const sec = Math.max(1, Math.round(num(def.secondaryDamage)));
      const t = targets.find((x) => x.alive) ?? target;
      if (t.alive) {
        const sd = this.applyDamage(caster, t, sec, def.damageType, { isSkill: true });
        totalDealt += sd;
        this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: t.x, toZ: t.z, color: def.palette.glow, text: `${sd}` });
      }
    }
    caster.lastSpellDamage = totalDealt;
    this.showSpellNumbers = false;
    // Baron Nashor (One Monster Band): after his first cast, steal 5% of AD/AP/AS/crit from every enemy.
    if (caster.champId === 'DA_BaronNashor19' && !caster.baronStolen) {
      caster.baronStolen = true;
      const victims = this.combatActors.filter((f) => f.alive && f.team !== caster.team);
      for (const f of victims) {
        const adSteal = f.baseAd * 0.05;
        f.baseAd = Math.max(1, f.baseAd - adSteal);
        caster.baseAd += adSteal;
        const apSteal = f.baseAp * 0.05;
        f.baseAp = Math.max(1, f.baseAp - apSteal);
        caster.baseAp += apSteal;
        const asSteal = f.baseAs * 0.05;
        f.baseAs = Math.max(0.1, f.baseAs - asSteal);
        caster.baseAs += asSteal;
        const critSteal = Math.min(f.critChance, 0.05);
        f.critChance -= critSteal;
        caster.critChance += critSteal;
        this.refreshActorDerived(f);
      }
      this.refreshActorDerived(caster);
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_soul', fromX: caster.x, fromZ: caster.z, toX: caster.x, toZ: caster.z, color: '#c084fc' });
    }

    // Ionic Spark: enemies within 2 hexes that cast take 150% (Radiant 300%) of the mana spent as magic damage.
    for (const wearer of this.combatActors) {
      if (!wearer.alive || wearer.team === caster.team || !(wearer.hasIonicItem || wearer.items.includes('DA_IonicSparkRadiant'))) continue;
      if (hexDistance({ col: wearer.col, row: wearer.row }, { col: caster.col, row: caster.row }) > 2) continue;
      const shock = Math.round(caster.maxMana * (wearer.items.includes('DA_IonicSparkRadiant') ? 3 : 1.5));
      const sd = this.applyDamage(wearer, caster, shock, 'magic', { isSkill: true });
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_ionic', fromX: wearer.x, fromZ: wearer.z, toX: caster.x, toZ: caster.z, color: '#6fd3ff', text: `${sd}` });
    }
    this.healFromSpellDamage(caster, totalDealt);
    // Prodigy 5 team heal.
    if (traitCount('신동') >= 5 && caster.traits.includes('신동')) {
      const t = lowestAlly();
      showHeal(t, this.healActor(caster, t, t.maxHp * 0.1, false));
    }
  }

  /** Side A adds true damage (99% once prismatic); side B only does so once prismatic. Enemies always play side A. */
  private recordTrueDamage(team: 'player' | 'enemy', bonus: number): number {
    if (team !== 'player' || bonus <= 0) return bonus;
    if (this.record.prismatic && bonus >= 0.3) return 0.99;
    return this.record.side === 'A' ? bonus : 0;
  }

  /** Mana from any source: none while locked after a cast, more with Adaptive Helm. */
  private gainMana(a: SimCombatActor, amount: number): void {
    if (!a.alive || amount <= 0 || a.maxMana <= 0 || (a.manaLock ?? 0) > 0) return;
    if (!a.hero && (a.champId === 'DA_Gnar19' || a.champId === 'DA_Jhin19' || a.champId === 'DA_Smeech19')) return;
    const helm = a.hasAdaptiveHelm ? (a.items.includes('DA_AdaptiveHelm_Radiant') ? 1.3 : 1.15) : 1;
    const promised = a.team === 'player' && a.items.some((i) => i.startsWith('DA_ProtectorsVow')) && this.hasAugment('DA_PromisedProtection') ? 1.15 : 1;
    a.mana = Math.min(a.maxMana, a.mana + amount * helm * promised);
  }

  /** A "1 / 2 / 3 star" number of a skill text for this unit now; numbers without a stat line follow `fallback`. */
  private skillNum(a: SimCombatActor, t: readonly number[], starIdx: number, fallback = this.skillScale(a)): number {
    const i = Math.max(0, Math.min(2, starIdx));
    const row = findRow(a.champId, t as [number, number, number]);
    if (!row) return t[i] * fallback;
    return rowValue(row, i, {
      ap: a.ap,
      ad: (a.ad / Math.max(1, a.baseAd)) * (this.overtime ? 2 : 1),
      maxHp: a.maxHp,
      armor: a.armor,
      mr: a.mr,
    });
  }

  /** Physical skills follow Attack Damage (most add a little Ability Power); everything else follows Ability Power. */
  private skillScale(a: SimCombatActor): number {
    const def = CHAMPIONS[a.champId];
    const ap = a.ap / 100;
    if (def?.roleDamage !== 'ad' && def?.roleDamage !== 'hybrid') return ap;
    const ad = (a.ad / Math.max(1, a.baseAd)) * (this.overtime ? 2 : 1);
    return PURE_AD_SKILLS.has(a.champId) ? ad : ad * 0.9 + ap * 0.1;
  }

  private tempBuff(a: SimCombatActor, seconds: number, as: number, ad = 0, decay = false, replace = false): void {
    if (replace) a.tempBuffs = [];
    (a.tempBuffs ??= []).push({ as, ad, left: seconds, dur: seconds, decay });
    this.refreshActorDerived(a);
  }

  private tempDurability(a: SimCombatActor, pct: number, seconds: number): void {
    a.tempDur = { pct: Math.max(pct, a.tempDur?.pct ?? 0), left: Math.max(seconds, a.tempDur?.left ?? 0) };
  }

  /** Damage uses up the shields that run out first. */
  private spendTimedShields(a: SimCombatActor, absorbed: number): void {
    if (!a.timedShields?.length) return;
    a.timedShields.sort((x, y) => x.left - y.left);
    for (const s of a.timedShields) {
      const used = Math.min(s.amt, absorbed);
      s.amt -= used;
      absorbed -= used;
      if (absorbed <= 0) break;
    }
    a.timedShields = a.timedShields.filter((s) => s.amt > 0);
  }

  /** Mana regeneration and everything on a unit that runs out with time. */
  private tickTimedEffects(a: SimCombatActor, dt: number): void {
    if (a.manaLock) a.manaLock = Math.max(0, a.manaLock - dt);
    if (a.manaRegen > 0) this.gainMana(a, a.manaRegen * dt);
    if (a.champId === 'DA_Smeech19' && !a.manaLock) a.mana = Math.min(a.maxMana, a.mana + dt);
    if (a.timedShields?.length) {
      for (const s of a.timedShields) if ((s.left -= dt) <= 0) a.shield = Math.max(0, a.shield - s.amt);
      a.timedShields = a.timedShields.filter((s) => s.left > 0);
    }
    if (a.tempBuffs?.length) {
      for (const b of a.tempBuffs) b.left -= dt;
      a.tempBuffs = a.tempBuffs.filter((b) => b.left > 0);
    }
    if (a.tempDur && (a.tempDur.left -= dt) <= 0) a.tempDur = undefined;
    if (a.timedResist && (a.timedResist.left -= dt) <= 0) a.timedResist = undefined;
    if (a.onHitBuff && (a.onHitBuff.left -= dt) <= 0) a.onHitBuff = undefined;
    if (a.infRange) a.infRange = Math.max(0, a.infRange - dt);
    if (a.veil) a.veil = Math.max(0, a.veil - dt);
    if (a.strikersLeft && (a.strikersLeft = Math.max(0, a.strikersLeft - dt)) === 0) a.strikersStacks = 0;
    // Guinsoo's Rageblade stacks once a second without a limit.
    if (a.hasGuinsoo && Math.floor(this.combatElapsed) > Math.floor(this.combatElapsed - dt)) a.guinsooStacks += 1;
    if (a.items.includes('DA_Frontman19_Emblem')) a.emblemTimer = (a.emblemTimer ?? 0) + dt;
  }

  /** Emblem effects that read the mana a cast spent. */
  private emblemCast(a: SimCombatActor, spent: number): void {
    if (a.items.includes('TFT_Emblem_CHANGEME')) {
      const hp = Math.round((a.baseMaxHp * (spent / 15)) / 100);
      a.maxHp += hp;
      a.hp += hp;
    }
    if (a.items.includes('DA_Manager19_Emblem')) {
      const star = this.combatActors.find((x) => x.alive && x.team === a.team && x !== a && onManagerHex(x));
      if (star) this.gainMana(star, spent * 0.2);
    }
  }

  /** Olaf refuses to die once: full health and double attack speed, then he burns out. */
  private olafLastStand(a: SimCombatActor): void {
    if (a.champId !== 'DA_Olaf19' || a.hero || a.raged) return;
    a.raged = true;
    a.hp = a.maxHp;
    this.tempBuff(a, 999, 1);
    this.bridge?.onVfx({ kind: 'spell', champId: 'fx_rage', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ff6036' });
  }

  /** Jhin: violins join each attack, and the fourth is a finale. From the fourth round of four the violins stay. */
  private jhinAttack(a: SimCombatActor, target: SimCombatActor, si: number, crit: boolean, critMult: number): number {
    const shot = a.attackCount ?? 1;
    const step = ((shot - 1) % 4) + 1;
    const maestro = shot > 12;
    if (maestro) a.infRange = 99;
    // His bar counts to the next finale.
    a.mana = step === 4 ? 1 : step + 1;
    const scale = this.skillScale(a);
    const violin = Math.max(1, Math.round(this.skillNum(a, [25, 38, 124], si)));
    const violins = maestro ? 4 : step;
    const finale = step === 4;
    const shotDmg = finale ? this.skillNum(a, [94, 141, 848], si) * critMult : a.ad * critMult;
    const dealt = this.applyDamage(a, target, shotDmg, 'physical', { isBasic: true, crit });
    if (finale) {
      this.bridge?.onVfx({ kind: 'spell', champId: a.champId, fromX: a.x, fromZ: a.z, toX: target.x, toZ: target.z, color: '#e6c57a', part: 'fourth', isCrit: true });
    }
    for (let i = 0; i < violins && target.alive; i++) this.applyDamage(a, target, violin, 'physical', { isSkill: true });
    if (maestro) {
      // Shots pierce; each enemy hit takes 60% less than the one before.
      const len = worldDistance(a.x, a.z, target.x, target.z) || 1;
      const dx = (target.x - a.x) / len;
      const dz = (target.z - a.z) / len;
      let share = 0.4;
      for (const f of this.combatActors.filter((o) => o.alive && o.team !== a.team && o !== target)) {
        const along = (f.x - a.x) * dx + (f.z - a.z) * dz;
        if (along <= 0 || Math.abs((f.x - a.x) * dz - (f.z - a.z) * dx) > 0.9) continue;
        this.applyDamage(a, f, shotDmg * share, 'physical', { isSkill: true });
        share *= 0.4;
      }
    }
    return dealt;
  }

  /** Every 15 beats Smeech releases, he hands out an emblem of a trait that is not active; each costs more beats. */
  private releaseBeats(a: SimCombatActor, beats: number): void {
    if (a.team !== 'player' || beats <= 0) return;
    this.smeechBeats += beats;
    const need = 15 * (this.smeechEmblems + 1);
    if (this.smeechBeats < need) return;
    this.smeechBeats -= need;
    this.smeechEmblems += 1;
    const active = new Set(this.combatPlayerTraits.filter((t) => t.activeIndex >= 0).map((t) => t.id));
    const pool = EMBLEM_ITEM_IDS.filter((id) => !active.has(ITEMS[id]?.grantedTrait ?? ''));
    if (pool.length) this.grantNamedItems([pool[Math.floor(Math.random() * pool.length)]]);
  }

  /** Champion passives and emblem effects that trigger on basic attacks. */
  private attackPassives(a: SimCombatActor, target: SimCombatActor, si: number): void {
    const n = a.attackCount ?? 1;
    const ap = a.ap / 100;
    const magic = (f: SimCombatActor, amount: number): number => (f.alive ? this.applyDamage(a, f, amount, 'magic', {}) : 0);
    const physical = (f: SimCombatActor, amount: number): number => (f.alive ? this.applyDamage(a, f, amount, 'physical', {}) : 0);
    if (a.onHitBuff) magic(target, a.onHitBuff.dmg);
    if (a.items.includes('DA_Frontman19_Emblem') && (a.emblemTimer ?? 0) >= 5) {
      a.emblemTimer = 0;
      magic(target, a.maxHp * 0.12);
    }
    if (a.items.includes('DA_Swiftstriker19_Emblem') && target.alive) {
      // The live tooltip hides the number; this follows its "grows with the stage" wording.
      this.applyDamage(a, target, 8 + 4 * (ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1), 'true', {});
    }
    switch (a.champId) {
      case 'DA_Teemo19':
        this.spreadRumor(a, target);
        break;
      case 'DA_Ziggs19':
        magic(target, this.skillNum(a, [33, 50, 75], si));
        break;
      case 'DA_Kayle19':
        magic(target, this.skillNum(a, [45, 67, 500], si));
        break;
      case 'DA_Locke19':
        magic(target, this.skillNum(a, [50, 75, 500], si));
        break;
      case 'DA_Gwen19':
        magic(target, this.skillNum(a, [60, 90, 1000], si));
        for (const f of this.combatActors) if (f.alive && f.team !== a.team && f !== target && worldDistance(target.x, target.z, f.x, f.z) <= 2.2) magic(f, this.skillNum(a, [22, 35, 500], si));
        break;
      case 'DA_Yone19':
        physical(target, this.skillNum(a, [58, 87, 131], si));
        break;
      case 'DA_DrMundo19':
        if (a.mundoUp) magic(target, [89, 145, 5212][si]);
        break;
      case 'DA_Kaisa19':
        if (a.team === 'player' && this.hasAugment('DA_19_HundredPercentChanceOfSlay')) {
          const best = (id: string) => this.combatActors.filter((x) => x.team === 'player' && x.champId === id).sort((x, y) => y.star - x.star || y.items.length - x.items.length)[0];
          if (best('DA_Kaisa19') === a) for (const x of [a, best('DA_Evelynn19')]) if (x) x.critChance += 0.03;
        }
        if (n % 3 === 0) {
          for (let i = 0; i < 3; i++) physical(target, this.skillNum(a, [41, 62, 100], si));
          this.bridge?.onVfx({ kind: 'spell', champId: a.champId, fromX: a.x, fromZ: a.z, toX: target.x, toZ: target.z, color: '#d96bff' });
        }
        break;
      case 'DA_KSante19':
        if (a.bias) physical(target, this.skillNum(a, [50, 75, 120], si));
        break;
      case 'DA_Aphelios19':
        if (a.throwables) physical(target, a.throwables * this.skillNum(a, [9, 14, 200], si));
        if (n % 4 === 0) a.throwables = Math.min(15, (a.throwables ?? 0) + 1);
        break;
      case 'DA_Yunara19':
        for (let i = 0; i < (a.orbs ?? 0); i++) physical(target, this.skillNum(a, [17, 26, 40], si));
        if (a.orbs) this.bridge?.onVfx({ kind: 'spell', champId: a.champId, fromX: a.x, fromZ: a.z, toX: target.x, toZ: target.z, color: '#ffc23a', part: 'orb', hits: Math.min(5, a.orbs) });
        break;
      case 'DA_Olaf19':
        if (!a.hero) this.healActor(a, a, this.skillNum(a, [19, 28, 46], si), false);
        break;
      case 'DA_Smeech19':
        a.beats = (a.beats ?? 0) + (si >= 2 ? 4 + Math.floor(Math.random() * 7) : 1 + Math.floor(Math.random() * 4));
        break;
      default:
    }
  }

  /** Healing that scales with skill damage dealt: Jax-style abilities and Hextech Gunblade. */
  private healFromSpellDamage(caster: SimCombatActor, dealt: number): void {
    if (dealt <= 0 || !caster.alive) return;
    const show = (t: SimCombatActor, healed: number): void => {
      if (healed > 0) {
        this.bridge?.onVfx({ kind: 'heal', fromX: caster.x, fromZ: caster.z, toX: t.x, toZ: t.z, color: '#64f090', text: `+${healed}` });
      }
    };
    const edm = (caster.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits).some((t) => t.id === 'EDM' && t.count >= 2);
    const healPct = caster.champId === 'DA_Vi19' && !edm ? 0 : CHAMPIONS[caster.champId]?.abilitySpellHealPct;
    if (healPct) show(caster, this.healActor(caster, caster, dealt * healPct, false));
    // Hextech Gunblade: heal the lowest-health ally for 20% (Radiant 40%) of spell damage dealt.
    if (caster.hasGunblade) {
      const [t, second] = this.combatActors
        .filter((a) => a.alive && a.team === caster.team)
        .sort((a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp) || a.hp - b.hp);
      const pct = caster.items.includes('DA_HextechGunbladeRadiant') ? 0.4 : 0.2;
      if (t) show(t, this.healActor(caster, t, dealt * pct, false));
      if (second && caster.team === 'player' && this.hasAugment('DA_ArmedAndGenerous')) show(second, this.healActor(caster, second, dealt * pct * 0.75, false));
    }
  }

  private healActor(source: SimCombatActor | null, target: SimCombatActor, raw: number, showVfx = true): number {
    if (!target.alive || raw <= 0) return 0;
    let amt = raw * (1 + (source ? source.healShieldPower : 0));
    if (target.woundTimer > 0) amt *= 0.67;
    if (this.overtime) amt *= 0.34;
    const before = target.hp;
    const rounded = Math.round(amt);
    target.hp = Math.min(target.maxHp, target.hp + rounded);
    const healed = target.hp - before;
    const overheal = Math.max(0, rounded - healed);
    if (overheal > 0 && target.excessShieldCap > 0 && target.alive) {
      const add = Math.min(overheal, Math.max(0, target.excessShieldCap - target.shield));
      if (add > 0) target.shield += add;
    }
    if (target.champId === 'DA_Garen19' && target.traits.includes('신스웨이브')) target.synthShieldBank += healed;
    if (healed > 0) {
      this.combatStats((source ?? target).uid).healed += healed;
      if (source && this.countsForHeartsteel(source)) this.bands.heartsteel.healed += healed;
      if (showVfx) {
        this.bridge?.onVfx({
          kind: 'heal',
          fromX: source ? source.x : target.x,
          fromZ: source ? source.z : target.z,
          toX: target.x,
          toZ: target.z,
          color: '#64f090',
          text: `+${healed}`,
        });
      }
    }
    return healed;
  }

  private addShield(source: SimCombatActor | null, target: SimCombatActor, raw: number, label = '', seconds = 0): number {
    if (!target.alive || raw <= 0) return 0;
    const amt = Math.round(raw * (1 + (source ? source.healShieldPower : 0)));
    if (amt <= 0) return 0;
    target.shield += amt;
    this.combatStats((source ?? target).uid).healed += amt;
    if (seconds > 0) (target.timedShields ??= []).push({ amt, left: seconds });
    if (target.champId === 'DA_Garen19' && target.traits.includes('신스웨이브')) target.synthShieldBank += amt;
    this.bridge?.onVfx({
      kind: 'spell',
      champId: 'fx_shield',
      fromX: source ? source.x : target.x,
      fromZ: source ? source.z : target.z,
      toX: target.x,
      toZ: target.z,
      color: '#7fd7ff',
    });
    return amt;
  }

  /** Encore fires one more projectile at 25/50% power; Trickshot bounces ability hits like attacks. */
  private echoSkillHit(attacker: SimCombatActor, target: SimCombatActor, dealt: number, damageType: 'physical' | 'magic' | 'true'): void {
    const traits = attacker.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
    const count = (id: string): number => (attacker.traits.includes(id) ? traits.find((t) => t.id === id)?.count ?? 0 : 0);
    const encore = count('앙코르');
    const trick = count('재주꾼');
    if (encore < 2 && trick < 2) return;
    const near = this.combatActors
      .filter((a) => a.alive && a.team !== attacker.team && a.uid !== target.uid)
      .sort((a, b) => worldDistance(target.x, target.z, a.x, a.z) - worldDistance(target.x, target.z, b.x, b.z));
    const hit = (foe: SimCombatActor, amount: number): void => {
      this.bridge?.onVfx({ kind: 'attack', fromX: target.x, fromZ: target.z, toX: foe.x, toZ: foe.z, color: '#ff9ef0' });
      this.applyDamage(attacker, foe, amount, damageType, { isSkill: true, echo: true });
    };
    if (encore >= 2) {
      const foe = near[0] ?? (target.alive ? target : undefined);
      if (foe) hit(foe, dealt * (encore >= 4 ? 0.5 : 0.25));
    }
    if (trick >= 2) {
      const pct = trick >= 3 ? 0.3 : 0.22;
      for (const foe of near.slice(0, trick >= 4 ? 2 : 1)) if (foe.alive) hit(foe, dealt * pct);
    }
  }

  /** Captivated enemies feed the Classical trait; without a time it lasts all fight. */
  private captivate(target: SimCombatActor, seconds = 999): void {
    this.captivated.set(target.uid, Math.max(this.captivated.get(target.uid) ?? 0, this.combatElapsed + seconds));
  }

  private isCaptivated(a: SimCombatActor): boolean {
    return (this.captivated.get(a.uid) ?? 0) > this.combatElapsed;
  }

  private applyWeaken(target: SimCombatActor, pct: number, seconds: number): void {
    target.weaken = { pct: Math.max(pct, target.weaken?.pct ?? 0), left: Math.max(seconds, target.weaken?.left ?? 0) };
  }

  private applySlow(target: SimCombatActor, pct: number, seconds: number): void {
    if (target.items.includes('DA_Artifact_Mittens')) return;
    target.slow = { pct: Math.max(pct, target.slow?.pct ?? 0), left: Math.max(seconds, target.slow?.left ?? 0) };
    this.refreshActorDerived(target);
  }

  private isPainted(a: SimCombatActor): boolean {
    return this.akaliPainted.has(a.uid) || this.paintedHexes.has(`${a.col},${a.row}`);
  }

  private hasHarmfulEffect(a: SimCombatActor): boolean {
    return a.burnTimer > 0 || a.woundTimer > 0 || a.armorShredTimer > 0 || a.mrShredTimer > 0 || !!a.weaken || !!a.slow || (a.team !== this.akaliTeam && this.isPainted(a));
  }

  /** Teemo's rumour: 15 seconds of magic damage on whoever has heard it. */
  private spreadRumor(from: SimCombatActor, target: SimCombatActor): void {
    if (target.alive) target.rumor = { perSec: this.skillNum(from, [85, 130, 1337], from.star - 1) / 15, left: 15, from: from.uid };
  }

  private byUid(uid: string): SimCombatActor | undefined {
    return this.combatActors.find((a) => a.uid === uid);
  }

  /** Everyone on the straight line from `a` through `to`, nearest first. */
  private onLine(a: SimCombatActor, to: { x: number; z: number }, reach = 99): SimCombatActor[] {
    const len = Math.hypot(to.x - a.x, to.z - a.z) || 1;
    const ux = (to.x - a.x) / len;
    const uz = (to.z - a.z) / len;
    const along = (f: SimCombatActor): number => (f.x - a.x) * ux + (f.z - a.z) * uz;
    return this.combatActors
      .filter((f) => f.alive && f.team !== a.team && along(f) > -0.2 && along(f) <= reach && Math.abs((f.x - a.x) * uz - (f.z - a.z) * ux) <= HEX_WIDTH * 0.6)
      .sort((x, y) => along(x) - along(y));
  }

  /** Everyone in front of `a`, within `half` radians of the way to `to`. */
  private inCone(a: SimCombatActor, to: SimCombatActor, reach: number, half: number): SimCombatActor[] {
    const mid = Math.atan2(to.x - a.x, to.z - a.z);
    return this.combatActors.filter((f) => {
      if (!f.alive || f.team === a.team) return false;
      if (f === to) return true;
      const off = Math.atan2(f.x - a.x, f.z - a.z) - mid;
      return worldDistance(a.x, a.z, f.x, f.z) <= reach && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= half;
    });
  }

  /** Pyke cuts an X through the target and executes everyone in it below the threshold. */
  private pykeSlash(caster: SimCombatActor, target: SimCombatActor): number {
    const si = Math.max(0, Math.min(2, caster.star - 1));
    const main = this.skillNum(caster, [300, 470, 8000], si);
    const side = this.skillNum(caster, [90, 135, 1000], si);
    const at = { x: target.x, z: target.z };
    let dealt = this.applyDamage(caster, target, main, 'physical', { isSkill: true });
    for (const f of this.combatActors) {
      if (!f.alive || f.team === caster.team || worldDistance(at.x, at.z, f.x, f.z) > 3.8) continue;
      const dx = Math.abs(f.x - at.x);
      const dz = Math.abs(f.z - at.z);
      if (f !== target) {
        if (Math.abs(dx - dz) > HEX_WIDTH * 0.75) continue;
        dealt += this.applyDamage(caster, f, side, 'physical', { isSkill: true });
      }
      if (f.alive && f.hp / Math.max(1, f.maxHp) <= this.pykeThreshold(caster)) {
        dealt += this.applyDamage(caster, f, f.hp + f.shield + 9999, 'true', { isSkill: true, crit: true });
      }
    }
    this.bridge?.onVfx({ kind: 'spell', champId: caster.champId, fromX: caster.x, fromZ: caster.z, toX: at.x, toZ: at.z, color: '#34f2c3', text: '처형!', spellKind: 'shadow_strike', isCrit: true });
    return dealt;
  }

  private pykeThreshold(a: SimCombatActor): number {
    return Math.min(1, 0.08 + ([0.02, 0.02, 0.85][Math.max(0, Math.min(2, a.star - 1))] * a.ap) / 100);
  }

  /** Passives that run on their own clock. */
  private tickChampionPassives(dt: number): void {
    const t = this.combatElapsed;
    const every = (s: number): boolean => Math.floor(t / s) > Math.floor((t - dt) / s);
    for (const a of [...this.combatActors]) {
      if (!a.alive) continue;
      if (a.weaken && (a.weaken.left -= dt) <= 0) a.weaken = undefined;
      if (a.slow && (a.slow.left -= dt) <= 0) a.slow = undefined;
      if (a.rumor) {
        a.rumor.left -= dt;
        const from = this.byUid(a.rumor.from);
        if (from && every(0.5)) this.applyDamage(from, a, a.rumor.perSec * 0.5, 'magic', { isSkill: true, dotTick: true });
        if (a.rumor && a.rumor.left <= 0) a.rumor = undefined;
        if (!a.alive) continue;
      }
      if (a.discs && every(1)) a.baseMr = Math.max(0, a.baseMr - 1);
      if (a.hero || a.stunTimer > 0) continue;
      const si = Math.max(0, Math.min(2, a.star - 1));
      const foes = (): SimCombatActor[] => this.combatActors
        .filter((f) => f.alive && f.team !== a.team)
        .sort((x, y) => worldDistance(a.x, a.z, x.x, x.z) - worldDistance(a.x, a.z, y.x, y.z));
      if (a.champId === 'DA_Swain19' && a.demonAura && every(1)) {
        this.bridge?.onVfx({ kind: 'spell', champId: a.champId, fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#f04c4c', hit: 0, hits: 2, radius: 2.4 });
        for (const f of foes()) if (worldDistance(a.x, a.z, f.x, f.z) <= 2.4) this.applyDamage(a, f, a.demonAura, 'magic', { isSkill: true, dotTick: true });
      } else if (a.champId === 'DA_Vladimir19') {
        for (const f of foes()) if (this.hasHarmfulEffect(f)) this.captivate(f, 0.25);
      } else if (a.champId === 'DA_Thresh19' && every(6)) {
        const far = foes().filter((f) => !this.isCaptivated(f)).pop();
        if (far) this.captivate(far, 12);
      } else if (a.champId === 'DA_Nunu19') {
        a.ballTimer = (a.ballTimer ?? 0) + dt;
        const near = foes();
        if (a.ballTimer >= 3 && near.length > 0) {
          a.ballTimer = 0;
          this.rollBall(a, near[0], si);
        }
      } else if (a.champId === 'DA_Pyke19' && a.castLockTimer <= 0) {
        const weak = foes().find((f) => f.hp / Math.max(1, f.maxHp) <= this.pykeThreshold(a) && f.invulnTimer <= 0);
        if (weak) {
          this.bridge?.onVfx({ kind: 'spell', champId: 'fx_dash', fromX: a.x, fromZ: a.z, toX: weak.x, toZ: weak.z, color: '#34f2c3' });
          this.pykeSlash(a, weak);
        }
      }
    }
  }

  /** Nunu's disco ball rolls slowly from him through the closest enemy, hitting everyone it reaches. */
  private rollBall(a: SimCombatActor, target: SimCombatActor, si: number): void {
    const amount = this.skillNum(a, [120, 180, 1502], si) * (1 + a.spellCastCount * [0.3, 0.3, 2][si]);
    const line = this.onLine(a, target);
    const reach = Math.max(3, ...line.map((f) => worldDistance(a.x, a.z, f.x, f.z)));
    const seconds = reach / 5;
    const ux = (target.x - a.x) / (worldDistance(a.x, a.z, target.x, target.z) || 1);
    const uz = (target.z - a.z) / (worldDistance(a.x, a.z, target.x, target.z) || 1);
    this.bridge?.onVfx({ kind: 'spell', champId: a.champId, fromX: a.x, fromZ: a.z, toX: a.x + ux * reach, toZ: a.z + uz * reach, color: '#d96bff', seconds, radius: Math.min(2.4, 1 + a.spellCastCount * 0.15) });
    for (const f of line) {
      this.pendingHits.push({ caster: a, remaining: (worldDistance(a.x, a.z, f.x, f.z) / reach) * seconds, channel: false, flying: true, run: () => (f.alive ? this.applyDamage(a, f, amount, 'magic', { isSkill: true }) : 0) });
    }
  }

  private applyBurn(target: SimCombatActor, pctPerSec: number, wound: boolean, duration = 3): void {
    if (!target.alive) return;
    // Mittens: immune to burn, wound and slow effects.
    if (target.items.includes('DA_Artifact_Mittens')) return;
    target.burnTimer = Math.max(target.burnTimer, duration);
    target.burnDmgPerSec = Math.max(target.burnDmgPerSec, target.maxHp * pctPerSec);
    if (wound) target.woundTimer = Math.max(target.woundTimer, duration);
  }

  private checkTitansMax(a: SimCombatActor): void {
    if (a.titansStacks < 25 || a.titansMaxed) return;
    a.titansMaxed = true;
    const bonus = Math.round(a.maxHp * (a.items.includes('DA_TitansResolve_Radiant') ? 0.3 : 0.15));
    a.maxHp += bonus;
    a.hp += bonus;
    a.ccImmune = true;
    this.bridge?.onVfx({ kind: 'spell', champId: 'fx_titan', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ffb347' });
  }

  private applyStun(source: SimCombatActor | null, target: SimCombatActor, duration: number): boolean {
    if (!target.alive) return false;
    if (target.invulnTimer > 0) return false;
    if (target.ccImmune || target.quicksilverTimer > 0 || target.edgeShieldTimer > 0) return false;
    target.stunTimer = Math.max(target.stunTimer, duration * (this.overtime ? 0.34 : 1));
    if (source && source.items.includes('DA_Artifact_HorizonFocus')) {
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_horizon', fromX: source.x, fromZ: source.z, toX: target.x, toZ: target.z, color: '#ffd36b' });
      this.applyDamage(source, target, target.maxHp * 0.3, 'magic', { isSkill: true });
    }
    return true;
  }

  /** The loot of a monster round, orb by orb. */
  private pveLoot(): PveLootSpec[] {
    const entry = ROUND_SCHEDULE[this.scheduleIndex];
    if (entry?.type !== 'pve') return [];
    const rounds = entry.stage === 1 ? 3 : 1;
    const plan = this.getPveLootPlan(entry.stage, rounds);
    const at = entry.stage === 1 ? Math.max(0, Math.min(2, entry.round - 2)) : 0;
    return plan[Math.min(at, plan.length - 1)] ?? [];
  }

  private lootOrb(spec: PveLootSpec, col: number, row: number): LootOrb {
    return { ...spec, itemIds: spec.itemIds?.slice(), champIds: spec.champIds?.slice(), id: this.nextUid('orb'), col, row, collected: false };
  }

  /** Orbs fall as the monsters do, spread evenly over them, and can be picked up during the fight. */
  private dropMonsterLoot(dead: SimCombatActor): void {
    const loot = this.pveLoot();
    if (loot.length === 0 || !this.currentEnemyUnits.some((u) => u.uid === dead.uid)) return;
    this.pveSlain += 1;
    const due = Math.min(loot.length, Math.floor((loot.length * this.pveSlain) / this.currentEnemyUnits.length));
    if (due <= this.pveDropped) return;
    for (; this.pveDropped < due; this.pveDropped++) {
      const angle = this.pveDropped * 2.4;
      this.lootOrbs.push({
        ...this.lootOrb(loot[this.pveDropped], dead.col, dead.row),
        x: Math.max(-6, Math.min(6, dead.x + Math.cos(angle) * 1.3)),
        z: Math.max(-6, Math.min(6, dead.z + Math.sin(angle) * 1.3)),
        fromX: dead.x,
        fromZ: dead.z,
      });
    }
    this.bridge?.onSyncOrbs(this.lootOrbs);
  }

  /** Everyone who gets the takedown: the killer and whoever damaged the victim in its last seconds (the exact window is not published). */
  private takedownsOn(dead: SimCombatActor, killer: SimCombatActor | null): SimCombatActor[] {
    return this.combatActors.filter((a) => a.alive && a.team !== dead.team && (a === killer || (dead.hurtBy?.get(a.uid) ?? -99) >= this.combatElapsed - 3));
  }

  /** Immortalized in Theater: the first three fallen allies stand on as statues that captivate whoever is around when they break. */
  private raiseStatue(dead: SimCombatActor): void {
    const unit: OwnedUnit = { uid: `bot_statue_${dead.uid}`, champId: dead.champId, star: dead.star, location: 'board', col: dead.col, row: dead.row, benchIndex: -1, items: [] };
    const statue = this.spawnCombatActor(unit, 'player', [], [], [unit], this.level, this.playerHp);
    // The game does not say how much health a statue has.
    statue.maxHp = statue.baseMaxHp = statue.hp = Math.max(1, Math.round(dead.maxHp * 0.3));
    statue.x = dead.x;
    statue.z = dead.z;
    statue.traits = [];
    statue.statue = true;
    statue.heroWaiting = true;
    this.combatActors.push(statue);
    this.bridge?.onVfx({ kind: 'spell', champId: 'fx_statue', fromX: dead.x, fromZ: dead.z, toX: dead.x, toZ: dead.z, color: '#cfd6e6' });
  }

  private handleUnitDeath(dead: SimCombatActor, killer: SimCombatActor | null): void {
    const takers = this.takedownsOn(dead, killer);
    const real = dead.team === 'enemy' && !this.isSummon(dead);
    if (dead.statue) for (const f of this.combatActors) if (f.alive && f.team === 'enemy' && worldDistance(dead.x, dead.z, f.x, f.z) <= 2.4) this.captivate(f, 4);
    if (dead.team === 'enemy') this.dropMonsterLoot(dead);
    this.settlePentakillDeath(dead, killer);
    if (dead.team === 'player' && !this.isBot(dead) && dead.items.length === 0 && this.hasAugment('DA_GoodForSomethingI') && Math.random() < 0.45) {
      this.gold += 1;
    }
    if (killer?.hero === 'Kennen') this.kennenStacks += 1;
    if (killer && !killer.hero && killer.champId === 'DA_Neeko19' && !this.isSummon(dead)) {
      this.neekoKills.set(killer.uid, (this.neekoKills.get(killer.uid) ?? 0) + 1);
      killer.apPct += 0.01;
      this.refreshActorDerived(killer);
    }
    if (dead.team === 'player' && !this.isBot(dead) && this.statueDeaths < 3 && this.hasAugment('DA_Classical19_CombatAugment')) {
      this.statueDeaths += 1;
      this.raiseStatue(dead);
    }
    if (killer?.team === 'player' && dead.team === 'enemy') {
      if (this.hasAugment('DA_SoloLeveling') && this.quest.solo > 0) {
        const prev = this.level;
        const next = applyXpGain(this.level, this.xp, 1, this.xpDiscount(), this.levelCap());
        this.level = next.level;
        this.xp = next.xp;
        this.handleLevelUp(prev, this.level);
      }
      if (this.hasAugment('DA_Renegade19_HighRolling') && killer.traits.includes('무법자') && Math.random() < killer.critChance) {
        this.gold += Math.random() < killer.critChance ? 2 : 1;
      }
    }
    // Challenger's Grace: a takedown sends the ally to its next target and renews the bonus.
    for (const taker of takers) {
      if (!this.teamHas(taker.team, 'PrecisionandGrace') || this.isBot(taker)) continue;
      this.graceBuff(taker);
      const next = this.combatActors
        .filter((a) => a.alive && a.team === dead.team && a.untargetableTimer <= 0)
        .sort((a, b) => worldDistance(taker.x, taker.z, a.x, a.z) - worldDistance(taker.x, taker.z, b.x, b.z))[0];
      const free = (this.lockedTargetUid.get(taker.uid) ?? dead.uid) === dead.uid;
      if (next && free && worldDistance(taker.x, taker.z, next.x, next.z) > taker.rangeWorld) this.dashInRange(taker, next);
    }
    if (killer?.team === 'player' && real && this.hasAugment('DA_Pilfer') && !this.pilferId && STANDARD_CHAMPION_IDS.includes(dead.champId)) this.pilferId = dead.champId;
    if (dead.team === 'enemy') {
      for (const a of takers) {
        if (this.hasAugment('DA_ItsMeBaby') && this.units.some((u) => u.uid === a.uid && u.row === 7 && u.col === 6) && ++this.quest.babyTakedowns % 5 === 0) this.gold += 1;
        if (this.hasAugment('DA_DemonVision19_Deathbringer') && (a.traits.includes('락') || a.champId === INFERNAL_IDOL_ID)) this.rockTakedowns += 1;
        if (this.hasAugment('DA_DeadlierBlades') && a.items.includes('DA_Deathblade')) this.takedownBonus.ad += 0.01;
        if (this.hasAugment('DA_DeadlierCaps') && a.items.includes('DA_RabadonsDeathcap')) this.takedownBonus.ap += 0.01;
        if (a.champId === 'DA_Viego19') this.viegoTakedowns.set(a.uid, (this.viegoTakedowns.get(a.uid) ?? 0) + 1);
        if (a.traits.includes('하이퍼팝') && (this.combatPlayerTraits.find((t) => t.id === '하이퍼팝')?.count ?? 0) >= 2) this.unlockStats.hype += 1;
      }
    }
    if (dead.team === 'enemy' && killer?.team === 'player') {
      const count = (id: string) => (killer.traits.includes(id) ? this.combatPlayerTraits.find((t) => t.id === id)?.count ?? 0 : 0);
      if (count('하이퍼팝') >= 2) {
        this.unlockStats.hyperpopKills += 1;
      }
      const trueDamage = count('True Damage');
      if (trueDamage >= 3 && this.record.side === 'A') this.addBling(trueDamage >= 5 ? 4 : 2);
      if (trueDamage >= 5 && this.record.side === 'B' && this.record.prismatic) this.gold += 1;
    }
    if (killer?.items.includes('DA_Arcanist19_Emblem')) this.gainMana(killer, 10);
    for (const c of this.combatActors) {
      // Camille hooks on to the next enemy when her target falls.
      if (!c.alive || c.champId !== 'DA_Camille19' || c.team === dead.team || this.lockedTargetUid.get(c.uid) !== dead.uid) continue;
      const next = this.pickCombatTarget(c, this.combatActors.filter((f) => f.alive && f.team !== c.team));
      if (next) this.applyDamage(c, next, this.skillNum(c, [90, 135, 210], c.star - 1), 'physical', { isSkill: true });
    }
    if (this.isCaptivated(dead)) {
      const team = dead.team === 'player' ? 'enemy' : 'player';
      const count = (team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits).find((t) => t.id === '클래식')?.count ?? 0;
      if (count >= 4) {
        for (const a of this.combatActors) {
          if (a.alive && a.team === team && a.traits.includes('클래식')) this.healActor(a, a, a.maxHp * 0.08, true);
        }
      }
      // Classical 6: a 15% chance the fallen champion joins the bench.
      const def = CHAMPIONS[dead.champId];
      if (count >= 6 && team === 'player' && def && !def.isPvE && Math.random() < 0.15 && this.addUnitToRoster(dead.champId)) {
        this.showToast(`클래식: ${def.name} 대기석 합류`);
      }
    }
    // Yuumi's discs jump to another enemy, and whoever dies with Teemo's rumour carries it on as a zombie.
    if (dead.discs) {
      const next = this.combatActors.filter((f) => f.alive && f.team === dead.team).sort((x, y) => worldDistance(dead.x, dead.z, x.x, x.z) - worldDistance(dead.x, dead.z, y.x, y.z))[0];
      if (next) next.discs = { count: (next.discs?.count ?? 0) + dead.discs.count, damage: (next.discs?.damage ?? 0) + dead.discs.damage, from: dead.discs.from };
      dead.discs = undefined;
    }
    const teemo = dead.rumor ? this.byUid(dead.rumor.from) : undefined;
    if (teemo) {
      const near = this.combatActors
        .filter((f) => f.alive && f.team === dead.team)
        .sort((x, y) => Number(!!x.rumor) - Number(!!y.rumor) || worldDistance(dead.x, dead.z, x.x, x.z) - worldDistance(dead.x, dead.z, y.x, y.z))[0];
      if (near) {
        const flight = Math.max(0.6, worldDistance(dead.x, dead.z, near.x, near.z) / 5);
        this.bridge?.onVfx({ kind: 'spell', champId: teemo.champId, part: 'zombie', fromX: dead.x, fromZ: dead.z, toX: near.x, toZ: near.z, color: '#8dff2e', flight });
        this.pendingHits.push({
          caster: teemo, remaining: flight, channel: false, flying: true,
          run: () => {
            let dealt = 0;
            for (const f of this.combatActors) {
              if (!f.alive || f.team !== dead.team || worldDistance(near.x, near.z, f.x, f.z) > 2.2) continue;
              this.spreadRumor(teemo, f);
              dealt += this.applyDamage(teemo, f, this.skillNum(teemo, [70, 105, 800], teemo.star - 1), 'magic', { isSkill: true });
            }
            return dealt;
          },
        });
      }
    }
    if (dead.sennaMark) {
      const senna = this.byUid(dead.sennaMark);
      if (senna?.alive) senna.dmgAmp += 0.08;
    }
    const deadItems = dead.items;
    this.tacticianGold('DA_TacticiansShield', [dead]);
    // Void Gauntlet: release stored HP as magic damage split among enemies within 4 hexes.
    if (deadItems.includes('DA_Artifact_VoidGauntlet') && dead.voidStored > 0) {
      const targets = this.combatActors.filter(
        (f) =>
          f.alive &&
          f.team !== dead.team &&
          hexDistance({ col: dead.col, row: dead.row }, { col: f.col, row: f.row }) <= 4,
      );
      if (targets.length > 0) {
        const each = dead.voidStored / targets.length;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_void', fromX: dead.x, fromZ: dead.z, toX: dead.x, toZ: dead.z, color: '#b58cff' });
        // applyDamage requires a living attacker; briefly revive with lifesteal suppressed so the burst can resolve.
        dead.alive = true;
        const savedLifesteal = dead.lifesteal;
        dead.lifesteal = 0;
        const numbers = this.showSpellNumbers;
        this.showSpellNumbers = true;
        for (const f of targets) this.applyDamage(dead, f, each, 'magic', { isSkill: true });
        this.showSpellNumbers = numbers;
        dead.lifesteal = savedLifesteal;
        dead.alive = false;
      }
    }
    if (deadItems.includes('DA_Artifact_CappaJuice')) {
      dead.cappaHats = Math.floor(dead.cappaHats * 0.8);
    }
    // Lightshield Crest: on death, grant its shield to every ally.
    if (deadItems.includes('DA_Artifact_LightshieldCrest')) {
      for (const ally of this.combatActors) {
        if (ally.alive && ally.team === dead.team) this.addShield(dead, ally, (dead.armor + dead.mr) * 0.7, '라이트실드');
      }
    }
    // Eternal Pact: bonded ally dies -> wearer gains 10 mana regen and 40% AP.
    for (const w of this.combatActors) {
      if (w.alive && w.items.includes('DA_Artifact_EternalPact') && w.bondUid === dead.uid) {
        w.manaRegen += 10;
        w.apPct += 0.4;
        this.refreshActorDerived(w);
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_power', fromX: w.x, fromZ: w.z, toX: w.x, toZ: w.z, color: '#9f8cff' });
      }
    }
    // Takedowns (Cappa Juice, Seeker's Armguard, RFC, Akali Freestyle).
    if (killer && killer.team !== dead.team) {
      for (const a of takers) {
        if (a.items.includes('DA_Artifact_CappaJuice')) a.cappaHats += 1;
        if (a.items.includes('DA_Artifact_SeekersArmguard')) {
          a.seekerStacks += 1;
          this.refreshActorDerived(a);
        }
        if (a.items.includes('DA_Artifact_RapidFireCannon') && a.uid === killer.uid) a.rfcStacks += 1;
        if (a.champId === 'DA_Akali_TrueDamage19' && a.traits.includes('프리스타일')) {
          a.akaliCount += 1;
          if (a.akaliCount >= 4) {
            a.akaliCount = 0;
            if (a.team === 'player') {
              const gain = a.star >= 3 ? 10 : 1;
              const sideA = this.record.side === 'A';
              if (sideA) this.gold += gain;
              else this.playerHp = Math.min(100, this.playerHp + gain);
              this.showToast(`프리스타일 ${this.record.side}면: 처치 관여 4회 → ${sideA ? `${gain}골드` : `플레이어 체력 +${gain}`}`);
              this.bridge?.onVfx({ kind: 'heal', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#34f2c3', text: sideA ? `+${gain}G` : `체력 +${gain}` });
            }
          }
        }
      }
    }
    // Record Executive (Dr. Mundo): player enemy takedown permanently adds +25 max HP.
    if (dead.team === 'enemy' && killer?.team === 'player') {
      const hasMundo = this.combatActors.some((a) => a.team === 'player' && a.champId === 'DA_DrMundo19');
      // The contract goes to the most expensive ally other than Mundo (same pick as the stat bonus).
      const contracted = this.combatActors
        .filter((a) => a.team === 'player' && a.champId !== 'DA_DrMundo19' && !a.uid.startsWith('idol_'))
        .reduce<SimCombatActor | null>((best, a) => (!best || (CHAMPIONS[a.champId]?.cost ?? 0) > (CHAMPIONS[best.champId]?.cost ?? 0) ? a : best), null);
      if (hasMundo && contracted?.uid === killer.uid) {
        this.mundoContractHp += 25;
        for (const a of this.combatActors) {
          if (a.alive && a.team === 'player' && a.champId === 'DA_DrMundo19') {
            a.maxHp += 25;
            a.baseMaxHp += 25;
            a.hp += 25;
          }
        }
      }
    }
    // Healing Orbs I/II: enemy deaths heal a nearby player ally for 250/575.
    if (dead.team === 'enemy') {
      const orbHeal = this.augments.some((a) => a.id === 'DA_HealingOrbsII')
        ? 575
        : this.augments.some((a) => a.id === 'DA_HealingOrbsI')
          ? 250
          : 0;
      if (orbHeal > 0) {
        const living = this.combatActors
          .filter((a) => a.alive && a.team === 'player')
          .sort((x, y) => x.hp / Math.max(1, x.maxHp) - y.hp / Math.max(1, y.maxHp));
        const near =
          living.find((a) => hexDistance({ col: dead.col, row: dead.row }, { col: a.col, row: a.row }) <= 2) ?? living[0];
        if (near) this.healActor(null, near, orbHeal, true);
      }
    }
  }

  private applyShred(target: SimCombatActor, stat: 'armor' | 'mr', pct: number, duration: number): void {
    if (!target.alive) return;
    if (stat === 'armor') {
      target.armorShredPct = Math.max(target.armorShredPct, pct);
      target.armorShredTimer = Math.max(target.armorShredTimer, duration);
    } else {
      target.mrShredPct = Math.max(target.mrShredPct, pct);
      target.mrShredTimer = Math.max(target.mrShredTimer, duration);
    }
    this.refreshActorDerived(target);
  }

  private dealRawDamage(target: SimCombatActor, raw: number, _damageType: 'physical' | 'magic' | 'true' = 'true'): void {
    if (!target.alive) return;
    if (target.invulnTimer > 0) return;
    let dmg = Math.max(1, Math.round(raw));
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      this.spendTimedShields(target, absorbed);
      dmg -= absorbed;
    }
    if (dmg > 0) target.hp -= dmg;
    if (target.team === 'player') this.combatTaken += Math.max(0, Math.round(raw));
    if (target.hp <= 0 && target.alive) this.olafLastStand(target);
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      this.bridge?.onVfx({
        kind: 'death',
        fromX: target.x,
        fromZ: target.z,
        toX: target.x,
        toZ: target.z,
        color: target.team === 'player' ? '#0ac8b9' : '#e05252',
      });
      this.handleUnitDeath(target, null);
    }
  }

  private recordCollabHit(actor: SimCombatActor): void {
    if (!actor.alive || !actor.traits.includes('콜라보')) return;
    const traits = actor.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
    const collabCount = traits.find((t) => t.id === '콜라보')?.count ?? 0;
    if (collabCount < 3 && actor.champId !== 'DA_Sona19') return;
    actor.collabHits += 1;
    if (actor.collabHits % 8 === 0) {
      this.teamCollabHits[actor.team] += 1;
      if (!actor.collabInspired) {
        actor.collabInspired = true;
        const bonus = collabCount >= 5 ? 0.25 : 0.12;
        actor.adPct += bonus;
        actor.apPct += bonus;
        this.refreshActorDerived(actor);
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_inspire', fromX: actor.x, fromZ: actor.z, toX: actor.x, toZ: actor.z, color: '#9ff8ff' });
      }
      if (actor.team === 'player') {
        this.collabInspirationRewardCounter += 1;
        if (this.collabInspirationRewardCounter >= 7) {
          this.collabInspirationRewardCounter = 0;
          const pool = this.openChampions().filter((id) => {
            const c = CHAMPIONS[id];
            return c && (c.traits.includes('콜라보') || c.cost === 2 || c.cost === 3);
          });
          const picked = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
          if (picked && this.addUnitToRoster(picked)) {
            this.showToast(`콜라보 영감 7회 보상: ${CHAMPIONS[picked]?.name ?? picked} 획득!`);
          }
        }
      }
    }
  }

  private applyDamage(
    attacker: SimCombatActor,
    target: SimCombatActor,
    rawAmount: number,
    damageType: 'physical' | 'magic' | 'true',
    opts: { isBasic?: boolean; isSkill?: boolean; crit?: boolean; dotTick?: boolean; echo?: boolean; ignoreResist?: number } = {},
  ): number {
    const shield = this.bots.omelas;
    if (shield?.alive && target !== shield && target.team === 'player' && attacker.team === 'enemy') target = shield;
    // Skill projectiles that were already flying still hurt after their caster has died.
    if (!target.alive || (!attacker.alive && !opts.isSkill)) return 0;
    if (target.invulnTimer > 0) return 0;
    rawAmount *= attacker.outgoingScale;
    const resist = damageType === 'physical' ? target.armor : damageType === 'magic' ? target.mr : 0;
    const facing = resist * (1 - (opts.ignoreResist ?? 0));
    let dmg = rawAmount * (100 / (100 + Math.max(0, facing)));
    if (attacker.weaken) dmg *= 1 - attacker.weaken.pct;
    // Paint makes whoever wears it or stands on it 8% more vulnerable.
    if (target.team !== (this.akaliTeam ?? target.team) && this.isPainted(target)) dmg *= 1.08;
    const missing = 1 - target.hp / Math.max(1, target.maxHp);
    let dur = target.durability + target.juggExtra * missing;
    if (opts.isSkill) {
      dur += target.skillDurability;
      // R&B: all allies take 6% less damage from skills (already in skillDurability).
    }
    if (opts.isBasic && target.hasBramble) dur += target.items.includes('DA_BrambleVestRadiant') ? 0.10 : 0.05;
    if (target.items.includes('DA_SteadfastHeartRadiant')) dur += missing < 0.5 ? 0.30 : 0.10;
    else if (target.hasSteadfast) dur += missing < 0.5 ? 0.15 : 0.05;
    if (target.tempDur && target.tempDur.left > 0) dur += target.tempDur.pct;
    // Evelynn is hard to hurt while veiled with three other allies alive.
    if ((target.veil ?? 0) > 0 && this.combatActors.filter((a) => a.alive && a.team === target.team && a !== target).length >= 3) dur += 0.5;
    // Reapers take 15% less from everyone but the enemy they are fighting.
    if (CHAMPIONS[target.champId]?.role === 'reaper' && this.lockedTargetUid.get(target.uid) !== attacker.uid) dur += 0.15;
    dur = Math.max(0, Math.min(0.92, dur));
    dmg *= 1 - dur;
    const classical = (team: 'player' | 'enemy'): number =>
      (team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits).find((t) => t.id === '클래식')?.count ?? 0;
    // Classical 2+: captivated enemies deal 10% less damage.
    if (this.isCaptivated(attacker) && classical(target.team) >= 2) dmg *= 0.9;
    if (attacker.traits.includes('클래식') && classical(attacker.team) >= 2) {
      // Champions damaged by a Classical champion become captivated; its damage grows 1% per 6s of that.
      this.captivate(target);
      const since = (this.captivatedSince[attacker.team] ??= this.combatElapsed);
      dmg *= 1 + Math.floor((this.combatElapsed - since) / 6) * 0.01;
    }
    let amp = attacker.dmgAmp + (attacker.hasStrikers ? attacker.strikersStacks * (attacker.items.includes('DA_StrikersFlailRadiant') ? 0.10 : 0.05) : 0);
    if (attacker.champId === 'DA_Locke19') amp += 0.15 * (target.lockeMarks ?? 0);
    if (attacker.items.includes('DA_Mosher19_Emblem')) amp += 0.4 * missing;
    if (attacker.hasGiantSlayer && CHAMPIONS[target.champId]?.role === 'tank') {
      amp += attacker.items.includes('DA_GiantSlayer_Radiant') ? 0.30 : 0.15;
    }
    dmg *= 1 + amp;
    if (attacker.trueDmgBonus > 0 && damageType !== 'true') dmg *= 1 + attacker.trueDmgBonus;
    // Death's Defiance: 50% of incoming damage is deferred over 4 seconds (non-lethal).
    if (target.items.includes('DA_Artifact_DeathsDefiance')) {
      const delayed = dmg * 0.5;
      target.delayedDmg += delayed;
      dmg *= 0.5;
    }
    // Kennen shrugs off a flat amount of every hit.
    if (target.champId === 'DA_Kennen19' && !target.hero) dmg -= 7 + ([6, 9, 14][Math.max(0, Math.min(2, target.star - 1))] * target.ap) / 100;
    const finalDmg = Math.max(1, Math.round(dmg));
    const hpBeforeHit = target.hp;

    // Only tanks gain mana from being hit: 1% of the damage before resistances and 3% after, up to 42.5 a hit.
    const hitRole = CHAMPIONS[target.champId]?.role;
    if (hitRole === 'tank') this.gainMana(target, Math.min(42.5, rawAmount * 0.01 + finalDmg * 0.03));
    else if (!hitRole && !opts.dotTick) this.gainMana(target, 5);
    // Mogul's Mail: gain armor/MR/max HP when hit (max 35 stacks).
    if (!opts.dotTick && target.items.includes('DA_Artifact_MogulsMail') && target.mogulStacks < 35) {
      target.mogulStacks += 1;
      target.maxHp += 3;
      target.hp += 3;
      target.baseArmor += 1;
      target.baseMr += 1;
      if (target.mogulStacks === 35 && target.team === 'player') {
        this.gold += 1;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_gold', fromX: target.x, fromZ: target.z, toX: target.x, toZ: target.z, color: '#ffd36b', text: '+1' });
      }
    }
    // Titans Resolve stacks when taking damage too.
    if (target.hasTitans && !opts.dotTick) {
      target.titansStacks = Math.min(25, target.titansStacks + 1);
      this.checkTitansMax(target);
    }

    let remaining = finalDmg;
    // R&B (2): Mel redirects 70% of incoming damage directly to alive ally Rell (no recursion).
    const defTraits = target.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
    const defRnb = defTraits.find((t) => t.id === 'R&B')?.count ?? 0;
    if (defRnb >= 2 && target.champId === 'DA_Mel19' && remaining > 0) {
      const rell = this.combatActors.find((a) => a.alive && a.team === target.team && a.champId === 'DA_Rell19');
      if (rell) {
        const redirected = Math.round(remaining * 0.7);
        remaining = Math.max(0, remaining - redirected);
        rell.hp -= redirected;
        if (rell.hp <= 0 && rell.alive) {
          rell.hp = 0;
          rell.alive = false;
          this.bridge?.onVfx({ kind: 'death', fromX: rell.x, fromZ: rell.z, toX: rell.x, toZ: rell.z, color: rell.team === 'player' ? '#0ac8b9' : '#e05252' });
          this.handleUnitDeath(rell, attacker);
        }
      }
    }
    let absorbed = 0;
    if (target.shield > 0) {
      absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      this.spendTimedShields(target, absorbed);
      remaining -= absorbed;
      if (target.champId === 'DA_Garen19' && target.traits.includes('신스웨이브')) target.synthShieldBank += absorbed;
      // Forbidden Idol: 50% of absorbed shield converts into permanent max HP for this combat.
      if (target.items.includes('DA_Artifact_ForbiddenIdol') && absorbed > 0) {
        const bonus = Math.round(absorbed * 0.5);
        target.maxHp += bonus;
        target.hp += bonus;
      }
    }
    const hpDmg = Math.max(0, Math.min(target.hp, remaining));
    const overkill = Math.max(0, remaining - hpBeforeHit);
    target.hp -= remaining;
    const dealt = absorbed + hpDmg;
    if (this.showSpellNumbers && opts.isSkill && dealt > 0) {
      const n = this.spellNumbers.get(target.uid) ?? { target, age: 0, physical: 0, magic: 0, pure: 0, crit: false };
      if (damageType === 'physical') n.physical += dealt;
      else if (damageType === 'magic') n.magic += dealt;
      else n.pure += dealt;
      n.crit ||= Boolean(opts.crit);
      this.spellNumbers.set(target.uid, n);
    }
    this.combatStats(attacker.uid)[damageType] += dealt;
    if (dealt > 0 && attacker.team !== target.team) {
      (target.hurtBy ??= new Map()).set(attacker.uid, this.combatElapsed);
      attacker.dealtTotal = (attacker.dealtTotal ?? 0) + dealt;
      // Samira: a critical hit captivates for 7 seconds.
      if (opts.crit && !attacker.hero && attacker.champId === 'DA_Samira19') this.captivate(target, 7);
    }
    this.combatStats(target.uid).taken += dealt;
    const hypeMan = this.combatPlayerTraits.some((t) => t.id === '바람잡이' && t.count >= 1);
    if (hypeMan) {
      if (attacker.team === 'player' && attacker.traits.includes('하이퍼팝')) this.hyperpopDamageBank += dealt;
      if (target.team === 'player' && target.traits.includes('하이퍼팝')) this.hyperpopDamageBank += dealt;
      while (this.hyperpopDamageBank >= 2500) {
        this.hyperpopDamageBank -= 2500;
        this.unlockStats.hype += 1;
      }
    }
    if (target.team === 'player') this.addThresholdProgress('damageTaken', dealt);
    if (target.champId === 'DA_Ekko19' && target.alive) target.ekkoRewind = (target.ekkoRewind ?? 0) + dealt * 0.35;
    if (target === this.bots.pinata) {
      const before = target.maxHp - target.hp - dealt;
      this.gold += Math.max(0, Math.floor((before + dealt) / 700) - Math.floor(Math.max(0, before) / 700));
    }
    if (attacker.team === 'player' && opts.isBasic) this.addThresholdProgress('attacks', 1);
    if (attacker.team === 'player' && opts.isBasic && attacker.traits.includes('신속타격대') && this.hasAugment('DA_Swiftstriker19_DeathByAThousandCuts')) {
      this.cutsAttacks += 1;
      const goal = this.cutsPaid === 0 ? 250 : 1000;
      if (this.cutsPaid < 2 && this.cutsAttacks >= goal) {
        this.cutsPaid += 1;
        this.gold += 7;
        this.openCompletedAnvil();
      }
    }
    if (attacker.team === 'player') {
      this.combatDealt += dealt;
      this.combatDamageByUid.set(attacker.uid, (this.combatDamageByUid.get(attacker.uid) ?? 0) + dealt);
      if (damageType !== 'true' && this.countsForHeartsteel(attacker)) this.bands.heartsteel[damageType] += dealt;
    }
    if (target.team === 'player') {
      this.combatTaken += dealt;
      if (this.countsForHeartsteel(target)) this.bands.heartsteel.mitigated += Math.max(0, rawAmount - finalDmg) + absorbed;
    }
    if (dealt > 0) {
      // Collab (3/5) & Sona unlock: every 8 hits dealt or taken triggers Inspiration.
      if (!opts.dotTick) {
        this.recordCollabHit(attacker);
        this.recordCollabHit(target);
      }
      if (opts.isSkill && !opts.dotTick && !opts.echo) this.echoSkillHit(attacker, target, dealt, damageType);
      if (attacker.traits.includes('락')) {
        const idol = this.idols.get(`idol_${attacker.team}`);
        if (idol) idol.echo += dealt;
      }
      // R&B (2): Rell heals for 25% of damage dealt by Mel.
      const atkTraits = attacker.team === 'player' ? this.combatPlayerTraits : this.combatEnemyTraits;
      if ((atkTraits.find((t) => t.id === 'R&B')?.count ?? 0) >= 2 && attacker.champId === 'DA_Mel19') {
        const rell = this.combatActors.find((a) => a.alive && a.team === attacker.team && a.champId === 'DA_Rell19');
        if (rell) this.healActor(attacker, rell, dealt * 0.25, false);
      }
      // Tango: Twisted Fate and his partner burn 1% max HP per second and apply 33% Wound for 3 seconds.
      if (attacker.tangoActive && target.alive) this.applyBurn(target, 0.01, true, 3);
      // Zeri (Goth): first enemy hit loses 8% Attack Damage, stolen by Zeri.
      if (attacker.champId === 'DA_Zeri19' && attacker.traits.includes('고스족') && !attacker.zeriStolen) {
        attacker.zeriStolen = true;
        const steal = target.baseAd * 0.08;
        target.baseAd = Math.max(1, target.baseAd - steal);
        attacker.baseAd += steal;
        this.refreshActorDerived(target);
        this.refreshActorDerived(attacker);
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_goth', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#b58cff' });
      }
      if (attacker.team === 'player' && damageType === 'physical' && !this.carveExtraGiven && this.augments.some((a) => a.id === 'DA_CarveAPath')) {
        this.carvePhysicalDealt += dealt;
      }
      if (attacker.team === 'player') {
        if (attacker.champId === 'DA_Malzahar19') this.malzaharDamage += dealt;
        if (this.units.some((u) => u.champId === 'DA_MissFortune19')) {
          this.bitScore += dealt * (attacker.champId === 'DA_MissFortune19' ? 3 : 1);
        }
      }
    }
    // Electrocharge I/II: every 4 basic attacks taken, deal stage-scaling magic damage to nearby enemies.
    if (target.electroTier > 0 && opts.isBasic && target.alive) {
      target.electroHits += 1;
      if (target.electroHits >= 4 && target.electroCd <= 0) {
        target.electroHits = 0;
        target.electroCd = 1;
        const stageNow = ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1;
        const dmgVal = target.electroTier === 2 ? Math.min(110, 55 + (stageNow - 1) * 11) : Math.min(80, 25 + (stageNow - 1) * 14);
        for (const f of this.combatActors) {
          if (!f.alive || f.team === target.team) continue;
          if (hexDistance({ col: target.col, row: target.row }, { col: f.col, row: f.row }) <= 2) {
            const numbers = this.showSpellNumbers;
            this.showSpellNumbers = true;
            this.applyDamage(target, f, dmgVal, 'magic', { isSkill: true });
            this.showSpellNumbers = numbers;
          }
        }
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_electro', fromX: target.x, fromZ: target.z, toX: target.x, toZ: target.z, color: '#7fd7ff' });
      }
    }

    // On-hit status effects from real item text.
    const radiantBurn =
      attacker.items.includes('DA_RedBuffRadiant') ||
      attacker.items.includes('DA_MorellonomiconRadiant');
    const direct = opts.isBasic || opts.isSkill;
    if (direct && (radiantBurn || attacker.hasRedBuff || attacker.hasMorello)) {
      this.applyBurn(target, radiantBurn ? 0.02 : 0.01, true, attacker.hasMorello ? 10 : 5);
    }
    // Sunder and shred last 3 and 5 seconds; the Radiant versions last the whole combat.
    if (attacker.hasWhisper && direct) this.applyShred(target, 'armor', 0.3, attacker.items.includes('DA_LastWhisperRadiant') ? 999 : 3);
    if (attacker.hasVoid && direct) this.applyShred(target, 'mr', 0.3, attacker.items.includes('DA_VoidStaffRadiant') ? 999 : 5);
    if (attacker.items.includes('DA_Virtuosos19_Emblem') && opts.isSkill) this.captivate(target);
    // Blighting Jewel: magic damage drains 2 MR; at 0 MR the wearer gains 2 mana instead.
    if (attacker.items.includes('DA_Artifact_BlightingJewel') && damageType === 'magic' && target.alive) {
      if (target.baseMr <= 0) {
        this.gainMana(attacker, 2);
      } else {
        target.baseMr = Math.max(0, target.baseMr - 2);
        this.refreshActorDerived(target);
      }
    }
    // Wits End: heals 25% of all magic damage dealt.
    if (attacker.items.includes('DA_Artifact_WitsEnd') && damageType === 'magic' && dealt > 0 && attacker.alive) {
      this.healActor(attacker, attacker, dealt * 0.25, false);
    }

    // Lifesteal / omnivamp.
    if (attacker.lifesteal > 0 && dealt > 0 && attacker.alive) {
      this.healActor(attacker, attacker, dealt * attacker.lifesteal, false);
    }

    // Thorns from Bramble Vest / Radiant Bramble Vest on basic attacks.
    if (opts.isBasic && target.hasBramble && attacker.alive) {
      if (target.brambleCd <= 0) {
        target.brambleCd = 2;
        const thorns = target.items.includes('DA_BrambleVestRadiant') ? 200 : 100;
        for (const f of this.combatActors) {
          if (f.alive && f.team !== target.team && hexDistance({ col: target.col, row: target.row }, { col: f.col, row: f.row }) <= 1) {
            this.applyDamage(target, f, thorns, 'magic', {});
          }
        }
      }
    }

    // Threshold shields and revives: Sterak, Bloodthirster, Edge of Night, Protector's Vow, Zhonya's Paradox.
    if (target.alive) {
      const ratio = target.hp / Math.max(1, target.maxHp);
      if (target.hasSterak && !target.sterakUsed && ratio <= 0.6) {
        target.sterakUsed = true;
        this.addShield(target, target, target.maxHp * (target.items.includes('DA_SteraksGageRadiant') ? 0.8 : 0.4), '스테락', target.items.includes('DA_SteraksGageRadiant') ? 6 : 4);
      }
      if (target.hasBT && !target.btShieldUsed && ratio <= 0.5) {
        target.btShieldUsed = true;
        this.addShield(target, target, target.maxHp * (target.items.includes('DA_BloodthirsterRadiant') ? 0.5 : 0.25), '피바라기');
        this.refreshActorDerived(target);
      }
      if (target.hasEdge && !target.edgeUsed && ratio <= 0.4) {
        target.edgeUsed = true;
        target.stunTimer = 0;
        target.burnTimer = 0;
        target.woundTimer = 0;
        target.armorShredTimer = 0;
        target.mrShredTimer = 0;
        if (target.items.includes('DA_EdgeOfNightRadiant')) {
          target.invulnTimer = Math.max(target.invulnTimer, 1.2);
          this.healActor(null, target, target.maxHp - target.hp, false);
        } else {
          target.untargetableTimer = Math.max(target.untargetableTimer, 1);
          for (const [who, at] of this.lockedTargetUid) if (at === target.uid) this.lockedTargetUid.delete(who);
          this.healActor(null, target, (target.maxHp - target.hp) * 0.15, false);
        }
      }
      if (target.hasProtectorsVow && !target.vowUsed && ratio <= 0.4) {
        target.vowUsed = true;
        const radiantVow = target.items.includes('DA_ProtectorsVowRadiant');
        this.gainMana(target, radiantVow ? 30 : 15);
        this.addShield(target, target, target.maxHp * (radiantVow ? 0.5 : 0.2), '수호자의 맹세');
      }
      if (target.items.includes('DA_Artifact_ZhonyasParadox') && !target.zhonyaUsed && ratio <= 0.4) {
        target.zhonyaUsed = true;
        target.invulnTimer = Math.max(target.invulnTimer, 3);
        target.untargetableTimer = Math.max(target.untargetableTimer, 3);
        target.stunTimer = 0;
        target.delayedDmg = 0;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_zhonya', fromX: target.x, fromZ: target.z, toX: target.x, toZ: target.z, color: '#ffd36b' });
      }
      // Plot Armor: below 50% HP, gain 40 Armor/MR for the rest of combat instead of 10.
      if (target.hasPlotArmor && !target.plotArmorTriggered && ratio <= 0.5) {
        target.plotArmorTriggered = true;
        target.baseArmor += 40;
        target.baseMr += 40;
        this.refreshActorDerived(target);
      }
      // Garen (Synthwave): at 35% HP, gain a 4s shield equal to 40% of healing + shielding received this combat.
      if (target.champId === 'DA_Garen19' && target.traits.includes('신스웨이브') && !target.synthUsed && ratio <= 0.35) {
        target.synthUsed = true;
        const shieldAmt = target.synthShieldBank * 0.4;
        if (shieldAmt > 0) {
          target.synthShieldLeft = this.addShield(target, target, shieldAmt, '신스웨이브');
          target.synthShieldTimer = 4;
        }
      }
      // Rell (Beat Drop): mount at 50% HP, heal to full over 1.5s, -45 max mana, line blasts every 3rd attack.
      if (target.champId === 'DA_Rell19' && target.traits.includes('비트의 대가') && !target.rellMounted && ratio <= 0.5) {
        target.rellMounted = true;
        target.maxMana = Math.max(10, target.maxMana - 45);
        target.rellHealLeft = Math.max(0, target.maxHp - target.hp);
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_mount', fromX: target.x, fromZ: target.z, toX: target.x, toZ: target.z, color: '#ffd36b' });
      }
    }

    // Gold Collector: execute enemies below 12% max HP (25% chance for 1 gold).
    if (target.alive && attacker.items.includes('DA_Artifact_GoldCollector') && target.hp / Math.max(1, target.maxHp) < 0.12) {
      target.hp = 0;
      if (attacker.team === 'player' && Math.random() < 0.25) {
        this.gold += 1;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_gold', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#ffd36b', text: '+1' });
      } else {
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_execute', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#ff5252' });
      }
    }

    // Evelynn executes below 12% health once the duo's crit chance has reached 100%.
    if (target.alive && target.hp > 0 && attacker.champId === 'DA_Evelynn19' && attacker.team === 'player' && attacker.critChance >= 1 && target.hp < target.maxHp * 0.12 && this.hasAugment('DA_19_HundredPercentChanceOfSlay')) {
      target.hp = 0;
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_execute', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#ff5252' });
    }

    // Pentakill (3/5/7): the first 2/3/4 enemies below 10% health are executed and rise again on the other side.
    if (target.alive && target.hp <= target.maxHp * 0.1 && !target.executed && !this.isSummon(target)) {
      const pentas = this.traitCount(attacker.team, '펜타킬');
      const n = this.teamExecutions[attacker.team];
      if (pentas >= 3 && n < (pentas >= 7 ? 4 : pentas >= 5 ? 3 : 2)) {
        this.teamExecutions[attacker.team] += 1;
        target.hp = 0;
        target.executed = pentas >= 7 && n === 0 ? 'maiden' : 'ghoul';
        if (attacker.team === 'player' && this.hasAugment('DA_Pentakill19_GatheringStorm')) this.gatheringHp += 6;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_execute', fromX: attacker.x, fromZ: attacker.z, toX: target.x, toZ: target.z, color: '#ff5252' });
      }
    }

    // Ludens Tempest: on kill, overkill damage + 130 splashes to the 2 nearest enemies.
    // Once per victim: two dying neighbours would otherwise splash each other forever.
    if (target.alive && target.hp <= 0 && !target.ludenSpent && attacker.items.includes('DA_Artifact_LudensTempest')) {
      target.ludenSpent = true;
      const ludenDmg = overkill + 130;
      const near = this.combatActors
        .filter((a) => a.alive && a.team !== attacker.team && a.uid !== target.uid)
        .sort((a, b) => worldDistance(target.x, target.z, a.x, a.z) - worldDistance(target.x, target.z, b.x, b.z))
        .slice(0, 2);
      for (const f of near) {
        this.applyDamage(attacker, f, ludenDmg, 'magic', {});
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_luden', fromX: target.x, fromZ: target.z, toX: f.x, toZ: f.z, color: '#7fb6ff', text: `${Math.round(ludenDmg)}` });
      }
    }

    if (attacker.shadowForm && !opts.echo && dealt > 0 && target.alive && target.hp > 0) this.applyDamage(attacker, target, dealt * 0.35, 'magic', { echo: true, isSkill: opts.isSkill });
    if (target.hp <= 0 && target.alive) this.olafLastStand(target);
    if (target.hp <= 0 && target.alive) {
      target.hp = 0;
      target.alive = false;
      this.bridge?.onVfx({
        kind: 'death',
        fromX: target.x,
        fromZ: target.z,
        toX: target.x,
        toZ: target.z,
        color: target.team === 'player' ? '#0ac8b9' : '#e05252',
      });
      this.handleUnitDeath(target, attacker);
    }
    return dealt;
  }

  private getPveLootPlan(stage: number, pveRoundsInStage: number): PveLootSpec[][] {
    const cached = this.pveLootPlans.get(stage);
    if (cached) return cached;
    const rng = this.mpRoomCode
      ? mulberry32(hashSeed(`${this.mpRoomCode}:lootplan:${stage}`))
      : Math.random;
    const plan = generatePveLootPlan(stage, pveRoundsInStage, rng, this.unlockedSet19Champs);
    if (this.encounter?.scuttleParty) {
      // The crabs carry one more orb a round (how much more is not published): grey early, blue from stage 3.
      for (const round of plan) {
        for (let i = 0; i < 40; i++) {
          const extra = generatePveLootPlan(Math.min(4, stage), 1, rng, this.unlockedSet19Champs).flat().find((o) => o.rarity === (stage < 3 ? 'common' : 'blue') && !o.orbKind);
          if (!extra) continue;
          round.push(extra);
          break;
        }
      }
    }
    this.pveLootPlans.set(stage, plan);
    return plan;
  }

  private applyEncounterRoundStart(entry: RoundScheduleEntry): void {
    const enc = this.encounter;
    if (!enc) return;
    if (entry.round === 1 && entry.stage >= 2) {
      if (enc.rerollSubscription) {
        const free = entry.stage + 2;
        this.freeRerolls += free;
        this.showToast(`새로고침 구독: 무료 새로고침 +${free}회`);
      }
      if (enc.goldSubscription) {
        // Patch 19.1b: even stages pay out; stage 2 table ×1, stage 4 ×2, stage 6 ×3.
        if (entry.stage % 2 === 0 && entry.stage <= 6) {
          const outcomes: Array<[number, number]> = [[1, 15], [2, 35], [4, 25], [6, 23], [16, 2]];
          let r = Math.random() * 100;
          let picked = 1;
          for (const [amt, w] of outcomes) {
            r -= w;
            if (r < 0) {
              picked = amt;
              break;
            }
          }
          const gold = picked * (entry.stage / 2);
          this.gold += gold;
          this.showToast(`골드 구독: +${gold}G`);
        }
      }
    }
    const completedPool = COMPLETED_ITEM_IDS.filter(
      (id) => ITEMS[id] && !ITEMS[id].isEmblem && !ITEMS[id].isConsumable,
    );
    const componentPool = COMPONENT_ITEM_IDS.filter((id) => ITEMS[id]?.isComponent);
    if (enc.itemForge && !this.itemForgeGiven && entry.label === '3-3') {
      this.itemForgeGiven = true;
      for (let i = 0; i < 2; i++) {
        const it = this.pickRandom(completedPool, Math.random);
        if (it) this.grantItemToBench(it);
      }
      for (let i = 0; i < 2; i++) this.grantItemToBench(REFORGER_ID);
      this.showToast('아이템 대장간: 무작위 완성 아이템 2개 + 재조합기 2개');
    }
    if (enc.gwenGift && !this.gwenGiftGiven && entry.label === '3-5') {
      this.gwenGiftGiven = true;
      const comp = this.pickRandom(componentPool, Math.random);
      if (comp) this.grantItemToBench(comp);
      this.grantItemToBench(REFORGER_ID);
      audio.chestOpen();
      this.showToast(
        `그웬의 선물: ${comp ? ITEMS[comp].name : '조합 아이템'} + ${ITEMS[REFORGER_ID]?.name ?? '재조합기'}`,
      );
    }
    if (enc.luckyTreasure && !this.luckyTreasureGiven && entry.label === '3-5') {
      this.luckyTreasureGiven = true;
      const got = this.grantRandomRadiant(1);
      audio.chestOpen();
      this.showToast(`행운의 보물: 찬란한 행운의 아이템 상자 → ${got.join(', ')}`);
    }
  }

  private grantBeatDrop(): void {
    const rng = Math.random;
    const high = rng() < 0.18;
    const completedPool = COMPLETED_ITEM_IDS.filter(
      (id) => ITEMS[id] && !ITEMS[id].isEmblem && !ITEMS[id].isConsumable,
    );
    const componentPool = COMPONENT_ITEM_IDS.filter((id) => ITEMS[id]?.isComponent);
    const parts: string[] = [];
    const addGold = (g: number): void => {
      this.gold += g;
      parts.push(`+${g}G`);
    };
    const addCompleted = (): void => {
      const it = this.pickRandom(completedPool, rng);
      if (it) {
        this.grantItemToBench(it);
        parts.push(ITEMS[it]?.name ?? it);
      }
    };
    const addComp = (): void => {
      const it = this.pickRandom(componentPool, rng);
      if (it) {
        this.grantItemToBench(it);
        parts.push(ITEMS[it]?.name ?? it);
      }
    };
    const addChamp = (cost: number): void => {
      const pool = this.openChampions().filter((id) => CHAMPIONS[id]?.cost === cost);
      const id = this.pickRandom(pool, rng);
      if (id) {
        this.addUnitToRoster(id);
        parts.push(CHAMPIONS[id].name);
      }
    };
    const addGloves = (): void => {
      this.grantItemToBench('DA_ThiefsGloves');
      parts.push(ITEMS['DA_ThiefsGloves']?.name ?? '도적의 장갑');
    };
    if (!high) {
      const roll = Math.floor(rng() * 8);
      if (roll === 0) addGold(25);
      else if (roll === 1) {
        addGloves();
        addGold(5);
      } else if (roll === 2) {
        addComp();
        addComp();
      } else if (roll === 3) {
        this.grantItemToBench(SPATULA_ID);
        parts.push(ITEMS[SPATULA_ID]?.name ?? '뒤집개');
        addGold(10);
      } else if (roll === 4) {
        this.grantItemToBench(FRYING_PAN_ID);
        parts.push(ITEMS[FRYING_PAN_ID]?.name ?? '프라이팬');
        addGold(10);
      } else if (roll === 5) {
        addCompleted();
        addComp();
      } else if (roll === 6) {
        for (let i = 0; i < 4; i++) addChamp(4);
        addGold(4);
      } else {
        for (let i = 0; i < 2; i++) addChamp(5);
        addGold(10);
      }
    } else {
      const roll = Math.floor(rng() * 8);
      if (roll === 0) addGold(40);
      else if (roll === 1) {
        addGloves();
        addGloves();
        addGold(14);
      } else if (roll === 2) {
        addCompleted();
        addCompleted();
        addGold(4);
      } else if (roll === 3) {
        addComp();
        addComp();
        addGold(17);
      } else if (roll === 4) {
        for (let i = 0; i < 3; i++) addChamp(5);
        addGold(20);
      } else if (roll === 5 || roll === 6) {
        addCompleted();
        addGold(5);
      } else {
        addGloves();
        addGold(3);
      }
    }
    this.runAutoMerges();
    this.showBanner('비트 발사!', `체력 40 도달 — ${parts.join(', ')}`, 'gold', 3.4);
  }

  private maybeTriggerBeatDrop(): void {
    if (!this.encounter?.beatDrop || this.beatDropGiven || this.playerHp > 40 || this.playerHp <= 0) return;
    this.beatDropGiven = true;
    this.grantBeatDrop();
  }

  private finishCombat(playerWon: boolean, survivingEnemies: number): void {
    // Guard against duplicate resolution (e.g. timer + live-timeline both closing the fight).
    if (this.phase !== 'combat' || this.screen !== 'playing') return;
    if (this.isSideFight) {
      // Only the outcome is wanted from someone else's fight.
      this.sideResult = { aWon: playerWon, survivors: playerWon ? this.combatActors.filter((a) => a.team === 'player' && a.alive).length : survivingEnemies };
      this.phase = 'resolution';
      return;
    }
    const entry = ROUND_SCHEDULE[this.scheduleIndex];
    this.roundsPlayed += 1;
    // As in the live client, the removers come with the first fight.
    if (entry?.label === '1-2') this.grantStartingRemovers();
    if (this.encounter?.superstar && this.startChampionId && CHAMPIONS[this.startChampionId]) {
      this.superstarCombats += 1;
      if (this.superstarCombats % 3 === 0) {
        this.addUnitToRoster(this.startChampionId);
        this.runAutoMerges();
        this.showToast(`슈퍼스타: ${CHAMPIONS[this.startChampionId].name} 복사본 획득`);
      }
    }
    const playerSurvivors = this.combatActors.filter((a) => a.team === 'player' && a.alive).length;

    const isPvE = entry?.type === 'pve';
    let hpLost = 0;
    let damageToOpponent = 0;

    if (playerWon) {
      this.roundsWon += 1;
      if (!isPvE) {
        // Real TFT: only PvP wins increment streak and grant +1G immediate win gold
        this.streak = this.streak >= 0 ? this.streak + this.streakStep() : this.streakStep();
        this.gold += 1;
      }
      audio.roundWin();

      // PvP win: deal real Set 19 player damage to the matched opponent.
      if (!isPvE && this.currentEnemyId && this.currentEnemyId !== 'pve' && this.currentEnemyId !== 'shadow') {
        const opp = this.players.find((p) => p.id === this.currentEnemyId);
        if (opp && !opp.eliminated) {
          const dmgToOpp = calcRoundPlayerDamage(entry?.stage ?? 1, Math.max(1, playerSurvivors));
          opp.hp = Math.max(0, opp.hp - dmgToOpp);
          opp.streak = opp.streak <= 0 ? -1 : opp.streak - 1;
          if (opp.hp <= 0) {
            opp.hp = 0;
            opp.eliminated = true;
          }
          damageToOpponent = dmgToOpp;
        }
      }

      // Set 19 PvE loot: real orb tier distribution per stage, distributed across the stage's PvE rounds.
      if (isPvE) {
        // Whatever the monsters have not dropped yet.
        const loot = this.pveLoot();
        for (; this.pveDropped < loot.length; this.pveDropped++) this.lootOrbs.push(this.lootOrb(loot[this.pveDropped], Math.min(6, 1 + this.pveDropped), 3));
        this.bridge?.onSyncOrbs(this.lootOrbs);
      }
    } else {
      if (!isPvE) {
        this.streak = this.streak <= 0 ? this.streak - this.streakStep() : -this.streakStep();
      }
      // Authentic Set 19 damage: stage base damage + 1 per surviving enemy unit.
      let dmg = calcRoundPlayerDamage(entry?.stage ?? 1, survivingEnemies);
      if (this.augments.some((a) => a.id === 'DA_CursedCrown')) dmg *= 2;
      hpLost = dmg;
      this.playerHp = Math.max(0, this.playerHp - dmg);
      this.maybeTriggerBeatDrop();
      this.maybeTriggerForgedInStrength();
      audio.roundLoss();
    }

    // Set 19 artifact augments: PvP combat counters (Living Forge / Latent Forge) and Forged in Strength.
    if (!isPvE) this.tickForgeAugments();
    if (this.quest.solo > 0 && --this.quest.solo === 0) this.grantRandomComponents(2);
    this.settleDelayedItems(!isPvE);
    if (!isPvE) {
      this.pvpCombatsPlayed += 1;
      const hasF = (id: string): boolean => this.augments.some((a) => a.id === id);
      if (playerWon && hasF('DA_KeepingTempo')) {
        this.freeRerolls += 1;
        this.showToast('템포 유지: 승리 → 무료 새로고침 +1');
      }
      // 8-bit high score (Miss Fortune awards 3x damage score) and Composer Malzahar masterpiece checks.
      const bitThresholds = [50000, 80000, 125000, 175000, 275000, 500000, 700000, 1000000];
      if (this.units.some((u) => u.champId === 'DA_MissFortune19')) {
        while (this.bitTierIndex < bitThresholds.length && this.bitScore >= bitThresholds[this.bitTierIndex]) {
          this.bitTierIndex += 1;
          this.gold += 5;
          this.showToast(`8비트 고득점 갱신: ${bitThresholds[this.bitTierIndex - 1].toLocaleString()}점 → +5G`);
        }
      }
      this.settleDeliveries();
      if (this.bands.beast) {
        if (playerWon) {
          this.bands.beastLosses = 0;
          this.addXp(this.level >= 10 ? 200 : 4);
        } else if (++this.bands.beastLosses >= 2) {
          this.playerHp = 0;
          this.showBanner('야수가 당신을 집어삼켰습니다', undefined, 'crimson', 2.4);
        }
      }
      if (playerWon) this.tacticianGold('DA_TacticiansCrown', this.combatActors);
      if (!isPvE) this.settleTraitCounters(playerWon, playerWon ? Math.max(0, damageToOpponent) : 0);
      if (!isPvE) this.settleQuests(playerWon, this.currentEnemyId ?? 'shadow', playerWon ? damageToOpponent : 0);
      if (!isPvE) this.settleAugmentsAfterCombat(playerWon, this.players.find((p) => p.id === this.currentEnemyId)?.hp ?? 0);
      this.grantHypeRewards();
      this.checkSet19ChampionUnlocks();
      if (hasF('DA_PatientStudy')) {
        const prev = this.level;
        const nx = applyXpGain(this.level, this.xp, playerWon ? 2 : 3, this.xpDiscount(), this.levelCap());
        this.level = nx.level;
        this.xp = nx.xp;
        this.handleLevelUp(prev, this.level);
        this.showToast(`끈질긴 연구: 경험치 +${playerWon ? 2 : 3}`);
      }
      if (!playerWon && hasF('DA_CalculatedLoss')) {
        this.gold += 2;
        this.freeRerolls += 1;
        this.showToast('계산된 패배: +2G · 무료 새로고침 +1');
      }
      const benchCount = this.units.filter((u) => u.location === 'bench').length;
      if ((hasF('DA_ClearMind') && benchCount === 0) || (hasF('DA_ClutteredMind') && benchCount >= 9)) {
        const prev = this.level;
        const nx = applyXpGain(this.level, this.xp, 3, this.xpDiscount(), this.levelCap());
        this.level = nx.level;
        this.xp = nx.xp;
        this.handleLevelUp(prev, this.level);
        this.showToast(`${hasF('DA_ClearMind') ? '맑은 정신' : '어수선한 마음'}: 경험치 +3`);
      }
      if (hasF('DA_FutureFocused') && !this.futureFocusedDone) {
        this.futureFocusedCounter += 1;
        if (this.futureFocusedCounter >= 5) {
          this.futureFocusedDone = true;
          const got = this.grantChampionOfCost(4, 3);
          this.gold += 5;
          this.showToast(`미래 집중: ${got.join(', ')} + 5G`);
        }
      }
      if (hasF('DA_CarveAPath') && !this.carveExtraGiven && this.carvePhysicalDealt >= 65000) {
        this.carveExtraGiven = true;
        this.grantItemToBench('DA_Component_BFSword');
        this.grantItemToBench('DA_Component_BFSword');
        this.showToast('길을 내라: 물리 피해 65,000 달성 → B.F. 대검 +2');
      }
    }
    this.maybeTriggerForgedInStrength();

    // Simulate the remaining AI opponents on the same Set 19 damage rules.
    // Bot bots are paired against each other (the player's matched opponent is excluded and already handled).
    const curStage = entry?.stage ?? 1;
    const botRng = this.mpRoomCode
      ? mulberry32(hashSeed(`${this.mpRoomCode}:bot:${this.scheduleIndex}`))
      : Math.random;
    const bots = this.players.filter((p) => !p.isHuman && !this.mpHumanIds.has(p.id) && !p.eliminated);
    if (!playerWon) this.lostRounds.add(ROUND_SCHEDULE[this.scheduleIndex].label);
    for (const p of this.players) {
      if (p.isHuman) this.fightMarks[p.id] = playerWon ? 'won' : 'lost';
      else if (p.id === this.currentEnemyId) this.fightMarks[p.id] = playerWon ? 'lost' : 'won';
    }
    for (const p of bots) p.level = Math.max(p.level, Math.min(10, curStage + 2));
    if (isPvE) {
      for (const p of bots) {
        if (botRng() < 0.3) {
          const survivors = Math.min(p.level, 1 + Math.floor(botRng() * Math.min(5, curStage + 1)));
          p.hp = Math.max(0, p.hp - calcRoundPlayerDamage(curStage, survivors));
          p.streak = p.streak >= 0 ? -1 : p.streak - 1;
          this.fightMarks[p.id] = 'lost';
        } else {
          this.fightMarks[p.id] = 'won';
          p.streak = p.streak <= 0 ? 1 : p.streak + 1;
          this.announceStreak(p);
        }
        if (p.hp <= 0) {
          p.hp = 0;
          p.eliminated = true;
        }
      }
      this.redrawBotBoards(bots, curStage, botRng);
    } else {
      const pool = bots.filter((p) => p.id !== this.currentEnemyId);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(botRng() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const botPower = (q: PlayerSummary): number =>
        q.boardUnits.reduce(
          (sum, u) => sum + (CHAMPIONS[u.champId]?.cost ?? 1) * (u.star === 1 ? 1 : u.star === 2 ? 2.2 : 4.5) + u.items.length * 1.5,
          0,
        );
      // Fights that were played out decide themselves; the rest go by board strength.
      const played = this.sideFights
        .map((f) => ({ f, a: pool.find((p) => p.id === f.aId), b: pool.find((p) => p.id === f.bId) }))
        .filter((x): x is { f: SideFight; a: PlayerSummary; b: PlayerSummary } => Boolean(x.a && x.b));
      const rest = pool.filter((p) => !played.some((x) => x.a === p || x.b === p));
      const pairs: Array<{ a: PlayerSummary; b: PlayerSummary; result: { aWon: boolean; survivors: number } | null }> =
        played.map((x) => ({ a: x.a, b: x.b, result: this.settleSideFight(x.f) }));
      for (let i = 0; i + 1 < rest.length; i += 2) pairs.push({ a: rest[i], b: rest[i + 1], result: null });
      for (const { a, b, result } of pairs) {
        const aWins = result ? result.aWon : botPower(a) + botRng() * 5 >= botPower(b) + botRng() * 5;
        const winner = aWins ? a : b;
        const loser = aWins ? b : a;
        this.fightMarks[winner.id] = 'won';
        this.fightMarks[loser.id] = 'lost';
        winner.streak = winner.streak <= 0 ? 1 : winner.streak + 1;
        this.announceStreak(winner);
        const surv = result ? Math.max(1, result.survivors) : Math.max(1, Math.min(winner.level, 2 + Math.floor(botRng() * Math.min(5, curStage + 1))));
        loser.hp = Math.max(0, loser.hp - calcRoundPlayerDamage(curStage, surv));
        loser.streak = loser.streak >= 0 ? -1 : loser.streak - 1;
        if (loser.hp <= 0) {
          loser.hp = 0;
          loser.eliminated = true;
        }
      }
      this.redrawBotBoards(bots, curStage, botRng);
    }

    // Sync human summary.
    const humanSummary = this.players.find((p) => p.isHuman);
    if (humanSummary) {
      humanSummary.hp = this.playerHp;
      humanSummary.level = this.level;
      humanSummary.gold = this.gold;
      humanSummary.streak = this.streak;
      humanSummary.eliminated = this.playerHp <= 0;
      humanSummary.boardUnits = this.units.filter((u) => u.location === 'board');
    }

    // TOP 4 secured once 4 or fewer players remain alive.
    const aliveTotal = this.players.filter((p) => !p.eliminated).length;
    if (this.playerHp > 0 && aliveTotal <= 4 && !this.top4Reached) {
      this.top4Reached = true;
      this.showBanner('TOP 4 달성!', '상위 4위 진출이 확정되었습니다!', 'gold', 3.0);
    }

    // Round summary stats for the HUD (shown briefly after each round).
    const alivePlayerUnits = this.combatActors.filter((a) => a.team === 'player' && a.alive).length;
    const championDamage = this.collectChampionDamage().filter((e) => e.team === 'player' && e.damage > 0).slice(0, 6);
    this.lastFight = {
      opponent: this.currentEnemyName,
      opponentHp: this.players.find((p) => p.id === this.currentEnemyId)?.hp ?? 0,
      won: playerWon,
    };
    this.roundResult = {
      label: entry?.label ?? '1-1',
      opponent: this.currentEnemyName,
      isPve: isPvE,
      victory: playerWon,
      damageDealt: Math.round(this.combatDealt),
      damageTaken: Math.round(this.combatTaken),
      hpLost,
      enemySurvivors: survivingEnemies,
      playerSurvivors: alivePlayerUnits,
      championDamage,
      goldGained: !isPvE && playerWon ? 1 : 0,
    };
    this.roundResultTimer = 5.5;

    // Set 19 trait quest progress uses the board's active traits, then the Tactician reacts:
    // our Little Legend celebrates a win; after a loss the opponent's Tactician runs in and taunts.
    this.updateQuestProgress();
    this.bridge?.onTacticianEmote(playerWon ? 'victory' : 'defeat');
    this.bridge?.onBoardStage?.({ count: null, beach: [], spark: { player: false, enemy: false }, fansign: null, mosh: null, gold: false, beast: false, paint: [], kda: false });
    const strike = playerWon ? damageToOpponent : hpLost;
    if (strike > 0 && !(isPvE && playerWon)) {
      const winners = this.combatActors.filter((a) => a.alive && a.team === (playerWon ? 'player' : 'enemy'));
      this.bridge?.onRoundMissiles?.(winners.map((a) => ({ x: a.x, z: a.z })), playerWon, strike);
    }

    this.phase = 'resolution';
    this.resolutionTimer = 2.0;
    if (!isPvE) this.showBanner('전투 대기 중', undefined, 'teal', 2.0);

    // Check defeat or total victory. With AI fill off there may be no other players yet,
    // so the match runs to the final round instead of ending immediately.
    const aliveOthers = this.players.filter((p) => !p.isHuman && !p.eliminated).length;
    const hasOpponents = this.players.some((p) => !p.isHuman);
    if (this.playerHp <= 0 || (hasOpponents && aliveOthers === 0)) {
      this.triggerGameOver(hasOpponents && aliveOthers === 0 && this.playerHp > 0);
      return;
    }

    this.emitHud(true);
  }

  private getAugmentRoundOrdinal(): number {
    let ordinal = 0;
    for (let i = 0; i < this.scheduleIndex; i++) {
      if (ROUND_SCHEDULE[i]?.augmentBefore) ordinal += 1;
    }
    return ordinal;
  }

  /** Augments the bots pick from: those that work entirely inside the fight. */
  private static readonly BOT_AUGMENTS = [
    'DA_CelestialBlessingI', 'DA_CelestialBlessingII', 'DA_CelestialBlessingIII', 'DA_GiantAndMighty', 'DA_TonsOfStatsI', 'DA_TonsOfStatsII',
    'DA_JeweledLotus_I', 'DA_JeweledLotus_II', 'DA_HoldTheLine', 'DA_VerticalityI', 'DA_VerticalityII', 'DA_VerticalityIII',
    'DA_SoulAwakening', 'DA_ElectrochargeI', 'DA_ElectrochargeII', 'DA_PlotArmor', 'DA_FocusedFire', 'DA_GlassCannon_Silver', 'DA_GlassCannon_Gold',
    'DA_FindYourCenter', 'DA_CyberneticImplants_Gold', 'DA_CyberneticUplink_Gold', 'DA_CryMeARiver', 'DA_ThatsThatEspresso', 'DA_GildedSteel',
    'DA_LegionOfThrees', 'DA_19_RareCollection', 'PrecisionandGrace', 'DA_FighterFlight', 'DA_FighterFlightII', 'DA_BaronsLair', 'DA_ArcaneViktory',
    'DA_MakeshiftArmorI', 'DA_MakeshiftArmorII', 'DA_StrangeDuet', 'DA_StrangeDuetII', 'DA_StrangeDuetIII', 'DA_GroupHugI', 'DA_GroupHugII',
  ];

  /** Bots take one augment at every augment round, of the same tier as everyone else's. */
  private botAugments(id: string | null): AugmentDef[] {
    const bot = this.players.find((p) => p.id === id);
    if (!bot || bot.isHuman || this.mpHumanIds.has(bot.id)) return [];
    const out: AugmentDef[] = [];
    this.augmentTiers.forEach((tier, i) => {
      const family = (x: string): string => x.replace(/_?I*$/, '');
      const pool = AUGMENTS.filter((a) => a.tier === tier && TftGameEngine.BOT_AUGMENTS.includes(a.id) && !out.some((o) => family(o.id) === family(a.id)));
      const rng = mulberry32(hashSeed(`${this.mpRoomCode ?? this.matchSeed}:aug:${bot.id}:${i}`));
      const pick = this.pickRandom(pool, rng);
      if (pick) out.push(pick);
    });
    return out;
  }

  private pickBaselineAugmentTier(ordinal: number): AugmentTier {
    const tiers = (this.quest.augmentTiers ??= rollAugmentTiers(this.mpRoomCode ? mulberry32(hashSeed(`${this.mpRoomCode}:augtiers`)) : Math.random));
    return tiers[Math.min(2, Math.max(0, ordinal))];
  }

  private currentAugmentTier(): AugmentTier {
    const enc = this.encounter;
    const ordinal = this.getAugmentRoundOrdinal();
    let base: AugmentTier;
    if (enc?.allAugmentTier) base = enc.allAugmentTier;
    else if (enc?.augmentTiers) base = enc.augmentTiers[Math.min(2, ordinal)] ?? 'gold';
    else if (ordinal === 0 && enc?.firstAugmentTier) base = enc.firstAugmentTier;
    else if (ordinal === 2 && enc?.lastAugmentTier) base = enc.lastAugmentTier;
    else base = this.pickBaselineAugmentTier(ordinal);
    const order: AugmentTier[] = ['silver', 'gold', 'prismatic'];
    if (this.augmentTierUp) {
      this.augmentTierUp = false;
      base = order[Math.min(2, order.indexOf(base) + 1)];
    }
    if (this.augmentTierDown) {
      this.augmentTierDown = false;
      base = order[Math.max(0, order.indexOf(base) - 1)];
    }
    return base;
  }

  private streakStep(): number {
    return this.hasAugment('DA_QuickStreaks') ? 2 : 1;
  }

  /** Champions allowed on the board; `placing` is the unit being moved onto it, if any. */
  private boardCap(placing?: OwnedUnit): number {
    if (this.quest.solo > 0) return 1;
    let cap = this.level + this.augments.reduce((sum, a) => sum + (a.effects.teamSize ?? 0), 0);
    for (const u of this.units) cap += u.items.reduce((sum, id) => sum + (ITEMS[id]?.teamSize ?? 0), 0);
    if (this.hasAugment('DA_TheGoldenDragon')) {
      // A champion wearing Mogul's Mail takes one extra slot.
      cap -= this.units.filter((u) => (u.location === 'board' || u === placing) && u.items.includes('DA_Artifact_MogulsMail')).length;
    }
    return cap;
  }

  private teamHas(team: 'player' | 'enemy', id: string): boolean {
    return (team === 'player' ? this.augments : this.enemyAugments).some((a) => a.id === id);
  }

  private hasAugment(id: string): boolean {
    return this.augments.some((a) => a.id === id);
  }

  private freshQuest() {
    return {
      laterItems: [] as Array<{ rounds: number; items: ItemId[] }>,
      fame: 0,
      fourId: null as string | null,
      anvils: [] as ItemId[][],
      stickTrait: null as string | null,
      statBoosts: 0,
      shopLocked: 0,
      solo: 0,
      meetingIn: 0,
      dummyHp: 0,
      expedition: 0,
      expeditionDone: false,
      componentWins: 0,
      ladder: 2,
      warDamage: 0,
      warDone: false,
      egg: 11,
      pyramid: new Set<string>(),
      fivesBought: 0,
      wovenMana: 0,
      wovenPaid: 0,
      managerGold: 0,
      babyTakedowns: 0,
      code: [] as string[],
      codeDone: true,
      actions: [] as string[],
      augmentTiers: null as AugmentTier[] | null,
      threeStepsLeft: 0,
      statRounds: 0,
      lockedIn: new Set<string>(),
    };
  }

  private smith(component: ItemId, twice: boolean): string[] {
    if (twice) this.quest.laterItems.push({ rounds: 1, items: [`smith:${component}`] });
    return this.grantSmithItem(component);
  }

  private addManagerGold(gold: number): void {
    const plus = this.hasAugment('DA_Augment19_Manager_ManagementTrackPlus');
    if (!plus && !this.hasAugment('DA_Augment19_Manager_ManagementTrack')) return;
    if (Math.random() < 0.5) this.gold += 1;
    const goal = plus ? 20 : 35;
    const before = this.quest.managerGold;
    this.quest.managerGold += gold;
    if (before < goal && this.quest.managerGold >= goal) {
      this.addUnitToRoster('DA_DrMundo19');
      this.grantItemToBench('DA_WarmogsArmor');
    }
  }

  public chooseAnvil(itemId: ItemId): void {
    const offer = this.quest.anvils[0];
    if (!offer?.includes(itemId)) return;
    this.quest.anvils.shift();
    this.anvilFollowUp.get(offer)?.(itemId);
    // A scroll is never lost to a full item bench.
    if (this.itemBench.length < this.maxItemBench || itemId === BEAST_SCROLL_ID || itemId === PRAYER_SCROLL_ID) this.itemBench.push(itemId);
    else this.gold += 1;
    if (itemId === BEAST_SCROLL_ID) {
      this.bands.beast = true;
      const xp = Math.round(this.playerHp * 0.2);
      this.addXp(xp);
      this.showToast(`야수의 두루마리: 경험치 +${xp}`);
      this.pushBoardStage();
    }
    this.emitHud(true);
  }

  public hasManagerHexes(): boolean {
    return this.augments.some((a) => a.id.startsWith('DA_Augment19_Manager_StakeholderMeeting'));
  }

  private grantMeeting(): string[] {
    const got = this.addUnitToRoster('DA_Leona19') ? ['레오나'] : [];
    const pool = this.openChampions().filter((id) => CHAMPIONS[id].traits.includes('신동'));
    for (let i = 0; i < 2; i++) {
      const id = this.pickRandom(pool, Math.random);
      if (id && this.addUnitToRoster(id)) got.push(CHAMPIONS[id].name);
    }
    return got;
  }

  private eatShrooms(count: number): string {
    let rolls = 0;
    let xp = 0;
    let hp = 0;
    for (let i = 0; i < count; i++) {
      const size = Math.random() < 0.08 ? 2 : 1;
      const kind = Math.floor(Math.random() * 3);
      if (kind === 0) rolls += size;
      else if (kind === 1) xp += 2 * size;
      else hp += 3 * size;
    }
    this.freeRerolls += rolls;
    const prev = this.level;
    const next = applyXpGain(this.level, this.xp, xp, this.xpDiscount(), this.levelCap());
    this.level = next.level;
    this.xp = next.xp;
    this.handleLevelUp(prev, this.level);
    this.playerHp = Math.min(100, this.playerHp + hp);
    return `버섯: 새로고침 ${rolls}, 경험치 ${xp}, 체력 ${hp}`;
  }

  private newCheatCode(): void {
    const names = ['새로고침', 'XP 구매', '챔피언 구매', '챔피언 판매'];
    this.quest.code = Array.from({ length: 3 }, () => names[Math.floor(Math.random() * names.length)]);
    this.quest.codeDone = false;
    this.quest.actions = [];
    this.showToast(`치트 코드: ${this.quest.code.join(' → ')}`);
  }

  private recordAction(name: string): void {
    const q = this.quest;
    if (q.codeDone) return;
    q.actions = [...q.actions, name].slice(-3);
    if (q.actions.join() !== q.code.join()) return;
    q.codeDone = true;
    const reward = this.hasAugment('DA_CheatCodePrismatic') ? 20 : this.hasAugment('DA_CheatCodeGold') ? 12 : 8;
    this.gold += reward;
    this.showToast(`치트 코드 성공: +${reward}G`);
  }

  private grantNamedItems(ids: string[]): string[] {
    return ids.flatMap((id) => {
      if (id.startsWith('smith:')) return this.grantSmithItem(id.slice(6));
      if (id === 'emblem') id = EMBLEM_ITEM_IDS[Math.floor(Math.random() * EMBLEM_ITEM_IDS.length)];
      if (id === 'component') return this.grantRandomComponents(1);
      return this.grantItemToBench(id) ? [ITEMS[id]?.name ?? id] : [];
    });
  }

  /** A completed item built from the given component (the Smith augments). */
  private grantSmithItem(component: ItemId): string[] {
    const pool = COMPLETED_ITEM_IDS.filter((id) => ITEMS[id]?.recipe?.includes(component));
    return pool.length ? this.grantNamedItems([pool[Math.floor(Math.random() * pool.length)]]) : [];
  }

  private applyPickReward(aug: AugmentDef, parts: string[]): void {
    const delayed = DELAYED_ITEM_AUGMENTS[aug.id];
    if (delayed) this.delayedItemGrants.push({ combatsLeft: delayed.combats, items: delayed.items, label: aug.name, anyFight: aug.id === 'DA_SpreadingRoots' });
    // Emblem augments whose emblem the parser misses (e.g. names containing "/").
    const emblemName = aug.desc.match(/^(.+? 상징)[,을]/)?.[1];
    const emblemId = emblemName ? EMBLEM_ITEM_IDS.find((id) => ITEMS[id]?.name === emblemName) : undefined;
    if (emblemId && !(aug.effects.grantItems ?? []).some((g) => g.itemId === emblemId)) {
      parts.push(...this.grantNamedItems([emblemId]));
    }
    switch (aug.id) {
      case 'DA_ThreeStepsAhead':
        this.quest.threeStepsLeft = 3;
        break;
      case 'DA_CalledShot':
        this.streak = 4;
        break;
      case 'DA_IronAssets':
        this.openComponentAnvil();
        break;
      case 'DA_OneTwoFive':
        parts.push(...this.grantChampionOfCost(5, 1));
        break;
      case 'DA_BaronsLair': {
        const tanky = this.completedPool().filter((id) => (ITEMS[id].armor ?? 0) + (ITEMS[id].mr ?? 0) > 0 && !ITEMS[id].adPct && !ITEMS[id].apPct);
        const id = this.pickRandom(tanky, Math.random);
        if (id) parts.push(...this.grantNamedItems([id]));
        break;
      }
      case 'DA_Choreographer19_DanceParty': {
        const pool = this.openChampions().filter((id) => CHAMPIONS[id].traits.includes('안무가') && CHAMPIONS[id].cost <= 3);
        for (let i = 0; i < 2; i++) {
          const id = this.pickRandom(pool, Math.random);
          if (id && this.addUnitToRoster(id)) parts.push(CHAMPIONS[id].name);
        }
        break;
      }
      case 'DA_BeltSmith1':
      case 'DA_BeltSmith2':
        parts.push(...this.smith('DA_Component_GiantsBelt', aug.id.endsWith('2')));
        break;
      case 'DA_StaffSmith1':
      case 'DA_Staffsmith':
        parts.push(...this.smith('DA_Component_NeedlesslyLargeRod', aug.id === 'DA_Staffsmith'));
        break;
      case 'DA_SwordSmith1':
      case 'DA_Swordsmith':
        parts.push(...this.smith('DA_Component_BFSword', aug.id === 'DA_Swordsmith'));
        break;
      case 'DA_TacticiansKitchen':
        this.quest.laterItems.push({ rounds: 3, items: ['DA_TacticiansCape'] });
        break;
      case 'DA_19_VirtuososCirclet':
        if (this.addUnitToRoster('DA_Renata19', 2)) parts.push('레나타 2성');
        break;
      case 'DA_BranchingOutPlus':
        parts.push(...this.grantNamedItems(['emblem']));
        break;
      case 'DA_Expedition':
        parts.push(...this.grantChampionOfCost(3, 1));
        break;
      case 'DA_Warpath':
        parts.push(...this.grantChampionOfCost(2, 1, 2));
        break;
      case 'DA_18_FOURcing': {
        const id = this.randomChampOfCost(4, '');
        if (id && this.addUnitToRoster(id)) {
          this.quest.fourId = id;
          parts.push(CHAMPIONS[id].name);
        }
        break;
      }
      case 'DA_BonusGift':
      case 'DA_BonusGiftPlus':
        for (let i = aug.id.endsWith('Plus') ? 2 : 1; i > 0; i--) {
          const grey = this.greyOrb();
          if (grey) this.lootOrbs.push(this.lootOrb(grey, 2 + i, 3));
        }
        this.bridge?.onSyncOrbs(this.lootOrbs);
        parts.push('회색 전리품 구');
        break;
      case 'DA_BundleOShroomsGold':
      case 'DA_BundleOShroomsSilver':
        parts.push(this.eatShrooms(aug.id.endsWith('Gold') ? 11 : 6));
        break;
      case 'DA_WeStickTogether': {
        const last = this.itemBench.filter((i) => ITEMS[i]?.grantedTrait).pop();
        this.openCompletedAnvil();
        this.quest.stickTrait = last ? ITEMS[last].grantedTrait ?? null : null;
        break;
      }
      case 'DA_StatsOnStats':
      case 'DA_StatsOnStatsII':
        this.quest.statBoosts += aug.id.endsWith('II') ? 3 : 2;
        break;
      case 'DA_TimeSkip':
        this.quest.shopLocked = 3;
        break;
      case 'DA_SoloLeveling': {
        this.quest.solo = 5;
        for (const u of this.units.filter((x) => x.location === 'board').slice(1)) {
          const slot = findEmptyBenchSlot(this.units);
          if (slot === -1) break;
          u.location = 'bench';
          u.benchIndex = slot;
        }
        break;
      }
      case 'DA_Dummify': {
        const stats = this.units.reduce((sum, u) => sum + Math.round((CHAMPIONS[u.champId]?.hp ?? 0) * (u.star === 1 ? 1 : u.star === 2 ? 1.8 : 3.24)), 0);
        this.quest.dummyHp = Math.round(stats * 0.75);
        for (const u of this.units) this.itemBench.push(...u.items.slice(0, Math.max(0, this.maxItemBench - this.itemBench.length)));
        this.units = [];
        const pool = this.openChampions().filter((id) => CHAMPIONS[id].cost === 2 && CHAMPIONS[id].range > 1);
        const id = this.pickRandom(pool, Math.random);
        if (id && this.addUnitToRoster(id, 2)) parts.push(`${CHAMPIONS[id].name} 2성`);
        break;
      }
      case 'DA_Augment19_Manager_ManagementTrack':
      case 'DA_Augment19_Manager_ManagementTrackPlus':
        break;
      case 'DA_Augment19_Manager_StakeholderMeeting':
        this.quest.meetingIn = 4;
        break;
      case 'DA_Augment19_Manager_StakeholderMeetingLate':
        parts.push(...this.grantMeeting());
        break;
      case 'DA_CheatCode':
      case 'DA_CheatCodeGold':
      case 'DA_CheatCodePrismatic':
        this.newCheatCode();
        break;
      case 'DA_GildedSteel':
        parts.push(...this.grantChampionOfCost(5, 2));
        break;
      case 'DA_DuoQueue': {
        parts.push(...this.grantChampionOfCost(5, 2));
        const comp = COMPONENT_ITEM_IDS[Math.floor(Math.random() * COMPONENT_ITEM_IDS.length)];
        parts.push(...this.grantNamedItems([comp, comp]));
        break;
      }
      case 'DA_ReunionShowI':
        parts.push(...this.grantReunion(10));
        break;
      case 'DA_ReunionShowII':
        parts.push(...this.grantReunion(16));
        break;
      case 'DA_HardCommit': {
        const emblemTraits = EMBLEM_ITEM_IDS.map((id) => ITEMS[id]?.grantedTrait).filter((t): t is string => !!t);
        const last = this.itemBench[this.itemBench.length - 1];
        this.hardCommitTrait = ITEMS[last]?.grantedTrait ?? emblemTraits[Math.floor(Math.random() * emblemTraits.length)] ?? null;
        parts.push(...this.payHardCommit(this.currentStage()));
        break;
      }
      case 'DA_Replication': {
        this.offerChoice(this.componentPool(), 3, (item) => (this.replication = { item, rounds: 2 }));
        break;
      }
      case 'DA_LuxurySubscription':
        this.luxuryLeft = 2;
        parts.push(...this.grantChampionOfCost(5, 1), ...this.grantChampionOfCost(1, 1, 2));
        break;
      case 'DA_LuckyGlovesPlus':
        this.delayedItemGrants.push({ combatsLeft: 4, items: ['DA_Component_SparringGloves'], label: aug.name });
        break;
      case 'DA_Annie19_HeroAugment':
        if (!this.unlockedSet19Champs.has('DA_Tibbers19')) {
          this.unlockedSet19Champs.add('DA_Tibbers19');
          this.pendingUnlocks.push('DA_Tibbers19');
        }
        break;
      case 'DA_PandorasBox':
      case 'DA_Recombobulator':
        this.upgradeBoardChampions();
        break;
      case 'DA_ChampionAirdrop':
        parts.push(...this.grantChampionOfCost(2, 3));
        this.airdrop = { roundsLeft: 5, delay: 5, count: 3 };
        break;
    }
  }

  private currentStage(): number {
    return ROUND_SCHEDULE[this.scheduleIndex]?.stage ?? 1;
  }

  /** Champions sharing one trait, worth about `gold` in total. */
  private grantReunion(gold: number): string[] {
    const traits = Array.from(new Set(this.units.flatMap((u) => CHAMPIONS[u.champId]?.traits ?? [])));
    const trait = traits[Math.floor(Math.random() * traits.length)];
    const pool = this.openChampions().filter((id) => !trait || CHAMPIONS[id].traits.includes(trait));
    const got: string[] = [];
    let left = gold;
    while (left > 0) {
      const fit = pool.filter((id) => CHAMPIONS[id].cost <= left);
      const id = fit[Math.floor(Math.random() * fit.length)];
      if (!id || !this.addUnitToRoster(id)) break;
      left -= CHAMPIONS[id].cost;
      got.push(CHAMPIONS[id].name);
    }
    this.gold += left;
    return got;
  }

  private payHardCommit(stage: number): string[] {
    const cost = Math.min(5, Math.max(1, stage));
    const pool = this.openChampions().filter((id) => CHAMPIONS[id].traits.includes(this.hardCommitTrait ?? ''));
    const best = pool.filter((id) => CHAMPIONS[id].cost === cost);
    const id = (best.length ? best : pool)[Math.floor(Math.random() * (best.length || pool.length))];
    this.gold += 3;
    return id && this.addUnitToRoster(id) ? [CHAMPIONS[id].name, '3골드'] : ['3골드'];
  }

  private randomChampOfCost(cost: number, not: string): string | undefined {
    const pool = this.openChampions().filter((id) => CHAMPIONS[id].cost === cost && id !== not);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private upgradeBoardChampions(): void {
    for (const u of this.units) {
      if (u.location !== 'board') continue;
      const cost = CHAMPIONS[u.champId]?.cost ?? 0;
      const next = cost > 0 ? this.randomChampOfCost(Math.min(5, cost + 1), u.champId) : undefined;
      if (next) u.champId = next;
    }
  }

  private applyRoundStartQuests(entry: RoundScheduleEntry): void {
    const q = this.quest;
    for (const d of q.laterItems) d.rounds -= 1;
    for (const d of q.laterItems.filter((x) => x.rounds <= 0)) this.grantNamedItems(d.items);
    q.laterItems = q.laterItems.filter((x) => x.rounds > 0);
    if (q.shopLocked > 0 && --q.shopLocked === 0) {
      const prev = this.level;
      const next = applyXpGain(this.level, this.xp, 32, this.xpDiscount(), this.levelCap());
      this.level = next.level;
      this.xp = next.xp;
      this.handleLevelUp(prev, this.level);
    }
    if (q.meetingIn > 0 && --q.meetingIn === 0) this.showToast(`주주 총회: ${this.grantMeeting().join(', ')}`);
    if (this.hasAugment('DA_Expedition') && !q.expeditionDone) {
      const last = this.units.filter((u) => u.location === 'bench').sort((a, b) => b.benchIndex - a.benchIndex)[0];
      if (last) {
        q.expedition += (CHAMPIONS[last.champId]?.cost ?? 0) * 3 ** (last.star - 1);
        for (const it of last.items) this.grantItemToBench(it);
        this.units = this.units.filter((u) => u.uid !== last.uid);
        if (q.expedition >= 33) {
          q.expeditionDone = true;
          this.gold += 10;
          this.showToast(`원정 보상: ${this.grantRandomCompleted(2).join(', ')} +10G`);
        }
      }
    }
    const boosts = this.hasAugment('DA_StatsOnStatsII') ? 3 : this.hasAugment('DA_StatsOnStats') ? 2 : 0;
    if (boosts && ++q.statRounds % 5 === 0) q.statBoosts += boosts;
    if (this.hasAugment('DA_Flexible') && entry.round === 1) this.showToast(`유연함: ${this.grantNamedItems(['emblem']).join(', ')}`);
    if (this.hasAugment('DA_HardBargain') && entry.type === 'carousel') {
      this.playerHp = Math.min(100, this.playerHp + 6);
      this.gold += 8;
      this.showToast('유리한 조건: 플레이어 체력 +6 · +8G · 남은 챔피언을 받습니다');
    }
    if (entry.round === 1 && ['DA_CheatCode', 'DA_CheatCodeGold', 'DA_CheatCodePrismatic'].some((id) => this.hasAugment(id))) this.newCheatCode();
    if (this.hasAugment('DA_GoldenEgg') && q.egg > 0 && --q.egg <= 0) this.hatchEgg();
    if (this.hasAugment('DA_19_PyramidScheme') && q.pyramid.size > 0) {
      const others = this.players.filter((p) => !p.eliminated && p.id !== 'player');
      this.gold += others.every((p) => q.pyramid.has(p.id)) ? 10 : q.pyramid.size;
    }
  }

  private hatchEgg(): void {
    const reward = weighted(EGG_REWARDS, Math.random);
    this.gold += reward.gold;
    const got = reward.items.flatMap((id) =>
      id === 'five' ? this.grantChampionOfCost(5, 1)
        : id === 'radiant' ? this.grantRandomRadiant(1)
          : id === 'completed' ? this.grantRandomCompleted(1)
            : id === 'artifact' ? this.grantRandomArtifact()
              : this.grantNamedItems([id]));
    this.showToast(`황금 알 부화! +${reward.gold}G, ${got.join(', ')}`);
  }

  private settleQuests(playerWon: boolean, opponentId: string, damage: number): void {
    const q = this.quest;
    const fielded = this.units.filter((u) => u.location === 'board');
    if (q.threeStepsLeft > 0) {
      q.threeStepsLeft -= 1;
      if (!playerWon) this.showToast(`세 발짝 더 빠르게: ${[...this.grantChampionOfCost(5, 1), ...this.grantRandomComponents(2)].join(', ')}`);
    }
    if (this.hasAugment('DA_NoScoutNoPivot')) for (const u of fielded) q.lockedIn.add(u.uid);
    if (this.hasAugment('DA_ComponentQuest') && playerWon && q.componentWins < 7) {
      this.grantRandomComponents(1);
      if (++q.componentWins === 7) this.gold += 1;
    }
    if (this.hasAugment('DA_TraitLadder')) {
      const active = computeActiveTraits(fielded).filter((t) => t.activeIndex >= 0 && t.breakpoints[0] > 1).length;
      if (active >= q.ladder) {
        this.gold += 2 * (q.ladder - 1);
        this.showToast(`특성 사다리 ${q.ladder}단계 달성`);
        if (q.ladder >= 3) this.grantRandomComponents(1);
        q.ladder += 1;
      }
    }
    if (this.hasAugment('DA_Warpath') && !q.warDone) {
      q.warDamage += damage;
      if (q.warDamage >= 80) {
        q.warDone = true;
        this.showToast(`전쟁의 길: ${[...this.grantChampionOfCost(4, 1), ...this.grantRandomCompleted(2)].join(', ')}`);
      }
    }
    if (this.hasAugment('DA_GoldenEgg') && playerWon && q.egg > 0 && --q.egg <= 0) this.hatchEgg();
    if (this.hasAugment('DA_19_PyramidScheme') && !q.pyramid.has(opponentId)) {
      q.pyramid.add(opponentId);
      this.gold += 1;
    }
    if (this.hasAugment('DA_Oceansong19_EconAugment')) {
      const beach = new Set(fielded.filter((u) => getUnitTraits(u).includes('비치 팝')).map((u) => u.champId)).size;
      for (let i = 0; i < beach; i++) if (Math.random() < 0.3) this.gold += 1;
    }
    if (this.hasAugment('DA_TrueDamage19_PainIntoPassion') && this.record.side === 'B' && !playerWon) this.gold += 3;
  }

  private isBot(a: SimCombatActor): boolean {
    return a.uid.startsWith('bot_');
  }

  /** A training bot fights beside the board: it soaks hits and never moves or attacks. */
  private spawnTrainingBot(hp: number, level: number, items: ItemId[] = []): SimCombatActor {
    const row = BOARD_ROWS - 4;
    const taken = new Set(this.units.filter((u) => u.location === 'board' && u.row === row).map((u) => u.col));
    const col = [3, 2, 4, 1, 5, 0, 6].find((x) => !taken.has(x)) ?? 3;
    const unit: OwnedUnit = { uid: `bot_${this.combatActors.length}`, champId: 'DA_Tibbers19', star: 1, location: 'board', col, row, benchIndex: -1, items };
    const bot = this.spawnCombatActor(unit, 'player', [], [], [unit], level, this.playerHp);
    // Item health comes on top of the dummy's own.
    const itemHp = items.reduce((n, id) => n + (ITEMS[id]?.hp ?? 0), 0);
    bot.maxHp = bot.baseMaxHp = bot.hp = Math.max(1, Math.round(hp + itemHp));
    bot.traits = [];
    bot.heroWaiting = true;
    this.combatActors.push(bot);
    this.bridge?.onVfx({ kind: 'spell', champId: 'fx_summon', fromX: bot.x, fromZ: bot.z, toX: bot.x, toZ: bot.z, color: '#9ec0db' });
    return bot;
  }

  private spawnTrainingBots(): void {
    this.bots = {};
    const stage = this.currentStage();
    const hp = 600 + 350 * stage;
    if (this.hasAugment('DA_Pinata')) {
      const belt = 'DA_Component_GiantsBelt';
      this.bots.pinata = this.spawnTrainingBot(hp, this.level, [belt, belt, belt]);
    }
    if (this.hasAugment('DA_ArmorStand')) {
      // Thief's Gloves that always roll tank items.
      const tank = ['DA_GargoyleStoneplate', 'DA_WarmogsArmor', 'DA_BrambleVest', 'DA_DragonsClaw'].filter((id) => ITEMS[id]);
      const first = Math.floor(Math.random() * tank.length);
      this.spawnTrainingBot(hp, this.level, [tank[first], tank[(first + 1) % tank.length]]);
    }
    if (this.hasAugment('DA_Omelas')) {
      this.bots.omelas = this.spawnTrainingBot(hp * 3, this.level);
      this.bots.omelas.durability = 0.6;
    }
    if (this.hasAugment('DA_Dummify')) this.spawnTrainingBot(this.quest.dummyHp + 1150 * stage, this.level);
    if (this.hasAugment('DA_TheTower')) this.bots.tower = this.spawnTrainingBot(hp * 2, this.level);
  }

  /** Running Wild: the two strongest K/DA champions with a free item slot. */
  private runningWild(board: OwnedUnit[]): string[] {
    return board
      .filter((u) => u.location === 'board' && u.items.length < 3 && CHAMPIONS[u.champId]?.traits.includes('K/DA'))
      .sort((a, b) => b.star - a.star || (CHAMPIONS[b.champId]?.cost ?? 0) - (CHAMPIONS[a.champId]?.cost ?? 0))
      .slice(0, 2)
      .map((u) => u.uid);
  }

  /** Team-wide quest bonuses, applied after spawning. */
  private applyQuestBonuses(): void {
    const q = this.quest;
    const fourItems = this.units.filter((u) => u.location === 'board' && u.champId === q.fourId).reduce((n, u) => Math.max(n, u.items.length), 0);
    const bling = this.hasAugment('DA_TrueDamage19_PainIntoPassion') && this.record.side === 'A' ? Math.floor(this.unlockStats.bling / 30) : 0;
    for (const a of this.combatActors) {
      if (a.team !== 'player' || this.isBot(a)) continue;
      let hp = 120 * fourItems + 20 * q.statBoosts;
      a.adPct += 0.02 * q.statBoosts;
      a.apPct += 0.02 * q.statBoosts;
      a.baseAs *= 1 + 0.02 * q.statBoosts;
      if (q.stickTrait && a.traits.includes(q.stickTrait)) a.baseAs *= 1.25;
      if (a.traits.includes('True Damage')) {
        hp += 10 * bling;
        a.baseAs *= 1 + 0.01 * bling;
      }
      a.maxHp += hp;
      a.hp += hp;
      if (q.solo > 0) {
        a.maxHp *= 3;
        a.hp *= 3;
        a.adPct += 1;
        a.apPct += 1;
        a.baseAs *= 1.3;
      }
    }
    if (this.hasAugment('DA_KDA19_RunningWild')) {
      const wild = this.runningWild(this.units.filter((u) => u.location === 'board'));
      for (const a of this.combatActors) if (a.team === 'player' && wild.includes(a.uid)) {
        a.maxHp += 30;
        a.hp += 30;
      }
    }
    this.statueDeaths = 0;
    this.rageActors.clear();
  }

  private tickQuestTimers(dt: number): void {
    const allies = this.combatActors.filter((a) => a.alive && a.team === 'player');
    const foes = this.combatActors.filter((a) => a.alive && a.team === 'enemy');
    const second = Math.floor(this.combatElapsed) > Math.floor(this.combatElapsed - dt);
    if (this.hasAugment('DA_SubmitToThePit') && second) {
      for (const a of allies) if (Math.abs(a.z) < HEX_ROW_SPACING * 2) {
        a.adPct += 0.025;
        a.apPct += 0.025;
      }
    }
    const drop = this.hasAugment('DA_TheDropGold') ? [0.16, 0.12] : this.hasAugment('DA_TheDrop') ? [0.12, 0.08] : null;
    if (drop && this.combatElapsed >= 12 && this.combatElapsed - dt < 12 && allies.length) {
      for (const a of allies) this.healActor(a, a, a.maxHp * drop[0], false);
      for (const f of foes) this.applyDamage(allies[0], f, f.maxHp * drop[1], 'true', { isSkill: true, echo: true });
    }
    const tower = this.bots.tower;
    if (tower?.alive && Math.floor(this.combatElapsed / 4) > Math.floor((this.combatElapsed - dt) / 4)) {
      const near = [...foes].sort((a, b) => worldDistance(tower.x, tower.z, a.x, a.z) - worldDistance(tower.x, tower.z, b.x, b.z)).slice(0, 3);
      for (const f of near) {
        this.bridge?.onVfx({ kind: 'attack', fromX: tower.x, fromZ: tower.z, toX: f.x, toZ: f.z, color: '#7fd7ff' });
        this.applyDamage(tower, f, f.maxHp * 0.05, 'true', { isSkill: true, echo: true });
      }
    }
    for (const a of this.combatActors) {
      if (!a.alive || a.hp >= a.maxHp * 0.5 || this.rageActors.has(a.uid) || !isSkirmisher(a.champId)) continue;
      const boost = this.teamHas(a.team, 'DA_FighterFlightII') ? 1.18 : this.teamHas(a.team, 'DA_FighterFlight') ? 1.1 : 1;
      if (boost === 1) continue;
      this.rageActors.add(a.uid);
      a.baseAs *= boost;
    }
  }

  /** Pandora's augments, growth effects and other rewards paid at the start of a round. */
  private applyRoundStartGrowth(entry: RoundScheduleEntry): void {
    const newStage = entry.round === 1;
    if (this.hasAugment('DA_PandorasBench')) {
      for (const u of this.units.filter((x) => x.location === 'bench').sort((a, b) => b.benchIndex - a.benchIndex).slice(0, 3)) {
        const next = this.randomChampOfCost(CHAMPIONS[u.champId]?.cost ?? 0, u.champId);
        if (next) u.champId = next;
      }
    }
    if (this.hasAugment('DA_CookingPot')) {
      const board = this.units.filter((u) => u.location === 'board');
      for (const giver of board) {
        if (!giver.items.some((i) => i === 'DA_Component_FryingPan' || i === 'DA_Component_Spatula')) continue;
        const near = board
          .filter((u) => u.uid !== giver.uid)
          .sort((a, b) => Math.hypot(a.col - giver.col, a.row - giver.row) - Math.hypot(b.col - giver.col, b.row - giver.row))[0];
        if (near) this.growUnit(near.uid, 70, 0);
      }
    }
    if (this.replication.rounds > 0) {
      this.replication.rounds -= 1;
      this.grantItemToBench(this.replication.item);
    }
    if (this.hasAugment('DA_HardCommit') && newStage) this.payHardCommit(entry.stage);
    if (this.hasAugment('DA_LuxurySubscription') && newStage && this.luxuryLeft > 0) {
      this.luxuryLeft -= 1;
      this.gold += 5;
      this.grantChampionOfCost(5, 1);
      this.grantChampionOfCost(1, 1, 2);
    }
    if (this.hasAugment('DA_SliceOfLife') && this.sliceCount >= 0 && (entry.round === 2 || entry.round === 5)) {
      const cost = Math.min(5, Math.max(1, entry.stage - 1));
      this.grantChampionOfCost(cost, 1);
      this.sliceCount = cost >= 5 ? -1 : this.sliceCount + 1;
    }
    if (this.hasAugment('DA_InfinityProtection') && entry.label === '3-7') this.grantItemToBench('DA_Artifact_InfinityForce');
    if (this.hasAugment('DA_Glitterbomb19_RerollExe') && newStage) {
      this.freeRerolls += 2 + Math.floor(this.unlockStats.hype / 250);
    }
    if (this.hasAugment('DA_Pilfer') && this.pilferId) {
      const champ = CHAMPIONS[this.pilferId];
      if (champ && this.addUnitToRoster(this.pilferId)) {
        if (this.pilferGold < 21 && this.pilferGold + champ.cost >= 21) this.grantItemToBench('DA_ThiefsGloves');
        this.pilferGold += champ.cost;
      }
      this.pilferId = null;
    }
    if (this.hasAugment('DA_SpeedyDoubleKill') && this.thresholdProgress.get('DA_SpeedyDoubleKill') !== 1) {
      if (this.players.filter((p) => p.eliminated).length >= 2) {
        this.thresholdProgress.set('DA_SpeedyDoubleKill', 1);
        this.gold += 40;
        this.showToast('빠른 더블 킬: +40G');
      }
    }
  }

  private growUnit(uid: string, hp: number, power: number): void {
    const cur = this.unitGrowth.get(uid) ?? { hp: 0, power: 0 };
    this.unitGrowth.set(uid, { hp: cur.hp + hp, power: cur.power + power });
  }

  /** Permanent growth bonuses, applied to the player's combat actors once they are spawned. */
  private applyGrowthBonuses(): void {
    for (const a of this.combatActors) {
      if (a.team !== 'player' || this.isBot(a)) continue;
      const g = this.unitGrowth.get(a.uid);
      let hp = (g?.hp ?? 0) + this.investHp;
      if (a.items.some((i) => i.startsWith('DA_SteadfastHeart'))) hp += this.heartHp;
      if (a.traits.includes('펜타킬')) hp += this.gatheringHp;
      a.maxHp += hp;
      a.hp += hp;
      if (a.traits.includes('락') || a.traits.includes('지옥의 우상')) {
        const n = Math.floor(this.rockTakedowns / 2);
        a.maxHp += 15 * n;
        a.hp += 15 * n;
        a.adPct += 0.02 * n;
        a.apPct += 0.02 * n;
      }
      if (g) {
        a.adPct += g.power;
        a.apPct += g.power;
      }
      if (this.hasAugment('DA_SeraphimsStaff') && a.items.some((i) => i.startsWith('DA_ArchangelsStaff')) && a.apPct >= 0.1) {
        a.manaRegen += 2;
      }
    }
  }

  /** Hero augments: the strongest copy of the champion (stars, then items) takes a new role. */
  private applyHeroForms(): void {
    const strongest = (champId: string): SimCombatActor | undefined =>
      this.combatActors
        .filter((a) => a.team === 'player' && a.champId === champId && !this.isBot(a))
        .sort((a, b) => b.star - a.star || b.items.length - a.items.length || b.maxHp - a.maxHp)[0];
    const tough = (a: SimCombatActor, pct: number) => {
      const hp = Math.round(a.maxHp * pct);
      a.maxHp += hp;
      a.hp += hp;
    };
    for (const hero of ['Annie', 'Elise', 'Kennen', 'Lillia', 'Olaf', 'Renekton', 'Sett'] as const) {
      if (!this.hasAugment(`DA_${hero}19_HeroAugment`)) continue;
      const a = strongest(`DA_${hero}19`);
      if (!a) continue;
      a.hero = hero;
      if (a.maxMana < 10) a.maxMana = 70;
      this.bridge?.onVfx({ kind: 'spell', champId: 'fx_hero', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ffd452' });
      if (hero === 'Annie') {
        const tibbers = strongest('DA_Tibbers19');
        a.apPct += 0.3;
        if (tibbers) {
          tough(tibbers, 0.3);
          a.untargetableTimer = 999;
        }
      } else if (hero === 'Elise' || hero === 'Kennen') {
        a.apPct += 0.25;
        a.critChance += 0.15;
        tough(a, 0.15);
      } else if (hero === 'Lillia') {
        tough(a, 0.3);
        a.baseLifesteal += 0.15;
      } else if (hero === 'Olaf') {
        a.adPct += 0.25;
        this.refreshActorDerived(a);
        a.rangeWorld = 4 * 2.05;
      } else if (hero === 'Renekton') {
        a.adPct += 0.4;
        tough(a, 0.25);
        if (this.combatActors.some((o) => o.team === 'player' && o.uid !== a.uid)) {
          a.heroWaiting = true;
          a.untargetableTimer = 999;
        }
      } else {
        a.adPct += 0.25;
        tough(a, 0.2);
      }
    }
  }

  /** Challenger's Grace: 30% attack speed for 4 seconds, renewed rather than stacked. */
  private graceBuff(a: SimCombatActor): void {
    a.tempBuffs = (a.tempBuffs ?? []).filter((b) => b.as !== 0.3 || b.dur !== 4 || b.decay);
    a.tempBuffs.push({ as: 0.3, ad: 0, left: 4, dur: 4, decay: false });
    this.refreshActorDerived(a);
  }

  /** Moves a fighter straight toward the target until it can attack. */
  private dashInRange(a: SimCombatActor, target: SimCombatActor): void {
    const fromX = a.x;
    const fromZ = a.z;
    const d = worldDistance(a.x, a.z, target.x, target.z) || 1;
    const k = Math.max(0, d - a.rangeWorld * 0.9) / d;
    a.x += (target.x - a.x) * k;
    a.z += (target.z - a.z) * k;
    a.facing = Math.atan2(target.x - a.x, target.z - a.z);
    this.lockedTargetUid.set(a.uid, target.uid);
    this.bridge?.onVfx({ kind: 'spell', fromX, fromZ, toX: a.x, toZ: a.z, color: '#ffd452', champId: 'fx_dash' });
  }

  private dashNextTo(caster: SimCombatActor, target: SimCombatActor, color: string): void {
    const dx = target.x - caster.x;
    const dz = target.z - caster.z;
    const len = Math.hypot(dx, dz) || 1;
    const fromX = caster.x;
    const fromZ = caster.z;
    caster.x = Math.max(-6.4, Math.min(6.4, target.x + (dx / len) * 0.9));
    caster.z = Math.max(-6.2, Math.min(6.2, target.z + (dz / len) * 0.9));
    caster.facing = Math.atan2(target.x - caster.x, target.z - caster.z);
    this.lockedTargetUid.set(caster.uid, target.uid);
    this.bridge?.onVfx({ kind: 'spell', fromX, fromZ, toX: caster.x, toZ: caster.z, color, champId: 'fx_dash' });
  }

  /** The hero-form skills. Numbers are approximations of the augment text. */
  private castHeroSkill(caster: SimCombatActor, target: SimCombatActor, foes: SimCombatActor[]): number {
    const i = Math.max(0, Math.min(2, caster.star - 1));
    const ap = caster.ap / 100;
    const living = () => foes.filter((f) => f.alive);
    const weakest = () => living().sort((a, b) => a.hp - b.hp)[0];
    const hit = (f: SimCombatActor, amount: number, type: 'physical' | 'magic' | 'true', color: string, part?: string): number => {
      this.bridge?.onVfx({ kind: 'spell', champId: `hero_${caster.hero}`, part, fromX: caster.x, fromZ: caster.z, toX: f.x, toZ: f.z, color });
      return this.applyDamage(caster, f, Math.max(1, Math.round(amount)), type, { isSkill: true });
    };
    const near = (p: SimCombatActor, radius: number) => living().filter((f) => worldDistance(p.x, p.z, f.x, f.z) <= radius);
    let total = 0;
    switch (caster.hero) {
      case 'Annie':
        for (const f of near(target, 2.6)) total += hit(f, [260, 390, 620][i] * ap, 'magic', '#ff6b3d');
        break;
      case 'Elise':
        for (let bite = 0; bite < 3; bite++) {
          const f = weakest();
          if (!f) break;
          this.dashNextTo(caster, f, '#b46bff');
          total += hit(f, [240, 360, 560][i] * ap, 'magic', '#b46bff');
          if (f.alive) break;
        }
        break;
      case 'Kennen': {
        const f = weakest() ?? target;
        this.dashNextTo(caster, f, '#8be9ff');
        for (const foe of near(f, 1.8)) total += hit(foe, [180, 270, 430][i] * ap, 'magic', '#8be9ff');
        if (f.alive && this.kennenStacks > 0) total += hit(f, this.kennenStacks * 15, 'true', '#ffffff', 'bolt');
        break;
      }
      case 'Lillia': {
        const far = living().sort((a, b) => worldDistance(caster.x, caster.z, b.x, b.z) - worldDistance(caster.x, caster.z, a.x, a.z))[0] ?? target;
        const passed = living().filter((f) => {
          const dx = far.x - caster.x;
          const dz = far.z - caster.z;
          const len2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((f.x - caster.x) * dx + (f.z - caster.z) * dz) / len2));
          return Math.hypot(f.x - (caster.x + dx * t), f.z - (caster.z + dz * t)) <= 1.4;
        });
        this.dashNextTo(caster, far, '#d96bff');
        for (const f of passed) total += hit(f, [180, 270, 430][i] * ap, 'magic', '#d96bff');
        break;
      }
      case 'Olaf':
        total += hit(target, caster.ad * 2 * (1 + 0.3 * (caster.spellCastCount - 1)), 'physical', '#ff6036');
        break;
      case 'Renekton':
        for (const f of near(caster, 2.4)) total += hit(f, caster.ad * 1.8, 'physical', '#36f0e1');
        this.healActor(caster, caster, caster.maxHp * 0.1, false);
        break;
      case 'Sett': {
        total += hit(target, caster.ad * 3 * (caster.bias && CHAMPIONS[target.champId]?.role === 'tank' ? 1.45 : 1), 'physical', '#ff5f87');
        if (target.alive && target.hp <= target.maxHp * 0.25) total += hit(target, target.hp + target.shield + 9999, 'true', '#ffd36b', 'execute');
        if (!target.alive) {
          const dx = target.x - caster.x;
          const dz = target.z - caster.z;
          const len = Math.hypot(dx, dz) || 1;
          target.x += (dx / len) * 9;
          target.z += (dz / len) * 9;
          target.launched = true;
        }
        break;
      }
    }
    return total;
  }

  /** Passives and timed champion effects. */
  private tickChampionTimers(dt: number): void {
    for (const a of this.combatActors) {
      if (!a.alive) continue;
      if (a.synthShieldTimer && (a.synthShieldTimer -= dt) <= 0) {
        a.shield = Math.max(0, a.shield - (a.synthShieldLeft ?? 0));
        a.synthShieldTimer = 0;
      }
      const si = Math.max(0, Math.min(2, a.star - 1));
      if (a.champId === 'DA_Tibbers19' && !a.raged) {
        const annie = this.combatActors.filter((o) => o.team === a.team && o.champId === 'DA_Annie19');
        if (a.hp <= a.maxHp * 0.3 || (annie.length > 0 && annie.every((o) => !o.alive))) {
          a.raged = true;
          a.maxHp += [300, 500, 800][si];
          a.hp += [300, 500, 800][si];
          this.tempBuff(a, 6, 2, 1, true);
          this.bridge?.onVfx({ kind: 'spell', champId: 'fx_rage', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#ff6b3d' });
        }
      }
      if (a.champId === 'DA_DrMundo19' && !a.mundoUp && a.maxHp >= 3000) {
        a.mundoUp = true;
        const bonus = Math.round(a.maxHp * (si >= 2 ? 3 : 0.25));
        a.maxHp += bonus;
        a.hp += bonus;
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_growth', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#7bd88f' });
      }
      if (a.raged && a.champId === 'DA_Olaf19') this.dealRawDamage(a, a.maxHp * 0.22 * dt);
      if (a.champId === 'DA_Kennen19' && !a.hero && Math.floor(this.combatElapsed) > Math.floor(this.combatElapsed - dt)) {
        const near = this.combatActors.filter((f) => f.alive && f.team !== a.team && worldDistance(a.x, a.z, f.x, f.z) <= 2.4);
        for (const f of near) {
          this.bridge?.onVfx({ kind: 'spell', champId: a.champId, fromX: a.x, fromZ: a.z, toX: f.x, toZ: f.z, color: '#8be9ff' });
          this.applyDamage(a, f, this.skillNum(a, [12, 18, 30], si), 'magic', { isSkill: true });
        }
      }
      if (a.champId === 'DA_Shyvana19' && !a.dragon && a.hp / Math.max(1, a.maxHp) <= (a.star >= 3 ? 0.95 : 0.7)) {
        a.dragon = true;
        const bonus = [250, 450, 2000][Math.max(0, Math.min(2, a.star - 1))];
        a.maxHp += bonus;
        a.baseMaxHp += bonus;
        a.hp += bonus;
        a.baseAs *= a.star >= 3 ? 3.5 : 2.5;
        this.refreshActorDerived(a);
        this.bridge?.onVfx({ kind: 'spell', champId: 'fx_dragon', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#66e3ff' });
      }
      if (a.ekkoRewind) {
        // Ekko rewinds 35% of the damage taken over 4 seconds.
        const heal = Math.min(a.ekkoRewind, Math.max(1, a.ekkoRewind * (dt / 4)));
        a.ekkoRewind -= heal;
        a.hp = Math.min(a.maxHp, a.hp + heal);
      }
    }
  }

  private tickHeroForms(dt: number): void {
    for (const a of this.combatActors) {
      if (!a.alive || !a.hero) continue;
      if (this.isMounted(a)) {
        const mount = this.combatActors.find((o) => o.alive && o.team === a.team && o.champId === 'DA_Tibbers19' && !this.isBot(o));
        if (mount) {
          a.x = mount.x;
          a.z = mount.z;
        } else a.untargetableTimer = 0;
      } else if (a.hero === 'Lillia' && Math.floor(this.combatElapsed) > Math.floor(this.combatElapsed - dt)) {
        const power = (12 + 3 * Math.floor(this.combatElapsed)) * (a.ap / 100) * (a.star >= 3 ? 2.2 : a.star === 2 ? 1.5 : 1);
        this.bridge?.onVfx({ kind: 'spell', champId: 'hero_Lillia', part: 'tick', fromX: a.x, fromZ: a.z, toX: a.x, toZ: a.z, color: '#d96bff' });
        for (const f of this.combatActors) {
          if (f.alive && f.team !== a.team && worldDistance(a.x, a.z, f.x, f.z) <= 2.4) this.applyDamage(a, f, power, 'magic', { isSkill: true, dotTick: true });
        }
      } else if (a.hero === 'Renekton' && a.heroWaiting) {
        const allies = this.combatActors.filter((o) => o.alive && o.team === a.team && o.uid !== a.uid);
        const inDanger = allies.find((o) => o.hp <= o.maxHp * 0.6);
        if (!inDanger && allies.length > 0 && this.combatElapsed < 12) continue;
        a.heroWaiting = false;
        a.untargetableTimer = 0;
        a.baseAs *= 1.3;
        const foes = this.combatActors.filter((o) => o.alive && o.team !== a.team);
        const at = inDanger ?? a;
        const threat = foes.sort((x, y) => worldDistance(at.x, at.z, x.x, x.z) - worldDistance(at.x, at.z, y.x, y.z))[0];
        if (!threat) continue;
        this.dashNextTo(a, threat, '#36f0e1');
        for (const f of foes) if (worldDistance(a.x, a.z, f.x, f.z) <= 2.2) this.applyStun(a, f, 1);
      }
    }
  }

  /** Income and delayed rewards that arrive at the start of a round. */
  private applyRoundStartEconomy(entry: RoundScheduleEntry): void {
    const pay = (gold: number, label: string) => {
      this.gold += gold;
      this.showToast(`${label}: +${gold}G`);
    };
    if (this.hasAugment('DA_MoneyMonsoon')) pay(7, '돈벼락');
    if (this.hasAugment('DA_Royalties')) pay(2, '로열티');
    if (entry.round === 1 && (this.hasAugment('DA_MoneyHungry_NotBroken') || this.hasAugment('DA_MoneyHungryPlus'))) pay(7, '스테이지 수입');
    if (entry.type === 'pvp') {
      if (this.hasAugment('DA_Hustler')) pay(3, '사기꾼');
      if (this.hasAugment('DA_LateGameScaling')) {
        const prev = this.level;
        const next = applyXpGain(this.level, this.xp, 2, this.xpDiscount(), this.levelCap());
        this.level = next.level;
        this.xp = next.xp;
        this.handleLevelUp(prev, this.level);
      }
    }
    const rate = this.hasAugment('DA_CapitalGainsII') ? 1.25 : this.hasAugment('DA_CapitalGainsI') ? 1 : 0;
    if (rate && entry.label === '3-3' && this.capitalStored > 0) {
      pay(Math.round(this.capitalStored * rate), '자본 이득');
      this.capitalStored = 0;
    }
    if (this.hasAugment('DA_ChampionAirdrop') && --this.airdrop.roundsLeft <= 0) {
      this.airdrop.delay += 1;
      this.airdrop.count += 1;
      this.airdrop.roundsLeft = this.airdrop.delay;
      this.showToast(`챔피언 공중 보급: ${this.grantChampionOfCost(2, this.airdrop.count).join(', ')}`);
    }
  }

  /** Items promised after a number of fights: player combats, or any combat for Spreading Roots. */
  private settleDelayedItems(pvp: boolean): void {
    for (const d of this.delayedItemGrants) if (pvp || d.anyFight) d.combatsLeft -= 1;
    for (const d of this.delayedItemGrants.filter((g) => g.combatsLeft <= 0)) {
      this.showToast(`${d.label}: ${this.grantNamedItems(d.items).join(', ')}`);
    }
    this.delayedItemGrants = this.delayedItemGrants.filter((g) => g.combatsLeft > 0);
  }

  /** Rewards that depend on how a player combat went. */
  private settleAugmentsAfterCombat(playerWon: boolean, opponentHp: number): void {
    const fielded = this.units.filter((u) => u.location === 'board');
    if (playerWon && this.hasAugment('DA_Kingslayer')) this.gold += opponentHp > this.playerHp ? 6 : 1;
    if (playerWon && this.hasAugment('DA_Choreographer19_DanceParty')) {
      const dancers = fielded.filter((u) => getUnitTraits(u).includes('안무가')).length;
      const survivors = this.combatActors.filter((a) => a.alive && a.team === 'player').length;
      for (let i = 0; i < survivors; i++) if (Math.random() < 0.05 + 0.15 * dancers) this.gold += 1;
    }
    if (this.hasAugment('DA_Slammin') || this.hasAugment('DA_SlamminPlus')) {
      if (!this.itemBench.some((id) => !ITEMS[id]?.isConsumable)) {
        const prev = this.level;
        const next = applyXpGain(this.level, this.xp, 2, this.xpDiscount(), this.levelCap());
        this.level = next.level;
        this.xp = next.xp;
        this.handleLevelUp(prev, this.level);
      }
    }
    if (this.hasAugment('DA_NoScoutNoPivot')) for (const u of fielded) this.growUnit(u.uid, Math.round((CHAMPIONS[u.champId]?.hp ?? 0) * 0.01), 0.01);
    if (this.hasAugment('DA_Cloning')) {
      if (new Set(fielded.map((u) => u.champId)).size < 3) this.gold += 2;
      else this.addUnitToRoster(fielded[Math.floor(Math.random() * fielded.length)].champId);
    }
  }

  private addThresholdProgress(stat: 'attacks' | 'damageTaken' | 'manaSpent', amount: number, by?: SimCombatActor): void {
    if (stat === 'manaSpent' && by?.traits.includes('Ionic Spark') && this.hasAugment('DA_IonicSpark19_OurHeartsAligned')) {
      this.heartsAligned += amount;
      for (; this.heartsAligned >= 650; this.heartsAligned -= 650) {
        for (const a of this.combatActors) {
          if (a.alive && a.team === 'player' && a.traits.includes('Ionic Spark')) this.addShield(a, a, a.maxHp * 0.1, '', 6);
        }
      }
    }
    for (const [id, def] of Object.entries(THRESHOLD_AUGMENTS)) {
      if (def.stat !== stat || !this.hasAugment(id)) continue;
      const before = this.thresholdProgress.get(id) ?? 0;
      this.thresholdProgress.set(id, before + amount);
      if (before < def.goal && before + amount >= def.goal) {
        this.showToast(`증강 목표 달성: ${this.grantNamedItems(def.items).join(', ')}`);
      }
    }
  }

  /** Timed combat effects from augments (player team only). */
  private tickAugmentTimers(dt: number): void {
    this.tickHeroForms(dt);
    this.tickChampionTimers(dt);
    this.tickQuestTimers(dt);
    const crossed = (at: number) => this.combatElapsed >= at && this.combatElapsed - dt < at;
    if (this.combatElapsed <= dt && this.hasAugment('DA_InfinityProtection')) {
      for (const w of this.combatActors.filter((a) => a.team === 'player' && a.items.includes('DA_Artifact_InfinityForce'))) {
        for (const a of this.combatActors) if (a.alive && a.team === 'player' && a.row === w.row) this.addShield(w, a, a.maxHp * 0.15);
      }
    }
    const allies = this.combatActors.filter((a) => a.alive && a.team === 'player');
    const second = this.combatElapsed > 8 && Math.floor(this.combatElapsed) > Math.floor(this.combatElapsed - dt);
    const stun = crossed(8) || crossed(18);
    for (const a of this.combatActors) {
      if (!a.alive) continue;
      if (this.combatElapsed <= dt && this.teamHas(a.team, 'PrecisionandGrace')) this.graceBuff(a);
      if (crossed(12)) {
        if (this.teamHas(a.team, 'DA_CryMeARiver')) a.manaRegen += 2;
        if (this.teamHas(a.team, 'DA_ThatsThatEspresso')) a.baseAs *= 1.18;
      }
      if (second && this.teamHas(a.team, 'DA_BaronsLair')) {
        a.adPct += 0.04;
        a.apPct += 0.04;
      }
      if (stun && this.teamHas(a.team === 'player' ? 'enemy' : 'player', 'DA_ArcaneViktory')) this.applyStun(null, a, 1.5);
    }
    const every = (period: number) => Math.floor(this.combatElapsed / period) > Math.floor((this.combatElapsed - dt) / period);
    if (this.hasAugment('DA_HeartOfSteel') && every(10) && allies.some((a) => a.items.some((i) => i.startsWith('DA_SteadfastHeart')))) {
      this.heartHp += 18;
    }
    if (this.hasAugment('DA_DemonVision19_RockAllNite') && every(2) && allies.some((a) => a.champId === INFERNAL_IDOL_ID)) {
      for (const a of allies) if (a.traits.includes('락')) {
        a.adPct += 0.01;
        a.apPct += 0.01;
      }
    }
    if (this.hasAugment('DA_SpiritOfRedemption') && every(5)) {
      for (const holder of allies.filter((a) => a.items.some((i) => i.startsWith('DA_SpiritVisage')))) {
        for (const a of allies) {
          if (worldDistance(a.x, a.z, holder.x, holder.z) <= 2.2) this.healActor(holder, a, (a.maxHp - a.hp) * 0.08);
        }
      }
    }
    if (this.hasAugment('DA_IonicSpark19_LightUpTheSky') && every(3)) {
      const sparks = allies.filter((a) => a.traits.includes('Ionic Spark'));
      const source = sparks[0] ?? allies[0];
      const foes = this.combatActors.filter((a) => a.alive && a.team === 'enemy').sort((a, b) => b.hp - a.hp).slice(0, 3);
      if (source) for (const foe of foes) this.applyDamage(source, foe, foe.maxHp * (0.05 + 0.01 * sparks.length), 'magic', { isSkill: true, echo: true });
    }
  }

  /** Round-start augment hooks, delayed rewards, and Seraphine's Indie gift. */
  private applyRoundStartAugmentHooks(entry: RoundScheduleEntry): void {
    const has = (id: string): boolean => this.augments.some((a) => a.id === id);
    this.grantSeraphineGift(entry.stage, entry.round);
    this.applyRoundStartEconomy(entry);
    this.applyRoundStartGrowth(entry);
    this.applyRoundStartQuests(entry);
    if (this.units.some((u) => u.champId === 'DA_Malzahar19') && this.malzaharInstruments < 5) {
      this.malzaharInstruments += 1;
      this.showToast(`작곡가: 악기 ${this.malzaharInstruments}/5 (아군 주문력 +${this.malzaharInstruments * 3}%)`);
    }
    for (const d of this.delayedChampGrants) {
      d.roundsLeft -= 1;
      if (d.roundsLeft <= 0) {
        const got = this.grantChampionOfCost(d.cost, d.count);
        this.showToast(`${d.label}: ${got.join(', ')}`);
      }
    }
    this.delayedChampGrants = this.delayedChampGrants.filter((d) => d.roundsLeft > 0);
    if (has('DA_TradeSector') || has('DA_TradeSectorPlus')) this.freeRerolls += 1;
    if (has('DA_CommerceCore')) this.freeRerolls += 3;
    if (has('DA_PatienceIsAVirtue') && !this.purchasedLastRound) this.freeRerolls += 1;
    if (entry.round === 1 && entry.stage >= 2) {
      if (has('DA_Epoch')) {
        const prev = this.level;
        const nx = applyXpGain(this.level, this.xp, 4, this.xpDiscount(), this.levelCap());
        this.level = nx.level;
        this.xp = nx.xp;
        this.handleLevelUp(prev, this.level);
        this.freeRerolls += 3;
      }
      if (has('DA_EpochPlus')) {
        const prev = this.level;
        const nx = applyXpGain(this.level, this.xp, 8, this.xpDiscount(), this.levelCap());
        this.level = nx.level;
        this.xp = nx.xp;
        this.handleLevelUp(prev, this.level);
        this.freeRerolls += 3;
      }
      if (this.boosterBoxPending > 0) {
        this.boosterBoxPending -= 1;
        this.showToast(`부스터 박스: ${this.openPack(this.boosterBoxPending ? 'box1' : 'box2').join(', ')}`);
      }
      if (this.diceStagePending > 0) {
        this.diceStagePending -= 1;
        this.grantDiceReward(3, '예상된 예상 밖의 결과');
      }
    }
    if (has('DA_InvestedPlus') || has('DA_InvestedPlusPlus')) {
      if (this.gold >= 60) this.freeRerolls += Math.min(3, Math.floor(Math.min(this.gold, 80) / 10) - 5);
    }
    if (this.buriedPending > 0) {
      this.buriedPending -= 1;
      this.grantRandomComponents(1);
    }
    if (this.worthTheWaitId) {
      for (let i = 0; i < this.worthTheWaitCopies; i++) this.addUnitToRoster(this.worthTheWaitId);
    }
    for (const [cid, copies] of this.weightTheWorth.entries()) {
      for (let i = 0; i < copies; i++) this.addUnitToRoster(cid);
    }
    if (has('DA_StarOfTheShow') && this.starOfShowChampId && !this.starOfShowGranted && entry.label === '3-1') {
      for (let i = 0; i < 6; i++) this.addUnitToRoster(this.starOfShowChampId);
      this.starOfShowGranted = true;
      this.showToast(`쇼의 주인공: ${CHAMPIONS[this.starOfShowChampId]?.name ?? ''} 복사본 6명`);
    }
    this.runAutoMerges();
  }

  /** Patch 19.2: Star Power is disabled; Double Trouble and Weight the Worth exclude each other. */
  private offerableAugments(): typeof AUGMENTS {
    const has = (id: string) => this.augments.some((a) => a.id === id);
    return AUGMENTS.filter(
      (a) =>
        a.id !== 'DA_KDA19_StarPower' &&
        !(a.id === 'DA_18_WeightTheWorth' && has('DA_DoubleTrouble')) &&
        !(a.id === 'DA_DoubleTrouble' && has('DA_18_WeightTheWorth')),
    );
  }

  private rollAugmentChoices(excludeCurrent = false): void {
    const owned = new Set(this.augments.map((a) => a.id));
    if (excludeCurrent) for (const a of this.augmentChoices) owned.add(a.id);
    const tier = this.currentAugmentTier();
    this.augmentTiers[this.getAugmentRoundOrdinal()] ??= tier;
    let pool = this.offerableAugments().filter((a) => a.tier === tier && !owned.has(a.id));
    if (pool.length === 0) pool = this.offerableAugments().filter((a) => !owned.has(a.id));
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    this.augmentChoices = shuffled.slice(0, 3);
    this.augmentSeenIds.clear();
    for (const a of this.augmentChoices) this.augmentSeenIds.add(a.id);
    this.augmentSlotRerolls = this.augmentChoices.map(() => 1);
  }

  public rerollAugmentChoices(slotIndex?: number): void {
    if (this.phase !== 'augment') return;
    if (typeof slotIndex === 'number' && slotIndex >= 0 && slotIndex < this.augmentChoices.length) {
      if ((this.augmentSlotRerolls[slotIndex] ?? 0) <= 0) return;
      const tier = this.augmentChoices[slotIndex]?.tier ?? this.currentAugmentTier();
      const blocked = new Set([
        ...this.augments.map((a) => a.id),
        ...this.augmentChoices.map((a) => a.id),
        ...this.augmentSeenIds,
      ]);
      let pool = this.offerableAugments().filter((a) => a.tier === tier && !blocked.has(a.id));
      if (pool.length === 0) {
        const shown = new Set([...this.augments.map((a) => a.id), ...this.augmentChoices.map((a) => a.id)]);
        pool = this.offerableAugments().filter((a) => a.tier === tier && !shown.has(a.id));
      }
      if (pool.length === 0) {
        const shown = new Set([...this.augments.map((a) => a.id), ...this.augmentChoices.map((a) => a.id)]);
        pool = this.offerableAugments().filter((a) => !shown.has(a.id));
      }
      if (pool.length === 0) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.augmentSlotRerolls[slotIndex] -= 1;
      const nextChoices = [...this.augmentChoices];
      nextChoices[slotIndex] = pick;
      this.augmentChoices = nextChoices;
      this.augmentSeenIds.add(pick.id);
      audio.reroll();
      this.pushSceneAll();
      this.emitHud(true);
      return;
    }

    if (this.augmentRerolls <= 0) return;
    this.augmentRerolls -= 1;
    this.rollAugmentChoices(true);
    audio.reroll();
    this.pushSceneAll();
    this.emitHud(true);
  }

  // Deterministic opponent pairing for multiplayer rooms: every client pairs the same participants.
  private pickOpponent(): PlayerSummary | null {
    const participants = this.players
      .filter((p) => p.isHuman || !p.eliminated)
      .sort((a, b) => a.id.localeCompare(b.id));
    if (!this.mpRoomCode) {
      const living = participants.filter((p) => !p.isHuman);
      if (living.length === 0) return null;
      return living[Math.floor(Math.random() * living.length)];
    }
    if (participants.length < 2) return null;
    const rng = mulberry32(hashSeed(`${this.mpRoomCode}:pair:${this.scheduleIndex}`));
    const arr = [...participants];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const myIdx = arr.findIndex((p) => p.isHuman);
    if (myIdx === -1) return null;
    const oppIdx = myIdx % 2 === 0 ? myIdx + 1 : myIdx - 1;
    return arr[oppIdx] ?? null;
  }

  private advanceToNextRound(_fromCarousel: boolean): void {
    // A new round brings the view home.
    if (this.scoutingId) this.stageBridge?.onSyncOrbs(this.lootOrbs);
    this.unwatchSideFights();
    this.sideFights = [];
    this.scoutingId = null;
    // Orbs nobody has picked up stay where they are.
    this.lootOrbs = this.lootOrbs.filter((o) => !o.collected);
    // Flush merges that were deferred during combat (TFT merges only during planning).
    if (this.pendingAutoMerge) {
      this.pendingAutoMerge = false;
      this.runAutoMerges(true);
    }

    // When the final scheduled round ends, keep playing sudden-death Stage 7 PvP until only one player remains.
    if (this.scheduleIndex >= ROUND_SCHEDULE.length - 1) {
      const aliveOthers = this.players.filter((p) => !p.isHuman && !p.eliminated);
      if (this.playerHp <= 0 || aliveOthers.length === 0) {
        this.triggerGameOver(aliveOthers.length === 0 && this.playerHp > 0);
        return;
      }
      const stage7PvpIdx = ROUND_SCHEDULE.findIndex((r) => r.stage === 7 && r.round === 1 && r.type === 'pvp');
      this.scheduleIndex = stage7PvpIdx >= 0 ? stage7PvpIdx : Math.max(0, ROUND_SCHEDULE.length - 2);
      this.showToast('서든 데스: 최후의 1인이 남을 때까지 전투가 계속됩니다!');
    } else {
      this.scheduleIndex = Math.min(ROUND_SCHEDULE.length - 1, this.scheduleIndex + 1);
    }
    const entry = ROUND_SCHEDULE[this.scheduleIndex];
    // Treat round-start grants as planning: units granted by hooks/encounters merge immediately.
    this.phase = 'planning';
    this.purchasedLastRound = this.purchasedThisRound;
    this.purchasedThisRound = false;
    this.shopRerolledThisRound = false;
    this.applyEncounterRoundStart(entry);
    this.applyRoundStartAugmentHooks(entry);
    this.applyPandoraItems();

    if (entry.type === 'carousel') {
      // Carousel rounds give no base income, no interest and no XP - only the shared draft.
      if (!this.mpRoomCode) this.carouselOffers = this.generateCarouselOffers();
      this.carouselPicked = false;
      this.carouselElapsed = 0;
      this.carouselRunTargetId = null;
      this.carouselBotPicked.clear();
      this.pendingCarouselOfferId = null;
      this.bridge?.onCarouselRunTarget(null);
      this.setFightMarks(null);
      this.phase = 'carousel';
      this.timerSec = entry.durationSec;
      this.timerTotalSec = entry.durationSec;
      this.showBanner('공동 선택', undefined, 'teal', 2.2);

      this.syncHumanSummary();
      this.pushSceneAll();
      this.emitHud(true);
      return;
    }

    // Real TFT passive round economy income (1-2: 2G, 1-3: 2G, 1-4: 3G, 2-1: 4G, 2-2+: 5G) + interest + streak.
    this.setFightMarks(entry.type === 'pvp' ? 'maybe' : null);
    const baseGold = getBaseRoundIncome(entry.label);
    const interest = this.hasAugment('DA_Hustler') ? 0 : calcInterest(this.gold, this.maxInterest());
    if (this.hasAugment('DA_InvestmentStrategyI')) this.investHp += interest * 8;
    if (this.hasAugment('DA_InvestmentStrategy')) this.investHp += interest * 10;
    if (this.hasAugment('DA_CapitalGainsI') || this.hasAugment('DA_CapitalGainsII')) this.capitalStored += interest;
    const streakGold = calcStreakBonus(this.streak);
    const income = baseGold + interest + streakGold;
    this.gold += income;

    // +2 XP every round from 1-3 on: the live client shows level 1 in 1-2, 2 in 1-3 and 3 in 1-4.
    const prevLvl = this.level;
    const next = applyXpGain(this.level, this.xp, entry.label === '1-2' ? 0 : 2, this.xpDiscount(), this.levelCap());
    this.level = next.level;
    this.xp = next.xp;
    if (this.level > prevLvl) this.handleLevelUp(prevLvl, this.level);

    if (!this.shopLocked) {
      this.rollShopSlots();
    } else {
      // Real TFT shop lock holds for one round then auto-unlocks
      this.shopLocked = false;
    }

    const incomeNote =
      interest > 0 || streakGold > 0
        ? `+${income}G (기본 ${baseGold} · 이자 ${interest} · 연승/연패 ${streakGold})`
        : `+${income}G`;
    if (this.roundResult) this.roundResult.goldGained = (this.roundResult.goldGained ?? 0) + income;
    this.showToast(`${entry.label} 수입: ${incomeNote}`);

    // Prepare next opponent
    if (entry.type === 'pve') {
      const pve = this.buildPvEBoard(entry.label);
      const crabs = !!this.encounter?.scuttleParty;
      this.currentEnemyName = crabs ? '바위 게 무리' : pve.name;
      this.currentEnemyId = 'pve';
      this.currentEnemyUnits = crabs ? pve.units.map((u) => ({ ...u, champId: `crab_${u.champId}` })) : pve.units;
    } else {
      const opp = this.pickOpponent();
      if (opp) {
        this.currentEnemyName = opp.name;
        this.currentEnemyId = opp.id;
        if (this.mpHumanIds.has(opp.id) && opp.boardUnits.length > 0) {
          // Mirror a human opponent's live board (player rows 4..7) onto the top half.
          this.currentEnemyUnits = opp.boardUnits.map((u, idx) => ({
            ...u,
            uid: `opp_${opp.id}_${idx}`,
            col: 6 - Math.max(0, Math.min(6, u.col)),
            row: Math.max(0, Math.min(3, 7 - u.row)),
            items: [...u.items],
          }));
        } else if (this.mpHumanIds.has(opp.id)) {
          // Human opponent has not deployed any units yet.
          this.currentEnemyUnits = [];
        } else if (opp.boardUnits.length > 0) {
          // AI boards are already generated in enemy rows 0..3 and stay consistent with the leaderboard.
          this.currentEnemyUnits = opp.boardUnits.map((u, idx) => ({
            ...u,
            uid: `opp_${opp.id}_${idx}`,
            items: [...u.items],
          }));
        } else {
          const oppRng = this.mpRoomCode
            ? mulberry32(hashSeed(`${this.mpRoomCode}:opp:${this.scheduleIndex}:${opp.id}`))
            : Math.random;
          this.currentEnemyUnits = generateAiBoard(entry.stage, oppRng, opp.level);
        }
      } else {
        // No other participant: mirror the player's own board as a shadow opponent.
        this.currentEnemyName = `${this.playerName}의 그림자`;
        this.currentEnemyId = 'shadow';
        const own = this.units.filter((u) => u.location === 'board');
        this.currentEnemyUnits = own.length > 0
          ? own.map((u, idx) => ({
              ...u,
              uid: `shadow_${idx}`,
              col: 6 - Math.max(0, Math.min(6, u.col)),
              row: Math.max(0, Math.min(3, 7 - u.row)),
              items: [...u.items],
            }))
          : generateAiBoard(entry.stage, Math.random, this.level);
      }
    }

    // Check if an Augment modal precedes this round
    if (entry.augmentBefore) {
      this.rollAugmentChoices();
      this.timerSec = entry.durationSec;
      this.timerTotalSec = entry.durationSec;
      if (this.augmentChoices.length > 0) {
        this.phase = 'augment';
      } else {
        this.phase = 'planning';
        this.showToast('선택 가능한 증강이 없어 준비 단계로 넘어갑니다.');
      }
      this.pushSceneAll();
      this.emitHud(true);
      return;
    }

    this.phase = 'planning';
    this.timerSec = entry.durationSec;
    this.timerTotalSec = entry.durationSec;
    this.showBanner('준비', undefined, 'teal', 1.8);
    this.syncHumanSummary();
    this.pushSceneAll();
    this.emitHud(true);
  }

  private triggerGameOver(victory: boolean): void {
    this.unwatchSideFights();
    this.sideFights = [];
    this.scoutingId = null;
    const aliveHigher = this.players.filter(
      (p) => !p.isHuman && !p.eliminated && p.hp > this.playerHp,
    ).length;
    const placement = victory ? 1 : Math.min(8, Math.max(1, aliveHigher + 1));
    const top4 = placement <= 4;
    let prevBest = 8;
    if (typeof localStorage !== 'undefined') {
      prevBest = Number(localStorage.getItem('tft_best_place') || '8');
      const bestPlacement = Math.min(prevBest, placement);
      localStorage.setItem('tft_best_place', String(bestPlacement));
    }
    const bestPlacement = Math.min(prevBest, placement);

    this.noteFallen();
    // Final standings: alive bots by HP, human at its placement, then eliminated bots.
    const human = this.players.find((p) => p.isHuman);
    const others = this.players.filter((p) => !p.isHuman);
    const aliveBots = others.filter((p) => !p.eliminated && p.hp > 0).sort((a, b) => b.hp - a.hp);
    const deadBots = others.filter((p) => p.eliminated || p.hp <= 0).sort((a, b) => (b.outAt ?? 0) - (a.outAt ?? 0) || a.id.localeCompare(b.id));
    const total = Math.max(8, this.players.length);
    const standings: import('./types').StandingEntry[] = [];
    let ai = 0;
    let di = 0;
    for (let rank = 1; rank <= total; rank++) {
      if (rank === placement && human) {
        standings.push({
          id: human.id,
          name: this.playerName || human.name,
          hp: this.playerHp,
          placement: rank,
          isHuman: true,
          eliminated: this.playerHp <= 0,
          level: this.level,
          units: this.standingUnits(this.units),
        });
        continue;
      }
      const p = ai < aliveBots.length ? aliveBots[ai++] : deadBots[di++];
      if (!p) continue;
      standings.push({
        id: p.id,
        name: p.name,
        hp: p.hp,
        placement: rank,
        isHuman: false,
        eliminated: p.eliminated || p.hp <= 0,
        level: p.level,
        units: this.standingUnits(p.lastBoard ?? p.boardUnits),
      });
    }
    this.finalStandings = standings;
    this.top4Reached = this.top4Reached || top4;

    this.endGame = {
      victory,
      top4,
      placement,
      stageLabel: ROUND_SCHEDULE[this.scheduleIndex]?.label ?? '1-1',
      roundsWon: this.roundsWon,
      roundsPlayed: this.roundsPlayed,
      bestPlacement,
      finalUnits: this.units.filter((u) => u.location === 'board').length,
      threeStarCount: this.units.filter((u) => u.star >= 3).length,
      seconds: Math.round(this.matchClock),
    };
    this.screen = 'gameover';
    // Whoever goes out leaves an empty arena behind.
    if (!victory) this.bridge?.onSyncPlanning([], []);
    this.syncBodyState();
    this.emitHud(true);
  }

  private syncHumanSummary(): void {
    this.updateBands();
    this.updateSeraphineForm();
    const human = this.players.find((p) => p.isHuman);
    if (!human) return;
    human.hp = this.playerHp;
    human.level = this.level;
    human.gold = this.gold;
    human.streak = this.streak;
    human.boardUnits = this.units.filter((u) => u.location === 'board');
    // Keep live quest counters (K/DA star total) in sync whenever the roster changes.
    this.updateQuestProgress();
    this.pushMpState();
  }

  private pushScenePlanning(): void {
    // Never reset the scene to planning while a fight is being simulated: only the bench may change.
    if (this.isFighting()) {
      this.bridge?.onSyncBench?.(this.units.filter((u) => u.location === 'bench'), this.enemyBench());
      return;
    }
    const board = this.units.filter((u) => u.location === 'board');
    this.combatPlayerTraits = computeActiveTraits(board);
    // Monsters wait on the board from 1-3 on; everyone else only comes through the portal as the fight begins.
    const entry = ROUND_SCHEDULE[this.scheduleIndex];
    const waiting = entry?.type === 'pve' && entry.label !== '1-2' ? this.currentEnemyUnits : [];
    this.combatEnemyTraits = computeActiveTraits(waiting);
    this.placeInstruments('player', board);
    this.placeInstruments('enemy', waiting);
    this.bridge?.onSyncPlanning([...this.units, ...this.instrumentUnits('player')], [...waiting, ...this.instrumentUnits('enemy')]);
    this.pushBoardStage();
  }

  /** The floor of the board: unit count while planning, and what Beach Pop, Ionic Spark and K/DA build on it. */
  private pushBoardStage(): void {
    if (!this.bridge?.onBoardStage) return;
    const fighting = this.isFighting();
    const board = this.units.filter((u) => u.location === 'board');
    const shown = this.screen === 'playing' && this.phase !== 'carousel';
    if (!fighting) {
      this.combatPlayerTraits = computeActiveTraits(board);
      this.placeInstruments('player', board);
    }
    const count = (id: string): number => this.combatPlayerTraits.find((t) => t.id === id)?.count ?? 0;
    const spots = fighting ? [...this.instruments.player, ...this.instruments.enemy] : this.instruments.player;
    const beach: HexCoord[] = [];
    if (shown && spots.length > 0) {
      for (let row = 0; row < BOARD_ROWS; row++) {
        for (let col = 0; col < BOARD_COLS; col++) {
          if (spots.some((s) => s.row >= 4 === row >= 4 && hexDistance(s, { col, row }) === 1)) beach.push({ col, row });
        }
      }
    }
    const sparks = count('Ionic Spark');
    const pentas = this.phase === 'combat' && this.isPrismatic('player', '펜타킬', 7)
      ? this.combatActors.filter((a) => a.alive && a.team === 'player' && a.traits.includes('펜타킬')) : [];
    const enemyStars = this.combatEnemyTraits.find((t) => t.id === 'K/DA')?.count ?? 0;
    this.bridge.onBoardStage({
      count: shown && this.phase === 'planning' ? { fielded: countTeamSlots(board), cap: this.boardCap() } : null,
      beach,
      spark: { player: shown && sparks >= 3, enemy: shown && fighting && this.traitCount('enemy', 'Ionic Spark') >= 3 },
      fansign: shown && !fighting && sparks >= 7 && this.quests.some((q) => !q.done && q.trait === 'Ionic Spark') ? FANSIGN_HEX : null,
      mosh: pentas.length > 0 ? { x: pentas.reduce((n, a) => n + a.x, 0) / pentas.length, z: pentas.reduce((n, a) => n + a.z, 0) / pentas.length } : null,
      gold: this.phase === 'combat' && this.record.side === 'B' && this.isPrismatic('player', 'True Damage', 5),
      beast: shown && this.bands.beast,
      paint: this.phase === 'combat' ? [...this.paintedHexes].map((k) => ({ col: Number(k.split(',')[0]), row: Number(k.split(',')[1]) })) : [],
      kda: this.phase === 'combat' && Math.max(count('K/DA'), enemyStars) >= 15,
    });
  }

  private pushSceneAll(): void {
    this.bridge?.onPhaseChange(this.phase, this.screen === 'title');
    this.bridge?.onSyncCarousel(this.carouselOffers);
    this.bridge?.onSyncOrbs(this.lootOrbs);
    this.pushScenePlanning();
    this.bridge?.onSelection(this.selectedUnitUid, this.selectedItemIndex !== null);
  }

  private showBanner(text: string, sub: string | undefined, tone: 'gold' | 'teal' | 'crimson', duration: number): void {
    this.roundBanner = { text, sub, tone };
    this.bannerTimer = duration;
    this.hudDirty = true;
  }

  private showToast(msg: string): void {
    this.toast = msg;
    this.toastTimer = 2.4;
    this.hudDirty = true;
  }

  public getSnapshot(): GameHudSnapshot {
    const cur = ROUND_SCHEDULE[this.scheduleIndex] ?? ROUND_SCHEDULE[0];
    const stageEntries = ROUND_SCHEDULE.filter((r) => r.stage === cur.stage);
    const boardUnits = this.units.filter((u) => u.location === 'board');
    const scoutingTargetPreview = this.scoutingId ? this.players.find((p) => p.id === this.scoutingId) : null;
    const activeTraits = computeActiveTraits(scoutingTargetPreview ? scoutingTargetPreview.boardUnits : boardUnits);

    const ownedCounts: Record<string, number> = {};
    const itemHolders: Record<ItemId, string[]> = {};
    for (const u of this.units) {
      for (const id of new Set(u.items)) (itemHolders[id] ??= []).push(u.champId);
      ownedCounts[u.champId] = (ownedCounts[u.champId] ?? 0) + (u.star === 1 ? 1 : u.star === 2 ? 3 : u.star === 3 ? 9 : 27);
    }

    let selectedUnit: GameHudSnapshot['selectedUnit'] = null;
    if (this.selectedUnitUid) {
      // In combat show the live actor (current HP/shield, live AD/AP/AS, item stacks).
      const actor = this.phase === 'combat' ? this.combatActors.find((a) => a.uid === this.selectedUnitUid) : null;
      if (actor) {
        const def = CHAMPIONS[actor.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
        const starIdx = Math.max(0, Math.min(2, actor.star - 1));
        const liveDur = actor.durability + actor.juggExtra * (1 - actor.hp / Math.max(1, actor.maxHp));
        selectedUnit = {
          uid: actor.uid,
          champId: actor.champId,
          name: def.name,
          title: def.title,
          star: actor.star,
          cost: def.cost,
          sellValue: 0,
          hp: actor.maxHp,
          ad: actor.ad,
          ap: actor.ap,
          armor: actor.armor,
          mr: actor.mr,
          as: actor.attackSpeed,
          range: def.range,
          mana: Math.floor(actor.mana),
          maxMana: actor.maxMana,
          critChance: Math.round(actor.critChance * 100),
          critDamage: Math.round(actor.critMultiplier * 100),
          baseHp: actor.baseMaxHp,
          baseAd: actor.baseAd,
          baseAp: 100,
          baseArmor: actor.baseArmor,
          baseMr: actor.baseMr,
          baseAs: actor.baseAs,
          baseCritChance: 25,
          spellName: def.spellName,
          spellDesc: def.spellDesc,
          spellIconUrl: def.spellIconUrl,
          biased: Boolean(actor.bias),
          dynamicStacks: this.getActorStacks(actor),
          lifesteal: Math.round(actor.lifesteal * 100),
          durability: Math.round(liveDur * 100),
          dmgAmp: Math.round(actor.dmgAmp * 100),
          manaRegen: actor.manaRegen,
          inCombat: true,
          hpNow: Math.max(0, Math.ceil(actor.hp)),
          shield: Math.round(actor.shield),
          isEnemy: actor.team === 'enemy',
          items: actor.items,
          traits: actor.traits,
          location: 'board',
        };
      } else {
        const u = this.units.find((x) => x.uid === this.selectedUnitUid);
        if (u) {
          const def = CHAMPIONS[u.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
          const starIdx = Math.max(0, Math.min(2, u.star - 1));
          const st = computeUnitStats(u, activeTraits, this.augments, {
            playerLevel: this.level,
            playerHp: this.playerHp,
            boardUnits,
            unitSide: 'player',
            pvpCombats: this.pvpCombatsPlayed,
            malzaharInstruments: this.malzaharInstruments,
            heartsteelBonus: this.heartsteelBonus(u, boardUnits),
          });
          // Star-scaled base stats without items / traits / augments (for the base-vs-bonus tooltip).
          const baseSt = computeUnitStats({ ...u, items: [] }, [], [], { playerLevel: this.level, playerHp: this.playerHp, boardUnits, unitSide: 'player', pvpCombats: this.pvpCombatsPlayed });
          const pendingStacks: Array<{ label: string; value: string }> = [];
          if (u.items.includes('DA_GuinsoosRageblade')) pendingStacks.push({ label: '격노검 공격속도', value: '전투 중 공격마다 +7% (최대 25중첩)' });
          if (u.items.includes('DA_ArchangelsStaff')) pendingStacks.push({ label: '대천사 주문력', value: '전투 중 5초마다 +20%' });
          if (u.items.includes('DA_KrakensFury')) pendingStacks.push({ label: '크라켄 공격력', value: '공격마다 +3.5% (최대 15중첩)' });
          if (u.items.includes('DA_TitansResolve')) pendingStacks.push({ label: '거인 결의', value: '공격/피격마다 +2% (최대 25중첩)' });
          if (u.items.includes('DA_StrikersFlail')) pendingStacks.push({ label: '타격대의 철퇴', value: '치명타마다 +5% 피해증폭 (최대 4중첩)' });
          if (u.items.includes('DA_Quicksilver')) pendingStacks.push({ label: '수은', value: '18초 제어 면역 · 매초 +3% 공속' });
          selectedUnit = {
            uid: u.uid,
            champId: u.champId,
            name: def.name,
            title: def.title,
            star: u.star,
            cost: def.cost,
            sellValue: getUnitSellValue(u),
            hp: st.maxHp,
            ad: st.ad,
            ap: st.ap,
            armor: st.armor,
            mr: st.mr,
            as: st.attackSpeed,
            range: st.range,
            mana: st.startMana,
            maxMana: st.maxMana,
            critChance: Math.round(st.critChance * 100),
            critDamage: Math.round(st.critMultiplier * 100),
            baseHp: baseSt.maxHp,
            baseAd: baseSt.ad,
            baseAp: baseSt.ap,
            baseArmor: baseSt.armor,
            baseMr: baseSt.mr,
            baseAs: baseSt.attackSpeed,
            baseCritChance: Math.round(baseSt.critChance * 100),
            spellName: def.spellName,
            spellDesc: def.spellDesc,
            spellIconUrl: def.spellIconUrl,
            biased: u.location === 'board' && this.activeBiases(boardUnits).includes(u.champId),
            dynamicStacks: pendingStacks,
            lifesteal: Math.round(st.lifesteal * 100),
            durability: Math.round(st.durability * 100),
            dmgAmp: Math.round(st.dmgAmp * 100),
            manaRegen: st.manaRegen,
            inCombat: false,
            isEnemy: false,
            items: u.items,
            traits: getUnitTraits(u),
            location: u.location,
            lockedUntil: u.lockedUntil,
          };
        }
      }
    }

    const sortedPlayers = [...this.players].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      return a.isHuman ? -1 : 1;
    });
    const provisionalStandings: import('./types').StandingEntry[] = sortedPlayers.map((p, idx) => ({
      id: p.id,
      name: p.name,
      hp: p.hp,
      placement: idx + 1,
      isHuman: p.isHuman,
      eliminated: p.eliminated,
      level: p.level,
      units: [],
    }));
    const standings = this.endGame && this.finalStandings.length > 0 ? this.finalStandings : provisionalStandings;
    const scoutingTarget = this.scoutingId ? this.players.find((p) => p.id === this.scoutingId) : null;
    const ownActiveTraitCount = computeActiveTraits(boardUnits).filter((t) => t.tier > 0).length;
    const ctx = this.unlockContext();
    const unlockQuests: GameHudSnapshot['unlockQuests'] = UNLOCKS.filter((def) => CHAMPIONS[def.champId])
      .map((def) => {
        const [current, goal] = def.progress(ctx);
        const done = this.unlockedSet19Champs.has(def.champId);
        return {
          ratio: done ? 2 : current / goal,
          quest: {
            champId: def.champId,
            name: CHAMPIONS[def.champId].name,
            condition: def.condition,
            progress: goal === 1 ? '미달성' : `${Math.min(goal, current).toLocaleString()}/${goal.toLocaleString()}`,
            done,
          },
        };
      })
      .sort((a, b) => b.ratio - a.ratio)
      .map((e) => e.quest);

    return {
      screen: this.screen,
      phase: this.phase,
      liveDamage: this.collectChampionDamage(),
      lastFight: this.lastFight,
      playerName: this.playerName,
      standings,
      top4Reached: this.top4Reached,
      setLabel: SET_LABEL,
      stageLabel: cur.label,
      stageIndex: this.scheduleIndex,
      scheduleInStage: stageEntries.map((r) => ({
        label: r.label,
        type: r.type,
        augment: !!r.augmentBefore,
        lost: this.lostRounds.has(r.label),
        current: r.label === cur.label,
        done: ROUND_SCHEDULE.indexOf(r) < this.scheduleIndex,
      })),
      timerSec: this.timerSec,
      timerTotalSec: this.timerTotalSec,
      overtime: this.overtime,
      gold: this.gold,
      interest: calcInterest(this.gold, this.maxInterest()),
      incomePreview: {
        base: getBaseRoundIncome(
          ROUND_SCHEDULE[Math.min(ROUND_SCHEDULE.length - 1, this.scheduleIndex + 1)]?.label ?? '2-2',
        ),
        interest: calcInterest(this.gold, this.maxInterest()),
        streak: calcStreakBonus(this.streak),
      },
      liveStartedAt: this.liveStartedAt,
      isLiveRoom: this.isLiveRoom,
      streak: this.streak,
      level: this.level,
      xp: this.xp,
      levelCap: this.levelCap(),
      xpNeeded: this.level >= 10 ? 999 : Math.max(1, (XP_TO_NEXT[this.level] ?? 999) - this.xpDiscount()),
      boardCount: countTeamSlots(boardUnits),
      boardCap: this.boardCap(),
      benchCount: this.units.filter((u) => u.location === 'bench').length,
      shopOdds: getShopOddsForLevel(this.level),
      shopLocked: this.shopLocked,
      freeRerolls: this.freeRerolls,
      shop: this.shop,
      ownedCounts,
      itemHolders,
      anvilLeft: Math.ceil(this.anvilLeft),
      activeTraits,
      itemBench: [...this.itemBench],
      anvilChoice: this.phase === 'carousel' ? null : this.quest.anvils[0] ?? null,
      benchUnits: this.units.filter((u) => u.location === 'bench'),
      managerHexes: this.hasManagerHexes(),
      selectedItemIndex: this.selectedItemIndex,
      selectedUnitUid: this.selectedUnitUid,
      selectedUnit,
      enemyAugments: (this.phase === 'combat' || this.phase === 'resolution') && cur.type === 'pvp' ? [...this.enemyAugments] : [],
      augments: this.scoutingId ? this.botAugments(this.scoutingId) : [...this.augments],
      augmentChoices: [...this.augmentChoices],
      augmentRerolls: this.augmentRerolls,
      augmentSlotRerolls: [...this.augmentSlotRerolls],
      unlockQuests,
      carouselOffers: [...this.carouselOffers],
      players: sortedPlayers,
      fightMarks: { ...this.fightMarks },
      carouselOrder: this.phase === 'carousel' ? this.getCarouselReleaseOrder().map((p) => p.id) : [],
      upgradeNotices: this.upgradeNotices.filter((n) => n.in <= 0).map(({ playerId, champId, star, wins, unlock }) => ({ playerId, champId, star, wins, unlock })),
      arenaTheme: this.away && (this.phase === 'combat' || this.phase === 'resolution') ? 1 + (hashSeed(this.currentEnemyId) % 4) : 0,
      scoutingId: this.scoutingId,
      scoutingName: scoutingTarget?.name ?? null,
      lootOrbCount: this.lootOrbs.filter((o) => !o.collected).length,
      roundBanner: this.roundBanner,
      cameraLabel: this.getCameraLabel(),
      muted: this.muted,
      highQuality: this.highQuality,
      endGame: this.endGame,
      toast: this.toast,
      roomCode: this.mpRoomCode,
      roomName: this.mpRoomName,
      roomHumanCount: this.mpRoomCode ? this.mpHumanIds.size : 0,
      currentOpponentName: this.currentEnemyName,
      isPveRound: cur.type === 'pve',
      roundResult: this.roundResult,
      aiFill: this.aiFill || !this.mpRoomCode,
      record: (this.phase === 'combat' ? this.combatPlayerTraits : computeActiveTraits(this.units.filter((u) => u.location === 'board'))).some((t) => t.id === 'True Damage' && t.count >= 3)
        ? {
            side: this.record.side,
            bling: this.record.bling,
            offer: this.record.offer,
            nextTier: BLING_TIERS.find((t) => t.at > this.record.bling)?.at ?? null,
            combatsLeft: 4 - this.record.combats,
          }
        : null,
      quests: this.quests.map((q) => ({
        id: q.id,
        augmentName: q.augmentName,
        traitName: q.traitName,
        desc: q.desc,
        progress: Math.round(q.progress),
        goal: q.goal,
        unit: q.unit,
        done: q.done,
        parts: q.trait === 'HEARTSTEEL'
          ? ([['물리 피해 입히기', 'physical'], ['마법 피해량 달성', 'magic'], ['피해 감소량 달성', 'mitigated'], ['체력 회복', 'healed']] as const).map(([label, k]) => ({
              label,
              now: Math.min(HEARTSTEEL_QUEST[k], Math.round(this.bands.heartsteel[k])),
              goal: HEARTSTEEL_QUEST[k],
            }))
          : undefined,
      })),
      carouselReleaseIn: this.getCarouselReleaseRemaining(),
      carouselOrderText: (() => {
        const info = this.getCarouselOrderInfo();
        if (!info) return null;
        return `체력이 낮은 순서 ${info.position}/${info.total} · ${info.position === 1 ? '선출' : `${Math.ceil(this.getCarouselReleaseRemaining())}초 후 출전`}`;
      })(),
      encounter: this.encounter
        ? { id: this.encounter.id, presenter: this.encounter.presenter, name: this.encounter.name, desc: this.encounter.desc }
        : null,
    };
  }

  private combatStats(uid: string) {
    let row = this.combatStatsByUid.get(uid);
    if (!row) this.combatStatsByUid.set(uid, (row = { physical: 0, magic: 0, true: 0, taken: 0, healed: 0 }));
    return row;
  }

  /** Both teams' damage dealt, taken and healed this combat, sorted by damage dealt. */
  private collectChampionDamage(): ChampionDamageEntry[] {
    const out: ChampionDamageEntry[] = [];
    for (const [uid, stats] of this.combatStatsByUid) {
      const actor = this.combatActors.find((a) => a.uid === uid);
      // The board is cleared before the next fight; the last rows stay readable until then.
      if (actor) {
        stats.row = {
          uid,
          champId: actor.champId,
          name: CHAMPIONS[actor.champId]?.name ?? actor.champId,
          star: actor.star,
          team: actor.team,
          damage: Math.round(stats.physical + stats.magic + stats.true),
          physical: Math.round(stats.physical),
          magic: Math.round(stats.magic),
          trueDamage: Math.round(stats.true),
          taken: Math.round(stats.taken),
          healed: Math.round(stats.healed),
        };
      }
      if (stats.row && (stats.row.damage > 0 || stats.row.taken > 0 || stats.row.healed > 0)) out.push(stats.row);
    }
    return out.sort((x, y) => y.damage - x.damage);
  }

  private emitHud(force: boolean): void {
    if (!force && !this.hudDirty) return;
    this.hudDirty = false;
    this.lastHudEmit = performance.now();
    this.onHudUpdate(this.getSnapshot());
  }
}
