import { SET19_RAW } from './set19Raw';
import {
  Archetype,
  AugmentDef,
  AugmentEffects,
  AugmentTier,
  ChampionDef,
  ChampionPalette,
  ItemDef,
  ItemId,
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

// Build ALL 50 real Set 19 traits keyed by Korean name (matching champ.traits[])
export const TRAITS: Record<TraitId, TraitDef> = {};
for (const raw of SET19_RAW.traits) {
  const breakpoints = uniqueSorted(raw.effects.map((e) => e.minUnits));
  const cleanDesc = raw.desc.replace(/\s+/g, ' ').trim();
  TRAITS[raw.name] = {
    id: raw.name,
    apiName: raw.apiName,
    name: raw.name,
    shortDesc: cleanDesc,
    iconUrl: proxiedImgUrl(raw.iconUrl),
    color: TRAIT_COLOR_MAP[raw.name] ?? hashColor(raw.name),
    breakpoints,
    bonuses: breakpoints.map((bp) => `${bp}명 활성화`),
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

// Build ALL 96 real Set 19 champions
export const CHAMPIONS: Record<string, ChampionDef> = {};
for (const c of SET19_RAW.champions) {
  // Patch 19.2 mid-patch balance correction (Riot, 2026-12-18).
  const baseAd = c.apiName === 'DA_Aphelios19' ? 65 : c.stats.damage;
  const traits = c.traits.filter((t) => Boolean(TRAITS[t]));
  const primaryTrait = traits[0] ?? '';
  const pal = PALETTE_PRESETS[primaryTrait] ?? PALETTE_PRESETS.default;
  const archetype = inferArchetype(c.name, traits, c.stats.range);
  const dmgTypeRaw = c.ability.damageType;
  const damageType: 'physical' | 'magic' | 'true' =
    dmgTypeRaw === 'magic' ? 'magic' : dmgTypeRaw === 'true' ? 'true' : 'physical';
  const rawBaseDmg = c.ability.baseDamage ?? [];
  const rawBaseShield = c.ability.baseShieldOrHeal ?? [];
  const baseDmgTuple: [number, number, number] = [
    Number(rawBaseDmg[0]) || Math.round(c.stats.damage * 2.5),
    Number(rawBaseDmg[1]) || Math.round((Number(rawBaseDmg[0]) || c.stats.damage * 2.5) * 1.5),
    Number(rawBaseDmg[2]) || Math.round((Number(rawBaseDmg[0]) || c.stats.damage * 2.5) * 2.25),
  ];
  const baseShieldTuple: [number, number, number] = [
    Number(rawBaseShield[0]) || baseDmgTuple[0],
    Number(rawBaseShield[1]) || baseDmgTuple[1],
    Number(rawBaseShield[2]) || baseDmgTuple[2],
  ];
  const vars = c.ability.variables as { hpByStar?: readonly number[]; adByStar?: readonly number[] } | undefined;
  const hpByStar: [number, number, number] = [
    Number(vars?.hpByStar?.[0]) || c.stats.hp,
    Number(vars?.hpByStar?.[1]) || Math.round(c.stats.hp * 1.8),
    Number(vars?.hpByStar?.[2]) || Math.round(c.stats.hp * 3.24),
  ];
  const adByStar: [number, number, number] = [
    c.apiName === 'DA_Aphelios19' ? baseAd : Number(vars?.adByStar?.[0]) || baseAd,
    c.apiName === 'DA_Aphelios19' ? Math.round(baseAd * 1.5) : Number(vars?.adByStar?.[1]) || Math.round(baseAd * 1.5),
    c.apiName === 'DA_Aphelios19' ? Math.round(baseAd * 2.25) : Number(vars?.adByStar?.[2]) || Math.round(baseAd * 2.25),
  ];

  CHAMPIONS[c.apiName] = {
    id: c.apiName,
    apiName: c.apiName,
    name: c.name,
    title: traits.join(' · ') || '프리즘 투어',
    cost: c.cost,
    traits,
    archetype,
    portraitUrl: proxiedImgUrl(c.iconUrl),
    fallbackPortraitUrl: getDDragonPortraitUrl(c.apiName),
    shopSplashUrl: getDDragonCenteredUrl(c.apiName),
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
    spellDesc: c.ability.desc.replace(/\(\)/g, '').replace(/\n+/g, ' ').trim(),
    spellIconUrl: proxiedImgUrl(c.ability.iconUrl),
    spellKind: inferSpellKind(archetype, c.ability.desc, c.stats.range),
    spellPower: baseDmgTuple[0],
    baseDamage: baseDmgTuple,
    baseShieldOrHeal: baseShieldTuple,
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
  hp: 340,
  ad: 34,
  ap: 100,
  armor: 15,
  mr: 15,
  attackSpeed: 0.62,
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

export const DEFAULT_CHAMPION_ID = CHAMPIONS.DA_Gnar19 ? 'DA_Gnar19' : Object.keys(CHAMPIONS)[0];

export const PLAYABLE_CHAMPION_IDS = Object.values(CHAMPIONS)
  .filter((c) => !c.isPvE)
  .map((c) => c.id);

export const STANDARD_CHAMPION_IDS = Object.values(CHAMPIONS)
  .filter((c) => !c.isPvE && c.cost >= 1 && c.cost <= 5)
  .map((c) => c.id);

export const SEVEN_COST_CHAMPION_IDS = Object.values(CHAMPIONS)
  .filter((c) => !c.isPvE && c.cost === 7)
  .map((c) => c.id);

// Parse real Korean item stats cleanly from Set 19 descriptions
function parseItemStats(desc: string, isComponent: boolean): Partial<ItemDef> {
  const out: Partial<ItemDef> = {};
  const adMatch = desc.match(/공격력\s*\+?(\d+)/);
  if (adMatch) out.ad = Number(adMatch[1]) * (isComponent ? 1 : 1.0);
  const apMatch = desc.match(/주문력\s*\+?(\d+)/);
  if (apMatch) out.ap = Number(apMatch[1]);
  const hpMatch = desc.match(/체력\s*\+?(\d+)/);
  if (hpMatch) out.hp = Number(hpMatch[1]);
  const armorMatch = desc.match(/방어력\s*(?:및 마법 저항력\s*)?\+?(\d+)/);
  if (armorMatch) out.armor = Number(armorMatch[1]);
  const mrMatch = desc.match(/마법 저항력\s*\+?(\d+)/);
  if (mrMatch) out.mr = Number(mrMatch[1]);
  const asMatch = desc.match(/공격 속도\s*\+?(\d+)%/);
  if (asMatch) out.attackSpeed = Number(asMatch[1]) / 100;
  const manaMatch = desc.match(/마나\s*\+?(\d+)(?!%)/);
  if (manaMatch) out.startMana = Number(manaMatch[1]);
  const critMatch = desc.match(/치명타 확률\s*\+?(\d+)%/);
  if (critMatch) out.critChance = Number(critMatch[1]) / 100;
  if (/모든 피해 흡혈|흡혈/.test(desc)) out.lifesteal = 0.2;
  // Provide clean baseline stats for completed items whose desc is passive-only
  if (!isComponent && Object.keys(out).length === 0) {
    out.hp = 150;
    out.ad = 12;
    out.ap = 12;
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

// Build ALL 65 real TFT Set 19 items
export const ITEMS: Record<ItemId, ItemDef> = {};
for (const raw of SET19_RAW.items) {
  const parsed = parseItemStats(raw.desc, raw.isComponent);
  const comp = raw.composition.length === 2 ? ([raw.composition[0], raw.composition[1]] as [ItemId, ItemId]) : undefined;
  const shortLine = raw.desc.replace(/\n+/g, ' ').trim();
  ITEMS[raw.apiName] = {
    id: raw.apiName,
    name: raw.name,
    shortStat: shortLine.length > 56 ? `${shortLine.slice(0, 56)}…` : shortLine,
    iconUrl: proxiedImgUrl(raw.iconUrl),
    color: ITEM_COLORS[raw.apiName] ?? (raw.isEmblem ? '#d98cff' : raw.isComponent ? '#9ec0db' : '#f0c456'),
    isComponent: raw.isComponent,
    isEmblem: raw.isEmblem,
    recipe: comp,
    ...parsed,
  };
}

export const ITEM_RECIPES: Record<string, string> = { ...SET19_RAW.recipes };

export const COMPONENT_ITEM_IDS: ItemId[] = SET19_RAW.items
  .filter((i) => i.isComponent && !/Spatula|FryingPan/.test(i.apiName))
  .map((i) => i.apiName);

export const COMPLETED_ITEM_IDS: ItemId[] = SET19_RAW.items
  .filter((i) => !i.isComponent && !i.isEmblem)
  .map((i) => i.apiName);

function parseAugmentEffects(raw: (typeof SET19_RAW.augments)[number]): AugmentEffects {
  const desc = raw.desc;
  const rawEff = (raw.effects ?? {}) as Record<string, number | undefined>;
  const eff: AugmentEffects = {};
  const goldMatch = desc.match(/(\d+)\s*골드/);
  if (goldMatch) eff.gold = Number(goldMatch[1]);
  else if (typeof rawEff.gold === 'number') eff.gold = rawEff.gold;

  const xpMatch = desc.match(/경험치\s*\+?(\d+)/);
  if (xpMatch) eff.xp = Number(xpMatch[1]);
  else if (typeof rawEff.xp === 'number') eff.xp = rawEff.xp;

  if (typeof rawEff.componentDrops === 'number') eff.components = rawEff.componentDrops;
  if (typeof rawEff.bonusHp === 'number') eff.hp = rawEff.bonusHp;
  if (typeof rawEff.attackSpeedPct === 'number') eff.asPct = rawEff.attackSpeedPct;

  const rerollMatch = desc.match(/새로고침\s*(\d+)\s*회/);
  if (rerollMatch) eff.rerolls = Number(rerollMatch[1]);

  const playerHpMatch = desc.match(/플레이어 체력\s*(\d+)/);
  if (playerHpMatch) eff.playerHp = Number(playerHpMatch[1]);

  const teamHpMatch = desc.match(/체력(?:이)?\s*\+?(\d+)/);
  if (teamHpMatch && !playerHpMatch) eff.hp = Math.min(450, Number(teamHpMatch[1]));

  const adMatch = desc.match(/공격력(?:이)?\s*\+?(\d+)%/);
  if (adMatch) eff.adPct = Math.min(40, Number(adMatch[1])) / 100;

  const apMatch = desc.match(/주문력(?:이)?\s*\+?(\d+)/);
  if (apMatch) eff.ap = Math.min(60, Number(apMatch[1]));

  const asMatch = desc.match(/공격 속도(?:가)?\s*\+?(\d+)%/);
  if (asMatch) eff.asPct = Math.min(45, Number(asMatch[1])) / 100;

  const manaMatch = desc.match(/마나(?:가)?\s*\+?(\d+)/);
  if (manaMatch) eff.startMana = Math.min(40, Number(manaMatch[1]));

  const armorMatch = desc.match(/방어력(?:이)?\s*\+?(\d+)/);
  if (armorMatch) eff.armor = Math.min(60, Number(armorMatch[1]));

  if (/완성 아이템/.test(desc)) eff.completedItems = /2개/.test(desc) ? 2 : 1;
  if (/조합 아이템|무작위 조합/.test(desc)) eff.components = /3개/.test(desc) ? 3 : /2개/.test(desc) ? 2 : 1;

  // Give fair baseline bonus when an augment describes a complex Riot quest
  if (Object.keys(eff).length === 0) {
    if (raw.tier === 'prismatic') {
      eff.gold = 16;
      eff.hp = 160;
      eff.adPct = 0.12;
      eff.ap = 20;
    } else if (raw.tier === 'gold') {
      eff.gold = 10;
      eff.hp = 90;
      eff.ap = 12;
    } else {
      eff.gold = 6;
      eff.hp = 60;
    }
  }
  return eff;
}

const AUG_TIER_COLOR: Record<AugmentTier, string> = {
  silver: '#b8c4d4',
  gold: '#f0c456',
  prismatic: '#6df5ef',
};

// Build ALL 355 real TFT Set 19 augments!
export const AUGMENTS: AugmentDef[] = SET19_RAW.augments.map((raw) => {
  const tier: AugmentTier =
    raw.tier === 'prismatic' ? 'prismatic' : raw.tier === 'gold' ? 'gold' : 'silver';
  return {
    id: raw.apiName,
    name: raw.name,
    desc: raw.desc.replace(/\n+/g, ' ').trim(),
    iconUrl: proxiedImgUrl(raw.iconUrl),
    tier,
    category: raw.category,
    color: AUG_TIER_COLOR[tier],
    effects: parseAugmentEffects(raw),
  };
});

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

export const ROUND_SCHEDULE: RoundScheduleEntry[] = [
  { stage: 1, round: 1, label: '1-1', type: 'carousel', durationSec: 22 },
  { stage: 1, round: 2, label: '1-2', type: 'pve', pveName: '미니언 무리', durationSec: 25 },
  { stage: 1, round: 3, label: '1-3', type: 'pve', pveName: '미니언 정찰대', durationSec: 25 },
  { stage: 1, round: 4, label: '1-4', type: 'pve', pveName: '미니언 수호대', durationSec: 25 },
  { stage: 2, round: 1, label: '2-1', type: 'pvp', augmentBefore: 'silver', durationSec: 28 },
  { stage: 2, round: 2, label: '2-2', type: 'pvp', durationSec: 28 },
  { stage: 2, round: 3, label: '2-3', type: 'pvp', durationSec: 28 },
  { stage: 2, round: 4, label: '2-4', type: 'pvp', durationSec: 28 },
  { stage: 2, round: 5, label: '2-5', type: 'pvp', durationSec: 28 },
  { stage: 2, round: 6, label: '2-6', type: 'pvp', durationSec: 28 },
  { stage: 2, round: 7, label: '2-7', type: 'pve', pveName: '돌거북', durationSec: 25 },
  { stage: 3, round: 1, label: '3-1', type: 'pvp', durationSec: 28 },
  { stage: 3, round: 2, label: '3-2', type: 'pvp', augmentBefore: 'gold', durationSec: 28 },
  { stage: 3, round: 3, label: '3-3', type: 'pvp', durationSec: 28 },
  { stage: 3, round: 4, label: '3-4', type: 'pvp', durationSec: 28 },
  { stage: 3, round: 5, label: '3-5', type: 'pvp', durationSec: 28 },
  { stage: 3, round: 6, label: '3-6', type: 'pvp', durationSec: 28 },
  { stage: 3, round: 7, label: '3-7', type: 'pve', pveName: '칼날부리', durationSec: 25 },
  { stage: 4, round: 1, label: '4-1', type: 'pvp', durationSec: 28 },
  { stage: 4, round: 2, label: '4-2', type: 'pvp', augmentBefore: 'prismatic', durationSec: 28 },
  { stage: 4, round: 3, label: '4-3', type: 'pvp', durationSec: 28 },
  { stage: 4, round: 4, label: '4-4', type: 'pvp', durationSec: 28 },
  { stage: 4, round: 5, label: '4-5', type: 'pvp', durationSec: 28 },
  { stage: 4, round: 6, label: '4-6', type: 'pvp', durationSec: 28 },
  { stage: 4, round: 7, label: '4-7', type: 'pve', pveName: '어스름 늑대', durationSec: 25 },
  { stage: 5, round: 1, label: '5-1', type: 'pvp', durationSec: 30 },
  { stage: 5, round: 2, label: '5-2', type: 'pvp', durationSec: 30 },
  { stage: 5, round: 3, label: '5-3', type: 'pvp', durationSec: 30 },
];
