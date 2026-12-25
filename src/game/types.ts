export type AppScreen = 'title' | 'playing' | 'paused' | 'gameover';

export type RoundPhase = 'carousel' | 'planning' | 'combat' | 'augment' | 'resolution';

export type TraitId = string;

export type Archetype =
  | 'knight'
  | 'mage'
  | 'archer'
  | 'assassin'
  | 'paladin'
  | 'beast'
  | 'golem'
  | 'minion';

export type SpellKind =
  | 'shield_slam'
  | 'arrow_volley'
  | 'shadow_strike'
  | 'arcane_nova'
  | 'fire_pillar'
  | 'heal_bloom'
  | 'sun_spear'
  | 'meteor_crash';

export interface TraitDef {
  id: TraitId;
  apiName: string;
  name: string;
  shortDesc: string;
  iconUrl?: string;
  color: string;
  breakpoints: number[];
  breakpointStyles: Array<1 | 2 | 3 | 4>;
  bonuses: string[];
}

export interface ChampionPalette {
  primary: string;
  secondary: string;
  accent: string;
  skin: string;
  weapon: string;
  glow: string;
}

export type ChampionRole = 'tank' | 'fighter' | 'reaper' | 'carry' | 'caster' | 'specialist';

export interface ChampionDef {
  /** Combat role: decides mana generation and the role passive. */
  role?: ChampionRole;
  /** How long the ability's own shield lasts. */
  abilityShieldSec?: number;
  roleDamage?: 'ad' | 'ap' | 'hybrid';
  id: string;
  apiName: string;
  name: string;
  title: string;
  cost: number; // 1, 2, 3, 4, 5, or 7
  traits: TraitId[];
  archetype: Archetype;
  portraitUrl?: string;
  fallbackPortraitUrl?: string;
  shopSplashUrl?: string;
  palette: ChampionPalette;
  hp: number;
  hpByStar?: [number, number, number];
  ad: number;
  adByStar?: [number, number, number];
  ap: number;
  armor: number;
  mr: number;
  attackSpeed: number;
  range: number; // hex distance: 1 = melee, 2-5 = ranged
  maxMana: number;
  startMana: number;
  critChance: number;
  critMultiplier?: number;
  spellName: string;
  spellDesc: string;
  spellIconUrl?: string;
  spellKind: SpellKind;
  rawAbilityArchetype?: 'AOE_BLAST' | 'ALLY_HEAL' | 'SINGLE_NUKE' | 'DASH_STRIKE' | 'SUMMON' | 'LINE_SKILLSHOT' | 'SELF_SHIELD_BUFF';
  spellPower: number;
  baseDamage?: [number, number, number];
  baseShieldOrHeal?: [number, number, number];
  secondaryDamage?: [number, number, number];
  abilityHeal?: [number, number, number];
  abilityShield?: [number, number, number];
  abilityAllyShield?: [number, number, number];
  abilityHealTarget?: 'self' | 'lowestAlly' | 'allAllies';
  abilityShieldTarget?: 'self' | 'allAllies';
  abilityHealMissingBonus?: boolean;
  abilityAttackHeal?: [number, number, number];
  abilitySpellHealPct?: number;
  abilityAoe?: boolean;
  abilityTargets?: number;
  aoeRadius?: number;
  damageType: 'physical' | 'magic' | 'true';
  isPvE?: boolean;
}

export type ItemId = string;

export interface ItemDef {
  id: ItemId;
  name: string;
  shortStat: string;
  iconUrl?: string;
  color: string;
  isComponent: boolean;
  isEmblem?: boolean;
  isConsumable?: boolean;
  isRadiant?: boolean;
  isArtifact?: boolean;
  isSupport?: boolean;
  isUnique?: boolean;
  baseItemId?: ItemId;
  recipe?: [ItemId, ItemId];
  ad?: number;
  ap?: number;
  hp?: number;
  armor?: number;
  mr?: number;
  attackSpeed?: number; // additive decimal, e.g. 0.15 = +15%
  startMana?: number;
  critChance?: number;
  lifesteal?: number;
  adPct?: number;
  apPct?: number;
  hpPct?: number;
  durability?: number;
  critDamage?: number;
  healShieldPower?: number;
  precision?: boolean;
  teamSize?: number;
  grantedTrait?: string;
  dmgAmp?: number;
  manaRegen?: number;
  desc?: string;
  fromDesc?: string;
}

export type AugmentTier = 'silver' | 'gold' | 'prismatic';

export interface AugmentEffects {
  gold?: number;
  xp?: number;
  hp?: number;
  adPct?: number;
  ap?: number;
  asPct?: number;
  startMana?: number;
  armor?: number;
  completedItems?: number;
  components?: number;
  playerHp?: number;
  rerolls?: number;
  freeRolls?: number;
  removers?: number;
  critChance?: number;
  lifesteal?: number;
  regenPct?: number;
  trueDmgBonus?: number;
  apPct?: number;
  hpPct?: number;
  critDamage?: number;
  durability?: number;
  teamSize?: number;
  precision?: boolean;
  randomEmblems?: number;
  excessHealShield?: number;
  grantItems?: Array<{ itemId: ItemId; count: number }>;
  grantChamps?: string[];
  /** Star level of granted champions that do not arrive at one star. */
  grantStars?: Record<string, 2>;
  radiantItems?: number;
  artifacts?: number;
  artifactAnvils?: number;
  artifactChoice?: boolean;
  radiantChoice?: boolean;
  gamble?: boolean;
}

export interface AugmentDef {
  id: string;
  name: string;
  desc: string;
  iconUrl?: string;
  tier: AugmentTier;
  category?: string;
  color: string;
  effects: AugmentEffects;
}

export interface OpeningEncounterDef {
  id: string;
  presenter: string;
  name: string;
  desc: string;
  /** Roll weight (Set 19 table: 8/6/5/4/3/2, total 133). */
  weight: number;
  startChampion?: { cost: 1 | 2 | 3; count: number; star?: 1 | 2 | 3; prismaticTour?: boolean };
  allAugmentTier?: AugmentTier;
  augmentTiers?: [AugmentTier, AugmentTier, AugmentTier];
  firstAugmentTier?: AugmentTier;
  lastAugmentTier?: AugmentTier;
  xpDiscount?: number;
  augmentRerolls?: number;
  startCompletedAnvil?: number;
  startComponentAnvils?: number;
  startEmblems?: number;
  starAttraction?: boolean;
  superstar?: boolean;
  itemForge?: boolean;
  goldSubscription?: boolean;
  rerollSubscription?: boolean;
  gwenGift?: boolean;
  beatDrop?: boolean;
  luckyTreasure?: boolean;
  scuttleParty?: boolean;
}

export interface HexCoord {
  col: number; // 0..6
  row: number; // 0..7 (0..3 enemy top, 4..7 player bottom)
}

export interface OwnedUnit {
  uid: string;
  champId: string;
  star: 1 | 2 | 3 | 4;
  location: 'board' | 'bench';
  col: number;
  row: number;
  benchIndex: number; // 0..8 when on bench
  items: ItemId[];
  /** Star Attraction: cannot be fielded before this round label (e.g. '4-6'). */
  lockedUntil?: string;
}

export interface ActiveTrait {
  id: TraitId;
  name: string;
  iconUrl?: string;
  count: number;
  tier: 0 | 1 | 2 | 3 | 4; // 0 inactive, 1 bronze, 2 silver, 3 gold, 4 prismatic
  activeIndex: number; // -1 inactive, else index into breakpoints
  isStarCount?: boolean;
  nextBreakpoint: number;
  breakpoints: number[];
  color: string;
  bonusText: string;
}

export interface ShopSlot {
  slotIndex: number;
  champId: string | null;
  purchased: boolean;
  /** Good FOURtune sells 2-star champions. */
  star?: 1 | 2 | 3;
}

export interface CarouselOffer {
  id: string;
  champId: string;
  itemId: ItemId;
  taken: boolean;
  takenBy?: string;
}

export interface LootOrb {
  id: string;
  rarity: 'common' | 'blue' | 'gold' | 'prismatic';
  col: number;
  row: number;
  gold: number;
  itemId?: ItemId;
  itemIds?: ItemId[];
  champId?: string;
  champIds?: string[];
  /** Component orb / component anvil / completed item anvil info for the loot popup. */
  /** Where a slain monster's orb lands, and where it was thrown from. */
  x?: number;
  z?: number;
  fromX?: number;
  fromZ?: number;
  orbKind?: 'component' | 'component_anvil' | 'completed_anvil' | 'orb';
  /** Anvils inside, each opened when the orb is. */
  anvils?: Array<'component' | 'completed' | 'artifact'>;
  collected: boolean;
}

export type FightMark = 'maybe' | 'busy' | 'won' | 'lost';

export interface PlayerSummary {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  level: number;
  gold: number;
  streak: number; // positive win, negative loss
  isHuman: boolean;
  eliminated: boolean;
  placement?: number;
  avatarColor: string;
  avatarUrl?: string;
  boardUnits: OwnedUnit[];
  /** What an AI player keeps on the bench. */
  benchUnits?: OwnedUnit[];
  /** The board it went out with, and the round of that. */
  lastBoard?: OwnedUnit[];
  outAt?: number;
}

export interface CombatUnitSnapshot {
  /** K/DA's song shield is a dark crimson dome instead of the usual pale bubble. */
  songShield?: boolean;
  /** Bloodthirster's shield is golden. */
  goldShield?: boolean;
  /** Off the board for a moment (HEARTSTEEL riding in on their truck). */
  hidden?: boolean;
  /** True Damage's GIANTS: huge and made of blue light. */
  giant?: boolean;
  /** Untouchable and solid gold (Zhonya's Paradox). */
  gilded?: boolean;
  statue?: boolean;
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
  shield: number;
  mana: number;
  maxMana: number;
  alive: boolean;
  items: ItemId[];
  /** Hero-augment staging: rider height, size, sunbathing pose and being punched off the board. */
  lift?: number;
  sizeMul?: number;
  lying?: boolean;
  hero?: boolean;
  launched?: boolean;
  ad?: number;
  ap?: number;
  armor?: number;
  mr?: number;
  attackSpeed?: number;
  critChance?: number;
  durability?: number;
  lifesteal?: number;
  dynamicStacks?: Array<{ label: string; value: string }>;
}

export interface RoundScheduleEntry {
  stage: number;
  round: number;
  label: string;
  type: 'opening' | 'carousel' | 'pve' | 'pvp';
  augmentBefore?: AugmentTier;
  pveName?: string;
  durationSec: number;
}

export interface AugmentQuestHud {
  id: string;
  augmentName: string;
  traitName: string;
  desc: string;
  progress: number;
  goal: number;
  unit: string;
  done: boolean;
  /** Goals followed side by side (HEARTSTEEL). */
  parts?: Array<{ label: string; now: number; goal: number }>;
}

export interface ChampionDamageEntry {
  uid: string;
  champId: string;
  name: string;
  star: 1 | 2 | 3 | 4;
  damage: number;
  /** `damage` split by type, and the damage this champion soaked. */
  physical: number;
  magic: number;
  trueDamage: number;
  taken: number;
  /** Health and shields this champion gave out. */
  healed: number;
  team: 'player' | 'enemy';
}

export interface RoundResultSummary {
  label: string;
  opponent: string;
  isPve: boolean;
  victory: boolean;
  damageDealt: number;
  damageTaken: number;
  hpLost: number;
  enemySurvivors: number;
  playerSurvivors: number;
  championDamage: ChampionDamageEntry[];
  goldGained?: number;
}

export interface EndGameSummary {
  victory: boolean;
  top4: boolean;
  placement: number;
  stageLabel: string;
  roundsWon: number;
  roundsPlayed: number;
  bestPlacement: number;
  finalUnits: number;
  threeStarCount: number;
  /** Length of the match in seconds. */
  seconds: number;
}

export interface StandingEntry {
  id: string;
  name: string;
  hp: number;
  placement: number;
  isHuman: boolean;
  eliminated: boolean;
  level: number;
  /** Last board, best champions first. */
  units: Array<{ champId: string; star: number; items: ItemId[] }>;
}

export interface GameHudSnapshot {
  /** Both teams' numbers of the running fight, or of the last one until the next begins. */
  liveDamage: ChampionDamageEntry[];
  /** Who that fight was against and how it ended (null while it runs). */
  lastFight: { opponent: string; opponentHp: number; won: boolean | null } | null;
  screen: AppScreen;
  phase: RoundPhase;
  playerName: string;
  setLabel: string;
  stageLabel: string;
  stageIndex: number;
  scheduleInStage: Array<{
    label: string;
    type: 'opening' | 'carousel' | 'pve' | 'pvp';
    augment?: boolean;
    lost?: boolean;
    current: boolean;
    done: boolean;
  }>;
  timerSec: number;
  timerTotalSec: number;
  overtime: boolean;
  gold: number;
  interest: number;
  incomePreview: { base: number; interest: number; streak: number };
  liveStartedAt: number | null;
  isLiveRoom: boolean;
  streak: number;
  level: number;
  xp: number;
  xpNeeded: number;
  /** 10, or 11 with the beast scroll. */
  levelCap: number;
  boardCount: number;
  boardCap: number;
  benchCount: number;
  shopOdds: [number, number, number, number, number];
  shopLocked: boolean;
  freeRerolls: number;
  shop: ShopSlot[];
  ownedCounts: Record<string, number>;
  /** Champions on the own team by the items they wear. */
  itemHolders: Record<ItemId, string[]>;
  /** Seconds left to pick from the open item choice. */
  anvilLeft: number;
  activeTraits: ActiveTrait[];
  itemBench: ItemId[];
  selectedItemIndex: number | null;
  selectedUnitUid: string | null;
  selectedUnit: {
    uid: string;
    champId: string;
    name: string;
    title: string;
    star: 1 | 2 | 3 | 4;
    cost: number;
    sellValue: number;
    hp: number;
    ad: number;
    ap: number;
    armor: number;
    mr: number;
    as: number;
    range: number;
    mana: number;
    maxMana: number;
    critChance: number;
    critDamage: number;
    baseHp: number;
    baseAd: number;
    baseAp: number;
    baseArmor: number;
    baseMr: number;
    baseAs: number;
    baseCritChance: number;
    spellName: string;
    spellDesc: string;
    spellIconUrl?: string;
    /** A chosen Heartsteel Bias: its upgraded skill text is lit. */
    biased: boolean;
    dynamicStacks: Array<{ label: string; value: string }>;
    lifesteal: number;
    durability: number;
    dmgAmp: number;
    manaRegen: number;
    inCombat: boolean;
    hpNow?: number;
    shield?: number;
    isEnemy?: boolean;
    items: ItemId[];
    traits: TraitId[];
    location: 'board' | 'bench';
    lockedUntil?: string;
  } | null;
  augments: AugmentDef[];
  /** The opponent's, shown at the far side while fighting them. */
  enemyAugments: AugmentDef[];
  augmentChoices: AugmentDef[];
  /** Component Buffet: the four components on offer, or null. */
  anvilChoice: ItemId[] | null;
  benchUnits: OwnedUnit[];
  managerHexes: boolean;
  augmentRerolls: number;
  augmentSlotRerolls: number[];
  unlockQuests: Array<{
    champId: string;
    name: string;
    condition: string;
    progress: string;
    done: boolean;
  }>;
  carouselOffers: CarouselOffer[];
  players: PlayerSummary[];
  scoutingId: string | null;
  scoutingName: string | null;
  lootOrbCount: number;
  roundBanner: { text: string; sub?: string; tone: 'gold' | 'teal' | 'crimson'; champId?: string } | null;
  cameraLabel: string;
  muted: boolean;
  highQuality: boolean;
  endGame: EndGameSummary | null;
  standings: StandingEntry[];
  top4Reached: boolean;
  toast: string | null;
  roomCode?: string | null;
  roomName?: string | null;
  roomHumanCount?: number;
  currentOpponentName: string;
  /** Mark under each player's health: a possible opponent, still fighting, or how the fight went. */
  fightMarks: Record<string, FightMark>;
  /** Player ids in the order the draft lets them go. */
  carouselOrder: string[];
  /** Cards over the player list: somebody else just fielded an upgraded champion. */
  upgradeNotices: Array<{ playerId: string; champId?: string; star?: number; wins?: number; unlock?: boolean }>;
  /** 0 is the own arena; away fights are held on the opponent's. */
  arenaTheme: number;
  isPveRound: boolean;
  roundResult: RoundResultSummary | null;
  aiFill: boolean;
  quests: AugmentQuestHud[];
  /** True Damage record: chosen side, unspent Bling and whether it can be cashed out now. */
  record: { side: 'A' | 'B'; bling: number; offer: boolean; nextTier: number | null; combatsLeft: number } | null;
  carouselReleaseIn: number;
  carouselOrderText: string | null;
  encounter: { id: string; presenter: string; name: string; desc: string } | null;
}

export type CameraPreset = 'iso' | 'close' | 'orbit';

export type RoomStatus = 'waiting' | 'playing' | 'ended';

export interface MultiplayerRoomPlayer {
  id: string;
  name: string;
  avatarColor: string;
  avatarUrl: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  hp: number;
  level: number;
  gold: number;
  streak: number;
  eliminated: boolean;
  boardUnits: OwnedUnit[];
}

export interface MultiplayerChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  ts: number;
  system?: boolean;
}

export interface MultiplayerRoomSummary {
  code: string;
  name: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: RoomStatus;
  isPublic: boolean;
}

export interface MultiplayerRoomState {
  code: string;
  name: string;
  hostId: string;
  maxPlayers: number;
  isPublic: boolean;
  status: RoomStatus;
  isLive?: boolean;
  aiFill?: boolean;
  startAt?: number | null;
  startedAt?: number | null;
  serverNow?: number;
  players: MultiplayerRoomPlayer[];
  carouselOffers: CarouselOffer[];
  chat: MultiplayerChatMessage[];
}

