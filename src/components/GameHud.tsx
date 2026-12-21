import { useEffect, useRef, useState } from 'react';
import { Camera, Pause, Sparkles, Volume2, VolumeX, X, ArrowUpDown, Trash2 } from 'lucide-react';
import {
  CHAMPIONS,
  ITEMS,
  TACTICIAN_AVATAR,
  TFT_ICON_COMBAT,
  TFT_ICON_PVE,
  TRAITS,
} from '../game/data';
import { combineItems } from '../game/rules';
import { GameHudSnapshot, ItemId } from '../game/types';

interface GameHudProps {
  hud: GameHudSnapshot;
  onToggleMute: () => void;
  onToggleQuality: () => void;
  onCycleCamera: () => void;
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
}

export function GameHud({
  hud,
  onToggleMute,
  onToggleQuality,
  onCycleCamera,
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
}: GameHudProps) {
  const [dragState, setDragState] = useState<{
    index: number;
    itemId: ItemId;
    startX: number;
    startY: number;
    x: number;
    y: number;
    moved: boolean;
    hoverUid: string | null;
  } | null>(null);
  const dragRef = useRef(dragState);
  dragRef.current = dragState;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const traitTierRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const moved = cur.moved || dist >= 6;
      const hoverUid = moved ? getUnitAtScreenPoint(e.clientX, e.clientY) : null;
      onItemDragHover(hoverUid);
      setDragState({ ...cur, x: e.clientX, y: e.clientY, moved, hoverUid });
    };
    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      onItemDragHover(null);
      setDragState(null);
      if (!cur) return;
      if (cur.moved) {
        const targetUid = getUnitAtScreenPoint(e.clientX, e.clientY);
        if (targetUid) {
          onDragEquipItem(cur.index, targetUid);
        }
      } else {
        onSelectItem(hudRef.current.selectedItemIndex === cur.index ? null : cur.index);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragState !== null, getUnitAtScreenPoint, onDragEquipItem, onItemDragHover, onSelectItem]);

  // Live craft preview when dragging over a unit that holds a combinable component
  let hoverCraftPreview: { targetName: string; craftedName?: string; full?: boolean } | null = null;
  if (dragState?.moved && dragState.hoverUid) {
    const selfPlayer = hud.players.find((p) => p.isHuman);
    const targetUnit = selfPlayer?.boardUnits.find((u) => u.uid === dragState.hoverUid);
    if (targetUnit) {
      const targetDef = CHAMPIONS[targetUnit.champId];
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

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Top-Center Stage & Round Progress Bar (matching tft.yxshadxw.dev) */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center">
        <div className="tft-frame flex items-center gap-4 px-5 py-1.5 rounded-sm relative overflow-hidden">
          <span data-testid="stage-label" className="font-num text-base font-bold text-[#f0d797] whitespace-nowrap">
            {hud.stageLabel}
          </span>
          <div className="flex items-center gap-2">
            {hud.scheduleInStage.map((r) => (
              <div
                key={r.label}
                title={r.label}
                className="flex items-center justify-center w-6 h-6 text-[10px] font-bold overflow-hidden rounded-sm"
                style={{
                  background: r.current
                    ? 'rgba(10, 200, 185, 0.28)'
                    : r.done
                      ? 'rgba(200, 170, 110, 0.22)'
                      : 'rgba(20, 32, 46, 0.85)',
                  border: r.current
                    ? '1px solid #0ac8b9'
                    : r.done
                      ? '1px solid #c8aa6e'
                      : '1px solid #2b3c50',
                  color: r.current ? '#ffffff' : r.type === 'carousel' ? '#ffd452' : '#d8c9a8',
                }}
              >
                {r.type === 'carousel' ? (
                  <span className="text-xs leading-none">✦</span>
                ) : (
                  <img
                    src={r.type === 'pve' ? TFT_ICON_PVE : TFT_ICON_COMBAT}
                    alt={r.type}
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 object-contain"
                    style={{ opacity: r.done ? 0.55 : 1 }}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-1.5 pl-2 border-l border-[#2a3b4f]">
            <span className="font-num text-base font-bold text-[#f0e6d2] min-w-[24px] text-right">
              {Math.max(0, Math.ceil(hud.timerSec))}
            </span>
          </div>
          {/* Live teal countdown bar along bottom edge */}
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#0a141f]">
            <div
              className="h-full transition-[width] duration-150 ease-linear"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.timerSec / Math.max(1, hud.timerTotalSec)) * 100))}%`,
                background: hud.timerSec <= 5 ? '#e05252' : '#0ac8b9',
              }}
            />
          </div>
        </div>
      </div>

      {/* Top-Right Compact Utility Buttons */}
      <div className="absolute top-2.5 right-3 flex items-center gap-1.5 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="tft-frame w-9 h-9 flex items-center justify-center hover:border-[#0ac8b9] cursor-pointer"
          aria-label={hud.muted ? '음악과 효과음 켜기' : '음악과 효과음 끄기'}
        >
          {hud.muted ? <VolumeX className="w-4 h-4 text-[#e06b6b]" /> : <Volume2 className="w-4 h-4 text-[#0ac8b9]" />}
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleQuality();
          }}
          className="tft-frame h-9 px-2.5 flex items-center gap-1 text-[11px] font-bold text-[#f0d797] hover:border-[#0ac8b9] cursor-pointer"
          aria-label="그래픽 품질 전환"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{hud.highQuality ? 'PBR' : 'LITE'}</span>
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onCycleCamera();
          }}
          className="tft-frame h-9 px-2.5 flex items-center gap-1 text-[11px] font-semibold text-[#d7e2ec] hover:border-[#0ac8b9] cursor-pointer"
          aria-label="카메라 시점 전환"
        >
          <Camera className="w-3.5 h-3.5 text-[#0ac8b9]" />
          <span className="hidden sm:inline">{hud.cameraLabel}</span>
          <kbd className="text-[10px] text-[#9aa8b8] font-num">R</kbd>
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="tft-frame w-9 h-9 flex items-center justify-center hover:border-[#0ac8b9] cursor-pointer"
          aria-label="일시정지"
        >
          <Pause className="w-4 h-4 text-[#f0e6d2]" />
        </button>
      </div>

      {/* Top-Left Augment Hex Slots & Active Traits */}
      <div className="absolute top-2.5 left-3 flex flex-col gap-2 w-48 pointer-events-auto">
        <div className="tft-frame flex items-center gap-2 px-2.5 py-1.5">
          {[0, 1, 2].map((idx) => {
            const aug = hud.augments[idx];
            return (
              <div
                key={idx}
                title={aug ? `${aug.name}: ${aug.desc}` : '증강 슬롯'}
                className="w-8 h-8 flex items-center justify-center text-xs font-bold overflow-hidden"
                style={{
                  clipPath: 'polygon(25% 5%, 75% 5%, 98% 50%, 75% 95%, 25% 95%, 2% 50%)',
                  background: aug ? `${aug.color}38` : 'rgba(20, 32, 46, 0.9)',
                  border: `1px solid ${aug ? aug.color : '#3d5166'}`,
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
          <span className="text-[11px] text-[#c8aa6e] font-semibold ml-auto">
            증강 {hud.augments.length}/3
          </span>
        </div>

        {/* Real Set 19 Trait Synergy Tracker */}
        <div className="tft-frame px-2.5 py-2 flex flex-col gap-1 max-h-[290px] overflow-y-auto">
          {hud.activeTraits.length === 0 ? (
            <div className="text-[11px] text-[#9aa8b8] py-1">보드에 기물을 배치하세요.</div>
          ) : (
            hud.activeTraits.map((tr) => {
              const previousTier = traitTierRef.current[tr.id] ?? tr.tier;
              const justActivated = tr.tier > previousTier;
              traitTierRef.current[tr.id] = tr.tier;
              const tierBg =
                tr.tier >= 4
                  ? 'linear-gradient(135deg, #5af2e8, #e88cff, #ffe36e)'
                  : tr.tier === 3
                    ? '#f0b841'
                    : tr.tier === 2
                      ? '#c8d6e5'
                      : tr.tier === 1
                        ? '#b57b47'
                        : '#253547';
              return (
                <div
                  key={tr.id}
                  className={`flex items-center justify-between gap-2 px-1.5 py-1 bg-[#0c1a29]/90 border border-white/5 ${justActivated ? 'trait-tier-activated' : ''}`}
                  title={`${tr.name}: ${TRAITS[tr.id]?.shortDesc || tr.breakpoints.join('/')}`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-6 h-6 flex items-center justify-center shrink-0 relative"
                      style={{
                        clipPath: 'polygon(25% 5%, 75% 5%, 98% 50%, 75% 95%, 25% 95%, 2% 50%)',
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
                    <div className="flex flex-col min-w-0 leading-tight">
                      <span
                        className="text-xs font-semibold truncate"
                        style={{ color: tr.tier > 0 ? '#f4ebd6' : '#8c9bae' }}
                      >
                        {tr.name}
                      </span>
                      <span className="font-num text-[9px] text-[#8f9fb2]">
                        {tr.count} / {tr.breakpoints.slice(0, 4).join('·')}
                      </span>
                    </div>
                  </div>
                  <span
                    className="font-num text-xs font-bold shrink-0"
                    style={{ color: tr.tier > 0 ? '#f0d797' : '#6c7c8f' }}
                  >
                    {tr.count}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Middle-Left Item Bench */}
      <div className="absolute bottom-[148px] left-2.5 w-[150px] pointer-events-auto">
        <div className="tft-frame p-2">
          <div className="flex items-center justify-between mb-1.5 text-[11px]">
            <span className="font-bold text-[#f0d797]">아이템 ({hud.itemBench.length}/10)</span>
            <span className="text-[#8d9eb0]">드래그 장착</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {Array.from({ length: 10 }).map((_, idx) => {
              const itemId = hud.itemBench[idx];
              const def = itemId ? ITEMS[itemId] : null;
              const isSelected = hud.selectedItemIndex === idx;
              const isDragging = dragState?.moved && dragState.index === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!def}
                  onPointerDown={(e) => {
                    if (!def || !itemId || e.button !== 0) return;
                    e.preventDefault();
                    setDragState({
                      index: idx,
                      itemId,
                      startX: e.clientX,
                      startY: e.clientY,
                      x: e.clientX,
                      y: e.clientY,
                      moved: false,
                      hoverUid: null,
                    });
                  }}
                  title={def ? `${def.name} (${def.shortStat}) — 챔피언으로 드래그` : '빈 슬롯'}
                  className="aspect-square flex items-center justify-center text-[10px] font-bold transition-transform cursor-grab active:cursor-grabbing disabled:cursor-default overflow-hidden p-0.5 touch-none select-none"
                  style={{
                    background: def ? `${def.color}2b` : '#0a141f',
                    border: isSelected
                      ? '2px solid #0ac8b9'
                      : `1px solid ${def ? def.color : '#223244'}`,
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
                </button>
              );
            })}
          </div>
          {hud.selectedItemIndex !== null && hud.itemBench[hud.selectedItemIndex] && (
            <div className="mt-1.5 pt-1.5 border-t border-[#24364a] text-[10px] text-[#d6e4f2]">
              <div className="font-bold text-[#f0d797]">
                {ITEMS[hud.itemBench[hud.selectedItemIndex]].name}
              </div>
              <div className="text-[#9fb2c4]">
                {ITEMS[hud.itemBench[hud.selectedItemIndex]].shortStat}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Selected Unit Inspector Card (above item bench on left when clicked) */}
      {hud.selectedUnit && (
        <div className="absolute bottom-[300px] left-3 w-52 pointer-events-auto">
          <div className="tft-frame p-2.5 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#f0e6d2] flex items-center gap-1">
                  <span>{hud.selectedUnit.name}</span>
                  <span
                    className="text-[11px]"
                    style={{
                      color:
                        hud.selectedUnit.star === 3
                          ? '#ffd859'
                          : hud.selectedUnit.star === 2
                            ? '#e2edf7'
                            : '#c9935f',
                    }}
                  >
                    {'★'.repeat(hud.selectedUnit.star)}
                  </span>
                </div>
                <div className="text-[10px] text-[#92a3b6]">
                  {hud.selectedUnit.traits.map((t) => TRAITS[t]?.name ?? t).join(' · ')}
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseSelected}
                aria-label="선택 닫기"
                className="text-[#8a9bae] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="bg-[#091522] p-1.5 border border-[#1d2e42]">
              <div className="text-[9px] tracking-[0.14em] uppercase text-[#8fa1b5] px-0.5 pb-1">전투 능력치 · ★{hud.selectedUnit.star}</div>
              <div className="grid grid-cols-3 gap-1">
                {([
                  ['체력', hud.selectedUnit.hp, '#6de096'],
                  ['공격력', hud.selectedUnit.ad, '#f2ae66'],
                  ['주문력', `${hud.selectedUnit.ap}%`, '#5cd6ff'],
                  ['방어력', hud.selectedUnit.armor, '#d2dce6'],
                  ['마법 저항력', hud.selectedUnit.mr, '#9cc8ff'],
                  ['공격 속도', hud.selectedUnit.as, '#e8d27d'],
                  ['마나', `${hud.selectedUnit.mana}/${hud.selectedUnit.maxMana}`, '#38b6ff'],
                  ['치명타 확률', `${hud.selectedUnit.critChance}%`, '#ff85a2'],
                  ['공격 사거리', hud.selectedUnit.range, '#c8d6e5'],
                ] as const).map(([label, value, color]) => (
                  <div key={label} title={label} className="min-w-0 border border-white/[0.04] bg-white/[0.025] px-1.5 py-1">
                    <div className="truncate text-[8px] text-[#8293a7]">{label}</div>
                    <div className="font-num text-[11px] font-semibold leading-tight" style={{ color }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-[10px] leading-snug max-h-28 overflow-y-auto flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                {hud.selectedUnit.spellIconUrl && (
                  <img
                    src={hud.selectedUnit.spellIconUrl}
                    alt={hud.selectedUnit.spellName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-sm border border-[#0ac8b9]/50 object-cover shrink-0"
                  />
                )}
                <div className="font-bold text-[#0ac8b9] truncate">{hud.selectedUnit.spellName}</div>
              </div>
              <div className="text-[#9cb0c4]">{hud.selectedUnit.spellDesc}</div>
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
                      onClick={() => onUnequipSelectedItem(idx)}
                      title={itemDef.name}
                      className="flex items-center gap-1 px-1 py-0.5 text-[9px] font-bold cursor-pointer hover:brightness-125"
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

            <div className="flex items-center gap-1.5 pt-0.5">
              {hud.selectedItemIndex !== null && (
                <button
                  type="button"
                  onClick={onEquipOnSelected}
                  className="flex-1 py-1 text-[11px] font-bold tft-btn-primary cursor-pointer"
                >
                  아이템 장착
                </button>
              )}
              <button
                type="button"
                onClick={onToggleSelectedLocation}
                className="flex-1 py-1 px-1.5 text-[11px] font-semibold bg-[#13293f] border border-[#3a6285] hover:brightness-115 flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>{hud.selectedUnit.location === 'board' ? '대기석' : '배치'}</span>
              </button>
              <button
                type="button"
                onClick={onSellSelected}
                className="py-1 px-2 text-[11px] font-bold bg-[#3d1a1a] border border-[#a84040] text-[#ffb8b8] hover:brightness-115 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span className="font-num">{hud.selectedUnit.sellValue}G</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Middle-Right 8-Player HP Leaderboard (click to scout) */}
      <div className="absolute top-14 right-3 w-48 flex flex-col gap-1 pointer-events-auto">
        {hud.players.map((p) => {
          const isScouting = hud.scoutingId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onScoutPlayer(p.isHuman ? null : p.id)}
              className={`tft-frame px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition-transform hover:-translate-x-0.5 cursor-pointer ${
                p.eliminated ? 'opacity-40 grayscale' : ''
              }`}
              style={{
                borderColor: isScouting
                  ? '#f0c75e'
                  : p.isHuman
                    ? '#0ac8b9'
                    : 'rgba(200,170,110,0.28)',
              }}
            >
              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold truncate text-[#f0e6d2]">{p.name}</span>
                  <span className="font-num font-bold text-[#f0f4f8]">{p.hp}</span>
                </div>
                <div className="h-1 bg-[#0a131f] mt-1 overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100))}%`,
                      background: p.isHuman ? '#20d192' : p.hp <= 30 ? '#e05252' : '#c8aa6e',
                    }}
                  />
                </div>
              </div>
              <div className="relative shrink-0">
                <div
                  className="relative w-7 h-7 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-bold"
                  style={{
                    border: `2px solid ${p.avatarColor}`,
                    background: '#0d1a29',
                  }}
                >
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
                <span className="font-num absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#091522] border border-[#c8aa6e] text-[8px] font-bold text-[#f7e7be] flex items-center justify-center leading-none">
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

      {/* Round Event Banner */}
      {hud.roundBanner && (
        <div
          className="absolute top-16 left-1/2 -translate-x-1/2 banner-pop px-6 py-2 tft-frame text-center"
          style={{
            borderColor:
              hud.roundBanner.tone === 'teal'
                ? '#0ac8b9'
                : hud.roundBanner.tone === 'crimson'
                  ? '#e05252'
                  : '#f0c75e',
          }}
        >
          <div className="text-base font-bold text-[#f7f0e1]">{hud.roundBanner.text}</div>
          {hud.roundBanner.sub && (
            <div className="text-xs text-[#c8aa6e] mt-0.5">{hud.roundBanner.sub}</div>
          )}
        </div>
      )}

      {/* Loot Orb Hint */}
      {hud.lootOrbCount > 0 && (
        <div className="absolute top-16 right-56 tft-frame px-3 py-1 text-xs font-bold text-[#ffd452]">
          전리품 구체 {hud.lootOrbCount}개 — 클릭 또는 이동 획득
        </div>
      )}

      {/* Floating Item Drag Ghost + Live Craft Preview */}
      {dragState?.moved && ITEMS[dragState.itemId] && (
        <div
          className="fixed z-50 pointer-events-none flex flex-col items-center gap-1"
          style={{
            left: dragState.x,
            top: dragState.y,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div
            className="w-11 h-11 p-0.5 flex items-center justify-center shadow-2xl"
            style={{
              background: '#0a141f',
              border: `2px solid ${hoverCraftPreview?.craftedName ? '#ffd452' : '#0ac8b9'}`,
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
              {hoverCraftPreview.full
                ? '슬롯 가득 참'
                : hoverCraftPreview.craftedName
                  ? `조합 → ${hoverCraftPreview.craftedName}`
                  : `${hoverCraftPreview.targetName} 장착`}
            </div>
          ) : (
            <div className="px-1.5 py-0.5 bg-[#091522]/90 border border-[#2c445c] text-[9px] font-semibold text-[#d7e5f2] whitespace-nowrap">
              {ITEMS[dragState.itemId].name}
            </div>
          )}
        </div>
      )}

      {/* Toast Feedback */}
      {hud.toast && (
        <div className="absolute bottom-[174px] left-1/2 -translate-x-1/2 px-4 py-1.5 bg-[#091522]/95 border border-[#0ac8b9] text-xs font-semibold text-[#e6fcf9]">
          {hud.toast}
        </div>
      )}
    </div>
  );
}
