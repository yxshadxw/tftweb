import { memo, useEffect } from 'react';
import { Flame, Lock, Unlock } from 'lucide-react';
import { CHAMPIONS, TFT_ICON_REROLL, TFT_ICON_XP, TIER_COLORS, TRAITS } from '../game/data';
import { preloadChampionModel } from '../game/sknLoader';
import { GameHudSnapshot } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';

interface ShopDockProps {
  hud: GameHudSnapshot;
  dragSell?: { name: string; sellValue: number; over: boolean } | null;
  onBuyXp: () => void;
  onReroll: () => void;
  onBuySlot: (slotIndex: number) => void;
  onToggleLock: () => void;
}

function CoinIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill="#f0c454" stroke="#7a5410" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="4.5" fill="none" stroke="#fff3c4" strokeWidth="1.2" />
    </svg>
  );
}

const SHOP_TIER_FRAMES: Record<number, { border: string; footer: string; glow: string }> = {
  1: { border: '#7b8a94', footer: '#2f3a42', glow: 'rgba(123,138,148,0.28)' },
  2: { border: '#18a65a', footer: '#105c33', glow: 'rgba(24,166,90,0.34)' },
  3: { border: '#2480dc', footer: '#124a84', glow: 'rgba(36,128,220,0.38)' },
  4: { border: '#c436d6', footer: '#6f1b7a', glow: 'rgba(196,54,214,0.4)' },
  5: { border: '#ebb028', footer: '#8f630c', glow: 'rgba(235,176,40,0.45)' },
  7: { border: '#ffd052', footer: '#9c6a0e', glow: 'rgba(255,208,82,0.52)' },
};

function OddsShape({ cost, color }: { cost: number; color: string }) {
  if (cost === 1) {
    return <span className="w-1.5 h-1.5 rounded-full inline-block shrink-0" style={{ background: color }} />;
  }
  if (cost === 2) {
    return <span className="w-1.5 h-1.5 rounded-[1px] inline-block shrink-0" style={{ background: color }} />;
  }
  if (cost === 3) {
    return (
      <span
        className="inline-block shrink-0 w-0 h-0"
        style={{
          borderLeft: '3.5px solid transparent',
          borderRight: '3.5px solid transparent',
          borderBottom: `6px solid ${color}`,
        }}
      />
    );
  }
  if (cost === 4) {
    return <span className="w-1.5 h-1.5 rotate-45 inline-block shrink-0" style={{ background: color }} />;
  }
  return (
    <span
      className="w-2 h-2 inline-block shrink-0"
      style={{
        background: color,
        clipPath: 'polygon(50% 0%, 64% 35%, 100% 38%, 73% 62%, 82% 100%, 50% 80%, 18% 100%, 27% 62%, 0% 38%, 36% 35%)',
      }}
    />
  );
}

function shopDockEqual(prev: ShopDockProps, next: ShopDockProps): boolean {
  if (
    prev.dragSell?.name !== next.dragSell?.name ||
    prev.dragSell?.sellValue !== next.dragSell?.sellValue ||
    prev.dragSell?.over !== next.dragSell?.over
  ) {
    return false;
  }
  const a = prev.hud;
  const b = next.hud;
  if (a === b) return true;
  if (
    a.phase !== b.phase ||
    a.gold !== b.gold ||
    a.level !== b.level ||
    a.xp !== b.xp ||
    a.xpNeeded !== b.xpNeeded ||
    a.boardCount !== b.boardCount ||
    a.boardCap !== b.boardCap ||
    a.shopLocked !== b.shopLocked ||
    a.freeRerolls !== b.freeRerolls ||
    a.streak !== b.streak ||
    a.interest !== b.interest
  ) {
    return false;
  }
  if (
    a.incomePreview.base !== b.incomePreview.base ||
    a.incomePreview.interest !== b.incomePreview.interest ||
    a.incomePreview.streak !== b.incomePreview.streak
  ) {
    return false;
  }
  if (a.shopOdds.join(',') !== b.shopOdds.join(',')) return false;
  if (a.shop.length !== b.shop.length) return false;
  for (let i = 0; i < a.shop.length; i++) {
    if (a.shop[i].champId !== b.shop[i].champId || a.shop[i].purchased !== b.shop[i].purchased) {
      return false;
    }
  }
  for (const slot of b.shop) {
    if (!slot.champId) continue;
    if ((a.ownedCounts[slot.champId] ?? 0) !== (b.ownedCounts[slot.champId] ?? 0)) return false;
  }
  return true;
}

export const ShopDock = memo(function ShopDock({
  hud,
  dragSell,
  onBuyXp,
  onReroll,
  onBuySlot,
  onToggleLock,
}: ShopDockProps) {
  useEffect(() => {
    for (const slot of hud.shop) {
      if (!slot.champId || slot.purchased) continue;
      const def = CHAMPIONS[slot.champId];
      if (def?.apiName) preloadChampionModel(def.apiName);
    }
  }, [hud.shop]);

  const isCarousel = hud.phase === 'carousel';
  const xpPct =
    hud.level >= 10 ? 100 : Math.min(100, (hud.xp / Math.max(1, hud.xpNeeded)) * 100);
  const canXp = hud.gold >= 4 && hud.level < 10 && !isCarousel;
  const canRoll = (hud.gold >= 2 || hud.freeRerolls > 0) && !isCarousel;
  const streakAbs = Math.abs(hud.streak);
  const income = hud.incomePreview;
  const incomeTitle =
    `다음 라운드 수입: 기본 +${income.base} · 이자 +${income.interest} (10골드당 +1, 최대 +5) · ` +
    `연승/연패 +${income.streak} (2~4연속 +1, 5연속 +2, 6연속 이상 +3)` +
    (hud.streak > 0 ? ' · PvP 승리 시 +1G' : '');
  const xpTitle =
    hud.level >= 10
      ? '최대 레벨'
      : `Lv.${hud.level} · ${hud.xp}/${hud.xpNeeded} XP · 레벨업까지 ${Math.max(0, hud.xpNeeded - hud.xp)} XP`;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-20 pointer-events-none flex justify-center"
      data-testid="shop-dock"
      style={{
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="shop-dock-shell pointer-events-auto w-[96%] sm:w-[88%] lg:w-[78%] max-w-[1040px] rounded-t-[4px]">
        {/* TFT top strip: Lv + XP bar + shaped roll odds · elevated center gold crest · board cap + lock */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 px-2 h-8 border-b border-[#c8aa6e]/30 bg-gradient-to-b from-[#172028]/95 via-[#0f151b]/95 to-[#090d11]/98">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden">
            <div
              className="flex items-center gap-1 sm:gap-1.5 shrink-0"
              data-testid="level-xp-block"
              title={xpTitle}
            >
              <span className="tft-level-badge">
                <span className="font-num text-[10px] sm:text-[11px] font-bold text-[#f7ebcd] leading-none">
                  Lvl.{hud.level}
                </span>
              </span>
              <div className="flex flex-col gap-[2px] w-[44px] sm:w-[66px] md:w-[88px]">
                <div className="relative h-[5px] bg-[#05080b] border border-[#2b3f52] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#1d6fc4] via-[#4fb3ff] to-[#a6e6ff] transition-[width] duration-200"
                    style={{ width: `${xpPct}%` }}
                  />
                  <div className="shop-xp-ticks absolute inset-0 pointer-events-none" />
                </div>
                <span
                  data-testid="xp-value"
                  className="font-num text-[8px] leading-none text-[#9ed0ff] whitespace-nowrap"
                >
                  {hud.level >= 10 ? 'MAX' : `${hud.xp} / ${hud.xpNeeded}`}
                </span>
              </div>
            </div>

            <div
              className="flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden"
              title={`상점 확률 · Lv.${hud.level} (1~5코스트, Set 19 Patch 19.2 기준)`}
              data-testid="odds-row"
            >
              {hud.shopOdds.map((odd, i) => (
                <span
                  key={i}
                  className="flex items-center gap-[3px] whitespace-nowrap font-num text-[8px] sm:text-[9px] md:text-[10px] font-semibold"
                  style={{ color: TIER_COLORS[i + 1] }}
                >
                  <OddsShape cost={i + 1} color={TIER_COLORS[i + 1]} />
                  {odd}%
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 justify-center">
            <div
              className="shop-gold-crest relative -mt-3 h-9 min-w-[78px] sm:min-w-[92px] px-4 flex items-center justify-center gap-1.5"
              title={incomeTitle}
            >
              <CoinIcon className="w-4 h-4 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
              <span
                data-testid="gold-value"
                className="font-num text-[15px] sm:text-[16px] font-bold text-[#ffe38f] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
              >
                {hud.gold}
              </span>
              {hud.interest > 0 && (
                <span
                  data-testid="interest-value"
                  className="font-num text-[9px] font-semibold text-[#8fd0ff] leading-none"
                  title="이자: 보유 골드 10당 +1, 최대 +5"
                >
                  +{hud.interest}
                </span>
              )}
              {hud.interest === 0 && (
                <span data-testid="interest-value" className="sr-only">+{hud.interest}</span>
              )}
              {/* One pip per interest gold (10G each, up to 5). */}
              <span className="absolute left-1/2 -translate-x-1/2 bottom-[3px] flex gap-[3px]" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={`w-[5px] h-[3px] rounded-full ${hud.interest >= n ? 'bg-[#ffd452]' : 'bg-white/15'}`} />
                ))}
              </span>
            </div>

            <div
              className="shop-resource-pill border-[#5b3d2a]"
              title={
                hud.streak === 0
                  ? '연승/연패 없음 (2연속부터 보너스 골드)'
                  : `${hud.streak > 0 ? '연승' : '연패'} ${streakAbs} · 골드 보너스 +${income.streak}`
              }
            >
              <Flame
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: hud.streak < 0 ? '#6fb7ff' : '#ff9a3c' }}
              />
              <span
                data-testid="streak-value"
                className="font-num text-[11px] font-bold leading-none"
                style={{ color: hud.streak < 0 ? '#9fd0ff' : '#ffd0a0' }}
              >
                {streakAbs}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            <div
              data-testid="board-cap"
              className="flex items-center gap-1 px-2 h-5 bg-[#0e151b] border border-[#b89852]/65 text-[9px] sm:text-[10px] font-bold text-[#f2e6c8] whitespace-nowrap rounded-[2px]"
              title="현재 전장 배치 인원 / 최대 배치 가능 인원"
            >
              <span>배치</span>
              <span className="font-num text-[#ffe699]">{hud.boardCount}/{hud.boardCap}</span>
            </div>
            <button
              type="button"
              onClick={onToggleLock}
              className={`h-5 px-1.5 flex items-center gap-1 rounded-[2px] border whitespace-nowrap cursor-pointer transition-colors ${
                hud.shopLocked
                  ? 'bg-[#332710] border-[#e8c266] text-[#ffe18c]'
                  : 'bg-[#0f161c] border-[#4b5a68]/70 text-[#cbd4de] hover:border-[#b89852] hover:text-[#ffd773]'
              }`}
              aria-label="상점 잠금"
              title="상점 잠금 (다음 라운드까지 유지)"
            >
              {hud.shopLocked ? (
                <Lock className="w-3 h-3 text-[#ffd773]" />
              ) : (
                <Unlock className="w-3 h-3" />
              )}
              <span className="hidden lg:inline text-[9px]">
                {hud.shopLocked ? '잠금 중' : '잠금'}
              </span>
            </button>
          </div>
        </div>

        {/* Main row: stacked XP / reroll buttons + 5 full-bleed shop cards */}
        <div className="flex items-stretch gap-1 sm:gap-1.5 px-1 sm:px-1.5 pt-1 sm:pt-1.5 pb-1 sm:pb-1.5">
          <div className="w-[92px] sm:w-[128px] md:w-[150px] shrink-0 flex flex-col gap-1" data-testid="shop-buttons">
            <button
              type="button"
              data-testid="buy-xp-btn"
              disabled={!canXp}
              onClick={onBuyXp}
              title="경험치 구매 (F) · 4골드 · 경험치 +4"
              aria-label="경험치 구매, 4 골드"
              className="shop-action-btn shop-xp-btn group relative flex-1 min-h-0 px-1.5 sm:px-2.5 flex items-center justify-between gap-1 overflow-hidden border border-[#8a7245] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <span className="relative z-[1] flex flex-col items-start leading-tight">
                <span className="flex items-center gap-1 text-[8px] sm:text-[10px] md:text-[11px] font-bold text-[#f6ecd4] whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  경험치 구매
                  <kbd className="hidden sm:inline-flex items-center justify-center px-1 h-[13px] rounded-[2px] border border-[#b89a5c]/70 bg-black/55 font-num text-[8px] font-bold text-[#f0d797] leading-none">
                    F
                  </kbd>
                </span>
                <span className="flex items-center gap-0.5 font-num text-[9px] sm:text-[10px] font-bold text-[#ffd773]">
                  <CoinIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3" />4
                </span>
              </span>
              <img
                src={TFT_ICON_XP}
                alt=""
                referrerPolicy="no-referrer"
                className="shop-btn-glyph w-7 h-7 sm:w-9 sm:h-9 shrink-0 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
              />
            </button>

            <button
              type="button"
              data-testid="reroll-btn"
              disabled={!canRoll}
              onClick={onReroll}
              title={hud.freeRerolls > 0 ? `상점 새로고침 (D) · 무료 ${hud.freeRerolls}회` : '상점 새로고침 (D) · 2골드'}
              aria-label={hud.freeRerolls > 0 ? `상점 새로고침, 무료 ${hud.freeRerolls}회` : '상점 새로고침, 2 골드'}
              className="shop-action-btn shop-reroll-btn group relative flex-1 min-h-0 px-1.5 sm:px-2.5 flex items-center justify-between gap-1 overflow-hidden border border-[#75633f] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <span className="relative z-[1] flex flex-col items-start leading-tight">
                <span className="flex items-center gap-1 text-[8px] sm:text-[10px] md:text-[11px] font-bold text-[#f6ecd4] whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  새로고침
                  <kbd className="hidden sm:inline-flex items-center justify-center px-1 h-[13px] rounded-[2px] border border-[#b89a5c]/70 bg-black/55 font-num text-[8px] font-bold text-[#f0d797] leading-none">
                    D
                  </kbd>
                </span>
                {hud.freeRerolls > 0 ? (
                  <span
                    data-testid="free-rerolls-value"
                    className="font-num text-[9px] sm:text-[10px] font-bold text-[#7df5c8]"
                  >
                    무료 {hud.freeRerolls}
                  </span>
                ) : (
                  <span className="flex items-center gap-0.5 font-num text-[9px] sm:text-[10px] font-bold text-[#ffd773]">
                    <CoinIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3" />2
                  </span>
                )}
              </span>
              <img
                src={TFT_ICON_REROLL}
                alt=""
                referrerPolicy="no-referrer"
                className="shop-btn-glyph shop-btn-glyph-spin w-7 h-7 sm:w-8 sm:h-8 shrink-0 object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
              />
            </button>
          </div>

          {/* 5 full-bleed splash cards (or drag-to-sell overlay when dragging a champion) */}
          <div className="relative flex-1 min-w-0 grid grid-cols-5 gap-1 sm:gap-1.5">
            {dragSell && (
              <div
                data-testid="drag-sell-zone"
                className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 rounded-[3px] border-2 transition-colors duration-100"
                style={{
                  background: dragSell.over
                    ? 'linear-gradient(180deg, rgba(132,30,30,0.92) 0%, rgba(72,14,14,0.95) 100%)'
                    : 'linear-gradient(180deg, rgba(24,20,12,0.88) 0%, rgba(12,10,6,0.92) 100%)',
                  borderColor: dragSell.over ? '#ffcf5c' : '#c8aa6e',
                  boxShadow: dragSell.over
                    ? '0 0 22px rgba(255, 207, 92, 0.55), inset 0 0 18px rgba(255, 96, 96, 0.35)'
                    : 'inset 0 0 14px rgba(200, 170, 110, 0.2)',
                }}
              >
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#fff5dc] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  <span>{dragSell.name} 판매</span>
                  <span className="flex items-center gap-0.5 font-num text-[#ffd859]">
                    <CoinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />+{dragSell.sellValue}
                  </span>
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-[#e2cfa2]">
                  {dragSell.over ? '놓으면 즉시 판매됩니다' : '여기로 끌어 판매'}
                </div>
              </div>
            )}
            {hud.shop.map((slot) => {
              if (!slot.champId || slot.purchased) {
                return (
                  <div
                    key={`empty_${slot.slotIndex}`}
                    data-testid={`shop-slot-${slot.slotIndex}`}
                    className={`shop-card relative bg-[#0c0b09] border flex items-center justify-center text-[9px] sm:text-[10px] text-[#746a54] ${
                      slot.purchased ? 'shop-card-bought border-[#393122]' : 'border-[#221d15]'
                    }`}
                  >
                    {slot.purchased ? (
                      <span className="px-1.5 py-0.5 border border-[#4a3f2b] bg-[#15130e]/80 text-[#b9a57d]">
                        구매 완료
                      </span>
                    ) : (
                      <span className="opacity-20 text-[18px] leading-none">✦</span>
                    )}
                  </div>
                );
              }
              const def = CHAMPIONS[slot.champId];
              if (!def) return null;
              const tierStyle = SHOP_TIER_FRAMES[def.cost] ?? { border: TIER_COLORS[def.cost] ?? '#6e7d8a', footer: '#3b464f' };
              const tierColor = tierStyle.border;
              const owned = hud.ownedCounts[def.id] ?? 0;
              const isPair = owned >= 2;
              const isLegendaryUnlock = def.cost >= 7 || (slot.slotIndex === 4 && def.id === 'DA_Seraphine19_Indie');
              const canBuy = hud.gold >= def.cost && !isCarousel;

              return (
                <button
                  key={`${slot.slotIndex}_${slot.champId}`}
                  type="button"
                  data-testid={`shop-slot-${slot.slotIndex}`}
                  disabled={!canBuy}
                  onClick={() => onBuySlot(slot.slotIndex)}
                  className="shop-card shop-card-enter group relative overflow-hidden text-left bg-[#0d1115] disabled:opacity-80 disabled:cursor-not-allowed transition-transform duration-150 ease-out hover:-translate-y-[2px] active:scale-[0.97] cursor-pointer"
                  style={{
                    border: `2px solid ${isPair || isLegendaryUnlock ? '#ffd452' : tierColor}`,
                    boxShadow: isPair
                      ? '0 0 16px rgba(255,212,82,0.68), inset 0 0 10px rgba(255,212,82,0.22)'
                      : isLegendaryUnlock
                        ? '0 0 18px rgba(255,214,92,0.68), inset 0 0 10px rgba(255,214,92,0.3)'
                        : `0 0 8px ${tierStyle.glow}, inset 0 0 0 1px rgba(0,0,0,0.55)`,
                    animationDelay: `${slot.slotIndex * 45}ms`,
                  }}
                >
                  <ChampionPortrait
                    champId={def.id}
                    variant="splash"
                    className="absolute inset-0 w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.07]"
                  />
                  {/* Soft lower-left scrim so borderless TFT traits read crisply without boxing over splash art */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(6,9,12,0.12) 0%, rgba(6,9,12,0.08) 38%, rgba(6,9,12,0.72) 72%, rgba(6,9,12,0.92) 100%)',
                    }}
                  />

                  {/* Borderless TFT trait list stacked directly above the solid tier footer */}
                  <div
                    className="absolute left-1.5 bottom-[24px] sm:bottom-[26px] flex flex-col gap-[1px] z-[2]"
                    style={{ right: 6 }}
                  >
                    {def.traits.map((tid) => {
                      const tr = TRAITS[tid];
                      if (!tr) return null;
                      return (
                        <div
                          key={tid}
                          className="flex items-center gap-1 w-fit max-w-full text-[8px] sm:text-[9px] font-semibold text-[#f7f3e6] leading-tight"
                          style={{ textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.9)' }}
                        >
                          {tr.iconUrl ? (
                            <img
                              src={tr.iconUrl}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 brightness-125 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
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

                  {owned > 0 && (
                    <span
                      className="absolute top-1 right-1 z-[2] px-1 py-0.5 text-[8px] sm:text-[9px] font-bold font-num leading-none flex items-center gap-0.5"
                      title={owned >= 8 ? '구매 시 3성 합성 가능' : isPair ? '구매 시 2성 합성' : `보유 ${owned}기`}
                      style={{
                        background: isPair ? 'linear-gradient(180deg, #b88c28, #6e4f12)' : 'rgba(15,13,10,0.92)',
                        color: isPair ? '#fff8df' : '#d6bd82',
                        border: `1px solid ${isPair ? '#ffe184' : '#ad9460'}`,
                      }}
                    >
                      <span>{owned >= 8 ? '★★★' : isPair ? '★★' : owned}</span>
                      {isPair && <span className="opacity-85">({owned})</span>}
                    </span>
                  )}

                  {/* Solid opaque TFT tier-colored bottom bar with Name + Cost */}
                  <div
                    className="absolute left-0 right-0 bottom-0 h-[21px] sm:h-[23px] px-1.5 z-[2] flex items-center justify-between gap-1 border-t border-black/35"
                    style={{
                      background: tierStyle.footer,
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
                    }}
                  >
                    <span className="truncate text-[9px] sm:text-[10px] md:text-[11px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {def.name}
                    </span>
                    <span className="flex items-center gap-0.5 font-num text-[9px] sm:text-[10px] md:text-[11px] font-bold text-[#ffe699] shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      <CoinIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      {def.cost}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}, shopDockEqual);
