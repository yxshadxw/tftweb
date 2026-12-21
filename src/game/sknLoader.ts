import * as THREE from 'three';

const MODEL_API_BASE = 'https://tft.yxshadxw.dev';

interface ModelResolveResponse {
  sknUrl?: string;
  textureUrl?: string;
  textures?: string[];
  skinTag?: string;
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
}

const modelCache = new Map<string, Promise<CachedModelData | null>>();
const textureCache = new Map<string, Promise<THREE.Texture | null>>();
const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin('anonymous');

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

const SKIP_SUBMESH_RE = /(smear|vfx|trail|shadow|halo_fx|plane|dummy|recall|eye_glow_fx|outline|jumprope|tennis|yoyo|icecream|emote|chair|mic_stand)/i;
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

function absoluteModelUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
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

async function resolveAndLoadModel(apiName: string, targetHeight: number): Promise<CachedModelData | null> {
  const candidates = getModelCandidateKeys(apiName);
  let resolved: ModelResolveResponse | null = null;

  for (const key of candidates) {
    try {
      const res = await fetch(`${MODEL_API_BASE}/api/model/resolve?key=${encodeURIComponent(key)}`);
      if (!res.ok) continue;
      const json = (await res.json()) as ModelResolveResponse;
      if (json?.sknUrl) {
        resolved = json;
        break;
      }
    } catch {
      // Try next candidate or gracefully fall back to procedural rig
    }
  }

  if (!resolved?.sknUrl) return null;

  try {
    const sknRes = await fetch(absoluteModelUrl(resolved.sknUrl));
    if (!sknRes.ok) return null;
    const buffer = await sknRes.arrayBuffer();
    const parsed = parseSknBuffer(buffer);
    if (!parsed) return null;

    // Build per-submesh geometries and compute unified + body-core bounds
    // Centering X/Z on the core body submesh prevents long hair/tails/capes (e.g. Zoe) from pushing units off-pedestal
    const submeshItems: CachedModelData['submeshes'] = [];
    const bounds = new THREE.Box3();
    const coreBounds = new THREE.Box3();
    let hasBounds = false;
    let hasCoreBounds = false;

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

      if (geo.boundingBox && !geo.boundingBox.isEmpty()) {
        // Compute tight bounds across valid vertices referenced by this submesh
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
        if (Number.isFinite(minY) && Number.isFinite(maxY) && maxY > minY) {
          const pMin = new THREE.Vector3(minX, minY, minZ);
          const pMax = new THREE.Vector3(maxX, maxY, maxZ);
          bounds.expandByPoint(pMin);
          bounds.expandByPoint(pMax);
          hasBounds = true;
          if (!ACCESSORY_BOUNDS_RE.test(sm.name)) {
            coreBounds.expandByPoint(pMin);
            coreBounds.expandByPoint(pMax);
            hasCoreBounds = true;
          }
        }
      }

      const textureUrl = pickBestTextureForSubmesh(sm.name, resolved.textureUrl, resolved.textures);
      submeshItems.push({ name: sm.name, geometry: geo, textureUrl });
    }

    if (submeshItems.length === 0 || !hasBounds) return null;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    const refBounds = hasCoreBounds ? coreBounds : bounds;
    refBounds.getSize(size);
    refBounds.getCenter(center);

    const h = Math.max(size.y, 1);
    const scale = targetHeight / h;

    return {
      submeshes: submeshItems,
      scale,
      offsetX: -center.x * scale,
      offsetY: -refBounds.min.y * scale,
      offsetZ: -center.z * scale,
    };
  } catch {
    return null;
  }
}

export function loadChampionModelGroup(
  apiName: string,
  targetHeight = 1.65,
  fallbackColor = '#b0c0d4',
): Promise<{ group: THREE.Group; materials: THREE.MeshStandardMaterial[] } | null> {
  const cacheKey = `${apiName.toLowerCase()}@${targetHeight.toFixed(2)}`;
  let cached = modelCache.get(cacheKey);
  if (!cached) {
    cached = resolveAndLoadModel(apiName, targetHeight);
    modelCache.set(cacheKey, cached);
  }

  return cached.then(async (data) => {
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
    return { group, materials };
  });
}
