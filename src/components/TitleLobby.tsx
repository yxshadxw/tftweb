import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Crown,
  LogOut,
  Plus,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { AccountUser } from '../game/account';
import { CHAMPIONS, SET_LABEL, TACTICIAN_AVATAR, TFT_ICON_COMBAT, TIER_COLORS, TRAITS } from '../game/data';
import { MultiplayerRoomSummary } from '../game/types';
import { ChampionCodex, TraitGuide } from './LobbyCodex';
import { LobbyFooterPanels, PrismShards, RankEmblem } from './LobbyExtras';
import { FullscreenButton } from './Overlays';

type LobbyTab = 'home' | 'codex' | 'traits' | 'multi';

function getRankBadge(wins: number, top4s: number): { label: string; color: string } {
  const score = wins * 3 + top4s;
  if (score >= 30) return { label: '챌린저', color: '#7df7ed' };
  if (score >= 18) return { label: '마스터', color: '#d07bff' };
  if (score >= 10) return { label: '다이아몬드', color: '#6ec8ff' };
  if (score >= 5) return { label: '골드', color: '#ffd452' };
  if (score >= 2) return { label: '실버', color: '#c8d6e5' };
  return { label: '아이언', color: '#a89a8e' };
}

const LOBBY_SPOTLIGHT_IDS = [
  'DA_19_Ahri',
  'DA_AkaliKDA19',
  'DA_Kaisa19',
  'DA_Jinx19',
  'DA_Sett19',
  'DA_Yasuo19',
] as const;

interface TitleOverlayProps {
  playerName: string;
  initialRoomCode?: string;
  publicRooms: MultiplayerRoomSummary[];
  mpError: string | null;
  onNameChange: (name: string) => void;
  onStart: () => void;
  onJoinLive: () => void;
  onCreateRoom: (params: { roomName: string; maxPlayers: number; isPublic: boolean; aiFill: boolean }) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  aiFill: boolean;
  onToggleAiFill: () => void;
  onOpenPenguCustomizer?: () => void;
  account?: AccountUser | null;
  onLogout?: () => void;
}

export function TitleOverlay({
  playerName,
  initialRoomCode = '',
  publicRooms,
  mpError,
  onNameChange,
  onStart,
  onJoinLive,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  aiFill,
  onToggleAiFill,
  onOpenPenguCustomizer,
  account,
  onLogout,
}: TitleOverlayProps) {
  const [mode, setMode] = useState<'menu' | 'create' | 'join'>(initialRoomCode ? 'join' : 'menu');
  const [activeTab, setActiveTab] = useState<LobbyTab>('home');
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [spotlightPaused, setSpotlightPaused] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [isPublic, setIsPublic] = useState(true);
  // Rooms default to AI off; this toggle is independent from the solo practice AI setting.
  const [createAiFill, setCreateAiFill] = useState(false);
  const [joinCode, setJoinCode] = useState(initialRoomCode);

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(initialRoomCode);
      setMode('join');
    }
  }, [initialRoomCode]);

  useEffect(() => {
    if (spotlightPaused || activeTab !== 'home') return;
    const t = window.setInterval(() => {
      setSpotlightIdx((i) => (i + 1) % LOBBY_SPOTLIGHT_IDS.length);
    }, 6000);
    return () => window.clearInterval(t);
  }, [spotlightPaused, activeTab]);

  const handleCreate = () => {
    const cleanName = roomName.trim() || `${playerName.trim() || '전략가'}의 방`;
    onCreateRoom({ roomName: cleanName, maxPlayers, isPublic, aiFill: createAiFill });
  };

  const handleJoin = () => {
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  const level = account?.level ?? 1;
  const xpInLevel = (account?.xp ?? 0) % 60;
  const xpPct = Math.min(100, (xpInLevel / 60) * 100);
  const displayName = account?.name ?? (playerName.trim() || '전략가');
  const games = account?.games ?? 0;
  const wins = account?.wins ?? 0;
  const top4s = account?.top4s ?? 0;
  const winRate = games > 0 ? Math.round((wins / games) * 100) : 0;
  const top4Rate = games > 0 ? Math.round((top4s / games) * 100) : 0;
  const rankBadge = getRankBadge(wins, top4s);
  const spotlightChamp = CHAMPIONS[LOBBY_SPOTLIGHT_IDS[spotlightIdx]] ?? CHAMPIONS.DA_19_Ahri;
  const spotlightColor = spotlightChamp ? TIER_COLORS[spotlightChamp.cost] ?? '#c8aa6e' : '#c8aa6e';

  const navItems: Array<{ id: LobbyTab; label: string; badge?: number }> = [
    { id: 'home', label: '홈' },
    { id: 'codex', label: '챔피언 도감' },
    { id: 'traits', label: '시너지 가이드' },
    { id: 'multi', label: '멀티플레이', badge: publicRooms.length > 0 ? publicRooms.length : undefined },
  ];

  return (
    <div
      data-testid="tft-lobby"
      className="tft-lobby fixed inset-0 z-30 overflow-y-auto text-[#f4ebd8]"
    >
      <div className="pointer-events-none absolute inset-0 tft-lobby-bg" />
      <PrismShards />

      <div className="relative min-h-full flex flex-col">
        {/* ===== Top client bar ===== */}
        <header className="flex items-center gap-3 px-3 sm:px-6 py-2.5 border-b border-[#c8aa6e]/25 bg-[#070d16]/85 backdrop-blur-[2px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="tft-emblem w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-[#1a1408]" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="font-display text-[11px] sm:text-sm font-bold tracking-[0.16em] text-[#f0d797] whitespace-nowrap">
                TEAMFIGHT TACTICS
              </div>
              <div className="hidden sm:flex items-center gap-1 text-[9px] tracking-[0.18em] text-[#93a8be] uppercase">
                <img src={TFT_ICON_COMBAT} alt="" className="w-3 h-3 object-contain" />
                <span>{SET_LABEL}</span>
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1 ml-4 text-[11px] font-bold whitespace-nowrap">
            <button type="button" data-testid="nav-play-btn" onClick={onStart} className="tft-play-btn mr-2 px-5 py-1.5 text-sm font-bold cursor-pointer">
              플레이
            </button>
            {navItems.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`lobby-tab-${tab.id}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id === 'multi') onRefreshRooms();
                  }}
                  className={`px-3 py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#f5dfa8] border-b-2 border-[#c8aa6e]'
                      : 'text-[#8ea3b8] hover:text-[#dce6f0] border-b-2 border-transparent'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="px-1 py-0.2 rounded-full bg-[#1a4d5c] border border-[#48a7c7]/60 text-[9px] font-num text-[#7df7ed]">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
            <div className="hidden xl:flex items-center gap-3 px-2.5 py-1 bg-[#0c1622] border border-[#2c3e54] text-[10px] font-bold text-[#c8d6e5] whitespace-nowrap">
              <span className="flex items-center gap-1">
                <Trophy className="w-3 h-3 text-[#ffd452]" />
                <span className="font-num">{account?.wins ?? 0}</span>
                <span className="text-[#7f93a8]">우승</span>
              </span>
              <span className="flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#7df7ed]" />
                <span className="font-num">{account?.top4s ?? 0}</span>
                <span className="text-[#7f93a8]">TOP 4</span>
              </span>
              <span className="flex items-center gap-1">
                <Swords className="w-3 h-3 text-[#c8aa6e]" />
                <span className="font-num">{account?.games ?? 0}</span>
                <span className="text-[#7f93a8]">게임</span>
              </span>
            </div>
            <div className="flex items-center gap-2 pl-1.5 pr-2 py-1 bg-[#0c1622] border border-[#3e5268]">
              <div className="relative w-7 h-7 rounded-full overflow-hidden border border-[#c8aa6e] bg-[#0d1927] shrink-0">
                <img src={TACTICIAN_AVATAR} alt="" className="w-full h-full object-cover" />
              </div>
              <div className="leading-tight max-w-[110px]">
                <div className="text-[11px] font-bold text-[#f4ebd8] truncate">{displayName}</div>
                <div className="text-[9px] text-[#9fb2c8] font-num">LV. {level}</div>
              </div>
            </div>
            {onLogout && (
              <button
                type="button"
                data-testid="logout-btn"
                onClick={onLogout}
                title="로그아웃"
                aria-label="로그아웃"
                className="w-8 h-8 flex items-center justify-center bg-[#121b27] border border-[#3f5064] hover:border-[#e05252] text-[#ffb8b8] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
            <FullscreenButton className="w-8 h-8 flex items-center justify-center bg-[#121b27] border border-[#3f5064] hover:border-[#c8aa6e] cursor-pointer" />
          </div>
        </header>

        {/* Mobile tab strip */}
        <div className="flex md:hidden items-center gap-1 px-3 py-1.5 border-b border-[#c8aa6e]/15 bg-[#060c14]/90 overflow-x-auto">
          {navItems.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'multi') onRefreshRooms();
                }}
                className={`px-2.5 py-1 text-[10px] font-bold whitespace-nowrap rounded-sm cursor-pointer ${
                  active
                    ? 'bg-[#2a2315] border border-[#c8aa6e]/70 text-[#f5dfa8]'
                    : 'bg-[#0b131e] border border-[#243548] text-[#8ea3b8]'
                }`}
              >
                {tab.label}
                {tab.badge !== undefined ? ` (${tab.badge})` : ''}
              </button>
            );
          })}
        </div>

        {/* ===== Main lobby ===== */}
        {activeTab === 'codex' && (
          <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
            <ChampionCodex />
          </main>
        )}

        {activeTab === 'traits' && (
          <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6">
            <TraitGuide />
          </main>
        )}

        {activeTab === 'multi' && (
          <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-3">
            <div className="tft-lobby-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#f7e8c6]">멀티플레이 대기방 브라우저</h2>
                <p className="text-[11px] text-[#9eb0c2]">공개 방에 바로 참가하거나 친구 초대 코드로 입장하세요.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onJoinLive}
                  className="px-3.5 py-2 bg-[#3b1414]/85 border border-[#a84040] text-xs font-bold text-[#ffb4b4] flex items-center gap-1.5 hover:brightness-115 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>라이브 매치 참가</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreateAiFill(false);
                    setMode('create');
                  }}
                  className="tft-play-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>새 방 만들기</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRefreshRooms();
                    setMode('join');
                  }}
                  className="px-3.5 py-2 bg-[#142233] border border-[#4d6580] text-xs font-bold text-[#dce6f0] hover:border-[#c8aa6e] cursor-pointer"
                >
                  코드 입력
                </button>
              </div>
            </div>

            <div className="tft-lobby-card p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#f0d797]">공개 방 목록 ({publicRooms.length})</span>
                <button
                  type="button"
                  onClick={onRefreshRooms}
                  className="flex items-center gap-1 text-[#9eb0c2] hover:text-[#f0d797] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>새로고침</span>
                </button>
              </div>
              {publicRooms.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#7c92a8] border border-dashed border-[#243548]">
                  현재 열려 있는 공개 대기방이 없습니다. 새 방을 만들거나 라이브 매치에 참가해 보세요!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {publicRooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#0a1320] border border-[#2c3e54] hover:border-[#c8aa6e]/65"
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#f4ebd6] truncate">{r.name}</div>
                        <div className="text-[10px] text-[#8fa4b8]">
                          방장 {r.hostName} · {r.playerCount}/{r.maxPlayers}명 ·{' '}
                          <span className="font-num text-[#ffd452]">{r.code}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinRoom(r.code)}
                        className="px-3.5 py-1.5 bg-[#30291b] border border-[#b69a61] text-xs font-bold text-[#f2e5c5] hover:brightness-115 shrink-0 cursor-pointer"
                      >
                        참가
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </main>
        )}

        {activeTab === 'home' && (
        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-3 grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-4 sm:gap-6 items-center">
          <section className="flex flex-col gap-2.5 min-w-0">
            {/* Hero banner backed by interactive Set 19 spotlight champion */}
            <div
              onMouseEnter={() => setSpotlightPaused(true)}
              onMouseLeave={() => setSpotlightPaused(false)}
              className="relative overflow-hidden border border-[#c8aa6e]/60 bg-[#09121e] shadow-[0_12px_34px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,232,168,0.25)]"
            >
              {spotlightChamp?.shopSplashUrl && (
                <img
                  key={spotlightChamp.id}
                  src={spotlightChamp.shopSplashUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover object-[50%_24%] opacity-52 scale-[1.03] transition-opacity duration-500"
                />
              )}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(6,12,20,0.96) 0%, rgba(7,14,24,0.82) 48%, rgba(8,14,24,0.36) 100%)',
                }}
              />
              <div className="relative px-4 sm:px-5 py-3 flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-[11px] font-bold tracking-[0.2em] text-[#e6c97e] uppercase">
                  <span className="inline-block w-5 h-px bg-[#c8aa6e]/80" />
                  <span>Set 19 · Prismatic Tour</span>
                  <span className="px-1.5 py-0.5 bg-[#0b1624]/85 border border-[#48a7c7]/65 text-[9px] font-num tracking-normal text-[#8fd9f2]">
                    Patch 19.2
                  </span>
                  {spotlightChamp && (
                    <span
                      className="ml-auto px-2 py-0.5 bg-black/65 border text-[9px] font-bold tracking-normal"
                      style={{ borderColor: spotlightColor, color: spotlightColor }}
                    >
                      SPOTLIGHT · {spotlightChamp.name} ({spotlightChamp.cost}G)
                    </span>
                  )}
                </div>
                <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#f9edd6] leading-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
                  전략적 팀 전투
                </h1>
                {spotlightChamp && (
                  <p className="text-[11px] sm:text-xs text-[#cbd8e6] max-w-lg drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] truncate">
                    <span className="text-[#f5dfa8] font-bold">{spotlightChamp.spellName}</span>
                    {' · '}
                    {spotlightChamp.traits.map((tid) => TRAITS[tid]?.name ?? tid).join(' · ')}
                  </p>
                )}

                {/* Interactive Set 19 spotlight strip */}
                <div className="mt-1 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {LOBBY_SPOTLIGHT_IDS.map((id, idx) => {
                    const ch = CHAMPIONS[id];
                    if (!ch) return null;
                    const img = ch.shopSplashUrl ?? ch.portraitUrl;
                    const isActive = idx === spotlightIdx;
                    const costCol = TIER_COLORS[ch.cost] ?? '#c8aa6e';
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSpotlightIdx(idx)}
                        title={`${ch.name} (${ch.traits.map((tid) => TRAITS[tid]?.name ?? tid).join(' · ')})`}
                        className={`relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 overflow-hidden bg-[#0b131d] shadow-[0_3px_10px_rgba(0,0,0,0.6)] cursor-pointer transition-transform ${
                          isActive ? 'scale-[1.06]' : 'opacity-78 hover:opacity-100'
                        }`}
                        style={{
                          border: isActive ? `2px solid #ffd452` : `1px solid ${costCol}99`,
                          boxShadow: isActive ? `0 0 14px ${costCol}88` : undefined,
                        }}
                      >
                        {img && (
                          <img
                            src={img}
                            alt={ch.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        )}
                        <div className="absolute inset-x-0 bottom-0 px-0.5 py-[1px] bg-black/78 text-[8px] font-bold text-[#f4ebd8] truncate text-center">
                          {ch.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {mpError && (
              <div className="px-3 py-2 bg-[#3d1818] border border-[#a84040] text-xs font-semibold text-[#ffc4c4]">
                {mpError}
              </div>
            )}

            {mode === 'menu' && (
              <>
                {/* Featured solo queue card */}
                <button
                  type="button"
                  data-start="true"
                  onClick={onStart}
                  className="tft-mode-card tft-mode-featured group w-full text-left flex items-center gap-3 sm:gap-4 p-3 sm:p-4 cursor-pointer"
                >
                  <span className="tft-mode-icon shrink-0 w-11 h-11 sm:w-14 sm:h-14 flex items-center justify-center">
                    <Swords className="w-5 h-5 sm:w-7 sm:h-7 text-[#20180b]" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[10px] font-bold tracking-[0.18em] text-[#d9b56c] uppercase">
                      일반 게임 · 싱글
                    </span>
                    <span className="block text-base sm:text-xl font-bold text-[#fff3da] leading-tight mt-0.5">
                      혼자 연습하기 (AI 7명)
                    </span>
                    <span className="block text-[10px] sm:text-[11px] text-[#a9bccf] mt-0.5 short-hide">
                      시작 조우자와 함께 1-1부터 실제 라운드 흐름으로 바로 시작합니다
                    </span>
                  </span>
                  <span className="tft-play-btn shrink-0 px-4 sm:px-7 py-2 sm:py-2.5 flex items-center gap-1.5 text-sm sm:text-base font-bold">
                    <span>플레이</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>

                {/* Other modes */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    data-testid="live-join-btn"
                    onClick={onJoinLive}
                    className="tft-mode-card group text-left flex items-center gap-2.5 p-2.5 sm:p-3 cursor-pointer"
                  >
                    <span className="w-9 h-9 shrink-0 flex items-center justify-center bg-[#3b1414]/80 border border-[#a84040] text-[#ff9a9a]">
                      <Radio className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs sm:text-[13px] font-bold text-[#f5ebd6] leading-tight">
                        라이브 매치 참가
                      </span>
                      <span className="block text-[10px] text-[#93a8be] mt-0.5">전원 동시 시작 · 실시간 동기화</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="open-create-room-btn"
                    onClick={() => {
                      setCreateAiFill(false);
                      setMode('create');
                    }}
                    className="tft-mode-card group text-left flex items-center gap-2.5 p-2.5 sm:p-3 cursor-pointer"
                  >
                    <span className="w-9 h-9 shrink-0 flex items-center justify-center bg-[#1d2a3a] border border-[#4d6580] text-[#c8aa6e]">
                      <Plus className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs sm:text-[13px] font-bold text-[#f5ebd6] leading-tight">
                        멀티 방 만들기
                      </span>
                      <span className="block text-[10px] text-[#93a8be] mt-0.5">친구 · 공개 방 생성</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="open-join-room-btn"
                    onClick={() => {
                      onRefreshRooms();
                      setMode('join');
                    }}
                    className="tft-mode-card group text-left flex items-center gap-2.5 p-2.5 sm:p-3 cursor-pointer"
                  >
                    <span className="w-9 h-9 shrink-0 flex items-center justify-center bg-[#1d2a3a] border border-[#4d6580] text-[#7df7ed]">
                      <Users className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-[#f5ebd6] leading-tight">
                        <span>방 참가하기</span>
                        {publicRooms.length > 0 && (
                          <span className="px-1 py-0.2 rounded-full bg-[#1a4d5c] border border-[#48a7c7]/60 text-[9px] font-num text-[#7df7ed]">
                            {publicRooms.length}
                          </span>
                        )}
                      </span>
                      <span className="block text-[10px] text-[#93a8be] mt-0.5">공개 방 · 초대 코드</span>
                    </span>
                  </button>
                </div>

                <div
                  data-testid="live-join-hint"
                  className="lg:hidden text-[10px] sm:text-[11px] text-[#8ea3b8] leading-relaxed -mt-0.5"
                >
                  지금 열린 라이브 방에 합류하고, 없으면 새 라이브 방이 열립니다 · 12초 카운트다운 후 모두 같은 시간에 시작 · 모든 라운드 실시간 동기화
                </div>

                <button
                  type="button"
                  data-testid="ai-fill-toggle"
                  role="switch"
                  aria-checked={aiFill}
                  onClick={onToggleAiFill}
                  title="끄면 AI 없이 실제 참가자끼리 자동으로 매칭됩니다. 켜면 빈 자리를 AI가 채웁니다."
                  className="tft-mode-card flex items-center justify-between gap-2 px-3 py-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 shrink-0 flex items-center justify-center bg-[#121b27] border border-[#3f5064] text-[#9fb2c8]">
                      <Shield className="w-4 h-4" />
                    </span>
                    <span className="flex flex-col items-start leading-tight text-left min-w-0">
                      <span className="text-[11px] sm:text-xs font-bold text-[#f0e6d2]">
                        AI 상대 채우기 · {aiFill ? '켬' : '끔'}
                      </span>
                      <span className="text-[9px] sm:text-[10px] text-[#8b97a8] truncate">
                        {aiFill
                          ? '방/라이브 대기실에서 빈 자리를 AI 전략가가 채웁니다'
                          : '방/라이브 대기실 AI 설정 · 혼자 연습은 항상 AI 7명과 대전합니다'}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`relative w-9 h-5 rounded-full border shrink-0 transition-colors ${
                      aiFill ? 'bg-[#2f7d5b] border-[#6de096]' : 'bg-[#1a1712] border-[#5a4d35]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-3.5 h-3.5 rounded-full transition-all ${
                        aiFill ? 'left-[18px] bg-[#c9ffe0]' : 'left-0.5 bg-[#9a8c70]'
                      }`}
                    />
                  </span>
                </button>

                <LobbyFooterPanels games={games} wins={wins} top4s={top4s} />
              </>
            )}
          </section>

          {/* ===== Right account panel ===== */}
          <aside className="tft-lobby-card p-3.5 sm:p-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-[#c8aa6e] bg-[#0d1927] shadow-[0_0_18px_rgba(200,170,110,0.35)]">
                  <img src={TACTICIAN_AVATAR} alt="전략가" className="w-full h-full object-cover" />
                </div>
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-[#0a1320] border border-[#c8aa6e] text-[9px] font-num font-bold text-[#f0d797] leading-none whitespace-nowrap">
                  LV. {level}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm sm:text-base font-bold text-[#f7e8c6] truncate">{displayName}</span>
                  {account?.guest && (
                    <span className="px-1.5 py-0.5 bg-[#1a2635] border border-[#3f5064] text-[9px] font-bold text-[#9fb2c8] shrink-0">
                      게스트
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[#93a8be]">
                  {account?.guest ? '게스트 세션 · 이번 접속 동안만 저장됩니다' : '계정 전적 저장 중'}
                </div>
                <div className="mt-1.5 h-1.5 bg-[#0a121d] border border-[#2c3e54] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#8a6f3c] to-[#f0d797]"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <div className="text-[9px] font-num text-[#8ea3b8] mt-0.5">
                  {xpInLevel} / 60 XP
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: '게임', value: games },
                { label: '우승', value: wins },
                { label: 'TOP 4', value: top4s },
                { label: '최고', value: account?.bestPlacement ? `#${account.bestPlacement}` : '-' },
              ].map((stat) => (
                <div key={stat.label} className="bg-[#0b1522] border border-[#243548] px-1 py-1.5 text-center">
                  <div className="font-num text-sm sm:text-base font-bold text-[#f0d797] leading-none">{stat.value}</div>
                  <div className="text-[9px] text-[#8ea3b8] mt-1">{stat.label}</div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0a1320] border border-[#243548] text-[10px]">
              <span className="flex items-center gap-1.5 font-bold" style={{ color: rankBadge.color }}>
                <RankEmblem color={rankBadge.color} />
                {rankBadge.label}
              </span>
              <span className="font-num text-[#9eb0c2]">
                승률 <b className="text-[#ffd452]">{winRate}%</b> · TOP4 <b className="text-[#7df7ed]">{top4Rate}%</b>
              </span>
            </div>

            <div className="h-px bg-[#c8aa6e]/20" />

            <div className="flex flex-col gap-1">
              <label htmlFor="summoner-name" className="text-[10px] font-bold text-[#d9c18a]">
                소환사 닉네임
              </label>
              <input
                id="summoner-name"
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="전략가"
                className="tft-auth-input px-2.5 py-1.5 text-xs"
              />
            </div>

            {onOpenPenguCustomizer && (
              <button
                type="button"
                data-testid="open-pengu-customizer-btn"
                onClick={onOpenPenguCustomizer}
                className="py-1.5 px-3 bg-[#1d180e] border border-[#c8aa6e]/70 hover:border-[#ffd452] hover:brightness-115 text-[11px] font-bold text-[#ffe18c] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#ffd452]" />
                <span>펭구 모델 꾸미기 (3D 실시간)</span>
              </button>
            )}

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="py-1.5 px-3 bg-[#141c28] border border-[#3f5064] hover:border-[#c8aa6e] text-[11px] font-bold text-[#c8d6e5] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{account?.guest ? '게스트 종료 · 로그인 화면으로' : '로그아웃'}</span>
              </button>
            )}
          </aside>
        </main>
        )}

        {/* ===== Bottom party bar ===== */}
        <footer className="relative border-t border-[#c8aa6e]/25 bg-[#050a12]/88 backdrop-blur-[2px] px-3 sm:px-6 py-2">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold tracking-[0.18em] text-[#c8aa6e] uppercase">파티</span>
              <div className="flex items-center gap-1">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`tft-party-slot w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center overflow-hidden ${
                      idx === 0 ? 'border-2 border-[#c8aa6e] bg-[#0d1927]' : 'border border-dashed border-[#3f5064] text-[#5f7389]'
                    }`}
                  >
                    {idx === 0 ? (
                      <img src={TACTICIAN_AVATAR} alt={displayName} className="w-full h-full object-cover" />
                    ) : idx - 1 < (aiFill ? 7 : 0) && mode === 'menu' ? (
                      <span className="text-[8px] font-bold text-[#8ea3b8]">AI</span>
                    ) : (
                      <Plus className="w-3 h-3" />
                    )}
                  </div>
                ))}
              </div>
              <span className="font-num text-[11px] font-bold text-[#c8d6e5]">1/8</span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[#8ea3b8]">
              <UserPlus className="w-3 h-3 text-[#7df7ed]" />
              <span>일반 게임 · 싱글</span>
              <span className="text-[#5f7389]">·</span>
              <span>시작 시 AI 7명 자동 보충</span>
            </div>
            <div className="ml-auto text-[10px] text-[#8ea3b8] hidden sm:block short-hide touch-hide">
              단축키: D 리롤 · F XP 구매 · W 배치/대기석 · E 판매 · Space 내 보드 · R 카메라 · P 일시정지
            </div>
          </div>
          <div
            className="max-w-6xl mx-auto mt-1 text-[8px] sm:text-[9px] leading-snug text-[#4f6278] text-center sm:text-left"
            data-testid="copyright-notice"
          >
            팬메이드 비상업 프로젝트 · TFT(Teamfight Tactics) 및 모든 챔피언·아이템·증강·UI 에셋의 저작권은 Riot Games, Inc.에 있습니다.
            에셋 출처: CommunityDragon · Riot Data Dragon · lolchess (제작자 허가 하에 사용) · <span className="font-num">Set 19 / Patch 19.2</span>
          </div>
        </footer>
      </div>

      {/* ===== Create / Join modal ===== */}
      {mode !== 'menu' && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-black/65 p-3 safe-pad">
          {mode === 'create' && (
            <div className="tft-lobby-card w-full max-w-md my-auto p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#f0d797]">멀티플레이 방 생성</span>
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
                  className="tft-auth-input px-3 py-2 text-sm"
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
                    className="px-2.5 py-2 bg-[#0d1724] border border-[#3f5064] text-sm text-[#f4ebd6]"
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
                    className="px-2.5 py-2 bg-[#0d1724] border text-sm font-semibold cursor-pointer"
                    style={{
                      borderColor: isPublic ? '#b69a61' : '#c8aa6e',
                      color: isPublic ? '#7df7ed' : '#ffd452',
                    }}
                  >
                    {isPublic ? '공개 방' : '코드 비공개'}
                  </button>
                </div>
              </div>

              <button
                type="button"
                data-testid="create-ai-toggle"
                role="switch"
                aria-checked={createAiFill}
                onClick={() => setCreateAiFill((v) => !v)}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0a121d] border border-[#3f5064] hover:border-[#b69a61] cursor-pointer"
              >
                <span className="flex flex-col items-start leading-tight text-left">
                  <span className="text-[11px] font-bold text-[#f0e6d2]">
                    AI 상대 채우기 · {createAiFill ? '켬' : '끔'}
                  </span>
                  <span className="text-[9px] text-[#8b97a8]">
                    {createAiFill ? '빈 자리를 AI가 채웁니다' : 'AI 없이 실제 참가자끼리만 대전합니다 (기본 끔)'}
                  </span>
                </span>
                <span
                  className={`relative w-9 h-5 rounded-full border shrink-0 transition-colors ${
                    createAiFill ? 'bg-[#2f7d5b] border-[#6de096]' : 'bg-[#1a1712] border-[#5a4d35]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-3.5 h-3.5 rounded-full transition-all ${
                      createAiFill ? 'left-[18px] bg-[#c9ffe0]' : 'left-0.5 bg-[#9a8c70]'
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                data-testid="confirm-create-room-btn"
                onClick={handleCreate}
                className="tft-play-btn py-2.5 text-sm font-bold cursor-pointer"
              >
                방 생성하고 대기실 입장
              </button>
            </div>
          )}

          {mode === 'join' && (
            <div className="tft-lobby-card w-full max-w-md my-auto p-4 sm:p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#f0d797]">방 코드로 참가</span>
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
                  className="tft-auth-input flex-1 px-3 py-2 text-sm font-num tracking-[0.18em] text-[#ffd452] uppercase"
                />
                <button
                  type="button"
                  data-testid="confirm-join-room-btn"
                  onClick={handleJoin}
                  className="tft-play-btn px-5 py-2 text-sm font-bold cursor-pointer"
                >
                  참가
                </button>
              </div>

              <div className="h-px bg-[#c8aa6e]/20" />

              <div className="flex items-center justify-between text-[11px] text-[#b4c4d4]">
                <span className="font-bold">공개 대기방 ({publicRooms.length})</span>
                <button
                  type="button"
                  onClick={onRefreshRooms}
                  className="flex items-center gap-1 hover:text-[#c8aa6e] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>새로고침</span>
                </button>
              </div>

              <div className="max-h-44 overflow-y-auto flex flex-col gap-1.5">
                {publicRooms.length === 0 ? (
                  <div className="py-3 text-center text-[11px] text-[#6c8299]">
                    현재 열려 있는 공개 대기방이 없습니다.
                  </div>
                ) : (
                  publicRooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0b1522] border border-[#2c3e54]"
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
                        className="px-3 py-1 bg-[#30291b] border border-[#b69a61] text-[11px] font-bold text-[#f2e5c5] hover:brightness-115 shrink-0 cursor-pointer"
                      >
                        참가
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
