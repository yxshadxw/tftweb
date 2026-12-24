import crypto from 'crypto';
import type { IncomingMessage, Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { CAROUSEL_RELEASE_STEP_SEC, ROUND_SCHEDULE, generateRandomCarouselOffers, getLiveTimelineState } from '../game/data';
import type {
  CarouselOffer,
  MultiplayerChatMessage,
  MultiplayerRoomPlayer,
  MultiplayerRoomState,
  MultiplayerRoomSummary,
  OwnedUnit,
  RoomStatus,
} from '../game/types';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;
const MAX_ROOMS = 100;
const MAX_CHAT_HISTORY = 50;
const MAX_BOARD_UNITS = 12;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 25_000;
const RATE_LIMIT_WINDOW_MS = 2_000;
const RATE_LIMIT_MAX_EVENTS = 30;
const CHAT_RATE_WINDOW_MS = 3_000;
const CHAT_RATE_MAX = 5;
const LIVE_WAIT_MS = 12_000; // live room: everyone starts together 12s after the room opens
const ROOM_START_COUNTDOWN_MS = 3_000; // custom room: synchronized 3s countdown after host starts

const TACTICIAN_AVATAR_URLS = [
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_penguknight_classic_tier1.png',
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_choncc_classic_tier1.png',
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_balldragon_base_classic_tier1.png',
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_sgcat_wizarddango_classic_tier1.png',
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_classic_tier1.png',
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_darkstar_tier1.png',
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_divine_tier1.png',
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_bellswayer_classic_tier1.png',
];

const PLAYER_COLORS = [
  '#0ac8b9',
  '#f0c75e',
  '#ff6f91',
  '#64d17a',
  '#5ca9ff',
  '#c084fc',
  '#f28238',
  '#7ee8fa',
];

function wrapProxied(url: string): string {
  return `/api/img?url=${encodeURIComponent(url)}`;
}

export function sanitizeText(input: unknown, maxLen: number, fallback = ''): string {
  if (typeof input !== 'string') return fallback;
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

export function validateRoomCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const code = input.trim().toUpperCase();
  return ROOM_CODE_RE.test(code) ? code : null;
}

export function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

export function clampInt(input: unknown, min: number, max: number, fallback: number): number {
  const n = typeof input === 'number' ? input : Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function sanitizeBoardUnits(raw: unknown): OwnedUnit[] {
  if (!Array.isArray(raw)) return [];
  const out: OwnedUnit[] = [];
  for (let i = 0; i < Math.min(raw.length, MAX_BOARD_UNITS); i++) {
    const u = raw[i];
    if (!u || typeof u !== 'object') continue;
    const rec = u as Record<string, unknown>;
    const champId = sanitizeText(rec.champId, 48);
    if (!champId || !/^[A-Za-z0-9_]+$/.test(champId)) continue;
    const uid = sanitizeText(rec.uid, 32, `u_${i}`);
    const starRaw = clampInt(rec.star, 1, 4, 1);
    const star = (starRaw === 4 ? 4 : starRaw === 3 ? 3 : starRaw === 2 ? 2 : 1) as 1 | 2 | 3 | 4;
    const col = clampInt(rec.col, 0, 6, 3);
    const row = clampInt(rec.row, 4, 7, 5);
    const itemsRaw = Array.isArray(rec.items) ? rec.items : [];
    const items: string[] = [];
    for (const it of itemsRaw.slice(0, 3)) {
      const id = sanitizeText(it, 64);
      if (id && /^[A-Za-z0-9_]+$/.test(id)) items.push(id);
    }
    out.push({
      uid,
      champId,
      star,
      location: 'board',
      col,
      row,
      benchIndex: -1,
      items,
    });
  }
  return out;
}

function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function buildCarouselOffers(stage = 2): CarouselOffer[] {
  // Real Set 19 carousel tables by stage (champions + items per holding slot).
  return generateRandomCarouselOffers(Math.random, stage);
}

interface InternalPlayer extends MultiplayerRoomPlayer {
  token: string;
}

interface InternalRoom {
  code: string;
  name: string;
  hostId: string;
  maxPlayers: number;
  isPublic: boolean;
  status: RoomStatus;
  isLive: boolean;
  aiFill: boolean;
  startAt: number | null;
  startedAt: number | null;
  startTimer: NodeJS.Timeout | null;
  players: InternalPlayer[];
  carouselOffers: CarouselOffer[];
  carouselRoundKey: number | null;
  chat: MultiplayerChatMessage[];
  updatedAt: number;
}

interface SocketMeta {
  ws: WebSocket;
  roomCode: string | null;
  playerId: string | null;
  alive: boolean;
  eventTimestamps: number[];
  chatTimestamps: number[];
}

function toPublicRoom(room: InternalRoom): MultiplayerRoomState {
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    maxPlayers: room.maxPlayers,
    isPublic: room.isPublic,
    status: room.status,
    isLive: room.isLive,
    aiFill: room.aiFill,
    startAt: room.startAt,
    startedAt: room.startedAt,
    serverNow: Date.now(),
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarColor: p.avatarColor,
      avatarUrl: p.avatarUrl,
      isHost: p.isHost,
      ready: p.ready,
      connected: p.connected,
      hp: p.hp,
      level: p.level,
      gold: p.gold,
      streak: p.streak,
      eliminated: p.eliminated,
      boardUnits: p.boardUnits,
    })),
    carouselOffers: room.carouselOffers.map((o) => ({ ...o })),
    chat: room.chat.slice(-MAX_CHAT_HISTORY),
  };
}

function isSameOriginRequest(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser clients / same-origin fallback
  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const forwardedHost = req.headers['x-forwarded-host'];
  const hostHeader = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost ?? req.headers.host;
  if (!hostHeader) return false;
  const expected = hostHeader.split(',')[0].trim().toLowerCase();
  return originHost === expected;
}

export class MultiplayerRoomServer {
  private rooms = new Map<string, InternalRoom>();
  private clients = new Set<SocketMeta>();
  private wss: WebSocketServer | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private carouselTimer: NodeJS.Timeout | null = null;

  public listPublicRooms(): MultiplayerRoomSummary[] {
    this.pruneRooms();
    const out: MultiplayerRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isLive) continue;
      if (!room.isPublic || room.status !== 'waiting') continue;
      if (room.players.length >= room.maxPlayers) continue;
      const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
      out.push({
        code: room.code,
        name: room.name,
        hostName: host?.name ?? '호스트',
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers,
        status: room.status,
        isPublic: room.isPublic,
      });
    }
    return out.sort((a, b) => b.playerCount - a.playerCount).slice(0, 30);
  }

  public attach(httpServer: HttpServer): void {
    const wss = new WebSocketServer({
      noServer: true,
      maxPayload: 16 * 1024,
    });
    this.wss = wss;

    httpServer.on('upgrade', (req, socket, head) => {
      const reqUrl = new URL(req.url ?? '/', 'http://localhost');
      if (reqUrl.pathname !== '/ws') {
        return; // Allow other upgrade handlers (e.g., HMR if enabled)
      }
      if (!isSameOriginRequest(req)) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    });

    wss.on('connection', (ws) => {
      const meta: SocketMeta = {
        ws,
        roomCode: null,
        playerId: null,
        alive: true,
        eventTimestamps: [],
        chatTimestamps: [],
      };
      this.clients.add(meta);

      ws.on('pong', () => {
        meta.alive = true;
      });

      ws.on('message', (data) => {
        this.handleRawMessage(meta, data);
      });

      ws.on('close', () => {
        this.handleDisconnect(meta);
      });

      ws.on('error', () => {
        this.handleDisconnect(meta);
      });
    });

    this.heartbeatTimer = setInterval(() => {
      this.pruneRooms();
      for (const meta of this.clients) {
        if (!meta.alive) {
          meta.ws.terminate();
          this.handleDisconnect(meta);
          continue;
        }
        meta.alive = false;
        meta.ws.ping();
      }
    }, HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref?.();
    // Fast tick so live rooms refresh the shared carousel draft exactly when a carousel round begins.
    this.carouselTimer = setInterval(() => {
      for (const room of this.rooms.values()) this.syncLiveCarouselRound(room);
    }, 350);
    this.carouselTimer.unref?.();
  }

  /** Roll a fresh shared carousel pool at the start of each live carousel round (x-4). */
  private syncLiveCarouselRound(room: InternalRoom): void {
    if (!room.isLive || room.status !== 'playing' || !room.startedAt) return;
    const elapsed = Math.max(0, (Date.now() - room.startedAt) / 1000);
    const tl = getLiveTimelineState(elapsed);
    if (tl.phase === 'carousel' && room.carouselRoundKey !== tl.index) {
      room.carouselRoundKey = tl.index;
      room.carouselOffers = buildCarouselOffers(ROUND_SCHEDULE[tl.index]?.stage ?? 2);
      room.updatedAt = Date.now();
      this.broadcastRoom(room);
    }
  }

  public getLiveStatus(): {
    waiting: boolean;
    code: string | null;
    startAt: number | null;
    playerCount: number;
    serverNow: number;
  } {
    for (const room of this.rooms.values()) {
      if (room.isLive && room.status === 'waiting') {
        return {
          waiting: true,
          code: room.code,
          startAt: room.startAt,
          playerCount: room.players.length,
          serverNow: Date.now(),
        };
      }
    }
    return { waiting: false, code: null, startAt: null, playerCount: 0, serverNow: Date.now() };
  }

  public dispose(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.carouselTimer) {
      clearInterval(this.carouselTimer);
      this.carouselTimer = null;
    }
    for (const room of this.rooms.values()) {
      if (room.startTimer) {
        clearTimeout(room.startTimer);
        room.startTimer = null;
      }
    }
    this.wss?.close();
    this.wss = null;
  }

  private send(ws: WebSocket, payload: Record<string, unknown>): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  private broadcastRoom(room: InternalRoom, extraEvent?: Record<string, unknown>): void {
    const publicState = toPublicRoom(room);
    for (const meta of this.clients) {
      if (meta.roomCode !== room.code) continue;
      this.send(meta.ws, { type: 'room:state', room: publicState });
      if (extraEvent) {
        this.send(meta.ws, extraEvent);
      }
    }
  }

  private pushSystemMessage(room: InternalRoom, text: string): void {
    const msg: MultiplayerChatMessage = {
      id: `sys_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      senderId: 'system',
      senderName: '시스템',
      senderColor: '#0ac8b9',
      text,
      ts: Date.now(),
      system: true,
    };
    room.chat.push(msg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
  }

  private allowRate(meta: SocketMeta, list: number[], windowMs: number, maxCount: number): boolean {
    const now = Date.now();
    while (list.length > 0 && now - list[0] > windowMs) {
      list.shift();
    }
    if (list.length >= maxCount) return false;
    list.push(now);
    return true;
  }

  private pruneRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && now - room.updatedAt > ROOM_IDLE_TTL_MS) {
        if (room.startTimer) {
          clearTimeout(room.startTimer);
          room.startTimer = null;
        }
        this.rooms.delete(code);
      }
    }
  }

  private handleRawMessage(meta: SocketMeta, raw: unknown): void {
    if (!this.allowRate(meta, meta.eventTimestamps, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_EVENTS)) {
      this.send(meta.ws, { type: 'error', message: '요청이 너무 빠릅니다. 잠시 후 다시 시도해 주세요.' });
      return;
    }

    let msg: Record<string, unknown>;
    try {
      const text = typeof raw === 'string' ? raw : Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw);
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      msg = parsed as Record<string, unknown>;
    } catch {
      this.send(meta.ws, { type: 'error', message: '잘못된 요청 형식입니다.' });
      return;
    }

    const type = msg.type;
    if (type === 'room:create') this.onCreateRoom(meta, msg);
    else if (type === 'live:join') this.onJoinLive(meta, msg);
    else if (type === 'room:join') this.onJoinRoom(meta, msg);
    else if (type === 'room:reconnect') this.onReconnect(meta, msg);
    else if (type === 'room:leave') this.onLeaveRoom(meta);
    else if (type === 'room:ready') this.onToggleReady(meta, msg);
    else if (type === 'room:start') this.onStartMatch(meta);
    else if (type === 'room:setAiFill') this.onSetAiFill(meta, msg);
    else if (type === 'carousel:pick') this.onCarouselPick(meta, msg);
    else if (type === 'match:state') this.onMatchState(meta, msg);
    else if (type === 'chat:send') this.onChatSend(meta, msg);
  }

  private onCreateRoom(meta: SocketMeta, msg: Record<string, unknown>): void {
    this.pruneRooms();
    if (this.rooms.size >= MAX_ROOMS) {
      this.send(meta.ws, { type: 'error', message: '현재 대기방이 가득 찼습니다. 잠시 후 다시 시도해 주세요.' });
      return;
    }
    this.detachFromCurrentRoom(meta, false);

    const existing = new Set(this.rooms.keys());
    const code = generateRoomCode(existing);
    const playerName = sanitizeText(msg.playerName, 14, '전략가');
    const roomName = sanitizeText(msg.roomName, 24, `${playerName}의 방`);
    const maxPlayers = clampInt(msg.maxPlayers, 2, 8, 8);
    const isPublic = msg.isPublic !== false;
    const aiFill = msg.aiFill === true;

    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const token = crypto.randomBytes(24).toString('hex');

    const host: InternalPlayer = {
      id: playerId,
      token,
      name: playerName,
      avatarColor: PLAYER_COLORS[0],
      avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[0]),
      isHost: true,
      ready: true,
      connected: true,
      hp: 100,
      level: 2,
      gold: 6,
      streak: 0,
      eliminated: false,
      boardUnits: [],
    };

    const room: InternalRoom = {
      code,
      name: roomName,
      hostId: playerId,
      maxPlayers,
      isPublic,
      status: 'waiting',
      isLive: false,
      aiFill,
      startAt: null,
      startedAt: null,
      startTimer: null,
      players: [host],
      carouselOffers: buildCarouselOffers(),
      carouselRoundKey: null,
      chat: [],
      updatedAt: Date.now(),
    };
    this.pushSystemMessage(room, `${playerName}님이 방을 생성했습니다. (코드: ${code})`);

    this.rooms.set(code, room);
    meta.roomCode = code;
    meta.playerId = playerId;

    this.send(meta.ws, {
      type: 'room:joined',
      selfId: playerId,
      token,
      room: toPublicRoom(room),
    });
  }

  private scheduleRoomStart(room: InternalRoom): void {
    if (room.startTimer) {
      clearTimeout(room.startTimer);
      room.startTimer = null;
    }
    if (!room.startAt) return;
    const delay = Math.max(0, room.startAt - Date.now());
    room.startTimer = setTimeout(() => {
      room.startTimer = null;
      const current = this.rooms.get(room.code);
      if (!current || current.status !== 'waiting' || current.players.length === 0) return;
      this.beginMatch(current);
    }, delay);
    room.startTimer.unref?.();
  }

  private beginMatch(room: InternalRoom): void {
    room.status = 'playing';
    room.startedAt = Date.now();
    room.startAt = room.startedAt;
    room.carouselOffers = buildCarouselOffers();
    room.carouselRoundKey = null;
    room.updatedAt = Date.now();
    for (const p of room.players) {
      p.hp = 100;
      p.level = 1;
      p.gold = 0;
      p.streak = 0;
      p.eliminated = false;
      p.boardUnits = [];
    }
    this.pushSystemMessage(
      room,
      room.isLive
        ? '전체 라이브 매치가 시작되었습니다! 모든 플레이어가 같은 라운드를 실시간으로 진행합니다.'
        : '대전이 시작되었습니다! 모든 플레이어가 같은 라운드를 실시간으로 진행합니다.',
    );
    this.broadcastRoom(room, { type: 'room:started', room: toPublicRoom(room) });
  }

  private onJoinLive(meta: SocketMeta, msg: Record<string, unknown>): void {
    this.pruneRooms();
    const playerName = sanitizeText(msg.playerName, 14, '전략가');
    const requestedAiFill = msg.aiFill === true;
    let live: InternalRoom | undefined;
    for (const room of this.rooms.values()) {
      if (room.isLive && room.status === 'waiting' && room.players.length < room.maxPlayers) {
        live = room;
        break;
      }
    }

    this.detachFromCurrentRoom(meta, false);

    if (!live) {
      if (this.rooms.size >= MAX_ROOMS) {
        this.send(meta.ws, { type: 'error', message: '현재 대기방이 가득 찼습니다. 잠시 후 다시 시도해 주세요.' });
        return;
      }
      const code = generateRoomCode(new Set(this.rooms.keys()));
      const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
      const token = crypto.randomBytes(24).toString('hex');
      const host: InternalPlayer = {
        id: playerId,
        token,
        name: playerName,
        avatarColor: PLAYER_COLORS[0],
        avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[0]),
        isHost: true,
        ready: true,
        connected: true,
        hp: 100,
        level: 1,
        gold: 0,
        streak: 0,
        eliminated: false,
        boardUnits: [],
      };
      const room: InternalRoom = {
        code,
        name: '전체 라이브 매치',
        hostId: playerId,
        maxPlayers: 8,
        isPublic: true,
        status: 'waiting',
        isLive: true,
        aiFill: requestedAiFill,
        startAt: Date.now() + LIVE_WAIT_MS,
        startedAt: null,
        startTimer: null,
        players: [host],
        carouselOffers: buildCarouselOffers(),
        carouselRoundKey: null,
        chat: [],
        updatedAt: Date.now(),
      };
      this.pushSystemMessage(
        room,
        `전체 라이브 매치가 열렸습니다. ${Math.round(LIVE_WAIT_MS / 1000)}초 뒤 모두 같은 시간에 시작합니다!`,
      );
      this.rooms.set(code, room);
      meta.roomCode = code;
      meta.playerId = playerId;
      this.scheduleRoomStart(room);
      this.send(meta.ws, {
        type: 'room:joined',
        selfId: playerId,
        token,
        room: toPublicRoom(room),
      });
      return;
    }

    const slotIdx = live.players.length;
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const token = crypto.randomBytes(24).toString('hex');
    const player: InternalPlayer = {
      id: playerId,
      token,
      name: playerName,
      avatarColor: PLAYER_COLORS[slotIdx % PLAYER_COLORS.length],
      avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[slotIdx % TACTICIAN_AVATAR_URLS.length]),
      isHost: false,
      ready: true,
      connected: true,
      hp: 100,
      level: 1,
      gold: 0,
      streak: 0,
      eliminated: false,
      boardUnits: [],
    };
    live.players.push(player);
    live.updatedAt = Date.now();
    this.pushSystemMessage(live, `${playerName}님이 라이브 매치에 참가했습니다.`);
    meta.roomCode = live.code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: 'room:joined',
      selfId: playerId,
      token,
      room: toPublicRoom(live),
    });
    this.broadcastRoom(live);
  }

  private onJoinRoom(meta: SocketMeta, msg: Record<string, unknown>): void {
    const code = validateRoomCode(msg.code);
    if (!code) {
      this.send(meta.ws, { type: 'error', message: '올바른 6자리 방 코드를 입력하세요.' });
      return;
    }
    const room = this.rooms.get(code);
    if (!room) {
      this.send(meta.ws, { type: 'error', message: '존재하지 않는 방 코드입니다.' });
      return;
    }
    if (room.status !== 'waiting') {
      this.send(meta.ws, { type: 'error', message: '이미 게임이 시작된 방입니다.' });
      return;
    }
    if (room.players.length >= room.maxPlayers) {
      this.send(meta.ws, { type: 'error', message: '방 인원이 가득 찼습니다.' });
      return;
    }

    this.detachFromCurrentRoom(meta, false);

    const playerName = sanitizeText(msg.playerName, 14, '전략가');
    const slotIdx = room.players.length;
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const token = crypto.randomBytes(24).toString('hex');

    const player: InternalPlayer = {
      id: playerId,
      token,
      name: playerName,
      avatarColor: PLAYER_COLORS[slotIdx % PLAYER_COLORS.length],
      avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[slotIdx % TACTICIAN_AVATAR_URLS.length]),
      isHost: false,
      ready: false,
      connected: true,
      hp: 100,
      level: 2,
      gold: 6,
      streak: 0,
      eliminated: false,
      boardUnits: [],
    };

    room.players.push(player);
    room.updatedAt = Date.now();
    this.pushSystemMessage(room, `${playerName}님이 입장했습니다.`);

    meta.roomCode = code;
    meta.playerId = playerId;

    this.send(meta.ws, {
      type: 'room:joined',
      selfId: playerId,
      token,
      room: toPublicRoom(room),
    });
    this.broadcastRoom(room);
  }

  private onReconnect(meta: SocketMeta, msg: Record<string, unknown>): void {
    const code = validateRoomCode(msg.code);
    const playerId = sanitizeText(msg.playerId, 32);
    const token = typeof msg.token === 'string' ? msg.token : '';
    if (!code || !playerId || !token) {
      this.send(meta.ws, { type: 'error', message: '재연결 정보가 올바르지 않습니다.' });
      return;
    }
    const room = this.rooms.get(code);
    const player = room?.players.find((p) => p.id === playerId);
    if (!room || !player || !tokensEqual(player.token, token)) {
      this.send(meta.ws, { type: 'error', message: '방 세션이 만료되었습니다.' });
      return;
    }

    player.connected = true;
    room.updatedAt = Date.now();
    meta.roomCode = code;
    meta.playerId = playerId;

    this.send(meta.ws, {
      type: 'room:joined',
      selfId: playerId,
      token: player.token,
      room: toPublicRoom(room),
    });
    this.broadcastRoom(room);
  }

  private onLeaveRoom(meta: SocketMeta): void {
    this.detachFromCurrentRoom(meta, true);
    this.send(meta.ws, { type: 'room:left' });
  }

  private onToggleReady(meta: SocketMeta, msg: Record<string, unknown>): void {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : undefined;
    if (!room || !meta.playerId || room.status !== 'waiting') return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player || player.isHost) return;
    player.ready = typeof msg.ready === 'boolean' ? msg.ready : !player.ready;
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }

  private onStartMatch(meta: SocketMeta): void {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : undefined;
    if (!room || !meta.playerId) return;
    if (room.hostId !== meta.playerId) {
      this.send(meta.ws, { type: 'error', message: '방장만 게임을 시작할 수 있습니다.' });
      return;
    }
    if (room.status !== 'waiting') return;
    if (room.isLive) return; // live rooms start automatically at their scheduled time
    if (room.startAt) return; // synchronized countdown already running

    room.startAt = Date.now() + ROOM_START_COUNTDOWN_MS;
    room.updatedAt = Date.now();
    this.pushSystemMessage(
      room,
      `모두 같은 시간에 시작합니다! ${Math.round(ROOM_START_COUNTDOWN_MS / 1000)}초 후 대전이 시작됩니다.`,
    );
    this.scheduleRoomStart(room);
    this.broadcastRoom(room);
  }

  private onSetAiFill(meta: SocketMeta, msg: Record<string, unknown>): void {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : undefined;
    if (!room || !meta.playerId) return;
    if (room.hostId !== meta.playerId) {
      this.send(meta.ws, { type: 'error', message: '방장만 AI 설정을 바꿀 수 있습니다.' });
      return;
    }
    if (room.status !== 'waiting') return;
    room.aiFill = msg.enabled === true;
    room.updatedAt = Date.now();
    this.pushSystemMessage(room, `AI 상대 채우기: ${room.aiFill ? '켬' : '끔'}`);
    this.broadcastRoom(room);
  }

  private onCarouselPick(meta: SocketMeta, msg: Record<string, unknown>): void {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : undefined;
    if (!room || !meta.playerId || room.status !== 'playing') return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;

    const offerId = sanitizeText(msg.offerId, 24);
    // Live rooms: the shared clock decides the carousel round, and players are released
    // lowest HP first (1.6s apart), so early picks from higher-HP seats are rejected.
    if (room.isLive && room.startedAt) {
      this.syncLiveCarouselRound(room);
      const elapsed = Math.max(0, (Date.now() - room.startedAt) / 1000);
      const tl = getLiveTimelineState(elapsed);
      if (tl.phase !== 'carousel') {
        this.send(meta.ws, { type: 'carousel:rejected', offerId });
        return;
      }
      const order = [...room.players.filter((p) => !p.eliminated)].sort((a, b) => a.hp - b.hp);
      const idx = order.findIndex((p) => p.id === player.id);
      const elapsedInRound = tl.totalSec - tl.remainingSec;
      if (idx >= 0 && elapsedInRound + 0.35 < idx * CAROUSEL_RELEASE_STEP_SEC) {
        this.send(meta.ws, { type: 'carousel:rejected', offerId });
        return;
      }
    }
    const offer = room.carouselOffers.find((o) => o.id === offerId);
    if (!offer || offer.taken) {
      this.send(meta.ws, { type: 'carousel:rejected', offerId });
      return;
    }
    offer.taken = true;
    offer.takenBy = player.name;
    room.updatedAt = Date.now();
    this.broadcastRoom(room, { type: 'carousel:claimed', offerId, playerId: player.id, playerName: player.name });
  }

  private onMatchState(meta: SocketMeta, msg: Record<string, unknown>): void {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : undefined;
    if (!room || !meta.playerId || room.status !== 'playing') return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;

    player.hp = clampInt(msg.hp, 0, 100, player.hp);
    player.level = clampInt(msg.level, 1, 9, player.level);
    player.gold = clampInt(msg.gold, 0, 999, player.gold);
    player.streak = clampInt(msg.streak, -20, 20, player.streak);
    player.eliminated = player.hp <= 0 || Boolean(msg.eliminated);
    if (Array.isArray(msg.boardUnits)) {
      player.boardUnits = sanitizeBoardUnits(msg.boardUnits);
    }
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }

  private onChatSend(meta: SocketMeta, msg: Record<string, unknown>): void {
    if (!this.allowRate(meta, meta.chatTimestamps, CHAT_RATE_WINDOW_MS, CHAT_RATE_MAX)) {
      this.send(meta.ws, { type: 'error', message: '채팅을 너무 빠르게 보내고 있습니다.' });
      return;
    }
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : undefined;
    if (!room || !meta.playerId) return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;

    const text = sanitizeText(msg.text, 160);
    if (!text) return;

    const chatMsg: MultiplayerChatMessage = {
      id: `m_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      senderId: player.id,
      senderName: player.name,
      senderColor: player.avatarColor,
      text,
      ts: Date.now(),
    };
    room.chat.push(chatMsg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }

  private handleDisconnect(meta: SocketMeta): void {
    this.clients.delete(meta);
    if (!meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    if (!room) return;

    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;

    if (room.status === 'waiting') {
      this.detachFromCurrentRoom(meta, true);
    } else {
      player.connected = false;
      room.updatedAt = Date.now();
      this.broadcastRoom(room);
    }
  }

  private detachFromCurrentRoom(meta: SocketMeta, notify: boolean): void {
    if (!meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    const oldPlayerId = meta.playerId;
    meta.roomCode = null;
    meta.playerId = null;
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === oldPlayerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);
    room.updatedAt = Date.now();

    if (room.players.length === 0) {
      if (room.startTimer) {
        clearTimeout(room.startTimer);
        room.startTimer = null;
      }
      this.rooms.delete(room.code);
      return;
    }

    if (room.hostId === removed.id) {
      room.hostId = room.players[0].id;
      room.players[0].isHost = true;
      room.players[0].ready = true;
      this.pushSystemMessage(room, `${room.players[0].name}님이 새로운 방장이 되었습니다.`);
    }
    if (notify) {
      this.pushSystemMessage(room, `${removed.name}님이 퇴장했습니다.`);
      this.broadcastRoom(room);
    }
  }
}
