import { SET19_RAW } from './set19Raw';
import { SET19_EXTRA_ITEMS } from './set19ItemsExtra';
import {
  DDRAGON_TFT_AUGMENT_IMAGES,
  DDRAGON_TFT_CHAMPION_IMAGES,
  DDRAGON_TFT_ITEM_IMAGES,
  DDRAGON_TFT_TRAIT_IMAGES,
} from './ddragonTftImages';
import {
  Archetype,
  AugmentDef,
  AugmentEffects,
  AugmentTier,
  CarouselOffer,
  ChampionDef,
  ChampionPalette,
  ChampionRole,
  ItemDef,
  ItemId,
  OpeningEncounterDef,
  RoundScheduleEntry,
  SpellKind,
  TraitDef,
  TraitId,
} from './types';

const PROXIED_HOSTS = [
  'https://cdn.lolchess.gg/',
  'https://raw.communitydragon.org/',
  'https://ddragon.leagueoflegends.com/',
];

export function proxiedImgUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (PROXIED_HOSTS.some((prefix) => url.startsWith(prefix))) {
    return `/api/img?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export const SET_LABEL = `시즌 19 프리즘 투어 · 챔피언 ${SET19_RAW.champions.length}종 · 시너지 ${SET19_RAW.traits.length}종`;
export const TACTICIAN_AVATAR = proxiedImgUrl(
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_penguknight_classic_tier1.png',
)!;
export const TFT_ICON_COMBAT = proxiedImgUrl(
  'https://raw.communitydragon.org/latest/game/assets/ux/tft/stageicons/announce_icon_combat.png',
)!;
export const TFT_ICON_PVE = proxiedImgUrl(
  'https://raw.communitydragon.org/latest/game/assets/ux/tft/stageicons/5yr_roundicon_crab.png',
)!;
export const TFT_ICON_XP = proxiedImgUrl(
  'https://raw.communitydragon.org/latest/game/assets/ux/tft/shopbuttonicons/boost_default.png',
)!;
export const TFT_ICON_REROLL = proxiedImgUrl(
  'https://raw.communitydragon.org/latest/game/assets/ux/tft/shopbuttonicons/reroll_default.png',
)!;
// Real TFT augment choice-card frame (CommunityDragon, Set 11 card frame still used in current client atlases).
export const AUGMENT_CARD_BG_URL = proxiedImgUrl(
  'https://raw.communitydragon.org/latest/game/assets/ux/tft/hextechaugments/tft_set11-aug-choicecard.png',
)!;

const CD_STAGE_ICON_BASE = 'https://raw.communitydragon.org/latest/game/assets/ux/tft/stageicons/';
const roundIconCache = new Map<string, string>();
export function getRoundIconUrl(label: string, type: 'opening' | 'carousel' | 'pve' | 'pvp', augment = false): string {
  const key = `${type}:${label}`;
  const cached = roundIconCache.get(key);
  if (cached) return cached;
  let file = 'announce_icon_combat.png';
  if (type === 'carousel') file = 'draftcurrent.png';
  else if (augment) file = 'augment_current.png';
  else if (type === 'pve') {
    const stage = Number(label.split('-')[0]) || 1;
    file =
      stage === 1
        ? 'minionscurrent.png'
        : stage === 2
          ? 'krugscurrent.png'
          : stage === 3
            ? 'wolvescurrent.png'
            : stage === 4
              ? 'raptorscurrent.png'
              : stage === 5
                ? 'dragoncurrent.png'
                : 'heraldcurrent.png';
  }
  const url = proxiedImgUrl(`${CD_STAGE_ICON_BASE}${file}`)!;
  roundIconCache.set(key, url);
  return url;
}

const DDRAGON_BASE = 'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion';
const DDRAGON_CENTERED_BASE = 'https://ddragon.leagueoflegends.com/cdn/img/champion/centered';
const DDRAGON_MAP: Record<string, string> = {
  DA_AkaliKDA19: 'Akali',
  DA_Akali_TrueDamage19: 'Akali',
  DA_RenataGlasc19: 'Renata',
  DA_Wukong19: 'MonkeyKing',
  DA_Seraphine19_Indie: 'Seraphine',
  SeraphineRisingStar: 'Seraphine',
  SeraphineSuperstar: 'Seraphine',
  DA_19_Ahri: 'Ahri',
  DA_DrMundo19: 'DrMundo',
  DA_MissFortune19: 'MissFortune',
  DA_TwistedFate19: 'TwistedFate',
  DA_KogMaw19: 'KogMaw',
  DA_KSante19: 'KSante',
  DA_LeeSin19: 'LeeSin',
  DA_JarvanIV19: 'JarvanIV',
  DA_AurelionSol19: 'AurelionSol',
  DA_TahmKench19: 'TahmKench',
  DA_KaiSa19: 'KaiSa',
  DA_KhaZix19: 'Khazix',
  DA_ChoGath19: 'Chogath',
  DA_VelKoz19: 'Velkoz',
  DA_RekSai19: 'RekSai',
  DA_BelVeth19: 'Belveth',
  DA_NunuWillump19: 'Nunu',
};
const DDRAGON_UNAVAILABLE = new Set([
  'DA_Alune19',
  'DA_BaronNashor19',
  'DA_Kobuko19',
  'DA_Smeech19',
  'DA_Tibbers19',
]);

function getDDragonChampionKey(apiName: string): string | undefined {
  if (DDRAGON_UNAVAILABLE.has(apiName)) return undefined;
  const mapped = DDRAGON_MAP[apiName];
  if (mapped) return mapped;
  const clean = apiName
    .replace(/^DA_/, '')
    .replace(/^TFT\d+_/, '')
    .replace(/^19_/, '')
    .replace(/19$/, '')
    .replace(/_(KDA|TrueDamage|Indie|Base)$/i, '')
    .replace(/[^A-Za-z0-9]/g, '');
  if (!clean) return undefined;
  return `${clean.charAt(0).toUpperCase()}${clean.slice(1)}`;
}

function getDDragonPortraitUrl(apiName: string): string | undefined {
  const key = getDDragonChampionKey(apiName);
  return key ? proxiedImgUrl(`${DDRAGON_BASE}/${key}.png`) : undefined;
}

function getDDragonCenteredUrl(apiName: string): string | undefined {
  const key = getDDragonChampionKey(apiName);
  return key ? proxiedImgUrl(`${DDRAGON_CENTERED_BASE}/${key}_0.jpg`) : undefined;
}

const TRAIT_COLOR_MAP: Record<string, string> = {
  HEARTSTEEL: '#ff5f87',
  'K/DA': '#d96bff',
  'True Damage': '#34f2c3',
  펜타킬: '#ff6036',
  'Ionic Spark': '#66e3ff',
  '비치 팝': '#36d9d9',
  클래식: '#e6c57a',
  락: '#f04c4c',
  하이퍼팝: '#ff8be6',
  재즈: '#f2b84b',
  EDM: '#4cf0ff',
  고풍: '#9de09a',
  '일류 비트': '#7a8bff',
  'R&B': '#c496ff',
  '비전 마법사': '#52b8ff',
  경호대: '#99b8d4',
  전쟁기계: '#d99a52',
  학살자: '#e85d5d',
  재주꾼: '#66d98c',
  신속타격대: '#f5d451',
  프론트맨: '#ff964f',
  안무가: '#eb7be0',
  앙코르: '#62e0c4',
  매니저: '#c8aa6e',
  무법자: '#b87dff',
  콜라보: '#7cf5d0',
  신동: '#88c9ff',
  '스타 제조기': '#ffd86b',
  '8비트': '#ff75a0',
};

const PALETTE_PRESETS: Record<string, ChampionPalette> = {
  HEARTSTEEL: { primary: '#5e2340', secondary: '#261a2e', accent: '#ff5f87', skin: '#f0cbb6', weapon: '#ff86a4', glow: '#ff5f87' },
  'K/DA': { primary: '#49257a', secondary: '#e4e8f5', accent: '#d96bff', skin: '#f4d6cb', weapon: '#e8a8ff', glow: '#c96eff' },
  'True Damage': { primary: '#1c2638', secondary: '#0f1622', accent: '#34f2c3', skin: '#d9b59c', weapon: '#52ffda', glow: '#34f2c3' },
  펜타킬: { primary: '#4f1b18', secondary: '#241c1c', accent: '#ff6b3d', skin: '#d9b4a0', weapon: '#ff9447', glow: '#ff5b36' },
  'Ionic Spark': { primary: '#22416e', secondary: '#d8e6f7', accent: '#66e3ff', skin: '#efd0bc', weapon: '#a0f0ff', glow: '#66e3ff' },
  '비치 팝': { primary: '#1e6e7d', secondary: '#f2e8d0', accent: '#36f0e1', skin: '#efc8ad', weapon: '#7cf7ed', glow: '#36e0d9' },
  클래식: { primary: '#4d3a24', secondary: '#e8dec8', accent: '#e6c57a', skin: '#eccbb4', weapon: '#ffd978', glow: '#e6c57a' },
  락: { primary: '#5e1a1a', secondary: '#241a1a', accent: '#ff4f4f', skin: '#e4bea6', weapon: '#ff7070', glow: '#ff4f4f' },
  하이퍼팝: { primary: '#702b68', secondary: '#342442', accent: '#ff8be6', skin: '#f4d2c6', weapon: '#ffa8ee', glow: '#ff8be6' },
  재즈: { primary: '#24304d', secondary: '#e3c068', accent: '#f5be4f', skin: '#cfa488', weapon: '#ffd97a', glow: '#f5be4f' },
  EDM: { primary: '#193557', secondary: '#101d2e', accent: '#4cf0ff', skin: '#d8b9a3', weapon: '#7cf5ff', glow: '#4cf0ff' },
  고풍: { primary: '#2d5742', secondary: '#d9cfb8', accent: '#9de09a', skin: '#edd0bc', weapon: '#b8f0a8', glow: '#9de09a' },
  default: { primary: '#2b476e', secondary: '#8aa0bd', accent: '#d9b45b', skin: '#e8c4ab', weapon: '#f0c869', glow: '#34d8cb' },
};

const TIER_BORDER_COLORS: Record<number, string> = {
  1: '#8b99a8',
  2: '#33b87a',
  3: '#3897f0',
  4: '#b855f0',
  5: '#f0b841',
  7: '#59f2e6',
};

export const TIER_COLORS: Record<number, string> = TIER_BORDER_COLORS;

function uniqueSorted(arr: readonly number[]): number[] {
  const cleaned = arr.filter((n) => n > 0);
  if (cleaned.length === 0) return [1];
  return Array.from(new Set(cleaned)).sort((a, b) => a - b);
}

function hashColor(str: string): string {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  const hue = Math.abs(h) % 360;
  return `hsl(${hue} 70% 66%)`;
}

const TRAIT_TOKEN_LABELS: Record<string, string> = {
  scaleAP: '주문력',
  scaleAD: '공격력',
  scaleAS: '공격 속도',
  scaleHealth: '체력',
  scaleArmor: '방어력',
  scaleMR: '마법 저항력',
  scaleCrit: '치명타 확률',
  scaleCritMult: '치명타 피해량',
  scaleDA: '피해 증폭',
  scaleDR: '내구력',
  scaleSV: '모든 피해 흡혈',
  Star: '★',
  scaleMana: '마나',
  Mana: '마나',
};

function formatTraitText(raw: string, preserveLines = false): string {
  const withTokens = raw
    .replace(/<br\s*\/?>/gi, preserveLines ? '\n' : ' ')
    .replace(/%i:([^%]+)%/g, (_m, token: string) => {
      const label = TRAIT_TOKEN_LABELS[token];
      return label ? ` ${label} ` : '';
    });
  if (preserveLines) {
    return withTokens
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, ' ').replace(/\s+([,.)!])/g, '$1').replace(/\(\s+/g, '(').trim())
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return withTokens
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.)!])/g, '$1')
    .replace(/\(\s+/g, '(')
    .trim();
}

// Build ALL 50 real Set 19 traits keyed by Korean name (matching champ.traits[])
export const TRAITS: Record<TraitId, TraitDef> = {};
for (const raw of SET19_RAW.traits) {
  const styleByBp = new Map<number, 1 | 2 | 3 | 4>();
  const rawEffects = [...raw.effects].sort((a, b) => a.minUnits - b.minUnits);
  const hasPositive = rawEffects.some((e) => e.minUnits > 0);
  for (const eff of rawEffects) {
    if (hasPositive && eff.minUnits <= 0) continue;
    // Keep the FIRST (standard) style for duplicate minUnits (e.g. HEARTSTEEL 7 / True Damage 5 quest variants).
    if (!styleByBp.has(eff.minUnits)) {
      const s = Math.max(1, Math.min(4, Number((eff as { style?: number }).style) || 1)) as 1 | 2 | 3 | 4;
      styleByBp.set(eff.minUnits, s);
    }
  }
  const breakpoints = Array.from(styleByBp.keys()).sort((a, b) => a - b);
  const breakpointStyles = breakpoints.map((bp) => styleByBp.get(bp) ?? 1);
  const vars = ((raw.effects[0] as { variables?: Record<string, string> } | undefined)?.variables ?? {});
  const formattedVarLines = Object.entries(vars)
    .map(([, val]) => formatTraitText(String(val)))
    .filter(Boolean);
  const cleanDesc = formatTraitText(raw.desc, true) || formattedVarLines.join('\n');
  const bonuses = breakpoints.map((bp) => {
    const rawVal = vars[String(bp)];
    if (rawVal) return `(${bp}) ${formatTraitText(String(rawVal))}`;
    if (raw.name === 'True Damage') {
      if (bp === 3) return '(3) A면: 추가 고정 피해 18% · 처치 시 블링 +2, 승리 +15 / B면: 패배 시 블링 22+연패당 +4, 승리 시 -10%';
      if (bp === 5) return '(5) A면: 추가 고정 피해 30% · 처치 시 블링 +4, 승리 +20 / B면: 라운드마다 체력 +2, XP +2';
    }
    return `${bp}명 활성화`;
  });
  TRAITS[raw.name] = {
    id: raw.name,
    apiName: raw.apiName,
    name: raw.name,
    shortDesc: cleanDesc,
    iconUrl: proxiedImgUrl(DDRAGON_TFT_TRAIT_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    color: TRAIT_COLOR_MAP[raw.name] ?? hashColor(raw.name),
    breakpoints,
    breakpointStyles,
    bonuses,
  };
}

function inferArchetype(name: string, traits: readonly string[], range: number): Archetype {
  if (/내셔 남작|문도|아무무|자크|그라가스|누누|알리스타|코부코/.test(name)) return 'beast';
  if (/말파이트|브라움|타릭|레오나|가렌|크산테|오공|세트|렐|나서스/.test(name)) return 'paladin';
  if (traits.includes('비전 마법사') || traits.includes('신동') || traits.includes('앙코르')) return 'mage';
  if (traits.includes('학살자') || traits.includes('무법자')) return range >= 3 ? 'archer' : 'assassin';
  if (traits.includes('신속타격대') || traits.includes('재주꾼') || range >= 3) return 'archer';
  if (traits.includes('경호대') || traits.includes('전쟁기계') || traits.includes('프론트맨')) return 'knight';
  return range >= 3 ? 'mage' : 'knight';
}

function inferSpellKind(archetype: Archetype, desc: string, range: number): SpellKind {
  if (/치유|회복/.test(desc)) return 'heal_bloom';
  if (/보호막/.test(desc)) return archetype === 'paladin' ? 'sun_spear' : 'shield_slam';
  if (/주변|모두|모든 적|폭발|광역/.test(desc)) {
    if (range <= 2 && archetype === 'beast') return 'fire_pillar';
    return archetype === 'archer' ? 'arrow_volley' : 'arcane_nova';
  }
  if (archetype === 'archer') return 'arrow_volley';
  if (archetype === 'assassin') return 'shadow_strike';
  if (archetype === 'mage') return 'arcane_nova';
  if (archetype === 'paladin') return 'sun_spear';
  if (archetype === 'beast') return 'meteor_crash';
  return 'shield_slam';
}

type Triple = [number, number, number];

function toTriple(raw: string): Triple | null {
  const nums = raw.split('/').map(Number).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return null;
  const a = nums[0];
  const b = nums[1] ?? a;
  const c = nums[2] ?? b;
  return [a, b, c];
}

interface ParsedAbility {
  primaryDmg?: Triple;
  secondaryDmg?: Triple;
  heal?: Triple;
  shield?: Triple;
  allyShield?: Triple;
  healTarget: 'self' | 'lowestAlly' | 'allAllies';
  shieldTarget: 'self' | 'allAllies';
  healMissingBonus: boolean;
  attackHeal?: Triple;
  spellHealPct?: number;
  aoe: boolean;
  targets: number;
}

/** Parses real Set 19 ability numbers from the Riot tooltip tuples (A/B/C()). */
function parseAbilityDesc(
  descRaw: string,
  rawBaseDmg: readonly number[] | undefined,
  aoeRadiusRaw: number | undefined,
): ParsedAbility {
  const desc = descRaw.replace(/\n+/g, ' ');
  const dmgs: Triple[] = [];
  const heals: Triple[] = [];
  const shields: Triple[] = [];
  for (const m of desc.matchAll(/(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){0,2})\(\)/g)) {
    const tuple = toTriple(m[1]);
    if (!tuple) continue;
    const idx = m.index ?? 0;
    const after = desc.slice(idx + m[0].length, idx + m[0].length + 34);
    const before = desc.slice(Math.max(0, idx - 40), idx);
    const isShield = /^\s*(?:의\s*)?보호막|보호막을?\s*(?:얻|부여)/.test(after);
    const isHeal =
      /^\s*의?\s*체력(?:을|를)?\s*(?:회복|얻)|^\s*만큼\s*체력|^\s*체력을?\s*회복/.test(after) ||
      (/체력을\s*$/.test(before) && /^\s*얻습니다/.test(after));
    const isDmg =
      /^\s*의?\s*(?:추가\s*)?(?:물리|마법|고정)\s*피해|^\s*의?\s*(?:추가\s*)?피해|피해를?\s*(?:입|나누)/.test(after) ||
      /피해$/.test(before);
    if (isShield) shields.push(tuple);
    else if (isHeal) heals.push(tuple);
    else if (isDmg) dmgs.push(tuple);
  }
  let primaryDmg = dmgs[0];
  const secondaryDmg = dmgs[1];
  if (!primaryDmg && rawBaseDmg && rawBaseDmg.length > 0) {
    const nums = rawBaseDmg.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length > 0) {
      primaryDmg = [nums[0], nums[1] ?? nums[0], nums[2] ?? nums[1] ?? nums[0]];
    }
  }
  // Real multi-second heals: "5초 동안 ... 매초 79/100/136()의 체력을 회복" -> total over duration.
  let heal = heals[0];
  if (heal) {
    const firstTuple = desc.match(/(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){0,2})\(\)\s*(?:만큼\s*)?의?\s*체력/);
    if (firstTuple) {
      const before = desc.slice(Math.max(0, (firstTuple.index ?? 0) - 45), firstTuple.index ?? 0);
      if (/매초/.test(before)) {
        const secMatch = before.match(/(\d+(?:\.\d+)?)초 동안/);
        const sec = secMatch ? Number(secMatch[1]) : 1;
        if (Number.isFinite(sec) && sec > 1) {
          heal = [heal[0] * sec, heal[1] * sec, heal[2] * sec] as Triple;
        }
      }
    }
  }
  const attackHealMatch = desc.match(/기본 공격 시\s+(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){0,2})\(\)의 체력을 회복/);
  const spellHealMatch = desc.match(/입(?:한|힌) 피해량의\s*(\d+(?:\.\d+)?)%만큼 체력을 회복/);
  const shieldAlliesRegex = /아군[^.]{0,30}보호막|보호막[^.]{0,30}아군|피해를 입은 주변 아군에게/;
  const shieldAllies = shieldAlliesRegex.test(desc);
  const shieldTarget: 'self' | 'allAllies' = shieldAllies && shields.length <= 1 ? 'allAllies' : 'self';
  const allyShield = shieldAllies && shields.length >= 2 ? shields[1] : undefined;
  const healAllies = /모든 아군[^.]{0,24}체력|체력이 가장 낮은 아군[^.]{0,24}회복|가장 낮은 체력의 아군[^.]{0,24}회복|아군[^.]{0,24}체력을? 회복/.test(desc);
  const healTarget: ParsedAbility['healTarget'] = /모든 아군[^.]{0,24}체력/.test(desc)
    ? 'allAllies'
    : healAllies
      ? 'lowestAlly'
      : 'self';
  const targetCountMatch = desc.match(/가장 가까운 적\s*(\d+)명|주변 적(?: 최대)?\s*(\d+)명|적\s*(\d+)명에게/);
  const parsedTargets = targetCountMatch
    ? Number(targetCountMatch[1] ?? targetCountMatch[2] ?? targetCountMatch[3] ?? 1)
    : 0;
  const aoeKeywords = /주변|인접한 적|모든 적|원뿔|반경|구역|2칸 내|3칸 내|2칸 범위|1칸 범위|대상 주변|일직선|나누어 입/;
  const aoe = Boolean((aoeRadiusRaw && aoeRadiusRaw > 0) || aoeKeywords.test(desc) || parsedTargets > 1);
  const targets = Math.max(1, parsedTargets || (aoe ? 4 : 1));
  return {
    primaryDmg,
    secondaryDmg,
    heal,
    shield: shields[0],
    allyShield,
    healTarget,
    shieldTarget,
    healMissingBonus: /잃은 체력에 비례해\s*100%까지 증가/.test(desc),
    attackHeal: attackHealMatch ? toTriple(attackHealMatch[1]) ?? undefined : undefined,
    spellHealPct: spellHealMatch ? Number(spellHealMatch[1]) / 100 : undefined,
    aoe,
    targets,
  };
}

// Build ALL 96 real Set 19 champions
export const CHAMPIONS: Record<string, ChampionDef> = {};
for (const c of SET19_RAW.champions) {
  const baseAd = c.stats.damage;
  const traits = c.traits.filter((t) => Boolean(TRAITS[t]));
  const primaryTrait = traits[0] ?? '';
  const pal = PALETTE_PRESETS[primaryTrait] ?? PALETTE_PRESETS.default;
  const archetype = inferArchetype(c.name, traits, c.stats.range);
  const dmgTypeRaw = c.ability.damageType;
  const damageType: 'physical' | 'magic' | 'true' =
    dmgTypeRaw === 'magic' ? 'magic' : dmgTypeRaw === 'true' ? 'true' : 'physical';
  const rawBaseDmg = c.ability.baseDamage ?? [];
  const parsed = parseAbilityDesc(c.ability.desc, rawBaseDmg, Number(c.ability.aoeRadius) || 0);
  const vars = c.ability.variables as { hpByStar?: readonly number[]; adByStar?: readonly number[] } | undefined;
  const hpByStar: [number, number, number] = [
    Number(vars?.hpByStar?.[0]) || c.stats.hp,
    Number(vars?.hpByStar?.[1]) || Math.round(c.stats.hp * 1.8),
    Number(vars?.hpByStar?.[2]) || Math.round(c.stats.hp * 3.24),
  ];
  const adByStar: [number, number, number] = [
    Number(vars?.adByStar?.[0]) || baseAd,
    Number(vars?.adByStar?.[1]) || Math.round(baseAd * 1.5),
    Number(vars?.adByStar?.[2]) || Math.round(baseAd * 2.25),
  ];

  CHAMPIONS[c.apiName] = {
    id: c.apiName,
    apiName: c.apiName,
    name: c.name,
    title: traits.join(' · ') || '프리즘 투어',
    cost: c.cost,
    traits,
    archetype,
    // Square face of this set's skin. The wide splash is only for shop cards: cut to a square it loses the face.
    portraitUrl: proxiedImgUrl(c.iconUrl),
    fallbackPortraitUrl: proxiedImgUrl(DDRAGON_TFT_CHAMPION_IMAGES[c.apiName.toLowerCase()]) ?? getDDragonPortraitUrl(c.apiName),
    shopSplashUrl: proxiedImgUrl(DDRAGON_TFT_CHAMPION_IMAGES[c.apiName.toLowerCase()]) ?? getDDragonCenteredUrl(c.apiName),
    palette: pal,
    hp: c.stats.hp,
    hpByStar,
    ad: baseAd,
    adByStar,
    ap: 100,
    armor: c.stats.armor,
    mr: c.stats.magicResist,
    attackSpeed: c.stats.attackSpeed,
    range: c.stats.range,
    maxMana: Math.max(20, c.stats.mana || 70),
    startMana: c.stats.initialMana || 0,
    critChance: c.stats.critChance || 0.25,
    critMultiplier: c.stats.critMultiplier || 1.4,
    spellName: c.ability.name,
    spellDesc: c.ability.desc
      .replace(/\(\)/g, '')
      .replace(/^\s*B면\s+/, '')
      .replace(/\n+/g, ' ')
      .trim(),
    spellIconUrl: proxiedImgUrl(c.ability.iconUrl),
    spellKind: inferSpellKind(archetype, c.ability.desc, c.stats.range),
    rawAbilityArchetype: c.ability.archetype as ChampionDef['rawAbilityArchetype'],
    spellPower: parsed.primaryDmg?.[0] ?? 0,
    baseDamage: parsed.primaryDmg,
    baseShieldOrHeal: parsed.shield ?? parsed.heal,
    secondaryDamage: parsed.secondaryDmg,
    abilityHeal: parsed.heal,
    abilityShieldSec: Number(c.ability.desc.match(/(\d+(?:\.\d+)?)초 동안[^.]{0,24}보호막/)?.[1]) || undefined,
    abilityShield: parsed.shield,
    abilityAllyShield: parsed.allyShield,
    abilityHealTarget: parsed.healTarget,
    abilityShieldTarget: parsed.shieldTarget,
    abilityHealMissingBonus: parsed.healMissingBonus,
    abilityAttackHeal: parsed.attackHeal,
    abilitySpellHealPct: parsed.spellHealPct,
    abilityAoe: parsed.aoe,
    abilityTargets: parsed.targets,
    aoeRadius: Number(c.ability.aoeRadius) || 0,
    damageType,
  };
}

// PvE encounter units (non-playable)
CHAMPIONS.pve_minion = {
  id: 'pve_minion',
  apiName: 'sru_chaosminionmelee',
  name: '근접 미니언',
  title: '협곡의 파수꾼',
  cost: 1,
  traits: [],
  archetype: 'minion',
  isPvE: true,
  palette: {
    primary: '#4b5b73',
    secondary: '#2d3748',
    accent: '#d9714c',
    skin: '#66758c',
    weapon: '#9aa5b5',
    glow: '#e07a5f',
  },
  hp: 250,
  ad: 20,
  ap: 100,
  armor: 15,
  mr: 15,
  attackSpeed: 0.8,
  range: 1,
  maxMana: 100,
  startMana: 0,
  critChance: 0.25,
  spellName: '강타',
  spellDesc: '기본 강타',
  spellKind: 'shield_slam',
  spellPower: 85,
  damageType: 'physical',
};

CHAMPIONS.pve_caster = {
  ...CHAMPIONS.pve_minion,
  id: 'pve_caster',
  apiName: 'sru_chaosminionranged',
  name: '원거리 미니언',
  hp: 150,
  ad: 40,
  armor: 0,
  mr: 0,
  range: 3,
};

CHAMPIONS.pve_krug = {
  id: 'pve_krug',
  apiName: 'sru_krug',
  name: '고대 돌거북',
  title: '바위 수호자',
  cost: 2,
  traits: [],
  archetype: 'golem',
  isPvE: true,
  palette: {
    primary: '#635c4f',
    secondary: '#3f3a31',
    accent: '#8cd17d',
    skin: '#7a7161',
    weapon: '#9c927f',
    glow: '#97e388',
  },
  hp: 680,
  ad: 48,
  ap: 100,
  armor: 32,
  mr: 26,
  attackSpeed: 0.56,
  range: 1,
  maxMana: 90,
  startMana: 15,
  critChance: 0.25,
  spellName: '지진',
  spellDesc: '지면 강타',
  spellKind: 'fire_pillar',
  spellPower: 130,
  damageType: 'physical',
};

/** Later monsters: [id, model, name, archetype, hp, ad, armor, mr, attack speed, range, model height]. Their numbers are not published for this set. */
for (const [id, apiName, name, archetype, hp, ad, armor, mr, attackSpeed, range] of [
  ['pve_wolf_big', 'sru_murkwolf_big', '큰 어스름 늑대', 'golem', 960, 150, 25, 25, 0.6, 1],
  ['pve_wolf', 'sru_murkwolf', '어스름 늑대', 'minion', 360, 120, 25, 25, 0.6, 1],
  ['pve_raptor_big', 'sru_raptor', '핏빛 칼날부리', 'golem', 2400, 200, 30, 30, 0.65, 1],
  ['pve_raptor', 'sru_raptormini', '칼날부리', 'minion', 1450, 150, 20, 20, 0.65, 1],
  ['pve_dragon', 'sru_dragon_air', '구름 드래곤', 'golem', 8000, 800, 50, 50, 0.5, 2],
  ['pve_elder', 'sru_elderdragon', '장로 드래곤', 'golem', 10000, 900, 50, 50, 0.5, 2],
  ['pve_herald', 'sru_riftherald', '협곡의 전령', 'golem', 10000, 600, 50, 50, 0.6, 1],
] as const) {
  CHAMPIONS[id] = { ...CHAMPIONS.pve_krug, id, apiName, name, title: '몬스터', archetype, hp, ad, armor, mr, attackSpeed, range, maxMana: 0, startMana: 0 };
}

/** Scuttle Party: every monster is a harmless crab with the health of whoever it stands in for. */
for (const m of Object.values(CHAMPIONS).filter((d) => d.isPvE && d.id.startsWith('pve_'))) {
  const giant = ['pve_dragon', 'pve_elder', 'pve_herald'].includes(m.id);
  CHAMPIONS[`crab_${m.id}`] = { ...m, id: `crab_${m.id}`, apiName: giant ? 'sru_scuttle_giant' : 'sru_scuttle', name: '바위 게', title: '몬스터', archetype: giant ? 'golem' : 'minion', ad: 1, range: 1, maxMana: 0, startMana: 0 };
}

/** Rock (3+) summon. Riot publishes no stats for it: the engine scales these placeholders by Rock star levels. */
export const INFERNAL_IDOL_ID = 'summon_infernal_idol';

CHAMPIONS.pve_voidspawn = {
  id: 'pve_voidspawn',
  apiName: 'sru_voidspawn',
  name: '공허 생물',
  title: '즈롯 차원문의 소환수',
  cost: 3,
  traits: [],
  archetype: 'golem',
  isPvE: true,
  palette: {
    primary: '#7a4bd1',
    secondary: '#2d1b4e',
    accent: '#c084fc',
    skin: '#8f63dd',
    weapon: '#d8b4fe',
    glow: '#c084fc',
  },
  hp: 600,
  ad: 55,
  ap: 100,
  armor: 30,
  mr: 30,
  attackSpeed: 0.6,
  range: 1,
  maxMana: 80,
  startMana: 0,
  critChance: 0.25,
  spellName: '공허 강타',
  spellDesc: '공허 에너지로 대상을 강타합니다.',
  spellKind: 'shield_slam',
  spellPower: 140,
  damageType: 'magic',
};

CHAMPIONS[INFERNAL_IDOL_ID] = {
  id: INFERNAL_IDOL_ID,
  apiName: 'summon_infernal_idol',
  name: '지옥의 우상',
  title: '락 특성의 소환수',
  cost: 3,
  traits: [],
  archetype: 'golem',
  isPvE: true,
  palette: {
    primary: '#c2361f',
    secondary: '#2a0b08',
    accent: '#ff7a2f',
    skin: '#8a2418',
    weapon: '#ffc14d',
    glow: '#ff7a2f',
  },
  hp: 350,
  ad: 40,
  ap: 100,
  armor: 60,
  mr: 60,
  attackSpeed: 0.7,
  range: 1,
  maxMana: 80,
  startMana: 30,
  critChance: 0.25,
  spellName: '헬레이저',
  spellDesc: '기본 지속 효과: 모든 3번째 기본 공격이 내려치기로 대체되어 일직선상에 물리 피해를 입히고 체력을 회복합니다.',
  spellKind: 'shield_slam',
  spellPower: 140,
  damageType: 'magic',
};

/** Pentakill summons (health by stage comes from the live tables) and the props some bands bring along. */
export const GHOUL_ID = 'summon_pentakill_ghoul';
export const MAIDEN_ID = 'summon_iron_maiden';
for (const [id, name, title] of [
  [GHOUL_ID, '펜타킬 구울', '펜타킬 특성의 소환수'],
  [MAIDEN_ID, '아이언 메이든', '펜타킬 특성의 소환수'],
  ['prop_ukulele', '우쿨렐레', '악기'],
  ['prop_maracas', '마라카스', '악기'],
  ['prop_bongo', '봉고', '악기'],
  ['prop_panflute', '팬플루트', '악기'],
  ['prop_rainstick', '레인스틱', '악기'],
  ['prop_steeldrum', '강철 드럼', '악기'],
  ['prop_fans', 'Ionic Spark 팬', '팬'],
] as const) {
  CHAMPIONS[id] = { ...CHAMPIONS.pve_voidspawn, id, apiName: id, name, title, archetype: id === MAIDEN_ID ? 'golem' : 'minion', maxMana: 0, startMana: 0, ad: id === MAIDEN_ID ? 90 : 45, attackSpeed: 0.7 };
}

/** Beach Pop's six instruments. */
export const INSTRUMENT_IDS = ['prop_ukulele', 'prop_maracas', 'prop_bongo', 'prop_panflute', 'prop_rainstick', 'prop_steeldrum'];

export const DEFAULT_CHAMPION_ID = CHAMPIONS.DA_Gnar19 ? 'DA_Gnar19' : Object.keys(CHAMPIONS)[0];

export const PLAYABLE_CHAMPION_IDS = Object.values(CHAMPIONS)
  .filter((c) => !c.isPvE)
  .map((c) => c.id);

// Seraphine's transformed forms are not purchasable; she upgrades from Indie in combat/merges.
export const SERAPHINE_FORM_IDS: readonly string[] = ['SeraphineRisingStar', 'SeraphineSuperstar'];
export const SERAPHINE_ALL_IDS: readonly string[] = ['DA_Seraphine19_Indie', ...SERAPHINE_FORM_IDS];
export const STANDARD_CHAMPION_IDS = Object.values(CHAMPIONS)
  .filter((c) => !c.isPvE && c.cost >= 1 && c.cost <= 5 && !SERAPHINE_FORM_IDS.includes(c.id))
  .map((c) => c.id);

export const SEVEN_COST_CHAMPION_IDS = Object.values(CHAMPIONS)
  .filter((c) => !c.isPvE && c.cost === 7)
  .map((c) => c.id);

interface RawItem {
  apiName: string;
  name: string;
  desc: string;
  iconUrl?: string;
  isComponent: boolean;
  isEmblem: boolean;
  composition: string[];
  grantedTrait?: string;
  effects?: Record<string, number>;
}

/** Trait emblems that augments hand out but the scraped item list does not include. */
const EXTRA_EMBLEMS: RawItem[] = (
  [
    ['DA_Choreographer19_Emblem', '안무가', ' 전방 2열: 체력 회복 및 보호막 효과 25% 증가. 후방 2열: 공격 속도 20% 및 추가 이동 속도'],
    ['DA_GlitterBomb19_Emblem', '하이퍼팝', ''],
    ['DA_Jazz19_Emblem', '재즈', ''],
    ['DA_Juggernaut19_Emblem', '전쟁기계', ' 및 저지 불가 상태가 됨. 최대 체력 1,000당 피해 증폭 5% 획득'],
    ['DA_Manager19_Emblem', '매니저', '. 스킬 사용 시 사용한 마나의 20%를 스포트라이트 칸에 있는 아군에게 부여'],
    ['DA_TrueDamage19_Emblem', 'True Damage', ''],
  ] as const
).map(([apiName, trait, extra]) => ({
  apiName,
  name: `${trait} 상징`,
  desc: `장착 시 ${trait} 특성 획득${extra}`,
  isComponent: false,
  isEmblem: true,
  composition: [],
  grantedTrait: trait,
}));

const RAW_ITEMS = [...(SET19_RAW.items as unknown as RawItem[]), ...EXTRA_EMBLEMS];
const RAW_ITEM_MAP = new Map<string, RawItem>(RAW_ITEMS.map((i) => [i.apiName, i]));

/** Real component stats come straight from the scraped Riot item effects (BF +10% AD, Rod +10% AP, ...). */
function componentStats(raw: RawItem): Partial<ItemDef> {
  const out: Partial<ItemDef> = {};
  const fx = raw.effects ?? {};
  if (fx.AD) out.adPct = (out.adPct ?? 0) + (fx.AD > 1 ? fx.AD / 100 : fx.AD);
  if (fx.AP) out.apPct = (out.apPct ?? 0) + fx.AP / 100;
  if (fx.AS) out.attackSpeed = (out.attackSpeed ?? 0) + fx.AS / 100;
  if (fx.Mana) out.startMana = (out.startMana ?? 0) + fx.Mana;
  if (fx.Health) out.hp = (out.hp ?? 0) + fx.Health;
  if (fx.Armor) out.armor = (out.armor ?? 0) + fx.Armor;
  if (fx.MagicResist) out.mr = (out.mr ?? 0) + fx.MagicResist;
  if (fx.CritChance) out.critChance = fx.CritChance / 100;
  // Components outside the 8 basics (Spatula / Frying Pan) carry no stats of their own.
  if (raw.apiName === 'DA_Component_Spatula' || raw.apiName === 'DA_Component_FryingPan') {
    return {};
  }
  return out;
}

function addStats(target: Partial<ItemDef>, src: Partial<ItemDef>, mult = 1): void {
  for (const key of ['hp', 'armor', 'mr', 'startMana', 'attackSpeed', 'critChance', 'adPct', 'apPct', 'hpPct', 'durability', 'lifesteal', 'critDamage', 'healShieldPower'] as const) {
    const v = src[key];
    if (typeof v === 'number' && v !== 0) {
      const cur = target[key];
      (target as Record<string, number>)[key] = (typeof cur === 'number' ? cur : 0) + v * mult;
    }
  }
  if (src.precision) target.precision = true;
  if (src.teamSize) target.teamSize = (target.teamSize ?? 0) + src.teamSize;
}

/** Completed items keep the real stats of their two recipe components, plus the wording-verified passive stats. */
function parseItemStats(raw: RawItem): Partial<ItemDef> {
  const out: Partial<ItemDef> = {};
  if (raw.isComponent) {
    return componentStats(raw);
  }
  if (raw.isEmblem) {
    for (const compId of raw.composition) {
      const compRaw = RAW_ITEM_MAP.get(compId);
      if (compRaw?.isComponent) addStats(out, componentStats(compRaw));
    }
    if (raw.grantedTrait) out.grantedTrait = raw.grantedTrait;
    return out;
  }
  for (const compId of raw.composition) {
    const compRaw = RAW_ITEM_MAP.get(compId);
    if (compRaw?.isComponent) addStats(out, componentStats(compRaw));
  }
  const desc = raw.desc.replace(/\s+/g, ' ');
  const add = (key: 'adPct' | 'apPct' | 'hpPct' | 'durability' | 'lifesteal' | 'critDamage' | 'healShieldPower' | 'startMana', value: number): void => {
    if (!Number.isFinite(value) || value === 0) return;
    const cur = (out as Record<string, number>)[key];
    (out as Record<string, number>)[key] = (typeof cur === 'number' ? cur : 0) + value;
  };
  const pctMatch = (re: RegExp): number => {
    const m = desc.match(re);
    return m ? Number(m[1]) / 100 : 0;
  };
  switch (raw.apiName) {
    case 'DA_WarmogsArmor':
      add('hpPct', pctMatch(/최대 체력(?:을|를)?\s*(\d+)%/));
      break;
    case 'DA_DragonsClaw':
    case 'DA_BrambleVest':
      add('hpPct', pctMatch(/최대 체력\s*(\d+)%/));
      break;
    case 'DA_SunfireCape':
      add('hpPct', pctMatch(/최대 체력\s*(\d+)%/));
      break;
    case 'DA_Deathblade':
      add('adPct', pctMatch(/공격력\s*(\d+)%/));
      break;
    case 'DA_RabadonsDeathcap':
      add('apPct', pctMatch(/주문력\s*(\d+)%/));
      break;
    case 'DA_SteadfastHeart':
      add('durability', pctMatch(/내구력\s*(\d+)%/));
      break;
    case 'DA_HandOfJustice':
      add('adPct', 0.18);
      add('apPct', 0.18);
      break;
    case 'DA_Crownguard':
      add('healShieldPower', pctMatch(/체력 회복 및 보호막 효과\s*(\d+)%/));
      break;
    case 'DA_ProtectorsVow': {
      const m = desc.match(/전투 시작: 마나\s*(\d+)/);
      if (m) add('startMana', Number(m[1]));
      break;
    }
    case 'DA_BlueBuff': {
      const m = desc.match(/전투 시작: 마나\s*(\d+)/);
      if (m) add('startMana', Number(m[1]));
      break;
    }
    case 'DA_JeweledGauntlet':
    case 'DA_InfinityEdge':
      out.precision = true;
      break;
    case 'DA_TacticiansCrown':
    case 'DA_TacticiansCape':
    case 'DA_TacticiansShield':
      out.teamSize = 1;
      break;
    default:
      break;
  }
  return out;
}

const ITEM_COLORS: Record<string, string> = {
  DA_Component_BFSword: '#f2be49',
  DA_Component_RecurveBow: '#f5d96b',
  DA_Component_NeedlesslyLargeRod: '#62c4ff',
  DA_Component_ChainVest: '#a9bccc',
  DA_Component_GiantsBelt: '#e0725f',
  DA_Component_TearOfTheGoddess: '#4cd2ff',
  DA_Component_NegatronCloak: '#9de0b8',
  DA_Component_SparringGloves: '#f287c6',
  DA_Component_Spatula: '#ffce52',
  DA_Component_FryingPan: '#f09e52',
};

/** Stat line of every component, completed item and emblem (live Set 19 item table, patch 19.2b, lolchess.gg). */
const LIVE_ITEM_STATS: Record<string, string> = {
  DA_AdaptiveHelm: '%i:scaleMR% +20 %i:TFTManaRegen% +3',
  DA_JeweledGauntlet: '%i:scaleAP% +35% %i:scaleCrit% +35%',
  DA_Component_BFSword: '%i:scaleAD% +10%',
  DA_Bloodthirster: '%i:scaleAD% +15% %i:scaleAP% +15% %i:scaleMR% +20 %i:scaleSV% +20%',
  DA_BlueBuff: '%i:scaleAD% +15% %i:scaleAP% +15% %i:TFTManaRegen% +6',
  DA_BrambleVest: '%i:scaleArmor% +50',
  DA_Component_ChainVest: '%i:scaleArmor% +20',
  DA_Crownguard: '%i:scaleHealth% +150 %i:scaleAP% +10% %i:scaleArmor% +20',
  DA_DragonsClaw: '%i:scaleMR% +60',
  DA_Evenshroud: '%i:scaleMR% +20 %i:scaleHealth% +250',
  DA_ProtectorsVow: '%i:scaleArmor% +25 %i:scaleMR% +25 %i:TFTManaRegen% +1',
  DA_Component_GiantsBelt: '%i:scaleHealth% +150',
  DA_GiantSlayer: '%i:scaleAD% +15% %i:scaleAP% +15% %i:scaleAS% +15% %i:scaleDA% +15%',
  DA_StrikersFlail: '%i:scaleHealth% +150 %i:scaleAS% +10% %i:scaleCrit% +20% %i:scaleDA% +10%',
  DA_EdgeOfNight: '%i:scaleAD% +10% %i:scaleAP% +10% %i:scaleArmor% +20 %i:scaleAS% +15%',
  DA_GuinsoosRageblade: '%i:scaleAP% +10% %i:scaleAS% +10%',
  DA_HandOfJustice: '%i:scaleCrit% +20% %i:TFTManaRegen% +1',
  DA_HextechGunblade: '%i:scaleAD% +20% %i:scaleAP% +20% %i:scaleSV% +15% %i:TFTManaRegen% +1',
  DA_InfinityEdge: '%i:scaleAD% +35% %i:scaleCrit% +35%',
  DA_IonicSpark: '%i:scaleHealth% +350 %i:scaleAP% +15% %i:scaleMR% +35',
  DA_GargoyleStoneplate: '%i:scaleHealth% +100 %i:scaleArmor% +25 %i:scaleMR% +25',
  DA_LastWhisper: '%i:scaleAD% +15% %i:scaleAS% +20% %i:scaleCrit% +20%',
  DA_Deathblade: '%i:scaleAD% +60%',
  DA_ArchangelsStaff: '%i:scaleAP% +30% %i:TFTManaRegen% +1',
  DA_Morellonomicon: '%i:scaleHealth% +150 %i:scaleAP% +20% %i:TFTManaRegen% +1',
  DA_NashorsTooth: '%i:scaleHealth% +150 %i:scaleAP% +15% %i:scaleAS% +15% %i:scaleCrit% +20%',
  DA_Component_NeedlesslyLargeRod: '%i:scaleAP% +10%',
  DA_Component_NegatronCloak: '%i:scaleMR% +20',
  DA_Quicksilver: '%i:scaleMR% +20 %i:scaleAS% +15% %i:scaleCrit% +20%',
  DA_RabadonsDeathcap: '%i:scaleAP% +60%',
  DA_Component_RecurveBow: '%i:scaleAS% +10%',
  DA_RedBuff: '%i:scaleAS% +45% %i:scaleDA% +3%',
  DA_SpiritVisage: '%i:scaleHealth% +300 %i:scaleDR% +10% %i:TFTManaRegen% +2',
  DA_KrakensFury: '%i:scaleAD% +10% %i:scaleMR% +20 %i:scaleAS% +10%',
  DA_Component_SparringGloves: '%i:scaleCrit% +20%',
  DA_SpearOfShojin: '%i:scaleAD% +18% %i:scaleAP% +18% %i:TFTManaRegen% +1',
  DA_SteadfastHeart: '%i:scaleArmor% +20 %i:scaleCrit% +20%',
  DA_SteraksGage: '%i:scaleHealth% +300 %i:scaleAD% +45%',
  DA_SunfireCape: '%i:scaleHealth% +150 %i:scaleArmor% +20',
  DA_Component_TearOfTheGoddess: '%i:TFTManaRegen% +1',
  DA_ThiefsGloves: '%i:scaleHealth% +150 %i:scaleCrit% +20%',
  DA_TitansResolve: '%i:scaleArmor% +20 %i:scaleAS% +10%',
  DA_VoidStaff: '%i:scaleAP% +35% %i:scaleAS% +15% %i:TFTManaRegen% +1',
  DA_WarmogsArmor: '%i:scaleHealth% +550',
  DA_Arcanist19_Emblem: '%i:scaleAP% +25%',
  DA_Oceansong19_Emblem: '%i:scaleHealth% +250 %i:TFTManaRegen% +2',
  DA_Bodyguard19_Emblem: '%i:scaleArmor% +30 %i:scaleMR% +30',
  DA_Virtuosos19_Emblem: '%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAS% +20%',
  DA_Frontman19_Emblem: '%i:scaleHealth% +200',
  DA_Heartsteel19_Emblem: '%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAD% +15% %i:scaleAP% +15%',
  DA_Hitmaker19_Emblem: '%i:scaleAD% +25%',
  DA_IllBeats19_Emblem: '%i:scaleHealth% +300 %i:scaleAS% +20%',
  DA_IonicSpark19_Emblem: '%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAS% +20%',
  DA_KDA19_Emblem: '%i:scaleHealth% +100 %i:scaleAD% +10% %i:scaleAP% +10%',
  DA_Pentakill19_Emblem: '%i:scaleHealth% +250 %i:scaleAD% +15% %i:scaleAP% +15%',
  TFT_Emblem_CHANGEME: '%i:scaleHealth% +150 %i:TFTManaRegen% +1',
  DA_Renegade19_Emblem: '%i:scaleCrit% +20%',
  DA_DemonVision19_Emblem: '%i:scaleHealth% +250 %i:scaleAS% +15% %i:scaleCrit% +20%',
  DA_Mosher19_Emblem: '%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAS% +15%',
  DA_Swiftstriker19_Emblem: '%i:scaleAS% +20%',
  DA_Choreographer19_Emblem: '%i:scaleHealth% +200 %i:TFTManaRegen% +1',
  DA_Jazz19_Emblem: '%i:scaleHealth% +100 %i:scaleAS% +10%',
  DA_Manager19_Emblem: '%i:scaleHealth% +250 %i:TFTManaRegen% +2',
  DA_TrueDamage19_Emblem: '%i:scaleHealth% +150 %i:scaleAD% +10% %i:scaleAP% +10%',
  DA_GlitterBomb19_Emblem: '%i:scaleHealth% +250 %i:scaleAS% +20%',
  DA_Juggernaut19_Emblem: '%i:scaleHealth% +250',
};
/** Stats that sit in an item's text instead of its stat line. */
const ITEM_TEXT_STATS: Record<string, Partial<ItemDef>> = {
  DA_BlueBuff: { startMana: 10 },
  DA_ProtectorsVow: { startMana: 20 },
};

// Build ALL 65 real TFT Set 19 items
export const ITEMS: Record<ItemId, ItemDef> = {};
for (const raw of RAW_ITEMS) {
  const text = parseItemStats(raw);
  const live = LIVE_ITEM_STATS[raw.apiName];
  const parsed: Partial<ItemDef> = live
    ? {
        ...parseFromDesc(live),
        ...(text.hpPct ? { hpPct: text.hpPct } : {}),
        ...(text.healShieldPower ? { healShieldPower: text.healShieldPower } : {}),
        ...(text.precision ? { precision: true } : {}),
        ...ITEM_TEXT_STATS[raw.apiName],
      }
    : text;
  const statLine = live ? describeItemStatLine(parsed) : '';
  const comp = raw.composition.length === 2 ? ([raw.composition[0], raw.composition[1]] as [ItemId, ItemId]) : undefined;
  const fullDesc = raw.desc.replace(/증가\?/g, '증가').replace(/\n+/g, ' / ').replace(/\s+/g, ' ').trim();
  ITEMS[raw.apiName] = {
    id: raw.apiName,
    name: raw.name,
    shortStat: statLine && !raw.isComponent ? `${statLine} / ${fullDesc}` : fullDesc,
    desc: fullDesc,
    iconUrl: proxiedImgUrl(DDRAGON_TFT_ITEM_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    color: ITEM_COLORS[raw.apiName] ?? (raw.isEmblem ? '#d98cff' : raw.isComponent ? '#9ec0db' : '#f0c456'),
    isComponent: raw.isComponent,
    isEmblem: raw.isEmblem,
    recipe: comp,
    grantedTrait: raw.grantedTrait,
    ...parsed,
  };
}

interface ExtraItemRaw {
  readonly apiName: string;
  readonly name: string;
  readonly desc: string;
  readonly fromDesc?: string;
  readonly iconUrl?: string;
  readonly kind: string;
  readonly baseKey?: string;
}

/** Real stat line of Radiant/Artifact/Support items (lolchess `fromDesc` tokens). */
function parseFromDesc(fromDesc: string): Partial<ItemDef> {
  const out: Partial<ItemDef> = {};
  const num = (re: RegExp): number => {
    let total = 0;
    for (const m of fromDesc.matchAll(re)) total += Number(m[1]);
    return total;
  };
  const hp = num(/%i:scaleHealth%\s*\+(\d+)/g);
  if (hp) out.hp = hp;
  const ad = num(/%i:scaleAD%\s*\+(\d+)%/g);
  if (ad) out.adPct = ad / 100;
  const ap = num(/%i:scaleAP%\s*\+(\d+)%/g);
  if (ap) out.apPct = ap / 100;
  const as = num(/%i:scaleAS%\s*\+(\d+)%/g);
  if (as) out.attackSpeed = as / 100;
  const armor = num(/%i:scaleArmor%\s*\+(\d+)/g);
  if (armor) out.armor = armor;
  const mr = num(/%i:scaleMR%\s*\+(\d+)/g);
  if (mr) out.mr = mr;
  const crit = num(/%i:scaleCrit%\s*\+(\d+)%/g);
  if (crit) out.critChance = crit / 100;
  const regen = num(/%i:TFTManaRegen%\s*\+(\d+)/g);
  if (regen) out.manaRegen = regen;
  const sv = num(/%i:scaleSV%\s*\+(\d+)%/g);
  if (sv) out.lifesteal = sv / 100;
  const da = num(/%i:scaleDA%\s*\+(\d+)%/g);
  if (da) out.dmgAmp = da / 100;
  const dr = num(/%i:scaleDR%\s*\+(\d+)%/g);
  if (dr) out.durability = dr / 100;
  return out;
}

function describeItemStatLine(it: Partial<ItemDef>): string {
  const parts: string[] = [];
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  if (it.hp) parts.push(`체력 +${it.hp}`);
  if (it.adPct) parts.push(`공격력 +${pct(it.adPct)}`);
  if (it.apPct) parts.push(`주문력 +${pct(it.apPct)}`);
  if (it.attackSpeed) parts.push(`공격 속도 +${pct(it.attackSpeed)}`);
  if (it.armor) parts.push(`방어력 +${it.armor}`);
  if (it.mr) parts.push(`마법 저항력 +${it.mr}`);
  if (it.critChance) parts.push(`치명타 확률 +${pct(it.critChance)}`);
  if (it.manaRegen) parts.push(`마나 재생 +${it.manaRegen}`);
  if (it.lifesteal) parts.push(`모든 피해 흡혈 +${pct(it.lifesteal)}`);
  if (it.dmgAmp) parts.push(`피해 증폭 +${pct(it.dmgAmp)}`);
  if (it.durability) parts.push(`내구력 +${pct(it.durability)}`);
  return parts.join(' · ');
}

// Real Set 19 Radiant / Artifact / Support / Consumable items (lolchess /items/set19).
const EXTRA_ITEMS = SET19_EXTRA_ITEMS as unknown as readonly ExtraItemRaw[];
const BASE_ITEM_LIST = Object.values(ITEMS);
for (const raw of EXTRA_ITEMS) {
  if (raw.apiName === 'DA_Reforger') continue;
  if (ITEMS[raw.apiName]) continue;
  const stats = parseFromDesc(raw.fromDesc ?? '');
  const kind = raw.kind;
  const isConsumable = kind === 'consumable' || kind === 'scissor';
  const fullDesc = raw.desc.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const statLine = describeItemStatLine(stats);
  let baseItemId: ItemId | undefined;
  if (kind === 'radiant') {
    const baseName = raw.name.replace(/^찬란한\s+/, '');
    baseItemId = BASE_ITEM_LIST.find((b) => b.name === baseName)?.id;
  }
  const color =
    kind === 'radiant'
      ? '#ffe08a'
      : kind === 'artifact'
        ? '#ff9e5e'
        : kind === 'support'
          ? '#7fe0c8'
          : kind === 'unique'
            ? '#c9a7ff'
            : '#8bd4ff';
  ITEMS[raw.apiName] = {
    id: raw.apiName,
    name: raw.name,
    shortStat: fullDesc ? (statLine ? `${statLine} / ${fullDesc}` : fullDesc) : statLine,
    desc: fullDesc,
    fromDesc: raw.fromDesc,
    iconUrl: proxiedImgUrl(DDRAGON_TFT_ITEM_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    color,
    isComponent: false,
    isEmblem: false,
    isConsumable,
    isRadiant: kind === 'radiant',
    isArtifact: kind === 'artifact',
    isSupport: kind === 'support',
    isUnique: kind === 'unique',
    baseItemId,
    ...stats,
  };
}

export const ITEM_RECIPES: Record<string, string> = { ...SET19_RAW.recipes };

export const COMPONENT_ITEM_IDS: ItemId[] = RAW_ITEMS
  .filter((i) => i.isComponent && !/Spatula|FryingPan/.test(i.apiName))
  .map((i) => i.apiName);

export const ALL_COMPONENT_ITEM_IDS: ItemId[] = RAW_ITEMS
  .filter((i) => i.isComponent)
  .map((i) => i.apiName);

export const COMPLETED_ITEM_IDS: ItemId[] = RAW_ITEMS
  .filter((i) => !i.isComponent && !i.isEmblem && !/Tactician/i.test(i.apiName))
  .map((i) => i.apiName);

export const EMBLEM_ITEM_IDS: ItemId[] = RAW_ITEMS.filter((i) => i.isEmblem).map((i) => i.apiName);

export const ARTIFACT_ITEM_IDS: ItemId[] = Object.values(ITEMS)
  .filter((i) => i.isArtifact)
  .map((i) => i.id);
export const RADIANT_ITEM_IDS: ItemId[] = Object.values(ITEMS)
  .filter((i) => i.isRadiant)
  .map((i) => i.id);
export const SUPPORT_ITEM_IDS: ItemId[] = Object.values(ITEMS)
  .filter((i) => i.isSupport)
  .map((i) => i.id);
/** Radiant counterpart of a base item (e.g. DA_Deathblade -> DA_DeathbladeRadiant). */
const RADIANT_BY_BASE: Record<string, ItemId> = {};
for (const id of RADIANT_ITEM_IDS) {
  const base = ITEMS[id]?.baseItemId;
  if (base) RADIANT_BY_BASE[base] = id;
}
export function getRadiantVersion(itemId: ItemId): ItemId | undefined {
  return RADIANT_BY_BASE[itemId];
}
export const ARTIFACT_ANVIL_POOL: ItemId[] = ARTIFACT_ITEM_IDS.filter((id) => ITEMS[id]);
export const GOLD_ARTIFACT_POOL: ItemId[] = [
  'DA_Artifact_GamblersBlade',
  'DA_Artifact_GoldCollector',
  'DA_Artifact_MogulsMail',
].filter((id) => ITEMS[id]);
export const GOLDEN_REMOVER_ID: ItemId = 'DA_Consumable_GoldenItemRemover';
export const ITEM_REMOVER_EXTRA_ID: ItemId = 'DA_Consumable_ItemRemover';
export const SCISSOR_SALVAGER_ID: ItemId = 'DA_ScissorSalvager';
export const LUCKY_ITEM_CHEST_ID: ItemId = 'DA_LuckyItemChest';
export const RADIANT_LUCKY_CHEST_ID: ItemId = 'DA_RadiantLuckyItemChest';
export const MASTERWORK_UPGRADE_ID: ItemId = 'DA_MasterworkUpgrade';

// TFT Set 19 consumables (loot drops from orbs).
export const BIAS_SELECTOR_IDS: ItemId[] = ['DA_Heartsteel19_Selector1', 'DA_Heartsteel19_Selector2'];
/** Ionic Spark deliveries: used on a member for good. */
export const CHARMS: Record<ItemId, { ad?: number; ap?: number; as?: number; hp?: number; crit?: number }> = {
  DA_IonicSpark19_SmallADConsumable: { ad: 0.15 },
  DA_IonicSpark19_SmallAPConsumable: { ap: 0.15 },
  DA_IonicSpark19_SmallASConsumable: { as: 0.12 },
  DA_IonicSpark19_SmallCritConsumable: { crit: 0.1 },
  DA_IonicSpark19_SmallHPConsumable: { hp: 0.15 },
  DA_IonicSpark19_LargeAPConsumable: { ap: 0.5 },
  DA_IonicSpark19_LargeASConsumable: { as: 0.5 },
  DA_IonicSpark19_LargeCritConsumable: { crit: 0.5 },
  DA_IonicSpark19_LargeHPConsumable: { hp: 0.5 },
};
export const ENCORE_IDS: ItemId[] = ['DA_IonicSpark19_LesserEncore', 'DA_IonicSpark19_GreaterEncore'];
/** Gu Feng 4 offers one of two scrolls, and only Gu Feng champions can hold them. */
export const BEAST_SCROLL_ID: ItemId = 'DA_Heavenscale19_DangerousItem';
export const PRAYER_SCROLL_ID: ItemId = 'DA_Heavenscale19_HeavenlyPrayer';
export const MAGNETIC_REMOVER_ID: ItemId = 'DA_Consumable_MagneticRemover';
export const REFORGER_ID: ItemId = 'DA_Consumable_Reforger';
export const LESSER_DUPLICATOR_ID: ItemId = 'DA_Consumable_LesserDuplicator';
export const CHAMPION_DUPLICATOR_ID: ItemId = 'DA_Consumable_ChampionDuplicator';
export const SPATULA_ID: ItemId = 'DA_Component_Spatula';
export const FRYING_PAN_ID: ItemId = 'DA_Component_FryingPan';
const MAGNETIC_REMOVER_ICON_URL =
  'https://raw.communitydragon.org/latest/game/assets/maps/particles/tft/item_icons/consumables/tft_item_consumable_itemremover.png';
const TRAIT_ITEM_ICONS = 'https://cdn.lolchess.gg/upload/images/items/';
const CONSUMABLE_DEFS: Array<{ id: ItemId; name: string; desc: string; color: string; iconEnv?: string }> = [
  { id: 'DA_Heartsteel19_Selector1', name: '최애 선택기 #1', desc: 'HEARTSTEEL 챔피언에게 사용하면 해당 챔피언이 최애가 되고 스킬이 강화됩니다.', color: '#ff5f87', iconEnv: `${TRAIT_ITEM_ICONS}Heartsteel19Selector1_1795599399-T_Heartsteel19_Selector1.jpg` },
  { id: 'DA_Heartsteel19_Selector2', name: '최애 선택기 #2', desc: '다른 HEARTSTEEL 멤버에게 사용해 스킬을 강화하세요.', color: '#ff9ab4', iconEnv: `${TRAIT_ITEM_ICONS}Heartsteel19Selector2_1795599407-T_Heartsteel19_Selector2.jpg` },
  { id: 'DA_IonicSpark19_SmallADConsumable', name: '대담한 주술', desc: 'Ionic Spark 챔피언에게 사용하면 공격력을 15% 부여합니다.', color: '#ff8a4a', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallADConsumable_1794996053-T_IonicSpark19_Critem_Large.jpg` },
  { id: 'DA_IonicSpark19_SmallAPConsumable', name: '열정의 주술', desc: 'Ionic Spark 챔피언에게 사용하면 주문력을 15% 부여합니다.', color: '#b98bff', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallAPConsumable_1794996312-T_IonicSpark19_APItem_Large.jpg` },
  { id: 'DA_IonicSpark19_SmallASConsumable', name: '활기찬 주술', desc: 'Ionic Spark 챔피언에게 사용하면 공격 속도를 12% 부여합니다.', color: '#ffd34a', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallASConsumable_1794996039-T_IonicSpark19_ASItem_Large.jpg` },
  { id: 'DA_IonicSpark19_SmallCritConsumable', name: '행운의 주술', desc: 'Ionic Spark 챔피언에게 사용하면 치명타 확률을 10% 부여합니다.', color: '#ff7a7a', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallCritConsumable_1794996266-T_IonicSpark19_Critem_Large.jpg` },
  { id: 'DA_IonicSpark19_SmallHPConsumable', name: '환희의 주술', desc: 'Ionic Spark 챔피언에게 사용하면 최대 체력을 15% 부여합니다.', color: '#7be08a', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallHPConsumable_1794996171-T_IonicSpark19_HPItemIcon_Large.jpg` },
  { id: 'DA_IonicSpark19_LargeAPConsumable', name: '대규모 마법 믹스', desc: 'Ionic Spark 챔피언에게 사용하면 주문력을 50% 부여합니다.', color: '#b98bff', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeAPConsumable_1794996208-T_IonicSpark19_APItem_Large.jpg` },
  { id: 'DA_IonicSpark19_LargeASConsumable', name: '대형 상어 칩', desc: 'Ionic Spark 챔피언에게 사용하면 공격 속도를 50% 부여합니다.', color: '#ffd34a', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeASConsumable_1794996247-T_IonicSpark19_ASItem_Large.jpg` },
  { id: 'DA_IonicSpark19_LargeCritConsumable', name: '대형 냥돌돌 가방', desc: 'Ionic Spark 챔피언에게 사용하면 치명타 확률을 50% 부여합니다.', color: '#ff7a7a', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeCritConsumable_1794996218-T_IonicSpark19_Critem_Large.jpg` },
  { id: 'DA_IonicSpark19_LargeHPConsumable', name: '크게 채 썬 셀러리', desc: 'Ionic Spark 챔피언에게 사용하면 최대 체력을 50% 부여합니다.', color: '#7be08a', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeHPConsumable_1794996235-T_IonicSpark19_HPItemIcon_Large.jpg` },
  { id: 'DA_IonicSpark19_LesserEncore', name: '작은 앙코르', desc: '3단계 이하 Ionic Spark 챔피언에게 사용하면 대기석에 동일한 1성 챔피언을 생성할 수 있습니다.', color: '#ff9ad8', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LesserEncore_1794996460-T_IonicSpark19_LesserEncore.jpg` },
  { id: 'DA_IonicSpark19_GreaterEncore', name: '앙코르', desc: 'Ionic Spark 챔피언에게 사용하면 대기석에 동일한 1성 챔피언을 생성할 수 있습니다.', color: '#ff9ad8', iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19GreaterEncore_1794996025-T_IonicSpark19_GreaterEncore.jpg` },
  {
    id: MAGNETIC_REMOVER_ID,
    name: '자석 제거기',
    desc: '챔피언의 모든 아이템을 제거합니다 (전투 중 장착 챔피언 불가)',
    color: '#ff5a6e',
    iconEnv: MAGNETIC_REMOVER_ICON_URL,
  },
  {
    id: REFORGER_ID,
    name: '재조합기',
    desc: '아이템 대기칸의 모든 아이템을 같은 등급의 다른 아이템으로 재조합합니다.',
    color: '#7fd7ff',
  },
  {
    id: LESSER_DUPLICATOR_ID,
    name: '하급 챔피언 복제기',
    desc: '3코스트 이하 챔피언 1명의 1성 복사본을 대기석에 생성합니다.',
    color: '#9be7a8',
  },
  {
    id: CHAMPION_DUPLICATOR_ID,
    name: '챔피언 복제기',
    desc: '챔피언 1명의 1성 복사본을 대기석에 생성합니다.',
    color: '#ffd773',
  },
];
for (const def of CONSUMABLE_DEFS) {
  ITEMS[def.id] = {
    id: def.id,
    name: def.name,
    shortStat: def.desc,
    desc: def.desc,
    iconUrl: def.iconEnv ? proxiedImgUrl(def.iconEnv) : undefined,
    color: def.color,
    isComponent: false,
    isConsumable: true,
  };
}
ITEMS[BEAST_SCROLL_ID] = {
  id: BEAST_SCROLL_ID,
  name: '야수의 두루마리',
  shortStat: '공격력 +20% · 주문력 +20% · 모든 피해 흡혈 +15% · 마나 재생 +3',
  desc: '즉시 플레이어 체력의 20%에 해당하는 경험치를 얻습니다. 모든 노래를 삼키는 야수가 게임이 끝날 때까지 전장에 그림자를 드리웁니다. 플레이어 대상 전투에서 2번 연속 패배하면 야수가 당신을 집어삼킵니다! 플레이어 대상 전투에서 승리하면 4의 경험치를 얻습니다. 10레벨에서는 200의 경험치를 얻습니다. 999의 경험치를 획득해 11레벨을 달성하면 야수를 계몽하고 천상의 힘을 얻습니다. 고풍 챔피언만 장착할 수 있습니다.',
  iconUrl: proxiedImgUrl(`${TRAIT_ITEM_ICONS}Heavenscale19DangerousItem_1794996450-T_Guofeng19_BeastScroll_ItemIcon.jpg`),
  color: '#c2453a', isComponent: false, isUnique: true, adPct: 0.2, apPct: 0.2, lifesteal: 0.15, manaRegen: 3,
};
ITEMS[PRAYER_SCROLL_ID] = {
  id: PRAYER_SCROLL_ID,
  name: '천상의 기도 두루마리',
  shortStat: '매 라운드 무작위 추천 아이템 1개 장착',
  desc: '매 라운드: 무작위 추천 아이템 1개 장착. 고풍 챔피언만 장착할 수 있습니다.',
  iconUrl: proxiedImgUrl(`${TRAIT_ITEM_ICONS}Heavenscale19HeavenlyPrayer_1794996434-T_Guofeng19_HeavenlyScroll_ItemIcon.jpg`),
  color: '#9de09a', isComponent: false, isUnique: true,
};
export const CONSUMABLE_ITEM_IDS: ItemId[] = [
  ...CONSUMABLE_DEFS.map((d) => d.id),
  ...EXTRA_ITEMS.filter((d) => d.kind === 'consumable' || d.kind === 'scissor').map((d) => d.apiName),
].filter((id, idx, arr) => ITEMS[id] && arr.indexOf(id) === idx);

function escapeRegExpLocal(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const AUGMENT_ITEM_NAMES = Object.values(ITEMS)
  .filter((i) => i.name.length >= 2)
  .sort((a, b) => b.name.length - a.name.length);

/** Parses only effects that are explicitly written in the real Riot augment description (no placeholder values). */
function parseAugmentEffects(raw: (typeof SET19_RAW.augments)[number]): AugmentEffects {
  const desc = raw.desc.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
  const id = raw.apiName;
  const eff: AugmentEffects = {};
  const grantItems = new Map<string, number>();
  const grantChamps: string[] = [];
  const grantStars: Record<string, 2> = {};
  const isRecurringBefore = (idx: number): boolean => {
    const before = desc.slice(Math.max(0, idx - 42), idx);
    if (/즉시 및|즉시\s/.test(before)) {
      // "즉시 및 다음 N번의 ..." still grants one copy immediately.
      if (/즉시 및/.test(before) && !/라운드마다/.test(before)) return false;
      if (/즉시 및 게임이 끝날 때까지 라운드마다/.test(before)) return false;
    }
    return /(?:매|각|다음\s*\d+번의)\s*(?:스테이지|라운드)\s*(?:시작|마다)|라운드마다|전투\s*\d+\s*(?:회|번)\s*(?:후|마다)/.test(before);
  };

  // 1. Named item / champion grants written as "..., X를 획득합니다."
  for (const m of desc.matchAll(/획득/g)) {
    const idx = m.index ?? 0;
    if (isRecurringBefore(idx)) continue;
    // The dots of "B.F. 대검" do not end a sentence.
    const chunkStart = Math.max(desc.replace(/B\.F\./g, 'BxFx').lastIndexOf('.', idx), desc.lastIndexOf('/', idx), desc.lastIndexOf('  ', idx));
    let work = desc.slice(chunkStart + 1, idx);
    if (!work || work.length > 140) continue;
    if (/무작위/.test(work) && /(?:완성 아이템|조합 아이템|상징|챔피언|유물|아이템)\s*\d*/.test(work)) {
      // Generic random rewards are handled below by category counts, not named grants.
    }
    for (const item of AUGMENT_ITEM_NAMES) {
      if (!work.includes(item.name)) continue;
      const re = new RegExp(`${escapeRegExpLocal(item.name)}\\s*(?:(\\d+)\\s*개)?`);
      const mm = work.match(re);
      if (!mm) continue;
      let count = 1;
      if (mm[1]) {
        const n = Number(mm[1]);
        if (Number.isFinite(n) && n > 0) count = n;
      }
      grantItems.set(item.id, (grantItems.get(item.id) ?? 0) + Math.min(10, count));
      work = work.replace(re, ' ');
    }
    const named = (text: string): string | undefined =>
      Object.values(CHAMPIONS).find((c) => !c.isPvE && (c.name === text || (text === '레나타' && c.id === 'DA_RenataGlasc19')))?.id;
    for (const token of work.split(/[,·]/)) {
      const clean = token.replace(/\s*(?:을|를|과|와)\s*$/, '').trim();
      // "키아나 2명", "2성 루시안", "세트와 이즈리얼".
      for (const part of named(clean) ? [clean] : clean.split(/[와과]\s+/)) {
        const m = part.trim().match(/^(2성\s*)?(.+?)(?:\s*(\d)\s*명)?$/);
        const champId = m && named(m[2]);
        if (!champId || grantChamps.includes(champId)) continue;
        for (let i = 0; i < Number(m[3] ?? 1); i++) grantChamps.push(champId);
        if (m[1]) grantStars[champId] = 2;
      }
    }
  }

  // 2. Gold / XP / free rolls / removals — only immediate, unconditional rewards.
  let gold = 0;
  for (const m of desc.matchAll(/(\d+)\s*골드/g)) {
    const idx = m.index ?? 0;
    if (isRecurringBefore(idx)) continue;
    const after = desc.slice(idx + m[0].length, idx + m[0].length + 12);
    if (/^(?:마다|당|를\s*모은|를\s*보유|를\s*획득할|가\s*필요|의\s*가치)/.test(after)) continue;
    const before = desc.slice(Math.max(0, idx - 14), idx);
    if (/(?:최대\s*이자|이자로|초과|모은\s*상태|보유\s*골드|최대)\s*$/.test(before)) continue;
    gold += Number(m[1]);
  }
  // Multiple gold values in one sentence usually describe different outcomes (e.g. coin flip);
  // keep only a single immediate grant when the sentence is conditional.
  if (gold > 0) eff.gold = Math.min(60, gold);

  if (id === 'DA_LevelUp') eff.xp = 8; // patch 19.2
  const xpMatch = desc.match(/(\d+)\s*경험치|경험치(?:를)?\s*(\d+)/);
  if (xpMatch && !isRecurringBefore(xpMatch.index ?? 0)) {
    const n = Number(xpMatch[1] ?? xpMatch[2]);
    if (Number.isFinite(n) && n > 0) eff.xp = (eff.xp ?? 0) + Math.min(40, n);
  }
  let freeRolls = 0;
  for (const m of desc.matchAll(/(?:무료 상점 새로고침|무료 새로고침|새로고침)\s*(?:을|를)?\s*(\d+)\s*회/g)) {
    const idx = m.index ?? 0;
    if (isRecurringBefore(idx)) continue;
    const before = desc.slice(Math.max(0, idx - 30), idx);
    if (/(?:도달하면|레벨\s*업하면|레벨\s*업할\s*때마다|승리\s*(?:후|시)|패배\s*(?:후|시)|전투\s*종료\s*시|매\s*라운드|라운드마다)\s*$/.test(before)) continue;
    freeRolls += Number(m[1]);
  }
  if (freeRolls > 0) eff.freeRolls = Math.min(20, freeRolls);

  const php = desc.match(/플레이어 체력(?:을|이)?\s*\+?(\d+)/);
  if (php) eff.playerHp = Math.min(100, Number(php[1]));

  // 3. Item / component / removals / emblem categories.
  let completed = 0;
  for (const m of desc.matchAll(/완성 아이템\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    completed += Number(m[1]);
  }
  completed += (desc.match(/완성 아이템 모루/g) ?? []).length;
  for (const m of desc.matchAll(/행운의 아이템 상자/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    const before = desc.slice(Math.max(0, (m.index ?? 0) - 6), m.index ?? 0);
    if (/찬란한\s*$/.test(before)) continue;
    completed += 1;
  }
  if (completed > 0) eff.completedItems = Math.min(4, completed);

  let components = 0;
  for (const m of desc.matchAll(/(?:무작위\s*)?조합 아이템\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    components += Number(m[1]);
  }
  components += (desc.match(/조합 아이템 모루/g) ?? []).length;
  if (components > 0) eff.components = Math.min(8, components);

  // Only Magnetic Removers use the generic remover count; Golden / regular Item Removers are named grants.
  const removerMatches = desc.match(/자석 제거기/g) ?? [];
  if (removerMatches.length > 0) eff.removers = Math.min(3, removerMatches.length);

  let randomEmblems = 0;
  for (const m of desc.matchAll(/무작위\s*(?:특성\s*)?상징\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    randomEmblems += Number(m[1]);
  }
  if (randomEmblems > 0) eff.randomEmblems = Math.min(4, randomEmblems);

  // 3b. Radiant items, Artifacts, and artifact anvils (real Set 19 wording).
  let radiantItems = 0;
  for (const m of desc.matchAll(/찬란한 아이템\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    radiantItems += Number(m[1]);
  }
  radiantItems += (desc.match(/찬란한 행운의 아이템 상자/g) ?? []).length;
  if (radiantItems > 0) eff.radiantItems = Math.min(5, radiantItems);
  if (/찬란한 아이템.*선택/.test(desc)) eff.radiantChoice = true;

  let artifacts = 0;
  for (const m of desc.matchAll(/무작위\s*유물 아이템(?:을|를)?\s*(\d+)?\s*개?/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    const after = desc.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 28);
    const before = desc.slice(Math.max(0, (m.index ?? 0) - 26), m.index ?? 0);
    if (/떨어지면|아래로|체력이\s*\d+\s*(?:아래|미만)/.test(before + after)) continue;
    artifacts += Number(m[1] ?? 1);
  }
  if (artifacts > 0) eff.artifacts = Math.min(3, artifacts);

  let artifactAnvils = 0;
  for (const m of desc.matchAll(/유물 모루\s*(\d+)?\s*개?/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    const before = desc.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
    if (/열면/.test(before)) continue;
    artifactAnvils += Number(m[1] ?? 1);
  }
  if (artifactAnvils > 0) eff.artifactAnvils = Math.min(3, artifactAnvils);
  if (/유물(?:\s*\d+\s*개\s*중\s*1개|\s*아이템\s*중\s*1개|\s*4개\s*중\s*1개)를?\s*선택/.test(desc)) {
    eff.artifactChoice = true;
  }

  // 4. Exact combat stat lines (only when the numbers are in the description).
  const tons = desc.match(/체력을\s*(\d+),\s*공격력을\s*(\d+)%,\s*주문력을\s*(\d+)%,\s*방어력을\s*(\d+),\s*마법 저항력을\s*(\d+),\s*공격 속도를\s*(\d+)%,\s*마나를\s*(\d+)/);
  if (tons) {
    eff.hp = Number(tons[1]);
    eff.adPct = Number(tons[2]) / 100;
    eff.apPct = Number(tons[3]) / 100;
    eff.armor = Number(tons[4]);
    eff.asPct = Number(tons[6]) / 100;
    eff.startMana = Number(tons[7]);
  }
  const giant = desc.match(/아군의 크기가 커져 체력을\s*(\d+),\s*최대 체력을\s*(\d+)%/);
  if (giant) {
    eff.hp = Number(giant[1]);
    eff.hpPct = Number(giant[2]) / 100;
  }
  const lotus = desc.match(/아군이 치명타 확률\s*(\d+)%,\s*치명타 피해량\s*(\d+)%/);
  if (lotus) {
    eff.critChance = Number(lotus[1]) / 100;
    eff.critDamage = Number(lotus[2]) / 100;
  }
  if (/정밀/.test(desc) && /(?:얻습니다|획득)/.test(desc)) eff.precision = true;
  const omni = desc.match(/모든 피해 흡혈을?\s*(\d+)%/);
  if (omni) eff.lifesteal = Number(omni[1]) / 100;
  const excess = desc.match(/최대\s*(\d+)의 피해를 흡수하는 보호막/);
  if (excess) eff.excessHealShield = Number(excess[1]);
  const trueDmg = desc.match(/(?:고정 피해|실제 피해)(?:를|가)?\s*\+?(\d+)%/);
  if (trueDmg) eff.trueDmgBonus = Number(trueDmg[1]) / 100;
  const teamSize = desc.match(/최대 팀 규모(?:가)?\s*\+?(\d+)/);
  if (teamSize) eff.teamSize = Number(teamSize[1]);

  // Special Set 19 cases where the wording mixes immediate and conditional rewards.
  if (/^DA_GoldenGamble/.test(id)) {
    eff.completedItems = undefined;
    eff.radiantItems = undefined;
    eff.gamble = true;
  }
  if (/^DA_LivingForge/.test(id)) {
    eff.artifactAnvils = 1;
  }
  if (id === 'DA_ForgedInStrength') {
    // Initial reward is only 1 artifact; completed item + 3 components are granted at 35 HP or less by the engine.
    eff.artifacts = 1;
    eff.completedItems = undefined;
    eff.components = undefined;
  }
  if (/^DA_NestingAnvils/.test(id)) {
    // Engine resolves the nested artifact anvil -> component anvil -> gold chain explicitly.
    eff.gold = undefined;
    eff.components = undefined;
    eff.artifactAnvils = 1;
  }
  if (id === 'DA_CaretakersFavor') {
    // Component anvil is granted at levels 5, 6, 7 and 8 by the engine.
    eff.components = undefined;
  }
  if (id === 'DA_WorldTour') {
    // Completed item anvil every 7 PvP combats is tracked by the engine.
    eff.completedItems = undefined;
  }
  // Real Set 19 hand-verified fixes where generic wording parsing over/under-counts.
  if (id === 'DA_ThreeFourTime') eff.freeRolls = 3;
  if (id === 'DA_FourFourTime') eff.freeRolls = 4;
  if (id === 'DA_CountingStars') eff.gold = 5;
  if (id === 'DA_BirthdayPresent') eff.gold = undefined;
  if (id === 'DA_CalculatedLoss') {
    eff.gold = undefined;
    eff.freeRolls = undefined;
  }
  if (id === 'DA_TradeSector') eff.gold = 2;
  if (id === 'DA_TradeSectorPlus') eff.gold = 8;
  if (id === 'DA_BlindBox') eff.gold = -5;
  if (id === 'DA_BlindBoxII') eff.gold = -8;
  if (id === 'DA_HedgeFund') eff.gold = 22;
  if (id === 'DA_BoosterPack' || id === 'DA_BoosterPackPlus' || id === 'DA_BoosterPackPlusPlus') eff.gold = undefined;
  if (id === 'DA_HardBargain') eff.playerHp = undefined;
  if (id === 'DA_ThreeStepsAhead') eff.components = undefined;
  if (id === 'DA_FeelingLucky') eff.gold = 12;
  if (id === 'DA_FeelingLuckyPlus') eff.gold = 18;
  if (id === 'DA_GoodFOURtune') eff.gold = 16;

  if (grantItems.size > 0) {
    eff.grantItems = Array.from(grantItems.entries()).map(([itemId, count]) => ({ itemId, count }));
  }
  if (eff.gamble && eff.grantItems) {
    // The Radiant chest from Golden Gamble is conditional (coin flip), handled by engine gamble logic.
    eff.grantItems = eff.grantItems.filter((g) => g.itemId !== 'DA_RadiantLuckyItemChest' && g.itemId !== 'DA_LuckyItemChest');
    if (eff.grantItems.length === 0) eff.grantItems = undefined;
  }
  // The manager meeting is granted by the engine.
  if (grantChamps.length > 0 && !id.startsWith('DA_Augment19_Manager_StakeholderMeeting')) {
    eff.grantChamps = grantChamps;
    if (Object.keys(grantStars).length > 0) eff.grantStars = grantStars;
  }
  return eff;
}

export function describeAugmentEffects(eff: AugmentEffects): string[] {
  const lines: string[] = [];
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  if (eff.gold) lines.push(`골드 +${eff.gold}`);
  if (eff.xp) lines.push(`경험치 +${eff.xp}`);
  if (eff.freeRolls) lines.push(`무료 새로고침 +${eff.freeRolls}`);
  if (eff.playerHp) lines.push(`플레이어 체력 +${eff.playerHp}`);
  if (eff.completedItems) lines.push(`완성 아이템 +${eff.completedItems}`);
  if (eff.components) lines.push(`조합 아이템 +${eff.components}`);
  if (eff.radiantItems) lines.push(`찬란한 아이템 +${eff.radiantItems}`);
  if (eff.radiantChoice) lines.push('찬란한 아이템 선택');
  if (eff.artifacts) lines.push(`유물 아이템 +${eff.artifacts}`);
  if (eff.artifactAnvils) lines.push(`유물 모루 +${eff.artifactAnvils}`);
  if (eff.artifactChoice) lines.push('유물 아이템 선택');
  if (eff.removers && !(eff.grantItems ?? []).some((g) => g.itemId.includes('Remover'))) {
    lines.push(`자석 제거기 +${eff.removers}`);
  }
  if (eff.randomEmblems) lines.push(`무작위 상징 +${eff.randomEmblems}`);
  if (eff.grantItems) {
    for (const g of eff.grantItems) {
      const n = ITEMS[g.itemId]?.name ?? g.itemId;
      lines.push(g.count > 1 ? `${n} ×${g.count}` : n);
    }
  }
  if (eff.grantChamps) {
    for (const cid of eff.grantChamps) {
      const c = CHAMPIONS[cid];
      if (c) lines.push(`${eff.grantStars?.[cid] ? '2성 ' : ''}${c.name} 획득`);
    }
  }
  if (eff.hp) lines.push(`아군 체력 +${eff.hp}`);
  if (eff.hpPct) lines.push(`아군 최대 체력 +${pct(eff.hpPct)}`);
  if (eff.adPct) lines.push(`아군 공격력 +${pct(eff.adPct)}`);
  if (eff.apPct) lines.push(`아군 주문력 +${pct(eff.apPct)}`);
  if (eff.ap) lines.push(`아군 주문력 +${eff.ap}`);
  if (eff.asPct) lines.push(`아군 공격 속도 +${pct(eff.asPct)}`);
  if (eff.startMana) lines.push(`아군 시작 마나 +${eff.startMana}`);
  if (eff.armor) lines.push(`아군 방어력/마법 저항력 +${eff.armor}`);
  if (eff.critChance) lines.push(`아군 치명타 확률 +${pct(eff.critChance)}`);
  if (eff.critDamage) lines.push(`아군 치명타 피해량 +${pct(eff.critDamage)}`);
  if (eff.lifesteal) lines.push(`아군 모든 피해 흡혈 +${pct(eff.lifesteal)}`);
  if (eff.durability) lines.push(`아군 내구력 +${pct(eff.durability)}`);
  if (eff.precision) lines.push('아군 정밀');
  if (eff.teamSize) lines.push(`최대 팀 규모 +${eff.teamSize}`);
  if (eff.trueDmgBonus) lines.push(`아군 고정 피해 +${pct(eff.trueDmgBonus)}`);
  if (eff.regenPct) lines.push(`아군 초당 체력 회복 +${pct(eff.regenPct)}`);
  return lines;
}

const AUG_TIER_COLOR: Record<AugmentTier, string> = {
  silver: '#b8c4d4',
  gold: '#f0c456',
  prismatic: '#6df5ef',
};

// Build ALL 355 real TFT Set 19 augments!
/** Parsed one-off rewards that are wrong for these augments (the gold or items arrive later, or conditionally). */
const PARSED_EFFECT_FIXES: Record<string, Partial<AugmentDef['effects']>> = {
  DA_Hustler: { gold: 3 },
  DA_19_AimHigh: { gold: 0 },
  DA_Kingslayer: { gold: 1 },
  DA_ComponentQuest: { gold: 1 },
  DA_IronAssets: { components: 0 },
  DA_Replication: { components: 0 },
  DA_WeStickTogether: { completedItems: 0 },
  DA_ExclusiveCustomization: { completedItems: 0 },
  DA_19_HeartsteelPrismaticTour: { completedItems: 0 },
  DA_19_IonicSparkPrismaticTour: { completedItems: 0 },
  DA_19_PentakillPrismaticTour: { completedItems: 0 },
  DA_LateGameSpecialist: { gold: 0 },
  DA_GoodForSomethingI: { gold: 0 },
  DA_Choreographer19_DanceParty: { gold: 0 },
  DA_BeltSmith1: { completedItems: 0, grantItems: [] },
  DA_BeltSmith2: { completedItems: 0, grantItems: [] },
  DA_Pilfer: { gold: 0, grantItems: [] },
  DA_ReunionShowI: { gold: 0 },
  DA_ReunionShowII: { gold: 0 },
  DA_SpeedyDoubleKill: { gold: 0 },
  DA_InfinityProtection: { grantItems: [] },
  DA_Swiftstriker19_DeathByAThousandCuts: { gold: 0, completedItems: 0 },
  DA_MaxBuild: { grantItems: [] },
  DA_BlindBoxPlus: { gold: -8 },
  DA_BlindBoxPlusPlus: { gold: -14 },
  DA_BlindBoxIIPlus: { gold: -12 },
  DA_Expedition: { gold: 0 },
  DA_ItsMeBaby: { gold: 0 },
  DA_Augment19_Manager_ManagementTrack: { gold: 0, grantItems: [{ itemId: 'DA_Manager19_Emblem', count: 1 }] },
  DA_Augment19_Manager_ManagementTrackPlus: { gold: 0, grantItems: [{ itemId: 'DA_Manager19_Emblem', count: 1 }] },
  DA_TrueDamage19_PainIntoPassion: { gold: 0 },
  DA_19_PyramidScheme: { gold: 0 },
  DA_BundleOShroomsGold: { xp: 0, freeRolls: 0 },
  DA_BundleOShroomsSilver: { xp: 0, freeRolls: 0 },
  DA_ComponentBuffet: { components: 1 },
  DA_SoloLeveling: { xp: 0, components: 0 },
  DA_Staffsmith: { completedItems: 0, grantItems: [] },
  DA_StaffSmith1: { completedItems: 0, grantItems: [] },
  DA_Swordsmith: { completedItems: 0, grantItems: [] },
  DA_SwordSmith1: { completedItems: 0, grantItems: [] },
  DA_TacticiansKitchen: { grantItems: [] },
  DA_WovenMagic: { components: 1 },
  DA_TimeSkip: { xp: 0 },
  DA_Pinata: { gold: 0, grantItems: [] },
  DA_ArmorStand: { grantItems: [] },
};

const PARSED_AUGMENTS: AugmentDef[] = SET19_RAW.augments.map((raw) => {
  const tier: AugmentTier =
    raw.tier === 'prismatic' ? 'prismatic' : raw.tier === 'gold' ? 'gold' : 'silver';
  return {
    id: raw.apiName,
    name: raw.name,
    desc: (raw.apiName === 'PrecisionandGrace' ? raw.desc.replace('?초', '4초').replace('?%', '30%') : raw.desc).replace(/최대: \?\//g, '최대: ').replace(/\n+/g, ' ').trim(),
    iconUrl: proxiedImgUrl(DDRAGON_TFT_AUGMENT_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    tier,
    category: raw.category,
    color: AUG_TIER_COLOR[tier],
    effects: parseAugmentEffects(raw),
  };
});

export const AUGMENTS: AugmentDef[] = PARSED_AUGMENTS.map((a) =>
  PARSED_EFFECT_FIXES[a.id] ? { ...a, effects: { ...a.effects, ...PARSED_EFFECT_FIXES[a.id] } } : a,
);

// XP needed to advance FROM level -> level+1
export const XP_TO_NEXT: Record<number, number> = {
  1: 2,
  2: 2,
  3: 6,
  4: 10,
  5: 20,
  6: 36,
  7: 60,
  8: 68,
  9: 68,
  10: 999,
};

// Standard TFT shop odds [1cost, 2cost, 3cost, 4cost, 5cost]
export const SHOP_ODDS: Record<number, [number, number, number, number, number]> = {
  1: [100, 0, 0, 0, 0],
  2: [100, 0, 0, 0, 0],
  3: [75, 25, 0, 0, 0],
  4: [55, 30, 15, 0, 0],
  5: [45, 33, 20, 2, 0],
  6: [30, 40, 25, 5, 0],
  7: [16, 30, 43, 10, 1],
  8: [15, 20, 32, 30, 3],
  9: [10, 17, 25, 33, 15],
  10: [5, 10, 20, 40, 25],
};

export const AI_NAMES: Array<{ name: string; color: string; avatarUrl: string }> = [
  {
    name: '프리즘 마에스트로',
    color: '#34d8cb',
    avatarUrl: proxiedImgUrl('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_choncc_classic_tier1.png')!,
  },
  {
    name: '리롤 장인 봇',
    color: '#64d17a',
    avatarUrl: proxiedImgUrl('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_balldragon_base_classic_tier1.png')!,
  },
  {
    name: '황금 이자왕',
    color: '#f0c75e',
    avatarUrl: proxiedImgUrl('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_sgcat_wizarddango_classic_tier1.png')!,
  },
  {
    name: '시너지 마스터',
    color: '#b855f0',
    avatarUrl: proxiedImgUrl('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_classic_tier1.png')!,
  },
  {
    name: '3성 사냥꾼',
    color: '#e06252',
    avatarUrl: proxiedImgUrl('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_darkstar_tier1.png')!,
  },
  {
    name: '네온 전략가',
    color: '#5ca9ff',
    avatarUrl: proxiedImgUrl('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_divine_tier1.png')!,
  },
  {
    name: '무대 지배자',
    color: '#f28238',
    avatarUrl: proxiedImgUrl('https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_bellswayer_classic_tier1.png')!,
  },
];

// TFT Set 19 (Prismatic Tour) round structure:
// - Stage 1 has 4 rounds: an opening round (Opening Encounter, NO carousel) + 3 PvE rounds.
// - Every stage from stage 2 has 7 rounds: 3 PvP, carousel at x-4, 2 PvP, PvE at x-7.
// - Augments are offered before 2-1, 3-2 and 4-2.
// Stage 1 and 2-1 timed on the live client (Set 19); an augment round has one clock for the choice and the planning.
export const ROUND_SCHEDULE: RoundScheduleEntry[] = [
  { stage: 1, round: 1, label: '1-1', type: 'opening', durationSec: 18 },
  { stage: 1, round: 2, label: '1-2', type: 'pve', pveName: '미니언 무리', durationSec: 5 },
  { stage: 1, round: 3, label: '1-3', type: 'pve', pveName: '미니언 정찰대', durationSec: 15 },
  { stage: 1, round: 4, label: '1-4', type: 'pve', pveName: '미니언 수호대', durationSec: 20 },
  { stage: 2, round: 1, label: '2-1', type: 'pvp', augmentBefore: 'prismatic', durationSec: 50 },
  { stage: 2, round: 2, label: '2-2', type: 'pvp', durationSec: 30 },
  { stage: 2, round: 3, label: '2-3', type: 'pvp', durationSec: 30 },
  { stage: 2, round: 4, label: '2-4', type: 'carousel', durationSec: 20 },
  { stage: 2, round: 5, label: '2-5', type: 'pvp', durationSec: 30 },
  { stage: 2, round: 6, label: '2-6', type: 'pvp', durationSec: 30 },
  { stage: 2, round: 7, label: '2-7', type: 'pve', pveName: '돌거북', durationSec: 30 },
  { stage: 3, round: 1, label: '3-1', type: 'pvp', durationSec: 30 },
  { stage: 3, round: 2, label: '3-2', type: 'pvp', augmentBefore: 'prismatic', durationSec: 50 },
  { stage: 3, round: 3, label: '3-3', type: 'pvp', durationSec: 30 },
  { stage: 3, round: 4, label: '3-4', type: 'carousel', durationSec: 20 },
  { stage: 3, round: 5, label: '3-5', type: 'pvp', durationSec: 30 },
  { stage: 3, round: 6, label: '3-6', type: 'pvp', durationSec: 30 },
  { stage: 3, round: 7, label: '3-7', type: 'pve', pveName: '어스름 늑대', durationSec: 30 },
  { stage: 4, round: 1, label: '4-1', type: 'pvp', durationSec: 30 },
  { stage: 4, round: 2, label: '4-2', type: 'pvp', augmentBefore: 'prismatic', durationSec: 50 },
  { stage: 4, round: 3, label: '4-3', type: 'pvp', durationSec: 30 },
  { stage: 4, round: 4, label: '4-4', type: 'carousel', durationSec: 20 },
  { stage: 4, round: 5, label: '4-5', type: 'pvp', durationSec: 30 },
  { stage: 4, round: 6, label: '4-6', type: 'pvp', durationSec: 30 },
  { stage: 4, round: 7, label: '4-7', type: 'pve', pveName: '칼날부리', durationSec: 30 },
  { stage: 5, round: 1, label: '5-1', type: 'pvp', durationSec: 30 },
  { stage: 5, round: 2, label: '5-2', type: 'pvp', durationSec: 30 },
  { stage: 5, round: 3, label: '5-3', type: 'pvp', durationSec: 30 },
  { stage: 5, round: 4, label: '5-4', type: 'carousel', durationSec: 20 },
  { stage: 5, round: 5, label: '5-5', type: 'pvp', durationSec: 30 },
  { stage: 5, round: 6, label: '5-6', type: 'pvp', durationSec: 30 },
  { stage: 5, round: 7, label: '5-7', type: 'pve', pveName: '구름 드래곤', durationSec: 30 },
  { stage: 6, round: 1, label: '6-1', type: 'pvp', durationSec: 30 },
  { stage: 6, round: 2, label: '6-2', type: 'pvp', durationSec: 30 },
  { stage: 6, round: 3, label: '6-3', type: 'pvp', durationSec: 30 },
  { stage: 6, round: 4, label: '6-4', type: 'carousel', durationSec: 20 },
  { stage: 6, round: 5, label: '6-5', type: 'pvp', durationSec: 30 },
  { stage: 6, round: 6, label: '6-6', type: 'pvp', durationSec: 30 },
  { stage: 6, round: 7, label: '6-7', type: 'pve', pveName: '장로 드래곤', durationSec: 30 },
  { stage: 7, round: 1, label: '7-1', type: 'pvp', durationSec: 30 },
  { stage: 7, round: 2, label: '7-2', type: 'pvp', durationSec: 30 },
  { stage: 7, round: 3, label: '7-3', type: 'pvp', durationSec: 30 },
  { stage: 7, round: 4, label: '7-4', type: 'carousel', durationSec: 20 },
  { stage: 7, round: 5, label: '7-5', type: 'pvp', durationSec: 30 },
  { stage: 7, round: 6, label: '7-6', type: 'pvp', durationSec: 30 },
  { stage: 7, round: 7, label: '7-7', type: 'pve', pveName: '협곡의 전령', durationSec: 30 },
];

// 1-cost champions that belong to the five Prismatic Tour headline bands.
const PRISMATIC_TOUR_TRAITS = new Set(['K/DA', '펜타킬', 'HEARTSTEEL', 'True Damage', 'Ionic Spark']);
export const PRISMATIC_TOUR_MEMBER_IDS: string[] = Object.values(CHAMPIONS)
  .filter((c) => !c.isPvE && c.cost === 1 && c.traits.some((t) => PRISMATIC_TOUR_TRAITS.has(t)))
  .map((c) => c.id);

export function pickPrismaticTourMembers(rng: () => number = Math.random, count = 3, locked: ReadonlySet<string> = new Set()): string[] {
  const members = PRISMATIC_TOUR_MEMBER_IDS.filter((id) => !locked.has(id));
  const pool = members.length >= count ? members : STANDARD_CHAMPION_IDS.filter((id) => CHAMPIONS[id].cost === 1 && !locked.has(id));
  return shuffleWith(pool, rng).slice(0, count);
}

// Real Set 19 (Prismatic Tour, patch 19.1b) Opening Encounters.
// Odds are the game-file roll weights: 8/6/5/4/3/2 out of 133 (6.02%, 4.51%, 3.76%, 3.01%, 2.26%, 1.50%).
// Baseline TFT start = 1 random 1-cost champion on the bench (no encounter override).
export const OPENING_ENCOUNTERS: OpeningEncounterDef[] = [
  {
    id: 'augment_crescendo',
    presenter: '말자하',
    name: '증강 크레센도',
    desc: '말자하가 이번 게임의 증강을 순서대로 실버, 골드, 프리즘으로 만듭니다.',
    weight: 8,
    augmentTiers: ['silver', 'gold', 'prismatic'],
  },
  {
    id: 'cheaper_levels',
    presenter: '잔나',
    name: '저렴한 레벨 업',
    desc: '잔나가 각 레벨에 필요한 경험치를 2 감소시킵니다.',
    weight: 8,
    xpDiscount: 2,
  },
  {
    id: 'golden_gala',
    presenter: '멜',
    name: '골드 향연',
    desc: '멜이 이번 게임의 모든 증강을 골드 등급으로 바꿉니다.',
    weight: 8,
    allAugmentTier: 'gold',
  },
  {
    id: 'scouting_party',
    presenter: '유미',
    name: '정찰대',
    desc: '이번 게임에서 증강 새로고침 +1회를 얻습니다.',
    weight: 8,
    augmentRerolls: 1,
  },
  {
    id: 'completed_item_anvil',
    presenter: '에코',
    name: '완성 아이템 모루',
    desc: '에코가 완성 아이템 모루를 제공합니다.',
    weight: 6,
    startCompletedAnvil: 1,
  },
  {
    id: 'component_anvils',
    presenter: '징크스',
    name: '조합 아이템 모루',
    desc: '징크스가 조합 아이템 모루 2개를 제공합니다.',
    weight: 6,
    startComponentAnvils: 2,
  },
  {
    id: 'gold_subscription',
    presenter: '일라오이',
    name: '골드 구독',
    desc: '일라오이가 매 스테이지 시작 시 골드를 제공합니다.',
    weight: 6,
    goldSubscription: true,
  },
  {
    id: 'golden_finale',
    presenter: '렐',
    name: '골드 대단원',
    desc: '렐이 이번 게임의 마지막 증강을 골드로 바꿉니다.',
    weight: 6,
    lastAugmentTier: 'gold',
  },
  {
    id: 'golden_prelude',
    presenter: '아리',
    name: '골드 전주곡',
    desc: '아리가 이번 게임의 첫 증강을 골드로 바꿉니다.',
    weight: 6,
    firstAugmentTier: 'gold',
  },
  {
    id: 'gwens_gifts',
    presenter: '그웬',
    name: '그웬의 선물',
    desc: '첫 공동 선택 2회 후 그웬이 플레이어에게 조합 아이템 1개와 재조합기 1개를 선물합니다.',
    weight: 6,
    gwenGift: true,
  },
  {
    id: 'item_forge',
    presenter: '알룬',
    name: '아이템 대장간',
    desc: '스테이지 3-3에 모든 플레이어가 무작위 완성 아이템 2개와 재조합기 2개를 획득합니다.',
    weight: 6,
    itemForge: true,
  },
  {
    id: 'reroll_subscription',
    presenter: '티모',
    name: '새로고침 구독',
    desc: '티모가 스테이지마다 무료 상점 새로고침을 제공합니다.',
    weight: 6,
    rerollSubscription: true,
  },
  {
    id: 'scuttle_party',
    presenter: '바위 게',
    name: '바위 게 파티',
    desc: '무대가 추가 전리품을 떨어뜨리는 게로 가득 찹니다!',
    weight: 6,
    scuttleParty: true,
  },
  {
    id: 'two_cost_start',
    presenter: '키아나',
    name: '2단계 시작',
    desc: '무작위 2단계 챔피언 1명을 보유한 상태로 게임을 시작합니다.',
    weight: 5,
    startChampion: { cost: 2, count: 1 },
  },
  {
    id: 'three_cost_start',
    presenter: '세라핀',
    name: '3단계 시작',
    desc: '무작위 3단계 챔피언 1명을 보유한 상태로 게임을 시작합니다.',
    weight: 5,
    startChampion: { cost: 3, count: 1 },
  },
  {
    id: 'upgraded_start',
    presenter: '코부코',
    name: '업그레이드된 시작',
    desc: '코부코가 시작 챔피언을 2성으로 업그레이드합니다.',
    weight: 5,
    startChampion: { cost: 1, count: 1, star: 2 },
  },
  {
    id: 'beat_drop',
    presenter: '브라움',
    name: '비트 발사',
    desc: '플레이어 체력이 40에 도달하면 브라움이 강력한 전리품을 제공합니다.',
    weight: 4,
    beatDrop: true,
  },
  {
    id: 'emblem_ensemble',
    presenter: '스미치',
    name: '상징 집결',
    desc: '스미치가 무작위 상징 3개로 여정의 시작을 알립니다.',
    weight: 4,
    startEmblems: 3,
  },
  {
    id: 'prismatic_finale',
    presenter: '누누와 윌럼프',
    name: '프리즘 대단원',
    desc: '누누와 윌럼프가 마지막 증강 라운드를 프리즘으로 만듭니다!',
    weight: 4,
    lastAugmentTier: 'prismatic',
  },
  {
    id: 'prismatic_opener',
    presenter: '아칼리',
    name: '프리즘 전주곡',
    desc: '아칼리가 이번 게임의 첫 증강을 프리즘으로 바꿉니다.',
    weight: 4,
    firstAugmentTier: 'prismatic',
  },
  {
    id: 'prismatic_party',
    presenter: '라칸',
    name: '프리즘 연회',
    desc: '라칸이 이번 게임의 모든 증강을 프리즘으로 바꿉니다.',
    weight: 4,
    allAugmentTier: 'prismatic',
  },
  {
    id: 'star_attraction',
    presenter: '리 신',
    name: '시선 집중',
    desc: '추천 아이템을 장착한 5코스트 챔피언을 획득합니다. 이 유닛은 스테이지 4-6부터 배치할 수 있습니다.',
    weight: 4,
    starAttraction: true,
  },
  {
    id: 'lucky_treasure',
    presenter: '문도 박사',
    name: '행운의 보물',
    desc: '스테이지 3-5에 모든 플레이어가 찬란한 행운의 아이템 상자 1개를 획득합니다.',
    weight: 3,
    luckyTreasure: true,
  },
  {
    id: 'prismatic_tour',
    presenter: '소나',
    name: '프리즘 투어',
    desc: '이번 게임에서 얻는 모든 증강이 프리즘 등급이 됩니다. 서로 다른 1단계 프리즘 투어 멤버 3명을 획득합니다.',
    weight: 3,
    startChampion: { cost: 1, count: 3, prismaticTour: true },
    allAugmentTier: 'prismatic',
  },
  {
    id: 'superstar',
    presenter: '자야',
    name: '슈퍼스타',
    desc: '전투 2회마다 시작 챔피언의 복사본을 하나 획득합니다.',
    weight: 2,
    superstar: true,
  },
];

export function rollOpeningEncounter(rng: () => number = Math.random): OpeningEncounterDef {
  const total = OPENING_ENCOUNTERS.reduce((sum, e) => sum + e.weight, 0);
  let r = rng() * total;
  for (const enc of OPENING_ENCOUNTERS) {
    r -= enc.weight;
    if (r < 0) return enc;
  }
  return OPENING_ENCOUNTERS[OPENING_ENCOUNTERS.length - 1];
}

export function getEncounterStartingChampions(
  enc: OpeningEncounterDef | null,
  rng: () => number = Math.random,
  locked: ReadonlySet<string> = new Set(),
): { ids: string[]; star: 1 | 2 | 3 } {
  const spec = enc?.startChampion ?? { cost: 1 as const, count: 1, star: 1 as const };
  const star = spec.star ?? 1;
  if (spec.prismaticTour) {
    return { ids: pickPrismaticTourMembers(rng, spec.count, locked), star };
  }
  const pool = STANDARD_CHAMPION_IDS.filter((id) => CHAMPIONS[id]?.cost === spec.cost && !locked.has(id));
  return { ids: shuffleWith(pool, rng).slice(0, Math.max(1, spec.count)), star };
}

// ---------------------------------------------------------------------------
// Shared live-match timeline: every client derives the same round, phase and
// countdown from a single server timestamp (`startedAt`).
// ---------------------------------------------------------------------------
export const LIVE_CAROUSEL_SEC = 14;
export const LIVE_OPENING_SEC = 18;
export const LIVE_COMBAT_SEC = 30;
/** The draft lets two players go at a time, lowest health first. */
export const CAROUSEL_RELEASE_STEP_SEC = 3.2;
export const carouselReleaseDelay = (place: number) => Math.floor(place / 2) * CAROUSEL_RELEASE_STEP_SEC;

export interface LiveTimelineState {
  index: number;
  phase: 'carousel' | 'planning' | 'combat' | 'done';
  remainingSec: number;
  totalSec: number;
}

export function getLiveTimelineState(elapsedSec: number): LiveTimelineState {
  let t = 0;
  for (let i = 0; i < ROUND_SCHEDULE.length; i++) {
    const e = ROUND_SCHEDULE[i];
    if (e.type === 'carousel' || e.type === 'opening') {
      const len = e.type === 'carousel' ? LIVE_CAROUSEL_SEC : LIVE_OPENING_SEC;
      if (elapsedSec < t + len) {
        return {
          index: i,
          phase: e.type === 'carousel' ? 'carousel' : 'planning',
          remainingSec: Math.max(0, t + len - elapsedSec),
          totalSec: len,
        };
      }
      t += len;
      continue;
    }
    const planLen = e.durationSec;
    const planEnd = t + planLen;
    const combatEnd = planEnd + LIVE_COMBAT_SEC;
    if (elapsedSec < planEnd) {
      return {
        index: i,
        phase: 'planning',
        remainingSec: Math.max(0, planEnd - elapsedSec),
        totalSec: planLen,
      };
    }
    if (elapsedSec < combatEnd) {
      return {
        index: i,
        phase: 'combat',
        remainingSec: Math.max(0, combatEnd - elapsedSec),
        totalSec: LIVE_COMBAT_SEC,
      };
    }
    t = combatEnd;
  }
  return {
    index: ROUND_SCHEDULE.length - 1,
    phase: 'done',
    remainingSec: 0,
    totalSec: 1,
  };
}

// Deterministic helpers so multiple clients derive the same match-ups and bot results.
export function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith<T>(list: T[], rng: () => number): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Shared carousel (2-4, 3-4, ...) offer generator — real Set 19 carousel item tables (LittleBuddyBot 19.1c/19.2b).
// Stage 2/3/4: 82% every basic component once, 15% all components + one duplicate, 3% random components.
// Stage 5: 50% full items / 24% +1 emblem / 15% +2 emblems / 10% +3 emblems / 1% Tactician items.
// Stage 6: 50% 4 full items + 4 components / 25% full items / 15% +2 emblems / 10% +3 emblems.
export function generateRandomCarouselOffers(rng: () => number = Math.random, stage = 2): CarouselOffer[] {
  const costMin = stage <= 2 ? 1 : stage === 3 ? 1 : stage === 4 ? 2 : 3;
  const costMax = stage <= 2 ? 2 : stage === 3 ? 3 : stage === 4 ? 4 : 5;
  const pool = Object.values(CHAMPIONS)
    .filter((c) => !c.isPvE && c.cost >= costMin && c.cost <= costMax && !SERAPHINE_FORM_IDS.includes(c.id))
    .map((c) => c.id);
  const fallbackPool = Object.values(CHAMPIONS).filter((c) => !c.isPvE && !SERAPHINE_FORM_IDS.includes(c.id)).map((c) => c.id);
  const champs = shuffleWith(pool.length >= 8 ? pool : fallbackPool, rng).slice(0, 8);

  const baseComps = Object.values(ITEMS)
    .filter((i) => i.isComponent && !/Spatula|FryingPan/.test(i.id) && !i.isConsumable)
    .map((i) => i.id);
  const fullItems = COMPLETED_ITEM_IDS.filter((cid) => ITEMS[cid] && !ITEMS[cid].isEmblem && !ITEMS[cid].isConsumable);
  const emblems = EMBLEM_ITEM_IDS.filter((eid) => ITEMS[eid]);
  const tacticianItems = ['DA_TacticiansCrown', 'DA_TacticiansCape', 'DA_TacticiansShield'].filter((tid) => ITEMS[tid]);
  const randomFull = (): ItemId => fullItems[Math.floor(rng() * fullItems.length) % fullItems.length] ?? baseComps[0];
  const randomEmblem = (): ItemId => emblems[Math.floor(rng() * emblems.length) % emblems.length] ?? baseComps[0];

  let itemIds: ItemId[] = [];
  const roll = rng();
  if (stage <= 4) {
    if (roll < 0.82) {
      itemIds = shuffleWith(baseComps, rng).slice(0, 8);
    } else if (roll < 0.97) {
      const dup = baseComps[Math.floor(rng() * baseComps.length) % baseComps.length];
      itemIds = shuffleWith([...baseComps, dup], rng).slice(0, 8);
    } else {
      itemIds = Array.from({ length: 8 }, () => baseComps[Math.floor(rng() * baseComps.length) % baseComps.length]);
    }
  } else if (stage === 5) {
    if (roll < 0.50) {
      itemIds = Array.from({ length: 8 }, randomFull);
    } else if (roll < 0.74) {
      itemIds = shuffleWith([...Array.from({ length: 7 }, randomFull), randomEmblem()], rng);
    } else if (roll < 0.89) {
      itemIds = shuffleWith([...Array.from({ length: 6 }, randomFull), randomEmblem(), randomEmblem()], rng);
    } else if (roll < 0.99) {
      itemIds = shuffleWith([...Array.from({ length: 5 }, randomFull), randomEmblem(), randomEmblem(), randomEmblem()], rng);
    } else {
      itemIds = Array.from({ length: 8 }, (_, i) => tacticianItems[i % Math.max(1, tacticianItems.length)] ?? randomFull());
    }
  } else {
    if (roll < 0.50) {
      const comps = shuffleWith(baseComps, rng).slice(0, 4);
      const full = Array.from({ length: 4 }, randomFull);
      itemIds = shuffleWith([...full, ...comps], rng);
    } else if (roll < 0.75) {
      itemIds = Array.from({ length: 8 }, randomFull);
    } else if (roll < 0.90) {
      itemIds = shuffleWith([...Array.from({ length: 6 }, randomFull), randomEmblem(), randomEmblem()], rng);
    } else {
      itemIds = shuffleWith([...Array.from({ length: 5 }, randomFull), randomEmblem(), randomEmblem(), randomEmblem()], rng);
    }
  }
  return champs.map((champId, idx) => ({
    id: `car_${idx}`,
    champId,
    itemId: itemIds[idx] ?? baseComps[idx % Math.max(1, baseComps.length)] ?? '',
    taken: false,
  }));
}

/** Mana (start/max) of each champion, from the live Set 19 stat table (patch 19.2b, lolchess.gg). */
const LIVE_MANA: Record<string, [number, number]> = {
  DA_Aphelios19: [50, 180],
  DA_Sona19: [0, 240],
  DA_Akali_TrueDamage19: [0, 50],
  DA_AkaliKDA19: [0, 45],
  DA_Neeko19: [0, 40],
  DA_Lillia19: [40, 100],
  DA_Sett19: [30, 90],
  DA_Elise19: [60, 120],
  DA_Yunara19: [50, 80],
  DA_Zoe19: [15, 90],
  DA_Ziggs19: [0, 50],
  DA_Katarina19: [0, 40],
  DA_Kayn19: [0, 30],
  DA_Kobuko19: [40, 90],
  DA_Taric19: [30, 90],
  DA_Gragas19: [30, 80],
  DA_Nasus19: [25, 75],
  DA_Lux19: [0, 40],
  DA_RenataGlasc19: [0, 45],
  DA_Renekton19: [60, 110],
  DA_Lucian19: [0, 20],
  DA_Lulu19: [0, 40],
  DA_Samira19: [0, 55],
  DA_Seraphine19_Indie: [0, 50],
  DA_Annie19: [20, 80],
  DA_Ashe19: [20, 60],
  DA_Ezreal19: [0, 35],
  DA_Illaoi19: [30, 90],
  DA_Jax19: [0, 30],
  DA_Camille19: [0, 40],
  DA_Karthus19: [10, 50],
  DA_Qiyana19: [0, 40],
  DA_Tristana19: [0, 55],
  DA_Galio19: [50, 120],
  DA_Draven19: [0, 60],
  DA_Malzahar19: [0, 55],
  DA_Bard19: [20, 80],
  DA_Braum19: [75, 135],
  DA_Briar19: [0, 30],
  DA_Viego19: [0, 40],
  DA_Senna19: [0, 20],
  DA_Swain19: [70, 120],
  DA_Syndra19: [0, 30],
  DA_Amumu19: [60, 120],
  DA_Ekko19: [30, 120],
  DA_Evelynn19: [0, 40],
  DA_Kaisa19: [0, 30],
  DA_KSante19: [70, 140],
  DA_Tibbers19: [40, 100],
  DA_Garen19: [30, 100],
  DA_Graves19: [0, 30],
  DA_Leona19: [60, 115],
  DA_Locke19: [0, 25],
  DA_Mel19: [0, 40],
  DA_Vayne19: [0, 50],
  DA_Shyvana19: [40, 100],
  DA_Thresh19: [40, 100],
  DA_19_Ahri: [0, 30],
  DA_Alune19: [20, 65],
  DA_Alistar19: [70, 155],
  DA_Yasuo19: [0, 30],
  DA_Wukong19: [40, 100],
  DA_Aurora19: [0, 60],
  DA_Yone19: [0, 50],
  DA_Yorick19: [50, 100],
  DA_Yuumi19: [0, 20],
  DA_Xayah19: [0, 60],
  DA_Zac19: [60, 110],
  DA_Jinx19: [30, 90],
  DA_Kayle19: [0, 50],
  DA_Gwen19: [0, 100],
  DA_Nunu19: [20, 75],
  DA_Nidalee19: [20, 45],
  DA_Rell19: [40, 100],
  DA_LeeSin19: [0, 50],
  DA_Mordekaiser19: [0, 60],
  DA_DrMundo19: [20, 80],
  DA_MissFortune19: [0, 50],
  DA_Vi19: [0, 50],
  DA_Vladimir19: [0, 40],
  DA_Janna19: [0, 45],
  DA_Zeri19: [0, 150],
  DA_Taliyah19: [0, 40],
  DA_TwistedFate19: [0, 50],
  DA_Teemo19: [0, 100],
  DA_Pyke19: [0, 30],
  DA_BaronNashor19: [80, 120],
  DA_Rakan19: [0, 55],
};
for (const [id, [startMana, maxMana]] of Object.entries(LIVE_MANA)) {
  if (CHAMPIONS[id]) Object.assign(CHAMPIONS[id], { startMana, maxMana });
}
// Patch 19.2: Aphelios attack damage 60 → 65.
if (CHAMPIONS.DA_Aphelios19) Object.assign(CHAMPIONS.DA_Aphelios19, { ad: 65, adByStar: [65, 98, 146] });

/** Combat role of each champion (live Set 19 champion table). */
const LIVE_ROLES: Record<string, string> = {
  APTank: 'Alistar Amumu Annie Braum DrMundo Ekko Elise Galio Gragas Illaoi Kennen Kobuko Leona Lillia Nasus Rell Shyvana Swain Taric Thresh Yorick Zac',
  ADTank: 'Garen KSante Olaf Renekton Sett Tibbers Wukong',
  APFighter: 'Akali_TrueDamage Evelynn Gwen Jax Katarina Mordekaiser Nidalee Vladimir',
  ADFighter: 'BaronNashor Camille Graves Kayn LeeSin Pyke Qiyana Vi Viego Yasuo Yone',
  ADReaper: 'AkaliKDA Briar',
  APReaper: 'Locke Rakan',
  APCarry: 'Bard Kayle TwistedFate Ziggs',
  ADCarry: 'Aphelios Ashe Jinx Kaisa Vayne Yunara',
  APCaster: '_Ahri Alune Aurora Janna Karthus Lulu Lux Malzahar Mel Neeko RenataGlasc Syndra Taliyah Teemo Yuumi Zoe Seraphine',
  ADCaster: 'Draven Ezreal Lucian MissFortune Samira Senna Tristana Varus Xayah Zeri',
  HSpecialist: 'Gnar',
  ADSpecialist: 'Jhin Smeech',
  APSpecialist: 'Nunu Sona',
};
for (const [key, names] of Object.entries(LIVE_ROLES)) {
  const kind = key.replace(/^(AP|AD|H)/, '').toLowerCase() as ChampionRole;
  const damage = key.startsWith('AP') ? 'ap' : key.startsWith('AD') ? 'ad' : 'hybrid';
  for (const n of names.split(' ')) {
    const ids =
      n === '_Ahri' ? ['DA_19_Ahri'] : n === 'Seraphine' ? ['DA_Seraphine19_Indie', 'SeraphineRisingStar', 'SeraphineSuperstar'] : [`DA_${n.includes('_') ? n.replace('_TrueDamage', '_TrueDamage19') : `${n}19`}`];
    for (const id of ids) if (CHAMPIONS[id]) Object.assign(CHAMPIONS[id], { role: kind, roleDamage: damage });
  }
}
// Passive-only champions have no mana bar; Gnar and Smeech count to a small number instead of using mana.
for (const [id, maxMana] of [['DA_Olaf19', 0], ['DA_Kennen19', 0], ['DA_Gnar19', 3], ['DA_Jhin19', 4], ['DA_Smeech19', 4]] as const) {
  if (CHAMPIONS[id]) Object.assign(CHAMPIONS[id], { maxMana, startMana: 0 });
}
// Producer Sona never attacks and covers the whole board.
if (CHAMPIONS.DA_Sona19) Object.assign(CHAMPIONS.DA_Sona19, { range: 10 });

/** Role rules: mana per attack and mana per second (tftips / tftraits, Set 19). */
export const ROLE_LABEL: Record<ChampionRole, string> = {
  tank: '탱커',
  fighter: '전사',
  reaper: '사신',
  carry: '원거리 딜러',
  caster: '마법사',
  specialist: '전문가',
};
export const ROLE_RULE: Record<ChampionRole, string> = {
  tank: '기본 공격 시 마나 5 · 피해를 받으면 마나 획득 · 대상으로 지정될 확률 증가',
  fighter: '기본 공격 시 마나 10 · 스테이지에 따라 공격 속도 5~30%',
  reaper: '기본 공격 시 마나 10 · 현재 대상이 아닌 적에게 받는 피해 15% 감소',
  carry: '기본 공격 시 마나 10',
  caster: '기본 공격 시 마나 7 · 마나 재생 +2',
  specialist: '고유한 방식으로 자원 획득',
};
/** Champions whose physical skill numbers scale with Attack Damage alone; other AD skills add 10% from Ability Power. */
export const PURE_AD_SKILLS = new Set(['DA_BaronNashor19', 'DA_Briar19', 'DA_Garen19', 'DA_Gnar19', 'DA_KSante19', 'DA_Pyke19', 'DA_Smeech19', 'DA_Vayne19', 'DA_Vi19', 'DA_Wukong19', 'DA_Yone19', 'DA_Ashe19', 'DA_Yasuo19']);
export const ROLE_ATTACK_MANA: Record<ChampionRole, number> = { tank: 5, fighter: 10, reaper: 10, carry: 10, caster: 7, specialist: 0 };
