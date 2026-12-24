// Procedural skill effects, one look per champion. The real TFT particle files are not published anywhere the
// game can load them from, so each effect is rebuilt from the ability itself: what flies, falls, sweeps or burns,
// drawn at the moment each hit lands and kept low or thin enough that the champion's own animation stays visible.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CombatEventVfx } from './arenaScene';
import { SURF_SECONDS, THROWN } from './skillFlight';

type Kind =
  | 'glow' | 'puff' | 'note' | 'heart' | 'star' | 'card'
  | 'ring' | 'disc' | 'crack' | 'slash' | 'cone'
  | 'beam' | 'pillar' | 'shard' | 'rock' | 'ball' | 'ribbon' | 'rocket' | 'water';

interface Node {
  obj: THREE.Object3D;
  mat: THREE.Material & { opacity: number; color: THREE.Color };
  t: number;
  life: number;
  active: boolean;
  step: (k: number, node: Node) => void;
}

/** Points along a ribbon, and its position as a function of progress (0 to 1). */
const RIBBON_POINTS = 18;
type Path = (k: number) => [number, number, number];
/** Roughly the direction from the board to the camera, so ribbons always show their flat side. */
const VIEW = new THREE.Vector3(0, 0.8, 0.6);

interface P {
  x: number;
  z: number;
}

const CHEST = 1.25;
const MAX_PER_KIND: Record<Kind, number> = {
  glow: 110, puff: 40, note: 24, heart: 16, star: 90, card: 6,
  ring: 28, disc: 12, crack: 10, slash: 28, cone: 6,
  beam: 56, pillar: 14, shard: 60, rock: 14, ball: 24, ribbon: 170, rocket: 14, water: 3,
};
const SPRITES: ReadonlySet<Kind> = new Set(['glow', 'puff', 'note', 'heart', 'star', 'card']);

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const lerp = THREE.MathUtils.lerp;
const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);
const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a: P, b: P): number => (dist(a, b) < 0.05 ? 0 : Math.atan2(b.x - a.x, b.z - a.z));
/** The point `d` world units from `a` towards `b`. */
const toward = (a: P, b: P, d: number): P => {
  const r = angle(a, b);
  return { x: a.x + Math.sin(r) * d, z: a.z + Math.cos(r) * d };
};
const around = (c: P, r: number, a: number): P => ({ x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r });

/** Pastel hues vanish on the pale floor, so light effects are drawn in their strong version. */
function vivid(c: THREE.Color): void {
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl, THREE.SRGBColorSpace);
  if (hsl.s > 0.15) c.setHSL(hsl.h, Math.max(hsl.s, 0.95), Math.min(hsl.l, 0.6), THREE.SRGBColorSpace);
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Icon outlines in a unit square, drawn as paths so they never depend on installed fonts. */
const icon = (draw: (g: CanvasRenderingContext2D) => void) => (g: CanvasRenderingContext2D, s: number): void => {
  g.scale(s, s);
  g.fillStyle = '#ffffff';
  g.beginPath();
  draw(g);
  g.fill();
};
const heartPath = (g: CanvasRenderingContext2D): void => {
  g.moveTo(0.5, 0.9);
  g.bezierCurveTo(-0.1, 0.5, 0.1, 0.05, 0.5, 0.3);
  g.bezierCurveTo(0.9, 0.05, 1.1, 0.5, 0.5, 0.9);
};

const TEXTURES: Partial<Record<Kind, () => THREE.CanvasTexture>> = {
  glow: () => canvasTexture(64, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.4, 'rgba(255,255,255,0.85)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  }),
  puff: () => canvasTexture(64, (g, s) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const x = s / 2 + Math.cos(a) * s * 0.17;
      const y = s / 2 + Math.sin(a) * s * 0.17;
      const r = g.createRadialGradient(x, y, 0, x, y, s * 0.3);
      r.addColorStop(0, 'rgba(255,255,255,0.35)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    }
  }),
  note: () => canvasTexture(64, icon((g) => {
    g.ellipse(0.36, 0.78, 0.18, 0.13, -0.35, 0, Math.PI * 2);
    g.rect(0.46, 0.12, 0.07, 0.66);
    g.moveTo(0.5, 0.1);
    g.quadraticCurveTo(0.58, 0.3, 0.84, 0.36);
    g.quadraticCurveTo(0.86, 0.52, 0.74, 0.62);
    g.quadraticCurveTo(0.78, 0.42, 0.5, 0.36);
  })),
  heart: () => canvasTexture(64, icon(heartPath)),
  star: () => canvasTexture(64, icon((g) => {
    g.moveTo(0.5, 0.02);
    for (const [cx, cy, x, y] of [[0.54, 0.46, 0.98, 0.5], [0.54, 0.54, 0.5, 0.98], [0.46, 0.54, 0.02, 0.5], [0.46, 0.46, 0.5, 0.02]]) g.quadraticCurveTo(cx, cy, x, y);
  })),
  card: () => canvasTexture(64, (g, s) => {
    g.fillStyle = '#ffffff';
    g.fillRect(s * 0.25, s * 0.1, s * 0.5, s * 0.8);
    g.clearRect(s * 0.31, s * 0.17, s * 0.38, s * 0.66);
    g.translate(s * 0.35, s * 0.34);
    icon(heartPath)(g, s * 0.3);
  }),
  ring: () => canvasTexture(256, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,0)');
    r.addColorStop(0.62, 'rgba(255,255,255,0.35)');
    r.addColorStop(0.82, 'rgba(255,255,255,1)');
    r.addColorStop(0.92, 'rgba(255,255,255,0.4)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  }),
  disc: () => canvasTexture(256, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,0.12)');
    r.addColorStop(0.85, 'rgba(255,255,255,0.3)');
    r.addColorStop(0.97, 'rgba(255,255,255,0.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = s * 0.012;
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.475, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = s * 0.02;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.arc(s / 2, s / 2, s * 0.4, a, a + 0.26);
      g.stroke();
    }
  }),
  crack: () => canvasTexture(256, (g, s) => {
    g.strokeStyle = '#ffffff';
    g.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      let a = (i / 11) * Math.PI * 2 + ((i * 7) % 5) * 0.06;
      let x = s / 2;
      let y = s / 2;
      for (let j = 0; j < 5; j++) {
        a += (((i * 13 + j * 29) % 11) / 11 - 0.45) * 0.9;
        const nx = x + Math.cos(a) * s * 0.085;
        const ny = y + Math.sin(a) * s * 0.085;
        g.lineWidth = s * 0.02 * (1 - j / 5.5);
        g.globalAlpha = 1 - j / 6;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        x = nx;
        y = ny;
      }
    }
  }),
  slash: () => canvasTexture(256, (g, s) => {
    // Crescent facing the bottom of the canvas (+z on the board), its tail fading out.
    const n = 60;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const a = Math.PI * (0.04 + 0.92 * k);
      const w = Math.sin(k * Math.PI) ** 0.8 * s * 0.22;
      for (let j = 0; j < 4; j++) {
        g.globalAlpha = k ** 0.8 * [1, 0.8, 0.5, 0.22][j];
        g.strokeStyle = '#ffffff';
        g.lineWidth = w / 4 + 1;
        g.beginPath();
        g.arc(s / 2, s / 2, s * 0.485 - w / 8 - (j * w) / 4, a, a + 0.07);
        g.stroke();
      }
    }
  }),
  cone: () => canvasTexture(256, (g, s) => {
    const r = g.createRadialGradient(s / 2, 0, 0, s / 2, 0, s);
    r.addColorStop(0, 'rgba(255,255,255,0.95)');
    r.addColorStop(0.7, 'rgba(255,255,255,0.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    for (let i = 0; i < 5; i++) {
      const w = 0.6 - i * 0.09;
      g.globalAlpha = 0.32;
      g.beginPath();
      g.moveTo(s / 2, 0);
      g.arc(s / 2, 0, s, Math.PI / 2 - w, Math.PI / 2 + w);
      g.fill();
    }
  }),
  beam: () => canvasTexture(64, (g, s) => {
    for (let x = 0; x < s; x++) {
      const c = 1 - Math.abs((x + 0.5) / s - 0.5) * 2;
      g.fillStyle = `rgba(255,255,255,${Math.min(1, c * 1.5).toFixed(3)})`;
      g.fillRect(x, 0, 1, s);
    }
  }),
  // Trail behind a projectile: full at the head (right), thinning out to nothing.
  ribbon: () => canvasTexture(128, (g, s) => {
    for (let x = 0; x < s; x++) {
      const k = x / (s - 1);
      const half = (s / 2) * (0.25 + 0.75 * k ** 0.7);
      const grad = g.createLinearGradient(0, s / 2 - half, 0, s / 2 + half);
      const a = (k ** 1.3).toFixed(3);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.3, `rgba(255,255,255,${a})`);
      grad.addColorStop(0.7, `rgba(255,255,255,${a})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(x, 0, 1, s);
    }
  }),
  rocket: () => canvasTexture(64, (g, s) => {
    ['#ffe23a', '#1d2a1c', '#8dff3a', '#1d2a1c', '#ffe23a', '#1d2a1c', '#8dff3a', '#ffe23a'].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(0, (i * s) / 8, s, s / 8 + 1);
    });
  }),
  // Pool water: bright caustic lines over a see-through body, soft at the edges.
  water: () => canvasTexture(128, (g, s) => {
    // Light gathers along the borders between neighbouring cells, as it does on a pool floor.
    const cells = Array.from({ length: 22 }, (_, i) => [((i * 0.618) % 1) * s, ((i * 0.367 + 0.13) % 1) * s]);
    const img = g.createImageData(s, s);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        let d1 = 1e9;
        let d2 = 1e9;
        for (const [cx, cy] of cells) {
          const d = Math.hypot(x - cx + Math.sin(y * 0.16) * 3, y - cy + Math.sin(x * 0.13) * 3);
          if (d < d1) {
            d2 = d1;
            d1 = d;
          } else if (d < d2) d2 = d;
        }
        const light = Math.max(0, 1 - (d2 - d1) / 4.5) ** 1.5;
        img.data.set([110 + 145 * light, 175 + 80 * light, 215 + 40 * light, 205 + 50 * light], (y * s + x) * 4);
      }
    }
    g.putImageData(img, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    const r = g.createLinearGradient(0, 0, s, 0);
    r.addColorStop(0, 'rgba(0,0,0,0)');
    r.addColorStop(0.18, 'rgba(0,0,0,1)');
    r.addColorStop(0.82, 'rgba(0,0,0,1)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
    const v = g.createLinearGradient(0, 0, 0, s);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.5, 'rgba(0,0,0,0.8)');
    v.addColorStop(0.93, 'rgba(0,0,0,1)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, s, s);
  }),
  pillar: () => canvasTexture(64, (g, s) => {
    const r = g.createLinearGradient(0, 0, 0, s);
    r.addColorStop(0, 'rgba(255,255,255,0)');
    r.addColorStop(1, 'rgba(255,255,255,0.9)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  }),
};

interface MissileOpts {
  body?: Kind;
  size?: number;
  arc?: number;
  time?: number;
  trail?: boolean;
  /** Sideways bulge of the flight path. */
  bend?: number;
  fromY?: number;
  toY?: number;
  /** Called when it arrives; default is a small impact. */
  land?: () => void;
  delay?: number;
}

interface StreakOpts {
  head?: Kind;
  headColor?: string;
  size?: number;
  width?: number;
  time?: number;
  /** Share of the flight the trail covers. */
  tail?: number;
  /** Sideways launch: how far it swings out, and at what angle from the straight line (0 = forwards). */
  out?: number;
  outAngle?: number;
  lift?: number;
  fromY?: number;
  toY?: number;
  /** Hangs in the air this long before it flies. */
  hold?: number;
  land?: () => void;
}

/** What a champion's effect gets to work with. */
interface Ctx {
  from: P;
  to: P;
  c: string;
  part: string;
  hit: number;
  hits: number;
  radius: number;
  seconds: number;
  /** Time until the hit lands; 0 when it lands right now. */
  flight: number;
}

export class SkillFx {
  private readonly root = new THREE.Group();
  private readonly pools = new Map<Kind, Node[]>();
  private readonly textures = new Map<Kind, THREE.CanvasTexture>();
  private readonly geometries = new Map<Kind, THREE.BufferGeometry>();
  private timers: Array<{ left: number; run: () => void }> = [];

  constructor(
    parent: THREE.Object3D,
    private readonly sparks: (x: number, y: number, z: number, color: string, count: number) => void,
    private readonly shake: (amount: number) => void,
  ) {
    parent.add(this.root);
  }

  public static has(champId: string): boolean {
    return champId in LOOKS;
  }

  public play(ev: CombatEventVfx): void {
    const look = ev.champId ? LOOKS[ev.champId] : undefined;
    // A thrown skill was drawn, impact included, when it left the hand.
    if (ev.champId && ev.champId in THROWN && !ev.flight && (!ev.part || ev.part === 'big')) return;
    look?.(this, {
      from: { x: ev.fromX, z: ev.fromZ },
      to: { x: ev.toX, z: ev.toZ },
      c: ev.color,
      part: ev.part ?? '',
      hit: ev.hit ?? 0,
      hits: ev.hits ?? 1,
      radius: ev.radius ?? 2.4,
      seconds: ev.seconds ?? 1,
      flight: ev.flight ?? 0,
    });
  }

  /** Draws every kind of effect once, unseen, so no shader is built in the middle of a fight. */
  public prewarm(): void {
    for (const kind of Object.keys(MAX_PER_KIND) as Kind[]) {
      this.spawn(kind, '#ffffff', 0.5, (_k, n) => {
        n.obj.position.set(0, 0.3, 0);
        n.obj.scale.setScalar(0.01);
        n.mat.opacity = 0;
      });
    }
  }

  public update(dt: number): void {
    if (this.timers.length > 0) {
      const due = this.timers;
      this.timers = [];
      for (const t of due) {
        t.left -= dt;
        if (t.left <= 0) t.run();
        else this.timers.push(t);
      }
    }
    for (const pool of this.pools.values()) {
      for (const n of pool) {
        if (!n.active) continue;
        n.t += dt;
        if (n.t >= n.life) {
          n.active = false;
          n.obj.visible = false;
          continue;
        }
        n.step(n.t / n.life, n);
      }
    }
  }

  public clear(): void {
    this.timers = [];
    for (const pool of this.pools.values()) {
      for (const n of pool) {
        n.active = false;
        n.obj.visible = false;
      }
    }
  }

  public get activeCount(): number {
    let count = 0;
    for (const pool of this.pools.values()) for (const n of pool) if (n.active) count += 1;
    return count;
  }

  public dispose(): void {
    this.clear();
    for (const pool of this.pools.values()) for (const n of pool) n.mat.dispose();
    for (const n of this.pools.get('ribbon') ?? []) (n.obj as THREE.Mesh).geometry.dispose();
    for (const t of this.textures.values()) t.dispose();
    for (const g of this.geometries.values()) g.dispose();
    this.root.removeFromParent();
  }

  // ---- Building blocks ----

  public after(delay: number, run: () => void): void {
    if (delay <= 0) run();
    else this.timers.push({ left: delay, run });
  }

  private texture(kind: Kind): THREE.CanvasTexture | null {
    const make = TEXTURES[kind];
    if (!make) return null;
    let t = this.textures.get(kind);
    if (!t) this.textures.set(kind, (t = make()));
    return t;
  }

  private geometry(kind: Kind): THREE.BufferGeometry {
    if (kind === 'ribbon') {
      // Every ribbon bends along its own path, so each one owns its geometry.
      const n = RIBBON_POINTS;
      const own = new THREE.BufferGeometry();
      const uv: number[] = [];
      const index: number[] = [];
      for (let i = 0; i < n; i++) {
        uv.push(i / (n - 1), 0, i / (n - 1), 1);
        if (i < n - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      own.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
      own.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      own.setIndex(index);
      return own;
    }
    let g = this.geometries.get(kind);
    if (g) return g;
    if (kind === 'beam') {
      const a = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
      g = mergeGeometries([a, a.clone().rotateZ(Math.PI / 2)]);
    } else if (kind === 'rocket') g = new THREE.CylinderGeometry(0.03, 0.2, 1, 10, 4).rotateX(Math.PI / 2);
    else if (kind === 'pillar') g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
    else if (kind === 'shard') g = new THREE.OctahedronGeometry(0.5, 0);
    else if (kind === 'rock') g = new THREE.DodecahedronGeometry(0.5, 0);
    else if (kind === 'ball') g = new THREE.SphereGeometry(0.5, 14, 10);
    else g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.geometries.set(kind, g);
    return g;
  }

  private spawn(kind: Kind, color: string, life: number, step: (k: number, node: Node) => void): Node | null {
    let pool = this.pools.get(kind);
    if (!pool) this.pools.set(kind, (pool = []));
    let node = pool.find((n) => !n.active);
    if (!node) {
      if (pool.length >= MAX_PER_KIND[kind]) return null;
      const solid = kind === 'shard' || kind === 'rock' || kind === 'ball' || kind === 'rocket';
      const map = this.texture(kind);
      let obj: THREE.Object3D;
      let mat: Node['mat'];
      if (SPRITES.has(kind)) {
        // Normal blending throughout: added light turns every colour white on the pale arena floor.
        mat = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
        obj = new THREE.Sprite(mat as THREE.SpriteMaterial);
      } else {
        mat = kind === 'rock' || kind === 'ball'
          ? new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true })
          : new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: solid, side: THREE.DoubleSide, toneMapped: false });
        obj = new THREE.Mesh(this.geometry(kind), mat);
        obj.rotation.order = 'YXZ';
        if (kind === 'ribbon') obj.frustumCulled = false;
      }
      obj.userData = { kind: 'vfx' };
      this.root.add(obj);
      node = { obj, mat, t: 0, life, active: true, step };
      pool.push(node);
    }
    node.active = true;
    node.t = 0;
    node.life = life;
    node.step = step;
    node.mat.color.set(color);
    if (color !== '#ffffff' && kind !== 'puff' && kind !== 'rock' && kind !== 'ball') vivid(node.mat.color);
    if (kind === 'rock' || kind === 'ball') node.mat.color.multiplyScalar(0.45); // the arena lights are strong
    node.mat.opacity = 1;
    node.obj.position.set(0, 0, 0);
    node.obj.rotation.set(0, 0, 0);
    node.obj.scale.set(1, 1, 1);
    node.obj.visible = true;
    step(0, node);
    return node;
  }

  /** Soft light that swells and fades. */
  public glow(p: P, color: string, size: number, life = 0.25, y = CHEST): void {
    // Kept clear of the floor, which would otherwise cut the light off in a straight line.
    const lift = Math.max(y, size * 0.42);
    this.spawn('glow', color, life, (k, n) => {
      n.obj.position.set(p.x, lift, p.z);
      n.obj.scale.setScalar(size * (0.6 + 0.4 * easeOut(k)));
      n.mat.opacity = (1 - k) * 0.85;
    });
  }

  /** Expanding ground ring. `inward` collapses it instead. */
  public ring(p: P, color: string, radius: number, life = 0.4, inward = false): void {
    this.spawn('ring', color, life, (k, n) => {
      const r = radius * (inward ? 1 - easeOut(k) * 0.9 : 0.2 + 0.8 * easeOut(k));
      n.obj.position.set(p.x, 0.17, p.z);
      n.obj.scale.set(r * 2, 1, r * 2);
      n.mat.opacity = inward ? 0.3 + k * 0.5 : (1 - k) * 0.95;
    });
  }

  /** Marked area that stays on the ground. */
  public zone(p: P, color: string, radius: number, seconds: number, spin = 0.5): void {
    this.spawn('disc', color, seconds, (k, n) => {
      const t = k * seconds;
      const r = radius * Math.min(1, 0.4 + t * 4);
      n.obj.position.set(p.x, 0.13, p.z);
      n.obj.rotation.y = t * spin;
      n.obj.scale.set(r * 2, 1, r * 2);
      n.mat.opacity = Math.min(1, (seconds - t) * 4) * (0.6 + 0.1 * Math.sin(t * 6));
    });
  }

  public crack(p: P, color: string, radius: number, life = 0.9): void {
    const rot = rand(0, 6.28);
    this.spawn('crack', color, life, (k, n) => {
      n.obj.position.set(p.x, 0.15, p.z);
      n.obj.rotation.y = rot;
      n.obj.scale.set(radius * 2, 1, radius * 2);
      n.mat.opacity = (1 - k) ** 0.7 * 0.85;
    });
  }

  public dust(p: P, color: string, count: number, radius: number, life = 0.6): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
      const s = rand(0.7, 1.2);
      this.spawn('puff', color, life * rand(0.8, 1.2), (k, n) => {
        const q = around(p, radius * (0.25 + 0.75 * easeOut(k)), a);
        n.obj.position.set(q.x, 0.3 + k * 0.5, q.z);
        n.obj.scale.setScalar(s * (0.6 + k));
        n.mat.opacity = (1 - k) * 0.55;
      });
    }
  }

  /** Something heavy meets the floor. */
  public slam(p: P, color: string, radius: number, dust = '#cfc4b4'): void {
    this.crack(p, color, radius * 0.8);
    this.ring(p, color, radius, 0.42);
    this.glow(p, color, radius * 1.1, 0.22, 0.6);
    this.dust(p, dust, 7, radius * 0.9);
    this.sparks(p.x, 0.4, p.z, color, 10);
    this.shake(0.22);
  }

  public impact(p: P, color: string, size = 1, y = CHEST): void {
    this.glow(p, color, size * 1.5, 0.2, y);
    this.glow(p, '#ffffff', size * 0.7, 0.12, y);
    this.sparks(p.x, y, p.z, color, Math.max(2, Math.round(size * 4)));
  }

  public explosion(p: P, color: string, core: string, radius: number): void {
    this.glow(p, color, Math.min(3.2, radius * 1.5), 0.28, 0.9);
    this.glow(p, core, Math.min(2, radius * 0.8), 0.18, 0.9);
    this.ring(p, color, radius, 0.38);
    this.dust(p, color, 6, radius * 0.7, 0.5);
    this.sparks(p.x, 0.9, p.z, core, 12);
    this.shake(0.16);
  }

  /** Crescent blade trail. `roll` tilts it: 0 sweeps level, about 1.2 cuts downwards. */
  public slash(p: P, facing: number, color: string, size: number, roll = 0, life = 0.24, y = 1.15): void {
    for (const [c, s, o] of [[color, 1, 0.95], ['#ffffff', 0.9, 0.55]] as const) {
      this.spawn('slash', c, life, (k, n) => {
        n.obj.position.set(p.x, y, p.z);
        n.obj.rotation.set(0, facing + lerp(0.9, -0.55, easeOut(k)), roll);
        n.obj.scale.set(size * 2 * s, 1, size * 2 * s);
        n.mat.opacity = Math.min(1, (1 - k) * 1.6) * o;
      });
    }
  }

  /** Blades circling the champion. */
  public spin(p: P, color: string, radius: number, turns = 1.5, life = 0.45, y = 0.95): void {
    for (const off of [0, Math.PI]) {
      this.spawn('slash', color, life, (k, n) => {
        n.obj.position.set(p.x, y, p.z);
        n.obj.rotation.set(0, off - k * turns * Math.PI * 2, 0);
        const r = radius * 2 * (0.75 + 0.25 * easeOut(k));
        n.obj.scale.set(r, 1, r);
        n.mat.opacity = Math.min(1, (1 - k) * 2.2) * 0.95;
      });
    }
  }

  /** Straight ray between two champions. */
  public beam(a: P, b: P, color: string, width: number, life = 0.25, ya = CHEST, yb = CHEST, core = '#ffffff', steady = false): void {
    for (const [c, w] of [[color, width], [core, width * 0.38]] as const) {
      this.spawn('beam', c, life, (k, n) => {
        const len = Math.max(0.1, Math.hypot(dist(a, b), ya - yb));
        n.obj.position.set(a.x, ya, a.z);
        n.obj.rotation.set(Math.asin((ya - yb) / len), angle(a, b), 0);
        // A held beam keeps its strength until just before it ends.
        const fade = steady ? Math.min(1, (life - n.t) * 14) : Math.min(1, (1 - k) * 2.5);
        const pulse = w * (0.85 + 0.15 * Math.sin(n.t * 60)) * fade;
        n.obj.scale.set(pulse, pulse, len);
        n.mat.opacity = 0.95 * fade;
      });
    }
  }

  /** Jagged electric arc. */
  public lightning(a: P, b: P, color: string, life = 0.2): void {
    const n = 4;
    let prev = a;
    let py = CHEST;
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const next = i === n ? b : { x: lerp(a.x, b.x, k) + rand(-0.35, 0.35), z: lerp(a.z, b.z, k) + rand(-0.35, 0.35) };
      const y = i === n ? CHEST : CHEST + rand(-0.4, 0.4);
      this.beam(prev, next, color, 0.16, life, py, y);
      prev = next;
      py = y;
    }
  }

  /** Column of light standing on the board. */
  public pillar(p: P, color: string, radius: number, height = 6, life = 0.4): void {
    this.spawn('pillar', color, life, (k, n) => {
      const r = radius * (k < 0.15 ? 0.3 + k * 4.6 : 1 - (k - 0.15) * 0.8);
      n.obj.position.set(p.x, 0.1, p.z);
      n.obj.scale.set(r, height, r);
      n.mat.opacity = (1 - k) * 0.45;
    });
    this.ring(p, color, radius * 1.8, life);
  }

  /** Fast tracer: bullets, feathers, arrows, blades. Lands within about a tenth of a second. */
  public bolt(a: P, b: P, color: string, opts: { width?: number; length?: number; spread?: number; impact?: number; fromY?: number; time?: number } = {}): void {
    const spread = opts.spread ?? 0;
    const q = { x: b.x + rand(-spread, spread), z: b.z + rand(-spread, spread) };
    const ya = (opts.fromY ?? CHEST) + rand(-spread, spread) * 0.5;
    const yb = CHEST + rand(-spread, spread);
    const len = opts.length ?? 1.1;
    const w = opts.width ?? 0.2;
    const d = Math.max(0.1, Math.hypot(dist(a, q), ya - yb));
    const life = opts.time ?? Math.min(0.14, 0.05 + d * 0.012);
    for (const [c, s] of [[color, 1], ['#ffffff', 0.45]] as const) {
      this.spawn('beam', c, life, (k, n) => {
        const head = Math.min(1, k * 1.05);
        n.obj.position.set(lerp(a.x, q.x, head), lerp(ya, yb, head), lerp(a.z, q.z, head));
        n.obj.rotation.set(Math.asin((ya - yb) / d), angle(a, q), 0);
        const l = Math.min(len, d * (1 - head) + 0.25);
        n.obj.scale.set(w * s, w * s, l);
        n.mat.opacity = 1;
      });
    }
    this.after(life, () => this.impact(q, color, opts.impact ?? 0.55, yb));
  }

  /** Light ribbon flowing along `path`; its tail covers `tail` of the way and drains into the end point. */
  public ribbon(path: Path, color: string, width: number, time: number, tail = 0.35): void {
    const dir = new THREE.Vector3();
    const side = new THREE.Vector3();
    this.spawn('ribbon', color, time * (1 + tail), (_k, n) => {
      const head = n.t / time;
      const from = Math.max(0, head - tail);
      const to = Math.min(1, head);
      const pos = (n.obj as THREE.Mesh).geometry.getAttribute('position') as THREE.BufferAttribute;
      const w = width * 0.5;
      for (let i = 0; i < RIBBON_POINTS; i++) {
        const k = lerp(from, to, i / (RIBBON_POINTS - 1));
        const [x, y, z] = path(k);
        const [ax, ay, az] = path(Math.max(0, k - 0.02));
        const [bx, by, bz] = path(Math.min(1, k + 0.02));
        side.crossVectors(dir.set(bx - ax, by - ay, bz - az), VIEW);
        if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
        side.normalize().multiplyScalar(w);
        pos.setXYZ(i * 2, x - side.x, y - side.y, z - side.z);
        pos.setXYZ(i * 2 + 1, x + side.x, y + side.y, z + side.z);
      }
      pos.needsUpdate = true;
      n.mat.opacity = 0.95;
    });
  }

  /** The standard TFT projectile: a small bright head on a long thin trail, swinging out before it homes in. */
  public streak(a: P, b: P, color: string, o: StreakOpts = {}): void {
    const time = o.time ?? 0.6;
    const size = o.size ?? 0.55;
    const headColor = o.headColor ?? '#ffffff';
    const head = o.head ?? 'star';
    const ya = o.fromY ?? CHEST;
    const yb = o.toY ?? CHEST;
    const r = angle(a, b);
    const out = o.out ?? 0;
    const p1 = around(a, out || dist(a, b) * 0.33, r + (out ? o.outAngle ?? 0 : 0));
    const p2 = out ? around(p1, dist(a, b) * 0.45, r) : toward(a, b, dist(a, b) * 0.66);
    const lift = o.lift ?? 0.3;
    const path: Path = (t) => {
      const k = t ** 1.2;
      const m = 1 - k;
      const [c0, c1, c2, c3] = [m * m * m, 3 * m * m * k, 3 * m * k * k, k * k * k];
      return [
        c0 * a.x + c1 * p1.x + c2 * p2.x + c3 * b.x,
        c0 * ya + c1 * (ya + lift) + c2 * (yb + lift) + c3 * yb,
        c0 * a.z + c1 * p1.z + c2 * p2.z + c3 * b.z,
      ];
    };
    const place = (n: Node, k: number): void => {
      const [x, y, z] = path(k);
      n.obj.position.set(x, y, z);
      if (head === 'rocket' || head === 'shard') {
        const [ax, ay, az] = path(Math.max(0, k - 0.03));
        const [bx, by, bz] = path(Math.min(1, k + 0.03));
        const flat = Math.hypot(bx - ax, bz - az);
        n.obj.rotation.set(-Math.atan2(by - ay, flat), Math.atan2(bx - ax, bz - az), 0);
        if (head === 'rocket') n.obj.scale.set(size, size, size);
        else n.obj.scale.set(size * 0.3, size * 0.3, size * 1.5);
      } else n.obj.scale.setScalar(size);
      n.mat.opacity = 1;
    };
    const hold = o.hold ?? 0;
    if (hold > 0) {
      this.spawn(head, headColor, hold, (k, n) => {
        place(n, 0);
        n.obj.scale.multiplyScalar(Math.min(1, k * 4));
        n.obj.position.y += Math.sin(n.t * 9 + a.x * 3) * 0.05;
      });
    }
    this.after(hold, () => {
      this.ribbon(path, color, o.width ?? size * 0.6, time, o.tail ?? 0.35);
      this.ribbon(path, headColor, (o.width ?? size * 0.6) * 0.4, time, (o.tail ?? 0.35) * 0.45);
      this.spawn(head, headColor, time, (k, n) => place(n, k));
      this.after(time, o.land ?? (() => this.impact(b, color, size * 1.1, yb)));
    });
  }

  /** Bolts of current braided around each other from end to end. */
  public braid(a: P, b: P, color: string, core: string, width: number, life = 0.28): void {
    const r = angle(a, b) + Math.PI / 2;
    const turns = Math.max(2, dist(a, b) * 0.45);
    this.beam(a, b, color, width * 1.5, life, CHEST, CHEST, core);
    for (const phase of [0, Math.PI]) {
      const path: Path = (k) => {
        const s = Math.sin(k * turns * Math.PI + phase) * width * 0.75;
        return [lerp(a.x, b.x, k) + Math.sin(r) * s, CHEST + Math.cos(k * turns * Math.PI + phase) * width * 0.4, lerp(a.z, b.z, k) + Math.cos(r) * s];
      };
      this.ribbon(path, color, width * 1.1, life * 0.45, 1.2);
    }
  }

  /** A wave of pool water rolling from `a` to `b`. */
  public surf(a: P, b: P, color: string, width: number, time: number): void {
    const r = angle(a, b);
    const len = Math.max(4.5, dist(a, b) * 0.9);
    this.spawn('water', color, time + 0.55, (_k, n) => {
      const k = Math.min(1, n.t / time);
      const head = toward(a, b, dist(a, b) * k);
      const l = Math.min(len, 1.6 + dist(a, b) * k);
      const mid = around(head, -l / 2 + 0.6, r);
      n.obj.position.set(mid.x, 0.35 + Math.sin(k * Math.PI) * 0.25, mid.z);
      n.obj.rotation.set(-0.06, r, 0);
      n.obj.scale.set(width, 1, l);
      n.mat.opacity = Math.min(1, (time + 0.55 - n.t) * 2.2) * 0.9;
    });
    for (let i = 0; i < 6; i++) {
      this.after((i * time) / 6, () => {
        const p = toward(a, b, (dist(a, b) * i) / 5);
        this.dust(p, '#d8fbff', 4, width * 0.35, 0.5);
        this.sparks(p.x, 0.9, p.z, '#8ff4ff', 8);
      });
    }
  }

  /** Projectile with a body and a light trail. */
  public missile(a: P, b: P, color: string, o: MissileOpts = {}): void {
    if (o.delay) {
      this.after(o.delay, () => this.missile(a, b, color, { ...o, delay: 0 }));
      return;
    }
    const body = o.body ?? 'glow';
    const size = o.size ?? 0.7;
    const time = o.time ?? 0.17;
    const arc = o.arc ?? 0.3;
    const ya = o.fromY ?? CHEST;
    const yb = o.toY ?? CHEST;
    const r = angle(a, b) + Math.PI / 2;
    // A trail would swallow the outline of notes and hearts.
    const trail = o.trail ?? !(body === 'note' || body === 'heart');
    const at = (k: number): [number, number, number] => {
      const side = Math.sin(k * Math.PI) * (o.bend ?? 0);
      return [lerp(a.x, b.x, k) + Math.sin(r) * side, lerp(ya, yb, k) + Math.sin(k * Math.PI) * arc, lerp(a.z, b.z, k) + Math.cos(r) * side];
    };
    this.spawn(body, color, time, (k, n) => {
      const [x, y, z] = at(k);
      n.obj.position.set(x, y, z);
      if (body === 'shard') {
        n.obj.rotation.set(-Math.cos(k * Math.PI) * arc * 0.4, angle(a, b), n.t * 12);
        n.obj.scale.set(size * 0.3, size * 0.3, size * 1.5);
      } else {
        if (!SPRITES.has(body)) n.obj.rotation.set(n.t * 9, n.t * 7, 0);
        n.obj.scale.setScalar(size);
      }
      n.mat.opacity = 1;
    });
    if (trail) this.ribbon(at, color, size * 0.75, time, 0.55);
    if (body === 'glow') {
      this.spawn('glow', '#ffffff', time, (k, n) => {
        const [x, y, z] = at(k);
        n.obj.position.set(x, y, z);
        n.obj.scale.setScalar(size * 0.5);
      });
    }
    this.after(time, o.land ?? (() => this.impact(b, color, size * 1.2, yb)));
  }

  /** Blade, spike or rock dropping out of the sky. */
  public drop(p: P, color: string, body: Kind, size: number, land: () => void, time = 0.16): void {
    this.spawn(body, color, time + (body === 'shard' ? 0.3 : 0), (_k, n) => {
      const k = Math.min(1, n.t / time);
      n.obj.position.set(p.x, lerp(6.5, size * 0.45, k * k), p.z);
      if (body === 'shard') {
        n.obj.rotation.set(Math.PI / 2, 0, 0);
        n.obj.scale.set(size * 0.32, size * 0.32, size * 1.7);
      } else n.obj.scale.setScalar(size);
      n.mat.opacity = 1;
    });
    this.after(time, land);
  }

  /** Flat fan of fire, breath or shot in front of the champion. */
  public cone(p: P, facing: number, color: string, length: number, life = 0.35): void {
    this.spawn('cone', color, life, (k, n) => {
      const l = length * (0.35 + 0.65 * easeOut(k));
      const mid = around(p, l / 2 + 0.2, facing);
      n.obj.position.set(mid.x, 0.5, mid.z);
      n.obj.rotation.y = facing;
      n.obj.scale.set(l, 1, l);
      n.mat.opacity = (1 - k) * 0.9;
    });
  }

  /** Crescent wave travelling across the board. */
  public wave(a: P, facing: number, color: string, size: number, length: number, life = 0.4): void {
    for (const c of [color, '#ffffff']) {
      this.spawn('slash', c, life, (k, n) => {
        const q = around(a, length * k, facing);
        const s = size * (0.6 + 0.4 * k) * (c === color ? 2 : 1.8);
        n.obj.position.set(q.x, 0.55, q.z);
        n.obj.rotation.set(0, facing, 0);
        n.obj.scale.set(s, 1, s);
        n.mat.opacity = Math.min(1, (1 - k) * 2) * (c === color ? 0.9 : 0.4);
      });
    }
  }

  /** Motes, notes or stars drifting up around a champion. */
  public rise(p: P, color: string, kind: Kind, count: number, radius = 0.9, life = 0.8): void {
    for (let i = 0; i < count; i++) {
      const q = around(p, rand(0.3, 1) * radius, (i / count) * Math.PI * 2 + rand(-0.4, 0.4));
      const s = kind === 'glow' ? rand(0.25, 0.45) : rand(0.5, 0.75);
      const top = rand(1.6, 2.6);
      this.after(rand(0, 0.18), () => {
        this.spawn(kind, color, life, (k, n) => {
          n.obj.position.set(q.x + Math.sin(k * 5 + i) * 0.12, 0.4 + top * easeOut(k), q.z);
          n.obj.scale.setScalar(s);
          n.mat.opacity = Math.min(1, (1 - k) * 2);
        });
      });
    }
  }

  /** Chain or thread pulling life back to the caster. */
  public drain(caster: P, victim: P, color: string, life = 0.8): void {
    this.beam(victim, caster, color, 0.18, life);
    for (let i = 0; i < 3; i++) this.missile(victim, caster, color, { size: 0.4, time: 0.4, arc: 0.5, trail: false, delay: i * 0.14, land: () => undefined });
  }

  /** Dash trail left on the ground and in the air. */
  public dash(a: P, b: P, color: string): void {
    if (dist(a, b) < 0.4) return;
    this.beam(a, b, color, 0.55, 0.3, 0.9, 0.9);
    this.dust(a, '#d9d2c6', 3, 0.6, 0.4);
  }

  /** Something floating in place for a while. */
  public hover(p: P, color: string, body: Kind, size: number, seconds: number, y = CHEST): void {
    this.spawn(body, color, seconds, (_k, n) => {
      const s = size * Math.min(1, n.t * 5, (seconds - n.t) * 5);
      n.obj.position.set(p.x, y + Math.sin(n.t * 4) * 0.08, p.z);
      n.obj.rotation.set(0, n.t * 2.2, 0);
      if (body === 'shard') n.obj.scale.set(s * 0.55, s, s * 0.55);
      else n.obj.scale.setScalar(s);
      n.mat.opacity = 0.9;
    });
  }

  /** A protective flash around the champion; the lasting shield bubble is drawn with the unit. */
  public guard(p: P, color: string): void {
    this.ring(p, color, 1.7, 0.45);
    this.pillar(p, color, 0.95, 2.6, 0.5);
  }
}

// ---- One look per champion ----

type Look = (f: SkillFx, c: Ctx) => void;
const alternate = (c: Ctx): number => (c.hit % 2 === 0 ? 1 : -1);
const face = (c: Ctx): number => angle(c.from, c.to);

/** Livestream of Note: a stream of gold notes on pink trails that swings out around her and homes in on the target. */
const seraphine: Look = (f, c) => {
  if (c.part === 'stage') {
    // Two crystal speakers hover beside her while she poses.
    for (const s of [-1, 1]) {
      const p = around(c.from, 1.15, face(c) + (s * Math.PI) / 2);
      f.hover(p, s < 0 ? '#a9b8ff' : '#e3a8ff', 'shard', 0.95, c.seconds, 0.9);
    }
    return;
  }
  if (c.part === 'high') {
    f.streak(around(c.from, 0.8, face(c) + Math.PI + rand(-0.9, 0.9)), c.to, '#2aa8ff', {
      headColor: '#8ff4ff', size: 0.95, width: 0.34, time: c.flight, tail: 0.3, out: rand(1.6, 2.6), outAngle: Math.PI + rand(-1.1, 1.1), lift: 0.5,
      land: () => { f.impact(c.to, '#5fd8ff', 1.3); f.ring(c.to, '#5fd8ff', 1.2, 0.3); },
    });
    return;
  }
  const bonus = c.part === 'note';
  // Every note leaves on another side; the stream closes in again at the target.
  const swing = [-1.9, 1.5, -1.1, 2.3, -2.5, 0.9][c.hit % 6] + rand(-0.2, 0.2);
  f.streak(c.from, c.to, bonus ? '#c65cff' : '#ff4f86', {
    headColor: bonus ? '#ffc4f6' : '#ffb04a', size: bonus ? 0.5 : 0.62, width: 0.24, time: c.flight, tail: 0.32, out: rand(1.3, 2.3), outAngle: swing, lift: 0.25,
    land: () => f.impact(c.to, '#ff8a6a', 0.65, rand(0.9, 1.6)),
  });
};

export const LOOKS: Record<string, Look> = {
  DA_19_Ahri: (f, c) => {
    if (c.part === 'heart') {
      f.streak(c.from, c.to, '#ff3f9e', { head: 'heart', headColor: '#ff86c8', size: 1.6, width: 0.7, time: c.flight, tail: 0.5, lift: 0.4, land: () => f.explosion(c.to, '#ff66c4', '#ffd1ec', 1.8) });
      return;
    }
    // The foxfires circling her peel off one after another.
    const a = (c.hit / c.hits) * Math.PI * 2;
    f.streak(around(c.from, 1, a), c.to, '#ff3fae', { head: 'glow', headColor: '#ffc4ec', size: 0.62, width: 0.42, time: c.flight, tail: 0.4, out: 1.5, outAngle: a - face(c), lift: 0.6, land: () => f.impact(c.to, '#ff8ad8', 0.9) });
  },
  DA_Akali_TrueDamage19: (f, c) => {
    if (c.part === 'bomb') {
      f.explosion(c.to, '#34f2c3', '#e8fff8', Math.min(4.5, c.radius));
      return;
    }
    const r = face(c);
    f.slash(c.to, r, '#34f2c3', 1.7, 0.5);
    f.slash(c.to, r + Math.PI, '#ff5f87', 1.5, -0.6);
    f.dust(c.from, '#8fd8c6', 5, 1);
    f.missile(c.from, c.to, '#52ffda', { body: 'ball', size: 0.35, arc: 1.2, time: 0.28, land: () => undefined });
  },
  DA_AkaliKDA19: (f, c) => {
    if (c.part === 'ignite') {
      f.pillar(c.to, '#ff66ff', 1, 3.6, 0.5);
      f.explosion(c.to, '#ff66ff', '#fff0ff', 1.6);
      return;
    }
    f.beam(c.from, c.to, '#d96bff', 0.9, 0.5, 0.25, 0.25);
    f.zone(c.to, ['#ff4fd0', '#4fe3ff', '#ffe14f'][Math.floor(Math.random() * 3)], 1.1, 2.4, 0);
    f.impact(c.to, '#ff86f0', 0.9);
  },
  DA_Alistar19: (f, c) => {
    f.slam(c.from, '#6cc6ff', 5);
    f.ring(c.from, '#d7f0ff', 3.2, 0.55);
  },
  DA_Yasuo19: (f, c) => {
    if (c.part === 'lift') {
      for (let i = 0; i < 4; i++) f.after(i * 0.08, () => f.spin(c.to, '#a5f3ff', 0.7 + i * 0.25, 1.4, 0.55, 0.4 + i * 0.75));
      f.dust(c.to, '#d8f4f7', 6, 1.4, 0.8);
    } else if (c.part === 'slam') {
      f.slash(c.to, face(c), '#7cf5ff', 2, 1.1, 0.28);
      f.slam(c.to, '#7cf5ff', 2.4, '#d8f4f7');
    } else {
      const end = toward(c.from, c.to, dist(c.from, c.to) + 1.6);
      f.beam(c.from, end, '#7cf5ff', 0.5, 0.26);
      f.wave(c.from, face(c), '#b9fbff', 0.8, dist(c.from, end), 0.24);
      f.impact(c.to, '#b9fbff', 1);
    }
  },
  DA_Sett19: (f, c) => {
    const p = toward(c.to, c.from, 0.3);
    f.impact(p, '#ffb347', 1.5, c.hit === 0 ? 1.1 : 1.6);
    f.wave(p, face(c), '#ff8a4d', 0.7, 1.2, 0.2);
    if (c.hit === c.hits - 1) f.ring(c.to, '#ffb347', 1.7, 0.3);
  },
  DA_Jinx19: (f, c) => f.streak(c.from, c.to, '#58f0c8', {
    // Striped cartoon rockets fan out over the board, then dive.
    head: 'rocket', headColor: '#ffffff', size: 1.7, width: 0.42, time: c.flight, tail: 0.3, fromY: 1.5, lift: 1.3, out: 2.2, outAngle: alternate(c) * (0.5 + (c.hit % 3) * 0.35),
    land: () => { f.explosion(c.to, '#b8ff3a', '#fff6a0', 1.4); f.rise(c.to, '#ffe23a', 'star', 3, 0.9, 0.45); },
  }),
  DA_Jhin19: (f, c) => {
    // Every fourth shot is the crescendo: a gold round that pierces the whole line.
    if (c.part === 'fourth') {
      f.beam(c.from, toward(c.from, c.to, 11), '#ffcf5a', 0.75, 0.4);
      f.explosion(c.to, '#ff4f6d', '#ffe9a8', 1.6);
      f.rise(c.from, '#ffcf5a', 'note', 5, 1.2);
    } else {
      f.bolt(c.from, c.to, '#ffd978', { width: 0.32, length: 1.6, impact: 1.3 });
      f.beam(c.from, c.to, '#ffcf5a', 0.2, 0.22);
      f.rise(c.to, '#ffd978', 'note', 2, 0.7);
    }
  },
  DA_Aphelios19: (f, c) => {
    if (c.part === 'shard') {
      const end = around(c.from, 3.2, (c.hit / c.hits) * Math.PI * 2 * 5);
      f.streak(c.from, end, '#8f5cff', { head: 'shard', headColor: '#e6d4ff', size: 0.6, width: 0.24, time: 0.3, tail: 0.5, lift: 0, land: () => undefined });
      return;
    }
    f.streak(c.from, c.to, '#ff3f7a', { head: 'shard', headColor: '#ffd1de', size: 1.2, width: 0.5, time: c.flight || 0.2, tail: 0.5, lift: 0.1, land: () => f.impact(c.to, '#ff7d9c', 1.3) });
  },
  DA_DrMundo19: (f, c) => {
    if (c.hit === 0) f.zone(c.from, '#b6f25a', Math.min(5, c.radius), 1, 1.2);
    f.ring(c.from, '#9be84a', Math.min(5, c.radius), 0.6);
    f.dust(c.from, '#9fd65a', 6, Math.min(3.4, c.radius * 0.8), 0.9);
  },
  DA_Gwen19: (f, c) => {
    const r = face(c) + Math.PI / 2;
    const a = around(c.to, -4.2, r);
    const b = around(c.to, 4.2, r);
    f.beam(a, b, '#7fe6ff', 0.5, 0.34, 0.5, 0.5);
    f.slash(c.to, r, '#7fe6ff', 2.6, 0.5, 0.32);
    f.slash(c.to, r + Math.PI, '#bff4ff', 2.6, -0.5, 0.32);
    f.ring(c.to, '#7fe6ff', 2.4, 0.4);
  },
  DA_Janna19: (f, c) => {
    if (c.part === 'gale') {
      f.spin(around(c.to, rand(0.5, 4.5), rand(0, 6.28)), '#c9fbff', rand(1.4, 2.6), 1.2, 1.1, rand(0.3, 1.6));
      if (c.hit === 0) {
        f.ring(c.to, '#c9fbff', 8, 0.9);
        f.dust(c.to, '#e4fbff', 14, 6, 1.2);
      }
      return;
    }
    f.missile(c.from, c.to, '#a8f0d8', { size: 1.1, arc: 1, bend: (c.hit - 1) * 1.4, time: c.flight || 0.24, land: () => { f.impact(c.to, '#a8f0d8', 1.3); f.ring(c.to, '#d8fff2', 1.5, 0.35); } });
  },
  DA_LeeSin19: (f, c) => {
    const p = toward(c.to, c.from, 0.3);
    if (c.part === 'spin') {
      f.spin(c.from, '#ffd24c', 2.3, 1.6, 0.45, 1.2);
      f.dust(c.to, '#ffe9b0', 5, 1.3, 0.6);
    } else if (c.part === 'fist') {
      f.missile(c.from, c.to, '#ffae33', { size: 2, arc: 0, time: 0.1, land: () => f.explosion(c.to, '#ffae33', '#fff3c4', 2.4) });
      f.wave(p, face(c), '#ffd24c', 1.6, 2.4, 0.3);
    } else {
      f.slash(c.to, face(c), '#ffe066', 1.8, 1.1);
      f.slam(c.to, '#ffe066', 3);
    }
  },
  DA_MissFortune19: (f, c) => f.streak(c.from, c.to, '#6a2cff', {
    head: 'ball', headColor: '#b06aff', size: 0.75, width: 0.85, time: c.flight, tail: 0.75, lift: 0.1,
    land: () => { f.impact(c.to, '#8a4dff', 1.5); f.ring(c.to, '#c06aff', 1.3, 0.28); f.rise(c.to, '#5ff0ff', 'star', 3, 0.9, 0.5); },
  }),
  DA_Mordekaiser19: (f, c) => {
    if (c.part === 'slam') {
      f.slash(c.to, face(c), '#4dffb0', 2.2, 1.2, 0.28);
      f.slam(c.to, '#4dffb0', 2.8, '#7fae9c');
      return;
    }
    for (const side of [-0.9, 0, 0.9]) {
      const r = face(c);
      const off = around({ x: 0, z: 0 }, side, r + Math.PI / 2);
      const far = around(c.from, 5.4, r);
      f.beam({ x: far.x + off.x, z: far.z + off.z }, { x: c.from.x + off.x * 0.5, z: c.from.z + off.z * 0.5 }, '#4dffb0', 0.42, 0.42, 0.35, 0.6);
    }
    f.ring(c.from, '#4dffb0', 3.4, 0.45, true);
  },
  DA_Nunu19: (f, c) => {
    f.missile(c.from, toward(c.from, c.to, dist(c.from, c.to) + 2.4), '#dfe9ff', {
      body: 'ball', size: 1.7, arc: 0, time: 0.55, fromY: 0.9, toY: 0.9, trail: false,
      land: () => f.dust(c.to, '#ffffff', 5, 1.6),
    });
    ['#ff5fae', '#5fd0ff', '#ffe14f', '#8dff7a'].forEach((col, i) => f.beam(c.from, around(c.from, 3.4, face(c) + (i - 1.5) * 0.7), col, 0.3, 0.55, 1.6, 0.2));
    f.ring(c.to, '#d96bff', 3.2, 0.5);
  },
  DA_Pyke19: (f, c) => {
    for (const r of [Math.PI / 4, -Math.PI / 4]) f.beam(around(c.to, -2.6, r), around(c.to, 2.6, r), '#34f2c3', 0.6, 0.45, 0.25, 0.25);
    f.slash(c.to, face(c), '#34f2c3', 1.8, 0.8);
    f.slash(c.to, face(c), '#ff5268', 1.6, -0.8);
    f.dust(c.from, '#4a7a72', 5, 1);
  },
  DA_Rakan19: (f, c) => {
    if (c.part === 'dash') {
      f.dash(c.from, c.to, '#ffd452');
      f.slam(c.to, '#ffd452', 3, '#ffe9b0');
      return;
    }
    f.bolt(around(c.from, 0.8, (c.hit * 2.4) % 6.28), c.to, '#ffd86b', { width: 0.22, length: 0.8, spread: 0.25, impact: 0.8, fromY: 2 });
  },
  DA_Rell19: (f, c) => {
    if (c.part === 'charge') {
      f.dash(c.from, c.to, '#ff8be6');
      f.slam(c.to, '#ff8be6', 3.6);
      f.rise(c.to, '#ffd1f4', 'note', 5, 1.6);
      return;
    }
    for (let i = 0; i < 3; i++) {
      const s = around(c.from, 1.5, (i / 3) * Math.PI * 2);
      f.ring(s, '#c496ff', 2.4, 0.7);
      f.glow(s, '#e8d2ff', 0.9, 0.3, 0.5);
    }
  },
  DA_Smeech19: (f, c) => {
    if (c.part === 'nova') {
      f.slam(c.from, '#f2b84b', 3.8);
      f.guard(c.from, '#ffd98a');
      return;
    }
    f.slash(c.to, face(c), '#ffcf5a', 1.6, alternate(c) * 0.7, 0.18);
    f.impact(c.to, '#ffcf5a', 1);
    f.rise(c.to, '#ffe9a8', 'note', 1, 0.6, 0.5);
  },
  DA_Taliyah19: (f, c) => {
    if (c.part === 'surf') {
      f.surf(c.from, toward(c.from, c.to, dist(c.from, c.to) + 1.2), '#1fd0e6', 6, SURF_SECONDS);
      return;
    }
    if (c.part === 'surfhit') {
      f.ring(c.to, '#5ff0ff', 1.7, 0.4);
      f.dust(c.to, '#d8fbff', 6, 1.1);
      f.impact(c.to, '#5fe4ff', 1.2);
      return;
    }
    f.streak(around(c.from, 0.9, c.hit * 2.1), c.to, '#22c0f0', {
      head: 'rock', headColor: '#4fd6f2', size: 0.85, width: 0.55, time: c.flight, tail: 0.4, lift: 0.9, out: 0.9, outAngle: (c.hit - 1) * 1.1,
      land: () => { f.impact(c.to, '#5fe4ff', 1.2); f.dust(c.to, '#d8fbff', 5, 0.9); },
    });
  },
  DA_Teemo19: (f, c) => f.missile(c.from, c.to, '#ff6f91', {
    body: 'ball', size: 0.9, arc: 2.2, time: c.flight || 0.24, toY: 0.4,
    land: () => { f.explosion(c.to, '#b86bff', '#ffd1f4', 4.4); f.dust(c.to, '#a4e36b', 12, 4.2, 1.1); },
  }),
  DA_Vi19: (f, c) => {
    // Two giant hologram fists take turns.
    const r = face(c);
    const side = around(c.to, 1.3 * alternate(c), r + Math.PI / 2);
    f.missile(side, c.to, alternate(c) > 0 ? '#4cf0ff' : '#ff6fd8', { size: 1.7, arc: 0, time: 0.08, fromY: 1.9, toY: 1.1, land: () => f.impact(c.to, '#4cf0ff', 1.4) });
    f.wave(toward(c.to, c.from, 0.4), r, '#4cf0ff', 0.9, 1.2, 0.18);
    if (c.hit === c.hits - 1) f.slam(c.to, '#4cf0ff', 3.4);
  },
  DA_Vladimir19: (f, c) => {
    if (c.part === 'chandelier') {
      // Tiers of hanging crystals come down together.
      for (let i = 0; i < 14; i++) f.drop(around({ x: 0, z: 0 }, i < 5 ? 0.6 : 1.7, i * 1.26 * (i < 5 ? 1 : 0.55)), i % 3 ? '#ffd452' : '#ff4f6d', 'shard', i < 5 ? 1.9 : 1.2, () => undefined, 0.22);
      f.drop({ x: 0, z: 0 }, '#ffe08a', 'shard', 2.4, () => { f.explosion({ x: 0, z: 0 }, '#ff4f6d', '#ffe9a8', 5.5); f.slam({ x: 0, z: 0 }, '#ffd98a', 6); }, 0.22);
      return;
    }
    f.drain(c.from, c.to, '#e0304f', 0.6);
    f.impact(c.to, '#e0304f', 0.9);
  },
  DA_Zeri19: (f, c) => {
    // Braided gold current over a violet core, running far past the target.
    const start = toward(c.from, c.to, 0.5);
    f.braid(start, toward(c.from, c.to, Math.max(10, dist(c.from, c.to) + 3)), '#ffc21a', '#8a4dff', 0.5, 0.3);
    f.impact(start, '#ffe04a', 0.8);
    f.impact(c.to, '#ffd24a', 1.1);
  },
  DA_Alune19: (f, c) => {
    f.pillar(c.to, '#ffb3cb', 1.5, 8, 0.7);
    f.pillar(c.to, '#ffffff', 0.8, 8, 0.45);
    f.zone(c.to, '#ff86a4', 3.2, 0.7, 0);
    f.rise(c.to, '#ffd1e0', 'star', 5, 1.4);
  },
  DA_Aurora19: (f, c) => {
    const end = toward(c.from, c.to, 11);
    f.beam(c.from, end, '#b78cff', 1, 0.42);
    f.wave(c.from, face(c), '#7fd0ff', 1.5, 9, 0.4);
    f.explosion(c.to, '#b78cff', '#e4f3ff', 2.2);
    f.dust(c.from, '#cdbcff', 5, 1);
  },
  DA_Garen19: (f, c) => {
    f.slash(c.from, face(c), '#6ff3ff', 1.9, 0.5);
    f.wave(c.from, face(c), '#ff5fd0', 1.6, 4.2, 0.4);
    f.wave(c.from, face(c), '#6ff3ff', 1.3, 3.8, 0.42);
  },
  DA_Graves19: (f, c) => {
    const r = face(c);
    f.cone(c.from, r, '#ffb35a', 3.4, 0.24);
    for (let i = -2; i <= 2; i++) f.bolt(c.from, around(c.from, 3.4, r + i * 0.18), '#ffd98a', { width: 0.18, impact: 0.45 });
    f.dust(toward(c.from, c.to, 0.8), '#cfc4b4', 3, 0.6, 0.4);
  },
  DA_Kayle19: (f, c) => {
    const n = c.part === 'swords' ? 6 : 1;
    for (let i = 0; i < n; i++) {
      const p = n === 1 ? c.to : around(c.to, 1.9, (i / n) * Math.PI * 2);
      f.after(i * 0.025, () => f.drop(p, '#ffe08a', 'shard', n === 1 ? 1.6 : 1.2, () => f.impact(p, '#ffd452', 0.9, 0.4), 0.12));
    }
    if (n > 1) f.zone(c.to, '#ffd452', 3.4, 0.6, 0.8);
  },
  DA_Leona19: (f, c) => {
    if (c.hit === 0) f.guard(c.from, '#ffcf5a');
    f.pillar(c.to, c.hit % 2 === 0 ? '#ff8bd8' : '#8fd0ff', 0.42, 7, 0.28);
    f.impact(c.to, '#ffe0f6', 0.8, 0.5);
  },
  DA_Locke19: (f, c) => {
    if (c.part === 'spike') {
      f.missile(c.from, c.to, '#d43a4d', { body: 'shard', size: 0.8, arc: 0.15, bend: (c.hit - 1) * 0.6, time: 0.11 });
      return;
    }
    f.slash(c.to, face(c), '#ff4f4f', 1.8, 0.9);
    f.explosion(c.to, '#b8263f', '#ffb3b3', 1.6);
  },
  DA_Mel19: (f, c) => f.streak(c.from, c.to, '#e8922a', {
    // Gold arrows on thin winding trails.
    headColor: '#ffd45a', size: 0.5, width: 0.16, time: c.flight, tail: 0.6, fromY: 1.7, toY: rand(0.8, 1.7), out: rand(1.4, 3.4), outAngle: rand(-1.7, 1.7), lift: rand(0.2, 1),
    land: () => f.impact(c.to, '#ffc45a', 0.5, rand(0.8, 1.7)),
  }),
  DA_Shyvana19: (f, c) => {
    f.guard(c.from, '#ff8a4d');
    f.spin(c.from, '#ffb35a', 1.9, 1, 0.5, 0.5);
    f.rise(c.from, '#ff9a5a', 'glow', 7, 1.2);
  },
  DA_Thresh19: (f, c) => {
    f.drain(c.from, c.to, '#5fe08a', c.seconds * 0.9);
    f.rise(c.to, '#9dffb8', 'glow', 2, 0.5);
  },
  DA_Vayne19: (f, c) => {
    f.bolt(c.from, c.to, '#ff5a5a', { width: 0.32, length: 1.5, impact: 1.1 });
    f.ring(c.to, '#e8e8ff', 0.9 + c.hit * 0.3, 0.35);
    if (c.hit === c.hits - 1) f.explosion(c.to, '#ff5a5a', '#ffffff', 1.4);
  },
  DA_Wukong19: (f, c) => {
    for (let i = 0; i < 6; i++) {
      const p = around(c.from, 3.6, (i / 6) * Math.PI * 2);
      const [a, b] = c.part === 'back' ? [p, c.from] : [c.from, p];
      f.missile(a, b, '#ffd98a', { size: 0.95, arc: 0, time: 0.32, land: () => f.dust(b, '#fff0c4', 2, 0.6, 0.4) });
    }
    f.ring(c.from, '#ffd452', 3.8, 0.4, c.part === 'back');
  },
  DA_Xayah19: (f, c) => {
    // The feathers gather in fanned rows above her, then rain onto the target.
    const row = c.hit % 3;
    const col = Math.floor(c.hit / 3) % 10;
    const slot = around(c.from, 1 + row * 0.55, face(c) + Math.PI + (col - 4.5) * 0.24);
    const fly = Math.min(0.42, c.flight);
    f.streak(slot, c.to, '#e01f5a', {
      headColor: '#ff8f3a', size: 0.55, width: 0.26, hold: c.flight - fly, time: fly, tail: 0.55, fromY: 1.7 + row * 0.35, toY: rand(0.8, 1.6), lift: 0.4,
      land: () => f.impact(c.to, '#ff5a4a', 0.55, rand(0.8, 1.6)),
    });
  },
  DA_Yone19: (f, c) => {
    if (c.part === 'cleave') {
      f.slash(c.to, face(c), '#ff5f87', 2.7, 0.9, 0.32);
      f.slash(c.to, face(c), '#6fb8ff', 2.5, -0.9, 0.32);
      f.slam(c.to, '#ff8fb0', 2.4);
      return;
    }
    f.slash(c.to, face(c) + rand(-0.8, 0.8), c.c, 1.5, rand(-1.2, 1.2), 0.17);
    f.impact(c.to, c.c, 0.6);
  },
  DA_Yorick19: (f, c) => {
    if (c.part === 'zone') f.zone(c.from, '#5affc8', c.radius, c.seconds, 0.7);
    else if (c.part === 'final') {
      f.slam(c.from, '#5affc8', c.radius);
      f.rise(c.from, '#c9ffee', 'note', 9, 3);
    } else {
      f.ring(c.from, '#5affc8', c.radius, 0.5);
      f.rise(c.from, '#9dffe0', 'note', 4, 2.2);
    }
  },
  DA_Yuumi19: (f, c) => {
    if (c.part === 'collapse') {
      f.explosion(c.to, '#ff8be6', '#e0e4ff', 2.6);
      return;
    }
    f.missile(c.from, c.to, '#7a8bff', { body: 'ball', size: 0.55, arc: 0.2, bend: 1, time: c.flight || 0.18, land: () => { f.spin(c.to, '#9aa8ff', 1, 2, 0.4, 2); f.impact(c.to, '#7a8bff', 0.9); } });
  },
  DA_Zac19: (f, c) => {
    f.slam(c.to, '#4fc8f5', 2.9, '#a9e6ff');
    for (let i = 0; i < 6; i++) f.missile(c.to, around(c.to, rand(1.6, 2.6), i), '#4fc8f5', { body: 'ball', size: rand(0.25, 0.45), arc: 1.3, time: 0.4, fromY: 0.4, toY: 0.1, trail: false, land: () => undefined });
  },
  DA_Amumu19: (f, c) => {
    f.beam(c.from, c.to, '#e6f7d0', 0.3, 0.4);
    f.spin(c.to, '#d8f0b8', 0.8, 1.5, 0.5, 1);
    f.impact(c.to, '#b9f2a0', 0.8);
  },
  DA_Bard19: (f, c) => {
    const end = toward(c.from, c.to, dist(c.from, c.to) + 2);
    for (let i = 0; i < 5; i++) {
      const r = face(c) + Math.PI / 2;
      const o = around({ x: 0, z: 0 }, (i - 2) * 0.55, r);
      f.missile({ x: c.from.x + o.x, z: c.from.z + o.z }, { x: end.x + o.x, z: end.z + o.z }, i % 2 ? '#ffe08a' : '#7fe0d0', { size: 0.95, arc: 0.25, time: 0.4, delay: i * 0.03, fromY: 0.8, toY: 0.8, land: () => undefined });
    }
  },
  DA_Braum19: (f, c) => {
    f.guard(c.from, '#9fd0ff');
    f.slam(c.from, '#7fb0ff', 2.6);
  },
  DA_Briar19: (f, c) => {
    if (c.part === 'land') {
      f.slam(c.to, '#ff5268', 2.4);
      return;
    }
    f.slash(c.to, face(c), '#ff3b55', 1.7, alternate(c) * 0.8, 0.2);
    f.impact(c.to, '#ff5268', 0.9);
  },
  DA_Draven19: (f, c) => {
    if (c.part === 'whirl') {
      f.zone(c.to, '#ffd452', c.radius, c.seconds, 5);
      for (let i = 0; i < 6; i++) f.after(i * 0.5, () => f.spin(c.to, '#ff9a4d', c.radius * 0.9, 1.2, 0.5, 0.45));
      return;
    }
    f.missile(c.from, c.to, '#ffb347', { size: 1.3, arc: 0.3, time: c.flight || 0.13, land: () => { f.spin(c.to, '#ffd452', 1.6, 1.5, 0.35); f.impact(c.to, '#ffd452', 1.3); } });
  },
  DA_Ekko19: (f, c) => {
    f.ring(c.from, '#34f2c3', 2, 0.4, true);
    f.slash(c.to, face(c), '#34f2c3', 1.8, 1, 0.26);
    f.impact(c.to, '#9dfff0', 1.4);
    f.spin(c.from, '#8fffe6', 1.1, -1, 0.5, 0.4);
  },
  DA_Evelynn19: (f, c) => {
    f.slash(c.to, face(c), '#ff5fd0', 2.6, 0.15, 0.3);
    f.slash(c.to, face(c), '#b04dff', 2.1, 0.5, 0.26);
    f.dust(c.from, '#7a3f9e', 5, 1.1);
    f.impact(c.to, '#ff5fd0', 1.1);
  },
  DA_Galio19: (f, c) => {
    f.guard(c.from, '#ffcf8a');
    f.missile(c.from, c.to, '#ffcf8a', { size: 1.2, arc: 0.2, time: c.flight || 0.17, land: () => { f.spin(c.to, '#ffe0b0', 1.2, 2, 0.6, 0.8); f.impact(c.to, '#ffcf8a', 1.2); } });
  },
  DA_Kaisa19: (f, c) => f.missile(around(c.from, 0.7, face(c) + Math.PI * (0.6 + c.hit * 0.4)), c.to, '#b86bff', { size: 0.6, arc: 0.8, bend: (c.hit - 1) * 1.1, time: 0.17 }),
  DA_KSante19: (f, c) => {
    if (c.part === 'dash') {
      f.dash(c.from, c.to, '#ffb347');
      f.wave(toward(c.to, c.from, 0.6), face(c), '#ffb347', 1.2, 1.6, 0.25);
      f.impact(c.to, '#ffd98a', 1.2);
      return;
    }
    f.slam(c.to, '#ff9a3d', 2.3);
  },
  DA_Malzahar19: (f, c) => {
    f.beam(c.from, c.to, '#3fd81a', 1.15, c.seconds + 0.08, 1.7, CHEST, '#e4ffb0', true);
    f.zone(c.to, '#7dff3a', 2.4, c.seconds + 0.12, 0.8);
    f.ring(c.to, '#b6ff5a', 2.4, 0.4);
    f.impact(c.to, '#8dff4a', 1.2);
  },
  DA_Senna19: (f, c) => {
    f.beam(c.from, c.to, '#5fffd8', 0.45, 0.25);
    if (c.part === 'marked') f.explosion(c.to, '#34f2c3', '#ffffff', 2);
    else {
      f.explosion(c.to, '#2fa890', '#c9fff2', 1.3);
      f.zone(c.to, '#34f2c3', 0.8, 1.6, 1.5);
    }
  },
  DA_Swain19: (f, c) => {
    if (c.part === 'form') {
      f.pillar(c.from, '#d42a3a', 1.2, 3.4, 0.6);
      f.rise(c.from, '#ff5a5a', 'glow', 8, 1.3);
      return;
    }
    f.zone(c.from, '#d42a3a', c.radius, 0.9, -1.2);
    f.ring(c.from, '#ff5a5a', c.radius, 0.5, true);
  },
  DA_Syndra19: (f, c) => f.missile(c.from, c.to, '#e9dcff', {
    body: 'ball', size: 0.7, arc: c.part === 'bounce' ? 1.2 : 0.1, time: c.flight || 0.2,
    land: () => f.explosion(c.to, '#b98bff', '#ffffff', c.part === 'bounce' ? 1 : 1.7),
  }),
  DA_Tibbers19: (f, c) => {
    f.guard(c.from, '#ff7a3d');
    f.ring(c.from, '#ffb35a', 2.8, 0.5);
    f.rise(c.from, '#ff8a4d', 'glow', 9, 1.4);
  },
  DA_Viego19: (f, c) => {
    if (c.part === 'summon') {
      for (let i = 0; i < 10; i++) {
        const p = around(c.to, 1.9, (i / 10) * Math.PI * 2);
        f.missile(p, p, '#4dffb0', { body: 'shard', size: 0.8, arc: 0.5, time: c.seconds, fromY: 1.6, toY: 2, trail: false, land: () => undefined });
      }
      f.zone(c.to, '#4dffb0', 1.9, c.seconds + 0.4, 1);
      return;
    }
    f.streak(around(c.to, 1.9, (c.hit / c.hits) * Math.PI * 2), c.to, '#2fe08a', { head: 'shard', headColor: '#c8ffe4', size: 1, width: 0.35, time: c.flight || 0.12, tail: 0.8, fromY: 2, lift: 0, land: () => f.impact(c.to, '#4dffb0', 0.7) });
  },
  DA_Annie19: (f, c) => {
    const r = face(c);
    f.guard(c.from, '#ffb35a');
    f.cone(c.from, r, '#ff6b2d', 3.6, 0.5);
    for (let i = 0; i < 9; i++) f.missile(c.from, around(c.from, rand(2.2, 3.6), r + rand(-0.6, 0.6)), i % 2 ? '#ff7a2d' : '#ffd05a', { size: rand(0.6, 1), arc: 0.3, time: rand(0.2, 0.36), trail: false, toY: 0.6, land: () => undefined });
  },
  DA_Ashe19: (f, c) => {
    for (const o of [-1, 0, 1]) {
      const end = around(c.from, dist(c.from, c.to) + (o ? 0.8 : 0), face(c) + o * 0.1);
      f.streak(toward(c.from, c.to, 0.5), end, '#2fb4ff', { head: 'shard', headColor: '#d4f7ff', size: 0.8, width: 0.3, time: c.flight, tail: 0.6, lift: 0.15, land: () => f.impact(end, '#8fe4ff', o ? 0.4 : 0.9) });
    }
  },
  DA_Camille19: (f, c) => {
    f.slash(c.from, face(c), '#ff5a5a', 2.7, 0.12, 0.3);
    f.slash(c.from, face(c), '#7fd0ff', 2.2, 0.12, 0.26);
    f.impact(c.to, '#ff8a8a', 1.1);
  },
  DA_Elise19: (f, c) => f.missile(c.from, c.to, '#f0f4ff', {
    size: 0.7, arc: 0.1, time: c.flight || 0.14,
    land: () => { f.spin(c.to, '#ffffff', 0.7, 1.4, 0.6, 0.7); f.spin(c.to, '#e0e8ff', 0.6, -1.4, 0.6, 1.4); f.impact(c.to, '#ffffff', 0.8); },
  }),
  DA_Ezreal19: (f, c) => {
    f.missile(c.from, c.to, '#7fd0ff', { size: 0.8, arc: 0, time: c.flight || 0.1 });
    f.missile(c.from, c.to, '#ff5f87', { size: 1, arc: 0, time: c.flight || 0.1, delay: 0.05, land: () => f.explosion(c.to, '#ff5f87', '#ffe0ea', c.part === 'big' ? 3.4 : 2) });
  },
  DA_Gnar19: (f, c) => f.missile(c.from, c.to, '#c98a55', { body: 'rock', size: 0.85, arc: 0.9, time: c.flight || 0.2, land: () => { f.impact(c.to, '#ffb37a', 1.1); f.dust(c.to, '#d9b48a', 4, 0.9); } }),
  DA_Gragas19: (f, c) => {
    if (c.part === 'cheer') {
      f.rise(c.from, c.hit % 2 ? '#7fd0ff' : '#ff8be6', 'star', 4, 1.1);
      f.ring(c.from, '#d96bff', 1.6, 0.4);
      return;
    }
    f.impact(c.to, '#d96bff', 1.6);
    f.ring(c.to, '#ff8be6', 1.6, 0.35);
  },
  DA_Illaoi19: (f, c) => {
    const p = toward(c.from, c.to, 2);
    f.beam(c.from, toward(c.from, c.to, 3.6), '#5ad0c0', 0.9, 0.35, 2, 0.2);
    f.slam(p, '#7ae0c8', 2.4);
  },
  DA_Jax19: (f, c) => {
    f.slash(c.to, face(c), '#4cf0ff', 1.7, 1.1, 0.26);
    f.lightning(c.from, c.to, '#4cf0ff');
    f.explosion(c.to, '#4cf0ff', '#ffffff', 1.3);
  },
  DA_Karthus19: (f, c) => {
    f.pillar(c.to, '#52b8ff', 0.8, 8, 0.55);
    f.pillar(c.to, '#e0f3ff', 0.35, 8, 0.4);
    f.slam(c.to, '#52b8ff', 1.5, '#7f9fb8');
  },
  DA_Katarina19: (f, c) => {
    if (c.part === 'spin') f.spin(c.from, '#ff5268', c.radius, 2, 0.42);
    else {
      f.slash(c.to, face(c), '#ff5268', 1.7, 0.9);
      f.slash(c.to, face(c), '#ffd98a', 1.5, -0.9);
      f.impact(c.to, '#ff5268', 1.3);
    }
  },
  DA_Kayn19: (f, c) => {
    f.slash(c.to, face(c), '#c23bff', 2.6, 0.15, 0.32);
    f.slash(c.to, face(c), '#ff5f87', 2.2, 0.15, 0.28);
    f.dust(c.to, '#6b4a8a', 5, 1.4);
  },
  DA_Kennen19: (f, c) => {
    f.lightning(c.from, c.to, '#8be9ff', 0.26);
    f.impact(c.to, '#d8f8ff', 0.7);
  },
  DA_Kobuko19: (f, c) => {
    f.rise(c.from, c.hit % 2 ? '#ffe14f' : '#ff8be6', 'star', 3, 1);
    f.ring(c.from, '#ff8be6', 1.5, 0.45);
  },
  DA_Lillia19: (f, c) => {
    f.slash(c.to, face(c), '#ff9ed8', 1.9, 1, 0.28);
    f.slam(c.to, '#d96bff', 2.2, '#ffd1ec');
    f.rise(c.to, '#ffd1ec', 'star', 5, 1.5);
  },
  DA_Lucian19: (f, c) => {
    const end = toward(c.from, c.to, dist(c.from, c.to) + 0.4);
    f.streak(toward(c.from, c.to, 0.5), end, '#ff1f4a', { head: 'shard', headColor: '#ffb0c0', size: 1.3, width: 0.6, time: c.flight, tail: 0.7, lift: 0, land: () => { f.impact(c.to, '#ff4a6a', 1.4); f.rise(c.to, '#ff6a8a', 'heart', 2, 0.6, 0.5); } });
    f.impact(toward(c.from, c.to, 0.6), '#ff6a8a', 0.7);
  },
  DA_Lulu19: (f, c) => {
    if (c.part === 'grow') {
      f.pillar(c.to, '#7bd88f', 1.2, 3.4, 0.6);
      f.slam(c.to, '#9dffb0', 1.8, '#d8ffe0');
    } else {
      f.missile(c.from, c.to, '#ff8be6', { size: 0.7, arc: 0.8, time: 0.2 });
      f.rise(c.to, '#ffd1f4', 'star', 6, 1);
    }
  },
  DA_Lux19: (f, c) => {
    f.beam(c.from, c.to, '#fff0a8', 0.7, 0.34);
    ['#ff7bd5', '#7bd8ff', '#8dff9a'].forEach((col, i) => f.beam(c.to, around(c.to, 2.8, face(c) + (i - 1) * 0.6), col, 0.36, 0.34));
    f.impact(c.to, '#ffffff', 1.4);
  },
  DA_Nasus19: (f, c) => {
    f.zone(c.from, '#e6c57a', c.radius, c.seconds, 0.35);
    f.zone(c.from, '#ffe9a8', c.radius * 0.6, c.seconds, -0.5);
    for (let i = 0; i < c.seconds; i++) f.after(i, () => f.ring(c.from, '#ffd98a', c.radius, 0.7));
  },
  DA_Neeko19: (f, c) => {
    const col = ['#ff5fc0', '#ffc23a', '#4fe0a8'][c.hit % 3];
    f.streak(c.from, c.to, col, { head: 'ball', headColor: col, size: 0.6, width: 0.45, time: c.flight, tail: 0.6, lift: 1.5, out: 1.6, outAngle: (c.hit - 1) * 1.2, land: () => { f.impact(c.to, col, 1); f.ring(c.to, col, 1.3, 0.35); f.dust(c.to, '#ffc4ec', 4, 0.9, 0.6); } });
  },
  DA_Olaf19: (f, c) => {
    f.slash(c.to, face(c), '#ff6036', 1.9, 0.9);
    f.impact(c.to, '#ff8a5a', 1.4);
    f.rise(c.from, '#ff6036', 'glow', 5, 1);
  },
  DA_Qiyana19: (f, c) => {
    const start = toward(c.to, c.from, 1.2);
    f.wave(start, face(c), '#34f2c3', 1.3, 3, 0.32);
    f.slash(c.to, face(c), '#ffd452', 1.8, 0.3);
    f.impact(c.to, '#34f2c3', 1.1);
  },
  DA_RenataGlasc19: (f, c) => {
    if (c.part === 'tick') {
      f.dust(c.to, '#b8e86b', 1, 0.5, 0.7);
      return;
    }
    f.missile(c.from, c.to, '#c4ff5a', { body: 'note', size: 0.9, arc: 0.8, time: 0.2, land: () => f.dust(c.to, '#b8e86b', 5, 1, 0.8) });
  },
  DA_Renekton19: (f, c) => {
    f.spin(c.from, '#36f0e1', 2.4, 2, 0.5);
    f.spin(c.from, '#ffb35a', 1.9, 2, 0.5, 1.3);
    f.dust(c.from, '#cfc4b4', 6, 1.8);
  },
  DA_Samira19: (f, c) => {
    f.streak(around(c.from, 0.35 * alternate(c), face(c) + Math.PI / 2), c.to, '#ff4a3a', {
      head: 'shard', headColor: '#ffe0a0', size: 0.6, width: 0.26, time: c.flight || 0.2, tail: 0.6, lift: 0, toY: rand(0.9, 1.6), land: () => f.impact(c.to, '#ff8a5a', 0.6, rand(0.9, 1.6)),
    });
    f.glow(toward(c.from, c.to, 0.7), '#ffe0a0', 0.6, 0.08);
  },
  DA_Taric19: (f, c) => {
    f.guard(c.from, '#7fe8ff');
    f.zone(c.from, '#8fd8ff', 3.6, 0.8, 0.9);
    f.rise(c.from, '#ffb3f0', 'star', 8, 2.6);
  },
  DA_Tristana19: (f, c) => {
    if (c.part === 'throw') f.missile(c.from, c.to, '#ff9ed8', { body: 'ball', size: 0.5, arc: 1.5, time: 0.38, toY: 0.6, land: () => undefined });
    else f.explosion(c.to, '#ff8a4d', '#ffe9a8', c.part === 'big' ? 2.4 : 1.4);
  },
  DA_TwistedFate19: (f, c) => f.rise(c.from, '#ffd452', 'card', 5, 1, 0.9),
  DA_Varus19: (f, c) => {
    for (let i = 0; i < 9; i++) {
      const p = i === 0 ? c.to : around(c.to, rand(0.5, 2), rand(0, 6.28));
      f.after(i * 0.02, () => f.drop(p, '#e05a8a', 'shard', 0.9, () => f.impact(p, '#ff6f9c', 0.45, 0.3), 0.12));
    }
    f.zone(c.to, '#ff6f9c', 2.2, 0.8, 0);
  },
  DA_Yunara19: (f, c) => {
    for (const s of [-1, 0, 1]) f.missile(c.from, c.to, '#8fe0ff', { size: 0.5, arc: 0.3, bend: s * 0.8, time: 0.17 });
    f.ring(c.from, '#ffb3d8', 1.5, 0.4);
  },
  DA_Ziggs19: (f, c) => f.missile(c.from, c.to, '#5a5f7a', { body: 'ball', size: 0.7, arc: 1.9, time: c.flight || 0.22, toY: 0.4, land: () => f.explosion(c.to, '#ff8be6', '#ffe14f', 2.3) }),
  DA_Zoe19: (f, c) => f.missile(c.from, c.to, '#ffb3f0', { body: 'ball', size: 0.75, arc: 0.7, bend: c.part === 'bounce' ? 0 : 1.6, time: c.flight || 0.22, land: () => { f.explosion(c.to, '#ff8be6', '#e0fbff', 1.5); f.rise(c.to, '#ffe9a8', 'star', 4, 1); } }),
  DA_Nidalee19: (f, c) => {
    if (c.part === 'flower') {
      f.drop(c.to, '#ff8bd8', 'glow', 0.8, () => { f.ring(c.to, '#7bd88f', 1.6, 0.45); f.rise(c.to, '#ffb3d8', 'star', 5, 1); }, 0.12);
      return;
    }
    if (c.part === 'spear') {
      f.missile(c.from, c.to, '#9dffb0', { body: 'shard', size: 1.5, arc: 0.3, time: 0.14, land: () => f.explosion(c.to, '#7bd88f', '#f0fff0', 1.5) });
      return;
    }
    const r = face(c) + alternate(c) * 0.5;
    for (const o of [-0.35, 0, 0.35]) f.slash({ x: c.to.x + Math.sin(r) * o, z: c.to.z + Math.cos(r) * o }, r, '#ffb347', 1.3, alternate(c) * 0.9, 0.2);
    f.impact(c.to, '#ffcf8a', 0.9);
  },
  DA_Seraphine19_Indie: seraphine,
  SeraphineRisingStar: seraphine,
  SeraphineSuperstar: seraphine,
  DA_Sona19: (f, c) => {
    f.wave(c.from, face(c), '#7fd0ff', 2.6, 9, 0.5);
    f.impact(c.to, '#7fd0ff', 1.6);
    f.rise(c.to, '#c9ecff', 'note', 3, 0.9);
  },
  DA_BaronNashor19: (f, c) => {
    f.pillar(c.to, '#a04dff', 1.1, 4.5, 0.6);
    f.slam(c.to, '#c084fc', 2, '#8a6fb0');
  },
};
