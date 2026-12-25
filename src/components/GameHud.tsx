import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpDown,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Droplet,
  Flame,
  Gem,
  Heart,
  Magnet,
  Pause,
  Ruler,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { FullscreenButton } from './Overlays';
import {
  CHAMPIONS,
  COMPLETED_ITEM_IDS,
  ITEMS,
  MAGNETIC_REMOVER_ID,
  TACTICIAN_AVATAR,
  TIER_COLORS,
  TRAITS,
  getRoundIconUrl,
  ROLE_LABEL,
  ROLE_RULE,
} from '../game/data';
import { combineItems } from '../game/rules';
import { GameHudSnapshot, ItemId } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';

interface GameHudProps {
  hud: GameHudSnapshot;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectItem: (index: number | null) => void;
  onEquipOnSelected: () => void;
  onUnequipSelectedItem: (itemIndex: number) => void;
  onDragEquipItem: (itemIndex: number, targetUid: string) => void;
  getUnitAtScreenPoint: (clientX: number, clientY: number) => string | null;
  onItemDragHover: (uid: string | null) => void;
  onScoutPlayer: (id: string | null) => void;
  onSellSelected: () => void;
  onToggleSelectedLocation: () => void;
  onCloseSelected: () => void;
  onFlipRecord: () => void;
  onBlingOffer: (cashOut: boolean) => void;
}

export function GameHud({
  hud,
  onToggleMute,
  onPause,
  onSelectItem,
  onEquipOnSelected,
  onUnequipSelectedItem,
  onDragEquipItem,
  getUnitAtScreenPoint,
  onItemDragHover,
  onScoutPlayer,
  onSellSelected,
  onToggleSelectedLocation,
  onCloseSelected,
  onFlipRecord,
  onBlingOffer,
}: GameHudProps) {
  const [dragState, setDragState] = useState<{
    index: number;
    itemId: ItemId;
    startX: number;
    startY: number;
    x: number;
    y: number;
    /** Finger offset so the drop target sits above the touch point. */
    lift: number;
    moved: boolean;
    hoverUid: string | null;
  } | null>(null);
  const dragRef = useRef(dragState);
  dragRef.current = dragState;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const [recipeBookOpen, setRecipeBookOpen] = useState(false);
  const [unlocksOpen, setUnlocksOpen] = useState(false);
  const [damageMeterOpen, setDamageMeterOpen] = useState(true);
  const [meterTab, setMeterTab] = useState<'damage' | 'taken'>('damage');
  const [traitInfoId, setTraitInfoId] = useState<string | null>(null);
  const [itemPanelOpen, setItemPanelOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tft_items_open') !== '0';
    } catch {
      return true;
    }
  });
  const toggleItemPanel = () => {
    setItemPanelOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tft_items_open', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [traitFlash, setTraitFlash] = useState<{ id: string; name: string; count: number } | null>(null);
  const traitTierPrev = useRef<Record<string, number>>({});
  const traitFlashTimer = useRef<number | undefined>(undefined);

  // Animate a banner + glow whenever a trait reaches a new active tier.
  useEffect(() => {
    // While scouting, activeTraits belongs to the opponent: keep our own tiers and stay quiet.
    if (hud.scoutingId) return;
    const prev = traitTierPrev.current;
    const next: Record<string, number> = {};
    const activateds: Array<{ id: string; name: string; count: number }> = [];
    for (const tr of hud.activeTraits) {
      next[tr.id] = tr.tier;
      if (tr.tier > (prev[tr.id] ?? 0)) {
        activateds.push({ id: tr.id, name: tr.name, count: tr.count });
      }
    }
    traitTierPrev.current = next;
    const activated = activateds[0]; // activeTraits is sorted strongest first
    if (!activated) return;
    setTraitFlash(activated);
    window.clearTimeout(traitFlashTimer.current);
    traitFlashTimer.current = window.setTimeout(() => setTraitFlash(null), 1900);
  }, [hud.activeTraits, hud.scoutingId]);

  useEffect(() => () => window.clearTimeout(traitFlashTimer.current), []);

  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const moved = cur.moved || dist >= 4;
      const hoverUid = moved ? getUnitAtScreenPoint(e.clientX, e.clientY - cur.lift) : null;
      if (moved) e.preventDefault();
      // Move the drag ghost directly on the compositor. React state only updates when the hover target changes,
      // so dragging no longer re-renders the whole HUD on every pointer event.
      const ghost = ghostRef.current;
      if (ghost) {
        ghost.style.transform = `translate3d(${e.clientX}px, ${e.clientY - cur.lift}px, 0) translate(-50%, -50%)`;
      }
      if (hoverUid !== cur.hoverUid) onItemDragHover(hoverUid);
      if (moved !== cur.moved || hoverUid !== cur.hoverUid) {
        const next = { ...cur, x: e.clientX, y: e.clientY, moved, hoverUid };
        dragRef.current = next;
        setDragState(next);
      }
    };
    const finishDrag = (e: PointerEvent, cancelled: boolean) => {
      const cur = dragRef.current;
      onItemDragHover(null);
      setDragState(null);
      if (!cur || cancelled) return;
      if (cur.moved) {
        // Fall back to the last hovered unit when pointerup lands a few pixels off.
        const targetUid = getUnitAtScreenPoint(e.clientX, e.clientY - cur.lift) ?? cur.hoverUid;
        if (targetUid) {
          onDragEquipItem(cur.index, targetUid);
        }
      } else {
        onSelectItem(hudRef.current.selectedItemIndex === cur.index ? null : cur.index);
      }
    };
    const onUp = (e: PointerEvent) => finishDrag(e, false);
    const onCancel = (e: PointerEvent) => finishDrag(e, true);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [dragState !== null, getUnitAtScreenPoint, onDragEquipItem, onItemDragHover, onSelectItem]);

  // Group identical consumables into stacked display slots while preserving raw itemBench indices.
  const itemSlots = useMemo(() => {
    const out: Array<{ itemId: ItemId; firstIndex: number; indices: number[]; count: number }> = [];
    const consumableMap = new Map<ItemId, { itemId: ItemId; firstIndex: number; indices: number[]; count: number }>();
    for (let i = 0; i < hud.itemBench.length; i++) {
      const id = hud.itemBench[i];
      const def = ITEMS[id];
      if (def?.isConsumable) {
        const existing = consumableMap.get(id);
        if (existing) {
          existing.indices.push(i);
          existing.count += 1;
        } else {
          const entry = { itemId: id, firstIndex: i, indices: [i], count: 1 };
          consumableMap.set(id, entry);
          out.push(entry);
        }
      } else {
        out.push({ itemId: id, firstIndex: i, indices: [i], count: 1 });
      }
    }
    return out;
  }, [hud.itemBench]);

  const selectedItemId =
    hud.selectedItemIndex !== null ? hud.itemBench[hud.selectedItemIndex] ?? null : null;
  const selectedItemDef = selectedItemId ? ITEMS[selectedItemId] : null;
  const selectedItemRecipes =
    selectedItemId && selectedItemDef && !selectedItemDef.isConsumable
      ? COMPLETED_ITEM_IDS.filter((cid) => {
          const it = ITEMS[cid];
          if (!it?.recipe) return false;
          return (
            cid === selectedItemId ||
            it.recipe[0] === selectedItemId ||
            it.recipe[1] === selectedItemId
          );
        })
      : [];

  // Live craft preview when dragging over a unit that holds a combinable component
  let hoverCraftPreview: {
    targetName: string;
    craftedName?: string;
    full?: boolean;
    isRemover?: boolean;
    equippedCount?: number;
  } | null = null;
  if (dragState?.moved && dragState.hoverUid) {
    const selfPlayer = hud.players.find((p) => p.isHuman);
    const targetUnit = selfPlayer?.boardUnits.find((u) => u.uid === dragState.hoverUid);
    if (targetUnit) {
      const targetDef = CHAMPIONS[targetUnit.champId];
      if (dragState.itemId === MAGNETIC_REMOVER_ID) {
        hoverCraftPreview = {
          targetName: targetDef?.name ?? '',
          isRemover: true,
          full: targetUnit.items.length === 0,
          equippedCount: targetUnit.items.length,
        };
      } else {
        let craftedName: string | undefined;
        for (const existing of targetUnit.items) {
          const crafted = combineItems(existing, dragState.itemId);
          if (crafted && ITEMS[crafted]) {
            craftedName = ITEMS[crafted].name;
            break;
          }
        }
        hoverCraftPreview = {
          targetName: targetDef?.name ?? '',
          craftedName,
          full: !craftedName && targetUnit.items.length >= 3,
        };
      }
    }
  }

  const su = hud.selectedUnit;
  const statRows = useMemo<
    Array<{
      label: string;
      value: string | number;
      color: string;
      tip: string;
      Icon: typeof Heart;
    }>
  >(
    () => {
      if (!su) return [];
      const rows: Array<{
        label: string;
        value: string | number;
        color: string;
        tip: string;
        Icon: typeof Heart;
      }> = [
        {
          label: '체력',
          value: su.inCombat && su.hpNow !== undefined ? `${su.hpNow}/${su.hp}` : su.hp,
          color: '#6de096',
          Icon: Heart,
          tip: su.inCombat && su.hpNow !== undefined
            ? `현재 체력 ${su.hpNow} / 최대 ${su.hp} · 기본 ${su.baseHp}`
            : `기본 ${su.baseHp} · 보너스 ${su.hp - su.baseHp} · 총 ${su.hp}`,
        },
        { label: '공격력', value: su.ad, color: '#f2ae66', Icon: Swords, tip: `기본 ${su.baseAd} · 보너스 ${su.ad - su.baseAd} · 총 ${su.ad}` },
        { label: '주문력', value: su.ap, color: '#5cd6ff', Icon: Sparkles, tip: `기본 ${su.baseAp} · 보너스 ${su.ap - su.baseAp} · 총 ${su.ap}` },
        { label: '방어력', value: su.armor, color: '#d2dce6', Icon: Shield, tip: `기본 ${su.baseArmor} · 보너스 ${su.armor - su.baseArmor} · 총 ${su.armor}` },
        { label: '마법 저항력', value: su.mr, color: '#9cc8ff', Icon: Gem, tip: `기본 ${su.baseMr} · 보너스 ${su.mr - su.baseMr} · 총 ${su.mr}` },
        { label: '공격 속도', value: su.as.toFixed(2), color: '#e8d27d', Icon: Wind, tip: `기본 ${su.baseAs.toFixed(2)} · 보너스 +${(su.as - su.baseAs).toFixed(2)} · 총 ${su.as.toFixed(2)}` },
        { label: '치명타 확률', value: `${su.critChance}%`, color: '#ff85a2', Icon: Crosshair, tip: `기본 ${su.baseCritChance}% · 보너스 +${su.critChance - su.baseCritChance}% · 총 ${su.critChance}%` },
        { label: '치명타 피해량', value: `${su.critDamage}%`, color: '#ff9a76', Icon: Flame, tip: `치명타 시 ${su.critDamage}% 피해` },
        { label: '마나', value: `${su.mana}/${su.maxMana}`, color: '#38b6ff', Icon: Droplet, tip: `전투 시작 마나 ${su.mana} · 최대 마나 ${su.maxMana}` },
        { label: '사거리', value: su.range, color: '#c8d6e5', Icon: Ruler, tip: `공격 사거리 ${su.range}칸` },
      ];
      if (su.inCombat) {
        rows.push({ label: '보호막', value: su.shield ?? 0, color: '#9ad8ff', Icon: Shield, tip: '현재 보호막' });
      }
      if (su.lifesteal > 0 || su.inCombat) {
        rows.push({ label: '피해 흡혈', value: `${su.lifesteal}%`, color: '#7ff0b0', Icon: Droplet, tip: '가한 피해량 비례 체력 회복' });
      }
      if (su.durability > 0 || su.inCombat) {
        rows.push({ label: '내구력', value: `${su.durability}%`, color: '#c7b3ff', Icon: Shield, tip: '받는 피해 감소' });
      }
      if (su.dmgAmp > 0 || su.inCombat) {
        rows.push({ label: '피해 증폭', value: `${su.dmgAmp}%`, color: '#ffbe7a', Icon: Flame, tip: '가하는 피해 증가' });
      }
      if (su.manaRegen > 0) {
        rows.push({ label: '마나 재생', value: su.manaRegen, color: '#5fd1ff', Icon: Sparkles, tip: '초당 마나 획득' });
      }
      return rows;
    },
    [su],
  );

  const traitInfo = useMemo(() => {
    if (!traitInfoId) return null;
    const def = TRAITS[traitInfoId];
    if (!def) return null;
    const active = hud.activeTraits.find((t) => t.id === traitInfoId) ?? null;
    const champs = Object.values(CHAMPIONS)
      .filter((c) => !c.isPvE && c.traits.includes(traitInfoId))
      .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
    return { def, active, champs };
  }, [traitInfoId, hud.activeTraits]);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Official TFT beveled top stage bar + recessed cyan countdown bar */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center">
        <div
          className="tft-stage-bar relative flex items-center justify-center gap-2 sm:gap-2.5 px-6 sm:px-7 h-[36px] min-w-[330px] border-x border-b border-[#b89a5c]/80 shadow-[0_6px_20px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,232,168,0.2)]"
        >
          <span
            data-testid="stage-label"
            className="font-num text-[14px] sm:text-[15px] font-bold text-[#f3f6f8] whitespace-nowrap tracking-wide pr-2 border-r border-white/12"
          >
            {hud.stageLabel}
          </span>
          <div className="flex items-center gap-1">
            {hud.scheduleInStage.map((r) => (
              <div
                key={r.label}
                title={r.label}
                className="relative flex items-center justify-center w-6 h-6 text-[9px] font-bold overflow-hidden rounded-[2px]"
                style={{
                  background: r.current ? 'rgba(240, 192, 72, 0.22)' : 'transparent',
                  boxShadow: r.current ? 'inset 0 -2px 0 #f0c048, inset 0 0 0 1px rgba(240,192,72,0.55)' : 'none',
                  color: r.current ? '#fff6dc' : r.type === 'carousel' ? '#ffd452' : '#9fb2be',
                  opacity: r.done ? 0.38 : r.current ? 1 : 0.75,
                }}
              >
                <img
                  src={getRoundIconUrl(r.label, r.type)}
                  alt={r.label}
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 object-contain"
                />
              </div>
            ))}
          </div>
          {hud.phase !== 'carousel' && hud.stageLabel !== '1-1' && (
            <span
              data-testid="round-opponent"
              className="hidden sm:inline max-w-[82px] truncate text-[10px] font-semibold text-[#d6c28f] pl-1.5 border-l border-white/12"
              title={`현재 상대: ${hud.currentOpponentName}`}
            >
              VS {hud.currentOpponentName}
            </span>
          )}
          {hud.top4Reached && (
            <span data-testid="top4-badge" className="ml-1 px-1.5 py-0.5 text-[9px] font-bold text-[#1a1408] bg-[#ffd452] border border-[#fff1b8] whitespace-nowrap">
              TOP 4
            </span>
          )}
          <div className="flex items-center gap-1 pl-2 border-l border-white/12">
            {hud.overtime && (
              <span
                data-testid="overtime-badge"
                className="px-1.5 py-0.5 text-[9px] font-bold text-[#fff1f1] bg-[#b82e3a] border border-[#ff8a90] animate-pulse whitespace-nowrap"
              >
                연장전
              </span>
            )}
            <Clock className={`w-3.5 h-3.5 ${hud.overtime ? 'text-[#ff8a90]' : 'text-[#e6cf9b]'}`} />
            <span
              data-testid="round-timer"
              className="font-num text-[14px] sm:text-[15px] font-bold text-[#f3f6f8] min-w-[22px] text-right"
            >
              {Math.max(0, Math.ceil(hud.timerSec))}
            </span>
          </div>
        </div>
        {/* Signature recessed cyan/teal countdown bar directly beneath the top stage trapezoid */}
        <div className="w-[260px] sm:w-[300px] h-[7px] -mt-[1px] bg-[#081014]/95 border border-[#4c616a]/85 px-[1px] py-[1px] shadow-[0_3px_10px_rgba(0,0,0,0.65)]">
          <div
            className="h-full transition-[width] duration-150 ease-linear"
            style={{
              width: `${Math.max(0, Math.min(100, (hud.timerSec / Math.max(1, hud.timerTotalSec)) * 100))}%`,
              background:
                hud.overtime || hud.timerSec <= 5
                  ? 'linear-gradient(90deg, #e05252 0%, #ff9393 100%)'
                  : 'linear-gradient(90deg, #58c9cf 0%, #9ff8f8 100%)',
              boxShadow: hud.timerSec <= 5 ? '0 0 8px rgba(224,82,82,0.75)' : '0 0 8px rgba(141,240,240,0.6)',
            }}
          />
        </div>
      </div>

      {/* Top-Right Compact Utility Buttons */}
      <div
        className="absolute top-1.5 flex items-center gap-1 pointer-events-auto"
        style={{ right: 'calc(8px + env(safe-area-inset-right, 0px))' }}
      >
        <FullscreenButton className="tft-hud-soft w-7 h-7 flex items-center justify-center hover:border-[#c8aa6e] cursor-pointer" />
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="tft-hud-soft w-7 h-7 flex items-center justify-center hover:border-[#c8aa6e] cursor-pointer"
          aria-label={hud.muted ? '음악과 효과음 켜기' : '음악과 효과음 끄기'}
        >
          {hud.muted ? <VolumeX className="w-3.5 h-3.5 text-[#e06b6b]" /> : <Volume2 className="w-3.5 h-3.5 text-[#c8aa6e]" />}
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="tft-hud-soft w-7 h-7 flex items-center justify-center hover:border-[#c8aa6e] cursor-pointer"
          aria-label="일시정지"
        >
          <Pause className="w-3.5 h-3.5 text-[#f0e6d2]" />
        </button>
      </div>

      {/* Top-Left Floating Augment Hexes & Borderless TFT Trait Rail */}
      <div
        className="absolute top-2.5 flex flex-col gap-1.5 w-[148px] pointer-events-auto"
        style={{ left: 'calc(8px + env(safe-area-inset-left, 0px))' }}
      >
        <div
          className="flex items-center gap-1 pl-0.5"
          title={`증강 ${hud.augments.length}/3`}
        >
          {[0, 1, 2].map((idx) => {
            const aug = hud.augments[idx];
            return (
              <div
                key={idx}
                title={aug ? `${aug.name}: ${aug.desc}` : '증강 슬롯'}
                className="w-6 h-6 flex items-center justify-center text-[10px] font-bold overflow-hidden"
                style={{
                  clipPath: 'polygon(25% 5%, 75% 5%, 98% 50%, 75% 95%, 25% 95%, 2% 50%)',
                  background: aug ? `${aug.color}44` : 'rgba(10, 16, 22, 0.82)',
                  boxShadow: aug ? `0 0 8px ${aug.color}66` : 'inset 0 0 0 1px rgba(200,170,110,0.3)',
                  color: aug ? aug.color : '#687b91',
                }}
              >
                {aug?.iconUrl ? (
                  <img
                    src={aug.iconUrl}
                    alt={aug.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : aug ? (
                  '✦'
                ) : (
                  '⬡'
                )}
              </div>
            );
          })}
        </div>

        {hud.encounter && (
          <div
            data-testid="encounter-chip"
            title={`시작 조우자 · ${hud.encounter.presenter}: ${hud.encounter.desc}`}
            className="w-fit max-w-full px-2 py-0.5 rounded-r-full bg-[#091015]/82 border-l-2 border-[#c8aa6e] text-[9px] text-[#f4e8ce] font-semibold truncate shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          >
            {hud.encounter.name}
          </div>
        )}

        {/* Real Set 19 Trait Synergy Tracker (floating borderless strips with overlapping 26px hex badges) */}
        <div className={`flex flex-col gap-1 overflow-y-auto hud-traits-scroll pr-0.5 ${hud.record ? 'with-record' : ''}`}>
          {hud.activeTraits.length === 0 ? (
            <div className="px-2 py-1 rounded bg-[#091015]/70 text-[10px] text-[#b4ab98]">기물을 배치하세요</div>
          ) : (
            hud.activeTraits.map((tr) => {
              const tierBg =
                tr.tier >= 4
                  ? 'linear-gradient(135deg, #f4f0ff, #b78cff 30%, #6ff3ff 55%, #ff8ef0 78%, #ffe066)'
                  : tr.tier === 3
                    ? 'linear-gradient(180deg, #f7cf62, #bd871f)'
                    : tr.tier === 2
                      ? 'linear-gradient(180deg, #dae6f2, #8ea3b8)'
                      : tr.tier === 1
                        ? 'linear-gradient(180deg, #c2864d, #7c4d27)'
                        : 'rgba(28, 36, 44, 0.92)';
              const tierAccent =
                tr.tier >= 4
                  ? '#9ff8ff'
                  : tr.tier === 3
                    ? '#e8b840'
                    : tr.tier === 2
                      ? '#c6d4e0'
                      : tr.tier === 1
                        ? '#9e6739'
                        : '#5a6875';
              return (
                <button
                  key={tr.id}
                  type="button"
                  data-testid={`trait-row-${tr.id}`}
                  onClick={() => setTraitInfoId(tr.id)}
                  className={`trait-row relative w-full flex items-center gap-1.5 pl-0 pr-2 py-[2px] rounded-r-[4px] transition-[background,transform] duration-150 cursor-pointer text-left active:scale-[0.985] shadow-[0_2px_7px_rgba(0,0,0,0.52)] ${tr.tier > 0 ? 'trait-row-active' : ''}`}
                  style={{
                    background:
                      tr.tier > 0
                        ? `linear-gradient(90deg, ${tierAccent}3d 0%, rgba(11, 19, 26, 0.92) 58%, rgba(8, 13, 18, 0.84) 100%)`
                        : 'rgba(10, 17, 23, 0.82)',
                    borderTop: tr.tier > 0 ? `1px solid ${tierAccent}55` : '1px solid rgba(255,255,255,0.06)',
                    borderBottom: tr.tier > 0 ? `1px solid ${tierAccent}44` : '1px solid rgba(0,0,0,0.5)',
                    borderRight: tr.tier > 0 ? `1px solid ${tierAccent}33` : '1px solid rgba(255,255,255,0.05)',
                  }}
                  title={`${tr.name}: ${TRAITS[tr.id]?.shortDesc || tr.breakpoints.join('/')} · 클릭하면 필요한 챔피언 보기`}
                >
                  <span
                    className="w-[28px] h-[28px] -ml-[2px] flex items-center justify-center shrink-0 relative drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]"
                    style={{
                      clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
                      background: tierBg,
                    }}
                  >
                    {tr.iconUrl ? (
                      <img
                        src={tr.iconUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-3.5 h-3.5 object-contain"
                        style={{ filter: tr.tier >= 2 ? 'brightness(0.15)' : undefined }}
                      />
                    ) : (
                      <span className="text-[10px] font-bold text-white">{tr.count}</span>
                    )}
                  </span>
                  <span
                    className="font-num text-[11px] font-bold shrink-0 min-w-[16px] text-center rounded-[2px] leading-[18px] px-0.5"
                    style={{
                      color: tr.tier > 0 ? '#fff6dc' : '#96a0a8',
                      background: tr.tier > 0 ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.06)',
                    }}
                  >
                    {tr.isStarCount ? `${tr.count}★` : tr.count}
                  </span>
                  <div className="flex flex-col min-w-0 leading-tight flex-1">
                    <span
                      className="text-[10px] font-semibold truncate"
                      style={{ color: tr.tier > 0 ? '#fcf8ed' : '#b2b8be' }}
                    >
                      {tr.name}
                    </span>
                    <span className="flex items-center gap-[2px] font-num text-[8px] leading-[10px]">
                      {(() => {
                        const bps = tr.breakpoints;
                        const maxShow = 4;
                        let start = 0;
                        if (bps.length > maxShow) {
                          const anchor = Math.max(0, tr.activeIndex);
                          start = Math.max(0, Math.min(bps.length - maxShow, anchor - 1));
                        }
                        return bps.slice(start, start + maxShow).map((bp, bi) => (
                          <span key={bp} className="flex items-center gap-[2px]">
                            {bi > 0 && <span className="text-[#5a6672]">›</span>}
                            <span
                              style={{
                                color: tr.count >= bp ? '#ffe59c' : '#6c7a88',
                                fontWeight: tr.count >= bp ? 700 : 500,
                              }}
                            >
                              {bp}
                            </span>
                          </span>
                        ));
                      })()}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* True Damage record player */}
        {hud.record && (
          <div className="tft-hud px-2 py-1.5 flex flex-col gap-1 pointer-events-auto text-[10px]" data-testid="record-player">
            <div className="flex items-center justify-between gap-1 font-bold">
              <span className="text-[#34f2c3] whitespace-nowrap text-[9px]">블링 {hud.record.bling}{hud.record.nextTier ? ` / ${hud.record.nextTier}` : ''}</span>
              <button
                type="button"
                data-testid="record-flip"
                disabled={hud.phase !== 'planning'}
                onClick={onFlipRecord}
                className="px-1 py-0.5 whitespace-nowrap border border-[#34f2c3]/50 text-[#d9fff4] disabled:opacity-50 cursor-pointer"
                title="준비 단계에 레코드를 뒤집습니다"
              >
                {hud.record.side === 'A' ? 'A면: 승리' : 'B면: 패배'} ⟲
              </button>
            </div>
            {hud.record.offer ? (
              <div className="flex gap-1">
                <button type="button" data-testid="bling-cash" onClick={() => onBlingOffer(true)} className="flex-1 py-0.5 bg-[#c8aa6e] text-[#0a1016] font-bold cursor-pointer">보상 받기</button>
                <button type="button" data-testid="bling-keep" onClick={() => onBlingOffer(false)} className="flex-1 py-0.5 border border-white/25 text-[#e6edf5] cursor-pointer">계속 모으기</button>
              </div>
            ) : (
              <span className="text-[9px] text-[#b9c2d8]">전환까지 전투 {hud.record.combatsLeft}회</span>
            )}
          </div>
        )}

        {/* Set 19 Prismatic Tour trait quest tracker */}
        {hud.quests.length > 0 && (
          <div className="tft-hud px-2 py-1.5 flex flex-col gap-1.5" data-testid="quest-tracker">
            {hud.quests.map((q) => (
              <div key={q.id} className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                  <span className="text-[#ffe08a] truncate">
                    {q.done ? '퀘스트 완료' : '프리즘 투어'} · {q.traitName}
                  </span>
                  <span className="font-num text-[9px] text-[#9ff8ff] shrink-0">
                    {q.done ? '완료' : `${q.progress.toLocaleString()}/${q.goal.toLocaleString()}`}
                  </span>
                </div>
                <div className="h-1 bg-black/60 border border-white/10 overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-500"
                    style={{
                      width: `${Math.min(100, (q.progress / Math.max(1, q.goal)) * 100)}%`,
                      background: 'linear-gradient(90deg, #ffe066, #b78cff, #6ff3ff)',
                    }}
                  />
                </div>
                <div className="text-[9px] leading-tight text-[#b9c2d8]">{q.desc}</div>
              </div>
            ))}
          </div>
        )}

        {/* Set 19 Champion Unlock Quest Tracker (collapsible so it stays compact) */}
        {hud.unlockQuests?.length > 0 && (
          <div className="tft-hud px-2 py-1 flex flex-col gap-1 pointer-events-auto" data-testid="unlock-quest-tracker">
            <button
              type="button"
              onClick={() => setUnlocksOpen((v) => !v)}
              className="flex items-center justify-between gap-1 text-[10px] font-bold text-[#ffe08a] cursor-pointer"
            >
              <span>해금 퀘스트 ({hud.unlockQuests.filter((q) => q.done).length}/{hud.unlockQuests.length})</span>
              <span className="text-[9px] text-[#b9c2d8]">{unlocksOpen ? '접기' : '보기'}</span>
            </button>
            {unlocksOpen && (
              <div className="flex flex-col gap-1 pt-0.5 border-t border-white/10 max-h-24 overflow-y-auto">
                {hud.unlockQuests.map((q) => (
                  <div key={q.champId} className="flex flex-col gap-0.5 text-[9px] leading-tight">
                    <div className="flex items-center justify-between gap-1 font-bold">
                      <span className={q.done ? 'text-[#7ef5c4]' : 'text-[#f2e5c5]'}>
                        {q.done ? '✓ ' : ''}{q.name}
                      </span>
                      <span className="font-num text-[#9ff8ff] shrink-0">
                        {q.done ? '해금됨' : q.progress}
                      </span>
                    </div>
                    <div className="text-[#9eb0c2]">{q.condition}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Compact Left-edge Item Rack (consumables stacked into 1 slot with ×N badge) */}
      <div
        className="hud-bottom-anchor hud-item-bench absolute pointer-events-auto"
        style={{ left: 'calc(6px + env(safe-area-inset-left, 0px))' }}
      >
        {itemPanelOpen ? (
        <div className="tft-hud p-1 rounded-[3px]">
          <div className="hud-item-head flex items-center justify-between gap-1 mb-1 px-0.5 text-[9px] leading-none whitespace-nowrap">
            <span className="font-bold text-[#f0d797] whitespace-nowrap">아이템</span>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                data-testid="recipe-book-btn"
                onClick={() => setRecipeBookOpen(true)}
                className="flex items-center justify-center w-4 h-4 bg-[#1d2228] border border-[#6c5836] text-[#f0d797] hover:brightness-125 cursor-pointer rounded-[2px]"
                title="전체 아이템 조합법 보기"
                aria-label="전체 아이템 조합법 보기"
              >
                <BookOpen className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                data-testid="item-panel-toggle"
                onClick={toggleItemPanel}
                aria-label="아이템 창 접기"
                title="아이템 창 접기"
                className="flex items-center justify-center w-4 h-4 bg-[#1d2228] border border-[#6c5836] text-[#f0d797] hover:brightness-125 cursor-pointer rounded-[2px]"
              >
                <ChevronDown className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
          <div className="hud-item-grid grid grid-cols-2 gap-1">
            {Array.from({ length: 10 }).map((_, visualIdx) => {
              const slotEntry = itemSlots[visualIdx] ?? null;
              const itemId = slotEntry?.itemId;
              const rawIdx = slotEntry?.firstIndex ?? visualIdx;
              const def = itemId ? ITEMS[itemId] : null;
              const isSelected = Boolean(slotEntry && hud.selectedItemIndex !== null && slotEntry.indices.includes(hud.selectedItemIndex));
              const isDragging = Boolean(slotEntry && dragState?.moved && slotEntry.indices.includes(dragState.index));
              const combinable =
                Boolean(def && def.isComponent && selectedItemDef?.isComponent) &&
                !isSelected &&
                itemId !== undefined &&
                selectedItemId !== null &&
                combineItems(selectedItemId, itemId) !== null;
              const recipeTip =
                itemId && def
                  ? (() => {
                      if (def.isConsumable) return `${def.name}${slotEntry && slotEntry.count > 1 ? ` ×${slotEntry.count}` : ''} — ${def.shortStat}`;
                      const results = COMPLETED_ITEM_IDS.filter((cid) => {
                        const it = ITEMS[cid];
                        if (!it?.recipe) return false;
                        return cid === itemId || it.recipe[0] === itemId || it.recipe[1] === itemId;
                      })
                        .slice(0, 6)
                        .map((cid) => {
                          const it = ITEMS[cid];
                          const other = it.recipe![0] === itemId ? it.recipe![1] : it.recipe![0];
                          return it.recipe!.includes(itemId) && cid !== itemId
                            ? `${ITEMS[other]?.name ?? other} + ${def.name} → ${it.name}`
                            : `${ITEMS[it.recipe![0]]?.name ?? ''} + ${ITEMS[it.recipe![1]]?.name ?? ''} → ${it.name}`;
                        });
                      return `${def.name} (${def.shortStat})${results.length ? `\n조합법: ${results.join(' / ')}` : ''}\n챔피언에게 드래그하거나 클릭 후 챔피언을 클릭하세요`;
                    })()
                  : '빈 슬롯';
              return (
                <button
                  key={visualIdx}
                  type="button"
                  data-testid={`item-slot-${visualIdx}`}
                  data-item-id={itemId ?? ''}
                  disabled={!def}
                  onPointerDown={(e) => {
                    if (!def || !itemId || e.button !== 0) return;
                    e.preventDefault();
                    setDragState({
                      index: rawIdx,
                      itemId,
                      startX: e.clientX,
                      startY: e.clientY,
                      x: e.clientX,
                      y: e.clientY,
                      lift: e.pointerType === 'touch' ? 46 : 0,
                      moved: false,
                      hoverUid: null,
                    });
                  }}
                  title={recipeTip}
                  className="hud-item-slot relative aspect-square flex items-center justify-center text-[10px] font-bold transition-transform cursor-grab active:cursor-grabbing disabled:cursor-default overflow-hidden p-[1px] touch-none select-none rounded-[2px]"
                  style={{
                    background: def ? `${def.color}24` : 'rgba(11,19,24,0.72)',
                    border: isSelected
                      ? '2px solid #f0c75e'
                      : combinable
                        ? '2px solid #6de096'
                        : `1px solid ${def ? '#b89852' : 'rgba(184,152,82,0.28)'}`,
                    boxShadow: combinable
                      ? '0 0 8px rgba(109,224,150,0.55)'
                      : def
                        ? 'none'
                        : 'inset 0 1px 3px rgba(0,0,0,0.65)',
                    color: def ? def.color : 'transparent',
                    opacity: isDragging ? 0.35 : 1,
                  }}
                >
                  {def?.iconUrl ? (
                    <img
                      src={def.iconUrl}
                      alt={def.name}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  ) : def ? (
                    def.isComponent ? '◆' : '★'
                  ) : (
                    ''
                  )}
                  {slotEntry && slotEntry.count > 1 && (
                    <span
                      className="font-num absolute bottom-0 right-0 px-1 text-[8px] font-bold leading-[11px] text-[#fff6dc] bg-[#0b1015]/92 border-t border-l border-[#d6b25e]"
                    >
                      ×{slotEntry.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {selectedItemId && selectedItemDef && (
            <div className="hud-item-detail mt-1 pt-1 border-t border-[#403725] text-[9px] text-[#d6cdbb] leading-tight">
              <div className="font-bold text-[#f0d797] truncate">{selectedItemDef.name}</div>
              <div className="text-[#9fb2c4]">{selectedItemDef.shortStat}</div>
              {selectedItemDef.isConsumable && selectedItemId === MAGNETIC_REMOVER_ID && (
                <div className="mt-1 flex items-center gap-1 text-[8px] text-[#ffb4bd]">
                  <Magnet className="w-3 h-3 shrink-0" />
                  <span>챔피언에게 드래그해 장착 아이템을 모두 제거</span>
                </div>
              )}
              {selectedItemRecipes.length > 0 && (
                <div className="mt-1 pt-1 border-t border-[#403725]/70" data-testid="selected-item-recipes">
                  <div className="text-[8px] font-bold text-[#f0d797] mb-0.5">조합법</div>
                  <div className="flex flex-col gap-1 max-h-28 overflow-y-auto pr-0.5">
                    {selectedItemRecipes.map((cid) => {
                      const it = ITEMS[cid];
                      const recipe = it.recipe!;
                      const compA = ITEMS[recipe[0]];
                      const compB = ITEMS[recipe[1]];
                      const ownedA = recipe[0] === selectedItemId || hud.itemBench.includes(recipe[0]);
                      const ownedB = recipe[1] === selectedItemId || hud.itemBench.includes(recipe[1]);
                      return (
                        <div
                          key={cid}
                          className="flex items-center justify-between gap-0.5 text-[8px] leading-none"
                          title={`${compA?.name ?? recipe[0]} + ${compB?.name ?? recipe[1]} = ${it.name}`}
                        >
                          <span className="flex items-center gap-[2px] shrink-0">
                            {compA?.iconUrl ? (
                              <img
                                src={compA.iconUrl}
                                alt={compA.name}
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded-[2px] object-cover"
                                style={{ border: `1px solid ${ownedA ? '#8fe3a4' : '#4a5562'}`, opacity: ownedA ? 1 : 0.65 }}
                              />
                            ) : (
                              <span style={{ color: ownedA ? '#8fe3a4' : '#8b97a8' }}>{compA?.name?.slice(0, 1)}</span>
                            )}
                            <span className="text-[#6f7b8a]">+</span>
                            {compB?.iconUrl ? (
                              <img
                                src={compB.iconUrl}
                                alt={compB.name}
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded-[2px] object-cover"
                                style={{ border: `1px solid ${ownedB ? '#8fe3a4' : '#4a5562'}`, opacity: ownedB ? 1 : 0.65 }}
                              />
                            ) : (
                              <span style={{ color: ownedB ? '#8fe3a4' : '#8b97a8' }}>{compB?.name?.slice(0, 1)}</span>
                            )}
                          </span>
                          <span className="text-[#6f7b8a]">→</span>
                          {it.iconUrl ? (
                            <img
                              src={it.iconUrl}
                              alt={it.name}
                              referrerPolicy="no-referrer"
                              className="w-4 h-4 rounded-[2px] object-cover border border-[#d6b25e] shrink-0"
                            />
                          ) : (
                            <span className="font-bold text-[#ffd773] truncate">{it.name}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        ) : (
          <button
            type="button"
            data-testid="item-panel-toggle"
            onClick={toggleItemPanel}
            aria-label="아이템 창 펼치기"
            title="아이템 창 펼치기"
            className="tft-hud px-2 py-1 flex items-center gap-1 text-[10px] font-bold text-[#f0d797] hover:brightness-125 cursor-pointer"
          >
            <ChevronUp className="w-3 h-3" />
            <span>아이템 {hud.itemBench.length}/15</span>
          </button>
        )}
      </div>

      {/* Selected Unit Inspector Card (PC TFT-style: docked right beside the 8-player leaderboard) */}
      {hud.selectedUnit && (() => {
        const su = hud.selectedUnit;
        const matchedChampId = su.champId;
        const role = CHAMPIONS[su.champId]?.role;
        const curHp = Math.max(0, Math.round(su.inCombat && su.hpNow !== undefined ? su.hpNow : su.hp));
        const maxHp = Math.max(1, Math.round(su.hp));
        const shieldAmt = Math.max(0, Math.round(su.shield ?? 0));
        const hpPct = Math.max(0, Math.min(100, (curHp / maxHp) * 100));
        const shieldPct = shieldAmt > 0 ? Math.max(0, Math.min(100 - hpPct, (shieldAmt / maxHp) * 100)) : 0;
        const manaPct = su.maxMana > 0 ? Math.max(0, Math.min(100, (su.mana / su.maxMana) * 100)) : 0;
        const tierAccent = TIER_COLORS[su.cost] ?? '#c8aa6e';
        return (
        <div className="hud-selected-card pointer-events-auto">
          <div
            className="tft-hex-panel p-2.5 flex flex-col gap-2"
            style={{
              borderTopColor: tierAccent,
              boxShadow: `0 12px 32px rgba(0,0,0,0.8), 0 0 18px ${tierAccent}22, inset 0 1px 0 rgba(255,236,184,0.22)`,
            }}
          >
            {/* Header: portrait thumbnail + name/stars/traits + close */}
            <div className="flex items-start gap-2">
              {matchedChampId && (
                <div
                  className="relative w-11 h-11 shrink-0 overflow-hidden bg-[#0a0f14]"
                  style={{
                    border: `1.5px solid ${tierAccent}`,
                    clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)',
                    boxShadow: `0 0 10px ${tierAccent}44`,
                  }}
                >
                  <ChampionPortrait champId={matchedChampId} variant="portrait" className="w-full h-full object-cover" />
                  <span
                    className="font-num absolute bottom-0 right-0 px-1 text-[8px] font-bold leading-[12px] bg-black/80 text-[#ffe18c]"
                    style={{ borderTopLeftRadius: 2 }}
                  >
                    {su.cost}G
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-bold text-[#f7eed8] flex items-center gap-1 leading-tight">
                  <span className="truncate font-display tracking-wide">{su.name}</span>
                  <span
                    className="text-[11px] shrink-0"
                    style={{
                      color: su.star >= 3 ? '#ffd859' : su.star === 2 ? '#e2edf7' : '#c9935f',
                    }}
                  >
                    {'★'.repeat(su.star)}
                  </span>
                </div>
                <div className="text-[9.5px] text-[#9eb2c6] truncate mt-0.5">
                  {su.traits.map((t) => TRAITS[t]?.name ?? t).join(' · ')}
                </div>
                {role && (
                  <div className="text-[9px] text-[#c8aa6e] mt-0.5" title={ROLE_RULE[role]} data-testid="unit-role">
                    {ROLE_LABEL[role]} · <span className="text-[#8fa3b7]">{ROLE_RULE[role]}</span>
                  </div>
                )}
                {su.inCombat && (
                  <div className="mt-1 inline-block px-1 py-0.5 text-[8px] font-bold" style={{ background: 'rgba(10,200,185,0.18)', border: '1px solid #0ac8b9', color: '#7ff5e8' }}>
                    {su.isEnemy ? '적 유닛 · 실시간 전투 수치' : '전투 중 · 실시간 수치'}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onCloseSelected}
                aria-label="선택 닫기"
                className="text-[#8a9bae] hover:text-white cursor-pointer pointer-events-auto p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* PC TFT-style live Health (+Shield) & Mana bars */}
            <div className="flex flex-col gap-1 px-0.5">
              <div className="relative h-[13px] bg-[#070b0f] border border-[#324656] overflow-hidden rounded-[2px]">
                <div
                  className="h-full transition-[width] duration-150"
                  style={{
                    width: `${hpPct}%`,
                    background: su.isEnemy
                      ? 'linear-gradient(90deg, #b82e3a 0%, #ef5763 100%)'
                      : 'linear-gradient(90deg, #1ea356 0%, #44dc84 100%)',
                  }}
                />
                {shieldPct > 0 && (
                  <div
                    className="absolute top-0 bottom-0 transition-[width] duration-150"
                    style={{
                      left: `${hpPct}%`,
                      width: `${shieldPct}%`,
                      background: 'linear-gradient(90deg, #dbe8f5 0%, #ffffff 100%)',
                    }}
                  />
                )}
                <div className="font-num absolute inset-0 flex items-center justify-center text-[9px] font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  {curHp.toLocaleString()} / {maxHp.toLocaleString()}{shieldAmt > 0 ? ` (+${shieldAmt})` : ''}
                </div>
              </div>
              {su.maxMana > 0 && (
                <div className="relative h-[9px] bg-[#070b0f] border border-[#2b4258] overflow-hidden rounded-[2px]">
                  <div
                    className="h-full transition-[width] duration-150"
                    style={{
                      width: `${manaPct}%`,
                      background: 'linear-gradient(90deg, #1c6cc4 0%, #49c4ff 100%)',
                    }}
                  />
                  <div className="font-num absolute inset-0 flex items-center justify-center text-[8px] font-bold text-[#e6f6ff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] leading-none">
                    {Math.round(su.mana)} / {Math.round(su.maxMana)}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[#0d141a]/95 p-2 border border-[#3a4a58]/70 rounded-[3px]">
              <div className="text-[10px] tracking-[0.08em] text-[#a9bbcc] px-0.5 pb-1.5 font-semibold">
                전투 능력치 · ★{hud.selectedUnit.star}
              </div>
              <div className="grid grid-cols-2 gap-1 pointer-events-none">
                {statRows.map(({ label, value, color, Icon, tip }) => (
                  <div
                    key={label}
                    title={tip}
                    className="min-w-0 flex items-center gap-1 border border-white/[0.06] bg-[#141d25]/90 px-1.5 py-1 rounded-[2px]"
                  >
                    <Icon className="w-3 h-3 shrink-0" style={{ color }} strokeWidth={2.3} />
                    <span className="whitespace-nowrap text-[9.5px] text-[#9fb1c2]">{label}</span>
                    <span className="font-num ml-auto shrink-0 text-[10.5px] font-bold leading-tight" style={{ color }}>
                      {value}
                    </span>
                  </div>
                ))}
              </div>
              <div className="px-0.5 pt-1.5 text-[9px] leading-snug text-[#7e91a4]">
                기본 수치는 실제 TFT 시즌 19 데이터 · 시너지·아이템·증강 보너스 반영
              </div>
            </div>

            {hud.selectedUnit.dynamicStacks.length > 0 && (
              <div data-testid="selected-stacks" className="bg-[#12110e] p-1.5 border border-[#403725] flex flex-col gap-1">
                <div className="text-[9px] tracking-[0.14em] uppercase text-[#ffd76a] px-0.5">누적 수치</div>
                {hud.selectedUnit.dynamicStacks.map((s) => (
                  <div key={s.label} className="flex items-center justify-between gap-2 text-[9px] leading-tight">
                    <span className="text-[#9cb0c4]">{s.label}</span>
                    <span data-testid="stack-value" className="font-num font-bold text-[#ffe08a] text-right">{s.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="text-[10px] leading-snug max-h-28 overflow-y-auto flex flex-col gap-1 pointer-events-auto">
              <div className="flex items-center gap-1.5">
                {hud.selectedUnit.spellIconUrl && (
                  <img
                    src={hud.selectedUnit.spellIconUrl}
                    alt={hud.selectedUnit.spellName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-sm border border-[#b69a61]/50 object-cover shrink-0"
                  />
                )}
                <div className="font-bold text-[#c8aa6e] truncate">{hud.selectedUnit.spellName}</div>
              </div>
              <div className="text-[#9cb0c4]">{hud.selectedUnit.spellDesc}</div>
              {hud.selectedUnit.spellPreview.length > 0 && (
                <div data-testid="spell-preview" className="flex flex-col gap-0.5 pt-0.5 border-t border-white/10 mt-0.5">
                  {hud.selectedUnit.spellPreview.map((line) => (
                    <div key={line} className="text-[9px] font-semibold text-[#f0d797]">{line}</div>
                  ))}
                </div>
              )}
            </div>

            {hud.selectedUnit.items.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {hud.selectedUnit.items.map((it, idx) => {
                  const itemDef = ITEMS[it];
                  if (!itemDef) return null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (!hud.selectedUnit?.inCombat && !hud.selectedUnit?.isEnemy) onUnequipSelectedItem(idx);
                      }}
                      title={`${itemDef.name} — ${itemDef.desc ?? ''}`}
                      className="flex items-center gap-1 px-1 py-0.5 text-[9px] font-bold cursor-pointer hover:brightness-125 pointer-events-auto"
                      style={{
                        background: `${itemDef.color}28`,
                        border: `1px solid ${itemDef.color}`,
                        color: itemDef.color,
                      }}
                    >
                      {itemDef.iconUrl && (
                        <img src={itemDef.iconUrl} alt="" referrerPolicy="no-referrer" className="w-3.5 h-3.5 object-cover" />
                      )}
                      <span>{itemDef.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {hud.selectedUnit.lockedUntil && hud.selectedUnit.location === 'bench' && (
              <div data-testid="unit-lock-note" className="text-[10px] font-bold text-[#ffb86b]">
                🔒 시작 조우자 보상 · 스테이지 {hud.selectedUnit.lockedUntil}부터 배치할 수 있습니다
              </div>
            )}

            {!su.inCombat && !su.isEnemy && hud.selectedItemIndex !== null && (() => {
              const selItem = hud.itemBench[hud.selectedItemIndex];
              const isRemover = selItem === MAGNETIC_REMOVER_ID;
              return (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={onEquipOnSelected}
                    className={`flex-1 py-1 text-[11px] font-bold cursor-pointer pointer-events-auto flex items-center justify-center gap-1 ${
                      isRemover
                        ? 'bg-[#2c1922] border border-[#d67a94] text-[#ffd4e0] hover:brightness-115 rounded-[2px]'
                        : 'tft-btn-primary'
                    }`}
                  >
                    {isRemover && <Magnet className="w-3 h-3 shrink-0" />}
                    <span>{isRemover ? '자석 제거기 사용' : '아이템 장착'}</span>
                  </button>
                </div>
              );
            })()}

            {!su.inCombat && !su.isEnemy && (
              <div className="flex items-center gap-1.5 pt-1 border-t border-white/10">
                <button
                  type="button"
                  data-testid="selected-sell-btn"
                  onClick={onSellSelected}
                  className="flex-1 py-1 px-1.5 flex items-center justify-center gap-1 text-[10px] font-bold bg-[#2c1416] border border-[#8f4247] text-[#ffd4d6] hover:border-[#ff8a90] hover:brightness-115 cursor-pointer pointer-events-auto rounded-[2px]"
                  title="유닛 판매 (E) 또는 상점 위로 드래그"
                >
                  <Trash2 className="w-3 h-3 shrink-0" />
                  <span>판매 +{su.sellValue}G (드래그 가능)</span>
                  <kbd className="font-num text-[8px] px-1 bg-black/45 border border-white/20 rounded-[2px]">E</kbd>
                </button>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* Middle-Right 8-Player HP Leaderboard (authentic TFT translucent HP pill + large circular HP ring) */}
      <div
        className="absolute top-12 w-[92px] sm:w-[100px] lg:w-[164px] flex flex-col items-end gap-1.5 pointer-events-auto"
        style={{ right: 'calc(6px + env(safe-area-inset-right, 0px))' }}
      >
        {hud.players.map((p) => {
          const isScouting = hud.scoutingId === p.id;
          const isOpponent = !p.isHuman && hud.phase !== 'carousel' && hud.stageLabel !== '1-1' && p.name === hud.currentOpponentName;
          const hpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
          const ringColor = p.isHuman ? '#36d6ff' : p.hp <= 30 ? '#ef4d4d' : '#40d672';
          return (
            <button
              key={p.id}
              type="button"
              title={`${p.name} · Lv.${p.level} · 체력 ${p.hp}/${p.maxHp}${Math.abs(p.streak) >= 2 ? ` · ${p.streak > 0 ? '연승' : '연패'} ${Math.abs(p.streak)}` : ''}`}
              onClick={() => onScoutPlayer(p.isHuman ? null : p.id)}
              className={`pl-2.5 pr-0.5 py-0.5 flex items-center justify-end gap-1.5 text-right rounded-l-full rounded-r-full transition-transform hover:-translate-x-1 cursor-pointer ${
                p.eliminated ? 'opacity-35 grayscale' : ''
              }`}
              style={{
                background: isScouting
                  ? 'linear-gradient(90deg, rgba(255,212,82,0.16) 0%, rgba(28,24,12,0.9) 45%, rgba(16,14,8,0.96) 100%)'
                  : isOpponent
                    ? 'linear-gradient(90deg, rgba(235,84,84,0.18) 0%, rgba(36,14,16,0.86) 45%, rgba(16,10,12,0.94) 100%)'
                    : 'linear-gradient(90deg, rgba(8,14,20,0.0) 0%, rgba(8,14,20,0.72) 38%, rgba(8,14,20,0.9) 100%)',
                boxShadow: isScouting
                  ? 'inset 0 0 0 1px #ffd452'
                  : isOpponent
                    ? 'inset 0 0 0 1px rgba(239,87,99,0.75)'
                    : 'none',
              }}
            >
              <span
                className="hidden lg:block min-w-0 max-w-[62px] truncate text-[10px] font-bold leading-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                style={{ color: p.isHuman ? '#8ee8ff' : '#d8dee6' }}
              >
                {p.name}
              </span>
              <div className="flex flex-col items-end leading-none gap-0.5">
                <span
                  className="font-num text-[14px] sm:text-[15px] font-bold leading-none drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
                  style={{ color: p.hp <= 30 ? '#ff8484' : '#f7f9fb' }}
                >
                  {p.hp}
                </span>
                {(isOpponent || Math.abs(p.streak) >= 2) && (
                  <span className="flex items-center gap-0.5 font-num text-[8px] font-bold leading-none">
                    {isOpponent && <Swords className="w-2.5 h-2.5 text-[#ff7d82]" />}
                    {Math.abs(p.streak) >= 2 && (
                      <span style={{ color: p.streak > 0 ? '#ffb65c' : '#7ac2ff' }}>
                        {Math.abs(p.streak)}
                      </span>
                    )}
                  </span>
                )}
              </div>
              <div
                className="relative shrink-0 w-[36px] h-[36px] sm:w-[38px] sm:h-[38px] rounded-full p-[3px] flex items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                style={{
                  background: `conic-gradient(${ringColor} ${hpPct}%, rgba(18,26,34,0.85) ${hpPct}% 100%)`,
                }}
              >
                <div className="relative w-full h-full rounded-full overflow-hidden flex items-center justify-center text-[8px] font-bold bg-[#0c141d] ring-1 ring-black/75">
                  {p.isHuman ? (
                    <img
                      src={TACTICIAN_AVATAR}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span style={{ color: p.avatarColor }}>{p.name.slice(0, 1)}</span>
                  )}
                </div>
                <span className="font-num absolute -bottom-1 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#0d1216] border border-[#c8aa6e] text-[7px] font-bold text-[#ffeaa8] flex items-center justify-center leading-none shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                  {p.level}
                </span>
              </div>
            </button>
          );
        })}
        {hud.scoutingId && (
          <button
            type="button"
            onClick={() => onScoutPlayer(null)}
            className="tft-btn-gold py-1 text-[11px] font-bold cursor-pointer"
          >
            내 보드로 돌아가기 (Space)
          </button>
        )}
      </div>

      {/* Live damage meter, like the combat recap panel in TFT. Hidden while a unit card occupies the same spot. */}
      {hud.liveDamage.length > 0 && !hud.selectedUnit && (() => {
        const rows = [...hud.liveDamage].sort((a, b) => b[meterTab] - a[meterTab]).slice(0, 6);
        const max = Math.max(1, rows[0]?.[meterTab] ?? 0);
        return (
          <div
            data-testid="live-damage-meter"
            className="absolute top-12 w-[168px] hidden sm:flex flex-col gap-1 px-2 py-1.5 rounded-[4px] border border-[#c8aa6e]/50 pointer-events-auto z-10"
            style={{ right: 'calc(176px + env(safe-area-inset-right, 0px))', background: 'rgba(10,17,23,0.82)' }}
          >
            <div className="flex items-center gap-2 text-[10px] font-bold">
              {([['damage', '가한 피해'], ['taken', '받은 피해']] as const).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={meterTab === tab}
                  className={meterTab === tab ? 'text-[#e8d3a3]' : 'text-[#6f8092]'}
                  onClick={() => { setMeterTab(tab); setDamageMeterOpen(true); }}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                className="ml-auto text-[#e8d3a3]"
                aria-label="딜량 표 접기"
                aria-expanded={damageMeterOpen}
                onClick={() => setDamageMeterOpen((open) => !open)}
              >
                {damageMeterOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>
            {damageMeterOpen &&
              rows.map((entry) => (
                <div key={entry.uid} className="flex items-center gap-1.5">
                  <span className="relative w-5 h-5 shrink-0 overflow-hidden border border-[#6b5a38]">
                    <ChampionPortrait champId={entry.champId} variant="portrait" className="w-full h-full" />
                  </span>
                  {/* Dealt damage is coloured by type: physical, magic, true. */}
                  <div className="flex-1 h-[6px] flex bg-[#0a0907] border border-[#2c261c] overflow-hidden">
                    {(meterTab === 'damage'
                      ? [['physical', entry.physical, '#e8843a'], ['magic', entry.magic, '#4aa8f0'], ['true', entry.trueDamage, '#f2f2f2']] as const
                      : [['taken', entry.taken, '#c25555']] as const
                    ).map(([key, value, color]) => (
                      <div key={key} className="h-full" style={{ width: `${(value / max) * 100}%`, background: color }} />
                    ))}
                  </div>
                  <span className="w-8 text-right font-num text-[10px] font-bold text-[#ffd773]">
                    {entry[meterTab].toLocaleString()}
                  </span>
                </div>
              ))}
          </div>
        );
      })()}

      {/* Trait Activation Animation Banner */}
      {traitFlash && (
        <div className="trait-activate-banner pointer-events-none absolute top-[136px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-1.5">
          <span
            className="trait-activate-hex w-8 h-8 flex items-center justify-center shrink-0"
            style={{
              clipPath: 'polygon(25% 5%, 75% 5%, 98% 50%, 75% 95%, 25% 95%, 2% 50%)',
              background: 'linear-gradient(135deg, #c8aa6e, #fff0c2)',
            }}
          >
            {TRAITS[traitFlash.id]?.iconUrl ? (
              <img
                src={TRAITS[traitFlash.id].iconUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="trait-activate-icon w-4 h-4 object-contain"
              />
            ) : (
              <span className="text-[11px] font-bold text-[#1a1408]">{traitFlash.count}</span>
            )}
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-[9px] tracking-[0.18em] text-[#f0d797] font-bold">시너지 활성화</span>
            <span className="text-[13px] font-bold text-[#fff7e2] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              {traitFlash.name} <span className="text-[#ffd452]">({traitFlash.count})</span>
            </span>
          </div>
        </div>
      )}

      {/* Round Result Stats + Per-Champion Damage Comparison */}
      {hud.roundResult && (
        <div
          data-testid="round-result"
          className="round-result-panel pointer-events-none absolute top-[92px] left-1/2 -translate-x-1/2 z-10 flex flex-col gap-1.5 px-3 py-1.5 rounded-[4px] border border-[#c8aa6e]/60 shadow-[0_8px_24px_rgba(0,0,0,0.68)] w-max max-w-[min(94vw,430px)]"
          style={{
            background: 'linear-gradient(180deg, rgba(13,22,29,0.95) 0%, rgba(9,14,18,0.96) 100%)',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex flex-col leading-tight">
              <span className="font-num text-[9px] text-[#9fb2c4] whitespace-nowrap">
                {hud.roundResult.label} · VS {hud.roundResult.opponent}
              </span>
              <span
                className="text-[13px] font-bold whitespace-nowrap"
                style={{ color: hud.roundResult.victory ? '#7ff0b0' : '#ff9a9a' }}
              >
                {hud.roundResult.victory ? '라운드 승리' : '라운드 패배'}
              </span>
            </div>
            <div className="h-7 w-px bg-[#c8aa6e]/30 shrink-0" />
            <div className="flex items-center gap-2 sm:gap-3 text-[9px] sm:text-[10px]">
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[#8fa1b5] whitespace-nowrap">가한 피해</span>
                <span className="font-num font-bold text-[#ffb584]">{hud.roundResult.damageDealt}</span>
              </div>
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[#8fa1b5] whitespace-nowrap">받은 피해</span>
                <span className="font-num font-bold text-[#9ed0ff]">{hud.roundResult.damageTaken}</span>
              </div>
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[#8fa1b5] whitespace-nowrap">{hud.roundResult.isPve ? '잔존 적' : '체력 피해'}</span>
                <span className="font-num font-bold text-[#ff9a9a]">
                  {hud.roundResult.isPve ? hud.roundResult.enemySurvivors : `-${hud.roundResult.hpLost}`}
                </span>
              </div>
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[#8fa1b5] whitespace-nowrap">생존</span>
                <span className="font-num font-bold text-[#7ff0b0]">{hud.roundResult.playerSurvivors}</span>
              </div>
              {(hud.roundResult.goldGained ?? 0) > 0 && (
                <div className="flex flex-col items-center leading-tight">
                  <span className="text-[#8fa1b5] whitespace-nowrap">수입</span>
                  <span className="font-num font-bold text-[#ffd452]">+{hud.roundResult.goldGained}G</span>
                </div>
              )}
            </div>
          </div>

          {hud.roundResult.championDamage.length > 0 && (
            <div
              data-testid="champion-damage-meter"
              className="pt-1.5 border-t border-[#c8aa6e]/25 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-3 text-[9px] text-[#8fa1b5]">
                <span className="font-bold text-[#e8d3a3] whitespace-nowrap">챔피언별 딜량 비교</span>
                <span className="whitespace-nowrap">{hud.roundResult.label} 라운드 · 가한 피해</span>
              </div>
              {hud.roundResult.championDamage.slice(0, 5).map((entry, i, list) => {
                const maxDmg = Math.max(1, list[0]?.damage ?? 1);
                const pct = Math.max(4, Math.round((entry.damage / maxDmg) * 100));
                return (
                  <div
                    key={entry.uid}
                    data-testid={`champion-damage-row-${i}`}
                    className="flex items-center gap-1.5"
                  >
                    <span className="w-3.5 text-right font-num text-[9px] text-[#9fb2c4] shrink-0">
                      {i + 1}
                    </span>
                    <span
                      className="relative w-6 h-6 shrink-0 overflow-hidden border"
                      style={{ borderColor: i === 0 ? '#ffd452' : '#6b5a38' }}
                    >
                      <ChampionPortrait
                        champId={entry.champId}
                        variant="portrait"
                        className="w-full h-full"
                      />
                    </span>
                    <span className="w-[70px] sm:w-[86px] truncate text-[10px] font-semibold text-[#f0e6d2] shrink-0">
                      {entry.name}
                      {entry.star > 1 ? ` ★${entry.star}` : ''}
                    </span>
                    <div className="flex-1 min-w-[70px] h-[7px] bg-[#0a0907] border border-[#2c261c] overflow-hidden">
                      <div
                        className="dmg-bar-fill h-full"
                        style={{
                          width: `${pct}%`,
                          animationDelay: `${i * 55}ms`,
                          background:
                            i === 0
                              ? 'linear-gradient(90deg,#c8902f,#ffe08a)'
                              : 'linear-gradient(90deg,#7a5d2a,#d8b263)',
                        }}
                      />
                    </div>
                    <span className="w-9 text-right font-num text-[10px] font-bold text-[#ffd773] shrink-0">
                      {entry.damage.toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Round Event Banner */}
      {hud.roundBanner?.text === '전투' && (
        <div className="combat-banner banner-pop absolute top-11 left-1/2 -translate-x-1/2 w-[230px] pt-1 pb-1.5 text-center">
          <svg viewBox="0 0 24 24" className="mx-auto h-5 w-5" fill="none" stroke="#eafcff" strokeWidth="2.2" strokeLinecap="round">
            <path d="M4 3l13 14M20 3L7 17M14.5 18.5l4-4M9.5 18.5l-4-4M17 17l3 3M7 17l-3 3" />
          </svg>
          <div className="text-[15px] font-bold leading-tight text-[#eafcff]">전투</div>
        </div>
      )}
      {hud.roundBanner && hud.roundBanner.text !== '전투' && (
        <div
          className="absolute top-11 left-1/2 -translate-x-1/2 banner-pop px-10 py-1.5 text-center"
          style={{
            background:
              'linear-gradient(90deg, rgba(10,9,7,0) 0%, rgba(10,9,7,0.86) 16%, rgba(10,9,7,0.86) 84%, rgba(10,9,7,0) 100%)',
            borderTop: `1px solid ${
              hud.roundBanner.tone === 'teal'
                ? '#c8aa6e'
                : hud.roundBanner.tone === 'crimson'
                  ? '#e05252'
                  : '#f0c75e'
            }`,
            borderBottom: `1px solid ${
              hud.roundBanner.tone === 'teal'
                ? '#c8aa6e'
                : hud.roundBanner.tone === 'crimson'
                  ? '#e05252'
                  : '#f0c75e'
            }`,
          }}
        >
          <div className="text-[15px] font-bold text-[#f7f0e1] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">{hud.roundBanner.text}</div>
          {hud.roundBanner.sub && (
            <div className="text-[10px] text-[#d2b87e] mt-0.5">{hud.roundBanner.sub}</div>
          )}
        </div>
      )}

      {/* Loot Orb Hint */}
      {hud.lootOrbCount > 0 && (
        <div className="absolute top-10 right-40 tft-hud px-2.5 py-0.5 text-[10px] font-bold text-[#ffd452]">
          전리품 구체 {hud.lootOrbCount}개 — 클릭 또는 이동 획득
        </div>
      )}

      {/* Floating Item Drag Ghost + Live Craft Preview */}
      {dragState?.moved && ITEMS[dragState.itemId] && (
        <div
          ref={ghostRef}
          className="fixed left-0 top-0 z-50 pointer-events-none flex flex-col items-center gap-1 will-change-transform"
          style={{
            transform: `translate3d(${dragState.x}px, ${dragState.y - dragState.lift}px, 0) translate(-50%, -50%)`,
          }}
        >
          <div
            className="w-11 h-11 p-0.5 flex items-center justify-center shadow-2xl"
            style={{
              background: '#11100d',
              border: `2px solid ${hoverCraftPreview?.craftedName ? '#ffd452' : '#c8aa6e'}`,
            }}
          >
            {ITEMS[dragState.itemId].iconUrl ? (
              <img
                src={ITEMS[dragState.itemId].iconUrl}
                alt={ITEMS[dragState.itemId].name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-sm font-bold text-[#f0d797]">◆</span>
            )}
          </div>
          {hoverCraftPreview ? (
            <div className="px-2 py-0.5 bg-[#091522]/95 border border-[#ffd452] text-[10px] font-bold text-[#fff1c2] whitespace-nowrap">
              {hoverCraftPreview.isRemover
                ? hoverCraftPreview.full
                  ? '제거할 아이템 없음'
                  : `${hoverCraftPreview.targetName} 아이템 ${hoverCraftPreview.equippedCount}개 제거`
                : hoverCraftPreview.full
                  ? '슬롯 가득 참'
                  : hoverCraftPreview.craftedName
                    ? `조합 → ${hoverCraftPreview.craftedName}`
                    : `${hoverCraftPreview.targetName} 장착`}
            </div>
          ) : (
            <div className="px-1.5 py-0.5 bg-[#12110e]/90 border border-[#4d432e] text-[9px] font-semibold text-[#ded2b5] whitespace-nowrap">
              {ITEMS[dragState.itemId].name}
            </div>
          )}
        </div>
      )}

      {/* Toast Feedback */}
      {hud.toast && (
        <div className="hud-toast-anchor absolute left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 bg-[#12110e]/95 border border-[#b69a61] text-xs font-semibold text-[#f2e5c5] shadow-[0_6px_18px_rgba(0,0,0,0.6)] pointer-events-none whitespace-nowrap">
          {hud.toast}
        </div>
      )}

      {/* Trait Info Popup: portal to document.body so it sits cleanly above the Shop Dock */}
      {traitInfoId && traitInfo && createPortal(
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-3 bg-black/60 pointer-events-auto safe-pad"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setTraitInfoId(null);
          }}
        >
          <div
            data-testid="trait-info-popup"
            className="trait-info-pop w-full max-w-md max-h-[86dvh] overflow-hidden flex flex-col tft-frame pointer-events-auto"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-3.5 py-3 border-b border-[#c8aa6e]/25 bg-gradient-to-r from-[#1c1710] via-[#15120d] to-[#0d0c0a]">
              <span
                className="trait-info-hex w-11 h-11 flex items-center justify-center shrink-0"
                style={{
                  clipPath: 'polygon(25% 5%, 75% 5%, 98% 50%, 75% 95%, 25% 95%, 2% 50%)',
                  background:
                    traitInfo.active && traitInfo.active.tier >= 4
                      ? 'linear-gradient(135deg, #5af2e8, #e88cff, #ffe36e)'
                      : traitInfo.active && traitInfo.active.tier === 3
                        ? '#f0b841'
                        : traitInfo.active && traitInfo.active.tier === 2
                          ? '#c8d6e5'
                          : traitInfo.active && traitInfo.active.tier === 1
                            ? '#b57b47'
                            : '#2a3a4c',
                }}
              >
                {traitInfo.def.iconUrl ? (
                  <img
                    src={traitInfo.def.iconUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]"
                    style={{ filter: (traitInfo.active?.tier ?? 0) >= 2 ? 'brightness(0.15)' : undefined }}
                  />
                ) : (
                  <span className="text-sm font-bold text-white">{traitInfo.active?.count ?? 0}</span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#f7edd6] truncate">{traitInfo.def.name}</h3>
                  <span className="font-num text-sm font-bold text-[#ffd452]">
                    {traitInfo.active?.isStarCount ? `${traitInfo.active.count}★` : (traitInfo.active?.count ?? 0)}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1 flex-wrap">
                  {traitInfo.def.breakpoints.map((bp, idx) => {
                    const activeIdx = traitInfo.active?.activeIndex ?? -1;
                    const isCurrent = activeIdx >= 0 && idx === activeIdx;
                    const reached = activeIdx >= 0 && idx <= activeIdx;
                    return (
                      <span
                        key={`${bp}_${idx}`}
                        className="font-num text-[10px] px-1.5 py-0.5 border"
                        style={{
                          borderColor: isCurrent ? '#ffd452' : reached ? '#b69a61' : '#3e3624',
                          color: isCurrent ? '#fff3c4' : reached ? '#e6d3a7' : '#8a8272',
                          background: isCurrent ? 'rgba(200,168,94,0.22)' : 'transparent',
                        }}
                      >
                        {bp}
                      </span>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTraitInfoId(null)}
                aria-label="시너지 정보 닫기"
                className="p-1 text-[#c8aa6e] hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {traitInfo.def.shortDesc && (
              <div className="px-3.5 py-2.5 text-[11px] leading-relaxed text-[#d7cab0] border-b border-[#c8aa6e]/15 whitespace-pre-line max-h-40 overflow-y-auto">
                {traitInfo.def.shortDesc}
              </div>
            )}
            {traitInfo.def.bonuses && traitInfo.def.bonuses.length > 0 && (
              <div className="px-3.5 py-2.5 flex flex-col gap-1.5 border-b border-[#c8aa6e]/15 max-h-24 overflow-y-auto bg-[#0b1318]/55">
                {traitInfo.def.bonuses.map((b, i) => {
                  const activeIdx = traitInfo.active?.activeIndex ?? -1;
                  const isCurrent = activeIdx >= 0 && i === activeIdx;
                  const styleTier = traitInfo.def.breakpointStyles[i] ?? 1;
                  const dotColor =
                    styleTier >= 4 ? '#9ff8ff' : styleTier === 3 ? '#f0b841' : styleTier === 2 ? '#cfdcec' : '#b57b47';
                  return (
                    <div
                      key={i}
                      className={`flex items-start gap-2 text-[10.5px] leading-snug pl-2 py-0.5 border-l-2 rounded-r-[2px] ${
                        isCurrent
                          ? 'text-[#fff4cc] border-[#ffd452] bg-[#ffd452]/10 font-semibold'
                          : 'text-[#a3aeb9] border-transparent'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0 mt-[5px]"
                        style={{ background: dotColor, boxShadow: isCurrent ? `0 0 6px ${dotColor}` : 'none' }}
                      />
                      <span className="flex-1 whitespace-pre-line">{b}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="px-3.5 py-2 flex items-center justify-between bg-[#0c0b09] border-b border-[#c8aa6e]/15">
              <span className="text-[11px] font-bold text-[#e8d3a3]">이 시너지가 필요한 챔피언</span>
              <span className="text-[9px] text-[#8b97a8]">
                보유 {traitInfo.champs.filter((c) => (hud.ownedCounts[c.id] ?? 0) > 0).length} / 전체 {traitInfo.champs.length}명
              </span>
            </div>
            <div className="p-2.5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {traitInfo.champs.map((c) => {
                const owned = hud.ownedCounts[c.id] ?? 0;
                const tierColor = TIER_COLORS[c.cost] ?? '#8b99a8';
                return (
                  <div
                    key={c.id}
                    data-testid={`trait-champ-${c.id}`}
                    className={`trait-champ-row flex items-center gap-2 px-2 py-1.5 border ${
                      owned > 0
                        ? 'bg-[#13231a]/70 border-[#4f9a68]/60'
                        : 'bg-[#11100d]/80 border-[#2c261c]'
                    }`}
                  >
                    <div
                      className="relative w-9 h-9 shrink-0 overflow-hidden border"
                      style={{ borderColor: tierColor }}
                    >
                      <ChampionPortrait champId={c.id} variant="portrait" className="w-full h-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[11px] font-bold truncate ${
                            owned > 0 ? 'text-[#f4ecd8]' : 'text-[#9fa7b2]'
                          }`}
                        >
                          {c.name}
                        </span>
                        <span className="font-num text-[9px] font-bold text-[#ffd773] shrink-0">
                          {c.cost}G
                        </span>
                      </div>
                      <div className="text-[9px] text-[#8b97a8] truncate">
                        {c.traits.map((t) => TRAITS[t]?.name ?? t).join(' · ')}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 text-[9px] font-bold border ${
                        owned > 0
                          ? 'text-[#9af0b6] border-[#4f9a68] bg-[#173323]'
                          : 'text-[#8b97a8] border-[#3e3624] bg-[#15130f]'
                      }`}
                    >
                      {owned > 0 ? `보유 ${owned}` : '필요'}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="px-3.5 py-2 border-t border-[#c8aa6e]/20 bg-[#0c0b09] text-[10px] text-[#9eb0c2] flex items-center justify-between gap-2">
              <span>필드에 배치하면 시너지가 발동합니다. 보유 챔피언은 초록색입니다.</span>
              <button
                type="button"
                onClick={() => setTraitInfoId(null)}
                className="tft-btn-gold px-3 py-1 text-[11px] font-bold cursor-pointer shrink-0"
              >
                닫기
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Item Recipe Book (조합법) */}
      {recipeBookOpen && createPortal(
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 pointer-events-auto safe-pad" data-testid="recipe-book">
          <div className="tft-frame w-full max-w-4xl max-h-[88dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#c8aa6e]/25">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#f0d797]" />
                <span className="text-sm font-bold text-[#f4e8ce]">아이템 조합법</span>
                <span className="text-[10px] text-[#9eb0c2]">조합 아이템 2개를 한 챔피언에게 장착하면 완성됩니다</span>
              </div>
              <button
                type="button"
                onClick={() => setRecipeBookOpen(false)}
                className="p-1 text-[#c8aa6e] hover:text-white cursor-pointer"
                aria-label="조합법 닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {COMPLETED_ITEM_IDS.filter((cid) => ITEMS[cid]?.recipe && !ITEMS[cid].isEmblem).map((cid) => {
                const it = ITEMS[cid];
                const recipe = it.recipe!;
                const a = ITEMS[recipe[0]];
                const b = ITEMS[recipe[1]];
                return (
                  <div
                    key={cid}
                    className="flex items-center gap-1.5 px-2 py-1.5 bg-[#12110e] border border-[#3e3624] text-[10px]"
                  >
                    {a?.iconUrl && (
                      <img src={a.iconUrl} alt={a.name} referrerPolicy="no-referrer" className="w-6 h-6 object-cover border" style={{ borderColor: a.color }} />
                    )}
                    <span className="text-[#d6cdbb] truncate max-w-[78px]">{a?.name}</span>
                    <span className="text-[#7f8c9c] font-bold">+</span>
                    {b?.iconUrl && (
                      <img src={b.iconUrl} alt={b.name} referrerPolicy="no-referrer" className="w-6 h-6 object-cover border" style={{ borderColor: b.color }} />
                    )}
                    <span className="text-[#d6cdbb] truncate max-w-[78px]">{b?.name}</span>
                    <span className="text-[#7f8c9c] font-bold">=</span>
                    {it.iconUrl && (
                      <img src={it.iconUrl} alt={it.name} referrerPolicy="no-referrer" className="w-6 h-6 object-cover border ml-auto" style={{ borderColor: it.color }} />
                    )}
                    <span className="font-bold text-[#ffd773] truncate">{it.name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
