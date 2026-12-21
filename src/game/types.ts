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

export interface ChampionDef {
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
  spellPower: number;
  baseDamage?: [number, number, number];
  baseShieldOrHeal?: [number, number, number];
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

export interface HexCoord {
  col: number; // 0..6
  row: number; // 0..7 (0..3 enemy top, 4..7 player bottom)
}

export interface OwnedUnit {
  uid: string;
  champId: string;
  star: 1 | 2 | 3;
  location: 'board' | 'bench';
  col: number;
  row: number;
  benchIndex: number; // 0..8 when on bench
  items: ItemId[];
}

export interface ActiveTrait {
  id: TraitId;
  name: string;
  iconUrl?: string;
  count: number;
  tier: 0 | 1 | 2 | 3 | 4; // 0 inactive, 1 bronze, 2 silver, 3 gold, 4 prismatic
  nextBreakpoint: number;
  breakpoints: number[];
  color: string;
  bonusText: string;
}

export interface ShopSlot {
  slotIndex: number;
  champId: string | null;
  purchased: boolean;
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
  champId?: string;
  collected: boolean;
}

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
  avatarColor: string;
  avatarUrl?: string;
  boardUnits: OwnedUnit[];
}

export interface CombatUnitSnapshot {
  uid: string;
  champId: string;
  team: 'player' | 'enemy';
  star: 1 | 2 | 3;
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
}

export interface RoundScheduleEntry {
  stage: number;
  round: number;
  label: string;
  type: 'carousel' | 'pve' | 'pvp';
  augmentBefore?: AugmentTier;
  pveName?: string;
  durationSec: number;
}

export interface EndGameSummary {
  victory: boolean;
  placement: number;
  stageLabel: string;
  roundsWon: number;
  roundsPlayed: number;
  bestPlacement: number;
  finalUnits: number;
  threeStarCount: number;
}

export interface GameHudSnapshot {
  screen: AppScreen;
  phase: RoundPhase;
  playerName: string;
  setLabel: string;
  stageLabel: string;
  stageIndex: number;
  scheduleInStage: Array<{
    label: string;
    type: 'carousel' | 'pve' | 'pvp';
    current: boolean;
    done: boolean;
  }>;
  timerSec: number;
  timerTotalSec: number;
  gold: number;
  interest: number;
  streak: number;
  level: number;
  xp: number;
  xpNeeded: number;
  boardCount: number;
  boardCap: number;
  benchCount: number;
  shopOdds: [number, number, number, number, number];
  shopLocked: boolean;
  shop: ShopSlot[];
  ownedCounts: Record<string, number>;
  activeTraits: ActiveTrait[];
  itemBench: ItemId[];
  selectedItemIndex: number | null;
  selectedUnitUid: string | null;
  selectedUnit: {
    uid: string;
    name: string;
    title: string;
    star: 1 | 2 | 3;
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
    spellName: string;
    spellDesc: string;
    spellIconUrl?: string;
    items: ItemId[];
    traits: TraitId[];
    location: 'board' | 'bench';
  } | null;
  augments: AugmentDef[];
  augmentChoices: AugmentDef[];
  carouselOffers: CarouselOffer[];
  players: PlayerSummary[];
  scoutingId: string | null;
  scoutingName: string | null;
  lootOrbCount: number;
  roundBanner: { text: string; sub?: string; tone: 'gold' | 'teal' | 'crimson' } | null;
  cameraLabel: string;
  muted: boolean;
  highQuality: boolean;
  endGame: EndGameSummary | null;
  toast: string | null;
  roomCode?: string | null;
  roomName?: string | null;
  roomHumanCount?: number;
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
  players: MultiplayerRoomPlayer[];
  carouselOffers: CarouselOffer[];
  chat: MultiplayerChatMessage[];
}

