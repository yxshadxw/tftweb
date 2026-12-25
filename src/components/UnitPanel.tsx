import { useState, type ReactNode } from 'react';
import { Lock, Magnet, Trash2 } from 'lucide-react';
import { CHAMPIONS, ITEMS, MAGNETIC_REMOVER_ID, ROLE_LABEL, ROLE_RULE, TIER_COLORS, TRAITS } from '../game/data';
import { findRow, rowValue, skillRows, type SkillRow, type SkillStats } from '../game/skillNumbers';
import { combineItems } from '../game/rules';
import { SKILL_TEXT } from '../game/skillText';
import type { GameHudSnapshot } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';

type Unit = NonNullable<GameHudSnapshot['selectedUnit']>;
type StatId = 'ATK' | 'AD' | 'AP' | 'AR' | 'MR' | 'AS' | 'CRIT' | 'VAMP' | 'AMP' | 'DUR' | 'HP' | 'MANA' | 'GOLD';

const COLOR: Record<StatId, string> = {
  ATK: '#e0662c', AD: '#e08a3c', AP: '#7a74f0', AR: '#dca54a', MR: '#4fc8ea', AS: '#ecd27c', CRIT: '#e0402f',
  VAMP: '#b3283f', AMP: '#ece6d6', DUR: '#4bb274', HP: '#35b06a', MANA: '#6fc0f5', GOLD: '#d9b25c',
};

/** Small stat glyphs, drawn for this project. */
export function StatIcon({ id, className }: { id: StatId; className?: string }) {
  const c = COLOR[id];
  const shapes: Record<StatId, ReactNode> = {
    ATK: <path d="M3 14l3-5 2-5 2 1-.6 3 2.4-3.4 1.6 1.2-1.6 3 2.4-1.8 1 1.6-2.4 2.8 1.6.4-1 2-4 1.4-2 2.6z" fill={c} />,
    AD: <path d="M3 15l2-4 8-9c1.6 1 1.6 3.4.4 5L7 13.4zM8 15l5.4-6 1.6 1c0 2-1.6 4-3.6 4.600z" fill={c} />,
    AP: <path d="M2.500 15.500c1-3 1.400-6 4-8.600C9 4.400 12.600 4 15.500 2.500c-.4 3.200-.6 6.600-3 9.200-2.200 2.300-6 2-10 3.800zM5 9L3 8l3-3z" fill={c} />,
    AR: <path d="M3 2.500h12v7c0 3-3 5-6 6.500-3-1.500-6-3.500-6-6.500zM5.200 4.700v4.600c0 1.800 1.900 3.100 3.800 4.200 1.900-1.100 3.800-2.400 3.800-4.200V4.700z" fill={c} fillRule="evenodd" />,
    MR: <><circle cx="9" cy="9" r="6.200" fill="none" stroke={c} strokeWidth="1.800" /><circle cx="9" cy="9" r="3" fill={c} /></>,
    AS: <path d="M15.500 2.500L8 11.500l1.600 1.600-1.400 1.400-1.900-1.900-2.300 2.900-1.500-1.500 2.900-2.300-1.900-1.900 1.400-1.400L6.500 10zM2.500 3h5M2 6h3.500" fill={c} stroke={c} strokeWidth="1.300" />,
    CRIT: <path d="M3 2.500l4.500 3L10 2l.6 4.600L16 6l-3.600 3.400L16 15.500l-6-3-2.500 3-.4-4.400L2 10.500l3.800-2.700z" fill={c} />,
    VAMP: <path d="M2.500 3h13v3.500c0 3-1 6-2.200 8.500L11 8.500c-1.300-.8-2.700-.8-4 0L4.700 15C3.500 12.500 2.500 9.500 2.500 6.500z" fill={c} />,
    AMP: <path d="M9 2l2 4.500L10.200 15H7.800L7 6.500zM5.600 6l.8 8L2.500 15.500zM12.400 6l-.8 8 3.900 1.500z" fill={c} />,
    DUR: <path d="M2.500 2.500l3 1h7l3-1-1 3v7l1 3-3-1h-7l-3 1 1-3v-7zM6.200 6.200v5.600h5.600V6.200zM7.800 7.800h2.400v2.400H7.800z" fill={c} fillRule="evenodd" />,
    HP: <path d="M9 15.500C4 12 2 9.500 2 6.500 2 3 7 2 9 5.500 11 2 16 3 16 6.500c0 3-2 5.500-7 9z" fill={c} />,
    MANA: <path d="M11 3.500c2.600 3.300 4 5.200 4 7.500a4 4 0 0 1-8 0c0-2.300 1.400-4.200 4-7.500zM4.500 2v5M2 4.500h5" fill={c} stroke={c} strokeWidth="1.300" />,
    GOLD: <><ellipse cx="9" cy="10.500" rx="7" ry="4.500" fill="#8a6422" /><ellipse cx="9" cy="8" rx="7" ry="4.500" fill={c} /></>,
  };
  return (
    <svg viewBox="0 0 18 18" className={className ?? 'up-ico'} aria-hidden>
      {shapes[id]}
    </svg>
  );
}

const SCALE_ICON: Record<string, StatId> = { AP: 'AP', AD: 'AD', HP: 'HP', AR: 'AR', MR: 'MR', AS: 'AS' };
const NUMBER = /([\d.]+)(%?)\/([\d.]+)%?\/([\d.]+)(%?)(?:\(((?:\{\w+\})+)\))?/g;
const fmt = (v: number, percent: boolean): string => (percent ? `${Math.round(v * 10) / 10}%` : v < 10 && v % 1 ? `${Math.round(v * 100) / 100}` : Math.round(v).toLocaleString());

function scaleIcons(markers: string): ReactNode {
  return [...markers.matchAll(/\{(\w+)\}/g)].map((m) => <StatIcon key={m[1]} id={SCALE_ICON[m[1]] ?? 'AP'} />);
}

/** The skill text with this unit's own numbers, coloured by what they grow with. */
function skillText(champId: string, text: string, star: number, stats: SkillStats): ReactNode[] {
  const out: ReactNode[] = [];
  let from = 0;
  for (const m of text.matchAll(NUMBER)) {
    out.push(text.slice(from, m.index));
    from = m.index! + m[0].length;
    const t = [Number(m[1]), Number(m[3]), Number(m[4])] as const;
    const percent = m[2] === '%' || m[5] === '%';
    if (!m[6]) {
      out.push(<b key={m.index}>{fmt(t[star], percent)}</b>);
      continue;
    }
    const row = findRow(champId, t);
    const first = /\{(\w+)\}/.exec(m[6])![1];
    out.push(
      <b key={m.index} style={{ color: COLOR[SCALE_ICON[first] ?? 'AP'] }}>
        {fmt(row ? rowValue(row, star, stats) : t[star], percent)} ({scaleIcons(m[6])})
      </b>,
    );
  }
  out.push(text.slice(from));
  // Fixed bonuses such as "1%({AP})" keep their icon.
  return out.flatMap((x, i): ReactNode[] =>
    typeof x === 'string' ? x.split(/(\{\w+\})/).map((s, k) => (/^\{\w+\}$/.test(s) ? <StatIcon key={`${i}_${k}`} id={SCALE_ICON[s.slice(1, -1)] ?? 'AP'} /> : s)) : [x],
  );
}

function StatLine({ row, star, stats }: { row: SkillRow; star: number; stats: SkillStats }) {
  const scaled = row.parts.filter((p) => p.scale !== 'FLAT');
  const color = scaled[0] ? COLOR[SCALE_ICON[scaled[0].scale]] : '#f0e9d8';
  return (
    <div className="tip-stat">
      <span>
        {row.label}: <b style={{ color }}>{fmt(rowValue(row, star, stats), row.percent)}</b>
        {scaled.length > 0 && <> ({scaled.map((p) => <StatIcon key={p.scale} id={SCALE_ICON[p.scale]} />)})</>}
      </span>
      <span className="tip-stars">
        [ {row.shown.map((v, i) => <span key={i}>{i > 0 && ' / '}<i className={i === star ? 'on' : ''}>{v.toLocaleString()}{row.shownPercent ? '%' : ''}</i></span>)} ]
      </span>
    </div>
  );
}

export interface SkillTipProps {
  champId: string;
  star: number;
  stats: SkillStats;
  name: string;
  desc: string;
  icon?: string;
  biased?: boolean;
}

export function SkillTip({ champId, star: stars, stats, name, desc, icon, biased }: SkillTipProps) {
  const id = champId.startsWith('Seraphine') ? 'DA_Seraphine19_Indie' : champId;
  const star = Math.max(0, Math.min(2, stars - 1));
  const text = SKILL_TEXT[id];
  return (
    <>
      <div className="tip-head">
        {icon && <img src={icon} alt="" referrerPolicy="no-referrer" className="tip-icon" />}
        <span>{name}</span>
      </div>
      <div className="tip-body">
        {(text?.desc ?? desc).split('\n').filter(Boolean).map((p, i) => (
          <p key={i} className={/업그레이드:/.test(p) && !biased ? 'dim' : ''}>
            {skillText(id, p, star, stats)}
          </p>
        ))}
      </div>
      {skillRows(id).some((r) => r.label) && (
        <div className="tip-foot">
          {skillRows(id).filter((r) => r.label).map((r) => <StatLine key={r.label + r.total} row={r} star={star} stats={stats} />)}
        </div>
      )}
    </>
  );
}

export function TraitTip({ id, hud, onFlipRecord }: { id: string; hud: GameHudSnapshot; onFlipRecord?: () => void }) {
  const def = TRAITS[id];
  if (!def) return null;
  const active = hud.activeTraits.find((t) => t.id === id);
  const locks = new Map(hud.unlockQuests.map((q) => [q.champId, q.done]));
  const champs = Object.values(CHAMPIONS)
    .filter((c) => !c.isPvE && c.traits.includes(id))
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  return (
    <>
      <div className="tip-head">
        {def.iconUrl && <img src={def.iconUrl} alt="" referrerPolicy="no-referrer" className="tip-trait" />}
        <span>{def.name}</span>
      </div>
      <div className="tip-body">
        {def.shortDesc && <p>{def.shortDesc}</p>}
        {def.bonuses.map((b, i) => (
          <div key={i} className={i === (active?.activeIndex ?? -1) ? 'on' : 'dim'}>
            {/^\(/.test(b) ? b : `(${def.breakpoints[i] ?? i + 1}) ${b}`}
          </div>
        ))}
        {id === 'True Damage' && hud.record && (
          <div className="on">
            <p>{hud.record.side}면: {hud.record.side === 'A' ? '승리' : '패배'}</p>
            <p>블링: {hud.record.bling}{hud.record.nextTier ? ` / ${hud.record.nextTier}` : ''}</p>
            <p>보상 전환까지 남은 전투: {hud.record.combatsLeft}</p>
          </div>
        )}
      </div>
      {id === 'True Damage' && hud.record && onFlipRecord && (
        <button type="button" data-testid="record-flip" className="tip-button" disabled={hud.phase !== 'planning'} onClick={onFlipRecord}>
          {hud.record.side === 'A' ? 'B' : 'A'}면으로 뒤집기
        </button>
      )}
      <div className="tip-champs">
        {champs.map((c) => (
          <span key={c.id} title={c.name} data-testid={`trait-champ-${c.id}`} className={hud.ownedCounts[c.id] ? '' : 'missing'} style={{ borderColor: TIER_COLORS[c.cost] }}>
            <ChampionPortrait champId={c.id} />
            {locks.has(c.id) && <LockBadge open={locks.get(c.id)!} />}
          </span>
        ))}
      </div>
    </>
  );
}

/** Round padlock on champions that have to be unlocked first. */
export function LockBadge({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="lock-badge" aria-label={open ? '해금됨' : '잠김'}>
      <circle cx="10" cy="10" r="9" fill="#0b1114" stroke="#cfd6d4" strokeWidth="1.400" />
      <path d={open ? 'M7 9V6.500a2.600 2.600 0 0 1 5-1' : 'M7.200 9V7a2.800 2.800 0 0 1 5.600 0v2'} fill="none" stroke="#e9ecea" strokeWidth="1.500" />
      <rect x="6" y="9" width="8" height="5.600" rx="0.800" fill="#e9ecea" />
    </svg>
  );
}

/** Item name, stats, text and recipe; a component also lists what it builds into. */
/** The live recipe list always runs in this order. */
const RECIPE_ORDER = ['NeedlesslyLargeRod', 'RecurveBow', 'BFSword', 'SparringGloves', 'TearOfTheGoddess', 'GiantsBelt', 'ChainVest', 'NegatronCloak', 'Spatula', 'FryingPan'];

/** `brief` leaves the recipes to a right click, as on the live item bench. */
export function ItemTip({ id, bench, brief, holders }: { id: string; bench?: string[]; brief?: boolean; holders?: string[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const it = ITEMS[id];
  if (!it) return null;
  const builds = it.isComponent
    ? RECIPE_ORDER.flatMap((part) => {
        const made = combineItems(id, `DA_Component_${part}`);
        return made ? [made] : [];
      })
    : [];
  const img = (item: string) => (
    <span title={ITEMS[item]?.name}>{ITEMS[item]?.iconUrl && <img src={ITEMS[item].iconUrl} alt="" referrerPolicy="no-referrer" />}</span>
  );
  return (
    <>
      <div className="tip-head item-head">
        {it.iconUrl && <img src={it.iconUrl} alt="" referrerPolicy="no-referrer" className="tip-icon" />}
        <span>
          {it.name}
          {it.shortStat && <small>{it.shortStat.split(' / ')[0]}</small>}
        </span>
      </div>
      {it.desc && it.desc !== it.shortStat && <div className="tip-body"><p>{it.desc}</p></div>}
      {it.recipe && (
        <div className="tip-champs tip-recipe">
          {img(it.recipe[0])}<b>+</b>{img(it.recipe[1])}
        </div>
      )}
      {holders && holders.length > 0 && (
        <div className="tip-champs tip-holders">
          {holders.map((c, i) => <span key={i} title={CHAMPIONS[c]?.name}><ChampionPortrait champId={c} /></span>)}
        </div>
      )}
      {brief && builds.length > 0 && <div className="tip-body tip-hint"><p>오른쪽 클릭으로 조합표 확인</p></div>}
      {!brief && builds.length > 0 && (
        <div className="tip-builds" data-testid="selected-item-recipes">
          {builds.map((c) => {
            const [x, y] = ITEMS[c].recipe!;
            const other = x === id ? y : x;
            return (
              <div key={c} onPointerEnter={() => setOpen(c)} onPointerLeave={() => setOpen(null)} className={bench && bench.filter((b) => b === other).length > (other === id ? 1 : 0) ? 'ready' : ''}>
                <b>+</b>{img(other)}<b>›</b>{img(c)}<i>{ITEMS[c].name}</i>
              </div>
            );
          })}
        </div>
      )}
      {open && <div className="unit-tip tip-side"><ItemTip id={open} /></div>}
    </>
  );
}

/** Three hexes with the recommended rows lit. */
function RowHexes({ front }: { front: boolean }) {
  const hex = (x: number, y: number) => `M${x} ${y - 5}l4.300 2.500v5L${x} ${y + 5}l-4.300-2.500v-5z`;
  return (
    <svg viewBox="0 0 34 21" className="up-hexes" aria-hidden>
      {[12, 22].map((x) => <path key={x} d={hex(x, 6)} fill={front ? '#fff' : 'none'} stroke="#e9ecec" />)}
      {[7, 17, 27].map((x) => <path key={x} d={hex(x, 15)} fill={front ? 'none' : '#fff'} stroke="#e9ecec" />)}
    </svg>
  );
}

const ROLE_GLYPH: Record<NonNullable<(typeof CHAMPIONS)[string]['role']>, string> = {
  tank: 'M5 5h10v5c0 3-2.500 4.500-5 5.500-2.500-1-5-2.500-5-5.500z',
  fighter: 'M14.500 5l.5 2-6 6 1 1-1 1-1.500-1.500L6 15l-1-1 1.500-1.500L5 11l1-1 1 1 6-6z',
  reaper: 'M5 6c5-2.500 9 0 10 5-3-3-5-3-7-2l-2 6-1-.5 2-6z',
  carry: 'M15 5l-1.500 5-1.500-1.500L6 14.500 5.500 14l6-6L10 6.500z',
  caster: 'M10 4.500l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z',
  specialist: 'M10 5l5 5-5 5-5-5zM10 8l-2 2 2 2 2-2z',
};
/** Classes are listed under the bands. */
const CLASS_TRAITS = new Set(['비전 마법사', '경호대', '안무가', '콜라보', '앙코르', '프론트맨', '스타 제조기', '전쟁기계', '매니저', '신비로운 악기', '신동', '무법자', '학살자', '신속타격대', '재주꾼']);
const DAMAGE_LABEL = { ad: '공격력 ', ap: '주문력 ', hybrid: '' } as const;

export interface UnitPanelProps {
  hud: GameHudSnapshot;
  su: Unit;
  onClose: () => void;
  onSell: () => void;
  onEquip: () => void;
}

/** Champion details, docked over the player list like in the live game. */
export function UnitPanel({ hud, su, onClose, onSell, onEquip }: UnitPanelProps) {
  const [tip, setTip] = useState<{ kind: 'skill' | 'trait' | 'item' | 'text'; id: string; top: number } | null>(null);
  const def = CHAMPIONS[su.champId];
  const tier = TIER_COLORS[su.cost] ?? '#6e7d8a';
  const curHp = Math.max(0, Math.round(su.inCombat && su.hpNow !== undefined ? su.hpNow : su.hp));
  const maxHp = Math.max(1, Math.round(su.hp));
  const shield = Math.max(0, Math.round(su.shield ?? 0));
  const whole = Math.max(maxHp, curHp + shield);
  const canEdit = !su.inCombat && !su.isEnemy;
  const picked = hud.selectedItemIndex !== null ? hud.itemBench[hud.selectedItemIndex] : undefined;

  const show = (kind: NonNullable<typeof tip>['kind'], id: string) => ({
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      const panel = e.currentTarget.closest('.unit-panel')!.getBoundingClientRect();
      setTip({ kind, id, top: Math.max(0, e.currentTarget.getBoundingClientRect().top - panel.top - 12) });
    },
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') setTip(null);
    },
  });

  const pct = (v: number, base = 0): number => Math.round(v - base);
  const cells: Array<{ id: StatId; text: string; tone: number; tip: string }> = [
    { id: 'ATK', text: `${Math.round(su.ad)}`, tone: su.ad - su.baseAd, tip: `공격력 ${Math.round(su.ad)} (기본 ${su.baseAd})` },
    { id: 'AD', text: `${pct((su.ad / Math.max(1, su.baseAd)) * 100, 100)}%`, tone: su.ad - su.baseAd, tip: '추가 공격력' },
    { id: 'AP', text: `${pct(su.ap, 100)}%`, tone: su.ap - 100, tip: `추가 주문력 (총 ${Math.round(su.ap)})` },
    { id: 'AR', text: `${Math.round(su.armor)}`, tone: su.armor - su.baseArmor, tip: `방어력 ${Math.round(su.armor)} (기본 ${su.baseArmor})` },
    { id: 'MR', text: `${Math.round(su.mr)}`, tone: su.mr - su.baseMr, tip: `마법 저항력 ${Math.round(su.mr)} (기본 ${su.baseMr})` },
    { id: 'AS', text: su.as.toFixed(2), tone: su.as - su.baseAs, tip: `공격 속도 ${su.as.toFixed(2)} (기본 ${su.baseAs.toFixed(2)})` },
    { id: 'CRIT', text: `${su.critChance}%`, tone: su.critChance - su.baseCritChance, tip: `치명타 확률 ${su.critChance}% · 치명타 피해량 ${su.critDamage}%` },
    { id: 'VAMP', text: `${su.lifesteal}%`, tone: su.lifesteal, tip: '모든 피해 흡혈' },
    { id: 'AMP', text: `${su.dmgAmp}%`, tone: su.dmgAmp, tip: '피해 증폭' },
    { id: 'DUR', text: `${su.durability}%`, tone: su.durability, tip: '내구력 (받는 피해 감소)' },
  ];

  return (
    <div className="hud-selected-card pointer-events-auto" data-testid="unit-panel" onPointerLeave={() => setTip(null)}>
      <div className="unit-panel">
        <div className={`up-notch star-${su.star}`}>{'★'.repeat(su.star)}</div>
        <button type="button" onClick={onClose} aria-label="선택 닫기" className="up-close">×</button>
        <div className="up-splash">
          <ChampionPortrait champId={su.champId} variant="splash" className="up-splash-img" />
          <div className="up-traits">
            {[...su.traits].sort((a, b) => Number(CLASS_TRAITS.has(a)) - Number(CLASS_TRAITS.has(b))).map((t) => (
              <span key={t} {...show('trait', t)}>
                {TRAITS[t]?.iconUrl && <img src={TRAITS[t].iconUrl} alt="" referrerPolicy="no-referrer" />}
                {TRAITS[t]?.name ?? t}
              </span>
            ))}
          </div>
        </div>
        <div className="up-name" style={{ background: `linear-gradient(90deg, #101d22 0%, ${tier}55 62%, ${tier}aa 100%)` }}>
          <span className="truncate">{su.name}</span>
          <span className="up-gold" title="판매 가격 (E 또는 상점으로 드래그)" style={{ background: `${tier}66` }}>
            <StatIcon id="GOLD" />
            {su.isEnemy || su.inCombat ? su.cost : su.sellValue}
          </span>
        </div>
        <div className="up-bar up-hp">
          <i className={su.isEnemy ? 'enemy' : ''} style={{ width: `${(curHp / whole) * 100}%` }} />
          {shield > 0 && <i className="shield" style={{ width: `${(shield / whole) * 100}%` }} />}
          <span>{curHp.toLocaleString()}/{maxHp.toLocaleString()}</span>
        </div>
        {su.maxMana > 0 && (
          <div className="up-bar up-mana">
            <i style={{ width: `${Math.min(100, (su.mana / su.maxMana) * 100)}%` }} />
            <span>{Math.round(su.mana)}/{Math.round(su.maxMana)}</span>
            {su.manaRegen > 0 && <em><StatIcon id="MANA" />초당 {Math.round(su.manaRegen * 10) / 10}</em>}
          </div>
        )}
        <div className="up-body">
          <div className="up-row">
            <span className="up-cell" {...show('skill', su.champId)}>
              {su.spellIconUrl && <img src={su.spellIconUrl} alt={su.spellName} referrerPolicy="no-referrer" />}
            </span>
            <span className="up-cell framed" {...show('text', '추천 배치 위치')}>
              <RowHexes front={su.range <= 2} />
              {su.range <= 2 ? '전방' : '후방'}
            </span>
            <span className="up-cell framed" {...show('text', `공격 사거리 ${su.range}칸`)}>
              <svg viewBox="0 0 20 20" className="up-range" aria-hidden>
                <path d="M4 16L15 5M9 4.500h6.500V11M3 9l5-5M9 17l6-6" fill="none" stroke="#e9ecec" strokeWidth="1.500" />
              </svg>
              {su.range}칸
            </span>
          </div>
          <hr />
          <div className="up-row">
            {[0, 1, 2].map((i) => {
              const it = ITEMS[su.items[i]];
              return it ? (
                <span key={i} className="up-cell" {...show('item', it.id)}>
                  {it.iconUrl ? <img src={it.iconUrl} alt={it.name} referrerPolicy="no-referrer" /> : it.name}
                </span>
              ) : (
                <span key={i} className="up-cell empty" />
              );
            })}
          </div>
          {def?.role && (
            <div className="up-role" data-testid="unit-role" {...show('text', ROLE_RULE[def.role])}>
              <svg viewBox="0 0 20 20" className="up-role-ico" aria-hidden>
                <path d="M2 6V2h4M14 2h4v4M18 14v4h-4M6 18H2v-4" fill="none" stroke="currentColor" strokeWidth="1.300" />
                <path d={ROLE_GLYPH[def.role]} fill="currentColor" />
              </svg>
              {DAMAGE_LABEL[def.roleDamage ?? 'hybrid']}{ROLE_LABEL[def.role]}
            </div>
          )}
          <hr />
          <div className="up-extra">
            {su.dynamicStacks.map((s) => (
              <div key={s.label} data-testid="selected-stacks">
                <span>{s.label}</span>
                <b data-testid="stack-value">{s.value}</b>
              </div>
            ))}
            {su.lockedUntil && su.location === 'bench' && (
              <div data-testid="unit-lock-note" className="up-lock">
                <Lock size="1em" /> 시작 조우자 보상 · 스테이지 {su.lockedUntil}부터 배치할 수 있습니다
              </div>
            )}
          </div>
          <hr />
          <div className="up-stats">
            {cells.map((c) => (
              <span key={c.id} title={c.tip} className={c.tone > 0.004 ? 'more' : c.tone < -0.004 ? 'less' : ''}>
                <StatIcon id={c.id} />
                {c.text}
              </span>
            ))}
          </div>
          {canEdit && (
            <div className="up-actions">
              {picked && (
                <button type="button" onClick={onEquip}>
                  {picked === MAGNETIC_REMOVER_ID && <Magnet size="1em" />}
                  {picked === MAGNETIC_REMOVER_ID ? '자석 제거기 사용' : '아이템 장착'}
                </button>
              )}
              <button type="button" className="up-sell" data-testid="selected-sell-btn" onClick={onSell}>
                <Trash2 size="1em" /> 판매 +{su.sellValue}
              </button>
            </div>
          )}
        </div>
      </div>
      {tip && (
        <div className="unit-tip" style={{ '--tip-top': `${tip.top}px` } as React.CSSProperties}>
          {tip.kind === 'skill' ? <SkillTip
              champId={su.champId}
              star={su.star}
              stats={{ ap: su.ap, ad: su.ad / Math.max(1, su.baseAd), maxHp: su.hp, armor: su.armor, mr: su.mr }}
              name={su.spellName}
              desc={su.spellDesc}
              icon={su.spellIconUrl}
              biased={su.biased}
            /> : tip.kind === 'trait' ? <TraitTip id={tip.id} hud={hud} /> : tip.kind === 'item' ? <ItemTip id={tip.id} /> : <div className="tip-body"><p>{tip.id}</p></div>}
        </div>
      )}
    </div>
  );
}
