export type PenguSkinId = 'classic' | 'royal' | 'prismatic' | 'crimson' | 'glacier' | 'obsidian';
export type PenguAuraId = 'none' | 'hextech' | 'gold' | 'prismatic' | 'ruby';
export type PenguAccessoryId = 'none' | 'crown' | 'halo';

export interface PenguCustomization {
  skin: PenguSkinId;
  star: 1 | 2 | 3;
  aura: PenguAuraId;
  accessory: PenguAccessoryId;
}

export interface PenguSkinPreset {
  id: PenguSkinId;
  label: string;
  swatch: string;
  tint: string;
  emissive: string;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
}

export interface PenguAuraPreset {
  id: PenguAuraId;
  label: string;
  color: string;
  secondary?: string;
}

export const PENGU_SKIN_PRESETS: readonly PenguSkinPreset[] = [
  {
    id: 'classic',
    label: '기본 깃털',
    swatch: '#274878',
    tint: '#ffffff',
    emissive: '#000000',
    emissiveIntensity: 0,
    metalness: 0.14,
    roughness: 0.62,
  },
  {
    id: 'royal',
    label: '로얄 골드',
    swatch: '#e8b948',
    tint: '#ffe59c',
    emissive: '#9c6e14',
    emissiveIntensity: 0.28,
    metalness: 0.42,
    roughness: 0.36,
  },
  {
    id: 'prismatic',
    label: '프리즘 스타',
    swatch: '#8f7cff',
    tint: '#d9ebff',
    emissive: '#7c5cff',
    emissiveIntensity: 0.34,
    metalness: 0.38,
    roughness: 0.3,
  },
  {
    id: 'crimson',
    label: '혈월 크림슨',
    swatch: '#cf3a4a',
    tint: '#ffa3ad',
    emissive: '#8f1c2a',
    emissiveIntensity: 0.3,
    metalness: 0.24,
    roughness: 0.42,
  },
  {
    id: 'glacier',
    label: '빙하 사파이어',
    swatch: '#42a8e8',
    tint: '#c4e8ff',
    emissive: '#1b6ca8',
    emissiveIntensity: 0.32,
    metalness: 0.26,
    roughness: 0.32,
  },
  {
    id: 'obsidian',
    label: '옵시디언',
    swatch: '#2c3645',
    tint: '#8494ab',
    emissive: '#1c2638',
    emissiveIntensity: 0.24,
    metalness: 0.5,
    roughness: 0.34,
  },
];

export const PENGU_AURA_PRESETS: readonly PenguAuraPreset[] = [
  { id: 'none', label: '없음', color: '#495866' },
  { id: 'hextech', label: '헥스텍', color: '#34e0d6' },
  { id: 'gold', label: '황금', color: '#ffd452' },
  { id: 'prismatic', label: '프리즘', color: '#b78cff', secondary: '#6ff3ff' },
  { id: 'ruby', label: '루비', color: '#ff5268' },
];

export const PENGU_ACCESSORY_PRESETS: ReadonlyArray<{ id: PenguAccessoryId; label: string }> = [
  { id: 'none', label: '기본' },
  { id: 'crown', label: '황금 왕관' },
  { id: 'halo', label: '프리즘 후광' },
];

export const DEFAULT_PENGU_CUSTOMIZATION: PenguCustomization = {
  skin: 'classic',
  star: 1,
  aura: 'hextech',
  accessory: 'none',
};

const STORAGE_KEY = 'tft_pengu_custom_v1';

export function getPenguSkinPreset(id: PenguSkinId): PenguSkinPreset {
  return PENGU_SKIN_PRESETS.find((p) => p.id === id) ?? PENGU_SKIN_PRESETS[0];
}

export function getPenguAuraPreset(id: PenguAuraId): PenguAuraPreset {
  return PENGU_AURA_PRESETS.find((p) => p.id === id) ?? PENGU_AURA_PRESETS[0];
}

export function getPenguStarScale(star: 1 | 2 | 3): number {
  return star === 3 ? 1.28 : star === 2 ? 1.14 : 1.0;
}

export function sanitizePenguCustomization(raw: unknown): PenguCustomization {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PENGU_CUSTOMIZATION };
  const obj = raw as Partial<Record<keyof PenguCustomization, unknown>>;
  const skin = PENGU_SKIN_PRESETS.some((p) => p.id === obj.skin)
    ? (obj.skin as PenguSkinId)
    : DEFAULT_PENGU_CUSTOMIZATION.skin;
  const star: 1 | 2 | 3 = obj.star === 2 ? 2 : obj.star === 3 ? 3 : 1;
  const aura = PENGU_AURA_PRESETS.some((p) => p.id === obj.aura)
    ? (obj.aura as PenguAuraId)
    : DEFAULT_PENGU_CUSTOMIZATION.aura;
  const accessory: PenguAccessoryId =
    obj.accessory === 'crown' || obj.accessory === 'halo' ? obj.accessory : 'none';
  return { skin, star, aura, accessory };
}

export function loadPenguCustomization(): PenguCustomization {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PENGU_CUSTOMIZATION };
    return sanitizePenguCustomization(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PENGU_CUSTOMIZATION };
  }
}

export function savePenguCustomization(cfg: PenguCustomization): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizePenguCustomization(cfg)));
  } catch {
    // ignore storage quota errors
  }
}
