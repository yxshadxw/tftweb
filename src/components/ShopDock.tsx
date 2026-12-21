import { Lock, Swords, Unlock } from 'lucide-react';
import { CHAMPIONS, TFT_ICON_REROLL, TFT_ICON_XP, TIER_COLORS, TRAITS } from '../game/data';
import { GameHudSnapshot } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';

interface ShopDockProps {
  hud: GameHudSnapshot;
  onBuyXp: () => void;
  onReroll: () => void;
  onBuySlot: (slotIndex: number) => void;
  onToggleLock: () => void;
  onStartCombat: () => void;
}

export function ShopDock({
  hud,
  onBuyXp,
  onReroll,
  onBuySlot,
  onToggleLock,
  onStartCombat,
}: ShopDockProps) {
  const isPlanning = hud.phase === 'planning';
  const isCarousel = hud.phase === 'carousel';
  const xpPct = hud.level >= 10 ? 100 : Math.min(100, (hud.xp / Math.max(1, hud.xpNeeded)) * 100);
  const canXp = hud.gold >= 4 && hud.level < 10 && !isCarousel;
  const canRoll = hud.gold >= 2 && !isCarousel;

  return (
    <div
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-20 pointer-events-auto"
      style={{ width: 'min(960px, 98vw)' }}
    >
      {/* Top Status Strip above Shop Cards */}
      <div className="flex items-end justify-between gap-2 px-1">
        {/* Level, XP & Odds */}
        <div className="tft-frame flex items-center gap-1.5 sm:gap-3 px-2 sm:px-3 py-1.5 rounded-t-md border-b-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#f0d797] whitespace-nowrap">{hud.level}레벨</span>
            <div className="hidden sm:flex flex-col gap-0.5 w-20">
              <div className="h-1.5 bg-[#091522] overflow-hidden border border-[#2d3e52]">
                <div className="h-full bg-[#38a4f2]" style={{ width: `${xpPct}%` }} />
              </div>
              <span className="text-[10px] font-num text-[#9aa8b8] leading-none">
                {hud.level >= 10 ? 'MAX' : `${hud.xp}/${hud.xpNeeded}`}
              </span>
            </div>
          </div>
          <span className="text-[10px] sm:text-xs text-[#0ac8b9] font-semibold font-num whitespace-nowrap">
            전장 {hud.boardCount}/{hud.boardCap}
          </span>
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-num">
            {hud.shopOdds.map((odd, i) => (
              <span key={i} className="whitespace-nowrap" style={{ color: TIER_COLORS[i + 1] }}>
                {odd}%
              </span>
            ))}
          </div>
        </div>

        {/* Gold + Interest Counter */}
        <div className="tft-frame flex items-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-1.5 rounded-t-md border-b-0">
          <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
            <circle cx="10" cy="10" r="8" fill="#f0c454" stroke="#7a5410" strokeWidth="1.5" />
            <circle cx="10" cy="10" r="4.5" fill="none" stroke="#fff3c4" strokeWidth="1.2" />
          </svg>
          <span data-testid="gold-value" className="font-num text-base font-bold text-[#ffd773]">
            {hud.gold}
          </span>
          <span className="font-num text-xs text-[#9aa8b8]">+{hud.interest}</span>
          {hud.streak !== 0 && (
            <span
              className="text-[11px] font-num ml-1 whitespace-nowrap"
              style={{ color: hud.streak > 0 ? '#f5b841' : '#e06b6b' }}
            >
              {hud.streak > 0 ? `${hud.streak}연승` : `${Math.abs(hud.streak)}연패`}
            </span>
          )}
        </div>

        {/* Lock Shop button */}
        <button
          type="button"
          onClick={onToggleLock}
          className="tft-frame flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-t-md border-b-0 text-[10px] sm:text-xs text-[#d7cbb4] hover:text-[#ffd773] whitespace-nowrap cursor-pointer"
          aria-label="상점 잠금"
        >
          {hud.shopLocked ? <Lock className="w-3.5 h-3.5 text-[#ffd773]" /> : <Unlock className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{hud.shopLocked ? '잠금 중' : '상점 잠금'}</span>
        </button>
      </div>

      {/* Main Dock Row */}
      <div className="tft-frame grid grid-cols-[88px_1fr_70px] sm:grid-cols-[126px_1fr_104px] gap-1 sm:gap-1.5 p-1 sm:p-1.5">
        {/* Left: XP & Reroll Controls */}
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            disabled={!canXp}
            onClick={onBuyXp}
            className="flex-1 flex items-center justify-between px-1.5 sm:px-2.5 py-1.5 sm:py-2 bg-gradient-to-b from-[#16334c] to-[#0e2030] border border-[#3a6b96] hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed text-left cursor-pointer"
          >
            <div>
              <div className="flex items-center gap-1 text-xs font-bold text-[#e6f3ff] whitespace-nowrap">
                <span className="text-[10px] sm:text-xs">XP 구매</span>
                <kbd className="hidden sm:inline text-[10px] px-1 bg-[#0a1622] text-[#7cc4ff] font-num">F</kbd>
              </div>
              <div className="text-[11px] font-num text-[#ffd773]">4 G</div>
            </div>
            <img
              src={TFT_ICON_XP}
              alt="XP"
              referrerPolicy="no-referrer"
              className="hidden sm:block w-6 h-6 object-contain shrink-0"
            />
          </button>

          <button
            type="button"
            disabled={!canRoll}
            onClick={onReroll}
            className="flex-1 flex items-center justify-between px-1.5 sm:px-2.5 py-1.5 sm:py-2 bg-gradient-to-b from-[#3b2f17] to-[#211a0c] border border-[#b08d47] hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed text-left cursor-pointer"
          >
            <div>
              <div className="flex items-center gap-1 text-xs font-bold text-[#f5e6c4] whitespace-nowrap">
                <span className="text-[10px] sm:text-xs">새로고침</span>
                <kbd className="hidden sm:inline text-[10px] px-1 bg-[#140f06] text-[#f0d797] font-num">D</kbd>
              </div>
              <div className="text-[11px] font-num text-[#ffd773]">2 G</div>
            </div>
            <img
              src={TFT_ICON_REROLL}
              alt="Reroll"
              referrerPolicy="no-referrer"
              className="hidden sm:block w-6 h-6 object-contain shrink-0"
            />
          </button>
        </div>

        {/* Center: 5 Champion Shop Cards */}
        <div className="grid grid-cols-5 gap-1 sm:gap-1.5 h-[72px] sm:h-[96px]">
          {hud.shop.map((slot) => {
            if (!slot.champId || slot.purchased) {
              return (
                <div
                  key={slot.slotIndex}
                  className="h-[72px] sm:h-[96px] bg-[#070f18] border border-[#1d2a38] flex items-center justify-center text-[11px] text-[#4b5a6b]"
                >
                  {slot.purchased ? '구매 완료' : ''}
                </div>
              );
            }
            const def = CHAMPIONS[slot.champId];
            if (!def) return null;
            const tierColor = TIER_COLORS[def.cost] ?? '#8b99a8';
            const owned = hud.ownedCounts[def.id] ?? 0;
            const isPair = owned >= 2;
            const canBuy = hud.gold >= def.cost && !isCarousel;

            return (
              <button
                key={slot.slotIndex}
                type="button"
                disabled={!canBuy}
                onClick={() => onBuySlot(slot.slotIndex)}
                className="relative h-[72px] sm:h-[96px] overflow-hidden flex flex-col text-left bg-[#0d1926] hover:brightness-115 disabled:opacity-80 disabled:cursor-not-allowed transition-transform active:scale-[0.98] cursor-pointer"
                style={{
                  border: `2px solid ${isPair ? '#ffd452' : tierColor}`,
                  boxShadow: isPair ? '0 0 12px rgba(255,212,82,0.5)' : undefined,
                }}
              >
                <div className="relative h-[50px] sm:h-[70px] w-full overflow-hidden shrink-0">
                  <ChampionPortrait champId={def.id} variant="splash" className="w-full h-full" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#070f18]/90 via-[#070f18]/15 to-transparent" />

                  {owned > 0 && (
                    <span
                      className="absolute top-1 right-1 px-1.5 py-0.5 text-[10px] font-bold font-num"
                      style={{
                        background: isPair ? '#b88514' : 'rgba(9,19,30,0.9)',
                        color: isPair ? '#fff8df' : '#0ac8b9',
                        border: `1px solid ${isPair ? '#ffd452' : '#0ac8b9'}`,
                      }}
                    >
                      보유 {owned}
                    </span>
                  )}

                  {/* Real Set 19 Traits */}
                  <div className="absolute bottom-1 left-1.5 right-1.5 flex flex-col gap-0.5">
                    {def.traits.map((tid) => {
                      const tr = TRAITS[tid];
                      if (!tr) return null;
                      return (
                        <div key={tid} className="hidden sm:flex items-center gap-1 text-[10px] text-[#f0eadc] leading-tight drop-shadow">
                          {tr.iconUrl ? (
                            <img
                              src={tr.iconUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-3 h-3 shrink-0 opacity-95"
                            />
                          ) : (
                            <span
                              className="w-1.5 h-1.5 inline-block shrink-0"
                              style={{ backgroundColor: tr.color }}
                            />
                          )}
                          <span className="truncate">{tr.name}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Card Footer: Name + Cost */}
                <div
                  className="h-[20px] sm:h-[22px] flex items-center justify-between px-1 text-[10px] sm:text-[11px] font-bold shrink-0"
                  style={{
                    background: `linear-gradient(90deg, #0b1622 0%, ${tierColor}33 100%)`,
                  }}
                >
                  <span className="truncate text-[#f3ead6]">{def.name}</span>
                  <span className="font-num text-[#ffd773] shrink-0 ml-1">{def.cost}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Start Combat Button */}
        <button
          type="button"
          disabled={!isPlanning}
          onClick={onStartCombat}
          data-testid="start-combat-btn"
          className={`h-[72px] sm:h-[96px] flex flex-col items-center justify-center gap-1 font-bold text-[10px] sm:text-xs cursor-pointer ${
            isPlanning
              ? 'tft-btn-primary'
              : 'bg-[#0f1c2b] border border-[#2c3f54] text-[#7c8c9e] cursor-not-allowed'
          }`}
        >
          <Swords className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="whitespace-nowrap">
            {isPlanning ? '전투 시작!' : hud.phase === 'combat' ? '전투 중' : hud.phase === 'carousel' ? '공동 선택' : '대기 중'}
          </span>
        </button>
      </div>
    </div>
  );
}
