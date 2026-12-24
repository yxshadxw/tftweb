import { CheckCircle2, Newspaper, Target } from 'lucide-react';

/** Lobby dressing: rank emblem, missions from the account record, patch news and drifting prism shards. */

const PATCH_NOTES: Array<{ tag: string; title: string; text: string }> = [
  { tag: '밸런스', title: '19.2 챔피언 조정', text: '마나통과 스킬 수치를 실제 값에 맞췄습니다.' },
  { tag: '신규', title: '영웅 증강 7종', text: '애니가 티버에 올라타고, 세트가 적을 날려 버립니다.' },
];

export function RankEmblem({ color, size = 30 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
      <path d="M20 2 35 11v18L20 38 5 29V11Z" fill="#0b1522" stroke={color} strokeWidth="2" />
      <path d="M20 8 29 17 20 33 11 17Z" fill={color} opacity="0.85" />
      <path d="M20 8 24 17 20 33 16 17Z" fill="#fff" opacity="0.35" />
      <path d="M2 14 8 18 6 24ZM38 14 32 18 34 24Z" fill={color} opacity="0.7" />
    </svg>
  );
}

export function PrismShards() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className="tft-shard"
          style={{
            left: `${(i * 53) % 100}%`,
            width: `${5 + (i % 4) * 2}px`,
            height: `${9 + (i % 5) * 3}px`,
            animationDuration: `${11 + (i % 7) * 2}s`,
            animationDelay: `${-i * 1.7}s`,
            background: ['#7df7ed', '#d07bff', '#ffd452', '#6ec8ff'][i % 4],
          }}
        />
      ))}
    </div>
  );
}

export function LobbyFooterPanels({ games, wins, top4s }: { games: number; wins: number; top4s: number }) {
  const missions = [
    { label: '게임 3판 완료', have: games, need: 3 },
    { label: 'TOP 4 2회 달성', have: top4s, need: 2 },
    { label: '1위 1회 달성', have: wins, need: 1 },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
      <section className="tft-lobby-card p-3 flex flex-col gap-2" data-testid="lobby-missions">
        <h2 className="flex items-center gap-1.5 text-xs font-bold text-[#f0d797]">
          <Target className="w-3.5 h-3.5" /> 임무
        </h2>
        {missions.map((m) => {
          const done = m.have >= m.need;
          return (
            <div key={m.label} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className={done ? 'text-[#8ff0b4] font-bold' : 'text-[#c8d6e5]'}>{m.label}</span>
                {done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#8ff0b4]" />
                ) : (
                  <span className="font-num text-[#8ea3b8]">
                    {m.have}/{m.need}
                  </span>
                )}
              </div>
              <div className="h-1 bg-[#0a121d] border border-[#243548] overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#1f7f8c] to-[#7df7ed]" style={{ width: `${Math.min(100, (m.have / m.need) * 100)}%` }} />
              </div>
            </div>
          );
        })}
      </section>

      <section className="tft-lobby-card p-3 flex flex-col gap-1.5" data-testid="lobby-news">
        <h2 className="flex items-center gap-1.5 text-xs font-bold text-[#f0d797]">
          <Newspaper className="w-3.5 h-3.5" /> 새 소식
        </h2>
        {PATCH_NOTES.map((n) => (
          <div key={n.title} className="flex gap-2 items-start">
            <span className="mt-0.5 px-1 py-0.5 bg-[#132033] border border-[#48a7c7]/50 text-[8px] font-bold text-[#8fd9f2] shrink-0">{n.tag}</span>
            <div className="min-w-0 leading-tight">
              <div className="text-[11px] font-bold text-[#f4ebd8]">{n.title}</div>
              <div className="text-[9px] text-[#8ea3b8]">{n.text}</div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
