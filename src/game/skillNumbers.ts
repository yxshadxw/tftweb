import { CHAMPIONS } from './data';
import { SKILL_TEXT } from './skillText';

type Scale = 'AP' | 'AD' | 'HP' | 'AR' | 'MR' | 'FLAT';
type Triple = readonly [number, number, number];

/** What a unit's skill numbers grow with. `ad` is attack damage divided by the star's base attack damage. */
export interface SkillStats {
  ap: number;
  ad: number;
  maxHp: number;
  armor: number;
  mr: number;
}

export interface SkillRow {
  label: string;
  /** One-star total as printed in the skill text. */
  total: number;
  percent: boolean;
  /** Numbers shown in brackets, one per star. */
  shown: Triple;
  shownPercent: boolean;
  /** Health, armor and magic resist parts are shares of that stat; the others are plain numbers. */
  parts: Array<{ scale: Scale; v: Triple }>;
}

const same = (n: number): Triple => [n, n, n];
const num = (s: string): number => Number(s.replace('%', ''));

function parse(champId: string): SkillRow[] {
  const def = CHAMPIONS[champId];
  const rows: SkillRow[] = [];
  let apPart: Triple | null = null;
  for (const raw of SKILL_TEXT[champId]?.stats ?? []) {
    const ap = /피해 \{AP\} \[(.+)\]$/.exec(raw);
    if (ap) {
      apPart = ap[1].split('/').map((x) => num(x.trim())) as unknown as Triple;
      continue;
    }
    const line = /^(.*?):\s*(?:([\d.]+)(%?)\s*(.*?))?\s*\[(.+)\]$/.exec(raw);
    if (!line) continue;
    const shown = line[5].split('/').map((x) => num(x.trim())) as unknown as Triple;
    if (line[2] === undefined) {
      rows.push({ label: line[1], total: shown[0], percent: line[5].includes('%'), shown, shownPercent: line[5].includes('%'), parts: [{ scale: 'FLAT', v: shown }] });
      apPart = null;
      continue;
    }
    const total = Number(line[2]);
    const row: SkillRow = { label: line[1], total, percent: line[3] === '%', shown, shownPercent: line[5].includes('%'), parts: [] };
    const formula = line[4].split('=')[1]?.trim();
    const share = formula ? /^([\d.]+)의/.exec(formula) : null;
    if (share) {
      // "33% of the first number": the parts of that row, scaled.
      const ref = rows.find((r) => r.total === Number(share[1]));
      for (const p of ref?.parts ?? []) row.parts.push({ scale: p.scale, v: p.v.map((x, i) => (x * shown[i]) / 100) as unknown as Triple });
    } else if (formula) {
      for (const piece of formula.split('+')) {
        const m = /([\d.]+)%?\s*(?:\(?\{(\w+)\})?/.exec(piece);
        if (!m) continue;
        const n = Number(m[1]);
        const scale = (m[2] ?? 'FLAT') as Scale;
        if (scale === 'AR' || scale === 'MR') row.parts.push({ scale, v: shown.map((x) => x / 100) as unknown as Triple });
        else if (Math.abs(n - shown[0]) < 0.01) row.parts.push({ scale, v: shown });
        else if (scale === 'HP') row.parts.push({ scale, v: same(Math.round((n / (def?.hpByStar?.[0] ?? def?.hp ?? 1000)) * 1000) / 1000) });
        else if (scale === 'AP' && apPart) row.parts.push({ scale, v: apPart });
        else row.parts.push({ scale, v: same(n) });
      }
    } else {
      const scale = (/\{(\w+)\}/.exec(line[4])?.[1] ?? 'FLAT') as Scale;
      row.parts.push({ scale, v: shown });
    }
    apPart = null;
    rows.push(row);
  }
  // Numbers of the text that have no stat line of their own.
  for (const m of SKILL_TEXT[champId]?.desc.matchAll(/([\d.]+)(%?)\/([\d.]+)%?\/([\d.]+)%?\(((?:\{\w+\})+)\)/g) ?? []) {
    const v = [Number(m[1]), Number(m[3]), Number(m[4])] as const;
    const known = rows.find((r) => r.total === v[0]);
    if (known) {
      // The health share can be larger at three stars (Dr. Mundo): read it back from the printed totals.
      const hp = known.parts.find((p) => p.scale === 'HP');
      const rest = known.parts.find((p) => p.scale !== 'HP');
      if (hp && rest && def?.hpByStar) {
        hp.v = hp.v.map((x, i) => {
          const share = (v[i] - rest.v[i]) / def.hpByStar![i];
          return Math.abs(share - x) > x * 0.2 ? Math.round(share * 1000) / 1000 : x;
        }) as unknown as Triple;
      }
      continue;
    }
    const row: SkillRow = { label: '', total: v[0], percent: m[2] === '%', shown: v, shownPercent: m[2] === '%', parts: [] };
    const scale = /\{(\w+)\}/.exec(m[5])![1] as Scale;
    if (scale === 'HP') row.parts.push({ scale, v: v.map((x, i) => x / (def?.hpByStar?.[i] ?? def?.hp ?? 1000)) as unknown as Triple });
    else if (scale === 'AR') {
      const share = v.map((x) => x / Math.max(1, def.armor + def.mr)) as unknown as Triple;
      row.parts.push({ scale: 'AR', v: share }, { scale: 'MR', v: share });
    } else row.parts.push({ scale, v });
    rows.push(row);
  }
  return rows;
}

const cache = new Map<string, SkillRow[]>();
export function skillRows(champId: string): SkillRow[] {
  const id = champId.startsWith('Seraphine') ? 'DA_Seraphine19_Indie' : champId;
  let rows = cache.get(id);
  if (!rows) cache.set(id, (rows = parse(id)));
  return rows;
}

export function rowValue(row: SkillRow, star: number, s: SkillStats): number {
  const i = Math.max(0, Math.min(2, star));
  return row.parts.reduce((sum, p) => {
    const by = p.scale === 'AP' ? s.ap / 100 : p.scale === 'AD' ? s.ad : p.scale === 'HP' ? s.maxHp : p.scale === 'AR' ? s.armor : p.scale === 'MR' ? s.mr : 1;
    return sum + p.v[i] * by;
  }, 0);
}

/** The stat line behind a "1 / 2 / 3 star" number of the skill text. */
export function findRow(champId: string, t: Triple): SkillRow | undefined {
  const rows = skillRows(champId).filter((r) => r.total === t[0]);
  return rows.find((r) => r.shown[1] === t[1] && r.shown[2] === t[2]) ?? rows[0];
}
