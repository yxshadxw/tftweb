import { audio } from './audio';
import { CombatEventVfx } from './arenaScene';
import {
  AI_NAMES,
  AUGMENTS,
  CHAMPIONS,
  COMPLETED_ITEM_IDS,
  COMPONENT_ITEM_IDS,
  DEFAULT_CHAMPION_ID,
  ITEMS,
  ROUND_SCHEDULE,
  SET_LABEL,
  XP_TO_NEXT,
} from './data';
import {
  applyXpGain,
  calcInterest,
  calcRoundPlayerDamage,
  calcStreakBonus,
  computeActiveTraits,
  computeUnitStats,
  equipItemOnUnit,
  findBestBoardSlot,
  findEmptyBenchSlot,
  generateAiBoard,
  getBaseRoundIncome,
  getShopOddsForLevel,
  getUnitSellValue,
  hexToWorld,
  resolveAutoMerges,
  rollShop,
  separateCombatActors,
  worldDistance,
} from './rules';
import {
  AppScreen,
  AugmentDef,
  CameraPreset,
  CarouselOffer,
  CombatUnitSnapshot,
  EndGameSummary,
  GameHudSnapshot,
  ItemId,
  LootOrb,
  MultiplayerRoomState,
  OwnedUnit,
  PlayerSummary,
  RoundPhase,
  ShopSlot,
} from './types';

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
}

interface SimCombatActor {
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
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  attackSpeed: number;
  rangeWorld: number;
  critChance: number;
  lifesteal: number;
  regenPct: number;
  trueDmgBonus: number;
  cooldown: number;
  alive: boolean;
  items: ItemId[];
}

export interface EngineSceneBridge {
  onPhaseChange: (phase: RoundPhase, isTitle: boolean) => void;
  onSyncPlanning: (playerUnits: OwnedUnit[], enemyUnits: OwnedUnit[]) => void;
  onSyncCombat: (units: CombatUnitSnapshot[]) => void;
  onRemoveUnit: (uid: string) => void;
  onSyncCarousel: (offers: CarouselOffer[]) => void;
  onSyncOrbs: (orbs: LootOrb[]) => void;
  onInterestGold: (gold: number) => void;
  onSelection: (uid: string | null, hasItem: boolean) => void;
  onVfx: (ev: CombatEventVfx) => void;
  onSwing: (uid: string) => void;
  onCast: (uid: string, spellKind: NonNullable<import('./types').ChampionDef['spellKind']>) => void;
  onFlash: (uid: string) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onHighQuality: (high: boolean) => void;
}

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
  private selectedItemIndex: number | null = null;
  private selectedUnitUid: string | null = null;

  private augments: AugmentDef[] = [];
  private augmentChoices: AugmentDef[] = [];
  private carouselOffers: CarouselOffer[] = [];
  private lootOrbs: LootOrb[] = [];
  private players: PlayerSummary[] = [];
  private scoutingId: string | null = null;

  private combatActors: SimCombatActor[] = [];
  private resolutionTimer = 0;
  private regenTickTimer = 0;
  private carouselPickTimer = 0;
  private hudDirty = true;
  private lastHudEmit = 0;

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

  constructor(onHudUpdate: (snap: GameHudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.initLobbyPreview();
  }

  public attachBridge(bridge: EngineSceneBridge): void {
    this.bridge = bridge;
    this.syncBodyState();
    this.pushSceneAll();
    this.emitHud(true);
  }

  private nextUid(prefix = 'u'): string {
    this.uidSeq += 1;
    return `${prefix}_${this.uidSeq}`;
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
    const bots: PlayerSummary[] = AI_NAMES.map((bot, idx) => ({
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
      boardUnits: generateAiBoard(1),
    }));
    return [human, ...bots];
  }

  private generateCarouselOffers(): CarouselOffer[] {
    const preferred = [
      'DA_Gnar19',
      'DA_Lillia19',
      'DA_Kayn19',
      'DA_Taric19',
      'DA_Zoe19',
      'DA_Olaf19',
      'DA_Katarina19',
      'DA_Yunara19',
    ].filter((id) => Boolean(CHAMPIONS[id]));
    const fallback = Object.values(CHAMPIONS)
      .filter((c) => !c.isPvE && c.cost === 1)
      .map((c) => c.id);
    const pool = preferred.length >= 8 ? preferred : fallback.slice(0, 8);
    return pool.map((champId, idx) => ({
      id: `car_${idx}`,
      champId,
      itemId: COMPONENT_ITEM_IDS[idx % COMPONENT_ITEM_IDS.length],
      taken: false,
    }));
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
          { uid: 'pve_m4', champId: 'pve_minion', star: 1, location: 'board', col: 3, row: 1, benchIndex: -1, items: [] },
          { uid: 'pve_m5', champId: 'pve_minion', star: 1, location: 'board', col: 4, row: 2, benchIndex: -1, items: [] },
        ],
      };
    }
    if (roundLabel === '1-4') {
      return {
        name: '미니언 수호대',
        units: [
          { uid: 'pve_k1', champId: 'pve_krug', star: 1, location: 'board', col: 3, row: 2, benchIndex: -1, items: [] },
          { uid: 'pve_m6', champId: 'pve_minion', star: 1, location: 'board', col: 1, row: 2, benchIndex: -1, items: [] },
          { uid: 'pve_m7', champId: 'pve_minion', star: 1, location: 'board', col: 5, row: 2, benchIndex: -1, items: [] },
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
    return {
      name: roundLabel === '3-7' ? '칼날부리' : '어스름 늑대',
      units: [
        { uid: 'pve_ek1', champId: 'pve_krug', star: 2, location: 'board', col: 2, row: 2, benchIndex: -1, items: [] },
        { uid: 'pve_ek2', champId: 'pve_krug', star: 2, location: 'board', col: 4, row: 2, benchIndex: -1, items: [] },
        { uid: 'pve_em1', champId: 'pve_minion', star: 2, location: 'board', col: 3, row: 1, benchIndex: -1, items: [] },
      ],
    };
  }

  public setPlayerName(name: string): void {
    this.playerName = name;
    const h = this.players.find((p) => p.isHuman);
    if (h) h.name = name.trim() || '전략가';
    this.hudDirty = true;
    this.emitHud(true);
  }

  public startMatch(name?: string): void {
    if (name !== undefined) this.playerName = name.trim() || '전략가';
    this.screen = 'playing';
    this.scheduleIndex = 0;
    this.phase = 'carousel';
    this.timerSec = ROUND_SCHEDULE[0].durationSec;
    this.timerTotalSec = ROUND_SCHEDULE[0].durationSec;
    this.gold = 0;
    this.level = 1; // Real TFT starts at 0G / Level 1 on 1-1 Carousel, then +2G / +2 XP entering 1-2
    this.xp = 0;
    this.streak = 0;
    this.playerHp = 100;
    this.roundsWon = 0;
    this.roundsPlayed = 0;
    this.shopLocked = false;
    this.units = [];
    this.itemBench = [];
    this.carouselPickTimer = 3.2;
    this.selectedItemIndex = null;
    this.selectedUnitUid = null;
    this.augments = [];
    this.augmentChoices = [];
    this.lootOrbs = [];
    this.scoutingId = null;
    this.endGame = null;
    this.combatActors = [];
    this.carouselOffers = this.generateCarouselOffers();
    this.players = this.createPlayers();
    this.rollShopSlots();
    this.roundBanner = null;
    this.bannerTimer = 0;
    this.mpRoomCode = null;
    this.mpRoomName = null;
    this.mpSelfId = null;
    this.mpHumanIds.clear();
    this.mpHooks = null;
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

    this.screen = 'playing';
    this.scheduleIndex = 0;
    this.phase = 'carousel';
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
    this.carouselPickTimer = 0;
    this.selectedItemIndex = null;
    this.selectedUnitUid = null;
    this.augments = [];
    this.augmentChoices = [];
    this.lootOrbs = [];
    this.scoutingId = null;
    this.endGame = null;
    this.combatActors = [];
    this.carouselOffers = room.carouselOffers.map((o) => ({ ...o }));
    this.players = this.buildPlayersFromRoom(room, selfId);
    this.rollShopSlots();
    this.roundBanner = null;
    this.bannerTimer = 0;
    audio.startMusic();
    audio.roundStart();
    this.syncBodyState();
    this.pushSceneAll();
    this.pushMpState(true);
    this.emitHud(true);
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
    const botsNeeded = Math.max(0, 8 - humans.length);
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
      boardUnits: generateAiBoard(1),
    }));
    return [...humans, ...bots];
  }

  public applyRemoteRoomState(room: MultiplayerRoomState): void {
    if (!this.mpRoomCode || room.code !== this.mpRoomCode) return;
    this.mpRoomName = room.name;
    this.mpHumanIds = new Set(room.players.map((p) => p.id));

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
    const botsNeeded = Math.max(0, 8 - nextHumans.length);
    this.players = [...nextHumans, ...existingBots.slice(0, botsNeeded)];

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

  private rollShopSlots(): void {
    const ids = rollShop(this.level, 5);
    this.shop = ids.map((champId, idx) => ({
      slotIndex: idx,
      champId,
      purchased: false,
    }));
  }

  public pickCarousel(offerId: string): void {
    if (this.phase !== 'carousel') return;
    const offer = this.carouselOffers.find((o) => o.id === offerId && !o.taken);
    if (!offer) return;
    offer.taken = true;
    offer.takenBy = this.playerName;
    if (this.mpHooks && this.mpRoomCode) {
      this.mpHooks.onClaimCarousel(offer.id);
    }
    audio.carouselPick();

    const unit: OwnedUnit = {
      uid: this.nextUid('u'),
      champId: offer.champId,
      star: 1,
      location: 'board',
      col: 3,
      row: CHAMPIONS[offer.champId].range >= 2 ? 6 : 4,
      benchIndex: -1,
      items: [offer.itemId],
    };
    this.units.push(unit);
    this.syncHumanSummary();
    this.showToast(`공동 선택 획득: ${CHAMPIONS[offer.champId].name} (${ITEMS[offer.itemId].name})`);
    this.advanceToNextRound(true);
  }

  public buyShopSlot(slotIndex: number): void {
    if (this.screen !== 'playing' || this.phase === 'carousel') return;
    const slot = this.shop[slotIndex];
    if (!slot || slot.purchased || !slot.champId) return;
    const def = CHAMPIONS[slot.champId];
    if (!def) return;
    if (this.gold < def.cost) {
      this.showToast('골드가 부족합니다.');
      return;
    }

    const ownedSame = this.units.filter((u) => u.champId === def.id && u.star === 1).length;
    const benchSlot = findEmptyBenchSlot(this.units);
    if (benchSlot === -1 && ownedSame < 2) {
      this.showToast('대기석이 가득 찼습니다.');
      return;
    }

    this.gold -= def.cost;
    slot.purchased = true;
    audio.buy();

    const newUnit: OwnedUnit = {
      uid: this.nextUid('u'),
      champId: def.id,
      star: 1,
      location: 'bench',
      col: 0,
      row: 0,
      benchIndex: benchSlot === -1 ? 0 : benchSlot,
      items: [],
    };
    this.units.push(newUnit);
    this.runAutoMerges();
    this.syncHumanSummary();
    this.pushScenePlanning();
    this.emitHud(true);
  }

  private runAutoMerges(): void {
    const res = resolveAutoMerges(this.units);
    this.units = res.units;
    if (res.overflowItems.length > 0) {
      this.itemBench.push(...res.overflowItems.slice(0, Math.max(0, 10 - this.itemBench.length)));
    }
    for (const m of res.merged) {
      audio.merge(m.newStar);
      const target = this.units.find((u) => u.uid === m.uid);
      if (target) {
        const pos = target.location === 'board' ? hexToWorld(target.col, target.row) : { x: 0, z: 7.5 };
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
  }

  public buyXp(): void {
    if (this.screen !== 'playing' || this.phase === 'carousel') return;
    if (this.level >= 10) return;
    if (this.gold < 4) {
      this.showToast('골드가 부족합니다 (4G 필요).');
      return;
    }
    this.gold -= 4;
    const prevLv = this.level;
    const next = applyXpGain(this.level, this.xp, 4);
    this.level = next.level;
    this.xp = next.xp;
    if (this.level > prevLv) {
      audio.levelUp();
      this.showToast(`레벨 업! 이제 ${this.level}명의 기물을 배치할 수 있습니다.`);
    } else {
      audio.buy();
    }
    this.syncHumanSummary();
    this.emitHud(true);
  }

  public rerollShop(): void {
    if (this.screen !== 'playing' || this.phase === 'carousel') return;
    if (this.gold < 2) {
      this.showToast('골드가 부족합니다 (2G 필요).');
      return;
    }
    this.gold -= 2;
    this.rollShopSlots();
    audio.reroll();
    this.syncHumanSummary();
    this.emitHud(true);
  }

  public toggleShopLock(): void {
    this.shopLocked = !this.shopLocked;
    this.emitHud(true);
  }

  public selectUnit(uid: string | null): void {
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
    const idx = this.units.findIndex((u) => u.uid === uid);
    if (idx === -1) return;
    const res = equipItemOnUnit(this.units[idx], itemId);
    if (!res.consumed) {
      this.showToast('이 챔피언은 이미 아이템 3개를 장착했습니다.');
      return;
    }
    this.units[idx] = res.unit;
    this.itemBench.splice(itemIndex, 1);
    this.selectedItemIndex = null;
    audio.equip();
    if (res.crafted) {
      this.showToast(`아이템 완성: ${ITEMS[res.crafted].name}!`);
    } else {
      this.showToast(`${CHAMPIONS[res.unit.champId].name}에게 ${ITEMS[itemId].name} 장착`);
    }
    this.bridge?.onSelection(this.selectedUnitUid, false);
    this.syncHumanSummary();
    this.pushScenePlanning();
    this.emitHud(true);
  }

  public unequipItemFromUnit(uid: string, itemIndex: number): void {
    if (this.phase !== 'planning') return;
    const unitIndex = this.units.findIndex((u) => u.uid === uid);
    if (unitIndex === -1) return;
    const itemId = this.units[unitIndex].items[itemIndex];
    if (!itemId) return;
    if (this.itemBench.length >= 10) {
      this.showToast('아이템 대기칸이 가득 찼습니다.');
      return;
    }
    const items = [...this.units[unitIndex].items];
    items.splice(itemIndex, 1);
    this.units[unitIndex] = { ...this.units[unitIndex], items };
    this.itemBench.push(itemId);
    this.selectedItemIndex = this.itemBench.length - 1;
    audio.equip();
    this.showToast(`${ITEMS[itemId].name} 아이템을 대기칸으로 이동했습니다.`);
    this.syncHumanSummary();
    this.pushScenePlanning();
    this.emitHud(true);
  }

  public moveUnit(
    uid: string,
    dest: { location: 'board'; col: number; row: number } | { location: 'bench'; benchIndex: number },
  ): void {
    if (this.phase !== 'planning') return;
    const unit = this.units.find((u) => u.uid === uid);
    if (!unit) return;

    if (dest.location === 'board') {
      const occupant = this.units.find(
        (u) => u.uid !== uid && u.location === 'board' && u.col === dest.col && u.row === dest.row,
      );
      const boardCount = this.units.filter((u) => u.location === 'board').length;
      if (unit.location === 'bench' && !occupant && boardCount >= this.level) {
        this.showToast(`최대 배치 수(${this.level}명)에 도달했습니다. XP 구매(F)로 확장하세요.`);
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
    if (!this.selectedUnitUid || this.phase !== 'planning') return;
    const unit = this.units.find((u) => u.uid === this.selectedUnitUid);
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

  public sellSelectedUnit(): void {
    if (!this.selectedUnitUid) return;
    const idx = this.units.findIndex((u) => u.uid === this.selectedUnitUid);
    if (idx === -1) return;
    const unit = this.units[idx];
    if (this.phase !== 'planning' && unit.location !== 'bench') {
      this.showToast('전투 중에는 대기석 챔피언만 판매할 수 있습니다.');
      return;
    }
    const value = getUnitSellValue(unit);
    this.gold += value;
    for (const it of unit.items) {
      if (this.itemBench.length < 10) this.itemBench.push(it);
    }
    this.units.splice(idx, 1);
    this.selectedUnitUid = null;
    audio.sell();
    this.showToast(`${CHAMPIONS[unit.champId].name} 판매 (+${value}G)`);
    this.bridge?.onSelection(null, this.selectedItemIndex !== null);
    this.syncHumanSummary();
    if (this.phase === 'planning') this.pushScenePlanning();
    else this.bridge?.onRemoveUnit(unit.uid);
    this.emitHud(true);
  }

  public pickupOrb(orbId: string): void {
    const orb = this.lootOrbs.find((o) => o.id === orbId && !o.collected);
    if (!orb) return;
    orb.collected = true;
    audio.orbPickup();
    const parts: string[] = [];
    if (orb.gold > 0) {
      this.gold += orb.gold;
      parts.push(`+${orb.gold}G`);
    }
    if (orb.itemId && this.itemBench.length < 10) {
      this.itemBench.push(orb.itemId);
      parts.push(ITEMS[orb.itemId].name);
    }
    if (orb.champId) {
      const slot = findEmptyBenchSlot(this.units);
      if (slot !== -1) {
        this.units.push({
          uid: this.nextUid('u'),
          champId: orb.champId,
          star: 1,
          location: 'bench',
          col: 0,
          row: 0,
          benchIndex: slot,
          items: [],
        });
        this.runAutoMerges();
        parts.push(CHAMPIONS[orb.champId].name);
      }
    }
    const pos = hexToWorld(orb.col, orb.row);
    const orbColor =
      orb.rarity === 'prismatic'
        ? '#e478ff'
        : orb.rarity === 'gold'
          ? '#ffd24c'
          : orb.rarity === 'blue'
            ? '#3ea6ff'
            : '#d0d8e2';
    this.bridge?.onVfx({
      kind: 'merge',
      fromX: pos.x,
      fromZ: pos.z,
      toX: pos.x,
      toZ: pos.z,
      color: orbColor,
      text: parts.join(' '),
    });
    this.showToast(`전리품 획득: ${parts.join(', ')}`);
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
      const next = applyXpGain(this.level, this.xp, e.xp);
      this.level = next.level;
      this.xp = next.xp;
    }
    if (e.rerolls) {
      this.gold += e.rerolls * 2;
    }
    if (e.completedItems) {
      for (let i = 0; i < e.completedItems; i++) {
        if (this.itemBench.length < 10 && COMPLETED_ITEM_IDS.length > 0) {
          this.itemBench.push(COMPLETED_ITEM_IDS[Math.floor(Math.random() * COMPLETED_ITEM_IDS.length)]);
        }
      }
    }
    if (e.components) {
      for (let i = 0; i < e.components; i++) {
        if (this.itemBench.length < 10 && COMPONENT_ITEM_IDS.length > 0) {
          this.itemBench.push(COMPONENT_ITEM_IDS[Math.floor(Math.random() * COMPONENT_ITEM_IDS.length)]);
        }
      }
    }

    this.phase = 'planning';
    this.timerSec = ROUND_SCHEDULE[this.scheduleIndex]?.durationSec ?? 25;
    this.timerTotalSec = this.timerSec;
    this.showToast(`증강 선택: ${aug.name}`);
    this.syncHumanSummary();
    this.pushSceneAll();
    this.emitHud(true);
  }

  public scoutPlayer(id: string | null): void {
    this.scoutingId = id;
    if (!id) {
      this.pushScenePlanning();
    } else {
      const target = this.players.find((p) => p.id === id);
      if (target) {
        this.bridge?.onSyncPlanning(target.boardUnits, []);
        this.showToast(`${target.name}의 전장을 정찰 중 (Space: 복귀)`);
      }
    }
    this.emitHud(true);
  }

  public startCombat(): void {
    if (this.screen !== 'playing' || this.phase !== 'planning') return;
    this.scoutingId = null;

    // Auto-deploy bench units if board has free slots and player hasn't placed them
    let boardCount = this.units.filter((u) => u.location === 'board').length;
    if (boardCount === 0) {
      const bench = this.units.filter((u) => u.location === 'bench');
      for (const u of bench) {
        if (boardCount >= this.level) break;
        const slot = findBestBoardSlot(this.units, u.champId);
        if (!slot) break;
        u.location = 'board';
        u.col = slot.col;
        u.row = slot.row;
        u.benchIndex = -1;
        boardCount += 1;
      }
    }

    const pBoard = this.units.filter((u) => u.location === 'board');
    const pTraits = computeActiveTraits(pBoard);
    const eTraits = computeActiveTraits(this.currentEnemyUnits);

    this.combatActors = [
      ...pBoard.map((u) => this.spawnCombatActor(u, 'player', pTraits, this.augments)),
      ...this.currentEnemyUnits.map((u) => this.spawnCombatActor(u, 'enemy', eTraits, [])),
    ];

    this.phase = 'combat';
    this.timerSec = 32;
    this.timerTotalSec = 32;
    this.regenTickTimer = 0;
    this.selectedUnitUid = null;
    this.bridge?.onPhaseChange('combat', false);
    this.bridge?.onSelection(null, false);
    this.bridge?.onSyncCombat(this.toCombatSnapshots());
    audio.roundStart();
    this.showBanner(`전투 개시!`, `상대: ${this.currentEnemyName}`, 'teal', 2.2);
    this.emitHud(true);
  }

  private spawnCombatActor(
    u: OwnedUnit,
    team: 'player' | 'enemy',
    traits: ReturnType<typeof computeActiveTraits>,
    augs: AugmentDef[],
  ): SimCombatActor {
    const def = CHAMPIONS[u.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    const stats = computeUnitStats(u, traits, augs);
    const pos = hexToWorld(u.col, u.row);
    return {
      uid: u.uid,
      champId: u.champId,
      team,
      star: u.star,
      col: u.col,
      row: u.row,
      x: pos.x,
      z: pos.z,
      facing: team === 'player' ? Math.PI : 0,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      shield: stats.startShield,
      mana: stats.startMana,
      maxMana: stats.maxMana,
      ad: stats.ad,
      ap: stats.ap,
      armor: stats.armor,
      mr: stats.mr,
      attackSpeed: stats.attackSpeed,
      rangeWorld: Math.max(1.85, stats.range * 2.05),
      critChance: stats.critChance,
      lifesteal: stats.lifesteal,
      regenPct: stats.regenPct,
      trueDmgBonus: stats.trueDmgBonus,
      cooldown: 0.2 + Math.random() * 0.25,
      alive: true,
      items: [...u.items],
    };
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
      mana: a.mana,
      maxMana: a.maxMana,
      alive: a.alive,
      items: a.items,
    }));
  }

  public tick(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.roundBanner = null;
        this.hudDirty = true;
      }
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.hudDirty = true;
      }
    }

    if (this.screen !== 'playing') return;

    if (this.phase === 'carousel') {
      this.timerSec -= dt;
      // Solo mode: simulate AI bots gradually picking carousel offers so the ring feels alive
      if (!this.mpRoomCode) {
        this.carouselPickTimer -= dt;
        if (this.carouselPickTimer <= 0) {
          const available = this.carouselOffers.filter((o) => !o.taken);
          if (available.length > 2) {
            const pick = available[Math.floor(Math.random() * available.length)];
            const takenNames = new Set(this.carouselOffers.map((o) => o.takenBy).filter(Boolean));
            const bot = this.players.find((p) => !p.isHuman && !takenNames.has(p.name));
            if (pick && bot) {
              pick.taken = true;
              pick.takenBy = bot.name;
              this.bridge?.onSyncCarousel(this.carouselOffers);
            }
          }
          this.carouselPickTimer = 2.6 + Math.random() * 1.4;
        }
      }
      if (this.timerSec <= 0) {
        const first = this.carouselOffers.find((o) => !o.taken);
        if (first) this.pickCarousel(first.id);
      }
      this.hudDirty = true;
    } else if (this.phase === 'planning') {
      this.timerSec -= dt;
      if (this.timerSec <= 0) {
        this.startCombat();
      }
      this.hudDirty = true;
    } else if (this.phase === 'combat') {
      this.timerSec -= dt;
      this.tickCombat(dt);
      this.hudDirty = true;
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

  private tickCombat(dt: number): void {
    const alivePlayers = this.combatActors.filter((a) => a.team === 'player' && a.alive);
    const aliveEnemies = this.combatActors.filter((a) => a.team === 'enemy' && a.alive);

    if (alivePlayers.length === 0 || aliveEnemies.length === 0 || this.timerSec <= 0) {
      this.finishCombat(alivePlayers.length > 0 && aliveEnemies.length === 0, aliveEnemies.length);
      return;
    }

    this.regenTickTimer += dt;
    const doRegen = this.regenTickTimer >= 1.0;
    if (doRegen) this.regenTickTimer -= 1.0;

    for (const actor of this.combatActors) {
      if (!actor.alive) continue;
      if (doRegen && actor.regenPct > 0 && actor.hp < actor.maxHp) {
        actor.hp = Math.min(actor.maxHp, actor.hp + Math.round(actor.maxHp * actor.regenPct));
      }

      const foes = actor.team === 'player' ? aliveEnemies : alivePlayers;
      let target = foes[0];
      let bestDist = Infinity;
      for (const f of foes) {
        const d = worldDistance(actor.x, actor.z, f.x, f.z);
        if (d < bestDist) {
          bestDist = d;
          target = f;
        }
      }
      if (!target) continue;

      actor.facing = Math.atan2(target.x - actor.x, target.z - actor.z);

      if (bestDist > actor.rangeWorld) {
        const moveSpd = 3.2;
        const dirX = (target.x - actor.x) / bestDist;
        const dirZ = (target.z - actor.z) / bestDist;
        // Gentle lateral separation steering while approaching so melee units fan out around monsters
        let sepX = 0;
        let sepZ = 0;
        for (const other of this.combatActors) {
          if (!other.alive || other.uid === actor.uid) continue;
          const ox = actor.x - other.x;
          const oz = actor.z - other.z;
          const od = Math.hypot(ox, oz);
          if (od > 0.001 && od < 1.9) {
            const w = (1.9 - od) / 1.9;
            sepX += (ox / od) * w;
            sepZ += (oz / od) * w;
          }
        }
        const steerX = dirX + sepX * 0.9;
        const steerZ = dirZ + sepZ * 0.9;
        const steerLen = Math.hypot(steerX, steerZ) || 1;
        actor.x += (steerX / steerLen) * moveSpd * dt;
        actor.z += (steerZ / steerLen) * moveSpd * dt;
      } else {
        actor.cooldown -= dt;
        if (actor.cooldown <= 0) {
          if (actor.mana >= actor.maxMana) {
            this.castSpell(actor, target, foes);
            actor.mana = 0;
            actor.cooldown = Math.max(0.45, 1 / actor.attackSpeed);
          } else {
            this.performAttack(actor, target);
            actor.mana = Math.min(actor.maxMana, actor.mana + 12);
            actor.cooldown = 1 / actor.attackSpeed;
          }
        }
      }
    }

    // Hard positional relaxation pass so melee champions and monsters never overlap
    separateCombatActors(this.combatActors, { minX: -6.6, maxX: 6.6, minZ: -6.4, maxZ: 6.4 }, 2);

    this.bridge?.onSyncCombat(this.toCombatSnapshots());
  }

  private performAttack(attacker: SimCombatActor, target: SimCombatActor): void {
    const def = CHAMPIONS[attacker.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    const isCrit = Math.random() < attacker.critChance;
    const critMult = def.critMultiplier ?? 1.4;
    const rawDmg = attacker.ad * (isCrit ? critMult : 1);
    const dmg = this.applyDamage(attacker, target, rawDmg, true);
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

  private castSpell(caster: SimCombatActor, target: SimCombatActor, foes: SimCombatActor[]): void {
    const def = CHAMPIONS[caster.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    const starIdx = Math.max(0, Math.min(2, caster.star - 1));
    const baseDmg = def.baseDamage?.[starIdx] ?? def.spellPower;
    const baseShield = def.baseShieldOrHeal?.[starIdx] ?? baseDmg;
    const power = Math.round(baseDmg * (caster.ap / 100));
    const shieldOrHealAmt = Math.round(baseShield * (caster.ap / 100));
    const isPhysical = def.damageType === 'physical';
    audio.spellCast();
    this.bridge?.onCast(caster.uid, def.spellKind);

    if (def.spellKind === 'shield_slam' || def.spellKind === 'sun_spear') {
      caster.shield += shieldOrHealAmt;
    }
    if (def.spellKind === 'heal_bloom') {
      const allies = this.combatActors.filter((a) => a.team === caster.team && a.alive);
      allies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
      const low = allies[0];
      if (low) {
        low.hp = Math.min(low.maxHp, low.hp + shieldOrHealAmt);
        this.bridge?.onVfx({
          kind: 'heal',
          fromX: caster.x,
          fromZ: caster.z,
          toX: low.x,
          toZ: low.z,
          color: '#64f090',
          text: `+${shieldOrHealAmt}`,
        });
      }
    }

    const isAoE =
      (def.aoeRadius ?? 0) > 0 ||
      def.spellKind === 'arcane_nova' ||
      def.spellKind === 'fire_pillar' ||
      def.spellKind === 'meteor_crash' ||
      def.spellKind === 'arrow_volley';

    const targets = isAoE ? foes.slice(0, Math.max(2, Math.min(4, (def.aoeRadius ?? 1) + 1))) : [target];
    for (const t of targets) {
      if (!t.alive) continue;
      const dmg = this.applyDamage(caster, t, power, isPhysical);
      this.bridge?.onFlash(t.uid);
      this.bridge?.onVfx({
        kind: 'spell',
        fromX: caster.x,
        fromZ: caster.z,
        toX: t.x,
        toZ: t.z,
        color: def.palette.glow,
        text: `${dmg}`,
        isCrit: true,
      });
    }
  }

  private applyDamage(
    attacker: SimCombatActor,
    target: SimCombatActor,
    rawAmount: number,
    isPhysical: boolean,
  ): number {
    const resist = isPhysical ? target.armor : target.mr;
    const mitigation = 100 / (100 + Math.max(0, resist));
    const bonusTrue = rawAmount * attacker.trueDmgBonus;
    let dmg = Math.max(5, Math.round(rawAmount * mitigation + bonusTrue));

    target.mana = Math.min(target.maxMana, target.mana + 5);

    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }
    target.hp -= dmg;

    if (attacker.lifesteal > 0 && dmg > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(dmg * attacker.lifesteal));
    }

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
    }
    return Math.round(rawAmount * mitigation + bonusTrue);
  }

  private finishCombat(playerWon: boolean, survivingEnemies: number): void {
    const entry = ROUND_SCHEDULE[this.scheduleIndex];
    this.roundsPlayed += 1;

    const isPvE = entry?.type === 'pve';

    if (playerWon) {
      this.roundsWon += 1;
      if (!isPvE) {
        // Real TFT: only PvP wins increment streak and grant +1G immediate win gold
        this.streak = this.streak >= 0 ? this.streak + 1 : 1;
        this.gold += 1;
      }
      audio.roundWin();
      this.showBanner('라운드 승리!', isPvE ? '전리품 구체를 획득하세요' : '승리 보너스 +1G', 'teal', 2.4);

      // Authentic TFT Loot Orbs on PvE rounds spawned closer at row 3
      if (isPvE) {
        const orbSpecs: Array<{ rarity: LootOrb['rarity']; gold: number; itemId?: ItemId }> = [];
        if (entry.label === '1-2') {
          orbSpecs.push({ rarity: 'common', gold: 2 });
        } else if (entry.label === '1-3') {
          orbSpecs.push({ rarity: 'common', gold: 3 });
          orbSpecs.push({
            rarity: 'blue',
            gold: 0,
            itemId: COMPONENT_ITEM_IDS[Math.floor(Math.random() * COMPONENT_ITEM_IDS.length)],
          });
        } else if (entry.label === '1-4') {
          orbSpecs.push({
            rarity: 'gold',
            gold: 3,
            itemId: COMPONENT_ITEM_IDS[Math.floor(Math.random() * COMPONENT_ITEM_IDS.length)],
          });
          orbSpecs.push({ rarity: 'common', gold: 2 });
        } else {
          orbSpecs.push({
            rarity: 'prismatic',
            gold: 6,
            itemId: COMPLETED_ITEM_IDS[Math.floor(Math.random() * COMPLETED_ITEM_IDS.length)],
          });
          orbSpecs.push({
            rarity: 'gold',
            gold: 4,
            itemId: COMPONENT_ITEM_IDS[Math.floor(Math.random() * COMPONENT_ITEM_IDS.length)],
          });
          orbSpecs.push({
            rarity: 'blue',
            gold: 0,
            itemId: COMPONENT_ITEM_IDS[Math.floor(Math.random() * COMPONENT_ITEM_IDS.length)],
          });
        }
        orbSpecs.forEach((spec, i) => {
          this.lootOrbs.push({
            id: this.nextUid('orb'),
            rarity: spec.rarity,
            col: Math.min(5, 2 + i),
            row: 3,
            gold: spec.gold,
            itemId: spec.itemId,
            collected: false,
          });
        });
        this.bridge?.onSyncOrbs(this.lootOrbs);
      }
    } else {
      if (!isPvE) {
        this.streak = this.streak <= 0 ? this.streak - 1 : -1;
      }
      const dmg = calcRoundPlayerDamage(entry?.stage ?? 1, Math.max(1, survivingEnemies));
      this.playerHp = Math.max(0, this.playerHp - dmg);
      audio.roundLoss();
      this.showBanner('라운드 패배', dmg > 0 ? `체력 -${dmg}` : 'PvE 라운드 피해 없음', 'crimson', 2.4);
    }

    // Simulate AI opponent HP attrition so leaderboard progresses organically
    const curStage = entry?.stage ?? 1;
    this.players.forEach((p) => {
      if (p.isHuman) {
        p.hp = this.playerHp;
        p.level = this.level;
        p.gold = this.gold;
        p.streak = this.streak;
        p.eliminated = this.playerHp <= 0;
        return;
      }
      if (p.eliminated) return;
      const aiLoss = Math.random() < 0.45 ? 0 : calcRoundPlayerDamage(curStage, 1 + Math.floor(Math.random() * 2));
      p.hp = Math.max(0, p.hp - aiLoss);
      p.level = Math.min(10, curStage + 2);
      if (p.hp <= 0) p.eliminated = true;
      p.boardUnits = generateAiBoard(curStage);
    });

    this.phase = 'resolution';
    this.resolutionTimer = 2.0;

    // Check defeat or total victory
    const aliveBots = this.players.filter((p) => !p.isHuman && !p.eliminated).length;
    if (this.playerHp <= 0 || aliveBots === 0) {
      this.triggerGameOver(aliveBots === 0 && this.playerHp > 0);
      return;
    }

    this.emitHud(true);
  }

  private advanceToNextRound(fromCarousel: boolean): void {
    this.scheduleIndex = Math.min(ROUND_SCHEDULE.length - 1, this.scheduleIndex + 1);
    const entry = ROUND_SCHEDULE[this.scheduleIndex];

    // Real TFT passive round economy income (1-2: 2G, 1-3: 2G, 1-4: 3G, 2-1: 4G, 2-2+: 5G)
    const baseGold = getBaseRoundIncome(entry.label);
    const interest = fromCarousel ? 0 : calcInterest(this.gold);
    const streakGold = fromCarousel ? 0 : calcStreakBonus(this.streak);
    const income = baseGold + interest + streakGold;
    this.gold += income;

    // Real TFT passive +2 XP every round after 1-1 carousel
    const next = applyXpGain(this.level, this.xp, 2);
    this.level = next.level;
    this.xp = next.xp;

    if (!fromCarousel) {
      if (!this.shopLocked) {
        this.rollShopSlots();
      } else {
        // Real TFT shop lock holds for one round then auto-unlocks
        this.shopLocked = false;
      }
    }

    const incomeNote =
      interest > 0 || streakGold > 0
        ? `+${income}G (기본 ${baseGold} · 이자 ${interest} · 연승/연패 ${streakGold})`
        : `+${income}G`;
    this.showToast(`${entry.label} 수입: ${incomeNote}`);

    // Prepare next opponent
    if (entry.type === 'pve') {
      const pve = this.buildPvEBoard(entry.label);
      this.currentEnemyName = pve.name;
      this.currentEnemyId = 'pve';
      this.currentEnemyUnits = pve.units;
    } else {
      const living = this.players.filter((p) => !p.isHuman && !p.eliminated);
      const opp = living[Math.floor(Math.random() * living.length)];
      if (opp) {
        this.currentEnemyName = opp.name;
        this.currentEnemyId = opp.id;
        if (this.mpHumanIds.has(opp.id) && opp.boardUnits.length > 0) {
          // Mirror real opponent's live board onto top half (rows 0..3)
          this.currentEnemyUnits = opp.boardUnits.map((u, idx) => ({
            ...u,
            uid: `opp_${opp.id}_${idx}`,
            col: 6 - Math.max(0, Math.min(6, u.col)),
            row: Math.max(0, Math.min(3, 7 - u.row)),
            items: [...u.items],
          }));
        } else {
          this.currentEnemyUnits = generateAiBoard(entry.stage);
        }
      }
    }

    // Check if an Augment modal precedes this round
    if (entry.augmentBefore) {
      const tier = entry.augmentBefore;
      const ownedIds = new Set(this.augments.map((a) => a.id));
      const pool = AUGMENTS.filter((a) => a.tier === tier && !ownedIds.has(a.id));
      const shuffled = [...pool];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      this.augmentChoices = shuffled.slice(0, 3);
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
    this.showBanner(
      `${entry.label} 준비 단계`,
      `다음 상대: ${this.currentEnemyName}`,
      'gold',
      2.2,
    );
    this.syncHumanSummary();
    this.pushSceneAll();
    this.emitHud(true);
  }

  private triggerGameOver(victory: boolean): void {
    const aliveHigher = this.players.filter((p) => !p.isHuman && p.hp > this.playerHp).length;
    const placement = victory ? 1 : Math.min(8, aliveHigher + 1);
    const prevBest = Number(localStorage.getItem('tft_best_place') || '8');
    const bestPlacement = Math.min(prevBest, placement);
    localStorage.setItem('tft_best_place', String(bestPlacement));

    this.endGame = {
      victory,
      placement,
      stageLabel: ROUND_SCHEDULE[this.scheduleIndex]?.label ?? '1-1',
      roundsWon: this.roundsWon,
      roundsPlayed: this.roundsPlayed,
      bestPlacement,
      finalUnits: this.units.filter((u) => u.location === 'board').length,
      threeStarCount: this.units.filter((u) => u.star === 3).length,
    };
    this.screen = 'gameover';
    this.syncBodyState();
    this.emitHud(true);
  }

  private syncHumanSummary(): void {
    const human = this.players.find((p) => p.isHuman);
    if (!human) return;
    human.hp = this.playerHp;
    human.level = this.level;
    human.gold = this.gold;
    human.streak = this.streak;
    human.boardUnits = this.units.filter((u) => u.location === 'board');
    this.pushMpState();
  }

  private pushScenePlanning(): void {
    this.bridge?.onSyncPlanning(this.units, this.currentEnemyUnits);
    this.bridge?.onInterestGold(this.gold);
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
    const activeTraits = computeActiveTraits(boardUnits);

    const ownedCounts: Record<string, number> = {};
    for (const u of this.units) {
      ownedCounts[u.champId] = (ownedCounts[u.champId] ?? 0) + (u.star === 1 ? 1 : u.star === 2 ? 3 : 9);
    }

    let selectedUnit: GameHudSnapshot['selectedUnit'] = null;
    if (this.selectedUnitUid) {
      const u = this.units.find((x) => x.uid === this.selectedUnitUid);
      if (u) {
        const def = CHAMPIONS[u.champId];
        const st = computeUnitStats(u, activeTraits, this.augments);
        selectedUnit = {
          uid: u.uid,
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
          spellName: def.spellName,
          spellDesc: def.spellDesc,
          spellIconUrl: def.spellIconUrl,
          items: u.items,
          traits: def.traits,
          location: u.location,
        };
      }
    }

    const sortedPlayers = [...this.players].sort((a, b) => {
      if (b.hp !== a.hp) return b.hp - a.hp;
      return a.isHuman ? -1 : 1;
    });

    const scoutingTarget = this.scoutingId ? this.players.find((p) => p.id === this.scoutingId) : null;

    return {
      screen: this.screen,
      phase: this.phase,
      playerName: this.playerName,
      setLabel: SET_LABEL,
      stageLabel: cur.label,
      stageIndex: this.scheduleIndex,
      scheduleInStage: stageEntries.map((r) => ({
        label: r.label,
        type: r.type,
        current: r.label === cur.label,
        done: ROUND_SCHEDULE.indexOf(r) < this.scheduleIndex,
      })),
      timerSec: this.timerSec,
      timerTotalSec: this.timerTotalSec,
      gold: this.gold,
      interest: calcInterest(this.gold),
      streak: this.streak,
      level: this.level,
      xp: this.xp,
      xpNeeded: XP_TO_NEXT[this.level] ?? 999,
      boardCount: boardUnits.length,
      boardCap: this.level,
      benchCount: this.units.filter((u) => u.location === 'bench').length,
      shopOdds: getShopOddsForLevel(this.level),
      shopLocked: this.shopLocked,
      shop: this.shop,
      ownedCounts,
      activeTraits,
      itemBench: [...this.itemBench],
      selectedItemIndex: this.selectedItemIndex,
      selectedUnitUid: this.selectedUnitUid,
      selectedUnit,
      augments: [...this.augments],
      augmentChoices: [...this.augmentChoices],
      carouselOffers: [...this.carouselOffers],
      players: sortedPlayers,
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
    };
  }

  private emitHud(force: boolean): void {
    if (!force && !this.hudDirty) return;
    this.hudDirty = false;
    this.lastHudEmit = performance.now();
    this.onHudUpdate(this.getSnapshot());
  }
}
