import {
  MultiplayerRoomState,
  MultiplayerRoomSummary,
  OwnedUnit,
} from './types';

export interface MultiplayerCallbacks {
  onJoined: (room: MultiplayerRoomState, selfId: string) => void;
  onRoomState: (room: MultiplayerRoomState) => void;
  onStarted: (room: MultiplayerRoomState) => void;
  onLeft: () => void;
  onCarouselClaimed: (offerId: string, playerId: string, playerName: string) => void;
  onCarouselRejected: (offerId: string) => void;
  onError: (message: string) => void;
  onConnectionChange: (connected: boolean) => void;
}

export interface CreateRoomParams {
  playerName: string;
  roomName: string;
  maxPlayers: number;
  isPublic: boolean;
  aiFill: boolean;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private shouldReconnect = false;
  private reconnectAttempt = 0;
  // Server clock offset so live countdowns are identical on every client.
  private clockOffset = 0;

  // Kept strictly in JS memory (never written to localStorage/sessionStorage)
  private roomCode: string | null = null;
  private selfId: string | null = null;
  private token: string | null = null;
  private pendingQueue: Array<Record<string, unknown>> = [];

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public getSelfId(): string | null {
    return this.selfId;
  }

  public now(): number {
    return Date.now() + this.clockOffset;
  }

  public joinLive(playerName: string, aiFill = false): void {
    this.shouldReconnect = false;
    this.sendPayload({ type: 'live:join', playerName, aiFill });
  }

  public async listPublicRooms(): Promise<MultiplayerRoomSummary[]> {
    try {
      const res = await fetch('/api/rooms', { cache: 'no-store' });
      if (!res.ok) return [];
      const data = (await res.json()) as { rooms?: MultiplayerRoomSummary[] };
      return Array.isArray(data.rooms) ? data.rooms : [];
    } catch {
      return [];
    }
  }

  private getWsUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  private ensureSocket(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.callbacks.onConnectionChange(true);

      if (this.roomCode && this.selfId && this.token) {
        ws.send(
          JSON.stringify({
            type: 'room:reconnect',
            code: this.roomCode,
            playerId: this.selfId,
            token: this.token,
          }),
        );
      }

      const queued = this.pendingQueue.splice(0, this.pendingQueue.length);
      for (const item of queued) {
        ws.send(JSON.stringify(item));
      }
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const roomClock = (msg.room as { serverNow?: number } | undefined)?.serverNow;
      const srvNow = typeof msg.serverNow === 'number' ? msg.serverNow : roomClock;
      if (typeof srvNow === 'number' && Number.isFinite(srvNow)) {
        this.clockOffset = srvNow - Date.now();
      }

      switch (msg.type) {
        case 'room:joined': {
          const room = msg.room as MultiplayerRoomState;
          const selfId = String(msg.selfId ?? '');
          const token = typeof msg.token === 'string' ? msg.token : null;
          this.roomCode = room.code;
          this.selfId = selfId;
          if (token) this.token = token;
          this.shouldReconnect = true;
          this.callbacks.onJoined(room, selfId);
          break;
        }
        case 'room:state': {
          const room = msg.room as MultiplayerRoomState;
          this.callbacks.onRoomState(room);
          break;
        }
        case 'room:started': {
          const room = msg.room as MultiplayerRoomState;
          this.callbacks.onStarted(room);
          break;
        }
        case 'room:left': {
          this.clearSession();
          this.callbacks.onLeft();
          break;
        }
        case 'carousel:claimed': {
          this.callbacks.onCarouselClaimed(
            String(msg.offerId ?? ''),
            String(msg.playerId ?? ''),
            String(msg.playerName ?? ''),
          );
          break;
        }
        case 'carousel:rejected': {
          this.callbacks.onCarouselRejected(String(msg.offerId ?? ''));
          break;
        }
        case 'error': {
          this.callbacks.onError(String(msg.message ?? '오류가 발생했습니다.'));
          break;
        }
      }
    };

    ws.onclose = () => {
      this.callbacks.onConnectionChange(false);
      this.ws = null;
      if (this.shouldReconnect && this.roomCode && this.token) {
        const delay = Math.min(8000, 1000 * Math.pow(1.6, this.reconnectAttempt));
        this.reconnectAttempt += 1;
        this.reconnectTimer = window.setTimeout(() => {
          this.ensureSocket();
        }, delay);
      }
    };

    ws.onerror = () => {
      // Handled via onclose reconnect flow
    };
  }

  private sendPayload(payload: Record<string, unknown>): void {
    this.ensureSocket();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      this.pendingQueue.push(payload);
    }
  }

  private clearSession(): void {
    this.shouldReconnect = false;
    this.roomCode = null;
    this.selfId = null;
    this.token = null;
    this.pendingQueue = [];
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  public createRoom(params: CreateRoomParams): void {
    this.shouldReconnect = false;
    this.sendPayload({
      type: 'room:create',
      playerName: params.playerName,
      roomName: params.roomName,
      maxPlayers: params.maxPlayers,
      isPublic: params.isPublic,
      aiFill: params.aiFill,
    });
  }

  public joinRoom(code: string, playerName: string): void {
    this.shouldReconnect = false;
    this.sendPayload({
      type: 'room:join',
      code: code.trim().toUpperCase(),
      playerName,
    });
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.roomCode) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.clearSession();
    this.callbacks.onLeft();
  }

  public setReady(ready: boolean): void {
    this.sendPayload({ type: 'room:ready', ready });
  }

  public startMatch(): void {
    this.sendPayload({ type: 'room:start' });
  }

  public setRoomAiFill(enabled: boolean): void {
    this.sendPayload({ type: 'room:setAiFill', enabled });
  }

  public sendChat(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.sendPayload({ type: 'chat:send', text: trimmed });
  }

  public pickCarousel(offerId: string): void {
    this.sendPayload({ type: 'carousel:pick', offerId });
  }

  public pushMatchState(state: {
    hp: number;
    level: number;
    gold: number;
    streak: number;
    eliminated: boolean;
    boardUnits: OwnedUnit[];
  }): void {
    if (!this.roomCode) return;
    this.sendPayload({
      type: 'match:state',
      hp: state.hp,
      level: state.level,
      gold: state.gold,
      streak: state.streak,
      eliminated: state.eliminated,
      boardUnits: state.boardUnits,
    });
  }

  public dispose(): void {
    this.clearSession();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
