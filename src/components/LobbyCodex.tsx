import { useMemo, useState } from 'react';
import { Search, Sparkles, Shield, Swords, Zap, Heart } from 'lucide-react';
import { CHAMPIONS, ROLE_LABEL, ROLE_RULE, TIER_COLORS, TRAITS } from '../game/data';
import { ChampionDef } from '../game/types';

const COST_FILTERS = [0, 1, 2, 3, 4, 5, 7] as const;

export function ChampionCodex() {
  const [costFilter, setCostFilter] = useState<number>(0);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('DA_19_Ahri');

  const allChamps = useMemo(
    () =>
      Object.values(CHAMPIONS)
        .filter((c) => !c.isPvE)
        .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'ko')),
    [],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allChamps.filter((c) => {
      if (costFilter > 0 && c.cost !== costFilter) return false;
      if (!q) return true;
      const traitText = c.traits
        .map((tid) => TRAITS[tid]?.name ?? tid)
        .join(' ')
        .toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.spellName.toLowerCase().includes(q) ||
        traitText.includes(q)
      );
    });
  }, [allChamps, costFilter, query]);

  const selected: ChampionDef | undefined =
    CHAMPIONS[selectedId] ?? filtered[0] ?? allChamps[0];

  return (
    <div
      data-testid="lobby-codex"
      className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-3 sm:gap-4 min-h-[420px]"
    >
      {/* Left: Filter + Grid */}
      <div className="tft-lobby-card p-3 sm:p-4 flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            {COST_FILTERS.map((cost) => {
              const active = costFilter === cost;
              const col = cost === 0 ? '#c8aa6e' : TIER_COLORS[cost] ?? '#c8aa6e';
              return (
                <button
                  key={cost}
                  type="button"
                  onClick={() => setCostFilter(cost)}
                  className="px-2 py-1 text-[10px] sm:text-[11px] font-bold border transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? col : '#2c3e54',
                    background: active ? `${col}26` : '#0a1320',
                    color: active ? '#fff4d6' : '#9eb0c2',
                  }}
                >
                  {cost === 0 ? `전체 (${allChamps.length})` : `${cost}코스트`}
                </button>
              );
            })}
          </div>
          <div className="relative ml-auto w-full sm:w-52">
            <Search className="w-3.5 h-3.5 text-[#7c92a8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="챔피언 · 특성 · 스킬 검색"
              className="tft-auth-input pl-8 pr-2.5 py-1.5 text-[11px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-1.5 max-h-[360px] overflow-y-auto pr-1">
          {filtered.map((ch) => {
            const borderCol = TIER_COLORS[ch.cost] ?? '#7b8a94';
            const isSel = selected?.id === ch.id;
            const img = ch.shopSplashUrl ?? ch.portraitUrl;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedId(ch.id)}
                title={`${ch.name} (${ch.cost}코스트)`}
                className="group relative aspect-square overflow-hidden bg-[#0a1320] cursor-pointer transition-transform active:scale-95"
                style={{
                  border: isSel ? `2px solid #ffd452` : `1px solid ${borderCol}aa`,
                  boxShadow: isSel ? `0 0 12px ${borderCol}88` : undefined,
                }}
              >
                {img && (
                  <img
                    src={img}
                    alt={ch.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform"
                  />
                )}
                <span
                  className="absolute top-0.5 right-0.5 px-1 text-[8px] font-num font-bold leading-tight bg-black/75"
                  style={{ color: borderCol }}
                >
                  {ch.cost}
                </span>
                <div className="absolute inset-x-0 bottom-0 px-0.5 py-[1px] bg-black/80 text-[8px] sm:text-[9px] font-bold text-[#f4ebd8] truncate text-center">
                  {ch.name}
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center text-xs text-[#7c92a8]">
              조건에 맞는 챔피언이 없습니다.
            </div>
          )}
        </div>
      </div>

      {/* Right: Selected Champion Detail */}
      {selected && (
        <aside className="tft-lobby-card overflow-hidden flex flex-col">
          <div className="relative h-36 sm:h-40 bg-[#08121e]">
            {(selected.shopSplashUrl ?? selected.portraitUrl) && (
              <img
                src={selected.shopSplashUrl ?? selected.portraitUrl}
                alt={selected.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top opacity-85"
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(180deg, rgba(6,12,20,0.12) 0%, rgba(8,14,24,0.96) 100%)',
              }}
            />
            <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-base font-bold text-[#fff3da] truncate">{selected.name}</div>
                <div className="flex flex-wrap gap-1 mt-1">
                  {selected.traits.map((tid) => {
                    const tr = TRAITS[tid];
                    return (
                      <span
                        key={tid}
                        className="px-1.5 py-0.5 bg-black/65 border border-[#c8aa6e]/40 text-[9px] font-bold text-[#e6d5a8]"
                      >
                        {tr?.name ?? tid}
                      </span>
                    );
                  })}
                </div>
              </div>
              <span
                className="shrink-0 px-2 py-0.5 text-[11px] font-num font-bold bg-black/75 border"
                style={{
                  borderColor: TIER_COLORS[selected.cost] ?? '#c8aa6e',
                  color: TIER_COLORS[selected.cost] ?? '#f0d797',
                }}
              >
                {selected.cost}G
              </span>
            </div>
          </div>

          <div className="p-3 flex flex-col gap-2.5 flex-1">
            {selected.role && (
              <div className="text-[10px] text-[#8fa3b7]">
                <b className="text-[#c8aa6e]">{ROLE_LABEL[selected.role]}</b> · {ROLE_RULE[selected.role]}
              </div>
            )}
            <div className="grid grid-cols-4 gap-1 text-center">
              {[
                { icon: Heart, label: '체력', val: selected.hp, col: '#69db7c' },
                { icon: Swords, label: '공격', val: selected.ad, col: '#ffa94d' },
                { icon: Shield, label: '방어', val: selected.armor, col: '#74c0fc' },
                { icon: Zap, label: '마나', val: `${selected.startMana}/${selected.maxMana}`, col: '#4dabf7' },
              ].map((s) => (
                <div key={s.label} className="bg-[#0a1320] border border-[#243548] py-1 px-0.5">
                  <s.icon className="w-3 h-3 mx-auto" style={{ color: s.col }} />
                  <div className="font-num text-[10px] font-bold text-[#f4ebd8] mt-0.5">{s.val}</div>
                  <div className="text-[8px] text-[#7c92a8]">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="p-2.5 bg-[#0a1320] border border-[#c8aa6e]/30 flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#ffd452] shrink-0" />
                <span className="text-xs font-bold text-[#f5dfa8] truncate">{selected.spellName}</span>
              </div>
              <p className="text-[10px] leading-relaxed text-[#bccad8] max-h-28 overflow-y-auto">
                {selected.spellDesc}
              </p>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}

export function TraitGuide() {
  const [query, setQuery] = useState('');

  const traitList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(TRAITS)
      .filter((t) => !q || t.name.toLowerCase().includes(q) || t.shortDesc.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }, [query]);

  const champsByTrait = useMemo(() => {
    const map = new Map<string, ChampionDef[]>();
    for (const c of Object.values(CHAMPIONS)) {
      if (c.isPvE) continue;
      for (const tid of c.traits) {
        const arr = map.get(tid) ?? [];
        arr.push(c);
        map.set(tid, arr);
      }
    }
    return map;
  }, []);

  return (
    <div data-testid="lobby-traits" className="tft-lobby-card p-3 sm:p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-[#f0d797]">
          시즌 19 시너지 가이드 <span className="font-num text-[#8ea3b8]">({traitList.length}종)</span>
        </div>
        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-[#7c92a8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="시너지 이름 · 효과 검색"
            className="tft-auth-input pl-8 pr-2.5 py-1.5 text-[11px]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[390px] overflow-y-auto pr-1">
        {traitList.map((tr) => {
          const members = (champsByTrait.get(tr.id) ?? []).sort((a, b) => a.cost - b.cost);
          return (
            <div
              key={tr.id}
              className="p-2.5 bg-[#0a1320] border border-[#243548] hover:border-[#c8aa6e]/55 flex flex-col gap-1.5 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {tr.iconUrl && (
                    <img
                      src={tr.iconUrl}
                      alt=""
                      className="w-5 h-5 object-contain shrink-0 opacity-90"
                    />
                  )}
                  <span className="text-xs font-bold text-[#f5dfa8] truncate">{tr.name}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {tr.breakpoints.map((bp, i) => (
                    <span
                      key={i}
                      className="px-1 py-0.5 bg-[#121f30] border border-[#354c66] text-[9px] font-num font-bold text-[#c8d6e5]"
                    >
                      {bp}
                    </span>
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-[#9eb0c2] leading-relaxed line-clamp-2">
                {tr.shortDesc}
              </p>
              {members.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  {members.slice(0, 8).map((m) => (
                    <span
                      key={m.id}
                      title={`${m.name} (${m.cost}코스트)`}
                      className="w-6 h-6 overflow-hidden border bg-black/50"
                      style={{ borderColor: TIER_COLORS[m.cost] ?? '#666' }}
                    >
                      {m.portraitUrl && (
                        <img
                          src={m.portraitUrl}
                          alt={m.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      )}
                    </span>
                  ))}
                  {members.length > 8 && (
                    <span className="text-[9px] font-num text-[#7c92a8]">+{members.length - 8}</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
