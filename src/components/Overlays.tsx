import { useEffect, useState } from 'react';
import { Camera, Crown, Plus, RefreshCw, RotateCcw, Sparkles, Swords, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { CHAMPIONS, ITEMS, SET_LABEL, TACTICIAN_AVATAR, TFT_ICON_COMBAT, TIER_COLORS } from '../game/data';
import { GameHudSnapshot, MultiplayerRoomSummary } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';

interface TitleOverlayProps {
  playerName: string;
  initialRoomCode?: string;
  publicRooms: MultiplayerRoomSummary[];
  mpError: string | null;
  onNameChange: (name: string) => void;
  onStart: () => void;
  onCreateRoom: (params: { roomName: string; maxPlayers: number; isPublic: boolean }) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
}

export function TitleOverlay({
  playerName,
  initialRoomCode = '',
  publicRooms,
  mpError,
  onNameChange,
  onStart,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
}: TitleOverlayProps) {
  const [mode, setMode] = useState<'menu' | 'create' | 'join'>(initialRoomCode ? 'join' : 'menu');
  const [roomName, setRoomName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [isPublic, setIsPublic] = useState(true);
  const [joinCode, setJoinCode] = useState(initialRoomCode);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(initialRoomCode);
      setMode('join');
    }
  }, [initialRoomCode]);

  const handleCreate = () => {
    const cleanName = roomName.trim() || `${playerName.trim() || '전략가'}의 방`;
    onCreateRoom({ roomName: cleanName, maxPlayers, isPublic });
  };

  const handleJoin = () => {
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070f18]/55">
      <div className="tft-frame w-full max-w-lg p-7 flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#c8aa6e] shrink-0 bg-[#0d1927]">
            <img
              src={TACTICIAN_AVATAR}
              alt="전략가"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0ac8b9] tracking-wide">
              <img src={TFT_ICON_COMBAT} alt="" className="w-4 h-4 object-contain" />
              <span>{SET_LABEL}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#f4e8ce] leading-tight">
              TFT 3D Arena
            </h1>
            <p className="text-xs text-[#9eb0c2] mt-1">
              실제 시즌 19 프리즘 투어 · 실시간 3D 모델링 · 멀티플레이 대기방
            </p>
          </div>
        </div>

        <div className="h-px bg-[#c8aa6e]/25" />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="summoner-name" className="text-xs font-bold text-[#d9c18a]">
            소환사 닉네임
          </label>
          <input
            id="summoner-name"
            type="text"
            maxLength={14}
            value={playerName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="전략가"
            className="w-full px-3.5 py-2 bg-[#08121d] border border-[#3a5068] focus:border-[#0ac8b9] focus:outline-none text-sm text-[#f4ebd8]"
          />
        </div>

        {mpError && (
          <div className="px-3 py-2 bg-[#3d1818] border border-[#a84040] text-xs font-semibold text-[#ffc4c4]">
            {mpError}
          </div>
        )}

        {mode === 'menu' && (
          <>
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="tft-btn-primary py-3 px-6 flex items-center justify-center gap-2 text-base font-bold cursor-pointer"
            >
              <Swords className="w-5 h-5" />
              <span>8인 대전 시작하기</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="open-create-room-btn"
                onClick={() => setMode('create')}
                className="tft-btn-gold py-2.5 px-4 flex items-center justify-center gap-1.5 text-sm font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>멀티 방 만들기</span>
              </button>
              <button
                type="button"
                data-testid="open-join-room-btn"
                onClick={() => {
                  onRefreshRooms();
                  setMode('join');
                }}
                className="py-2.5 px-4 bg-[#102336] border border-[#4a6b8a] hover:border-[#0ac8b9] text-[#e6f0f8] flex items-center justify-center gap-1.5 text-sm font-bold cursor-pointer"
              >
                <Users className="w-4 h-4 text-[#0ac8b9]" />
                <span>방 참가하기</span>
              </button>
            </div>
          </>
        )}

        {mode === 'create' && (
          <div className="flex flex-col gap-3 p-3.5 bg-[#08131f] border border-[#2c4257]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#ffd452]">멀티플레이 방 생성</span>
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="text-xs text-[#9eb0c2] hover:text-white cursor-pointer"
              >
                ← 뒤로
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="mp-room-name" className="text-[11px] text-[#b4c4d4]">
                방 이름
              </label>
              <input
                id="mp-room-name"
                type="text"
                maxLength={24}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder={`${playerName.trim() || '전략가'}의 방`}
                className="px-3 py-2 bg-[#0d1c2c] border border-[#3a5068] focus:border-[#0ac8b9] focus:outline-none text-sm text-[#f4ebd8]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="mp-max-players" className="text-[11px] text-[#b4c4d4]">
                  최대 인원
                </label>
                <select
                  id="mp-max-players"
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="px-2.5 py-2 bg-[#0d1c2c] border border-[#3a5068] text-sm text-[#f4ebd6]"
                >
                  {[2, 4, 6, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}명
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-[#b4c4d4]">공개 여부</span>
                <button
                  type="button"
                  onClick={() => setIsPublic((v) => !v)}
                  className="px-2.5 py-2 bg-[#0d1c2c] border text-sm font-semibold cursor-pointer"
                  style={{
                    borderColor: isPublic ? '#0ac8b9' : '#c8aa6e',
                    color: isPublic ? '#7df7ed' : '#ffd452',
                  }}
                >
                  {isPublic ? '공개 방' : '코드 비공개'}
                </button>
              </div>
            </div>

            <button
              type="button"
              data-testid="confirm-create-room-btn"
              onClick={handleCreate}
              className="tft-btn-primary py-2.5 text-sm font-bold cursor-pointer"
            >
              방 생성하고 대기실 입장
            </button>
          </div>
        )}

        {mode === 'join' && (
          <div className="flex flex-col gap-3 p-3.5 bg-[#08131f] border border-[#2c4257]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0ac8b9]">방 코드로 참가</span>
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="text-xs text-[#9eb0c2] hover:text-white cursor-pointer"
              >
                ← 뒤로
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="6자리 코드"
                className="flex-1 px-3 py-2 bg-[#0d1c2c] border border-[#3a5068] focus:border-[#0ac8b9] focus:outline-none text-sm font-num tracking-[0.18em] text-[#ffd452] uppercase"
              />
              <button
                type="button"
                data-testid="confirm-join-room-btn"
                onClick={handleJoin}
                className="tft-btn-primary px-5 py-2 text-sm font-bold cursor-pointer"
              >
                참가
              </button>
            </div>

            <div className="h-px bg-[#24364a]" />

            <div className="flex items-center justify-between text-[11px] text-[#b4c4d4]">
              <span className="font-bold">공개 대기방 ({publicRooms.length})</span>
              <button
                type="button"
                onClick={onRefreshRooms}
                className="flex items-center gap-1 hover:text-[#0ac8b9] cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>새로고침</span>
              </button>
            </div>

            <div className="max-h-36 overflow-y-auto flex flex-col gap-1.5">
              {publicRooms.length === 0 ? (
                <div className="py-3 text-center text-[11px] text-[#6c8299]">
                  현재 열려 있는 공개 대기방이 없습니다.
                </div>
              ) : (
                publicRooms.map((r) => (
                  <div
                    key={r.code}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0d1c2c] border border-[#2c4257]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#f4ebd6] truncate">{r.name}</div>
                      <div className="text-[10px] text-[#8fa4b8]">
                        방장 {r.hostName} · {r.playerCount}/{r.maxPlayers}명 ·{' '}
                        <span className="font-num text-[#ffd452]">{r.code}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onJoinRoom(r.code)}
                      className="px-3 py-1 bg-[#0d3b42] border border-[#0ac8b9] text-[11px] font-bold text-[#d1fffb] hover:brightness-115 shrink-0 cursor-pointer"
                    >
                      참가
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="text-[11px] text-[#90a3b6] text-center leading-relaxed">
          단축키: D 리롤 · F XP 구매 · W 배치/대기석 · E 판매 · Space 내 보드 · R 카메라 · P 일시정지
        </div>
      </div>
    </div>
  );
}

interface CarouselOverlayProps {
  hud: GameHudSnapshot;
  onPickCarousel: (offerId: string) => void;
}

export function CarouselOverlay({ hud, onPickCarousel }: CarouselOverlayProps) {
  return (
    <div className="fixed inset-x-0 top-14 bottom-[148px] z-20 pointer-events-none flex flex-col justify-between items-center py-1 px-4">
      <div className="tft-frame px-5 py-1.5 text-center">
        <div className="text-xs font-bold text-[#ffd452]">1-1 공동 선택 (초밥집)</div>
        <div className="text-xs font-bold text-[#f7f0e1] mt-0.5">
          원하는 챔피언 + 아이템을 클릭하여 선택하세요!
        </div>
      </div>

      <div className="tft-frame p-1.5 grid grid-cols-4 sm:grid-cols-8 gap-1 pointer-events-auto max-w-[680px] w-full">
        {hud.carouselOffers.map((offer) => {
          const def = CHAMPIONS[offer.champId];
          const item = ITEMS[offer.itemId];
          if (!def || !item) return null;
          return (
            <button
              key={offer.id}
              type="button"
              disabled={offer.taken}
              onClick={() => onPickCarousel(offer.id)}
              className="relative flex flex-col overflow-hidden bg-[#0c1927] hover:brightness-120 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              style={{ border: `2px solid ${TIER_COLORS[def.cost]}` }}
            >
              <div className="relative aspect-square w-full overflow-hidden">
                <ChampionPortrait champId={def.id} className="w-full h-full" />
                <span
                  className="absolute top-0.5 right-0.5 w-6 h-6 flex items-center justify-center text-[9px] font-bold overflow-hidden"
                  style={{
                    background: '#091420',
                    color: item.color,
                    border: `1px solid ${item.color}`,
                  }}
                >
                  {item.iconUrl ? (
                    <img src={item.iconUrl} alt={item.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    '◆'
                  )}
                </span>
                {offer.taken && (
                  <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-[10px] font-bold text-[#f0d797]">
                    선택됨
                  </div>
                )}
              </div>
              <div className="px-1 py-1 text-center leading-tight">
                <div className="text-[10px] font-bold text-[#f0e6d2] truncate">{def.name}</div>
                <div className="text-[9px] truncate" style={{ color: item.color }}>
                  {item.name}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface AugmentModalProps {
  hud: GameHudSnapshot;
  onChooseAugment: (augmentId: string) => void;
}

export function AugmentModal({ hud, onChooseAugment }: AugmentModalProps) {
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto flex items-start sm:items-center justify-center p-2 sm:p-4 bg-[#070f18]/80 pointer-events-auto">
      <div className="max-w-3xl w-full flex flex-col gap-4 sm:gap-5 items-center py-3">
        <div className="text-center">
          <div className="text-xs font-bold text-[#0ac8b9]">{hud.stageLabel} 증강 선택</div>
          <h2 className="text-2xl font-bold text-[#f4e8ce] mt-1">원하는 증강체 1개를 선택하세요</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 w-full">
          {hud.augmentChoices.map((aug) => {
            const isPrismatic = aug.tier === 'prismatic';
            const frameGlow = isPrismatic
              ? '0 0 22px rgba(109, 245, 239, 0.32), 0 0 12px rgba(217, 120, 255, 0.28)'
              : aug.tier === 'gold'
                ? '0 0 18px rgba(240, 196, 86, 0.24)'
                : '0 0 14px rgba(184, 196, 212, 0.16)';
            return (
              <button
                key={aug.id}
                type="button"
                onClick={() => onChooseAugment(aug.id)}
                aria-label={`${aug.name} 증강 선택`}
                className="tft-frame p-4 sm:p-5 min-h-[220px] flex flex-col items-center text-center gap-3 hover:-translate-y-1 transition-transform cursor-pointer touch-manipulation"
                style={{
                  borderColor: aug.color,
                  boxShadow: frameGlow,
                }}
              >
                <div
                  className="w-20 h-20 flex items-center justify-center text-2xl font-bold overflow-hidden p-0.5"
                  style={{
                    clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
                    background: isPrismatic
                      ? 'linear-gradient(135deg, #5ef5ef, #d978ff, #ffe066)'
                      : aug.color,
                  }}
                >
                  <div
                    className="w-full h-full flex items-center justify-center overflow-hidden bg-[#0a1420]"
                    style={{
                      clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
                    }}
                  >
                    {aug.iconUrl ? (
                      <img src={aug.iconUrl} alt={aug.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span style={{ color: aug.color }}>✦</span>
                    )}
                  </div>
                </div>
                <div className="text-base font-bold text-[#f5ecd6]">{aug.name}</div>
                <div className="text-xs text-[#aebfd1] leading-relaxed">{aug.desc}</div>
                <div className="text-[11px] font-bold text-[#f0d797] mt-auto">선택하기</div>
                <div className="text-[11px] font-bold mt-auto pt-2" style={{ color: aug.color }}>
                  {isPrismatic ? '프리즘 등급' : aug.tier === 'gold' ? '골드 등급' : '실버 등급'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  muted: boolean;
  highQuality: boolean;
  cameraLabel: string;
  onToggleMute: () => void;
  onToggleQuality: () => void;
  onCycleCamera: () => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  muted,
  highQuality,
  cameraLabel,
  onToggleMute,
  onToggleQuality,
  onCycleCamera,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060d16]/75">
      <div className="tft-frame w-full max-w-sm p-6 flex flex-col gap-3 text-center">
        <h2 className="text-xl font-bold text-[#f4e8ce]">일시정지</h2>
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" onClick={onToggleMute} className="tft-frame flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-[#ded2b5] cursor-pointer">
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {muted ? '음소거 해제' : '음소거'}
          </button>
          <button type="button" onClick={onToggleQuality} className="tft-frame flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-[#ded2b5] cursor-pointer">
            <Sparkles className="w-4 h-4" />
            그래픽 {highQuality ? '높음' : '낮음'}
          </button>
          <button type="button" onClick={onCycleCamera} className="tft-frame flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-[#ded2b5] cursor-pointer">
            <Camera className="w-4 h-4" />
            시점 {cameraLabel}
          </button>
        </div>
        <button type="button" onClick={onResume} className="tft-btn-primary py-2.5 text-sm font-bold cursor-pointer">
          계속하기
        </button>
        <button type="button" onClick={onRestart} className="tft-btn-gold py-2.5 text-sm font-bold cursor-pointer">
          새 게임 시작
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="py-2 text-xs text-[#9aa8b8] hover:text-white cursor-pointer"
        >
          로비로 돌아가기
        </button>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: GameHudSnapshot;
  onRestart: () => void;
}

export function GameOverModal({ hud, onRestart }: GameOverModalProps) {
  const eg = hud.endGame;
  if (!eg) return null;

  return (
    <div className={`fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060d16]/80 ${eg.victory ? 'victory-backdrop' : ''}`}>
      <div className={`tft-frame w-full max-w-md p-7 flex flex-col gap-5 text-center ${eg.victory ? 'victory-card' : ''}`}>
        <div className="flex flex-col items-center gap-2">
          {eg.victory ? (
            <Crown className="w-12 h-12 text-[#ffd452] victory-crown" />
          ) : (
            <Trophy className="w-11 h-11 text-[#c8aa6e]" />
          )}
          <div className="text-xs font-bold text-[#0ac8b9]">최종 순위 #{eg.placement}</div>
          <h2 className="text-2xl font-bold text-[#f5ebd6]">
            {eg.victory ? '최종 우승!' : '대전 종료'}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#08131f] border border-[#24364a] p-2.5">
            <div className="text-[10px] text-[#8fa1b5]">도달 스테이지</div>
            <div className="font-num text-base font-bold text-[#f0d797] mt-0.5">{eg.stageLabel}</div>
          </div>
          <div className="bg-[#08131f] border border-[#24364a] p-2.5">
            <div className="text-[10px] text-[#8fa1b5]">승리 라운드</div>
            <div className="font-num text-base font-bold text-[#0ac8b9] mt-0.5">
              {eg.roundsWon}/{eg.roundsPlayed}
            </div>
          </div>
          <div className="bg-[#08131f] border border-[#24364a] p-2.5">
            <div className="text-[10px] text-[#8fa1b5]">3성 기물</div>
            <div className="font-num text-base font-bold text-[#ffd452] mt-0.5">{eg.threeStarCount}</div>
          </div>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={onRestart}
          className="tft-btn-primary py-3 flex items-center justify-center gap-2 text-sm font-bold cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>다시 도전하기</span>
        </button>
      </div>
    </div>
  );
}
