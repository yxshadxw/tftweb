import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageSquare,
  Radio,
  Send,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { MultiplayerRoomState } from '../game/types';

interface MultiplayerLobbyProps {
  room: MultiplayerRoomState;
  selfId: string;
  connected: boolean;
  errorMsg: string | null;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onLeave: () => void;
  onSendChat: (text: string) => void;
  serverNow: () => number;
  aiFill?: boolean;
  onSetAiFill?: (enabled: boolean) => void;
}

// Keeps the 4Hz countdown tick isolated so the rest of the lobby does not re-render.
function Countdown({
  startAt,
  serverNow,
  children,
}: {
  startAt: number;
  serverNow: () => number;
  children: (remainSec: number) => ReactNode;
}) {
  const nowFnRef = useRef(serverNow);
  nowFnRef.current = serverNow;
  const [nowMs, setNowMs] = useState(() => serverNow());
  useEffect(() => {
    setNowMs(nowFnRef.current());
    const timer = window.setInterval(() => setNowMs(nowFnRef.current()), 250);
    return () => window.clearInterval(timer);
  }, [startAt]);
  return <>{children(Math.max(0, Math.ceil((startAt - nowMs) / 1000)))}</>;
}

export function MultiplayerLobby({
  room,
  selfId,
  connected,
  errorMsg,
  onToggleReady,
  onStartMatch,
  onLeave,
  onSendChat,
  serverNow,
  aiFill = false,
  onSetAiFill,
}: MultiplayerLobbyProps) {
  const [chatText, setChatText] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const startAt = room.startAt ?? null;
  const roomAiFill = room.aiFill ?? aiFill;
  const self = room.players.find((p) => p.id === selfId);
  const isHost = Boolean(self?.isHost);
  const slots = Array.from({ length: room.maxPlayers }, (_, idx) => room.players[idx] ?? null);
  const aiFillCount = Math.max(0, 8 - room.players.length);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.chat.length]);

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'code') {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Clipboard API unavailable in restricted iframe contexts
    }
  };

  const handleInviteCopy = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(room.code)}`;
    void copyText(url, 'link');
  };

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setChatText('');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-[#070f18]/72 safe-pad">
      <div className="tft-frame w-full max-w-4xl max-h-[92dvh] my-auto overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-4 py-2.5 sm:px-6 sm:py-4 border-b border-[#c8aa6e]/25 bg-[#091522]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0ac8b9]">
              {room.isLive ? <Radio className="w-4 h-4 text-[#ff7676]" /> : <Users className="w-4 h-4" />}
              <span>{room.isLive ? 'LIVE 전체 매치' : room.isPublic ? '공개 대기방' : '비공개 대기방'}</span>
              <span className="text-[#8ba0b4]">
                · {room.players.length}/{room.maxPlayers}명
              </span>
              {!connected && <span className="text-[#f0b841]">· 재연결 중...</span>}
            </div>
            <h2 className="text-base sm:text-xl font-bold text-[#f5ebd6] truncate mt-0.5">{room.name}</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#060f1a] border border-[#c8aa6e]/60">
              <span className="text-[11px] text-[#9eb0c2]">방 코드</span>
              <span
                data-testid="room-code-display"
                className="font-num text-lg font-bold tracking-[0.2em] text-[#ffd452]"
              >
                {room.code}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void copyText(room.code, 'code')}
              className="tft-frame px-2.5 py-2 flex items-center gap-1.5 text-xs font-semibold text-[#e6edf5] hover:border-[#0ac8b9] cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-[#64f090]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? '복사됨' : '코드 복사'}</span>
            </button>
            <button
              type="button"
              onClick={handleInviteCopy}
              className="tft-frame px-2.5 py-2 flex items-center gap-1.5 text-xs font-semibold text-[#e6edf5] hover:border-[#0ac8b9] cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#64f090]" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? '복사됨' : '초대 링크'}</span>
            </button>
          </div>
        </div>

        {startAt !== null && (
          <Countdown startAt={startAt} serverNow={serverNow}>
            {(remainSec) => (
              <div
                data-testid="start-countdown"
                className="px-4 py-2 sm:px-6 sm:py-2.5 bg-[#3b1414]/80 border-b border-[#a84040] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#ffb4b4]">
                  <Radio className="w-3.5 h-3.5" />
                  <span>
                    {room.isLive
                      ? '전체 라이브 매치 · 모두 같은 시간에 동시 시작'
                      : '모두 같은 시간에 시작합니다'}
                  </span>
                </div>
                <span className="font-num text-lg font-bold text-[#ffd452] shrink-0">
                  {remainSec <= 0 ? '시작 중...' : `${remainSec}초 후 시작`}
                </span>
              </div>
            )}
          </Countdown>
        )}

        {/* Room-level AI fill setting (host can toggle before start) */}
        <div className="px-4 py-1.5 sm:px-6 border-b border-[#c8aa6e]/15 bg-[#07111c] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#9eb0c2]">
            AI 상대 채우기 ·{' '}
            <b className={roomAiFill ? 'text-[#7df7ed]' : 'text-[#ffd452]'}>
              {roomAiFill ? '켜짐' : '꺼짐'}
            </b>
          </span>
          {isHost && onSetAiFill ? (
            <button
              type="button"
              data-testid="lobby-ai-toggle"
              role="switch"
              aria-checked={roomAiFill}
              disabled={room.status !== 'waiting'}
              onClick={() => onSetAiFill(!roomAiFill)}
              className={`relative w-9 h-5 rounded-full border shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                roomAiFill ? 'bg-[#2f7d5b] border-[#6de096]' : 'bg-[#1a1712] border-[#5a4d35]'
              }`}
              title="AI 상대 채우기 켜기/끄기"
              aria-label="AI 상대 채우기"
            >
              <span
                className={`absolute top-0.5 w-3.5 h-3.5 rounded-full transition-all ${
                  roomAiFill ? 'left-[18px] bg-[#c9ffe0]' : 'left-0.5 bg-[#9a8c70]'
                }`}
              />
            </button>
          ) : (
            <span className="text-[10px] text-[#8ba0b4]">방장이 설정합니다</span>
          )}
        </div>

        {errorMsg && (
          <div className="px-6 py-2 bg-[#3d1818] border-b border-[#a84040] text-xs font-semibold text-[#ffc4c4]">
            {errorMsg}
          </div>
        )}

        {/* Body: Roster + Chat */}
        <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] flex-1 min-h-0 overflow-hidden">
          {/* Left: 8-Slot Roster */}
          <div className="p-3 sm:p-5 overflow-y-auto flex flex-col gap-2 sm:gap-3">
            <div className="flex items-center justify-between text-xs text-[#9eb0c2]">
              <span className="font-bold text-[#d9c18a]">참가자 목록</span>
              <span>
                {roomAiFill
                  ? room.isLive
                    ? `빈 자리 ${aiFillCount}명은 AI 전략가로 자동 보충 · 같은 라운드를 실시간으로 진행`
                    : `시작 시 빈 자리 ${aiFillCount}명은 AI 전략가로 채워집니다`
                  : room.isLive
                    ? `실제 참가자끼리 자동 매칭 · 같은 라운드를 실시간으로 진행`
                    : `AI 없이 실제 참가자끼리 자동 매칭됩니다`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {slots.map((player, idx) => {
                if (!player) {
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="flex items-center gap-3 p-2.5 bg-[#08121d]/70 border border-dashed border-[#2b3e52] text-[#5e7389]"
                    >
                      <div className="w-10 h-10 rounded-full border border-[#2b3e52] flex items-center justify-center text-xs font-num">
                        {idx + 1}
                      </div>
                      <div className="text-xs">
                        {roomAiFill ? '빈 자리 (대기 중 / AI 보충)' : '빈 자리 (대기 중)'}
                      </div>
                    </div>
                  );
                }

                const isSelf = player.id === selfId;
                return (
                  <div
                    key={player.id}
                    className="flex items-center justify-between gap-2 p-2.5 bg-[#0d1c2c] border"
                    style={{
                      borderColor: isSelf ? '#0ac8b9' : player.isHost ? '#c8aa6e' : '#2c4257',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="relative w-10 h-10 rounded-full overflow-hidden shrink-0 border-2 bg-[#091420]"
                        style={{ borderColor: player.avatarColor }}
                      >
                        <img
                          src={player.avatarUrl}
                          alt={player.name}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border border-[#091420]"
                          style={{ background: player.connected ? '#34d399' : '#e05252' }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-sm font-bold text-[#f4ebd6]">
                          {player.isHost && <Crown className="w-3.5 h-3.5 text-[#ffd452] shrink-0" />}
                          <span className="truncate">{player.name}</span>
                          {isSelf && <span className="text-[10px] text-[#0ac8b9] shrink-0">(나)</span>}
                        </div>
                        <div className="text-[11px] text-[#9eb0c2]">
                          {player.isHost ? '방장' : player.ready ? '준비 완료' : '준비 중'}
                        </div>
                      </div>
                    </div>

                    <span
                      className="px-2 py-0.5 text-[10px] font-bold shrink-0"
                      style={{
                        background: player.isHost
                          ? 'rgba(240,196,84,0.18)'
                          : player.ready
                            ? 'rgba(10,200,185,0.18)'
                            : 'rgba(100,116,139,0.2)',
                        color: player.isHost ? '#ffd452' : player.ready ? '#0ac8b9' : '#9eb0c2',
                        border: `1px solid ${player.isHost ? '#c8aa6e' : player.ready ? '#0ac8b9' : '#3a4f63'}`,
                      }}
                    >
                      {player.isHost ? 'HOST' : player.ready ? 'READY' : 'WAIT'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Live Room Chat */}
          <div className="border-t md:border-t-0 md:border-l border-[#c8aa6e]/20 bg-[#08131f] flex flex-col min-h-[240px]">
            <div className="px-4 py-2.5 border-b border-[#1e3144] flex items-center gap-1.5 text-xs font-bold text-[#d9c18a]">
              <MessageSquare className="w-3.5 h-3.5 text-[#0ac8b9]" />
              <span>대기실 채팅</span>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2 text-xs">
              {room.chat.map((m) => (
                <div key={m.id} className={m.system ? 'text-[#7fdcd4]' : 'text-[#e5edf5]'}>
                  {!m.system && (
                    <span className="font-bold mr-1.5" style={{ color: m.senderColor }}>
                      {m.senderName}:
                    </span>
                  )}
                  <span className="break-words">{m.text}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSend} className="p-2.5 border-t border-[#1e3144] flex gap-1.5">
              <input
                type="text"
                maxLength={160}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="메시지 입력..."
                className="flex-1 px-2.5 py-1.5 bg-[#0d1c2c] border border-[#2c4257] focus:border-[#0ac8b9] focus:outline-none text-xs text-[#f4ebd6]"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-[#0d3b42] border border-[#0ac8b9] text-[#c7fff9] hover:brightness-115 cursor-pointer"
                aria-label="전송"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3.5 border-t border-[#c8aa6e]/25 bg-[#091522]">
          <button
            type="button"
            onClick={onLeave}
            className="px-4 py-2 bg-[#2c1a1a] border border-[#8f3f3f] text-[#ffbdbd] text-xs font-bold flex items-center gap-1.5 hover:brightness-115 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>방 나가기</span>
          </button>

          <div className="flex items-center gap-2">
            {room.isLive ? (
              <Countdown startAt={room.startAt ?? 0} serverNow={serverNow}>
                {(remainSec) => (
                  <div className="px-4 py-2.5 bg-[#3b1414]/70 border border-[#a84040] text-xs font-bold text-[#ffb4b4]">
                    {remainSec > 0 ? `${remainSec}초 후 전원 동시 시작` : '곧 시작합니다...'}
                  </div>
                )}
              </Countdown>
            ) : !isHost ? (
              <button
                type="button"
                onClick={onToggleReady}
                className="tft-btn-gold px-5 py-2.5 text-sm font-bold cursor-pointer"
              >
                {self?.ready ? '준비 취소' : '준비 완료'}
              </button>
            ) : (
              <button
                type="button"
                data-testid="room-start-btn"
                disabled={Boolean(startAt)}
                onClick={onStartMatch}
                className="tft-btn-primary px-6 py-2.5 text-sm font-bold flex items-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <Swords className="w-4 h-4" />
                <span>
                  {startAt ? (
                    <Countdown startAt={startAt} serverNow={serverNow}>
                      {(remainSec) => <>{`${remainSec}초 후 시작...`}</>}
                    </Countdown>
                  ) : (
                    '멀티 대전 시작!'
                  )}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface InGameRoomBarProps {
  room: MultiplayerRoomState;
  onSendChat: (text: string) => void;
  onLeave: () => void;
  serverNow?: () => number;
}

export function InGameRoomBar({ room, onSendChat, onLeave, serverNow }: InGameRoomBarProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [, setClockTick] = useState(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!room.isLive || !room.startedAt) return;
    const timer = window.setInterval(() => setClockTick((v) => v + 1), 1000);
    return () => window.clearInterval(timer);
  }, [room.isLive, room.startedAt]);
  const elapsedSec = room.startedAt
    ? Math.max(0, Math.floor(((serverNow ? serverNow() : Date.now()) - room.startedAt) / 1000))
    : 0;
  const clockLabel = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, room.chat.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendChat(text.trim());
    setText('');
  };

  return (
    <div
      className="fixed top-9 z-20 flex flex-col gap-1.5 pointer-events-auto"
      style={{ left: 'calc(212px + env(safe-area-inset-left, 0px))' }}
    >
      <div className="flex items-center gap-1">
        <div className="tft-frame px-2.5 h-8 flex items-center gap-2 text-[11px]">
          <Users className="w-3.5 h-3.5 text-[#0ac8b9]" />
          {room.isLive && (
            <span
              data-testid="live-ingame-badge"
              className="px-1.5 py-0.5 bg-[#3b1414] border border-[#a84040] text-[9px] font-bold text-[#ffb4b4] leading-none"
            >
              LIVE {clockLabel}
            </span>
          )}
          <span className="font-num font-bold text-[#ffd452] tracking-wider">{room.code}</span>
          <span className="text-[#9eb0c2] font-num">{room.players.length}명</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="tft-frame h-8 px-2.5 flex items-center gap-1 text-[11px] font-semibold text-[#e6edf5] hover:border-[#0ac8b9] cursor-pointer"
          aria-label="방 채팅 토글"
        >
          <MessageSquare className="w-3.5 h-3.5 text-[#0ac8b9]" />
          <span className="hidden sm:inline">채팅</span>
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="tft-frame h-8 px-2 flex items-center text-[11px] text-[#ffb8b8] hover:border-[#e05252] cursor-pointer"
          title="방 나가기"
          aria-label="방 나가기"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>

      {open && (
        <div className="tft-frame ingame-chat-panel w-64 flex flex-col overflow-hidden bg-[#08131f]/95">
          <div className="px-2.5 py-1.5 border-b border-[#1e3144] flex items-center justify-between text-[11px] font-bold text-[#d9c18a]">
            <span>{room.name}</span>
            <button type="button" onClick={() => setOpen(false)} className="text-[#8ba0b4] hover:text-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2.5 py-2 flex flex-col gap-1 text-[11px]">
            {room.chat.map((m) => (
              <div key={m.id} className={m.system ? 'text-[#7fdcd4]' : 'text-[#e5edf5]'}>
                {!m.system && (
                  <span className="font-bold mr-1" style={{ color: m.senderColor }}>
                    {m.senderName}:
                  </span>
                )}
                <span className="break-words">{m.text}</span>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          <form onSubmit={handleSubmit} className="p-1.5 border-t border-[#1e3144] flex gap-1">
            <input
              type="text"
              maxLength={160}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="채팅 입력..."
              className="flex-1 px-2 py-1 bg-[#0d1c2c] border border-[#2c4257] focus:border-[#0ac8b9] focus:outline-none text-[11px] text-[#f4ebd6]"
            />
            <button type="submit" className="px-2 py-1 bg-[#0d3b42] border border-[#0ac8b9] text-[#c7fff9] cursor-pointer">
              <Send className="w-3 h-3" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
