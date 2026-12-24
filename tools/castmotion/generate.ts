// Regenerates src/game/castSequenceData.ts from spec.ts + the real animation clips.
//   npx tsx tools/castmotion/generate.ts [cacheDir]
// Impact and settle times are measured, not guessed: every clip is run through forward kinematics on the model's own
// skeleton, and the moment the hands / weapon / feet move fastest is taken as the strike.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as THREE from 'three';
import { decodeModelViewerClip } from '../../src/game/clipDecoder';
import { CAST_SPEC } from './spec';

const CACHE = process.argv[2] ?? path.join(os.tmpdir(), 'castmotion-cache');
const OUT = path.resolve(import.meta.dirname, '../../src/game/castSequenceData.ts');
const BASE = 'https://assets.modelviewer.lol/tft/set19/models';
const FPS = 30;
const LIMB = /(hand|weapon|wrist|forearm|elbow|lowerarm|foot|ankle|toe|gun|sword|blade|axe|staff|hammer|bow)/i;
const NOT_LIMB = /(ik|cloth|hair|snap|buffbone|recall|prop|finger|thumb)/i;

interface GltfJson {
  nodes: Array<{
    name?: string;
    children?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
    matrix?: number[];
    extras?: { lazyClips?: Array<{ name: string; uri: string }> };
  }>;
}

async function asset(id: string, file: string): Promise<Buffer> {
  const p = path.join(CACHE, id, file);
  if (fs.existsSync(p)) return fs.readFileSync(p);
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${BASE}/${id}/${file}`, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TFT3DArena/1.0)' } });
      if (!res.ok) throw new Error(`${res.status} ${id}/${file}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, buf);
      return buf;
    } catch (err) {
      if (attempt >= 3) throw err;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
}

class Model {
  private roots: THREE.Object3D[] = [];
  private objs: THREE.Object3D[] = [];
  private lazy: Array<{ name: string; uri: string }> = [];
  private names = new Map<number, string>();
  private height = 1;
  private cache = new Map<string, { dur: number; hit: number; settle: number; drift: number }>();

  private constructor(readonly id: string) {}

  static async load(id: string): Promise<Model> {
    const m = new Model(id);
    const b = await asset(id, 'model.glb');
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as GltfJson;
    m.objs = json.nodes.map((n, i) => {
      const o = new THREE.Object3D();
      o.name = THREE.PropertyBinding.sanitizeNodeName(n.name ?? `n${i}`);
      if (n.name) m.names.set(i, n.name);
      if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
      if (n.translation) o.position.fromArray(n.translation);
      if (n.rotation) o.quaternion.fromArray(n.rotation);
      if (n.scale) o.scale.fromArray(n.scale);
      m.lazy.push(...(n.extras?.lazyClips ?? []));
      return o;
    });
    json.nodes.forEach((n, i) => n.children?.forEach((c) => m.objs[i].add(m.objs[c])));
    m.roots = m.objs.filter((o) => !o.parent);
    m.roots.forEach((r) => r.updateMatrixWorld(true));
    const box = new THREE.Box3();
    for (const o of m.objs) box.expandByPoint(o.getWorldPosition(new THREE.Vector3()));
    m.height = Math.max(0.01, box.max.y - box.min.y);
    return m;
  }

  resolve(suffix: string): string {
    const hits = this.lazy.filter((c) => c.name.toLowerCase().endsWith(suffix.toLowerCase()));
    if (hits.length !== 1) {
      throw new Error(`${this.id}: "${suffix}" matches ${hits.length ? hits.map((h) => h.name).join(', ') : 'nothing'} in ${this.lazy.map((c) => c.name).join(' ')}`);
    }
    return hits[0].name;
  }

  async measure(name: string) {
    const known = this.cache.get(name);
    if (known) return known;
    const entry = this.lazy.find((c) => c.name === name)!;
    const buf = await asset(this.id, entry.uri);
    const clip = await decodeModelViewerClip(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, this.names, name);
    if (!clip) throw new Error(`${this.id}: cannot decode ${name}`);
    const root = new THREE.Group();
    this.roots.forEach((r) => root.add(r));
    const mixer = new THREE.AnimationMixer(root);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    let limbs = this.objs.filter((o) => LIMB.test(o.name) && !NOT_LIMB.test(o.name));
    if (limbs.length < 2) limbs = this.objs.filter((o) => o.children.length > 0);
    const hips = this.objs.find((o) => /(pelvis|hip|^c_?root|spine)/i.test(o.name)) ?? this.objs[0];
    const frames = Math.max(2, Math.round(clip.duration * FPS));
    const prev = limbs.map(() => new THREE.Vector3());
    const v = new THREE.Vector3();
    const start = new THREE.Vector3();
    const raw: number[] = [];
    let drift = 0;
    for (let f = 0; f <= frames; f++) {
      mixer.setTime((f / frames) * clip.duration * 0.9999);
      root.updateMatrixWorld(true);
      hips.getWorldPosition(v);
      if (f === 0) start.copy(v);
      drift = Math.max(drift, Math.hypot(v.x - start.x, v.z - start.z) / this.height);
      const speeds = limbs.map((o, i) => {
        o.getWorldPosition(v);
        const d = v.distanceTo(prev[i]);
        prev[i].copy(v);
        return d;
      });
      speeds.sort((a, b) => b - a);
      const top = speeds.slice(0, Math.max(2, Math.ceil(speeds.length * 0.25)));
      if (f > 0) raw.push((top.reduce((s, x) => s + x, 0) / top.length / this.height) * (frames / clip.duration));
    }
    mixer.stopAllAction();
    const sm = raw.map((_, i) => ((raw[i - 1] ?? raw[i]) + raw[i] * 2 + (raw[i + 1] ?? raw[i])) / 4);
    const peak = Math.max(...sm);
    const dt = clip.duration / frames;
    // The strike is the last burst that comes close to the top speed within the first 1.6 s; later motion is recovery.
    let hitF = sm.indexOf(peak);
    if (hitF * dt > 1.6) {
      const early = sm.slice(0, Math.ceil(1.6 / dt));
      if (Math.max(...early) > peak * 0.55) hitF = early.indexOf(Math.max(...early));
    }
    let settleF = sm.length;
    for (let i = hitF + 1; i < sm.length; i++) {
      if (sm.slice(i, i + 4).every((s) => s < peak * 0.18)) {
        settleF = i;
        break;
      }
    }
    const out = { dur: clip.duration, hit: Math.min(clip.duration, (hitF + 1.5) * dt), settle: Math.min(clip.duration, settleF * dt + 0.05), drift };
    this.cache.set(name, out);
    return out;
  }
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

async function buildVariant(m: Model, src: string, hitOverride?: number, lockOverride?: number) {
  const [chain, tail] = src.split('<').map((s) => s.trim());
  const parts = chain.split('>').map((s) => s.trim());
  const star = Math.max(parts.findIndex((p) => p.endsWith('*')), parts.some((p) => p.endsWith('*')) ? 0 : parts.length - 1);
  const steps: Array<{ clip: string; from?: number; seconds: number }> = [];
  let t = 0;
  let hit = 0;
  let lock = 0;
  for (let i = 0; i < parts.length; i++) {
    const mt = /^([\w]+)(?:@([\d.]+))?(?:~([\d.]+))?\*?$/.exec(parts[i]);
    if (!mt) throw new Error(`bad step "${parts[i]}"`);
    const clip = m.resolve(mt[1]);
    const info = await m.measure(clip);
    const from = mt[2] ? Number(mt[2]) : 0;
    const last = i === parts.length - 1;
    const seconds = mt[3] ? Number(mt[3]) : (last ? info.dur : info.settle) - from;
    if (i === star) hit = t + (hitOverride ?? Math.min(seconds * 0.95, Math.max(0.05, info.hit - from)));
    if (last) lock = t + (mt[3] ? seconds : Math.min(seconds, info.settle - from));
    steps.push({ clip, ...(from ? { from } : {}), seconds: r2(seconds) });
    t += seconds;
    if (info.drift > 0.5) console.warn(`  drift ${info.drift.toFixed(2)}h ${m.id} ${clip}`);
  }
  if (tail) {
    const clip = m.resolve(tail);
    steps.push({ clip, seconds: r2((await m.measure(clip)).dur) });
  }
  hit = Math.max(0.2, hit);
  // Champions are only held until the strike has read; the rest of the clip is recovery that the next action may cut.
  lock = Math.max(0.45, hit + 0.12, Math.min(lock, hit + 0.55, 2.8));
  if (/~/.test(parts[parts.length - 1]) || star < parts.length - 1) lock = Math.max(lock, t);
  if (lockOverride) lock = Math.max(lockOverride, hit + 0.1);
  return { steps, hit: r2(hit), lock: r2(lock) };
}

const lines: string[] = [];
for (const [short, spec] of Object.entries(CAST_SPEC)) {
  const m = await Model.load(`tft19_${short}`);
  const variants = [];
  for (const s of spec.cycle ?? [spec.main!]) variants.push({ ...(await buildVariant(m, s, spec.hit, spec.lock)), ...(spec.arc ? { arc: spec.arc } : {}) });
  const entry: Record<string, unknown> = { variants };
  if (spec.alt) {
    entry.alt = await buildVariant(m, spec.alt, spec.altHit, spec.altLock);
    entry.altEvery = spec.every;
    if (spec.every3) entry.altEvery3 = spec.every3;
  }
  lines.push(`  ${m.id}: ${JSON.stringify(entry)},`);
  const show = [...variants, ...(entry.alt ? [entry.alt as (typeof variants)[0]] : [])];
  console.log(short.padEnd(38), show.map((v) => `hit ${v.hit.toFixed(2)} lock ${v.lock.toFixed(2)} [${v.steps.map((s) => `${s.clip.slice(-16)} ${s.seconds}`).join(' > ')}]`).join('  ||  '));
}
fs.writeFileSync(
  OUT,
  `// GENERATED by tools/castmotion/generate.ts from tools/castmotion/spec.ts. Do not edit by hand.\n` +
    `import type { CastSequenceSet } from './castTimings';\n\n` +
    `export const CAST_SEQUENCES: Readonly<Record<string, CastSequenceSet>> = {\n${lines.join('\n')}\n};\n`,
);
