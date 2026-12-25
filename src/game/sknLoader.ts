import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { getModelViewerId } from './modelviewerMap';
import { decodeRiotTex } from './texDecoder';
import { decodeModelViewerClip } from './clipDecoder';
import { ClipRowLite, getCastClipNames, getCastTimingForModel, registerCastTiming } from './castTimings';

const MODEL_API_BASE = 'https://tft.yxshadxw.dev';

interface ModelResolveResponse {
  glbUrl?: string;
  sknUrl?: string;
  textureUrl?: string;
  textures?: string[];
  skinTag?: string;
}

export interface LoadedChampionModel {
  group: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  topY: number;
  animations?: THREE.AnimationClip[];
  isGlb?: boolean;
}

interface ParsedSubmesh {
  name: string;
  vertexStart: number;
  vertexCount: number;
  indexStart: number;
  indexCount: number;
}

interface CachedModelData {
  submeshes: Array<{
    name: string;
    geometry: THREE.BufferGeometry;
    textureUrl: string | null;
  }>;
  scale: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  topY: number;
}

const gltfCache = new Map<string, Promise<GLTF | null>>();
const gltfLoader = new GLTFLoader();
gltfLoader.setCrossOrigin('anonymous');
const modelCache = new Map<string, Promise<CachedModelData | null>>();
const resolveCache = new Map<string, Promise<ModelResolveResponse | null>>();
const textureCache = new Map<string, Promise<THREE.Texture | null>>();
const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin('anonymous');

// modelviewer.lol Set 19 caches (GLB + tft.json + decoded Riot TEX DataTextures)
interface MvMaterialSlot {
  param?: string;
  file?: string;
  srgb?: boolean;
}
interface MvMaterialEntry {
  slot?: string;
  blend?: string;
  twoSided?: boolean;
  slots?: MvMaterialSlot[];
}
interface MvTftLook {
  materials?: MvMaterialEntry[];
  clipRows?: ClipRowLite[];
}
const mvLookCache = new Map<string, Promise<MvTftLook | null>>();
const mvTexCache = new Map<string, Promise<THREE.DataTexture | null>>();
const mvClipsCache = new Map<string, Promise<THREE.AnimationClip[]>>();
const MV_SKIP_MESH_RE = /(^recall|_recall|recall_|^joke$|^dance|djkeyboard|djgourd|^keyboard$|^guitar$|^mic_stand|smear|trail|shadow|outline|plane|dummy)/i;
// Emote / title-card props that the combat clips never hide, so they would float next to the champion.
const MV_EMOTE_PROPS: Readonly<Record<string, readonly string[]>> = {
  tft19_aphelios_heartsteel2: ['sofa', 'bowl'],
  tft19_lux_ionicspark: ['angel', 'devil'],
};
const MV_VFX_MESH_RE = /(tailvfx|^fire$|^vfx|vfx$|screen|wave|glow|aura)/i;

interface LazyClipEntry {
  name?: string;
  uri?: string;
}

const MV_CLIP_SELECTORS: Array<{ role: string; match: RegExp; exclude?: RegExp }> = [
  { role: 'idle', match: /(idle1|idle_base|idle0|idle)/i, exclude: /(toidle|into_idle|dance|recall|death|combineceremony)/i },
  { role: 'run', match: /(run1|run|walk|move)/i, exclude: /(toidle|into_idle|recall|dance)/i },
  { role: 'attack', match: /(attack1|attack|auto)/i, exclude: /(toidle|into_idle|crit_to|start$)/i },
  { role: 'cast', match: /(_spell$|spell1a|spell1|spell_loop|spell_intro|spell2|spell3|spell4|spell|ewarpattack01|demonwindup|roar|ult|cast|ability|[qwer]activate|[qwer]dash)/i, exclude: /(toidle|intoidle|spell_exit|activation|traitactivation|combineceremony)/i },
  { role: 'death', match: /(death|die|dead)/i, exclude: /(toidle|intoidle)/i },
];

function extractLazyClips(gltf: GLTF): LazyClipEntry[] {
  const parserNodes = (gltf.parser?.json as { nodes?: Array<{ extras?: { lazyClips?: LazyClipEntry[] } }> } | undefined)?.nodes;
  if (!Array.isArray(parserNodes)) return [];
  const out: LazyClipEntry[] = [];
  for (const n of parserNodes) {
    const list = n?.extras?.lazyClips;
    if (Array.isArray(list)) {
      for (const c of list) {
        if (c?.name && c?.uri && /^clips\/\d+\.clip$/.test(c.uri)) out.push(c);
      }
    }
  }
  return out;
}

function loadMvClipsCached(mvId: string, gltf: GLTF): Promise<THREE.AnimationClip[]> {
  const existing = mvClipsCache.get(mvId);
  if (existing) return existing;

  const p = (async () => {
    const lazy = extractLazyClips(gltf);
    if (lazy.length === 0) return [];
    // The viewer's own clip table tells us which animation is the skill cast; wait for it so the exact clip is fetched.
    await loadMvLookCached(mvId);
    const castTiming = getCastTimingForModel(mvId);

    // Build exact glTF node index -> Three.js node name map
    const nodeNameByIndex = new Map<number, string>();
    const parserNodes = (gltf.parser?.json as { nodes?: Array<{ name?: string }> } | undefined)?.nodes;
    if (Array.isArray(parserNodes)) {
      for (let i = 0; i < parserNodes.length; i++) {
        const nm = parserNodes[i]?.name;
        if (nm) nodeNameByIndex.set(i, nm);
      }
    }

    const existingNames = new Set((gltf.animations ?? []).map((a) => a.name.toLowerCase()));
    const hasIdle = [...existingNames].some((n) => /(idle|stand|breath)/i.test(n));

    const chosen = new Map<string, LazyClipEntry>();
    const castClips = getCastClipNames(mvId);
    for (const sel of MV_CLIP_SELECTORS) {
      if (sel.role === 'cast' && castClips.length > 0) {
        for (const name of castClips) {
          const entry = lazy.find((c) => c.name === name);
          if (entry?.uri && !chosen.has(entry.uri)) chosen.set(entry.uri, entry);
        }
        continue;
      }
      if (sel.role === 'idle' && hasIdle) continue;
      if (sel.role === 'cast' && castTiming.clip) {
        const exact = lazy.find((c) => c.name === castTiming.clip);
        if (exact?.uri) {
          if (!chosen.has(exact.uri)) chosen.set(exact.uri, exact);
          continue;
        }
      }
      // Prefer exact primary spell clip (e.g. AS_Ahri_KDA3_Spell) over numbered variants
      const candidates = lazy.filter((c) => {
        const nm = c.name ?? '';
        if (!sel.match.test(nm)) return false;
        if (sel.exclude && sel.exclude.test(nm)) return false;
        return true;
      });
      if (candidates.length === 0) continue;
      let pick = candidates[0];
      if (sel.role === 'cast') {
        pick =
          candidates.find((c) => /_spell$/i.test(c.name ?? '')) ??
          candidates.find((c) => /spell1a|spell1$|spell$/i.test(c.name ?? '')) ??
          candidates.find((c) => /spell_loop/i.test(c.name ?? '')) ??
          candidates.find((c) => /spell_intro/i.test(c.name ?? '')) ??
          candidates.find((c) => /spell2/i.test(c.name ?? '')) ??
          candidates.find((c) => /ewarpattack01/i.test(c.name ?? '')) ??
          candidates[0];
      }
      if (pick.uri && !chosen.has(pick.uri)) chosen.set(pick.uri, pick);
    }

    // Fallback: if no cast clip matched after excluding "activation", allow spell/ewarp/ability/activation or Attack2 so casts look distinct
    const hasCast = [...chosen.values()].some((c) => /(spell|ewarp|ult|cast|ability|[qwer]activate|[qwer]dash)/i.test(c.name ?? ''));
    if (!hasCast && castClips.length === 0) {
      const alt =
        lazy.find(
          (c) => /(spell|ewarp|ult|cast|ability|[qwer]activate|[qwer]dash|activation)/i.test(c.name ?? '') && !/(toidle|intoidle|spell_exit|traitactivation)/i.test(c.name ?? ''),
        ) ??
        lazy.find((c) => /attack2|attack02/i.test(c.name ?? '') && !/(toidle|intoidle|start$)/i.test(c.name ?? ''));
      if (alt?.uri && !chosen.has(alt.uri)) chosen.set(alt.uri, alt);
    }

    const loaded = await Promise.all(
      [...chosen.values()].map(async (entry) => {
        try {
          const res = await fetch(`/api/mv/${encodeURIComponent(mvId)}/${entry.uri}`);
          if (!res.ok) return null;
          const buf = await res.arrayBuffer();
          return await decodeModelViewerClip(buf, nodeNameByIndex, entry.name ?? entry.uri ?? 'clip');
        } catch {
          return null;
        }
      }),
    );

    return loaded.filter((c): c is THREE.AnimationClip => c !== null);
  })();

  mvClipsCache.set(mvId, p);
  return p;
}

// Explicit key overrides where Set 19 apiName differs slightly from the model folder name
const KEY_OVERRIDES: Record<string, string[]> = {
  da_akalikda19: ['akalikda', 'akali'],
  da_akali_truedamage19: ['akali_truedamage', 'akali_skin15', 'akali'],
  da_baronnashor19: ['sru_baron', 'baronnashor', 'baron'],
  da_drmundo19: ['drmundo', 'mundo'],
  da_missfortune19: ['missfortune', 'mf'],
  da_nunuwillump19: ['nunu', 'nunuwillump'],
  da_renataglasc19: ['renataglasc', 'renata'],
  seraphinerisingstar: ['seraphine19_indie'],
  seraphinesuperstar: ['seraphine19_indie'],
  da_twistedfate19: ['twistedfate', 'tf'],
  da_kogmaw19: ['kogmaw'],
  da_ksante19: ['ksante'],
  da_leesin19: ['leesin'],
  da_jarvaniv19: ['jarvaniv'],
  da_aurelionsol19: ['aurelionsol'],
  da_tahmkench19: ['tahmkench'],
  da_kaisa19: ['kaisa'],
  da_khazix19: ['khazix'],
  da_chogath19: ['chogath'],
  da_velkoz19: ['velkoz'],
  da_reksai19: ['reksai'],
  da_belveth19: ['belveth'],
};

const SKIP_SUBMESH_RE = /(smear|vfx|trail|shadow|halo_fx|plane|dummy|recall|eye_glow_fx|outline|jumprope|tennis|yoyo|icecream|emote|chair|mic_stand|weapon_default|weapon_grass|weapon_water|weapon_rock)/i;
const SKIP_TEXTURE_RE = /(smear|vfx|trail|noise|mask|glow|dissolve|alpha_fx)/i;
const ACCESSORY_BOUNDS_RE = /(hair|cape|scarf|cloak|tail|wing|ribbon|veil|banner|flag|prop|weapon|boomerang)/i;

export function getModelCandidateKeys(apiName: string): string[] {
  const lower = apiName.toLowerCase();
  if (lower === 'petpenguknight') return ['petpenguknight'];
  if (KEY_OVERRIDES[lower]) return KEY_OVERRIDES[lower];

  const stripped = lower
    .replace(/^da_/, '')
    .replace(/^tft\d+_/, '')
    .replace(/^19_/, '')
    .replace(/19$/, '')
    .replace(/_(kda|truedamage|unique|base)$/, '')
    .replace(/[^a-z0-9_]/g, '');

  const keys: string[] = [];
  if (stripped) {
    // Prefer champion-specific TFT19 key only for known sets, plus clean base key
    keys.push(stripped);
    keys.push(`tft19_${stripped}`);
  }
  return [...new Set(keys)];
}

// Matched local overrides where the remote proxy returns mismatched skin/texture pairs
// (e.g. penguknight_sb_kami_tier1.skn paired with npc_pet_penguknight_base_tx_cm.png).
const LOCAL_MODEL_OVERRIDES: Record<string, ModelResolveResponse> = {
  petpenguknight: {
    sknUrl: '/models/pengu/petpenguknight_base_tier1.skn',
    textureUrl: '/models/pengu/npc_pet_penguknight_base_tx_cm.png',
    textures: ['/models/pengu/npc_pet_penguknight_base_tx_cm.png'],
    skinTag: 'petpenguknight/base_tier1',
  },
};

function absoluteModelUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  if (pathOrUrl.startsWith('/models/')) return pathOrUrl;
  return `${MODEL_API_BASE}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

function loadTextureCached(url: string): Promise<THREE.Texture | null> {
  const existing = textureCache.get(url);
  if (existing) return existing;

  const p = new Promise<THREE.Texture | null>((resolve) => {
    textureLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        // Riot SKN UVs originate at top-left (same as raw PNG bytes), so flipY must be false
        tex.flipY = false;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null),
    );
  });
  textureCache.set(url, p);
  return p;
}

function pickBestTextureForSubmesh(
  submeshName: string,
  primaryUrl: string | undefined,
  textures: string[] | undefined,
): string | null {
  const pool = [...(textures ?? [])];
  if (primaryUrl && !pool.includes(primaryUrl)) pool.unshift(primaryUrl);
  if (pool.length === 0) return null;

  const sm = submeshName.toLowerCase();
  const baseCandidates = pool.filter((u) => !SKIP_TEXTURE_RE.test(u));
  const list = baseCandidates.length > 0 ? baseCandidates : pool;

  // Match weapon/boomerang/hair/pet/shield keywords when present in submesh name
  for (const kw of ['hair', 'boomerang', 'weapon', 'sword', 'staff', 'bow', 'shield', 'guitar', 'axe', 'pet', 'bird', 'seed', 'book', 'orb', 'cannon']) {
    if (sm.includes(kw)) {
      const hit = list.find((u) => u.toLowerCase().includes(kw));
      if (hit) return absoluteModelUrl(hit);
    }
  }

  // Prefer explicit body / base main diffuse texture over accessory/bird/seed textures
  const bodyHit = list.find((u) => /_body_tx_cm|_body_|_base_tx_cm/i.test(u));
  if (bodyHit && !/bird|seed|smear|alpha|weapon|boomerang/i.test(bodyHit)) {
    return absoluteModelUrl(bodyHit);
  }

  // Prefer first texture that isn't a secondary prop/alpha/bird/seed
  const cleanHit = list.find((u) => !/bird|seed|smear|alpha|prop|particle|shadow|vfx/i.test(u));
  return absoluteModelUrl(cleanHit ?? list[0]);
}

function readCString(bytes: Uint8Array, offset: number, length: number): string {
  let end = offset;
  const max = Math.min(bytes.length, offset + length);
  while (end < max && bytes[end] !== 0) end += 1;
  return new TextDecoder('utf-8').decode(bytes.subarray(offset, end)).trim();
}

function parseSknBuffer(buffer: ArrayBuffer): {
  submeshes: ParsedSubmesh[];
  indices: Uint16Array;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  numVerts: number;
} | null {
  if (buffer.byteLength < 32) return null;
  const dv = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const magic = dv.getUint32(0, true);
  if (magic !== 0x00112233) return null;

  const major = dv.getUint16(4, true);
  // const minor = dv.getUint16(6, true);
  let off = 8;

  const submeshes: ParsedSubmesh[] = [];
  if (major >= 1) {
    const numSubmeshes = dv.getUint32(off, true);
    off += 4;
    if (numSubmeshes === 0 || numSubmeshes > 128) return null;
    for (let i = 0; i < numSubmeshes; i++) {
      if (off + 80 > buffer.byteLength) return null;
      const name = readCString(bytes, off, 64);
      off += 64;
      const vertexStart = dv.getUint32(off, true);
      const vertexCount = dv.getUint32(off + 4, true);
      const indexStart = dv.getUint32(off + 8, true);
      const indexCount = dv.getUint32(off + 12, true);
      off += 16;
      submeshes.push({ name, vertexStart, vertexCount, indexStart, indexCount });
    }
  }

  let numIndices = 0;
  let numVerts = 0;
  let vertSize = 52;
  let indexByteOffset = 0;

  if (major === 4) {
    if (off + 20 > buffer.byteLength) return null;
    // flags = dv.getUint32(off, true);
    numIndices = dv.getUint32(off + 4, true);
    numVerts = dv.getUint32(off + 8, true);
    vertSize = dv.getUint32(off + 12, true) || 52;
    // vertType = dv.getUint32(off + 16, true);
    // In v4.x, 20 bytes header + 24 bytes AABB + 16 bytes bounding sphere = 60 bytes
    indexByteOffset = off + 60;
    // Sanity fallback if a v4.0 file lacks the 16-byte sphere or has different padding
    const needed = numIndices * 2 + numVerts * vertSize;
    if (indexByteOffset + needed > buffer.byteLength) {
      indexByteOffset = off + 20;
    }
  } else {
    if (off + 8 > buffer.byteLength) return null;
    numIndices = dv.getUint32(off, true);
    numVerts = dv.getUint32(off + 4, true);
    vertSize = 52;
    indexByteOffset = off + 8;
  }

  if (
    numIndices <= 0 ||
    numVerts <= 0 ||
    numVerts > 150000 ||
    numIndices > 450000 ||
    vertSize < 52
  ) {
    return null;
  }

  const vertexByteOffset = indexByteOffset + numIndices * 2;
  if (vertexByteOffset + numVerts * vertSize > buffer.byteLength) return null;

  const indices = new Uint16Array(numIndices);
  for (let i = 0; i < numIndices; i++) {
    const idx = dv.getUint16(indexByteOffset + i * 2, true);
    indices[i] = idx < numVerts ? idx : 0;
  }

  const positions = new Float32Array(numVerts * 3);
  const normals = new Float32Array(numVerts * 3);
  const uvs = new Float32Array(numVerts * 2);

  for (let v = 0; v < numVerts; v++) {
    const base = vertexByteOffset + v * vertSize;
    // Pos (12B) + BoneIndices (4B) + Weights (16B) + Normal (12B) + UV (8B)
    const px = dv.getFloat32(base, true);
    const py = dv.getFloat32(base + 4, true);
    const pz = dv.getFloat32(base + 8, true);

    const nx = dv.getFloat32(base + 32, true);
    const ny = dv.getFloat32(base + 36, true);
    const nz = dv.getFloat32(base + 40, true);

    const u = dv.getFloat32(base + 44, true);
    const tv = dv.getFloat32(base + 48, true);

    positions[v * 3] = Number.isFinite(px) ? px : 0;
    positions[v * 3 + 1] = Number.isFinite(py) ? py : 0;
    positions[v * 3 + 2] = Number.isFinite(pz) ? pz : 0;

    normals[v * 3] = Number.isFinite(nx) ? nx : 0;
    normals[v * 3 + 1] = Number.isFinite(ny) ? ny : 1;
    normals[v * 3 + 2] = Number.isFinite(nz) ? nz : 0;

    uvs[v * 2] = Number.isFinite(u) ? u : 0;
    uvs[v * 2 + 1] = Number.isFinite(tv) ? tv : 0;
  }

  // Fallback for v0/major=0 files without submesh header
  if (submeshes.length === 0) {
    submeshes.push({
      name: 'Body',
      vertexStart: 0,
      vertexCount: numVerts,
      indexStart: 0,
      indexCount: numIndices,
    });
  }

  return { submeshes, indices, positions, normals, uvs, numVerts };
}

function resolveModelMeta(apiName: string): Promise<ModelResolveResponse | null> {
  const key = apiName.toLowerCase();
  if (LOCAL_MODEL_OVERRIDES[key]) {
    return Promise.resolve(LOCAL_MODEL_OVERRIDES[key]);
  }
  const existing = resolveCache.get(key);
  if (existing) return existing;

  const p = (async () => {
    const candidates = getModelCandidateKeys(apiName);
    for (const candidate of candidates) {
      try {
        const res = await fetch(`${MODEL_API_BASE}/api/model/resolve?key=${encodeURIComponent(candidate)}`);
        if (!res.ok) continue;
        const json = (await res.json()) as ModelResolveResponse;
        if (json?.glbUrl || json?.sknUrl) {
          return json;
        }
      } catch {
        // Try next candidate or gracefully fall back to procedural rig
      }
    }
    return null;
  })();

  resolveCache.set(key, p);
  return p;
}

function loadGltfCached(url: string): Promise<GLTF | null> {
  const existing = gltfCache.get(url);
  if (existing) return existing;

  const p = new Promise<GLTF | null>((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => resolve(gltf),
      undefined,
      () => resolve(null),
    );
  });
  gltfCache.set(url, p);
  return p;
}

async function loadGlbModelInstance(
  glbUrl: string,
  targetHeight: number,
  fallbackColor: string,
): Promise<LoadedChampionModel | null> {
  const gltf = await loadGltfCached(absoluteModelUrl(glbUrl));
  if (!gltf?.scene) return null;

  const cloned = cloneSkinned(gltf.scene);
  const group = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];

  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clonedMats = origMats.map((m) => {
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = (m as THREE.MeshStandardMaterial).clone();
        materials.push(std);
        return std;
      }
      const fallback = new THREE.MeshStandardMaterial({
        color: new THREE.Color(fallbackColor),
        roughness: 0.62,
        metalness: 0.14,
      });
      materials.push(fallback);
      return fallback;
    });
    mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
  });

  cloned.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(cloned);
  if (bounds.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);

  const scale = targetHeight / Math.max(size.y, 0.01);
  const offsetY = -bounds.min.y * scale;
  cloned.scale.setScalar(scale);
  cloned.position.set(-center.x * scale, offsetY, -center.z * scale);
  group.add(cloned);

  const topY = bounds.max.y * scale + offsetY;
  return {
    group,
    materials,
    topY,
    animations: gltf.animations ?? [],
    isGlb: true,
  };
}

async function resolveAndLoadModel(
  apiName: string,
  targetHeight: number,
  prefetchedMeta?: ModelResolveResponse | null,
): Promise<CachedModelData | null> {
  const resolved = prefetchedMeta !== undefined ? prefetchedMeta : await resolveModelMeta(apiName);
  if (!resolved?.sknUrl) return null;

  try {
    const sknRes = await fetch(absoluteModelUrl(resolved.sknUrl));
    if (!sknRes.ok) return null;
    const buffer = await sknRes.arrayBuffer();
    const parsed = parseSknBuffer(buffer);
    if (!parsed) return null;

    // Build per-submesh geometries and compute unified + body-core bounds.
    // Centering X/Z on the core body submesh prevents long hair/tails/capes (e.g. Zoe) from pushing units off-pedestal.
    // Also filter out bind-pose detached/floating weapon & prop submeshes universally across all champions.
    const WEAPON_SUBMESH_RE = /(weapon|ohmlatl|blade|axe|scythe|staff|sword|gun|bow|hammer|spear|halberd|lantern|shield|mic|guitar|drum|book|prop|bomb|dagger|knife|chakram|cannon|rifle|wand|mace|club|trident|pike)/i;
    interface SubmeshCandidate {
      name: string;
      geometry: THREE.BufferGeometry;
      textureUrl: string | null;
      min: THREE.Vector3;
      max: THREE.Vector3;
      indexCount: number;
      isWeapon: boolean;
      isAccessory: boolean;
    }
    const candidates: SubmeshCandidate[] = [];

    for (const sm of parsed.submeshes) {
      if (sm.indexCount < 3) continue;
      if (SKIP_SUBMESH_RE.test(sm.name)) continue;

      const geo = new THREE.BufferGeometry();
      // Slice indices for this submesh
      const endIdx = Math.min(parsed.indices.length, sm.indexStart + sm.indexCount);
      const smIndices = parsed.indices.subarray(sm.indexStart, endIdx);
      if (smIndices.length < 3) continue;

      geo.setAttribute('position', new THREE.BufferAttribute(parsed.positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(parsed.normals, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(parsed.uvs, 2));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(smIndices), 1));
      geo.computeBoundingBox();

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < smIndices.length; i += 1) {
        const vi = smIndices[i] * 3;
        const x = parsed.positions[vi];
        const y = parsed.positions[vi + 1];
        const z = parsed.positions[vi + 2];
        if (Math.abs(x) < 1e-4 && Math.abs(y) < 1e-4 && Math.abs(z) < 1e-4) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }
      if (!Number.isFinite(minY) || !Number.isFinite(maxY) || maxY <= minY) continue;

      const textureUrl = pickBestTextureForSubmesh(sm.name, resolved.textureUrl, resolved.textures);
      candidates.push({
        name: sm.name,
        geometry: geo,
        textureUrl,
        min: new THREE.Vector3(minX, minY, minZ),
        max: new THREE.Vector3(maxX, maxY, maxZ),
        indexCount: smIndices.length,
        isWeapon: WEAPON_SUBMESH_RE.test(sm.name),
        isAccessory: ACCESSORY_BOUNDS_RE.test(sm.name),
      });
    }

    if (candidates.length === 0) return null;

    // Anchor core bounds on body submeshes (or largest submesh if all are named as weapon/accessory).
    const largestBody = candidates.reduce((best, cur) => (cur.indexCount > best.indexCount ? cur : best), candidates[0]);
    const coreBounds = new THREE.Box3();
    let hasCoreBounds = false;
    for (const c of candidates) {
      if (!c.isWeapon && !c.isAccessory) {
        coreBounds.expandByPoint(c.min);
        coreBounds.expandByPoint(c.max);
        hasCoreBounds = true;
      }
    }
    if (!hasCoreBounds) {
      coreBounds.expandByPoint(largestBody.min);
      coreBounds.expandByPoint(largestBody.max);
    }
    const coreH = Math.max(coreBounds.max.y - coreBounds.min.y, 1);

    const kept = candidates.filter((c) => {
      if (c === largestBody || (!c.isWeapon && !c.isAccessory)) return true;
      // Drop any weapon/accessory submesh floating completely above the character's head.
      if (c.min.y > coreBounds.max.y - coreH * 0.02) return false;
      // Drop weapon/prop submeshes detached horizontally far away from the body box in bind pose.
      const gapX = Math.max(0, c.min.x - coreBounds.max.x, coreBounds.min.x - c.max.x);
      const gapZ = Math.max(0, c.min.z - coreBounds.max.z, coreBounds.min.z - c.max.z);
      if (c.isWeapon && Math.hypot(gapX, gapZ) > coreH * 0.35) return false;
      return true;
    });

    const finalCandidates = kept.length > 0 ? kept : [largestBody];
    const bounds = new THREE.Box3();
    const submeshItems: CachedModelData['submeshes'] = [];
    for (const c of finalCandidates) {
      bounds.expandByPoint(c.min);
      bounds.expandByPoint(c.max);
      submeshItems.push({ name: c.name, geometry: c.geometry, textureUrl: c.textureUrl });
    }
    const hasBounds = !bounds.isEmpty();

    if (submeshItems.length === 0 || !hasBounds) return null;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    const refBounds = coreBounds;
    refBounds.getSize(size);
    refBounds.getCenter(center);

    const h = Math.max(size.y, 1);
    const scale = targetHeight / h;
    const offsetY = -refBounds.min.y * scale;

    return {
      submeshes: submeshItems,
      scale,
      offsetX: -center.x * scale,
      offsetY,
      offsetZ: -center.z * scale,
      topY: bounds.max.y * scale + offsetY,
    };
  } catch {
    return null;
  }
}

function loadMvLookCached(mvId: string): Promise<MvTftLook | null> {
  const existing = mvLookCache.get(mvId);
  if (existing) return existing;

  const p = fetch(`/api/mv/${encodeURIComponent(mvId)}/tft.json`)
    .then(async (res) => {
      if (!res.ok) return null;
      const look = (await res.json()) as MvTftLook;
      registerCastTiming(mvId, look.clipRows);
      return look;
    })
    .catch(() => null);
  mvLookCache.set(mvId, p);
  return p;
}

function loadMvTexCached(mvId: string, file: string): Promise<THREE.DataTexture | null> {
  const key = `${mvId}/${file}`;
  const existing = mvTexCache.get(key);
  if (existing) return existing;

  const p = fetch(`/api/mv/${encodeURIComponent(mvId)}/textures/${encodeURIComponent(file)}`)
    .then(async (res) => {
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const decoded = decodeRiotTex(buf);
      if (!decoded) return null;
      const tex = new THREE.DataTexture(decoded.rgba, decoded.width, decoded.height, THREE.RGBAFormat);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      return tex;
    })
    .catch(() => null);
  mvTexCache.set(key, p);
  return p;
}

function pickMvDiffuseFile(entry: MvMaterialEntry | undefined): string | null {
  const slots = entry?.slots;
  if (!slots || slots.length === 0) return null;
  const preferred = slots.find(
    (s) => s.file && !/^(black|white|blank)\.tex$/i.test(s.file) && /diffuse|base.?color|albedo/i.test(s.param ?? ''),
  );
  if (preferred?.file) return preferred.file;
  const cm = slots.find(
    (s) => s.file && !/^(black|white|blank)\.tex$/i.test(s.file) && /_c\.tex$|_tx_cm/i.test(s.file),
  );
  return cm?.file ?? null;
}

async function loadModelViewerInstance(
  mvId: string,
  targetHeight: number,
  fallbackColor: string,
): Promise<LoadedChampionModel | null> {
  const glbUrl = `/api/mv/${encodeURIComponent(mvId)}/model.glb`;
  const [gltf, look] = await Promise.all([loadGltfCached(glbUrl), loadMvLookCached(mvId)]);
  if (!gltf?.scene) return null;

  // Kick off real lazy animation clip downloads (.clip) in parallel with texture decoding
  const extraClipsPromise = loadMvClipsCached(mvId, gltf);

  const matBySlot = new Map<string, MvMaterialEntry>();
  for (const m of look?.materials ?? []) {
    if (m.slot) matBySlot.set(m.slot.toLowerCase(), m);
  }

  // Preload unique diffuse textures referenced by this model's slots
  const texBySlot = new Map<string, THREE.DataTexture>();
  const uniqueFiles = new Map<string, string[]>();
  for (const [slotKey, entry] of matBySlot.entries()) {
    const file = pickMvDiffuseFile(entry);
    if (!file) continue;
    const list = uniqueFiles.get(file) ?? [];
    list.push(slotKey);
    uniqueFiles.set(file, list);
  }
  await Promise.all(
    [...uniqueFiles.entries()].map(async ([file, slotKeys]) => {
      const tex = await loadMvTexCached(mvId, file);
      if (!tex) return;
      for (const sk of slotKeys) texBySlot.set(sk, tex);
    }),
  );

  const cloned = cloneSkinned(gltf.scene);

  // Detect if LOD0 duplicates individual submeshes (e.g. Body, Legs, Tails)
  const meshNodes: THREE.Mesh[] = [];
  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshNodes.push(obj as THREE.Mesh);
  });
  const hasNamedSubmeshes = meshNodes.some((m) => !/^lod\d+$/i.test(m.name));

  const group = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];
  const bounds = new THREE.Box3();
  let visibleMeshCount = 0;

  for (const mesh of meshNodes) {
    const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const slotName = (origMat?.name || mesh.name || '').toLowerCase();
    const meshName = mesh.name.toLowerCase();
    const entry = matBySlot.get(slotName) ?? matBySlot.get(meshName);
    const blend = entry?.blend ?? '';
    const isTranslucent = /translucent|additive/i.test(blend);
    const diffuseTex = texBySlot.get(slotName) ?? texBySlot.get(meshName);

    const isExtraFormMesh =
      (mvId === 'tft19_kayn_heartsteel2' &&
        /(slayer|assassin|^horn|^helmet|^glass|flipbook)/i.test(`${meshName} ${slotName}`)) ||
      (MV_EMOTE_PROPS[mvId]?.includes(meshName) ?? false);

    if (
      (hasNamedSubmeshes && /^lod\d+$/i.test(mesh.name)) ||
      isExtraFormMesh ||
      MV_SKIP_MESH_RE.test(mesh.name) ||
      MV_SKIP_MESH_RE.test(slotName) ||
      (isTranslucent && !diffuseTex)
    ) {
      mesh.visible = false;
      continue;
    }

    const isVfxMesh = isTranslucent && (MV_VFX_MESH_RE.test(mesh.name) || MV_VFX_MESH_RE.test(slotName));
    const isMasked = /masked/i.test(blend);
    const std = isVfxMesh
      ? new THREE.MeshStandardMaterial({
          map: diffuseTex ?? undefined,
          emissiveMap: diffuseTex ?? undefined,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.7,
          color: new THREE.Color(0xffffff),
          roughness: 0.35,
          metalness: 0.0,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      : new THREE.MeshStandardMaterial({
          map: diffuseTex ?? undefined,
          color: diffuseTex ? 0xffffff : new THREE.Color(fallbackColor),
          roughness: 0.72,
          metalness: 0.06,
          envMapIntensity: 0.55,
          alphaTest: isMasked && diffuseTex ? 0.45 : 0,
          side: entry?.twoSided || isMasked ? THREE.DoubleSide : THREE.FrontSide,
        });
    mesh.material = std;
    mesh.castShadow = !isVfxMesh;
    mesh.receiveShadow = !isVfxMesh;
    mesh.frustumCulled = false;
    if (!isVfxMesh) materials.push(std);
    visibleMeshCount += 1;
  }

  if (visibleMeshCount === 0) return null;

  cloned.updateMatrixWorld(true);
  for (const mesh of meshNodes) {
    if (!mesh.visible) continue;
    const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (origMat && (origMat as THREE.MeshStandardMaterial).transparent) continue;
    bounds.expandByObject(mesh);
  }
  if (bounds.isEmpty()) {
    for (const mesh of meshNodes) {
      if (mesh.visible) bounds.expandByObject(mesh);
    }
  }
  if (bounds.isEmpty()) return null;

  const size = new THREE.Vector3();
  bounds.getSize(size);

  // modelviewer.lol Set 19 GLBs already place the skeleton origin (0,0,0) between the character's feet on the ground.
  // Centering X/Z on the full Box3 shifts tailed/winged units (e.g. Neeko, Ahri) off their hex.
  const scale = targetHeight / Math.max(size.y, 0.01);
  const offsetY = Math.abs(bounds.min.y) < size.y * 0.08 ? 0 : -bounds.min.y * scale;
  cloned.scale.setScalar(scale);
  cloned.position.set(0, offsetY, 0);
  group.add(cloned);

  const extraClips = await extraClipsPromise;
  const allClips = [...(gltf.animations ?? []), ...extraClips];

  const topY = bounds.max.y * scale + offsetY;
  return {
    group,
    materials,
    topY,
    animations: allClips,
    isGlb: true,
  };
}

export function preloadChampionModel(apiName: string): void {
  const key = apiName.toLowerCase();
  if (LOCAL_MODEL_OVERRIDES[key]) return;
  const mvId = getModelViewerId(apiName);
  if (!mvId) return;
  const glbUrl = `/api/mv/${encodeURIComponent(mvId)}/model.glb`;
  void loadGltfCached(glbUrl).then((gltf) => {
    if (gltf) void loadMvClipsCached(mvId, gltf);
  });
  void loadMvLookCached(mvId).then((look) => {
    for (const m of look?.materials ?? []) {
      const file = pickMvDiffuseFile(m);
      if (file) void loadMvTexCached(mvId, file);
    }
  });
}

let modelsOnTheWay = 0;
let warming = false;

/**
 * Fetches the files of every given model in the background, so that a champion is complete the moment it appears.
 * Works through them one by one and steps aside while a model that is already on the board is loading.
 */
export async function warmChampionModels(apiNames: string[]): Promise<void> {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (warming || connection?.saveData) return;
  warming = true;
  for (const apiName of apiNames) {
    const mvId = LOCAL_MODEL_OVERRIDES[apiName.toLowerCase()] ? null : getModelViewerId(apiName);
    if (!mvId) continue;
    while (modelsOnTheWay > 0) await new Promise((r) => setTimeout(r, 150));
    const [gltf, look] = await Promise.all([
      loadGltfCached(`/api/mv/${encodeURIComponent(mvId)}/model.glb`),
      loadMvLookCached(mvId),
    ]);
    const files = new Set((look?.materials ?? []).map(pickMvDiffuseFile).filter((f): f is string => !!f));
    await Promise.all([
      gltf ? loadMvClipsCached(mvId, gltf) : null,
      // Only into the browser's cache: decoded, the textures of the whole set would take hundreds of megabytes.
      ...[...files].map((file) =>
        mvTexCache.has(`${mvId}/${file}`)
          ? null
          : fetch(`/api/mv/${encodeURIComponent(mvId)}/textures/${encodeURIComponent(file)}`)
              .then((res) => res.arrayBuffer())
              .catch(() => null),
      ),
    ]);
  }
}

export async function loadChampionModelGroup(
  apiName: string,
  targetHeight = 1.65,
  fallbackColor = '#b0c0d4',
): Promise<LoadedChampionModel | null> {
  modelsOnTheWay += 1;
  try {
    return await loadModelGroup(apiName, targetHeight, fallbackColor);
  } finally {
    modelsOnTheWay -= 1;
  }
}

async function loadModelGroup(
  apiName: string,
  targetHeight = 1.65,
  fallbackColor = '#b0c0d4',
): Promise<LoadedChampionModel | null> {
  const key = apiName.toLowerCase();

  // Keep verified local overrides (e.g. petpenguknight) before remote lookups.
  if (!LOCAL_MODEL_OVERRIDES[key]) {
    const mvId = getModelViewerId(apiName);
    if (mvId) {
      const mvLoaded = await loadModelViewerInstance(mvId, targetHeight, fallbackColor);
      if (mvLoaded) return mvLoaded;
    }
  }

  const resolved = await resolveModelMeta(apiName);
  if (!resolved) return null;

  if (resolved.glbUrl) {
    const glbLoaded = await loadGlbModelInstance(resolved.glbUrl, targetHeight, fallbackColor);
    if (glbLoaded) return glbLoaded;
  }

  if (!resolved.sknUrl) return null;

  const cacheKey = `${apiName.toLowerCase()}@${targetHeight.toFixed(2)}`;
  let cached = modelCache.get(cacheKey);
  if (!cached) {
    cached = resolveAndLoadModel(apiName, targetHeight, resolved);
    modelCache.set(cacheKey, cached);
  }

  const data = await cached;
  if (!data) return null;
  const group = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];

  for (const sm of data.submeshes) {
    const tex = sm.textureUrl ? await loadTextureCached(sm.textureUrl) : null;
    const mat = new THREE.MeshStandardMaterial({
      map: tex ?? undefined,
      color: tex ? 0xffffff : new THREE.Color(fallbackColor),
      roughness: 0.62,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    materials.push(mat);

    const mesh = new THREE.Mesh(sm.geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = sm.name;
    group.add(mesh);
  }

  group.scale.setScalar(data.scale);
  group.position.set(data.offsetX, data.offsetY, data.offsetZ);
  return { group, materials, topY: data.topY, isGlb: false };
}
