import { useMemo } from 'react';

/** Small seeded generator, so the meadow looks the same every time. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Painted meadow behind the final table: grass, a worn path, blue flowers, and a brazier on old stones. */
export function Meadow() {
  const { tufts, flowers } = useMemo(() => {
    const rnd = seeded(19);
    const tufts = Array.from({ length: 170 }, () => ({ x: rnd() * 1600, y: rnd() * 900, s: 0.7 + rnd() * 1.5, l: rnd() }));
    const flowers: Array<{ x: number; y: number; s: number; a: number; c: string }> = [];
    for (let c = 0; c < 34; c++) {
      const [cx, cy] = [rnd() * 1600, 80 + rnd() * 800];
      for (let i = 0, n = 2 + Math.floor(rnd() * 5); i < n; i++) flowers.push({ x: cx + (rnd() - 0.5) * 110, y: cy + (rnd() - 0.5) * 56, s: 0.55 + rnd() * 0.75, a: rnd() * 72, c: rnd() < 0.5 ? '#5d63e6' : '#7a6cf0' });
    }
    return { tufts, flowers };
  }, []);
  return (
    <svg className="meadow" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <radialGradient id="mdGrass" cx="0.38" cy="0.6" r="0.85">
          <stop offset="0" stopColor="#6fa638" /><stop offset="0.45" stopColor="#3f7f35" /><stop offset="1" stopColor="#123222" />
        </radialGradient>
        <linearGradient id="mdStone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a8abc4" /><stop offset="1" stopColor="#5a5c7c" /></linearGradient>
        <radialGradient id="mdGlow"><stop offset="0" stopColor="#ffb63c" stopOpacity="0.85" /><stop offset="1" stopColor="#ff9a2e" stopOpacity="0" /></radialGradient>
        <filter id="mdSoft"><feGaussianBlur stdDeviation="14" /></filter>
      </defs>
      <rect width="1600" height="900" fill="url(#mdGrass)" />
      <g filter="url(#mdSoft)">
        <path d="M60 760C190 640 420 700 560 760S900 700 1010 610 1330 470 1620 500V590C1380 570 1190 640 1080 720S760 860 540 850 190 800 60 760Z" fill="#a08a45" opacity="0.75" />
        <path d="M0 0H1600V90C1300 150 1100 60 800 110S250 170 0 130Z" fill="#0c2a20" opacity="0.8" />
        <ellipse cx="620" cy="450" rx="430" ry="170" fill="#a9c556" opacity="0.4" />
      </g>
      {tufts.map((t, i) => (
        <path key={i} d="M-9 0Q-8-9-13-15Q-4-10-2-1Q0-13 3-20Q4-9 4-1Q8-9 14-12Q9-5 9 0Z" transform={`translate(${t.x} ${t.y}) scale(${t.s})`} fill={t.l < 0.5 ? '#2a6b30' : '#86b944'} opacity="0.55" />
      ))}
      {flowers.map((f, i) => (
        <g key={i} transform={`translate(${f.x} ${f.y}) scale(${f.s} ${f.s * 0.75}) rotate(${f.a})`}>
          {[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="0" cy="-9" rx="6.500" ry="9" fill={f.c} transform={`rotate(${r})`} />)}
          <circle r="3.600" fill="#ffe08a" />
        </g>
      ))}
      <g stroke="#3a3b58" strokeWidth="3" strokeLinejoin="round">
        <path d="M1130 900L1190 800L1330 720L1500 700L1600 640V900Z" fill="url(#mdStone)" />
        <path d="M1190 800L1330 720L1500 700L1430 780L1260 850Z" fill="#b9bcd2" />
        <path d="M1005 900L1030 812L1100 780L1180 800L1190 900Z" fill="url(#mdStone)" />
        <path d="M1030 812L1100 780L1180 800L1112 836Z" fill="#6a4630" />
        <path d="M1510 0L1530 120L1500 250L1600 280V0Z" fill="url(#mdStone)" opacity="0.8" />
      </g>
      <circle cx="1106" cy="760" r="150" fill="url(#mdGlow)" />
      <path className="meadow-fire" d="M1064 806Q1052 762 1080 736Q1082 754 1092 756Q1086 708 1120 672Q1116 706 1136 726Q1146 716 1144 700Q1168 740 1152 806Q1108 830 1064 806Z" fill="#ff9a1f" />
      <path className="meadow-fire" d="M1082 806Q1078 776 1096 764Q1100 776 1106 774Q1104 746 1120 728Q1122 752 1134 764Q1144 786 1134 808Q1106 820 1082 806Z" fill="#fff08a" />
    </svg>
  );
}
