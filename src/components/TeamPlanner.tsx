import { useMemo, useState } from 'react';
import { ChevronRight, Download, Pencil, SlidersHorizontal, Undo2, X } from 'lucide-react';
import { CHAMPIONS, TIER_COLORS, TRAITS } from '../game/data';
import { computeActiveTraits } from '../game/rules';
import { PLAN_SIZE, setPlanIds, togglePlanMarks, undoPlan, useTeamPlan } from '../game/teamPlan';
import type { GameHudSnapshot, OwnedUnit } from '../game/types';
import { ChampionPortrait } from './ChampionPortrait';
import { Helmet } from './ShopDock';
import { LockBadge, StatIcon } from './UnitPanel';

const TraitIcon = ({ id }: { id: string }) =>
  TRAITS[id]?.iconUrl ? <img src={TRAITS[id].iconUrl} alt={TRAITS[id].name} title={TRAITS[id].name} referrerPolicy="no-referrer" /> : null;

/** Full-screen team planner, laid out as in the live client. */
export function TeamPlanner({ hud, onClose }: { hud: GameHudSnapshot; onClose: () => void }) {
  const plan = useTeamPlan();
  const [filter, setFilter] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const locks = useMemo(() => new Map(hud.unlockQuests.map((q) => [q.champId, q.done])), [hud.unlockQuests]);
  const all = useMemo(() => Object.values(CHAMPIONS).filter((c) => !c.isPvE && c.cost >= 1 && c.traits.length > 0), []);
  const costs = [...new Set(all.map((c) => c.cost))].sort((a, b) => a - b);
  const traits = computeActiveTraits(
    plan.ids.map((champId, i) => ({ uid: `plan_${i}`, champId, star: 1, items: [], location: 'board', col: 0, row: 4, benchIndex: -1 }) as unknown as OwnedUnit),
  );
  const toggle = (id: string) => setPlanIds(plan.ids.includes(id) ? plan.ids.filter((x) => x !== id) : [...plan.ids, id]);
  const own = hud.players.find((p) => p.isHuman)?.boardUnits ?? [];

  return (
    <div className="planner-back" data-testid="team-planner" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="planner">
        <header>
          <h2>팀 플래너</h2>
          <button type="button" onClick={onClose} aria-label="팀 플래너 닫기"><X size="1.3em" /></button>
        </header>
        <div className="planner-body">
          <section className="planner-list">
            <div className="planner-tools">
              <button type="button" className="planner-btn" aria-expanded={filterOpen} onClick={() => setFilterOpen((v) => !v)}>
                <SlidersHorizontal size="1em" />{filter ? TRAITS[filter]?.name : '필터'}<ChevronRight size="1em" />
              </button>
              <button type="button" className={`planner-switch ${openOnly ? 'on' : ''}`} aria-pressed={openOnly} title="해금된 챔피언만 보기" onClick={() => setOpenOnly((v) => !v)}>
                <i><LockBadge open /></i>
              </button>
            </div>
            {filterOpen && (
              <div className="planner-filter">
                <button type="button" className={filter ? '' : 'on'} onClick={() => { setFilter(null); setFilterOpen(false); }}>전체</button>
                {Object.values(TRAITS).filter((t) => all.some((c) => c.traits.includes(t.id))).map((t) => (
                  <button key={t.id} type="button" className={filter === t.id ? 'on' : ''} onClick={() => { setFilter(t.id); setFilterOpen(false); }}>
                    <TraitIcon id={t.id} />{t.name}
                  </button>
                ))}
              </div>
            )}
            <div className="planner-scroll">
              {costs.map((cost) => {
                const row = all
                  .filter((c) => c.cost === cost && (!filter || c.traits.includes(filter)) && (!openOnly || locks.get(c.id) !== false))
                  .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
                return row.length > 0 && (
                  <div key={cost}>
                    <h3><StatIcon id="GOLD" />{cost}</h3>
                    <div className="planner-grid">
                      {row.map((c) => (
                        <button key={c.id} type="button" className={plan.ids.includes(c.id) ? 'picked' : ''} onClick={() => toggle(c.id)} style={{ borderColor: TIER_COLORS[cost] }} aria-pressed={plan.ids.includes(c.id)}>
                          <ChampionPortrait champId={c.id} />
                          {locks.has(c.id) && <LockBadge open={locks.get(c.id)!} />}
                          <span className="planner-icons">{c.traits.map((t) => <TraitIcon key={t} id={t} />)}</span>
                          <b>{c.name}</b>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="planner-traits">
            {Array.from({ length: Math.max(9, traits.length) }, (_, i) => {
              const t = traits[i];
              const next = t && (t.breakpoints.find((b) => b > t.count) ?? t.breakpoints[t.breakpoints.length - 1]);
              return (
                <div key={i} className={`tier-${t?.tier ?? 0}`} title={t?.name}>
                  <span className="trait-hex">{t && <TraitIcon id={t.id} />}</span>
                  {t && <em>{t.count}/{next}</em>}
                </div>
              );
            })}
          </section>
          <section className="planner-team">
            <div className="planner-tools">
              <h3><Pencil size="1em" />새 팀 ({plan.ids.length})</h3>
              <button type="button" className={`planner-switch ${plan.marks ? 'on' : ''}`} aria-pressed={plan.marks} title="상점에서 계획한 챔피언 표시" onClick={togglePlanMarks}>
                <i><Helmet /></i>
              </button>
            </div>
            <div className="planner-slots">
              {Array.from({ length: PLAN_SIZE }, (_, i) => {
                const c = CHAMPIONS[plan.ids[i]];
                return c ? (
                  <button key={c.id} type="button" onClick={() => toggle(c.id)} title={`${c.name} 빼기`} style={{ borderColor: TIER_COLORS[c.cost] }}>
                    <ChampionPortrait champId={c.id} />
                    <span className="planner-icons side">{c.traits.map((t) => <TraitIcon key={t} id={t} />)}</span>
                    <b style={{ background: `${TIER_COLORS[c.cost]}99` }}>{c.name}</b>
                  </button>
                ) : (
                  <span key={i}><Helmet /></span>
                );
              })}
            </div>
            <footer>
              <button type="button" className="planner-btn" onClick={() => setPlanIds([])}><X size="1em" />초기화</button>
              <button type="button" className="planner-btn" onClick={() => setPlanIds(own.map((u) => u.champId).filter((id) => all.some((c) => c.id === id)))}><Download size="1em" />스냅샷</button>
              <button type="button" className="planner-btn" onClick={undoPlan}><Undo2 size="1em" />실행 취소</button>
            </footer>
          </section>
        </div>
      </div>
    </div>
  );
}
