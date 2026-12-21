// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

// src/server/multiplayer.ts
import crypto from "crypto";
import { WebSocket, WebSocketServer } from "ws";
var ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var ROOM_CODE_RE = /^[A-Z0-9]{6}$/;
var MAX_ROOMS = 100;
var MAX_CHAT_HISTORY = 50;
var MAX_BOARD_UNITS = 12;
var ROOM_IDLE_TTL_MS = 30 * 60 * 1e3;
var HEARTBEAT_INTERVAL_MS = 25e3;
var RATE_LIMIT_WINDOW_MS = 2e3;
var RATE_LIMIT_MAX_EVENTS = 30;
var CHAT_RATE_WINDOW_MS = 3e3;
var CHAT_RATE_MAX = 5;
var TACTICIAN_AVATAR_URLS = [
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_penguknight_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_choncc_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_balldragon_base_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_sgcat_wizarddango_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_darkstar_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_divine_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_bellswayer_classic_tier1.png"
];
var PLAYER_COLORS = [
  "#0ac8b9",
  "#f0c75e",
  "#ff6f91",
  "#64d17a",
  "#5ca9ff",
  "#c084fc",
  "#f28238",
  "#7ee8fa"
];
var CAROUSEL_POOL = [
  { champId: "DA_Gnar19", itemId: "DA_Component_BFSword" },
  { champId: "DA_Lillia19", itemId: "DA_Component_ChainVest" },
  { champId: "DA_Kayn19", itemId: "DA_Component_GiantsBelt" },
  { champId: "DA_Taric19", itemId: "DA_Component_NeedlesslyLargeRod" },
  { champId: "DA_Zoe19", itemId: "DA_Component_NegatronCloak" },
  { champId: "DA_Olaf19", itemId: "DA_Component_RecurveBow" },
  { champId: "DA_Katarina19", itemId: "DA_Component_SparringGloves" },
  { champId: "DA_Yunara19", itemId: "DA_Component_TearOfTheGoddess" }
];
function wrapProxied(url) {
  return `/api/img?url=${encodeURIComponent(url)}`;
}
function sanitizeText(input, maxLen, fallback = "") {
  if (typeof input !== "string") return fallback;
  const cleaned = input.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLen);
  return cleaned || fallback;
}
function validateRoomCode(input) {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase();
  return ROOM_CODE_RE.test(code) ? code : null;
}
function generateRoomCode(existing) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}
function clampInt(input, min, max, fallback) {
  const n = typeof input === "number" ? input : Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}
function sanitizeBoardUnits(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (let i = 0; i < Math.min(raw.length, MAX_BOARD_UNITS); i++) {
    const u = raw[i];
    if (!u || typeof u !== "object") continue;
    const rec = u;
    const champId = sanitizeText(rec.champId, 48);
    if (!champId || !/^[A-Za-z0-9_]+$/.test(champId)) continue;
    const uid = sanitizeText(rec.uid, 32, `u_${i}`);
    const starRaw = clampInt(rec.star, 1, 3, 1);
    const star = starRaw === 3 ? 3 : starRaw === 2 ? 2 : 1;
    const col = clampInt(rec.col, 0, 6, 3);
    const row = clampInt(rec.row, 4, 7, 5);
    const itemsRaw = Array.isArray(rec.items) ? rec.items : [];
    const items = [];
    for (const it of itemsRaw.slice(0, 3)) {
      const id = sanitizeText(it, 64);
      if (id && /^[A-Za-z0-9_]+$/.test(id)) items.push(id);
    }
    out.push({
      uid,
      champId,
      star,
      location: "board",
      col,
      row,
      benchIndex: -1,
      items
    });
  }
  return out;
}
function tokensEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
function buildCarouselOffers() {
  return CAROUSEL_POOL.map((entry, idx) => ({
    id: `car_${idx}`,
    champId: entry.champId,
    itemId: entry.itemId,
    taken: false
  }));
}
function toPublicRoom(room) {
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    maxPlayers: room.maxPlayers,
    isPublic: room.isPublic,
    status: room.status,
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
      boardUnits: p.boardUnits
    })),
    carouselOffers: room.carouselOffers.map((o) => ({ ...o })),
    chat: room.chat.slice(-MAX_CHAT_HISTORY)
  };
}
function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  let originHost;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const forwardedHost = req.headers["x-forwarded-host"];
  const hostHeader = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost ?? req.headers.host;
  if (!hostHeader) return false;
  const expected = hostHeader.split(",")[0].trim().toLowerCase();
  return originHost === expected;
}
var MultiplayerRoomServer = class {
  constructor() {
    this.rooms = /* @__PURE__ */ new Map();
    this.clients = /* @__PURE__ */ new Set();
    this.wss = null;
    this.heartbeatTimer = null;
  }
  listPublicRooms() {
    this.pruneRooms();
    const out = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic || room.status !== "waiting") continue;
      if (room.players.length >= room.maxPlayers) continue;
      const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
      out.push({
        code: room.code,
        name: room.name,
        hostName: host?.name ?? "\uD638\uC2A4\uD2B8",
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers,
        status: room.status,
        isPublic: room.isPublic
      });
    }
    return out.sort((a, b) => b.playerCount - a.playerCount).slice(0, 30);
  }
  attach(httpServer) {
    const wss = new WebSocketServer({
      noServer: true,
      maxPayload: 16 * 1024
    });
    this.wss = wss;
    httpServer.on("upgrade", (req, socket, head) => {
      const reqUrl = new URL(req.url ?? "/", "http://localhost");
      if (reqUrl.pathname !== "/ws") {
        return;
      }
      if (!isSameOriginRequest(req)) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    });
    wss.on("connection", (ws) => {
      const meta = {
        ws,
        roomCode: null,
        playerId: null,
        alive: true,
        eventTimestamps: [],
        chatTimestamps: []
      };
      this.clients.add(meta);
      ws.on("pong", () => {
        meta.alive = true;
      });
      ws.on("message", (data) => {
        this.handleRawMessage(meta, data);
      });
      ws.on("close", () => {
        this.handleDisconnect(meta);
      });
      ws.on("error", () => {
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
  }
  dispose() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.wss?.close();
    this.wss = null;
  }
  send(ws, payload) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }
  broadcastRoom(room, extraEvent) {
    const publicState = toPublicRoom(room);
    for (const meta of this.clients) {
      if (meta.roomCode !== room.code) continue;
      this.send(meta.ws, { type: "room:state", room: publicState });
      if (extraEvent) {
        this.send(meta.ws, extraEvent);
      }
    }
  }
  pushSystemMessage(room, text) {
    const msg = {
      id: `sys_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      senderId: "system",
      senderName: "\uC2DC\uC2A4\uD15C",
      senderColor: "#0ac8b9",
      text,
      ts: Date.now(),
      system: true
    };
    room.chat.push(msg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
  }
  allowRate(meta, list, windowMs, maxCount) {
    const now = Date.now();
    while (list.length > 0 && now - list[0] > windowMs) {
      list.shift();
    }
    if (list.length >= maxCount) return false;
    list.push(now);
    return true;
  }
  pruneRooms() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && now - room.updatedAt > ROOM_IDLE_TTL_MS) {
        this.rooms.delete(code);
      }
    }
  }
  handleRawMessage(meta, raw) {
    if (!this.allowRate(meta, meta.eventTimestamps, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_EVENTS)) {
      this.send(meta.ws, { type: "error", message: "\uC694\uCCAD\uC774 \uB108\uBB34 \uBE60\uB985\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
      return;
    }
    let msg;
    try {
      const text = typeof raw === "string" ? raw : Buffer.isBuffer(raw) ? raw.toString("utf8") : String(raw);
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      msg = parsed;
    } catch {
      this.send(meta.ws, { type: "error", message: "\uC798\uBABB\uB41C \uC694\uCCAD \uD615\uC2DD\uC785\uB2C8\uB2E4." });
      return;
    }
    const type = msg.type;
    if (type === "room:create") this.onCreateRoom(meta, msg);
    else if (type === "room:join") this.onJoinRoom(meta, msg);
    else if (type === "room:reconnect") this.onReconnect(meta, msg);
    else if (type === "room:leave") this.onLeaveRoom(meta);
    else if (type === "room:ready") this.onToggleReady(meta, msg);
    else if (type === "room:start") this.onStartMatch(meta);
    else if (type === "carousel:pick") this.onCarouselPick(meta, msg);
    else if (type === "match:state") this.onMatchState(meta, msg);
    else if (type === "chat:send") this.onChatSend(meta, msg);
  }
  onCreateRoom(meta, msg) {
    this.pruneRooms();
    if (this.rooms.size >= MAX_ROOMS) {
      this.send(meta.ws, { type: "error", message: "\uD604\uC7AC \uB300\uAE30\uBC29\uC774 \uAC00\uB4DD \uCC3C\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
      return;
    }
    this.detachFromCurrentRoom(meta, false);
    const existing = new Set(this.rooms.keys());
    const code = generateRoomCode(existing);
    const playerName = sanitizeText(msg.playerName, 14, "\uC804\uB7B5\uAC00");
    const roomName = sanitizeText(msg.roomName, 24, `${playerName}\uC758 \uBC29`);
    const maxPlayers = clampInt(msg.maxPlayers, 2, 8, 8);
    const isPublic = msg.isPublic !== false;
    const playerId = `p_${crypto.randomBytes(6).toString("hex")}`;
    const token = crypto.randomBytes(24).toString("hex");
    const host = {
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
      boardUnits: []
    };
    const room = {
      code,
      name: roomName,
      hostId: playerId,
      maxPlayers,
      isPublic,
      status: "waiting",
      players: [host],
      carouselOffers: buildCarouselOffers(),
      chat: [],
      updatedAt: Date.now()
    };
    this.pushSystemMessage(room, `${playerName}\uB2D8\uC774 \uBC29\uC744 \uC0DD\uC131\uD588\uC2B5\uB2C8\uB2E4. (\uCF54\uB4DC: ${code})`);
    this.rooms.set(code, room);
    meta.roomCode = code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: "room:joined",
      selfId: playerId,
      token,
      room: toPublicRoom(room)
    });
  }
  onJoinRoom(meta, msg) {
    const code = validateRoomCode(msg.code);
    if (!code) {
      this.send(meta.ws, { type: "error", message: "\uC62C\uBC14\uB978 6\uC790\uB9AC \uBC29 \uCF54\uB4DC\uB97C \uC785\uB825\uD558\uC138\uC694." });
      return;
    }
    const room = this.rooms.get(code);
    if (!room) {
      this.send(meta.ws, { type: "error", message: "\uC874\uC7AC\uD558\uC9C0 \uC54A\uB294 \uBC29 \uCF54\uB4DC\uC785\uB2C8\uB2E4." });
      return;
    }
    if (room.status !== "waiting") {
      this.send(meta.ws, { type: "error", message: "\uC774\uBBF8 \uAC8C\uC784\uC774 \uC2DC\uC791\uB41C \uBC29\uC785\uB2C8\uB2E4." });
      return;
    }
    if (room.players.length >= room.maxPlayers) {
      this.send(meta.ws, { type: "error", message: "\uBC29 \uC778\uC6D0\uC774 \uAC00\uB4DD \uCC3C\uC2B5\uB2C8\uB2E4." });
      return;
    }
    this.detachFromCurrentRoom(meta, false);
    const playerName = sanitizeText(msg.playerName, 14, "\uC804\uB7B5\uAC00");
    const slotIdx = room.players.length;
    const playerId = `p_${crypto.randomBytes(6).toString("hex")}`;
    const token = crypto.randomBytes(24).toString("hex");
    const player = {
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
      boardUnits: []
    };
    room.players.push(player);
    room.updatedAt = Date.now();
    this.pushSystemMessage(room, `${playerName}\uB2D8\uC774 \uC785\uC7A5\uD588\uC2B5\uB2C8\uB2E4.`);
    meta.roomCode = code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: "room:joined",
      selfId: playerId,
      token,
      room: toPublicRoom(room)
    });
    this.broadcastRoom(room);
  }
  onReconnect(meta, msg) {
    const code = validateRoomCode(msg.code);
    const playerId = sanitizeText(msg.playerId, 32);
    const token = typeof msg.token === "string" ? msg.token : "";
    if (!code || !playerId || !token) {
      this.send(meta.ws, { type: "error", message: "\uC7AC\uC5F0\uACB0 \uC815\uBCF4\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." });
      return;
    }
    const room = this.rooms.get(code);
    const player = room?.players.find((p) => p.id === playerId);
    if (!room || !player || !tokensEqual(player.token, token)) {
      this.send(meta.ws, { type: "error", message: "\uBC29 \uC138\uC158\uC774 \uB9CC\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4." });
      return;
    }
    player.connected = true;
    room.updatedAt = Date.now();
    meta.roomCode = code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: "room:joined",
      selfId: playerId,
      token: player.token,
      room: toPublicRoom(room)
    });
    this.broadcastRoom(room);
  }
  onLeaveRoom(meta) {
    this.detachFromCurrentRoom(meta, true);
    this.send(meta.ws, { type: "room:left" });
  }
  onToggleReady(meta, msg) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId || room.status !== "waiting") return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player || player.isHost) return;
    player.ready = typeof msg.ready === "boolean" ? msg.ready : !player.ready;
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }
  onStartMatch(meta) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId) return;
    if (room.hostId !== meta.playerId) {
      this.send(meta.ws, { type: "error", message: "\uBC29\uC7A5\uB9CC \uAC8C\uC784\uC744 \uC2DC\uC791\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." });
      return;
    }
    if (room.status !== "waiting") return;
    room.status = "playing";
    room.carouselOffers = buildCarouselOffers();
    room.updatedAt = Date.now();
    for (const p of room.players) {
      p.hp = 100;
      p.level = 2;
      p.gold = 6;
      p.streak = 0;
      p.eliminated = false;
      p.boardUnits = [];
    }
    this.pushSystemMessage(room, "\uB300\uC804\uC774 \uC2DC\uC791\uB418\uC5C8\uC2B5\uB2C8\uB2E4! \uBE48 \uC790\uB9AC\uB294 AI \uC804\uB7B5\uAC00\uB85C \uCC44\uC6CC\uC9D1\uB2C8\uB2E4.");
    this.broadcastRoom(room, { type: "room:started", room: toPublicRoom(room) });
  }
  onCarouselPick(meta, msg) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId || room.status !== "playing") return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    const offerId = sanitizeText(msg.offerId, 24);
    const offer = room.carouselOffers.find((o) => o.id === offerId);
    if (!offer || offer.taken) {
      this.send(meta.ws, { type: "carousel:rejected", offerId });
      return;
    }
    offer.taken = true;
    offer.takenBy = player.name;
    room.updatedAt = Date.now();
    this.broadcastRoom(room, { type: "carousel:claimed", offerId, playerId: player.id, playerName: player.name });
  }
  onMatchState(meta, msg) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId || room.status !== "playing") return;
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
  onChatSend(meta, msg) {
    if (!this.allowRate(meta, meta.chatTimestamps, CHAT_RATE_WINDOW_MS, CHAT_RATE_MAX)) {
      this.send(meta.ws, { type: "error", message: "\uCC44\uD305\uC744 \uB108\uBB34 \uBE60\uB974\uAC8C \uBCF4\uB0B4\uACE0 \uC788\uC2B5\uB2C8\uB2E4." });
      return;
    }
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId) return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    const text = sanitizeText(msg.text, 160);
    if (!text) return;
    const chatMsg = {
      id: `m_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      senderId: player.id,
      senderName: player.name,
      senderColor: player.avatarColor,
      text,
      ts: Date.now()
    };
    room.chat.push(chatMsg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }
  handleDisconnect(meta) {
    this.clients.delete(meta);
    if (!meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    if (room.status === "waiting") {
      this.detachFromCurrentRoom(meta, true);
    } else {
      player.connected = false;
      room.updatedAt = Date.now();
      this.broadcastRoom(room);
    }
  }
  detachFromCurrentRoom(meta, notify) {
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
      this.rooms.delete(room.code);
      return;
    }
    if (room.hostId === removed.id) {
      room.hostId = room.players[0].id;
      room.players[0].isHost = true;
      room.players[0].ready = true;
      this.pushSystemMessage(room, `${room.players[0].name}\uB2D8\uC774 \uC0C8\uB85C\uC6B4 \uBC29\uC7A5\uC774 \uB418\uC5C8\uC2B5\uB2C8\uB2E4.`);
    }
    if (notify) {
      this.pushSystemMessage(room, `${removed.name}\uB2D8\uC774 \uD1F4\uC7A5\uD588\uC2B5\uB2C8\uB2E4.`);
      this.broadcastRoom(room);
    }
  }
};

// server.ts
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var PROJECT_ROOT = IS_PROD ? path.resolve(__dirname, "..") : __dirname;
var DEPLOY_ZIP_PATH = path.join(PROJECT_ROOT, "tft-3d-arena-server.zip");
var ALLOWED_IMG_HOSTS = /* @__PURE__ */ new Map([
  ["cdn.lolchess.gg", ["/upload/images/", "/images/tft/"]],
  ["raw.communitydragon.org", ["/latest/"]],
  ["ddragon.leagueoflegends.com", ["/cdn/"]]
]);
var ALLOWED_CONTENT_TYPE_RE = /^image\/(png|jpeg|jpg|webp|svg\+xml|gif)(;|$)/i;
var MAX_URL_LENGTH = 500;
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var MAX_REDIRECTS = 2;
var FETCH_TIMEOUT_MS = 8e3;
var MAX_CACHE_ENTRIES = 450;
var CACHE_TTL_MS = 24 * 60 * 60 * 1e3;
var imageCache = /* @__PURE__ */ new Map();
function parseAllowedImageUrl(raw) {
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port !== "" && parsed.port !== "443") return null;
  const hostname = parsed.hostname.toLowerCase();
  const allowedPrefixes = ALLOWED_IMG_HOSTS.get(hostname);
  if (!allowedPrefixes) return null;
  const pathname = parsed.pathname;
  if (pathname.includes("..") || pathname.includes("\\")) return null;
  if (!allowedPrefixes.some((prefix) => pathname.startsWith(prefix))) return null;
  return parsed;
}
function getCached(key) {
  const entry = imageCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    imageCache.delete(key);
    return null;
  }
  imageCache.delete(key);
  imageCache.set(key, entry);
  return entry;
}
function setCached(key, buf, contentType) {
  if (buf.byteLength > 2 * 1024 * 1024) return;
  while (imageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imageCache.keys().next().value;
    if (!oldestKey) break;
    imageCache.delete(oldestKey);
  }
  imageCache.set(key, {
    buf,
    contentType,
    expiresAt: Date.now() + CACHE_TTL_MS
  });
}
async function fetchAllowedImage(startUrl) {
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(current.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TFT3DArena/1.0)",
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8"
      }
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error("upstream_redirect_rejected");
      }
      const nextRaw = new URL(location, current).toString();
      const nextAllowed = parseAllowedImageUrl(nextRaw);
      if (!nextAllowed) {
        throw new Error("upstream_redirect_blocked");
      }
      current = nextAllowed;
      continue;
    }
    if (!res.ok) {
      const err = new Error(`upstream_${res.status}`);
      err.status = res.status === 404 ? 404 : 502;
      throw err;
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!ALLOWED_CONTENT_TYPE_RE.test(contentType)) {
      throw new Error("invalid_content_type");
    }
    const declaredLen = Number(res.headers.get("content-length") ?? 0);
    if (declaredLen > MAX_IMAGE_BYTES) {
      throw new Error("image_too_large");
    }
    const arrBuf = await res.arrayBuffer();
    if (arrBuf.byteLength > MAX_IMAGE_BYTES) {
      throw new Error("image_too_large");
    }
    return {
      buf: Buffer.from(arrBuf),
      contentType: contentType.split(";")[0].trim().toLowerCase()
    };
  }
  throw new Error("upstream_redirect_limit");
}
function sendImageResponse(res, buf, contentType) {
  res.setHeader("Content-Type", contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=86400");
  if (contentType === "image/svg+xml") {
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  }
  res.status(200).send(buf);
}
async function start() {
  const app = express();
  app.disable("x-powered-by");
  const roomServer = new MultiplayerRoomServer();
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/api/rooms", (_req, res) => {
    res.json({ rooms: roomServer.listPublicRooms() });
  });
  app.get("/api/download/tft-3d-arena-server.zip", (_req, res) => {
    if (!fs.existsSync(DEPLOY_ZIP_PATH)) {
      res.status(404).json({ error: "Archive not found" });
      return;
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "application/zip");
    res.download(DEPLOY_ZIP_PATH, "tft-3d-arena-server.zip");
  });
  app.get("/api/img", async (req, res) => {
    const rawUrl = req.query.url;
    if (typeof rawUrl !== "string") {
      res.status(400).json({ error: "Missing url parameter" });
      return;
    }
    const allowedUrl = parseAllowedImageUrl(rawUrl);
    if (!allowedUrl) {
      res.status(403).json({ error: "URL not permitted" });
      return;
    }
    const cacheKey = allowedUrl.toString();
    const cached = getCached(cacheKey);
    if (cached) {
      sendImageResponse(res, cached.buf, cached.contentType);
      return;
    }
    try {
      const { buf, contentType } = await fetchAllowedImage(allowedUrl);
      setCached(cacheKey, buf, contentType);
      sendImageResponse(res, buf, contentType);
    } catch (err) {
      const status = err.status ?? 502;
      res.status(status).json({ error: "Image unavailable" });
    }
  });
  if (IS_PROD) {
    const distDir = path.join(PROJECT_ROOT, "dist");
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const httpServer = http.createServer(app);
  roomServer.attach(httpServer);
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}
start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
