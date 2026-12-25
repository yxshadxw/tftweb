import { memo, useEffect, useState, type CSSProperties } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { CHAMPIONS, TIER_COLORS, TRAITS } from '../game/data';
import { preloadChampionModel } from '../game/sknLoader';
import { useTeamPlan } from '../game/teamPlan';
import type { GameHudSnapshot } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';
import { LockBadge, SkillTip, StatIcon } from './UnitPanel';

interface ShopDockProps {
  hud: GameHudSnapshot;
  dragSell?: { name: string; sellValue: number; over: boolean } | null;
  onBuyXp: () => void;
  onReroll: () => void;
  onBuySlot: (slotIndex: number) => void;
  onToggleLock: () => void;
  onOpenPlanner: () => void;
}

/** Name bar colour of each cost, read off the live shop. */
const COST_BAR: Record<number, string> = { 1: '#56636b', 2: '#1c6b43', 3: '#20518f', 4: '#8f1f8c', 5: '#b5812b', 7: '#c9962f' };

/** Cost gem: circle, triangle, diamond, pentagon. */
export function CostGem({ cost, className }: { cost: number; className?: string }) {
  const c = TIER_COLORS[cost] ?? '#8b99a8';
  return (
    <svg viewBox="0 0 12 12" className={className ?? 'cost-gem'} aria-hidden>
      {cost <= 2 ? <circle cx="6" cy="6" r="4.200" fill={c} />
        : cost === 3 ? <path d="M6 1.200L11 10H1z" fill={c} />
          : cost === 4 ? <path d="M6 .600L11 6l-5 5.400L1 6z" fill={c} />
            : <path d="M6 .800l5.200 3.800-2 6.200H2.800L.8 4.600z" fill={c} />}
    </svg>
  );
}

/** Spartan helmet: empty shop cards, the team planner and its marks. */
export function Helmet({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M12 2C6.500 2 4 6 4 10.500c0 4 .8 7.500 3.500 11.500l2.700-1.500.4-8.200L7 10.400l.6-1.600L11 10v3l1 1 1-1v-3l3.400-1.200.6 1.600-3.600 1.900.4 8.200 2.700 1.500C19.200 18 20 14.500 20 10.500 20 6 17.500 2 12 2z" fill="currentColor" />
    </svg>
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
  const keys = ['phase', 'gold', 'level', 'xp', 'xpNeeded', 'shopLocked', 'freeRerolls', 'streak', 'interest'] as const;
  if (keys.some((k) => a[k] !== b[k])) return false;
  if (a.incomePreview.base !== b.incomePreview.base || a.incomePreview.streak !== b.incomePreview.streak) return false;
  if (a.shopOdds.join() !== b.shopOdds.join() || a.shop.length !== b.shop.length) return false;
  return b.shop.every(
    (slot, i) =>
      a.shop[i].champId === slot.champId &&
      a.shop[i].purchased === slot.purchased &&
      a.shop[i].star === slot.star &&
      (!slot.champId || a.ownedCounts[slot.champId] === b.ownedCounts[slot.champId]),
  );
}

export const ShopDock = memo(function ShopDock({ hud, dragSell, onBuyXp, onReroll, onBuySlot, onToggleLock, onOpenPlanner }: ShopDockProps) {
  const plan = useTeamPlan();
  const [hover, setHover] = useState<{ champId: string; slot: number } | null>(null);
  useEffect(() => {
    for (const slot of hud.shop) {
      if (!slot.champId || slot.purchased) continue;
      const def = CHAMPIONS[slot.champId];
      if (def?.apiName) preloadChampionModel(def.apiName);
    }
  }, [hud.shop]);

  const maxed = hud.level >= hud.levelCap;
  const xpPct = maxed ? 100 : Math.min(100, (hud.xp / Math.max(1, hud.xpNeeded)) * 100);
  const canXp = hud.gold >= 4 && !maxed;
  const canRoll = hud.gold >= 2 || hud.freeRerolls > 0;
  const income = hud.incomePreview;
  const locks = new Set(hud.unlockQuests.map((q) => q.champId));
  const tip = hover && hud.shop[hover.slot]?.champId === hover.champId && !hud.shop[hover.slot].purchased ? CHAMPIONS[hover.champId] : null;

  return (
    <div className="shop-dock" data-testid="shop-dock">
      {tip && (
        <div className="unit-tip shop-tip">
          <SkillTip
            champId={tip.id}
            star={1}
            stats={{ ap: 100, ad: 1, maxHp: tip.hp, armor: tip.armor, mr: tip.mr }}
            name={tip.spellName}
            desc={tip.spellDesc}
            icon={tip.spellIconUrl}
          />
        </div>
      )}
      <div className="shop-top">
        <div
          className="shop-level"
          data-testid="level-xp-block"
          title={maxed ? '최대 레벨' : `레벨업까지 경험치 ${Math.max(0, hud.xpNeeded - hud.xp)}`}
        >
          <b>{hud.level}레벨</b>
          <span data-testid="xp-value">{maxed ? '' : `${hud.xp}/${hud.xpNeeded}`}</span>
          {!maxed && <i><em style={{ width: `${xpPct}%` }} /></i>}
        </div>
        <div className="shop-odds" data-testid="odds-row" title="현재 레벨의 비용별 등장 확률">
          {hud.shopOdds.map((odd, i) => (
            <span key={i} style={{ color: TIER_COLORS[i + 1] }}>
              <CostGem cost={i + 1} />
              {odd}%
            </span>
          ))}
        </div>
        <div className="shop-pill">
          <button type="button" onClick={onOpenPlanner} title="팀 플래너" aria-label="팀 플래너 열기" data-testid="planner-pill">
            <Helmet />
          </button>
        </div>
      </div>
      <div
        className="shop-gold"
        title={`다음 라운드 수입: 기본 ${income.base} + 이자 ${income.interest} + 연승/연패 ${income.streak}`}
      >
        <StatIcon id="GOLD" />
        <b data-testid="gold-value">{hud.gold}</b>
        <span data-testid="interest-value" className="sr-only">+{hud.interest}</span>
      </div>
      <div
        className={`shop-streak ${hud.streak < 0 ? 'cold' : hud.streak > 0 ? 'hot' : ''}`}
        title={hud.streak === 0 ? '연승/연패 없음' : `${Math.abs(hud.streak)}${hud.streak > 0 ? '연승' : '연패'} · 보너스 골드 +${income.streak}`}
      >
        <svg viewBox="0 0 20 20" aria-hidden>
          <path d="M10.500 1c.6 3.400 5.500 5.600 5.500 11a6 6 0 0 1-12 .200C4 9.600 5.500 8.200 6.200 6c1 .7 1.600 1.600 1.800 2.700C9.800 6.800 10.700 4 10.500 1zM10 10c-1.500 1.700-2.300 2.700-2.300 4.100a2.300 2.300 0 0 0 4.600 0c0-1.400-.8-2.400-2.300-4.100z" fill="currentColor" fillRule="evenodd" />
        </svg>
        <b data-testid="streak-value">{Math.abs(hud.streak)}</b>
      </div>
      <button
        type="button"
        className={`shop-lock ${hud.shopLocked ? 'on' : ''}`}
        onClick={onToggleLock}
        aria-pressed={hud.shopLocked}
        aria-label="상점 잠금"
        title="상점 잠금"
      >
        {hud.shopLocked ? <Lock size="1.15em" /> : <LockOpen size="1.15em" />}
      </button>

      <div className="shop-main">
        <div className="shop-buttons" data-testid="shop-buttons">
          <div><button type="button" data-testid="buy-xp-btn" className="shop-xp" disabled={!canXp} onClick={onBuyXp}>
            <span>
              경험치 구매
              <small><StatIcon id="GOLD" />4</small>
            </span>
            <svg viewBox="0 0 24 24" aria-hidden><path d="M12 3l9 9-3 2.500-6-6-6 6L3 12zM12 11l6 6-2.500 2.500L12 16l-3.500 3.500L6 17z" fill="currentColor" /></svg>
          </button>
          <span className="shop-hint" role="tooltip"><b>경험치 구매 [F]</b>경험치 4를 구매합니다. 레벨이 오르면 전장에 챔피언을 더 놓을 수 있습니다.</span></div>
          <div><button type="button" data-testid="reroll-btn" className="shop-roll" disabled={!canRoll} onClick={onReroll}>
            <span>
              새로고침
              <small><StatIcon id="GOLD" />{hud.freeRerolls > 0 ? 0 : 2}</small>
            </span>
            {hud.freeRerolls > 0 && <em data-testid="free-rerolls-value">{hud.freeRerolls}</em>}
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M18.500 7A8.500 8.500 0 1 0 20.500 13" fill="none" stroke="currentColor" strokeWidth="3" />
              <path d="M21.500 2.500v8h-8z" fill="currentColor" />
            </svg>
          </button>
          <span className="shop-hint" role="tooltip"><b>새로고침 [D]</b>상점을 새로고침해서 새로운 챔피언을 만나 보세요.</span></div>
        </div>

        <div className="shop-cards">
          {dragSell && (
            <div data-testid="drag-sell-zone" className={`shop-sell ${dragSell.over ? 'over' : ''}`}>
              <b>{dragSell.name} 판매</b>
              <span><StatIcon id="GOLD" />{dragSell.sellValue}</span>
            </div>
          )}
          {hud.shop.map((slot) => {
            const def = slot.champId && !slot.purchased ? CHAMPIONS[slot.champId] : null;
            if (!def) {
              return (
                <div key={`empty_${slot.slotIndex}`} data-testid={`shop-slot-${slot.slotIndex}`} className="shop-card empty">
                  <Helmet />
                </div>
              );
            }
            const owned = hud.ownedCounts[def.id] ?? 0;
            const upgrade = slot.star ? slot.star : owned >= 8 ? 3 : owned % 3 === 2 ? 2 : 0;
            const price = def.cost * 3 ** ((slot.star ?? 1) - 1);
            const poor = hud.gold < price;
            return (
              <button
                key={`${slot.slotIndex}_${slot.champId}`}
                type="button"
                data-testid={`shop-slot-${slot.slotIndex}`}
                aria-label={`${def.name}${slot.star ? ` ${slot.star}성` : ''} 구매, ${price}골드`}
                aria-disabled={poor}
                onClick={() => {
                  if (!poor) onBuySlot(slot.slotIndex);
                }}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHover({ champId: def.id, slot: slot.slotIndex })}
                onPointerLeave={() => setHover(null)}
                className={`shop-card ${poor ? 'poor' : ''} ${owned > 0 ? 'have' : ''} ${upgrade ? 'upgrade' : ''}`}
                style={{ '--tier': TIER_COLORS[def.cost] ?? '#6e7d8a', '--bar': COST_BAR[def.cost] ?? '#56636b', animationDelay: `${slot.slotIndex * 40}ms` } as CSSProperties}
              >
                <ChampionPortrait champId={def.id} variant="splash" className="shop-art" />
                <CostGem cost={def.cost} className="shop-gem" />
                {plan.marks && plan.ids.includes(def.id) && <span className="shop-planned" title="팀 플래너에 있는 챔피언"><Helmet /></span>}
                {locks.has(def.id) && <LockBadge open />}
                {upgrade > 0 && <span className={`shop-stars s${upgrade}`}>{'★'.repeat(upgrade)}</span>}
                <span className="shop-traits">
                  {def.traits.map((tid) => TRAITS[tid] && (
                    <span key={tid}>
                      {TRAITS[tid].iconUrl && <img src={TRAITS[tid].iconUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />}
                      {TRAITS[tid].name}
                    </span>
                  ))}
                </span>
                <span className="shop-name">
                  <span>{def.name}</span>
                  <span><StatIcon id="GOLD" />{price}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}, shopDockEqual);
