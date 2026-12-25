import * as THREE from 'three';
import { ITEMS } from './data';
import { hexToWorld } from './rules';
import type { LootOrb } from './types';

/** Loot orbs as in the live game: a glowing marble with a question mark that is thrown down and burst open by the Tactician. */

type Rarity = LootOrb['rarity'];

// Grey, blue and gold follow Set 19 footage; prismatic is the same marble in its own colours.
const LOOK: Record<Rarity, { dark: string; mid: string; glow: string; body: number; prism: number; halo?: string; sheen?: number; size?: number; deep?: number }> = {
  common: { dark: '#2a323b', mid: '#5d6a76', glow: '#f4f8ff', body: 0.5, prism: 0 },
  blue: { dark: '#221aa6', mid: '#0fb4ff', glow: '#25e6ff', body: 1, prism: 0, size: 1.2, deep: 1 },
  gold: { dark: '#8a2c08', mid: '#ff9200', glow: '#ffd800', body: 1, prism: 0, halo: '#ff8410', sheen: 1, size: 1.5 },
  prismatic: { dark: '#3f1c9c', mid: '#d47bff', glow: '#ffffff', body: 1, prism: 1, size: 1.5 },
};

const RADIUS = 0.56;
const PLANE = 1.6;
const HEIGHT = 0.7;
const THROW = 0.5;

const VERTEX = `
varying vec2 vP;
void main() {
  vP = (uv - 0.5) * 2.0 * ${PLANE.toFixed(2)};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = `
uniform float uTime;
uniform vec3 uDark;
uniform vec3 uMid;
uniform vec3 uGlow;
uniform vec3 uHalo;
uniform float uSheen;
uniform float uBody;
uniform float uPrism;
uniform sampler2D uMark;
uniform float uFilm;
uniform float uDeep;
varying vec2 vP;
// Undoes what the output pass (exposure, ACES film curve, sRGB) is about to do, so that a colour arrives as written.
const mat3 FILM_IN = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 FILM_OUT = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
vec3 unfilm(vec3 col) {
  vec3 y = clamp(inverse(FILM_OUT) * pow(clamp(col, 0.0, 1.0), vec3(2.2)), 0.0, 0.97);
  vec3 a = 1.0 - 0.983729 * y;
  vec3 b = 0.0245786 - 0.4329510 * y;
  vec3 k = 0.000090537 + 0.238081 * y;
  vec3 v = (sqrt(b * b + 4.0 * a * k) - b) / (2.0 * a);
  return max(inverse(FILM_IN) * v, 0.0) * 0.6 / 1.06;
}
void main() {
  float r = length(vP);
  float a = atan(vP.y, vP.x);
  float body = 1.0 - smoothstep(0.96, 1.0, r);
  float rim = exp(-pow((r - 0.95) * 10.0, 2.0));
  float halo = r > 0.95 ? exp(-(r - 0.95) * 5.5) * (1.0 - smoothstep(1.3, 1.58, r)) : 0.0;
  // Three crescents curl in towards the middle.
  float s = sin(a * 3.0 + r * 5.5 - uTime * 1.7);
  float arms = smoothstep(-0.05, 0.7, s) * smoothstep(0.12, 0.45, r);
  float edge = smoothstep(0.82, 1.0, s) * smoothstep(0.3, 0.6, r);
  vec3 rainbow = 0.62 + 0.38 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + r * 0.35 + uTime * 0.22) + a);
  vec3 mid = mix(uMid, rainbow, uPrism);
  vec3 col = mix(uDark, mid, arms * 0.85) + uGlow * edge * 0.28;
  // Blue marbles (live client): deep indigo with thin bright crescents, turning cyan towards the bottom.
  col = mix(col, mix(uDark, uGlow, 0.85 * edge) + (uMid - uDark) * smoothstep(0.1, 1.05, -vP.y + 0.12 * s), uDeep);
  col *= 0.86 + 0.24 * vP.y * (1.0 - uDeep);
  // Prismatic marbles (Set 19 footage): violet in the middle, pink to the left, orange below, mint above.
  vec3 pool = mix(vec3(0.33, 0.13, 0.80), vec3(0.93, 0.27, 0.62), smoothstep(0.0, 0.8, dot(vP, vec2(-0.85, 0.2)) + 0.18 * s));
  pool = mix(pool, vec3(1.0, 0.42, 0.14), smoothstep(0.1, 0.8, -vP.y + 0.15 * s));
  pool = mix(pool, vec3(0.24, 0.86, 0.60), smoothstep(0.3, 0.95, vP.y + 0.15 * s));
  col = mix(col, pool + 0.12 * arms, uPrism);
  // Gold marbles shimmer pink at the top left and mint along the edge.
  col = mix(col, vec3(0.8, 0.2, 0.5), uSheen * 0.38 * smoothstep(0.05, 0.85, dot(vP, vec2(-0.62, 0.78))));
  col = mix(col, vec3(0.55, 1.0, 0.72), uSheen * 0.75 * pow(max(0.0, sin(a * 1.5 + 2.2 + uTime * 0.4)), 14.0) * smoothstep(0.55, 0.85, r));
  vec2 m = vP / 1.24 + 0.5;
  float mark = m.x > 0.0 && m.x < 1.0 && m.y > 0.0 && m.y < 1.0 ? texture2D(uMark, m).a : 0.0;
  col = mix(col, mix(uGlow, vec3(1.0, 0.95, 0.45), uDeep * 0.6 * smoothstep(0.1, -0.5, abs(vP.y) - 0.55) * step(0.0, s)), mark);
  vec3 ring = uGlow;
  col = mix(col, ring, clamp(rim + step(0.98, r), 0.0, 1.0));
  // Its halo runs from cyan at the top left to yellow at the bottom right.
  vec3 halo2 = mix(uHalo, mix(vec3(0.35, 0.95, 1.0), vec3(1.0, 0.93, 0.35), smoothstep(-0.9, 0.9, dot(vP, vec2(0.7, -0.7)))), uPrism);
  col = mix(col, halo2, smoothstep(0.98, 1.12, r));
  gl_FragColor = vec4(mix(col, unfilm(col), uFilm), clamp(max(max(body * max(uBody, mark), rim), halo * (0.75 + 0.25 * uSheen)), 0.0, 1.0));
}
`;

/** Hex colour exactly as it should appear on the screen. */
const plain = (hex: string): THREE.Color => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface OrbEntry {
  id: string;
  group: THREE.Group;
  /** The swirling marble; an anvil or a pile of gold has a model of its own instead. */
  marble: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
  glow: string;
  from: THREE.Vector3;
  at: THREE.Vector3;
  t: number;
  landed: boolean;
}

/** What lies on the board: a lone anvil and plain gold are not wrapped in an orb. */
export function lootShape(o: Pick<LootOrb, 'orbKind' | 'gold' | 'itemId' | 'itemIds' | 'champId' | 'champIds' | 'anvils'>): 'orb' | 'anvil' | 'gold' {
  const items = (o.itemIds?.length ?? 0) + (o.itemId ? 1 : 0);
  const champs = (o.champIds?.length ?? 0) + (o.champId ? 1 : 0);
  if ((o.orbKind === 'component_anvil' || o.orbKind === 'completed_anvil') && items === 1 && champs === 0 && o.gold === 0) return 'anvil';
  return items === 0 && champs === 0 && !o.anvils && o.gold > 0 ? 'gold' : 'orb';
}

interface Bit {
  obj: THREE.Object3D;
  t: number;
  life: number;
  step: (k: number, obj: THREE.Object3D) => void;
}

export class LootOrbs {
  private orbs = new Map<string, OrbEntry>();
  private bits: Bit[] = [];
  private icons = new Map<string, THREE.Texture>();
  private elapsed = 0;
  /** Orbs stay at home while their owner fights in someone else's arena. */
  public away = false;
  /** Whether the frame still goes through the output pass, which would wash the colours out. */
  public film = false;
  private readonly plane = new THREE.PlaneGeometry(RADIUS * 2 * PLANE, RADIUS * 2 * PLANE);
  private readonly pillar = new THREE.CylinderGeometry(0.05, 0.3, 6, 14, 1, true);
  private readonly coin = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14);
  private readonly coinMat = new THREE.MeshStandardMaterial({ color: '#ffc02e', emissive: '#ff9d00', emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.3 });
  private readonly ball = new THREE.SphereGeometry(0.4, 28, 18);
  private readonly stand = ((): THREE.ExtrudeGeometry => {
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.27 : 0.56;
      star.lineTo(Math.sin((i * Math.PI) / 5) * r, Math.cos((i * Math.PI) / 5) * r);
    }
    return new THREE.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }).rotateX(-Math.PI / 2);
  })();
  private readonly cushion = new THREE.SphereGeometry(0.62, 4, 10).rotateY(Math.PI / 4).scale(1.2, 0.24, 1.2);
  private readonly mark = canvasTexture(128, (g) => {
    g.fillStyle = '#fff';
    g.font = '900 112px "Arial Black", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#fff';
    g.shadowBlur = 8;
    g.fillText('?', 64, 70);
  });
  private readonly star = canvasTexture(128, (g) => {
    g.translate(64, 64);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 34);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow;
    g.fillRect(-64, -64, 128, 128);
    g.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(0, -62);
      g.lineTo(6, 0);
      g.lineTo(-6, 0);
      g.fill();
      g.rotate(Math.PI / 2);
    }
  });

  constructor(private readonly scene: THREE.Scene) {}

  public get size(): number {
    return this.orbs.size;
  }

  public sync(list: LootOrb[]): void {
    const open = new Set<string>();
    for (const o of list) {
      if (o.collected) continue;
      open.add(o.id);
      if (this.orbs.has(o.id)) continue;
      const hex = hexToWorld(o.col, o.row);
      const at = new THREE.Vector3(o.x ?? hex.x, 0, o.z ?? hex.z);
      const shape = lootShape(o);
      const group = new THREE.Group();
      const marble = shape === 'orb' ? this.marble(o.rarity) : null;
      group.add(marble ?? (shape === 'anvil' ? this.anvil(o.orbKind === 'completed_anvil') : this.pile(o.gold)));
      const from = new THREE.Vector3(o.fromX ?? at.x, 0.4, o.fromZ ?? at.z - 1.2);
      group.position.copy(from);
      this.scene.add(group);
      const glow = shape === 'gold' ? '#ffe27a' : LOOK[o.rarity].glow;
      this.orbs.set(o.id, { id: o.id, group, marble, glow, from, at, t: 0, landed: false });
    }
    for (const [id, e] of this.orbs) if (!open.has(id)) this.drop(id, e);
  }

  /** The first landed orb within `reach` of a point. */
  public near(x: number, z: number, reach: number): { id: string; x: number; z: number } | null {
    if (this.away) return null;
    let best: { id: string; x: number; z: number } | null = null;
    let least = reach;
    for (const e of this.orbs.values()) {
      const d = Math.hypot(e.at.x - x, e.at.z - z);
      if (e.landed && d < least) {
        least = d;
        best = { id: e.id, x: e.at.x, z: e.at.z };
      }
    }
    return best;
  }

  /** The orb bursts in a star; what was inside pops up as icons, and coins run to the Tactician. */
  public open(id: string, items: string[], gold: number, tactician: THREE.Object3D): void {
    const e = this.orbs.get(id);
    if (!e) return;
    const at = e.group.position.clone();
    this.drop(id, e);
    const flash = this.sprite(this.star, e.glow, 2.4);
    flash.position.copy(at);
    this.add(flash, 0.32, (k) => {
      flash.scale.setScalar(1.2 + Math.sin(k * Math.PI) * 1.9);
      flash.material.opacity = 1 - k * k;
    });
    for (let i = 0; i < 14; i++) {
      const s = this.sprite(this.star, i % 3 ? '#9a6bff' : '#b8f4ff', 0.3);
      const a = Math.random() * 6.28;
      const reach = 0.5 + Math.random() * 1.1;
      const size = 0.16 + Math.random() * 0.22;
      this.add(s, 0.55 + Math.random() * 0.5, (k) => {
        const out = 1 - (1 - k) * (1 - k);
        s.position.set(at.x + Math.cos(a) * reach * out, at.y + 0.5 * out - 0.5 * k * k, at.z + Math.sin(a) * reach * out);
        s.scale.setScalar(size * (1 - k));
      });
    }
    items.forEach((itemId, i) => {
      const def = ITEMS[itemId];
      if (!def?.iconUrl) return;
      const card = new THREE.Group();
      const frame = this.sprite(null, '#c79a45', 0.8);
      const icon = this.sprite(this.icon(def.iconUrl), '#ffffff', 0.7);
      frame.renderOrder = 8;
      icon.renderOrder = 9;
      card.add(frame, icon);
      const x = at.x + (i - (items.length - 1) / 2) * 0.95;
      this.add(card, 0.95, (k) => {
        card.position.set(x, at.y + 0.2 + Math.min(1, k * 4) * 0.45, at.z + 0.3);
        card.scale.setScalar(Math.min(1, k * 7));
        frame.material.opacity = icon.material.opacity = Math.min(1, (1 - k) * 4);
      });
    });
    const coins = Math.min(10, gold);
    for (let i = 0; i < coins; i++) {
      const c = new THREE.Mesh(this.coin, this.coinMat);
      const a = (i / coins) * 6.28 + Math.random();
      const land = new THREE.Vector3(at.x + Math.cos(a) * (0.5 + Math.random() * 0.6), 0.14, at.z + Math.sin(a) * (0.5 + Math.random() * 0.6));
      const spin = 8 + Math.random() * 8;
      let down = false;
      this.add(c, 0.95 + i * 0.04, (k) => {
        const up = Math.min(1, k / 0.5);
        if (k >= 0.5 && !down) {
          down = true;
          this.shaft(land);
        }
        if (k < 0.5) c.position.lerpVectors(at, land, up).setY(at.y + (0.14 - at.y) * up + Math.sin(up * Math.PI) * 1.3);
        else if (k > 0.65) c.position.lerpVectors(land, tactician.position, ((k - 0.65) / 0.35) ** 2).add(new THREE.Vector3(0, 0.6 * ((k - 0.65) / 0.35), 0));
        c.rotation.set(k < 0.5 ? k * spin : 0, k * 4, k < 0.5 ? k * spin * 0.7 : 0);
      });
    }
  }

  public update(dt: number, camera: THREE.Camera): void {
    this.elapsed += dt;
    let i = 0;
    for (const e of this.orbs.values()) {
      i += 1;
      e.t += dt;
      const k = Math.min(1, e.t / THROW);
      e.group.visible = !this.away;
      e.group.position.lerpVectors(e.from, e.at, k);
      e.group.position.y = HEIGHT + Math.sin(k * Math.PI) * 1.9;
      if (e.marble) {
        if (k >= 1) e.group.position.y += Math.sin(this.elapsed * 2.4 + i) * 0.05;
        e.marble.quaternion.copy(camera.quaternion);
        e.marble.material.uniforms.uTime.value = this.elapsed + i;
        e.marble.material.uniforms.uFilm.value = this.film ? 1 : 0;
      }
      if (k >= 1 && !e.landed) {
        e.landed = true;
        this.land(e.at);
      }
    }
    for (let n = this.bits.length - 1; n >= 0; n--) {
      const b = this.bits[n];
      b.t += dt;
      const k = Math.min(1, b.t / b.life);
      b.step(k, b.obj);
      if (k < 1) continue;
      this.scene.remove(b.obj);
      this.free(b.obj);
      this.bits.splice(n, 1);
    }
  }

  public dispose(): void {
    for (const [id, e] of this.orbs) this.drop(id, e);
    for (const b of this.bits) {
      this.scene.remove(b.obj);
      this.free(b.obj);
    }
    this.bits = [];
    for (const t of [this.mark, this.star, ...this.icons.values()]) t.dispose();
    for (const g of [this.plane, this.pillar, this.coin, this.ball, this.stand, this.cushion]) g.dispose();
    this.coinMat.dispose();
  }

  private marble(rarity: Rarity): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const look = LOOK[rarity];
    const marble = new THREE.Mesh(
      this.plane,
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uDark: { value: plain(look.dark) },
          uMid: { value: plain(look.mid) },
          uGlow: { value: plain(look.glow) },
          uHalo: { value: plain(look.halo ?? look.glow) },
          uSheen: { value: look.sheen ?? 0 },
          uBody: { value: look.body },
          uPrism: { value: look.prism },
          uMark: { value: this.mark },
          uFilm: { value: this.film ? 1 : 0 },
          uDeep: { value: look.deep ?? 0 },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    marble.renderOrder = 6;
    marble.scale.setScalar(look.size ?? 1);
    return marble;
  }

  /** Set 19's anvil: a striped ball on a star stand on a gold cushion. The completed-item one is the same in gold. */
  private anvil(completed: boolean): THREE.Group {
    const [base, band, foot] = completed ? ['#e08a12', '#ffe79a', '#7a3d0c'] : ['#1f5fe0', '#8fe6ff', '#1a2a78'];
    const g = new THREE.Group();
    const cushion = new THREE.Mesh(this.cushion, new THREE.MeshStandardMaterial({ color: '#d9a441', emissive: '#7a4a08', emissiveIntensity: 0.35, roughness: 0.55, metalness: 0.25 }));
    const stand = new THREE.Mesh(this.stand, new THREE.MeshStandardMaterial({ color: foot, emissive: foot, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.3 }));
    const ball = new THREE.Mesh(this.ball, new THREE.MeshStandardMaterial({ map: this.stripes(base, band), emissive: base, emissiveIntensity: 0.3, roughness: 0.16, metalness: 0.1 }));
    cushion.position.y = 0.14 - HEIGHT;
    stand.position.y = 0.27 - HEIGHT;
    ball.position.y = 0.78 - HEIGHT;
    ball.rotation.z = 0.35;
    g.add(cushion, stand, ball);
    g.traverse((o) => { o.castShadow = true; });
    return g;
  }

  private pile(gold: number): THREE.Group {
    const g = new THREE.Group();
    const coins = Math.min(12, Math.max(3, gold));
    for (let i = 0; i < coins; i++) {
      const c = new THREE.Mesh(this.coin, this.coinMat);
      const stack = i % 3;
      c.position.set([-0.2, 0.2, 0][stack] + (i % 2) * 0.02, 0.06 + Math.floor(i / 3) * 0.065 - HEIGHT, [0.05, 0.05, -0.26][stack]);
      c.castShadow = true;
      g.add(c);
    }
    const shine = this.sprite(this.star, '#ffd64a', 1.1);
    shine.material.opacity = 0.4;
    shine.position.y = 0.3 - HEIGHT;
    g.add(shine);
    return g;
  }

  private stripes(base: string, band: string): THREE.Texture {
    let t = this.icons.get(base);
    if (!t) {
      t = canvasTexture(128, (g) => {
        g.fillStyle = base;
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = band;
        for (const y of [26, 60, 94]) g.fillRect(0, y, 128, 9);
      });
      this.icons.set(base, t);
    }
    return t;
  }

  /** A yellow shaft of light and a few gold sparks where the orb comes to rest. */
  private land(at: THREE.Vector3): void {
    this.shaft(at);
    for (let i = 0; i < 9; i++) {
      const s = this.sprite(this.star, '#ffd84a', 0.2);
      const a = Math.random() * 6.28;
      const reach = 0.5 + Math.random() * 0.8;
      this.add(s, 0.5 + Math.random() * 0.3, (k) => {
        s.position.set(at.x + Math.cos(a) * reach * k, 0.3 + Math.sin(k * Math.PI) * 0.6, at.z + Math.sin(a) * reach * k);
        s.scale.setScalar(0.24 * (1 - k));
      });
    }
  }

  private shaft(at: THREE.Vector3): void {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffe11f', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const shaft = new THREE.Mesh(this.pillar, mat);
    shaft.renderOrder = 7;
    this.add(shaft, 0.45, (k) => {
      shaft.position.set(at.x, 3.1, at.z);
      shaft.scale.set(1 - k * 0.85, 1, 1 - k * 0.85);
      mat.opacity = 1 - k * k;
    });
  }

  private sprite(map: THREE.Texture | null, color: string, size: number): THREE.Sprite {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: false }));
    s.scale.setScalar(size);
    s.renderOrder = 7;
    return s;
  }

  private icon(url: string): THREE.Texture {
    let t = this.icons.get(url);
    if (!t) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      t = loader.load(url);
      t.colorSpace = THREE.SRGBColorSpace;
      this.icons.set(url, t);
    }
    return t;
  }

  private add(obj: THREE.Object3D, life: number, step: Bit['step']): void {
    step(0, obj);
    this.scene.add(obj);
    this.bits.push({ obj, t: 0, life, step });
  }

  private drop(id: string, e: OrbEntry): void {
    this.scene.remove(e.group);
    this.free(e.group);
    this.orbs.delete(id);
  }

  /** Geometries, textures and the coin material are shared and stay. */
  private free(obj: THREE.Object3D): void {
    obj.traverse((o) => {
      const m = (o as THREE.Mesh | THREE.Sprite).material as THREE.Material | undefined;
      if (m && m !== this.coinMat) m.dispose();
    });
  }
}
