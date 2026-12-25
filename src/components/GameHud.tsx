import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ChevronUp, Clock, Flame, LockOpen, ScrollText, Settings, Swords, Users, X } from 'lucide-react';
import { CHAMPIONS, COMPLETED_ITEM_IDS, ITEMS, MAGNETIC_REMOVER_ID, TACTICIAN_AVATAR, TRAITS, getRoundIconUrl } from '../game/data';
import { combineItems } from '../game/rules';
import type { ChampionDamageEntry, GameHudSnapshot, ItemId, PlayerSummary } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';
import { Helmet } from './ShopDock';
import { ItemTip, TraitTip, UnitPanel } from './UnitPanel';

interface GameHudProps {
  hud: GameHudSnapshot;
  onPause: () => void;
  onOpenPlanner: () => void;
  onSelectItem: (index: number | null) => void;
  onEquipOnSelected: () => void;
  onDragEquipItem: (itemIndex: number, targetUid: string) => void;
  getUnitAtScreenPoint: (clientX: number, clientY: number) => string | null;
  onItemDragHover: (uid: string | null) => void;
  onScoutPlayer: (id: string | null) => void;
  onSellSelected: () => void;
  onCloseSelected: () => void;
  onFlipRecord: () => void;
  onBlingOffer: (cashOut: boolean) => void;
}

/** A figure on a pedestal: the stage, and the opening round. */
const StageFigure = () => (
  <svg viewBox="0 0 20 20" aria-hidden><circle cx="10" cy="5" r="3" fill="currentColor" /><path d="M4.500 9.500h11l-2 4h3l1.500 4H2l1.500-4h3z" fill="currentColor" /></svg>
);

/** Top centre: round, the stage's rounds, clock and the draining bar. */
function StageBar({ hud }: { hud: GameHudSnapshot }) {
  const left = Math.max(0, Math.min(100, (hud.timerSec / Math.max(1, hud.timerTotalSec)) * 100));
  return (
    <div className="stage-bar">
      <div className="stage-plate">
        <span className="stage-label" data-testid="stage-label">
          <StageFigure />
          {hud.stageLabel}
        </span>
        <span className="stage-rounds">
          {hud.scheduleInStage.map((r) => (
            <i key={r.label} title={r.label} className={`${r.current ? 'now' : r.done ? 'done' : ''} ${r.lost ? 'lost' : ''} ${r.type}`}>
              {r.type === 'opening' ? <StageFigure /> : <img src={getRoundIconUrl(r.label, r.type, r.augment)} alt={r.label} referrerPolicy="no-referrer" />}
            </i>
          ))}
        </span>
        <span className={`stage-clock ${hud.overtime ? 'over' : ''}`}>
          {hud.overtime && <em data-testid="overtime-badge">연장전</em>}
          <Clock size="1em" />
          <b data-testid="round-timer">{Math.max(0, Math.ceil(hud.timerSec))}</b>
        </span>
      </div>
      <div className={`stage-time ${hud.overtime || hud.timerSec <= 5 ? 'low' : ''}`}><i style={{ width: `${left}%` }} /></div>
    </div>
  );
}

/** Phase plate under the stage bar, or the card of a champion that was just unlocked. */
function Banner({ hud }: { hud: GameHudSnapshot }) {
  const b = hud.roundBanner;
  if (!b) return null;
  if (b.champId) {
    return (
      <div className="unlock-card" key={b.champId}>
        <ChampionPortrait champId={b.champId} variant="splash" />
        <small>{b.sub}</small>
        <b>{b.text}</b>
      </div>
    );
  }
  const phase = b.text === '전투' ? 'fight' : b.text === '준비' ? 'prep' : '';
  return (
    <div className={`phase-plate ${b.tone}`} key={b.text} data-testid="phase-banner">
      {phase === 'fight' && <Swords size="1.500em" />}
      {phase === 'prep' && <svg viewBox="0 0 30 22" aria-hidden><path d="M8 1l5 3v6l-5 3-5-3V4zM22 1l5 3v6l-5 3-5-3V4zM15 11l5 3v5l-5 3-5-3v-5z" fill="none" stroke="currentColor" strokeWidth="1.600" /></svg>}
      <b>{b.text}</b>
      {b.sub && <span>{b.sub}</span>}
    </div>
  );
}

function Avatar({ p, hpClass }: { p: PlayerSummary; hpClass: string }) {
  const pct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  return (
    <span className={`pl-ring ${hpClass}`} style={{ '--hp': `${pct}%` } as React.CSSProperties}>
      <span>
        {p.isHuman || p.avatarUrl
          ? <img src={p.isHuman ? TACTICIAN_AVATAR : p.avatarUrl} alt="" referrerPolicy="no-referrer" />
          : p.name.slice(0, 1)}
      </span>
      <em>{p.level}</em>
    </span>
  );
}

const METERS = [
  ['damage', '가한 피해량', 'M3 15L12 5l3-2-1.500 3.500L6 16zM9 16l6-7 1 2-4 5z'],
  ['taken', '막은 피해량', 'M3 3h12v7c0 3-3 5-6 6.500C6 15 3 13 3 10z'],
  ['healed', '회복량', 'M9 16.500V8M9 8C5 8 3 6 2.500 3 6 3 8.500 4.500 9 8zM9 8c4 0 6-2 6.500-5C12 3 9.500 4.500 9 8zM9 12c-2 0-3.500-1-4-2.500M9 12c2 0 3.500-1 4-2.500'],
] as const;
type Meter = (typeof METERS)[number][0];

function MeterRows({ rows, meter }: { rows: ChampionDamageEntry[]; meter: Meter }) {
  const list = rows.filter((r) => r[meter] > 0).sort((a, b) => b[meter] - a[meter]);
  const max = Math.max(1, list[0]?.[meter] ?? 0);
  const w = (v: number) => ({ width: `${(v / max) * 100}%` });
  return (
    <div className="meter-rows">
      {list.map((r) => (
        <div
          key={r.uid}
          className="meter-row"
          title={`${r.name}\n총 피해량: ${r.damage.toLocaleString()}\n물리 피해량: ${r.physical.toLocaleString()}\n마법 피해량: ${r.magic.toLocaleString()}\n고정 피해량: ${r.trueDamage.toLocaleString()}`}
        >
          <span className={`meter-face s${r.star}`}>
            <ChampionPortrait champId={r.champId} />
            <em>{'★'.repeat(r.star)}</em>
          </span>
          <b>{r[meter].toLocaleString()}</b>
          <i>
            {meter === 'damage'
              ? <><s className="phys" style={w(r.physical)} /><s className="magic" style={w(r.magic)} /><s className="pure" style={w(r.trueDamage)} /></>
              : <s className={meter} style={w(r[meter])} />}
          </i>
        </div>
      ))}
    </div>
  );
}

/** Right edge: the player list and, on the other tab, both teams' combat numbers. */
function PlayersRail({ hud, onScout }: { hud: GameHudSnapshot; onScout: (id: string | null) => void }) {
  const [tab, setTab] = useState<'players' | 'damage'>('players');
  const [meter, setMeter] = useState<Meter>('damage');
  const [wide, setWide] = useState(false);
  const me = hud.players.find((p) => p.isHuman);
  const fight = hud.lastFight;
  const foe = fight ? hud.players.find((p) => !p.isHuman && p.name === fight.opponent) : undefined;
  const side = (team: 'player' | 'enemy') => {
    const p = team === 'player' ? me : foe;
    const won = fight?.won === null || !fight ? null : team === 'player' ? fight.won : !fight.won;
    return (
      <div className={`meter-side ${team}`} data-testid={team === 'player' ? 'live-damage-meter' : 'enemy-damage-meter'}>
        <div className="meter-head">
          {p && <Avatar p={p} hpClass={team === 'player' ? 'self' : 'foe'} />}
          {p && <b className="pl-hp">{p.hp}</b>}
          {won !== null && <em className={won ? 'won' : 'lost'}>{won ? '✓' : '✕'}</em>}
        </div>
        <p>{p?.name ?? fight?.opponent ?? ''}</p>
        <small>{METERS.find((m) => m[0] === meter)![1]}</small>
        <MeterRows rows={hud.liveDamage.filter((r) => r.team === team)} meter={meter} />
      </div>
    );
  };
  return (
    <div className={`right-rail ${tab}`}>
      <div className="rail-tabs">
        <button type="button" aria-pressed={tab === 'damage'} onClick={() => setTab('damage')} title="전투 기록" aria-label="전투 기록"><Swords size="1.250em" /></button>
        <button type="button" aria-pressed={tab === 'players'} onClick={() => setTab('players')} title="플레이어 목록" aria-label="플레이어 목록"><Users size="1.250em" /></button>
      </div>
      {tab === 'players' ? (
        <div className="pl-list">
          {hud.players.map((p) => {
            const mark = p.eliminated ? undefined : hud.fightMarks[p.id];
            const notice = hud.upgradeNotices.find((n) => n.playerId === p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onScout(p.isHuman ? null : p.id)}
                title={`${p.name} · ${p.level}레벨 · 체력 ${p.hp}`}
                className={`pl-row ${p.isHuman ? 'self' : ''} ${p.eliminated ? 'out' : p.streak >= 3 ? 'hot' : ''} ${hud.scoutingId === p.id ? 'viewing' : ''}`}
              >
                {notice ? (
                  <span className="pl-notice">
                    {notice.champId ? <ChampionPortrait champId={notice.champId} /> : <Flame />}
                    {notice.unlock && <span className="pl-unlock"><Flame /><LockOpen /></span>}
                    <span><small>{p.name}</small>{notice.champId ? CHAMPIONS[notice.champId]?.name : '연승'}<i>{notice.unlock ? '해금!' : notice.champId ? '★'.repeat(notice.star ?? 1) : `${notice.wins}승!`}</i></span>
                  </span>
                ) : !p.isHuman && <span className="pl-name">{p.name}</span>}
                <span className="pl-tag">
                  <b className="pl-hp">{p.eliminated ? 0 : p.hp}</b>
                  {mark && <i className={`pl-mark ${mark}`}>{mark === 'maybe' ? <Swords size="0.850em" /> : mark === 'busy' ? '•••' : mark === 'won' ? '✓' : '✕'}</i>}
                </span>
                <Avatar p={p} hpClass={p.isHuman ? 'self' : 'foe'} />
              </button>
            );
          })}
          {hud.scoutingId && (
            <button type="button" onClick={() => onScout(null)} className="tip-button pl-home">내 전장으로 (Space)</button>
          )}
        </div>
      ) : (
        <div className={`meter ${wide ? 'wide' : ''}`}>
          <button type="button" className="meter-grip" aria-expanded={wide} aria-label="상대 전투 기록" title="상대 전투 기록" onClick={() => setWide((v) => !v)}>
            {wide ? <ChevronRight size="1.200em" /> : <ChevronLeft size="1.200em" />}
          </button>
          {wide && side('enemy')}
          {side('player')}
          <div className="meter-tabs">
            {METERS.map(([id, label, d]) => (
              <button key={id} type="button" aria-pressed={meter === id} title={label} aria-label={label} onClick={() => setMeter(id)}>
                <svg viewBox="0 0 18 18" aria-hidden><path d={d} fill={id === 'healed' ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth={id === 'healed' ? 1.500 : 0.500} /></svg>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Unlock conditions and the item recipes, behind the scroll button. */
function HudBook({ hud, onClose }: { hud: GameHudSnapshot; onClose: () => void }) {
  const [tab, setTab] = useState<'unlock' | 'items'>('unlock');
  return (
    <div className="planner-back" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="planner book" data-testid={tab === 'items' ? 'recipe-book' : 'unlock-quest-tracker'}>
        <header>
          <h2>
            <button type="button" aria-pressed={tab === 'unlock'} onClick={() => setTab('unlock')}>챔피언 해금</button>
            <button type="button" aria-pressed={tab === 'items'} onClick={() => setTab('items')} data-testid="recipe-book-btn">아이템 조합</button>
          </h2>
          <button type="button" onClick={onClose} aria-label="닫기"><X size="1.300em" /></button>
        </header>
        <div className="book-body">
          {tab === 'unlock'
            ? hud.unlockQuests.map((q) => (
                <div key={q.champId} className={`book-row ${q.done ? 'done' : ''}`}>
                  <span className="book-face"><ChampionPortrait champId={q.champId} /></span>
                  <span><b>{q.name}</b>{q.condition}</span>
                  <em>{q.done ? '해금됨' : q.progress}</em>
                </div>
              ))
            : COMPLETED_ITEM_IDS.filter((id) => ITEMS[id]?.recipe && !ITEMS[id].isEmblem).map((id) => {
                const it = ITEMS[id];
                return (
                  <div key={id} className="book-row" title={it.desc}>
                    <img src={it.iconUrl} alt="" referrerPolicy="no-referrer" />
                    <span><b>{it.name}</b></span>
                    <img src={ITEMS[it.recipe![0]]?.iconUrl} alt={ITEMS[it.recipe![0]]?.name} referrerPolicy="no-referrer" />
                    <i>+</i>
                    <img src={ITEMS[it.recipe![1]]?.iconUrl} alt={ITEMS[it.recipe![1]]?.name} referrerPolicy="no-referrer" />
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
}

const RACK_ROWS = 10;
const TRAIT_ROWS = 9;
type Tip = { kind: 'trait' | 'quest' | 'item' | 'recipe' | 'augment'; id: string; x: number; y: number };

export function GameHud(props: GameHudProps) {
  const { hud, onDragEquipItem, getUnitAtScreenPoint, onItemDragHover, onSelectItem } = props;
  const [drag, setDrag] = useState<{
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
  const dragRef = useRef(drag);
  dragRef.current = drag;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [allTraits, setAllTraits] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const [flash, setFlash] = useState<string[]>([]);
  const tiers = useRef<Record<string, number>>({});

  // A trait that reaches a new tier flares up in the list.
  useEffect(() => {
    // While scouting, activeTraits belongs to the opponent: keep our own tiers and stay quiet.
    if (hud.scoutingId) return;
    const before = tiers.current;
    tiers.current = Object.fromEntries(hud.activeTraits.map((t) => [t.id, t.tier]));
    const up = hud.activeTraits.filter((t) => t.tier > (before[t.id] ?? 0)).map((t) => t.id);
    if (up.length === 0) return;
    setFlash(up);
    const timer = window.setTimeout(() => setFlash([]), 1200);
    return () => window.clearTimeout(timer);
  }, [hud.activeTraits, hud.scoutingId]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const moved = cur.moved || Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY) >= 4;
      const hoverUid = moved ? getUnitAtScreenPoint(e.clientX, e.clientY - cur.lift) : null;
      if (moved) e.preventDefault();
      // Move the ghost directly; React state only changes with the hover target, so a drag never re-renders the HUD per event.
      if (ghostRef.current) {
        ghostRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY - cur.lift}px, 0) translate(-50%, -50%)`;
      }
      if (hoverUid !== cur.hoverUid) onItemDragHover(hoverUid);
      if (moved !== cur.moved || hoverUid !== cur.hoverUid) {
        const next = { ...cur, x: e.clientX, y: e.clientY, moved, hoverUid };
        dragRef.current = next;
        setDrag(next);
      }
    };
    const finish = (e: PointerEvent, cancelled: boolean) => {
      const cur = dragRef.current;
      onItemDragHover(null);
      setDrag(null);
      if (!cur || cancelled) return;
      if (cur.moved) {
        // Fall back to the last hovered unit when pointerup lands a few pixels off.
        const target = getUnitAtScreenPoint(e.clientX, e.clientY - cur.lift) ?? cur.hoverUid;
        if (target) onDragEquipItem(cur.index, target);
      } else {
        onSelectItem(hudRef.current.selectedItemIndex === cur.index ? null : cur.index);
      }
    };
    const onUp = (e: PointerEvent) => finish(e, false);
    const onCancel = (e: PointerEvent) => finish(e, true);
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [drag !== null, getUnitAtScreenPoint, onDragEquipItem, onItemDragHover, onSelectItem]);

  // Identical consumables share a slot; the raw bench indices are kept.
  const slots = useMemo(() => {
    const out: Array<{ itemId: ItemId; indices: number[] }> = [];
    hud.itemBench.forEach((itemId, i) => {
      const same = ITEMS[itemId]?.isConsumable && out.find((s) => s.itemId === itemId);
      if (same) same.indices.push(i);
      else out.push({ itemId, indices: [i] });
    });
    return out;
  }, [hud.itemBench]);
  const columns = Math.max(1, Math.ceil(slots.length / RACK_ROWS));
  const picked = hud.selectedItemIndex !== null ? hud.itemBench[hud.selectedItemIndex] ?? null : null;

  const tipOn = (kind: Tip['kind'], id: string) => ({
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse') return;
      window.clearTimeout(closeTimer.current);
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ kind, id, x: r.right + 6, y: r.top });
    },
    onPointerLeave: () => {
      window.clearTimeout(closeTimer.current);
      // Long enough to move onto the tooltip and press its button.
      closeTimer.current = window.setTimeout(() => setTip(null), 140);
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      setTip((t) => (t?.id === id && !matchMedia('(hover: hover)').matches ? null : { kind, id, x: r.right + 6, y: r.top }));
    },
  });

  // What dropping the item here would make.
  const self = hud.players.find((p) => p.isHuman);
  const over = drag?.moved ? [...(self?.boardUnits ?? []), ...hud.benchUnits].find((u) => u.uid === drag.hoverUid) : undefined;
  const crafted = over && drag ? over.items.map((it) => combineItems(it, drag.itemId)).find((id) => id && ITEMS[id]) : undefined;

  const traitRows = allTraits ? hud.activeTraits : hud.activeTraits.slice(0, TRAIT_ROWS);
  const hidden = hud.activeTraits.length - TRAIT_ROWS;
  const quest = tip?.kind === 'quest' ? hud.quests.find((q) => q.id === tip.id) : undefined;
  const augment = tip?.kind === 'augment' ? [...hud.augments, ...hud.enemyAugments].find((a) => a.id === tip.id) : undefined;

  return (
    <div className={`game-hud phase-${hud.phase}`}>
      <StageBar hud={hud} />
      <Banner hud={hud} />

      <div className="hud-menu">
        <button type="button" onClick={props.onOpenPlanner} aria-label="팀 플래너" title="팀 플래너"><Helmet /></button>
        <button type="button" onClick={() => setBookOpen(true)} aria-label="해금 조건과 아이템 조합" title="해금 조건과 아이템 조합" data-testid="book-btn"><ScrollText size="1.500em" /></button>
        <button type="button" tabIndex={-1} onClick={(e) => { e.currentTarget.blur(); props.onPause(); }} aria-label="설정" title="설정"><Settings size="1.500em" /></button>
      </div>

      {hud.phase !== 'carousel' && ([['', hud.augments], ['foe', hud.enemyAugments]] as const).map(([side, list]) => list.length > 0 && (
        <div key={side} className={`aug-chip ${side}`} data-testid={side ? 'enemy-augment-chip' : 'augment-chip'}>
          {list.map((a) => (
            <span key={a.id} {...tipOn('augment', a.id)}>{a.iconUrl ? <img src={a.iconUrl} alt={a.name} referrerPolicy="no-referrer" /> : '✦'}</span>
          ))}
        </div>
      ))}

      <div className="left-rail">
        <div className="rack" style={{ '--cols': columns } as React.CSSProperties}>
          {Array.from({ length: columns * RACK_ROWS }, (_, i) => {
            const slot = slots[i];
            const def = slot && ITEMS[slot.itemId];
            const selected = Boolean(slot && hud.selectedItemIndex !== null && slot.indices.includes(hud.selectedItemIndex));
            const fits = Boolean(def?.isComponent && picked && !selected && combineItems(picked, slot.itemId));
            const dragging = Boolean(drag?.moved && slot?.indices.includes(drag.index));
            return (
              <button
                key={i}
                type="button"
                data-testid={`item-slot-${i}`}
                data-item-id={slot?.itemId ?? ''}
                disabled={!def}
                className={`${selected ? 'selected' : ''} ${fits ? 'fits' : ''} ${dragging ? 'dragging' : ''}`}
                aria-label={def?.name ?? '빈 칸'}
                {...(def ? tipOn('item', def.id) : {})}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (def) setTip((t) => (t ? { ...t, kind: 'recipe' } : t));
                }}
                onPointerDown={(e) => {
                  if (!def || e.button !== 0) return;
                  e.preventDefault();
                  setDrag({
                    index: slot.indices[0],
                    itemId: slot.itemId,
                    startX: e.clientX,
                    startY: e.clientY,
                    x: e.clientX,
                    y: e.clientY,
                    lift: e.pointerType === 'touch' ? 46 : 0,
                    moved: false,
                    hoverUid: null,
                  });
                }}
              >
                {def && (def.iconUrl ? <img src={def.iconUrl} alt="" draggable={false} referrerPolicy="no-referrer" /> : def.name.slice(0, 2))}
                {slot && slot.indices.length > 1 && <em>{slot.indices.length}</em>}
              </button>
            );
          })}
        </div>

        <div className={`traits ${allTraits ? 'all' : ''}`} data-testid="trait-list">
          {traitRows.map((t) => {
            const q = hud.quests.find((x) => x.traitName === t.name || x.traitName === t.id);
            const next = t.breakpoints.find((b) => b > t.count) ?? t.breakpoints[t.breakpoints.length - 1];
            return (
              <div key={t.id} className={`trait tier-${Math.min(4, t.tier)} ${flash.includes(t.id) ? 'flash' : ''}`}>
                <button type="button" data-testid={`trait-row-${t.id}`} {...tipOn('trait', t.id)}>
                  <span className="trait-hex">{t.iconUrl && <img src={t.iconUrl} alt="" referrerPolicy="no-referrer" />}</span>
                  {t.tier > 0 && <b>{t.count}</b>}
                  <span className="trait-text">
                    {t.name}
                    <small>
                      {t.tier > 0 && t.breakpoints.length > 1
                        ? t.breakpoints.map((b, i) => <i key={b} className={i === t.activeIndex ? 'on' : ''}>{i > 0 && ' › '}{b}{t.isStarCount ? '★' : ''}</i>)
                        : `${t.count} / ${next}${t.isStarCount ? '★' : ''}`}
                    </small>
                  </span>
                </button>
                {q && <button type="button" className={`trait-quest ${q.done ? 'done' : ''}`} aria-label={`${q.traitName} 프리즘 퀘스트`} data-testid="quest-tracker" {...tipOn('quest', q.id)}><i /></button>}
              </div>
            );
          })}
          {hidden > 0 && (
            <button type="button" className="trait-more" onClick={() => setAllTraits((v) => !v)} aria-expanded={allTraits} aria-label="시너지 더 보기">
              {allTraits ? <ChevronUp size="1em" /> : `${hidden}+`}
            </button>
          )}
        </div>
      </div>

      {hud.record?.offer && (
        <div className="choose-panel two">
          <header><b>하나 선택</b></header>
          <div>
            <button type="button" data-testid="bling-cash" onClick={() => props.onBlingOffer(true)}><b>블링을 전리품으로 변환</b><small>블링 {hud.record.bling}</small></button>
            <button type="button" data-testid="bling-keep" onClick={() => props.onBlingOffer(false)}><b>계속 올라가기</b><small>{hud.record.nextTier ? `다음 보상 ${hud.record.nextTier}` : ''}</small></button>
          </div>
        </div>
      )}

      {hud.selectedUnit && (
        <UnitPanel key={hud.selectedUnit.uid} hud={hud} su={hud.selectedUnit} onClose={props.onCloseSelected} onSell={props.onSellSelected} onEquip={props.onEquipOnSelected} />
      )}
      <PlayersRail hud={hud} onScout={props.onScoutPlayer} />

      {drag?.moved && ITEMS[drag.itemId] && (
        <div ref={ghostRef} className="drag-ghost" style={{ transform: `translate3d(${drag.x}px, ${drag.y - drag.lift}px, 0) translate(-50%, -50%)` }}>
          <span className={crafted ? 'ready' : ''}>
            <img src={ITEMS[crafted ?? drag.itemId].iconUrl} alt={ITEMS[crafted ?? drag.itemId].name} referrerPolicy="no-referrer" />
          </span>
          {over && (
            <small>
              {drag.itemId === MAGNETIC_REMOVER_ID
                ? over.items.length ? `${CHAMPIONS[over.champId]?.name} 아이템 제거` : '제거할 아이템 없음'
                : crafted ? ITEMS[crafted].name : over.items.length >= 3 ? '아이템 칸이 가득 찼습니다' : ITEMS[drag.itemId].name}
            </small>
          )}
        </div>
      )}

      {hud.toast && <div className="hud-toast" role="status">{hud.toast}</div>}

      {tip && !drag?.moved && createPortal(
        <div
          className="unit-tip hud-tip"
          data-testid={tip.kind === 'trait' ? 'trait-info-popup' : `${tip.kind}-tip`}
          style={{ left: tip.x, top: `clamp(8px, ${tip.y - 40}px, max(8px, 100dvh - 34em))` }}
          onPointerEnter={() => window.clearTimeout(closeTimer.current)}
          onPointerLeave={() => setTip(null)}
        >
          {tip.kind === 'trait' && TRAITS[tip.id] && <TraitTip id={tip.id} hud={hud} onFlipRecord={props.onFlipRecord} />}
          {tip.kind === 'item' && <ItemTip id={tip.id} bench={hud.itemBench} holders={hud.itemHolders[tip.id]} brief />}
          {tip.kind === 'recipe' && <ItemTip id={tip.id} bench={hud.itemBench} />}
          {augment && (
            <>
              <div className="tip-head">{augment.iconUrl && <img src={augment.iconUrl} alt="" referrerPolicy="no-referrer" className="tip-trait" />}<span>{augment.name}</span></div>
              <div className="tip-body"><p>{augment.desc}</p></div>
            </>
          )}
          {quest && (
            <>
              <div className="tip-head"><span>{quest.traitName} 프리즘 퀘스트</span></div>
              <div className="tip-body">
                {!quest.parts && <p>{quest.desc}</p>}
                {quest.parts && <p>(7) HEARTSTEEL 활성화 시 (HEARTSTEEL 멤버만 진척도 부여):</p>}
                {(quest.parts ?? [{ label: quest.done ? '완료' : quest.unit, now: quest.progress, goal: quest.goal }]).map((p) => (
                  <div key={p.label} className="quest-part">
                    {p.label}
                    <span><i style={{ width: `${Math.min(100, (p.now / Math.max(1, p.goal)) * 100)}%` }} /></span>
                    <em>{p.now.toLocaleString()}/{p.goal.toLocaleString()}</em>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>,
        document.body,
      )}
      {bookOpen && createPortal(<HudBook hud={hud} onClose={() => setBookOpen(false)} />, document.body)}
    </div>
  );
}

