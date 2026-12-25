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
  | 'beam' | 'pillar' | 'shard' | 'rock' | 'ball' | 'ribbon' | 'rocket' | 'water'
  | 'slab' | 'bloom' | 'splat' | 'grid' | 'tiles' | 'band' | 'brush' | 'burst' | 'bubble' | 'moon' | 'coin' | 'record' | 'disco' | 'sword' | 'hazard';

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
  slab: 2, bloom: 26, splat: 14, grid: 3, tiles: 3, band: 4, brush: 10, burst: 22, bubble: 10, moon: 24, coin: 30, record: 8, disco: 2, sword: 26, hazard: 4,
};
const SPRITES: ReadonlySet<Kind> = new Set(['glow', 'puff', 'note', 'heart', 'star', 'card', 'burst', 'bubble', 'moon', 'coin', 'record']);
/** Kinds that keep the exact colour they are given. */
const PLAIN: ReadonlySet<Kind> = new Set(['puff', 'rock', 'ball', 'bloom', 'splat', 'bubble', 'brush', 'burst', 'moon']);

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
  // Cartoon burst: a ring of petal clouds with bright rims, the explosion shape most skills of this set share.
  bloom: () => canvasTexture(256, (g, s) => {
    g.translate(s / 2, s / 2);
    for (let i = 0; i < 12; i++) {
      const big = i % 2 ? 1 : 0.9;
      g.save();
      g.rotate((i / 12) * Math.PI * 2);
      const r = g.createLinearGradient(0, s * 0.06, 0, s * 0.48 * big);
      r.addColorStop(0, 'rgba(90,90,90,0.2)');
      r.addColorStop(0.4, 'rgba(110,110,110,0.75)');
      r.addColorStop(0.72, 'rgba(190,190,190,0.92)');
      r.addColorStop(0.9, 'rgba(255,255,255,0.97)');
      r.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = r;
      g.strokeStyle = 'rgba(255,255,255,0.95)';
      g.lineWidth = s * 0.012;
      g.beginPath();
      g.moveTo(0, s * 0.05);
      g.bezierCurveTo(s * 0.09, s * 0.2, s * 0.17, s * 0.47 * big, 0, s * 0.48 * big);
      g.bezierCurveTo(-s * 0.17, s * 0.47 * big, -s * 0.09, s * 0.2, 0, s * 0.05);
      g.fill();
      g.beginPath();
      g.arc(0, s * 0.385 * big, s * 0.095, -0.25, Math.PI + 0.25);
      g.stroke();
      g.restore();
    }
  }),
  // Thick paint blob with uneven spikes and a lighter diamond in the middle.
  splat: () => canvasTexture(128, (g, s) => {
    const star = (n: number, out: number, inn: number, jag: number): void => {
      g.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2;
        const r = s * (i % 2 ? inn : out - ((i * 7) % 5) * jag);
        g.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
      }
      g.closePath();
    };
    g.fillStyle = 'rgba(190,190,190,0.95)';
    star(9, 0.49, 0.3, 0.025);
    g.fill();
    g.fillStyle = '#ffffff';
    star(4, 0.36, 0.13, 0);
    g.fill();
  }),
  // Halftone floor disc with a jagged golden rim.
  grid: () => canvasTexture(256, (g, s) => {
    g.fillStyle = '#ffd21f';
    g.beginPath();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = s * (i % 2 ? 0.43 : 0.47 + ((i * 5) % 7 === 0 ? 0.03 : 0));
      g.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
    }
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.405, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(12,70,66,0.55)';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.405, 0, Math.PI * 2);
    g.fill();
    for (let y = 0; y < 26; y++) {
      for (let x = 0; x < 26; x++) {
        const px = (x + 0.5) / 26 - 0.5;
        const py = (y + 0.5) / 26 - 0.5;
        const d = Math.hypot(px, py);
        if (d > 0.39) continue;
        g.fillStyle = d < 0.12 ? '#b8ff5a' : '#2fe6d0';
        g.beginPath();
        g.arc(s * (px + 0.5), s * (py + 0.5), s * (0.006 + 0.011 * (1 - d / 0.42)), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.strokeStyle = '#2ff0dc';
    g.lineWidth = s * 0.012;
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.29, 0, Math.PI * 2);
    g.stroke();
  }),
  hazard: () => canvasTexture(256, (g, s) => {
    const c = s / 2;
    g.fillStyle = 'rgba(255,236,190,0.75)';
    g.beginPath();
    g.arc(c, c, s * 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,120,190,0.75)';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = s * (i % 2 ? 0.14 : 0.33);
      g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    g.fill();
    g.lineWidth = s * 0.075;
    const n = 28;
    for (let i = 0; i < n; i++) {
      g.strokeStyle = i % 2 ? '#1c1812' : '#ffd21a';
      g.beginPath();
      g.arc(c, c, s * 0.44, (i / n) * Math.PI * 2, ((i + 1.05) / n) * Math.PI * 2);
      g.stroke();
    }
  }),
  // Lit dance floor tiles.
  tiles: () => canvasTexture(256, (g, s) => {
    const colors = ['#ffb347', '#c06aff', '#7a4dff', '#ffd98a', '#e86bff'];
    const n = 6;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (Math.hypot(x - 2.5, y - 2.5) > 3.1) continue;
        const c = s / n;
        g.fillStyle = colors[(x * 2 + y * 3) % colors.length];
        g.globalAlpha = 0.85;
        g.fillRect(x * c + 3, y * c + 3, c - 6, c - 6);
        g.globalAlpha = 0.55;
        g.fillStyle = '#ffffff';
        g.fillRect(x * c + 10, y * c + 10, c - 20, c - 20);
      }
    }
  }),
  // Broad carpet of overlapping circles, orange at the caster's end and violet at the far one.
  band: () => canvasTexture(256, (g, s) => {
    const r = g.createLinearGradient(0, 0, 0, s);
    r.addColorStop(0, 'rgba(255,138,61,0.85)');
    r.addColorStop(0.5, 'rgba(206,82,140,0.85)');
    r.addColorStop(1, 'rgba(130,58,190,0.9)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 6; x++) {
        const cx = ((x + (y % 2) * 0.5) * s) / 5;
        const cy = (y * s) / 8;
        g.fillStyle = (x + y) % 2 ? 'rgba(255,176,96,0.3)' : 'rgba(90,30,140,0.3)';
        g.strokeStyle = 'rgba(255,196,150,0.8)';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(cx, cy, s * 0.1, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    }
    g.fillStyle = 'rgba(214,120,255,0.95)';
    g.fillRect(0, 0, 5, s);
    g.fillRect(s - 5, 0, 5, s);
  }),
  // Black rock split by burning cracks, jagged at the sides.
  slab: () => canvasTexture(256, (g, s) => {
    g.fillStyle = 'rgba(38,26,30,0.92)';
    g.strokeStyle = '#ff7a1a';
    g.lineWidth = 7;
    g.beginPath();
    for (let i = 0; i <= 10; i++) g.lineTo(s * (0.05 + (i % 2) * 0.1), s * (0.04 + i * 0.092));
    for (let i = 10; i >= 0; i--) g.lineTo(s * (0.95 - (i % 2) * 0.12), s * (0.04 + i * 0.092));
    g.closePath();
    g.fill();
    g.stroke();
    g.lineWidth = 4;
    for (let c = 0; c < 5; c++) {
      g.strokeStyle = c % 2 ? '#ffb02e' : '#ff5a1a';
      g.beginPath();
      for (let i = 0; i <= 8; i++) g.lineTo(s * (0.22 + c * 0.14 + (((i * 7 + c * 5) % 5) - 2) * 0.022), s * (0.08 + i * 0.105));
      g.stroke();
    }
  }),
  // One sweep of a wide dry brush, thick at the head and splitting into bristles behind it.
  brush: () => canvasTexture(256, (g, s) => {
    g.lineCap = 'butt';
    for (let b = 0; b < 12; b++) {
      const end = 5.4;
      const start = ((b * 5) % 7) * 0.07;
      const steps = 60;
      for (let i = 0; i < steps; i++) {
        const k = i / steps;
        if (k < start) continue;
        // The bristles run together at the head and part towards the tail.
        g.strokeStyle = `rgba(255,255,255,${(k ** 0.5).toFixed(3)})`;
        g.lineWidth = s * 0.015 * (0.3 + k);
        g.beginPath();
        g.arc(s / 2, s / 2, s * (0.485 - b * 0.0085 * (0.4 + k * 0.8)), k * end, k * end + 0.11);
        g.stroke();
      }
    }
  }),
  burst: () => canvasTexture(128, (g, s) => {
    for (const [scale, a] of [[1, 0.9], [0.62, 1]] as const) {
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.beginPath();
      for (let i = 0; i < 28; i++) {
        const t = (i / 28) * Math.PI * 2;
        const r = s * 0.49 * scale * (i % 2 ? 0.4 : [1, 0.66, 0.85, 0.6, 0.94, 0.7, 0.78][(i / 2) % 7]);
        g.lineTo(s / 2 + Math.cos(t) * r, s / 2 + Math.sin(t) * r);
      }
      g.fill();
    }
  }),
  bubble: () => canvasTexture(128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, 'rgba(255,255,255,0.1)');
    r.addColorStop(0.7, 'rgba(255,255,255,0.28)');
    r.addColorStop(0.93, 'rgba(255,255,255,0.95)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = s * 0.03;
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.36, Math.PI * 1.1, Math.PI * 1.45);
    g.stroke();
  }),
  moon: () => canvasTexture(64, icon((g) => {
    g.arc(0.5, 0.5, 0.47, 0.3, Math.PI + 0.9);
    g.arc(0.62, 0.42, 0.36, Math.PI + 0.75, 0.5, true);
  })),
  coin: () => canvasTexture(64, (g, s) => {
    g.fillStyle = '#d98a12';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.46, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.38, 0, Math.PI * 2);
    g.fill();
    // The money sign as strokes, so it does not depend on a font.
    g.strokeStyle = '#a85f08';
    g.lineWidth = s * 0.075;
    g.beginPath();
    g.moveTo(s * 0.63, s * 0.36);
    g.bezierCurveTo(s * 0.55, s * 0.24, s * 0.34, s * 0.3, s * 0.37, s * 0.42);
    g.bezierCurveTo(s * 0.4, s * 0.53, s * 0.62, s * 0.47, s * 0.63, s * 0.6);
    g.bezierCurveTo(s * 0.63, s * 0.72, s * 0.42, s * 0.74, s * 0.36, s * 0.63);
    g.moveTo(s * 0.5, s * 0.22);
    g.lineTo(s * 0.5, s * 0.78);
    g.stroke();
  }),
  // Vinyl record seen from the camera's angle.
  record: () => canvasTexture(128, (g, s) => {
    const oval = (r: number, c: string): void => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(s / 2, s / 2, s * r, s * r * 0.62, 0, 0, Math.PI * 2);
      g.fill();
    };
    oval(0.49, '#ffb52e');
    oval(0.46, '#17131c');
    oval(0.38, '#3a3044');
    oval(0.36, '#17131c');
    oval(0.29, '#3a3044');
    oval(0.27, '#17131c');
    oval(0.18, '#ffc93a');
    oval(0.04, '#17131c');
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (const a of [-0.6, 2.5]) {
      g.beginPath();
      g.moveTo(s / 2, s / 2);
      g.lineTo(s / 2 + Math.cos(a) * s * 0.45, s / 2 + Math.sin(a) * s * 0.28);
      g.lineTo(s / 2 + Math.cos(a + 0.35) * s * 0.45, s / 2 + Math.sin(a + 0.35) * s * 0.28);
      g.fill();
    }
  }),
  disco: () => canvasTexture(256, (g, s) => {
    const tones = ['#9fc4ff', '#5a7de0', '#d7e8ff', '#8a5cff', '#c79bff', '#4a58b8', '#ffffff'];
    const n = 16;
    g.fillStyle = '#2b2358';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        g.fillStyle = tones[(x * 5 + y * 3 + ((x * y) % 4)) % tones.length];
        g.fillRect((x * s) / n + 1, (y * s) / n + 1, s / n - 2, s / n - 2);
      }
    }
  }),
  // Dark blade with a glowing hilt, pointing down the canvas (+z on the board).
  sword: () => canvasTexture(64, (g, s) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(s * 0.36, s * 0.26);
    g.lineTo(s * 0.64, s * 0.26);
    g.lineTo(s * 0.6, s * 0.8);
    g.lineTo(s * 0.5, s);
    g.lineTo(s * 0.4, s * 0.8);
    g.fill();
    g.fillStyle = '#241a24';
    g.beginPath();
    g.moveTo(s * 0.41, s * 0.26);
    g.lineTo(s * 0.59, s * 0.26);
    g.lineTo(s * 0.56, s * 0.78);
    g.lineTo(s * 0.5, s * 0.95);
    g.lineTo(s * 0.44, s * 0.78);
    g.fill();
    g.fillStyle = '#ff9a2e';
    g.fillRect(s * 0.2, s * 0.19, s * 0.6, s * 0.08);
    g.fillRect(s * 0.45, 0, s * 0.1, s * 0.2);
  }),
  star: () => canvasTexture(64, icon((g) => {
    g.moveTo(0.5, 0.02);
    for (const [cx, cy, x, y] of [[0.54, 0.46, 0.98, 0.5], [0.54, 0.54, 0.5, 0.98], [0.46, 0.54, 0.02, 0.5], [0.46, 0.46, 0.5, 0.02]]) g.quadraticCurveTo(cx, cy, x, y);
  })),
  card: () => canvasTexture(64, (g, s) => {
    g.fillStyle = '#ffffff';
    g.fillRect(s * 0.25, s * 0.1, s * 0.5, s * 0.8);
    g.clearRect(s * 0.31, s * 0.17, s * 0.38, s * 0.66);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillRect(s * 0.31, s * 0.17, s * 0.38, s * 0.66);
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
    ['#f0452a', '#e8402a', '#2a2430', '#3a3242', '#2a2430', '#4a4252', '#2a2430', '#ff8a2e'].forEach((c, i) => {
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
    } else if (kind === 'sword') {
      const a = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      g = mergeGeometries([a, a.clone().rotateZ(Math.PI / 2)]);
    } else if (kind === 'rocket') g = new THREE.CylinderGeometry(0.03, 0.2, 1, 10, 4).rotateX(Math.PI / 2);
    else if (kind === 'pillar') g = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
    else if (kind === 'shard') g = new THREE.OctahedronGeometry(0.5, 0);
    else if (kind === 'rock') g = new THREE.DodecahedronGeometry(0.5, 0);
    else if (kind === 'ball' || kind === 'disco') g = new THREE.SphereGeometry(0.5, 14, 10);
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
      const solid = kind === 'shard' || kind === 'rock' || kind === 'ball' || kind === 'rocket' || kind === 'disco';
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
    if (color !== '#ffffff' && !PLAIN.has(kind)) vivid(node.mat.color);
    if (kind === 'rock' || kind === 'ball') node.mat.color.multiplyScalar(0.45); // the arena lights are strong
    node.mat.opacity = 1;
    if (node.mat instanceof THREE.SpriteMaterial) node.mat.rotation = 0;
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
      if (head === 'moon' || head === 'card') (n.mat as THREE.SpriteMaterial).rotation = n.t * 16;
      if (head === 'rocket' || head === 'shard' || head === 'sword') {
        const [ax, ay, az] = path(Math.max(0, k - 0.03));
        const [bx, by, bz] = path(Math.min(1, k + 0.03));
        const flat = Math.hypot(bx - ax, bz - az);
        n.obj.rotation.set(-Math.atan2(by - ay, flat), Math.atan2(bx - ax, bz - az), 0);
        if (head === 'rocket') n.obj.scale.set(size, size, size);
        else if (head === 'sword') n.obj.scale.set(size * 0.6, size * 0.6, size * 1.6);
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
    const stick = body === 'shard' ? 0.3 : body === 'sword' ? 0.9 : 0;
    this.spawn(body, color, time + stick, (_k, n) => {
      const k = Math.min(1, n.t / time);
      n.obj.position.set(p.x, lerp(6.5, size * 0.45, k * k), p.z);
      if (body === 'sword') {
        n.obj.rotation.set(Math.PI / 2, 0, 0);
        n.obj.scale.set(size * 0.6, size * 0.6, size * 1.6);
        n.mat.opacity = Math.min(1, (time + stick - n.t) * 5);
        return;
      }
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

  /** Petal-cloud explosion spreading over the floor, with a bright spark at its heart. */
  public bloom(p: P, color: string, radius: number, life = 0.55, core = '#ffffff'): void {
    const rot = rand(0, 0.5);
    for (const [s, y, o] of [[1, 0.35, 0.9], [0.62, 0.75, 0.75]] as const) {
      this.spawn('bloom', color, life, (k, n) => {
        const r = radius * s * (0.35 + 0.65 * easeOut(Math.min(1, k * 3.2)));
        n.obj.position.set(p.x, y, p.z);
        n.obj.rotation.y = rot + (s < 1 ? 0.26 : 0);
        n.obj.scale.set(r * 2, 1, r * 2);
        n.mat.opacity = Math.min(1, (1 - k) * 2) * o;
      });
    }
    this.burst(p, core, Math.min(2.4, radius * 0.8), 0.2, 0.9);
    this.sparks(p.x, 0.9, p.z, color, 8);
  }

  /** Spiky comic-book star. */
  public burst(p: P, color: string, size: number, life = 0.22, y = CHEST): void {
    const turn = rand(0, 6.28);
    this.spawn('burst', color, life, (k, n) => {
      n.obj.position.set(p.x, Math.max(y, size * 0.4), p.z);
      n.obj.scale.setScalar(size * (0.45 + 0.55 * easeOut(Math.min(1, k * 2.5))));
      (n.mat as unknown as THREE.SpriteMaterial).rotation = turn;
      n.mat.opacity = Math.min(1, (1 - k) * 2.2);
    });
  }

  /** Paint or tiles lying on the floor. */
  public decal(kind: 'splat' | 'grid' | 'tiles' | 'hazard', p: P, color: string, radius: number, seconds: number): void {
    const rot = kind === 'splat' ? rand(0, 6.28) : 0;
    this.spawn(kind, color, seconds, (_k, n) => {
      const r = radius * easeOut(Math.min(1, 0.25 + n.t * 7));
      n.obj.position.set(p.x, 0.16, p.z);
      n.obj.rotation.y = rot;
      n.obj.scale.set(r * 2, 1, r * 2);
      n.mat.opacity = Math.min(1, (seconds - n.t) * 4) * 0.92;
    });
  }

  /** Wide brush stroke drawn in a circle; `turns` makes it sweep on. */
  public brush(p: P, color: string, radius: number, seconds = 0.45, turns = 0.8, y = 0.4): void {
    const rot = rand(0, 6.28);
    this.spawn('brush', color, seconds, (k, n) => {
      const r = radius * (0.7 + 0.3 * easeOut(Math.min(1, n.t * 5)));
      n.obj.position.set(p.x, y, p.z);
      n.obj.rotation.y = rot - k * turns * Math.PI * 2;
      n.obj.scale.set(r * 2, 1, r * 2);
      n.mat.opacity = Math.min(1, (seconds - n.t) * 6) * 0.95;
    });
  }

  /** See-through sphere around a champion. */
  public bubble(p: P, color: string, radius: number, seconds = 0.6): void {
    this.spawn('bubble', color, seconds, (_k, n) => {
      const s = radius * 2 * Math.min(1, 0.4 + n.t * 5);
      n.obj.position.set(p.x, radius * 0.75, p.z);
      n.obj.scale.setScalar(s);
      n.mat.opacity = Math.min(1, (seconds - n.t) * 5) * 0.85;
    });
  }

  public quake(amount: number): void {
    this.shake(amount);
  }

  /** Sword hanging in the air, point towards the target, until it is thrown. */
  public blade(p: P, aim: P, seconds: number): void {
    this.spawn('sword', '#ffe0b8', seconds, (_k, n) => {
      n.obj.position.set(p.x, 2.2 + Math.sin(n.t * 5 + p.x) * 0.06, p.z);
      n.obj.rotation.set(0.5, angle(p, aim), 0);
      n.obj.scale.set(0.57, 0.57, 1.5);
      n.mat.opacity = Math.min(1, n.t * 8);
    });
  }

  /** Crystal shooting straight up out of the floor. */
  public spike(p: P, color: string, height: number, life = 0.45): void {
    const [tx, tz] = [rand(-0.2, 0.2), rand(-0.2, 0.2)];
    this.spawn('shard', color, life, (k, n) => {
      const h = height * easeOut(Math.min(1, k * 4));
      n.obj.position.set(p.x, h * 0.35, p.z);
      n.obj.rotation.set(tx, 0, tz);
      n.obj.scale.set(height * 0.24, h, height * 0.24);
      n.mat.opacity = Math.min(1, (1 - k) * 2.5) * 0.92;
    });
  }

  /** Long flat blade of light lying on the floor, pointing away from `p`. */
  public ray(p: P, r: number, color: string, length: number, width: number, life: number, y = 0.4): void {
    this.spawn('shard', color, life, (k, n) => {
      const l = length * easeOut(Math.min(1, k * 5));
      const mid = around(p, l * 0.42, r);
      n.obj.position.set(mid.x, y, mid.z);
      n.obj.rotation.set(0, r, 0);
      n.obj.scale.set(width, 0.1, l);
      n.mat.opacity = Math.min(1, (1 - k) * 2.5);
    });
  }

  /** Damage to the losing player: small flame darts from every survivor, then one big one from the winner. */
  public roundMissiles(from: P[], winner: P, target: P, damage: number, hit: (total: number, last: boolean) => void): void {
    const darts = Math.min(from.length, Math.max(0, damage - 1));
    for (let i = 0; i < darts; i++) {
      this.after(i * 0.08, () => this.streak(from[i], target, '#ff7a1e', {
        head: 'shard', headColor: '#fff0c0', size: 0.7, width: 0.24, time: 0.45, tail: 0.4, lift: 0.8,
        land: () => { this.burst(target, '#ffffff', 1.2, 0.16); hit(i + 1, false); },
      }));
    }
    this.after(0.3 + darts * 0.04, () => this.streak(winner, target, '#ff4a12', {
      head: 'shard', headColor: '#ffe2a0', size: 1.6, width: 0.75, time: 0.95, tail: 0.35, lift: 0.6,
      land: () => { this.explosion(target, '#ff5a1a', '#fff0c0', 1.7); hit(damage, true); },
    }));
  }

  /** Black and yellow warning tape around a flashing disc. */
  public hazard(p: P, radius: number, seconds: number): void {
    this.decal('hazard', p, '#ffffff', radius, seconds);
  }

  /** Patterned carpet unrolling from `a` in the direction `r`. */
  public band(a: P, r: number, width: number, length: number, life: number, kind: 'band' | 'slab' = 'band'): void {
    this.spawn(kind, '#ffffff', life, (k, n) => {
      const l = length * easeOut(Math.min(1, k * 4));
      const mid = around(a, l / 2, r);
      n.obj.position.set(mid.x, 0.3, mid.z);
      n.obj.rotation.set(0, r, 0);
      n.obj.scale.set(width, 1, l);
      n.mat.opacity = Math.min(1, (1 - k) * 2.2) * 0.9;
    });
  }

  /** Soft shaft of coloured light from the ceiling. */
  public spotlight(p: P, color: string, width: number, seconds: number): void {
    for (const [w, o] of [[1, 0.5], [0.55, 0.45]] as const) {
      this.spawn('pillar', color, seconds, (_k, n) => {
        n.obj.position.set(p.x, 0.1, p.z);
        n.obj.scale.set(width * w, 9, width * w);
        n.mat.opacity = Math.min(1, n.t * 10, (seconds - n.t) * 5) * o;
      });
    }
  }

  /** Coins, petals or shards thrown up from a point. */
  public scatter(p: P, kind: Kind, color: string, count: number, radius: number, size: number, life = 0.7): void {
    for (let i = 0; i < count; i++) {
      const q = around(p, radius * rand(0.5, 1), (i / count) * Math.PI * 2 + rand(-0.3, 0.3));
      this.missile(p, q, color, { body: kind, size: size * rand(0.8, 1.2), arc: rand(1.2, 2.2), time: life * rand(0.8, 1.1), fromY: 0.9, toY: 0.2, trail: false, land: () => undefined });
    }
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
      f.streak(c.from, c.to, '#ff4f86', { head: 'heart', headColor: '#ffb27a', size: 1.6, width: 0.8, time: c.flight, tail: 0.6, lift: 0.4, land: () => f.explosion(c.to, '#ff66a0', '#ffd1ec', 1.8) });
      return;
    }
    // Hearts of flame peel off one after another, each on a long ribbon that swings wide of the target.
    const a = (c.hit / c.hits) * Math.PI * 2;
    f.streak(around(c.from, 1, a), c.to, '#ef3f78', { head: 'heart', headColor: '#ffa06a', size: 0.7, width: 0.42, time: c.flight, tail: 0.6, out: 2.1, outAngle: a - face(c), lift: 0.5, land: () => f.impact(c.to, '#ff7aa8', 0.9) });
  },
  DA_Akali_TrueDamage19: (f, c) => {
    if (c.part === 'bomb') {
      f.bloom(c.to, '#ff9a2e', Math.min(4.5, c.radius));
      f.pillar(c.to, '#ffd45a', 0.6, 5, 0.4);
      return;
    }
    f.brush(c.to, '#ffc93a', 1.7, 0.35, 0.9, 0.9);
    f.slash(c.to, face(c), '#ffd23a', 1.7, 0.6);
    f.ring(c.to, '#e8402a', 1.6, 0.35);
    f.missile(c.from, c.to, '#ff8a2e', { body: 'ball', size: 0.35, arc: 1.2, time: 0.28, land: () => undefined });
  },
  DA_AkaliKDA19: (f, c) => {
    const paint = '#f0368f';
    if (c.part === 'ignite') {
      // The paint left on the floor shoots up as pink crystal.
      for (let i = 0; i < 6; i++) f.spike(around(c.to, rand(0.1, 0.9), i * 1.05), i % 2 ? '#ff5ad0' : '#d91a9a', rand(1.8, 3), 0.55);
      f.pillar(c.to, '#ff4fc4', 1, 3.6, 0.5);
      f.explosion(c.to, '#e8269c', '#ffe0ff', 1.6);
      return;
    }
    // A wall of splashing paint along the skateboard run.
    const len = dist(c.from, c.to);
    for (let i = 0; i <= 5; i++) {
      const p = toward(c.from, c.to, (len * i) / 5);
      f.after(i * 0.03, () => {
        f.spike(p, i % 2 ? '#ff5ad0' : '#c4148a', rand(1.6, 2.4));
        f.spike(around(p, 0.45, rand(0, 6.28)), '#a81a7a', rand(1, 1.6));
        f.dust(p, '#e23aa4', 2, 0.6, 0.4);
      });
    }
    f.decal('splat', c.to, paint, 0.95, 2.4);
    f.impact(c.to, '#ff86d0', 0.9);
  },
  DA_Alistar19: (f, c) => {
    f.glow(c.from, '#5fe06a', 2.2, 0.25, 0.8);
    f.bloom(c.from, '#cdae7e', 5, 0.7);
    f.quake(0.3);
    f.dust(c.from, '#d8a06a', 10, 4, 0.8);
    f.rise(c.from, '#ffffff', 'star', 8, 3.6, 0.6);
  },
  DA_Yasuo19: (f, c) => {
    if (c.part === 'lift') {
      for (let i = 0; i < 4; i++) f.after(i * 0.08, () => f.spin(c.to, '#7fe4f5', 0.7 + i * 0.25, 1.4, 0.55, 0.4 + i * 0.75));
      f.dust(c.to, '#d8f4f7', 6, 1.4, 0.8);
    } else if (c.part === 'slam') {
      f.slash(c.to, face(c), '#5fe8f5', 2, 1.1, 0.28);
      for (const s of [-1, 1]) f.bubble(around(c.to, 0.7, face(c) + (s * Math.PI) / 2), '#8ff0f8', 0.85, 0.3);
      f.slam(c.to, '#5fe8f5', 2.4, '#d8f4f7');
    } else {
      const end = toward(c.from, c.to, dist(c.from, c.to) + 1.6);
      f.beam(c.from, end, '#5fe8f5', 0.4, 0.26);
      f.wave(c.from, face(c), '#9ff4fb', 0.8, dist(c.from, end), 0.24);
      f.bubble(c.to, '#9ff4fb', 0.8, 0.3);
      f.impact(c.to, '#9ff4fb', 1);
    }
  },
  DA_Sett19: (f, c) => {
    const p = toward(c.to, c.from, 0.3);
    f.burst(p, '#ffc21a', 1.6, 0.24, c.hit === 0 ? 1.1 : 1.6);
    f.impact(p, '#ffd45a', 1.1, c.hit === 0 ? 1.1 : 1.6);
    if (c.hit === c.hits - 1) {
      f.brush(c.from, '#7fd84a', 1.1, 0.5, 1, 0.8);
      f.dust(c.from, '#e08a3a', 4, 0.9);
    }
  },
  DA_Jinx19: (f, c) => f.streak(c.from, c.to, '#ff8a4d', {
    // Red-nosed rockets on thin orange trails loop out over the board, then dive.
    head: 'rocket', headColor: '#ffffff', size: 1.4, width: 0.2, time: c.flight, tail: 0.55, fromY: 1.5, lift: 1.5, out: 2.4, outAngle: alternate(c) * (0.5 + (c.hit % 3) * 0.35),
    land: () => { f.explosion(c.to, '#ff5a1f', '#ffe08a', 1.4); f.dust(c.to, '#5a4a48', 4, 0.9, 0.7); },
  }),
  DA_Jhin19: (f, c) => {
    // Every fourth shot is the crescendo: gold violin strings drawn across the whole line.
    if (c.part === 'fourth') {
      const r = face(c);
      for (const o of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const s = around(c.from, o, r + Math.PI / 2);
        f.beam(s, around(s, 11, r), o ? '#ffc23a' : '#ff9a4a', o ? 0.1 : 0.4, 0.5);
      }
      for (let i = 1; i < 8; i++) f.rise(around(c.from, i * 1.4, r), '#ffe08a', 'star', 1, 0.5, 0.6);
      f.explosion(c.to, '#ff5a9a', '#ffe9a8', 1.6);
      f.rise(c.from, '#ffcf5a', 'note', 5, 1.2);
    } else {
      f.streak(c.from, c.to, '#f08a1e', { head: 'shard', headColor: '#ffd04a', size: 0.75, width: 0.4, time: 0.13, tail: 0.9, lift: 0.05,
        land: () => { f.burst(c.to, '#ffa52e', 1.8, 0.28); f.impact(c.to, '#ffe0a0', 1.3); } });
      f.rise(c.to, '#ff6fb8', 'note', 3, 0.9);
    }
  },
  DA_Aphelios19: (f, c) => {
    if (c.part === 'shard') {
      const end = around(c.from, 3.2, (c.hit / c.hits) * Math.PI * 2 * 5);
      f.streak(c.from, end, '#4f8fff', { head: 'shard', headColor: '#cfe8ff', size: 0.6, width: 0.24, time: 0.3, tail: 0.5, lift: 0, land: () => undefined });
      return;
    }
    // Spinning crescent blades of moonlight.
    f.streak(c.from, c.to, '#5fa8ff', { head: 'moon', headColor: '#d4eeff', size: 1.1, width: 0.4, time: c.flight || 0.2, tail: 0.5, lift: 0.1, land: () => { f.bloom(c.to, '#e8447a', 1.4, 0.4); f.impact(c.to, '#ff7d9c', 1); } });
  },
  DA_DrMundo19: (f, c) => {
    const r = Math.min(5, c.radius);
    if (c.hit === 0) f.zone(c.from, '#7a5cff', r * 0.8, 1, 0.8);
    f.ring(c.from, c.hit === c.hits - 1 ? '#ff4a3a' : '#2fe86a', r, 0.7);
    f.scatter(c.from, 'coin', '#ffffff', 7, r * 0.8, 0.5, 0.8);
    f.scatter(c.from, 'card', '#a8f0b0', 4, r * 0.9, 0.55, 0.9);
  },
  DA_Gwen19: (f, c) => {
    // Rows of cyan rings where the scissors close across the line.
    const r = face(c) + Math.PI / 2;
    for (let i = -3; i <= 3; i++) {
      const p = around(c.to, i * 1.35, r);
      f.after(Math.abs(i) * 0.03, () => { f.ring(p, '#4fdcf5', 0.8, 0.4); f.impact(p, '#ffe08a', 0.6, 0.6); });
    }
    f.beam(around(c.to, -4.6, r), around(c.to, 4.6, r), '#4fdcf5', 0.45, 0.34, 0.5, 0.5);
    f.slash(c.to, r, '#ffd45a', 2.6, 0.5, 0.32);
    f.slash(c.to, r + Math.PI, '#4fdcf5', 2.6, -0.5, 0.32);
  },
  DA_Janna19: (f, c) => {
    if (c.part === 'gale') {
      for (const col of ['#ffb53a', '#ffe0a0']) f.spin(around(c.to, rand(0.5, 4.5), rand(0, 6.28)), col, rand(1.4, 2.6), 1.2, 1.1, rand(0.3, 1.6));
      if (c.hit === 0) {
        f.ring(c.to, '#ffd27a', 8, 0.9);
        f.rise(c.to, '#ffd27a', 'star', 14, 6, 1.1);
        f.dust(c.to, '#ffe9c0', 14, 6, 1.2);
      }
      return;
    }
    // A celestial dragon: a bright head with a winding body behind it.
    const outAngle = (c.hit - 1) * 1.2;
    for (let k = 1; k <= 4; k++) {
      f.after(k * 0.045, () => f.streak(c.from, c.to, k % 2 ? '#ffc85a' : '#ff9a2a', {
        head: 'ball', headColor: '#ffe6a8', size: 0.75 - k * 0.12, width: 0.5 - k * 0.08, time: c.flight || 0.24, tail: 0.5, lift: 1 + (k % 2 ? 0.35 : -0.25), out: 1.2 + (k % 2 ? 0.4 : -0.3), outAngle,
      }));
    }
    f.streak(c.from, c.to, '#ffb53a', {
      headColor: '#fff0c0', size: 1.1, width: 0.65, time: c.flight || 0.24, tail: 0.75, lift: 1, out: 1.2, outAngle,
      land: () => { for (let i = 0; i < 3; i++) f.spin(c.to, i % 2 ? '#ffe0a0' : '#ffb53a', 0.7 + i * 0.35, 1.6, 0.5, 0.4 + i * 0.6); f.burst(c.to, '#ffd45a', 1.3); },
    });
  },
  DA_LeeSin19: (f, c) => {
    if (c.part === 'spin') {
      // Red-violet shock rings with an ember flower inside.
      f.brush(c.from, '#ff6a3a', 2.4, 0.45, 1.2, 0.9);
      f.brush(c.from, '#b03ae0', 2, 0.45, -1, 1.2);
      f.ring(c.from, '#e0506a', 2.5, 0.4);
      f.dust(c.to, '#6a3a7a', 4, 1.3, 0.5);
    } else if (c.part === 'fist') {
      f.missile(c.from, c.to, '#ff7a2e', { size: 2, arc: 0, time: 0.1, land: () => { f.bloom(c.to, '#ff7a3a', 2.4); f.quake(0.2); } });
      f.wave(toward(c.to, c.from, 0.3), face(c), '#ff9a4a', 1.6, 2.4, 0.3);
    } else {
      f.slash(c.to, face(c), '#ff8a3a', 1.8, 1.1);
      f.pillar(c.to, '#a04dff', 0.9, 5, 0.5);
      f.bloom(c.to, '#d8486a', 3);
      f.quake(0.2);
    }
  },
  DA_MissFortune19: (f, c) => f.streak(c.from, c.to, '#6a2cff', {
    head: 'ball', headColor: '#b06aff', size: 0.75, width: 0.85, time: c.flight, tail: 0.75, lift: 0.1,
    land: () => { f.impact(c.to, '#8a4dff', 1.5); f.ring(c.to, '#c06aff', 1.3, 0.28); f.rise(c.to, '#5ff0ff', 'star', 3, 0.9, 0.5); },
  }),
  DA_Mordekaiser19: (f, c) => {
    if (c.part === 'slam') {
      f.slash(c.to, face(c), '#ff8a1f', 2.4, 1.2, 0.28);
      f.brush(c.to, '#ff8a1f', 2.9, 0.4, 0.6);
      f.slam(c.to, '#ff6a1a', 2.8, '#4a3434');
      f.dust(c.to, '#e8402a', 6, 1.8, 0.5);
      return;
    }
    // A black slab with burning cracks opens under the line, and the claws drag everyone back.
    const r = face(c);
    f.band(c.from, r, 4.4, 6.4, 0.9, 'slab');
    for (const side of [-1.6, 0, 1.6]) {
      const off = around({ x: 0, z: 0 }, side, r + Math.PI / 2);
      const far = around(c.from, 6, r);
      f.beam({ x: far.x + off.x, z: far.z + off.z }, { x: c.from.x + off.x * 0.4, z: c.from.z + off.z * 0.4 }, '#ff7a1a', 0.3, 0.6, 0.3, 0.5, '#ffd27a');
    }
    for (let i = 1; i <= 4; i++) f.after(0.25 - i * 0.05, () => { const p = around(c.from, i * 1.4, r); f.dust(p, '#2a2024', 4, 1.3, 0.9); });
    for (let i = 0; i < 10; i++) f.missile(around(c.from, rand(1, 5.5), r + rand(-0.4, 0.4)), around(c.from, rand(0.6, 5), r + rand(-0.4, 0.4)), i % 2 ? '#ff5a1a' : '#ffb02e', { body: 'shard', size: rand(0.6, 1.1), arc: 1.6, time: rand(0.35, 0.6), fromY: 0.2, toY: 0.3, trail: false, land: () => undefined });
  },
  DA_Nunu19: (f, c) => {
    if (c.part === 'grow') {
      f.bubble(c.from, '#b06aff', 1.8, 0.5);
      f.rise(c.from, '#ffd98a', 'star', 8, 1.4);
      return;
    }
    const end = c.to;
    f.decal('tiles', toward(c.from, c.to, dist(c.from, c.to) / 2), '#ffffff', 4.4, 1.1);
    f.missile(c.from, end, '#ffffff', { body: 'disco', size: (c.radius || 1) * 2, arc: 0, time: c.seconds || 0.6, fromY: 1.05, toY: 1.05, trail: false, land: () => { f.impact(end, '#c79bff', 1.6, 0.9); f.rise(end, '#ffd98a', 'star', 6, 1.4); } });
    f.bubble(c.from, '#b06aff', 1.3, 0.35);
    ['#ff7ad0', '#6ab0ff', '#ffb347'].forEach((col, i) => f.beam(c.from, around(c.from, 3.6, face(c) + (i - 1) * 0.8), col, 0.2, 0.55, 1.6, 0.2));
  },
  DA_Pyke19: (f, c) => {
    // A giant neon X: magenta and teal blades, dark smoke at the tips, a red-gold star where they cross.
    for (let i = 0; i < 4; i++) {
      const r = Math.PI / 4 + (i * Math.PI) / 2;
      f.ray(c.to, r, '#3a1a6a', 4.4, 1.7, 0.6, 0.3);
      f.ray(c.to, r, i % 2 ? '#1fd6b8' : '#ff2f7a', 3.9, 1.05, 0.55, 0.42);
      f.ray(c.to, r, i % 2 ? '#c4fff4' : '#ffc0d8', 3, 0.35, 0.45, 0.52);
      f.ray(c.to, r + 0.45, '#5a2a9a', 2.4, 0.8, 0.5, 0.28);
      f.dust(around(c.to, 3.2, r), '#2f2145', 2, 0.6, 0.7);
    }
    f.burst(c.to, '#ff3a2a', 2.4, 0.4, 0.9);
    f.burst(c.to, '#ffe04a', 1.3, 0.35, 0.95);
    f.pillar(c.to, '#7a5cff', 0.7, 6, 0.45);
  },
  DA_Rakan19: (f, c) => {
    if (c.part === 'dash') {
      f.dash(c.from, c.to, '#ff6fc4');
      f.bubble(c.to, '#b35ae0', 2.4, 0.6);
      f.ring(c.to, '#ff5ad0', 3, 0.5);
      f.dust(c.to, '#c98ae0', 7, 2.2, 0.8);
      return;
    }
    const from = around(c.from, 0.8, (c.hit * 2.4) % 6.28);
    f.streak(from, c.to, '#d8409a', { head: 'shard', headColor: '#ffc0e0', size: 0.7, width: 0.26, time: 0.18, tail: 0.7, lift: 0.3, fromY: 2, land: () => f.impact(c.to, '#ff7ac0', 0.8) });
  },
  DA_Rell19: (f, c) => {
    if (c.part === 'charge') {
      f.dash(c.from, c.to, '#5fd8f0');
      f.bloom(c.to, '#ffb347', 3.4);
      f.quake(0.25);
      f.rise(c.to, '#ffd98a', 'note', 5, 1.6);
      return;
    }
    f.bubble(c.from, '#ffc94a', 1.4, 1.1);
    for (let i = 0; i < 3; i++) {
      const s = around(c.from, 1.7, (i / 3) * Math.PI * 2);
      f.hover(s, '#3a2f3a', 'rock', 0.7, 1, 0.5);
      for (const d of [0, 0.25, 0.5]) f.after(d, () => f.ring(s, '#ff9a3a', 1.7, 0.4));
    }
  },
  DA_Smeech19: (f, c) => {
    const p = toward(c.to, c.from, 0.3);
    if (c.part === 'nova') {
      f.zone(c.from, '#a3182a', 3.8, 0.7, 0.3);
      f.brush(c.from, '#ffb52e', 3.4, 0.4, 0.8);
      f.quake(0.2);
      // The beats hang around him as a ring of gold notes.
      for (let i = 0; i < 10; i++) f.hover(around(c.from, 1.5, (i / 10) * Math.PI * 2), '#ffc21a', 'note', 0.6, 0.9, 1.7);
      return;
    }
    f.burst(p, '#ffd21a', 1.9);
    f.slash(c.to, face(c), '#ffcf3a', 1.6, alternate(c) * 0.7, 0.18);
    f.rise(c.to, '#ffc21a', 'note', 2, 0.8, 0.5);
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
  DA_Teemo19: (f, c) => c.part === 'zombie' ? f.missile(c.from, c.to, '#6fdc3a', {
    // The fallen one shambles to the next victim and bursts.
    body: 'ball', size: 0.9, arc: 0.25, time: c.flight || 0.8, fromY: 0.6, toY: 0.6,
    land: () => { f.explosion(c.to, '#7bd83a', '#eaffb0', 1.5); f.dust(c.to, '#4a7a2a', 6, 1.6, 0.8); },
  }) : f.missile(c.from, c.to, '#17121c', {
    body: 'ball', size: 0.8, arc: 2.2, time: c.flight || 0.24, toY: 0.4,
    land: () => {
      // Neon paint everywhere, then dark orange smoke.
      f.bloom(c.to, '#ff3fb8', 2.6);
      ['#c8ff1f', '#ffe81f', '#ff3fd0', '#3fe8ff', '#8dff2e', '#ff8a1f'].forEach((col, i) => f.after(i * 0.025, () => f.decal('splat', around(c.to, i === 0 ? 0 : 2.6, i * 1.257), col, i === 0 ? 2.2 : rand(1, 1.6), 0.9)));
      f.scatter(c.to, 'star', '#e8ff3a', 8, 3.8, 0.4);
      f.ring(c.to, '#ff7a2e', 4.6, 0.6);
      f.dust(c.to, '#7a4030', 8, 3.8, 1.1);
      f.quake(0.25);
    },
  }),
  DA_Vi19: (f, c) => {
    // Two giant hologram gauntlets take turns, each landing in a yellow comic burst.
    const r = face(c);
    const side = around(c.to, 1.3 * alternate(c), r + Math.PI / 2);
    f.missile(side, c.to, '#b9a0ff', { size: 1.9, arc: 0, time: 0.08, fromY: 1.9, toY: 1.1, land: () => { f.burst(c.to, '#ffe11a', 2.1); f.impact(c.to, '#fff3a0', 1); } });
    f.wave(toward(c.to, c.from, 0.4), r, '#a78bff', 0.9, 1.2, 0.18);
    f.dust(c.to, '#d5c8ff', 3, 1, 0.4);
    if (c.hit === 0) f.bubble(c.from, '#8a5cff', 1.5, 0.8);
    if (c.hit === c.hits - 1) {
      f.bubble(c.to, '#8a5cff', 3.2, 0.5);
      f.bloom(c.to, '#ffe11a', 2.6, 0.45);
      f.ring(c.to, '#8a5cff', 3.4, 0.45);
      f.quake(0.3);
    }
  },
  DA_Vladimir19: (f, c) => {
    if (c.part === 'chandelier') {
      // Spotlights turn to the centre and the chandelier comes down in a white flash of gold and glass.
      const mid = { x: 0, z: 0 };
      for (const x of [-3, 0, 3]) f.spotlight({ x, z: x ? 1.6 : 0 }, '#ffcf7a', 0.8, 0.6);
      for (let i = 0; i < 14; i++) f.drop(around(mid, i < 5 ? 0.6 : 1.7, i * 1.26 * (i < 5 ? 1 : 0.55)), i % 3 ? '#ffc82e' : '#ffe9a0', 'shard', i < 5 ? 1.9 : 1.2, () => undefined, 0.22);
      f.drop(mid, '#ffd23f', 'shard', 2.4, () => {
        f.bloom(mid, '#ffc21a', 5.5, 0.8);
        f.burst(mid, '#ffffff', 5, 0.25, 1.4);
        f.ring(mid, '#8a5cff', 6.2, 0.6);
        f.scatter(mid, 'shard', '#ffc82e', 18, 5, 0.6, 0.8);
        f.quake(0.5);
      }, 0.22);
      return;
    }
    f.spotlight(c.to, '#ffb35a', 0.8, 0.5);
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
    // A gold spotlight finds the target, then a violet bolt opens into a wide petal burst.
    f.spotlight(c.to, '#ffd45a', 0.8, 0.35);
    f.ring(c.to, '#ffb02e', 1.3, 0.35);
    f.lightning({ x: c.to.x + 0.8, z: c.to.z - 2.5 }, c.to, '#e0246a', 0.24);
    f.pillar(c.to, '#8a7aff', 0.4, 8, 0.6);
    f.bloom(c.to, '#a03ad8', 3.4, 0.75);
    f.impact(c.to, '#ffffff', 1.6);
  },
  DA_Aurora19: (f, c) => {
    // A broad patterned carpet bursts across the whole board.
    f.band(c.from, face(c), 4, 13, 0.75);
    f.explosion(c.to, '#e0568a', '#ffd9b0', 1.8);
    f.rise(c.from, '#ff8ad0', 'heart', 3, 0.9);
    f.dust(c.from, '#ffb0dc', 5, 1);
  },
  DA_Garen19: (f, c) => {
    const r = face(c);
    f.slash(c.from, r, '#2f8aff', 2.1, 0.5, 0.3);
    f.wave(c.from, r, '#3fa8f5', 1.7, 4.2, 0.4);
    f.rise(c.from, '#ffffff', 'star', 4, 1.2, 0.5);
    for (let i = 1; i <= 3; i++) f.after(i * 0.08, () => f.dust(around(c.from, i * 1.3, r), '#f0824a', 3, 0.8, 0.5));
  },
  DA_Graves19: (f, c) => {
    const r = face(c);
    f.cone(c.from, r, '#ff8a2e', 3.6, 0.36);
    f.burst(toward(c.from, c.to, 0.9), '#4fb0ff', 1.6, 0.2);
    f.burst(toward(c.from, c.to, 1.1), '#fff0b0', 1.1, 0.14);
    for (let i = -2; i <= 2; i++) {
      const end = around(c.from, 3.4, r + i * 0.18);
      f.streak(c.from, end, '#ff8a1e', { head: 'shard', headColor: '#ffd04a', size: 0.55, width: 0.24, time: 0.16, tail: 0.7, lift: 0.05, land: () => f.impact(end, '#ff9a3a', 0.7) });
    }
    f.dust(toward(c.from, c.to, 0.8), '#cfc4b4', 3, 0.6, 0.4);
  },
  DA_Kayle19: (f, c) => {
    if (c.part !== 'swords') {
      f.drop(c.to, '#ffc05a', 'sword', 1.3, () => f.impact(c.to, '#ff9a2e', 0.9, 0.4), 0.12);
      return;
    }
    // Great swords stay planted in the floor around a dome of golden fire.
    for (let i = 0; i < 6; i++) f.after(i * 0.025, () => f.drop(around(c.to, 1.9, (i / 6) * Math.PI * 2), '#ffc05a', 'sword', 1.7, () => undefined, 0.12));
    f.after(0.14, () => { f.bloom(c.to, '#f0b03a', 3.4, 0.6); f.ring(c.to, '#ff6a2a', 3.6, 0.45); f.dust(c.to, '#e8703a', 6, 2.6, 0.7); });
  },
  DA_Leona19: (f, c) => {
    if (c.hit === 0) {
      f.bubble(c.from, '#ff5a3a', 1.5, 1);
      f.ring(c.from, '#ff7a3a', 1.9, 0.5);
    }
    // Solid stage lasers in every colour, straight down.
    const col = ['#ff5a3a', '#ffe81f', '#2fe04a', '#2fd8f0', '#4a7aff'][c.hit % 5];
    f.beam({ x: c.to.x, z: c.to.z - 0.02 }, c.to, col, c.hit % 2 ? 0.28 : 0.55, 0.26, 9, 0.1, col, true);
    f.impact(c.to, col, 0.8, 0.5);
  },
  DA_Locke19: (f, c) => {
    if (c.part === 'spike') {
      f.missile(c.from, c.to, '#6a4dff', { body: 'shard', size: 1.5, arc: 0.15, bend: (c.hit - 1) * 0.6, time: 0.12, land: () => f.burst(c.to, '#a9b4ff', 1.2) });
      return;
    }
    // Blue-violet crystals break out of the target.
    f.burst(c.to, '#5a6bff', 2.8, 0.45);
    f.burst(c.to, '#dfe6ff', 1.6, 0.35);
    f.scatter(c.to, 'shard', '#7a5cff', 9, 1.8, 0.7, 0.45);
    f.dust(c.to, '#2a2440', 5, 1.3, 0.7);
    f.quake(0.15);
  },
  DA_Mel19: (f, c) => f.streak(c.from, c.to, '#e8922a', {
    // Gold arrows on thin winding trails.
    headColor: '#ffd45a', size: 0.5, width: 0.16, time: c.flight, tail: 0.6, fromY: 1.7, toY: rand(0.8, 1.7), out: rand(1.4, 3.4), outAngle: rand(-1.7, 1.7), lift: rand(0.2, 1),
    land: () => f.impact(c.to, '#ffc45a', 0.5, rand(0.8, 1.7)),
  }),
  DA_Shyvana19: (f, c) => {
    f.brush(c.from, '#ff9a2e', 2.2, 0.6, 1);
    f.zone(c.from, '#ffb52e', 1.8, 0.7, 1.2);
    f.dust(c.from, '#3a2c30', 6, 1.9, 0.9);
    f.rise(c.from, '#ffb04a', 'glow', 7, 1.2);
  },
  DA_Thresh19: (f, c) => {
    // A taut chain of light holds each victim for as long as the drain lasts.
    f.beam(c.from, c.to, '#0fb870', 0.42, c.seconds, 1.4, CHEST, '#b9ffe0', true);
    f.ring(c.to, '#2fe8a0', 1.1, 0.5, true);
    f.bubble(c.to, '#3fe8a8', 0.9, 0.5);
    f.impact(c.to, '#5fffc0', 1.2);
    for (let i = 0; i < 4; i++) f.missile(c.to, c.from, '#3fe8a8', { size: 0.65, time: 0.45, arc: 0.3, trail: true, delay: i * 0.18, land: () => undefined });
  },
  DA_Vayne19: (f, c) => {
    f.bolt(c.from, c.to, '#ff3a5a', { width: 0.32, length: 1.6, impact: 1 });
    f.beam(c.from, c.to, c.hit % 2 ? '#ff6fb8' : '#3fd8d0', 0.16, 0.25);
    f.brush(c.from, '#ffffff', 1.1, 0.35, 1.2, 0.6);
    f.dust(c.to, '#e0506a', 4, 0.9, 0.5);
    if (c.hit === c.hits - 1) f.bloom(c.to, '#e8344f', 1.6, 0.45);
  },
  DA_Wukong19: (f, c) => {
    const back = c.part === 'back';
    if (!back) f.brush(c.from, '#ffa81f', 4, 0.75, 0.6, 0.35);
    for (let i = 0; i < 6; i++) {
      const p = around(c.from, 3.6, (i / 6) * Math.PI * 2);
      const [a, b] = back ? [p, c.from] : [c.from, p];
      f.streak(a, b, '#ffb52e', { headColor: '#fff0b0', size: 0.7, width: 0.35, time: 0.32, tail: 0.6, lift: 0, land: () => f.dust(b, '#fff0c4', 2, 0.6, 0.4) });
    }
    f.ring(c.from, '#ffc93a', 3.9, 0.45, back);
    if (back) { f.burst(c.from, '#ffd45a', 2); f.rise(c.from, '#5fe87a', 'glow', 6, 1.2); }
  },
  DA_Xayah19: (f, c) => {
    // Golden feathers spread behind her like wings, then rain onto the target.
    const row = c.hit % 3;
    const col = Math.floor(c.hit / 3) % 10;
    const slot = around(c.from, 1 + row * 0.55, face(c) + Math.PI + (col - 4.5) * 0.24);
    const fly = Math.min(0.42, c.flight);
    f.streak(slot, c.to, '#f0a02e', {
      head: 'shard', headColor: '#fff0c0', size: 0.55, width: 0.2, hold: c.flight - fly, time: fly, tail: 0.6, fromY: 1.7 + row * 0.35, toY: rand(0.8, 1.6), lift: 0.4,
      land: () => { f.impact(c.to, '#ffc24a', 0.55, rand(0.8, 1.6)); if (c.hit === c.hits - 1) f.bloom(c.to, '#e8482a', 1.8, 0.5); },
    });
  },
  DA_Yone19: (f, c) => {
    if (c.part === 'cleave') {
      f.slash(c.to, face(c), '#ff4a2a', 2.8, 0.9, 0.34);
      f.brush(c.to, '#ff5a2e', 2.4, 0.4, 0.5, 0.8);
      f.bubble(c.to, '#d81f2a', 1.6, 0.5);
      f.quake(0.25);
      return;
    }
    const flame = c.hit % 2 === 0;
    f.slash(c.to, face(c) + rand(-0.8, 0.8), flame ? '#ff4a2a' : '#4fd8f5', 1.6, rand(-1.2, 1.2), 0.18);
    if (flame) f.dust(c.to, '#e8502e', 1, 0.8, 0.3);
    f.impact(c.to, flame ? '#ff8a4a' : '#8feaff', 0.6);
  },
  DA_Yorick19: (f, c) => {
    if (c.part === 'zone') {
      // Orange strings circle the stage while he plays.
      for (const [r, t] of [[1, 1.4], [0.86, -1.1], [0.72, 1.8]] as const) f.brush(c.from, '#ff8a1f', c.radius * r, c.seconds, t * c.seconds * 0.5, 0.25);
      f.zone(c.from, '#c8601a', c.radius, c.seconds, 0.4);
    } else if (c.part === 'final') {
      f.bloom(c.from, '#7fb8ff', c.radius, 0.65);
      for (let i = 0; i < 4; i++) f.lightning(c.from, around(c.from, c.radius * 0.9, i * 1.57 + 0.5), '#ffc21a', 0.3);
      f.quake(0.3);
    } else {
      f.ring(c.from, '#ff9a2e', c.radius, 0.5);
      f.dust(c.from, '#d88a4a', 6, c.radius * 0.8, 0.7);
      f.rise(c.from, '#ffb347', 'note', 4, 2.2);
    }
  },
  DA_Yuumi19: (f, c) => {
    if (c.part === 'collapse') {
      f.ring(c.to, '#ff7a2e', 2.6, 0.45);
      f.burst(c.to, '#ffc21a', 3, 0.35);
      f.bloom(c.to, '#ffa81f', 2.4, 0.5);
      f.scatter(c.to, 'record', '#ffffff', 4, 1.8, 0.6, 0.5);
      return;
    }
    // A vinyl record spins in and stays hanging over the target.
    f.streak(c.from, c.to, '#ffb02e', { head: 'record', headColor: '#ffffff', size: 1.15, width: 0.4, time: c.flight || 0.18, tail: 0.5, lift: 0.3, toY: 2, land: () => { f.impact(c.to, '#ffc24a', 0.9); f.hover(c.to, '#ffffff', 'record', 1, 1.6, 2.6); f.ring(c.to, '#ff8a3a', 1.1, 0.35); } });
  },
  DA_Zac19: (f, c) => {
    if (c.part === 'charge') {
      f.bubble(c.from, '#4a9cf0', 2, 0.55);
      f.spin(c.from, '#7fd0ff', 1.3, 1.2, 0.5, 0.5);
      f.rise(c.from, '#7fd0ff', 'star', 7, 1.4, 0.7);
      return;
    }
    // He comes down as a slam that throws goo over the hexes around him.
    f.slam(c.to, '#3f9af5', 3, '#bfe4ff');
    f.bloom(c.to, '#4a78e8', 3.4, 0.65);
    f.decal('splat', c.to, '#3f9af5', 2.8, 1.1);
    f.glow(c.to, '#8fd0ff', 2.6, 0.3, 0.6);
    f.quake(0.35);
    for (let i = 0; i < 12; i++) f.missile(c.to, around(c.to, rand(1.8, 3), i), '#4fb0f5', { body: 'ball', size: rand(0.35, 0.65), arc: 1.9, time: 0.5, fromY: 0.4, toY: 0.1, trail: false, land: () => undefined });
  },
  DA_Amumu19: (f, c) => {
    f.beam(c.from, c.to, '#4fc8f5', 0.18, 0.45);
    f.brush(c.from, '#6a3ab8', 1.4, 0.5, 1, 0.6);
    f.dust(c.from, '#4a2f80', 2, 0.9, 0.6);
    f.burst(c.to, '#ffc23a', 1.1);
    f.rise(c.to, '#ffd45a', 'star', 3, 0.7, 0.7);
  },
  DA_Bard19: (f, c) => {
    // A swarm of little gold spirits pours out of the horn and passes through everyone on the line.
    const end = toward(c.from, c.to, dist(c.from, c.to) + 2);
    const side = face(c) + Math.PI / 2;
    f.burst(toward(c.from, c.to, 0.8), '#ffd45a', 1.6);
    for (let i = 0; i < 9; i++) {
      const off = ((i % 3) - 1) * 0.55 + rand(-0.15, 0.15);
      f.after(i * 0.035, () => f.streak(around(c.from, off * 0.5, side), around(end, off, side), '#ffb52e', {
        head: 'ball', headColor: '#fff2b0', size: 0.55, width: 0.3, time: 0.4, tail: 0.45, lift: 0.3, out: 0.5, outAngle: off * 3,
      }));
    }
    for (let i = 0; i < 4; i++) f.after(0.08 + i * 0.07, () => f.ring(toward(c.from, end, 1.2 + i * 1.1), '#ffb52e', 1 + i * 0.15, 0.4));
    f.after(0.25, () => { f.impact(c.to, '#ffd45a', 1.3); f.rise(c.to, '#ffd45a', 'note', 4, 0.9); });
  },
  DA_Braum19: (f, c) => {
    // He drops with a yellow-teal tail onto a halftone stage floor with a jagged golden rim.
    f.beam({ x: c.from.x, z: c.from.z - 0.02 }, c.from, '#ffd21f', 0.7, 0.22, 8, 0.3, '#2fe6d0');
    f.decal('grid', c.from, '#ffffff', 3.2, 0.65);
    f.scatter(c.from, 'shard', '#ffd21f', 10, 3, 0.55, 0.4);
    f.scatter(c.from, 'shard', '#2fe6a0', 5, 2.6, 0.5, 0.45);
    f.quake(0.3);
  },
  DA_Briar19: (f, c) => {
    if (c.part === 'land') {
      f.burst(c.to, '#ffb347', 1.6);
      f.bubble(c.to, '#d8703a', 1.3, 0.4);
      f.scatter(c.to, 'heart', '#ff6f9a', 7, 1.8, 0.5, 0.6);
      f.decal('splat', c.to, '#f2557f', 1.4, 0.7);
      return;
    }
    f.slash(c.to, face(c), '#ff5f8a', 1.7, alternate(c) * 0.8, 0.2);
    f.rise(c.to, '#ff8ab0', 'heart', 1, 0.6, 0.45);
    f.impact(c.to, '#ff7a9a', 0.9);
  },
  DA_Draven19: (f, c) => {
    if (c.part === 'whirl') {
      // The record keeps cutting: a dark red disc edge circling a molten core.
      f.brush(c.to, '#b01a1f', c.radius, c.seconds, 7, 0.3);
      f.brush(c.to, '#e8433a', c.radius * 0.95, c.seconds, 5, 0.5);
      f.brush(c.to, '#ff8a1f', c.radius * 0.5, c.seconds, 9, 0.35);
      for (let i = 0; i < 6; i++) f.after(i * 0.5, () => f.ring(c.to, '#ff6a3a', c.radius, 0.4));
      return;
    }
    f.missile(c.from, c.to, '#ffffff', { body: 'record', size: 1.8, arc: 0.3, time: c.flight || 0.13, trail: false, land: () => { f.brush(c.to, '#e8332a', 2.2, 0.4, 1.4, 0.6); f.burst(c.to, '#ff8a2e', 1.6); } });
  },
  DA_Ekko19: (f, c) => {
    f.dust(c.from, '#4a6ae0', 4, 1.1, 0.5);
    f.brush(c.from, '#2fc8b8', 1.6, 0.4, -1, 0.7);
    // Orange splinters fly out behind the target.
    f.scatter(c.to, 'shard', '#ff7a2e', 11, 2.5, 0.75, 0.45);
    f.burst(c.to, '#3f8aff', 1.9, 0.3);
    f.impact(c.to, '#d8ecff', 1.2);
    f.rise(c.from, '#4fe88a', 'glow', 4, 0.9);
  },
  DA_Evelynn19: (f, c) => {
    // A row of violet star bursts under the half circle of her claws.
    const r = face(c);
    f.slash(c.to, r, '#a8203f', 2.6, 0.15, 0.3);
    for (const o of [-1.3, 0, 1.3]) f.burst(around(c.to, o, r + Math.PI / 2), o ? '#d83ae8' : '#ff8ae0', o ? 1.5 : 1.9, 0.3);
    f.scatter(c.to, 'star', '#ffc23a', 5, 1.6, 0.45, 0.45);
    f.dust(c.from, '#6a2f8a', 4, 1.1);
  },
  DA_Galio19: (f, c) => {
    f.bubble(c.from, '#cdc24a', 1.6, 0.8);
    f.missile(c.from, c.to, '#e8d27a', {
      size: 1.1, arc: 0, time: c.flight || 0.17, fromY: 0.7, toY: 0.7,
      land: () => { for (let i = 0; i < 3; i++) f.after(i * 0.03, () => f.drop(around(c.to, 0.45, i * 2.1), '#c8c4b8', 'shard', 1.6 - i * 0.3, () => undefined, 0.03)); f.burst(c.to, '#ffe07a', 1.7, 0.28); f.impact(c.to, '#e8c85a', 1.6); f.dust(c.to, '#cdbf8a', 7, 1.4); },
    });
  },
  DA_Kaisa19: (f, c) => {
    if (dist(c.from, c.to) < 0.1) {
      // Casting only loads the missiles: three white cards of light circle her.
      for (let i = 0; i < 3; i++) f.hover(around(c.from, 0.9, i * 2.1), '#ffffff', 'shard', 0.7, 0.6, 1.6);
      f.brush(c.from, '#6a9af0', 1.1, 0.5, 1, 0.8);
      return;
    }
    for (let i = 0; i < 3; i++) {
      f.streak(c.from, c.to, '#6a9af0', {
        head: 'shard', headColor: '#ffffff', size: 0.75, width: 0.14, time: 0.26 + i * 0.04, tail: 0.6, lift: 0.4, out: 1.5, outAngle: (i - 1) * 1.3,
        land: () => f.impact(c.to, '#9a5cff', 0.8),
      });
    }
  },
  DA_KSante19: (f, c) => {
    if (c.part === 'dash') {
      f.dash(c.from, c.to, '#e0b04a');
      f.bubble(c.to, '#e8b85a', 1.6, 0.6);
      f.rise(c.to, '#ffe08a', 'star', 4, 1, 0.8);
      return;
    }
    f.bubble(c.to, '#e8b85a', 1.9, 0.45);
    f.slam(c.to, '#e0a03a', 2.3);
  },
  DA_Malzahar19: (f, c) => {
    // A thin gold ray feeds the target; on every beat the energy opens like a yellow flower.
    f.beam(c.from, c.to, '#ffc81f', 0.42, c.seconds + 0.08, 1.7, CHEST, '#fff6c0', true);
    f.burst(c.to, '#ffe11f', 1.4, 0.35);
    f.bloom(c.to, '#e0a01a', 2.4, Math.min(0.5, c.seconds + 0.12), '#ffe84a');
  },
  DA_Senna19: (f, c) => {
    f.beam(c.from, c.to, '#e8eef2', 0.55, 0.32);
    if (c.part === 'marked') {
      f.brush(c.to, '#ff7a2e', 1.8, 0.4, 0.7, 0.8);
      f.explosion(c.to, '#ff4a2a', '#ffd08a', 1.8);
    } else {
      f.burst(c.to, '#eef4f8', 1.7, 0.28);
      f.impact(c.to, '#dfe8ee', 1.5);
      f.dust(c.to, '#c0c4cc', 6, 1.1);
      f.brush(c.to, '#e0563a', 0.8, 1.6, 1.5, 0.2);
    }
  },
  DA_Swain19: (f, c) => {
    if (c.part === 'form') {
      // Red crystal petals close over him; blue and violet wings come out.
      f.bloom(c.from, '#e8523a', 2.2, 0.55, '#ff9a6a');
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const tip = around(c.from, 2.2 - i * 0.25, s * (1.1 + i * 0.3));
        f.after(0.2 + i * 0.03, () => f.missile(c.from, tip, i % 2 ? '#2f8af0' : '#6a2fd8', { body: 'shard', size: 1.4, arc: 0.4, time: 0.3, fromY: 1.4, toY: 2.6 - i * 0.4, trail: false, land: () => undefined }));
      }
      f.dust(c.from, '#2f3a8a', 5, 1.4, 0.8);
      return;
    }
    f.brush(c.from, '#4a5cf0', c.radius, 0.8, 0.8, 0.25);
    f.brush(c.from, '#8a2fd8', c.radius * 0.8, 0.8, -0.8, 0.35);
    f.burst(c.from, '#ffb04a', 1, 0.3, 1);
    for (let i = 0; i < 4; i++) f.streak(c.from, around(c.from, c.radius, i * 1.57 + c.hit * 0.8), '#ff6a3a', { size: 0.4, width: 0.16, time: 0.3, tail: 0.7, lift: 0, toY: 0.6, land: () => undefined });
  },
  DA_Syndra19: (f, c) => f.streak(c.from, c.to, '#9a6aff', {
    // Her volleyball: bright, solid and spinning, with a violet trail and a hard smack where it lands.
    head: 'ball', headColor: '#f0e4ff', size: 1.15, width: 0.75, time: c.flight || 0.24, tail: 0.55, lift: c.part === 'bounce' ? 1.8 : 0.5,
    land: () => {
      const k = c.part === 'bounce' ? 0.7 : 1;
      f.burst(c.to, '#a86bff', 2.5 * k, 0.32); f.impact(c.to, '#e8d8ff', 1.7 * k); f.ring(c.to, '#b98bff', 1.7 * k, 0.45); f.dust(c.to, '#c9a8ff', 6, 1.3 * k);
      f.hover(c.to, '#f0e4ff', 'ball', 0.6 * k, 0.3, 1.7);
    },
  }),
  DA_Tibbers19: (f, c) => {
    f.bubble(c.from, '#d8322e', 1.7, 0.9);
    f.ring(c.from, '#e8503a', 2.2, 0.45);
    f.rise(c.from, '#ff8ad0', 'heart', 4, 1.2);
  },
  DA_Viego19: (f, c) => {
    const fan = (i: number): P => around(c.to, 2, face(c) + (i / 9 - 0.5) * 3.4);
    if (c.part === 'summon') {
      // Ten dark swords with burning hilts fan out behind the target, points inwards.
      for (let i = 0; i < 10; i++) f.blade(fan(i), c.to, c.seconds + (i / 10) * 0.4);
      return;
    }
    f.streak(fan(c.hit), c.to, '#ff9a3a', { head: 'sword', headColor: '#ffe0b8', size: 0.95, width: 0.14, time: c.flight || 0.12, tail: 0.8, fromY: 2.2, lift: 0, land: () => (c.hit === c.hits - 1 ? f.burst(c.to, '#ffffff', 1.9) : f.impact(c.to, '#ffb35a', 0.6)) });
  },
  DA_Annie19: (f, c) => {
    const r = face(c);
    f.bubble(c.from, '#e0402e', 1.3, 0.9);
    f.cone(c.from, r, '#ff6b2d', 3.6, 0.5);
    for (let i = 0; i < 9; i++) f.missile(c.from, around(c.from, rand(2.2, 3.6), r + rand(-0.6, 0.6)), i % 2 ? '#ff7a2d' : '#ffd05a', { size: rand(0.6, 1), arc: 0.3, time: rand(0.2, 0.36), trail: false, toY: 0.6, land: () => undefined });
  },
  DA_Ashe19: (f, c) => {
    // Three crackling arrows: two water-blue, the middle one with a streak of gold.
    for (const o of [-1, 0, 1]) {
      const end = around(c.from, dist(c.from, c.to) + (o ? 0.8 : 0), face(c) + o * 0.1);
      const start = toward(c.from, c.to, 0.5);
      const side = face(c) + Math.PI / 2;
      f.streak(start, end, o ? '#2f8aff' : '#ffc81f', {
        head: 'shard', headColor: o ? '#8ff0ff' : '#fff0a0', size: 0.8, width: 0.26, time: c.flight, tail: 0.6, lift: 0.15,
        land: () => { f.impact(end, o ? '#4fd8ff' : '#ffd23a', o ? 0.6 : 1); if (!o) f.slash(c.to, face(c), '#ffc81f', 0.9, 0.9, 0.2); },
      });
      const wavy: Path = (k) => {
        const s = Math.sin(k * 14 + o * 2 + c.hit) * 0.22;
        return [lerp(start.x, end.x, k) + Math.sin(side) * s, CHEST + Math.cos(k * 11 + o) * 0.15, lerp(start.z, end.z, k) + Math.cos(side) * s];
      };
      f.ribbon(wavy, '#3fc8ff', 0.13, c.flight || 0.2, 0.7);
    }
  },
  DA_Camille19: (f, c) => {
    // Violet and blue facets open like a fan in front of the kick.
    const r = face(c);
    f.slash(c.from, r, '#5a3ae8', 3, 0.12, 0.5);
    f.slash(c.from, r, '#2fc0e8', 2.4, 0.12, 0.44);
    for (let i = -2; i <= 2; i++) f.missile(c.from, around(c.from, 2.6, r + i * 0.3), i % 2 ? '#4a8af5' : '#7a3ae8', { body: 'shard', size: 1.4, arc: 0.2, time: 0.34, trail: false, land: () => undefined });
    f.impact(c.to, '#7fd8ff', 1.1);
  },
  DA_Elise19: (f, c) => {
    // A thin white web line; whoever it catches sits stunned under a ring of glowing stars.
    f.streak(c.from, c.to, '#e8ecf5', {
      headColor: '#ffffff', size: 0.45, width: 0.16, time: c.flight || 0.14, tail: 0.95, lift: 0.1,
      land: () => {
        f.brush(c.to, '#ffcf2e', 0.95, 0.35, 0.9, 0.9);
        f.impact(c.to, '#ffb347', 1);
        for (let i = 0; i < 6; i++) f.hover(around(c.to, 0.62, i * 1.047), i % 2 ? '#ffb04a' : '#ffe0a0', 'star', 0.5, 1.4, 1.5 + (i % 2) * 0.35);
      },
    });
  },
  DA_Ezreal19: (f, c) => {
    // First the marker, then the bomb: a striped warning disc flashes under the target and goes off.
    f.streak(c.from, c.to, '#ffe04a', { size: 0.5, width: 0.2, time: c.flight || 0.1, tail: 0.7, lift: 0.5 });
    f.streak(c.from, c.to, '#ff6fb8', {
      head: 'ball', headColor: '#ff8ac0', size: 0.45, width: 0.2, time: c.flight || 0.1, tail: 0.5, lift: 0.9,
      land: () => {
        const r = c.part === 'big' ? 3.4 : 2;
        f.hazard(c.to, r, 0.5);
        f.burst(c.to, '#fff0a0', r * 0.9, 0.3);
        f.dust(c.to, '#ff9ad0', 5, r * 0.7, 0.5);
        f.quake(0.15);
      },
    });
  },
  DA_Gnar19: (f, c) => f.missile(c.from, c.to, '#8a5a3a', { body: 'rock', size: 0.95, arc: 0.9, time: c.flight || 0.2, trail: false, land: () => { f.brush(c.to, '#d8582a', 1, 0.45, 1.2, 0.5); f.scatter(c.to, 'rock', '#7a5038', 4, 1.2, 0.3, 0.4); f.dust(c.to, '#d9b48a', 4, 0.9); } }),
  DA_Gragas19: (f, c) => {
    if (c.part === 'cheer') {
      f.decal('splat', c.from, c.hit % 2 ? '#3f9af5' : '#b04df0', 1.1, 0.5);
      f.rise(c.from, c.hit % 2 ? '#5fd8ff' : '#7dff4a', 'star', 4, 1.1);
      return;
    }
    f.burst(c.to, '#c04df5', 2.2, 0.34);
    f.decal('splat', c.to, '#b04df0', 1.4, 0.7);
    f.impact(c.to, '#5fd8ff', 1.5);
    f.scatter(c.to, 'star', '#7dff4a', 4, 1.4, 0.5, 0.45);
  },
  DA_Illaoi19: (f, c) => {
    // Gold: coins jump out where the tentacle lands.
    const p = toward(c.from, c.to, 2);
    f.streak(c.from, toward(c.from, c.to, 3.6), '#e0a01f', { head: 'coin', headColor: '#ffffff', size: 0.8, width: 0.9, time: 0.2, tail: 0.9, fromY: 2.4, toY: 0.3, lift: 1, land: () => undefined });
    f.slam(p, '#ffb52e', 2.4);
    f.scatter(p, 'coin', '#ffffff', 9, 2, 0.5, 0.75);
  },
  DA_Jax19: (f, c) => {
    f.brush(c.to, '#7a3ae8', 1.8, 0.4, 1, 0.7);
    f.slash(c.to, face(c), '#ffb02e', 1.7, 1.1, 0.26);
    f.dust(c.to, '#3a2f3f', 6, 1.8, 0.7);
    f.impact(c.to, '#c79bff', 1.4);
  },
  DA_Karthus19: (f, c) => {
    // Pale shafts of light fall on the target; cyan ghost fire burns at its feet.
    f.spotlight(c.to, '#5fd0d8', 0.85, 0.75);
    f.glow(c.to, '#1fe0e8', 1.8, 0.5, 0.5);
    f.rise(c.to, '#2fe8f0', 'glow', 6, 0.7, 0.6);
    f.ring(c.to, '#3fd8e0', 1.3, 0.4);
  },
  DA_Katarina19: (f, c) => {
    if (c.part === 'spin') {
      // One broad yellow brush stroke all the way round.
      f.brush(c.from, '#5a2f1a', c.radius * 1.05, 0.5, 0.9, 0.3);
      f.brush(c.from, '#ffd81a', c.radius, 0.5, 0.9, 0.45);
      f.scatter(c.from, 'star', '#c8322a', 5, c.radius, 0.35, 0.5);
    } else {
      f.burst(c.to, '#ffc21a', 2);
      f.slash(c.to, face(c), '#ffd81a', 1.7, 0.9);
      f.impact(c.to, '#fff0a0', 1);
    }
  },
  DA_Kayn19: (f, c) => {
    // Two orange petal bursts with dark rims, one on each side of the scythe's path.
    f.slash(c.to, face(c), '#8a3ae8', 2.4, 0.15, 0.3);
    for (const s of [-1, 1]) f.after(s > 0 ? 0.05 : 0, () => f.bloom(around(c.to, 0.95, face(c) + s * 1.1), '#ff6a2e', 1.35, 0.45, '#ffb04a'));
  },
  DA_Kennen19: (f, c) => {
    // Cyan current jumps over and crackles violet around the target.
    f.lightning(c.from, c.to, '#2fd8ff', 0.3);
    f.lightning(c.from, c.to, '#5a5cff', 0.2);
    f.burst(c.to, '#4a4df5', 1.5, 0.3);
    for (let i = 0; i < 4; i++) f.lightning(c.to, around(c.to, rand(0.8, 1.2), i * 1.57 + rand(-0.4, 0.4)), i % 2 ? '#2fe8f5' : '#6fb8ff', 0.24);
    if (c.hit % 2) f.glow(c.from, '#f04fb8', 0.7, 0.2);
  },
  DA_Kobuko19: (f, c) => {
    // With every heartbeat a thin gold ring opens at his feet around a four-pointed spark.
    f.ring(c.from, '#f0a03a', 1.7, 0.55);
    f.brush(c.from, '#f09a2a', 1.6, 0.55, 0.8, 0.12);
    f.ring(c.from, '#ffd08a', 1.15, 0.45);
    f.hover(c.from, '#ffb52e', 'star', 1.3, 0.4, 0.45);
    f.rise(c.from, '#5fe87a', 'glow', 3, 0.7);
  },
  DA_Lillia19: (f, c) => {
    f.slash(c.to, face(c), '#b08af0', 1.7, 1, 0.28);
    f.missile(c.from, c.to, '#d8b0ff', { body: 'rock', size: 0.7, arc: 2, time: 0.12, fromY: 2.4, toY: 0.5, trail: false, land: () => undefined });
    f.scatter(c.to, 'shard', '#ff9a3a', 10, 1.9, 0.45, 0.5);
    f.burst(c.to, '#d8a8ff', 1.8, 0.3);
    f.slam(c.to, '#b06af0', 2.2, '#e8d4ff');
  },
  DA_Lucian19: (f, c) => {
    const end = toward(c.from, c.to, dist(c.from, c.to) + 0.4);
    f.streak(toward(c.from, c.to, 0.5), end, '#ff1f4a', { head: 'shard', headColor: '#ffb0c0', size: 1.3, width: 0.6, time: c.flight, tail: 0.7, lift: 0, land: () => { f.impact(c.to, '#ff4a6a', 1.4); f.rise(c.to, '#ff6a8a', 'heart', 2, 0.6, 0.5); } });
    f.impact(toward(c.from, c.to, 0.6), '#ff6a8a', 0.7);
  },
  DA_Lulu19: (f, c) => {
    if (c.part === 'grow') {
      f.decal('splat', c.to, '#a8f01f', 1.5, 0.7);
      f.scatter(c.to, 'shard', '#2fe8f0', 6, 1.6, 0.8, 0.4);
      f.rise(c.to, '#8dff3a', 'star', 4, 1);
    } else {
      f.missile(c.from, c.to, '#ff8be6', { size: 1, arc: 0.8, time: 0.2 });
      f.burst(c.to, '#d8ff1f', 2.5, 0.45);
      f.ring(c.to, '#b8ff2f', 2.2, 0.4);
      f.scatter(c.to, 'star', '#e8ff3a', 7, 1.8, 0.6, 0.5);
    }
  },
  DA_Lux19: (f, c) => {
    // The mirror hangs over the target: the ray goes up to it and comes straight down.
    const up = { x: lerp(c.from.x, c.to.x, 0.7), z: c.to.z - 1.4 };
    f.hover(up, '#ff5ad8', 'ball', 0.55, 0.7, 3.6);
    f.beam(c.from, up, '#8fd8ff', 0.3, 0.3, CHEST, 3.6);
    f.after(0.07, () => {
      f.beam(up, c.to, '#4fc4ff', 0.75, 0.4, 3.6, 0.5);
      f.glow(c.to, '#2fb4ff', 2.6, 0.45, 0.8);
      f.burst(c.to, '#e8faff', 1.8, 0.3, 0.8);
      f.dust(c.to, '#7fd0ff', 5, 1.2, 0.6);
    });
  },
  DA_Nasus19: (f, c) => {
    f.brush(c.from, '#e8263f', c.radius, c.seconds, 0.35 * c.seconds, 0.3);
    f.brush(c.from, '#ff4a5a', c.radius * 0.97, c.seconds, -0.2 * c.seconds, 0.2);
    f.zone(c.from, '#e8263f', c.radius, 0.6, 0.35);
    for (let i = 0; i < c.seconds; i++) f.after(i, () => f.ring(c.from, '#ff5a6a', c.radius, 0.7));
  },
  DA_Neeko19: (f, c) => {
    // Tall violet arcs: a white-hot head pulling a broad glowing ribbon high over the board.
    const col = ['#c03af0', '#e84fd8', '#8a4df5'][c.hit % 3];
    f.streak(c.from, c.to, col, { headColor: '#ffe4ff', size: 0.75, width: 0.6, time: c.flight, tail: 0.6, lift: 4.2, out: 1.2, outAngle: (c.hit - 1) * 1.2, land: () => { f.impact(c.to, col, 1.2); f.ring(c.to, col, 1.2, 0.35); f.dust(c.to, '#d89af0', 4, 0.9, 0.6); } });
  },
  DA_Olaf19: (f, c) => {
    f.slash(c.to, face(c), '#ff5a2a', 2.5, 0.9, 0.34);
    f.slash(c.to, face(c), '#ffc04a', 1.9, -0.7, 0.28);
    f.burst(c.to, '#ff8a3a', 2.1, 0.3);
    f.impact(c.to, '#ffe0a0', 1.2);
    f.rise(c.from, '#ff6036', 'glow', 7, 1.1);
  },
  DA_Qiyana19: (f, c) => {
    // The blade colour changes every second: a clear wall of water, ember or leaf rolls through the line.
    const col = ['#1f8af0', '#f04a2a', '#5fd82e'][Math.floor(performance.now() / 1000) % 3];
    const start = toward(c.to, c.from, 1.2);
    f.wave(start, face(c), col, 1.5, 3.4, 0.45);
    f.bubble(around(c.to, 0.9, face(c)), col, 1.1, 0.4);
    f.brush(c.to, col, 1.3, 0.35, 1, 0.8);
    f.impact(c.to, col, 1.1);
  },
  DA_RenataGlasc19: (f, c) => {
    if (c.part === 'tick') {
      f.dust(c.to, '#5a3a6a', 1, 0.6, 0.8);
      return;
    }
    f.streak(c.from, c.to, '#d8468a', { headColor: '#ffc0dc', size: 0.95, width: 0.45, time: 0.22, tail: 0.7, lift: 0.8, land: () => { f.burst(c.to, '#e0569a', 1.6, 0.3); f.dust(c.to, '#4a2f5a', 8, 1.3, 1); f.impact(c.to, '#e0569a', 1.4); } });
  },
  DA_Renekton19: (f, c) => {
    // The yellow surfboard goes round him in a gust of blue-white wind.
    f.brush(c.from, '#8fd8ff', 2.5, 0.5, 1.4, 0.5);
    f.brush(c.from, '#ffffff', 1.8, 0.45, 1.6, 0.8);
    f.brush(c.from, '#ffc81a', 2.3, 0.5, 1.8, 1.3);
    f.dust(c.from, '#cfe4f0', 6, 1.8);
  },
  DA_Samira19: (f, c) => {
    const muzzle = around(c.from, 0.35 * alternate(c), face(c) + Math.PI / 2);
    f.glow(toward(muzzle, c.to, 0.6), '#ffc060', 1.1, 0.1);
    f.burst(toward(muzzle, c.to, 0.6), '#ff7a3a', 0.8, 0.12);
    f.streak(muzzle, c.to, '#ff3a2a', {
      head: 'shard', headColor: '#ffe0a0', size: 0.85, width: 0.4, time: c.flight || 0.2, tail: 0.85, lift: 0, toY: rand(0.9, 1.6), land: () => f.impact(c.to, '#ff6a3a', 0.95, rand(0.9, 1.6)),
    });
  },
  DA_Taric19: (f, c) => {
    f.bubble(c.from, '#4fd0f0', 1.7, 0.9);
    f.ring(c.from, '#5fd8f5', 3.6, 0.6);
    f.rise(c.from, '#d8f8ff', 'star', 5, 1.4);
  },
  DA_Tristana19: (f, c) => {
    if (c.part === 'throw') {
      // Spiky midnight-blue bombs with pink studs stick to their targets.
      f.missile(c.from, c.to, '#4a2fd0', { body: 'ball', size: 0.6, arc: 1.5, time: 0.38, toY: 1.5, trail: false, land: () => f.hover(c.to, '#4a2fd0', 'ball', 0.6, 0.35, 1.5) });
      f.streak(c.from, c.to, '#ff5ab8', { headColor: '#ff9ad8', size: 0.35, width: 0.16, time: 0.38, tail: 0.5, lift: 1.4, toY: 1.5, land: () => undefined });
      return;
    }
    const big = c.part === 'big';
    f.burst(c.to, big ? '#ff6a2e' : '#d8ff1f', big ? 2.8 : 1.8, 0.35);
    f.dust(c.to, big ? '#f08a3a' : '#c84ab8', big ? 8 : 4, big ? 1.8 : 1, 0.6);
    ['#d8ff1f', '#ff5ab8', '#5fe83a'].forEach((col) => f.scatter(c.to, 'star', col, big ? 5 : 3, big ? 2.4 : 1.5, 0.45, 0.55));
    if (big) f.quake(0.2);
  },
  DA_TwistedFate19: (f, c) => ['#e8323a', '#3a7af5', '#ffc21a', '#e8323a', '#3a7af5'].forEach((col, i) => {
    f.after(i * 0.05, () => f.hover(around(c.from, 1.1, face(c) + (i - 2) * 0.55), col, 'card', 1.1, 1.1, 2.3));
  }),
  DA_Varus19: (f, c) => {
    // Dark red arrows stay stuck in a brown stain on the floor.
    f.bloom(c.to, '#8a6a52', 2.2, 0.7, '#ffb0a0');
    for (let i = 0; i < 12; i++) {
      const p = i === 0 ? c.to : around(c.to, rand(0.5, 2), rand(0, 6.28));
      f.after(i * 0.02, () => f.drop(p, i % 3 ? '#a81a2a' : '#5a1a3a', 'shard', 1.1, () => f.impact(p, '#e0402e', 0.35, 0.3), 0.12));
    }
  },
  DA_Yunara19: (f, c) => {
    if (c.part === 'orb') {
      // The extra orbs that follow every attack.
      for (let i = 0; i < c.hits; i++) f.streak(c.from, c.to, '#ffb52e', { head: 'ball', headColor: '#ffc23a', size: 0.3, width: 0.18, time: 0.24 + i * 0.03, tail: 0.6, lift: 0.3, out: 0.9, outAngle: (i - (c.hits - 1) / 2) * 0.7, land: () => (i === 0 ? f.burst(c.to, '#ffc21a', 1.1) : undefined) });
      return;
    }
    for (const s of [-1, 0, 1]) f.streak(c.from, c.to, '#ffb52e', { head: 'ball', headColor: '#ffc23a', size: 0.35, width: 0.22, time: 0.2, tail: 0.6, lift: 0.3, out: 0.9, outAngle: s, land: () => undefined });
    f.after(0.2, () => f.burst(c.to, '#ffc21a', 1.7));
    f.brush(c.from, '#ffb52e', 1.2, 0.5, 1, 0.5);
  },
  DA_Ziggs19: (f, c) => f.streak(c.from, c.to, '#e83af0', {
    head: 'ball', headColor: '#120c18', size: 0.75, width: 0.5, time: c.flight || 0.22, tail: 0.5, lift: 2.2, toY: 0.4,
    land: () => { f.bloom(c.to, '#ff4fc0', 2.3, 0.5); f.burst(c.to, '#ffd81a', 2, 0.35); f.scatter(c.to, 'star', '#ffe11f', 5, 2, 0.45, 0.5); f.quake(0.2); },
  }),
  DA_Zoe19: (f, c) => f.streak(c.from, c.to, '#5a9af5', {
    // The beach ball drags a blue-white ribbon behind it.
    head: 'ball', headColor: '#a86bf0', size: 0.85, width: 0.7, time: c.flight || 0.22, tail: 0.5, lift: c.part === 'bounce' ? 1 : 1.8, out: c.part === 'bounce' ? 0 : 1.6, outAngle: Math.PI * 0.8,
    land: () => { f.burst(c.to, '#e8f4ff', 1.9); f.impact(c.to, '#5fb0ff', 1.4); f.scatter(c.to, 'star', '#c79bff', 4, 1.4, 0.4, 0.5); },
  }),
  DA_Nidalee19: (f, c) => {
    if (c.part === 'flower') {
      f.bloom(c.to, '#f08a3a', 1, 0.7);
      f.rise(c.to, '#ffd08a', 'star', 5, 1);
      return;
    }
    if (c.part === 'spear') {
      for (const s of [-1, 1]) {
        const o = around({ x: 0, z: 0 }, 0.16 * s, face(c) + Math.PI / 2);
        f.beam({ x: c.from.x + o.x, z: c.from.z + o.z }, { x: c.to.x + o.x, z: c.to.z + o.z }, '#2fc0f5', 0.18, 0.3);
      }
      f.brush(c.from, '#ff9a2e', 1.2, 0.35, 1, 0.8);
      f.explosion(c.to, '#3fb8f5', '#e8fbff', 1.5);
      return;
    }
    // Claw whips curl out in long red-orange arcs.
    const r = face(c);
    f.streak(c.from, c.to, '#f0552e', { headColor: '#ffc08a', size: 0.5, width: 0.45, time: 0.18, tail: 0.9, lift: 1.2, out: 1.5, outAngle: alternate(c) * 1.3 });
    f.slash(c.to, r + alternate(c) * 0.5, '#ff7a2e', 1.4, alternate(c) * 0.9, 0.2);
    f.impact(c.to, '#ffb35a', 0.9);
  },
  DA_Seraphine19_Indie: seraphine,
  SeraphineRisingStar: seraphine,
  SeraphineSuperstar: seraphine,
  DA_Sona19: (f, c) => {
    // The whole board is washed by a blue sound wave threaded with wavy gold strings.
    const r = face(c);
    f.wave(c.from, r, '#3f7af0', 4.5, 10, 0.65);
    f.wave(c.from, r, '#7fb8ff', 3.4, 9, 0.6);
    for (let i = -2; i <= 2; i++) {
      const s = around(c.from, i * 1.1, r + Math.PI / 2);
      const w: Path = (k) => { const p = around(around(s, k * 11, r), Math.sin(k * 9 + i) * 0.5, r + Math.PI / 2); return [p.x, 1 + Math.cos(k * 7 + i) * 0.4, p.z]; };
      f.ribbon(w, '#ffc83a', 0.22, 0.6, 0.5);
    }
    f.impact(c.to, '#7fb0ff', 1.6);
    f.rise(c.to, '#ffd45a', 'note', 3, 0.9);
  },
  DA_BaronNashor19: (f, c) => {
    if (c.part === 'minion') {
      f.slash(c.to, c.hit * 1.3, '#ffd83a', 1.1, 0.4, 0.2);
      f.rise(c.to, '#ffb0c8', 'note', 1, 0.6);
      return;
    }
    // The orchestra bursts out of the floor in shafts of gold light.
    f.spotlight(c.to, '#ffc23a', 0.7, 0.6);
    f.brush(c.to, '#ffd83a', 2.2, 0.5, 0.7, 0.5);
    f.burst(c.to, '#ffe04a', 2, 0.35);
    f.rise(c.to, '#ffb0c8', 'note', 3, 1.1);
    f.dust(c.to, '#7a5a8a', 4, 1.3, 0.7);
  },

  // ---- Hero augments: the champion's changed skill ----
  hero_Annie: (f, c) => {
    // From Tibbers' back: a wall of orange fire closes round the target.
    f.streak(c.from, c.to, '#ff7a2e', { headColor: '#ffe6a0', size: 0.9, width: 0.45, time: 0.16, tail: 0.6, fromY: 2.2, lift: 0.4,
      land: () => { f.explosion(c.to, '#ff5a1e', '#ffd98a', 1.5); f.brush(c.to, '#ff8a4a', 2.2, 0.5, 0.9, 0.5); f.rise(c.to, '#ffb04a', 'glow', 5, 1.2); } });
  },
  hero_Elise: (f, c) => {
    // The spider pounces in a pale silver-blue arc; the bite is a white four-pointed flash in violet smoke.
    f.slash(c.to, face(c), '#bfe0ff', 2.2, 0.9, 0.3, 1.5);
    f.slash(c.to, face(c), '#ffffff', 1.6, -0.6, 0.22, 1.2);
    f.hover(c.to, '#ffffff', 'star', 1.5, 0.32, 1.2);
    f.burst(c.to, '#8a3ad0', 1.9, 0.32);
    f.dust(c.to, '#5a1f8a', 9, 1.1, 0.6);
    f.impact(c.to, '#e8c8ff', 1.4);
    f.rise(c.from, '#7dff5a', 'glow', 3, 0.9);
  },
  hero_Kennen: (f, c) => {
    if (c.part === 'bolt') {
      f.pillar(c.to, '#d8fbff', 0.35, 7, 0.3);
      f.burst(c.to, '#ffffff', 1.6, 0.2);
      return;
    }
    // A white-cyan ring of current stands around the target and strikes inwards.
    f.brush(c.to, '#2fd0f0', 1.7, 0.75, 1.4, 0.25);
    f.brush(c.to, '#ffffff', 1.4, 0.65, -1.2, 0.4);
    f.ring(c.to, '#5fe8f5', 1.8, 0.5);
    for (let i = 0; i < 5; i++) f.after(i * 0.07, () => f.lightning(around(c.to, 1.25, i * 1.26), c.to, i % 2 ? '#ffffff' : '#4fd0ff', 0.2));
    f.impact(c.to, '#a8f4ff', 1.1);
  },
  hero_Lillia: (f, c) => {
    if (c.part === 'tick') {
      f.ring(c.from, '#ff2f5a', 2.4, 0.4);
      f.brush(c.from, '#ff6fb8', 1.5, 0.45, 0.8, 0.3);
      return;
    }
    // A red circle marks the spot, then crimson petals burst open around an orange heart.
    f.ring(c.to, '#ff1f2e', 2.4, 0.3);
    f.after(0.14, () => { f.bloom(c.to, '#c4143a', 2.3, 0.5, '#ff9a3a'); f.scatter(c.to, 'shard', '#ff5a9a', 5, 1.6, 0.35, 0.4); });
  },
  hero_Olaf: (f, c) => {
    // The burning axe comes down out of the sky on its target.
    for (let i = 0; i < 3; i++) f.after(i * 0.04, () => f.spin({ x: c.to.x, z: c.to.z }, i ? '#ff7a1e' : '#ffd05a', 1.1 - i * 0.2, 2, 0.24, 3.4 - i));
    f.pillar(c.to, '#ff8a2a', 0.55, 7, 0.32);
    f.drop(c.to, '#ff8a2a', 'shard', 2.6, () => {
      f.explosion(c.to, '#ff6a1a', '#ffe09a', 1.7);
      f.brush(c.to, '#ff7a1e', 1.5, 0.45, 0.9, 0.3);
      f.slash(c.to, face(c), '#ffb02e', 1.9, 0.9, 0.25);
      f.rise(c.to, '#ff9a3a', 'glow', 6, 0.9);
    }, 0.24);
  },
  hero_Renekton: (f, c) => {
    // The yellow swim ring swings through everyone around him.
    f.brush(c.from, '#ffd81a', 2.5, 0.4, 1.3, 1);
    f.brush(c.from, '#6fd83a', 2.2, 0.35, 1.2, 0.7);
    f.burst(c.to, '#ffd81a', 1.7, 0.25);
    f.scatter(c.to, 'star', '#fff0a0', 3, 1, 0.4, 0.35);
  },
  hero_Sett: (f, c) => {
    const r = face(c);
    if (c.part === 'execute') {
      // Punch Line: a black and red cross tears open before the target is sent flying.
      for (let i = 0; i < 4; i++) {
        const a = r + Math.PI / 4 + (i * Math.PI) / 2;
        f.ray(c.to, a, '#2a0a0a', 2.9, 0.95, 0.4, 0.9);
        f.ray(c.to, a, i % 2 ? '#ff5a1a' : '#c41a1a', 2.6, 0.5, 0.35, 1);
      }
      f.burst(c.to, '#ffc24a', 1.8, 0.28);
      f.quake(0.35);
      return;
    }
    // The blow lands and a fan of burning shards flies out behind the target.
    f.explosion(c.to, '#ff7a1e', '#fff0c0', 1);
    for (let i = -4; i <= 4; i++) {
      const end = around(c.to, rand(2.4, 3.6), r + i * 0.2);
      f.missile(c.to, end, i % 2 ? '#ff8a2a' : '#ffb04a', { body: 'shard', size: rand(0.7, 1.1), arc: rand(0.6, 1.3), time: rand(0.32, 0.5), toY: rand(0.4, 1.8), land: () => undefined });
    }
    f.dust(c.to, '#5a4a40', 4, 0.8);
  },

  // ---- Creatures that cast ----
  pve_voidspawn: (f, c) => f.streak(c.from, c.to, '#8a3ad8', { headColor: '#e8b8ff', size: 0.7, width: 0.35, time: 0.2, tail: 0.6, lift: 0.5, land: () => { f.burst(c.to, '#a85aff', 1.5); f.dust(c.to, '#3a1a5a', 4, 0.9); } }),
  summon_infernal_idol: (f, c) => { f.streak(c.from, c.to, '#ff5a1e', { headColor: '#ffe0a0', size: 0.8, width: 0.4, time: 0.2, tail: 0.6, lift: 0.6, land: () => f.explosion(c.to, '#ff5a1e', '#ffd98a', 1.4) }); f.rise(c.from, '#ff8a3a', 'glow', 4, 1); },

  // ---- Items, traits and transformations ----
  fx_letter: (f, c) => f.streak(c.from, c.to, '#ff8ad0', { head: 'heart', headColor: '#ffd1ec', size: 0.55, width: 0.2, time: 0.55, tail: 0.6, lift: 1.4, land: () => { f.rise(c.to, '#ff9ad8', 'heart', 3, 0.6, 0.6); } }),
  fx_gift: (f, c) => f.streak(c.from, c.to, '#ffd23a', { head: 'star', headColor: '#fff0b0', size: 0.95, width: 0.4, time: 0.6, tail: 0.7, lift: 1.8, land: () => { f.burst(c.to, '#ffd23a', 1.5); f.rise(c.to, '#ff8ad0', 'star', 6, 0.9, 0.9); f.pillar(c.to, '#ff9ad8', 0.5, 4, 0.4); } }),
  fx_fanrush: (f, c) => f.streak(c.from, c.to, '#ff5ab8', { head: 'heart', headColor: '#ffc0e6', size: 0.7, width: 0.35, time: 0.2, tail: 0.6, lift: 0.4, land: () => { f.burst(c.to, '#ff7ac8', 1.4); f.scatter(c.to, 'star', '#ffb0e0', 5, 1.3, 0.35, 0.45); } }),
  fx_knowmyname: (f, c) => { f.ring(c.to, '#36e0c8', 1.5, 0.35); f.burst(c.to, '#8ffff0', 1.1); f.rise(c.to, '#5ff0dc', 'note', 2, 0.6, 0.6); },
  fx_shadow: (f, c) => { f.dust(c.to, '#2a1040', 7, 1.3, 0.9); f.brush(c.to, '#8a3aff', 1.6, 0.6, 1.3, 0.3); f.ring(c.to, '#7a3aff', 1.6, 0.4, true); },
  fx_truckhit: (f, c) => { f.impact(c.to, '#ffcf6a', 1.6); f.dust(c.to, '#b8a890', 5, 1.3, 0.7); f.scatter(c.to, 'rock', '#8a7a68', 4, 1.4, 0.3, 0.5); f.quake(0.2); },
  fx_raise: (f, c) => {
    const big = c.part === 'maiden';
    f.ring(c.to, '#3affc0', big ? 2.6 : 1.4, 0.5);
    f.dust(c.to, '#1f4a3c', big ? 9 : 5, big ? 1.9 : 1.1, 0.8);
    f.pillar(c.to, '#5fffd0', big ? 1.1 : 0.5, big ? 7 : 4, 0.6);
    if (big) f.quake(0.25);
  },
  fx_scream: (f, c) => { for (const i of [0, 1, 2]) f.after(i * 0.14, () => f.ring(c.to, i % 2 ? '#b07aff' : '#5fffd0', 5 + i, 0.6)); f.burst(c.to, '#dffff4', 2.4); f.quake(0.35); },
  fx_gold: (f, c) => { f.rise(c.to, '#ffffff', 'coin', 3, 0.5, 0.7); f.glow(c.to, '#ffcf4a', 1, 0.25); },
  fx_power: (f, c) => { f.rise(c.to, '#8f7bff', 'glow', 5, 0.7, 0.8); f.ring(c.to, '#7a6aff', 1, 0.45, true); },
  fx_shield: (f, c) => { f.ring(c.to, '#bfe8ff', 1, 0.3); },
  fx_kda: (f, c) => {
    // Pink light swirls up round the singer, then a dark crimson dome closes over her.
    f.brush(c.to, '#ff3fa0', 1.3, 0.6, 1.4, 0.25);
    f.brush(c.to, '#ff8ad0', 1, 0.55, -1.2, 0.9);
    f.pillar(c.to, '#ff5ab8', 0.7, 3.4, 0.55);
    f.dust(c.to, '#b0306a', 4, 0.9, 0.6);
    if (c.part === 'shield') f.after(0.6, () => f.ring(c.to, '#ff4a8a', 1.5, 0.4));
  },
  fx_soul: (f, c) => { f.dust(c.to, '#4a2f7a', 5, 1.1, 0.8); f.ring(c.to, '#a86bff', 1.8, 0.5, true); f.rise(c.to, '#c79bff', 'glow', 5, 0.9); },
  fx_feat: (f, c) => { f.rise(c.to, '#5fd0ff', 'note', 5, 0.9); f.ring(c.to, '#7fd7ff', 1.3, 0.4); },
  fx_ascend: (f, c) => { f.pillar(c.to, '#ffe08a', 0.9, 7, 0.8); f.brush(c.to, '#ffd04a', 1.6, 0.7, 1.2, 0.2); f.rise(c.to, '#fff0b0', 'star', 7, 1); },
  fx_spotlight: (f, c) => f.spotlight(c.to, '#ffe08a', 1, 0.9),
  fx_inspire: (f, c) => { f.rise(c.to, '#7ff0ff', 'star', 4, 0.8); f.ring(c.to, '#7ff0ff', 1.1, 0.4); },
  fx_card: (f, c) => {
    const col = ['#e8323a', '#3a7af5', '#ffc21a'][Math.floor(Math.random() * 3)];
    f.streak(c.from, c.to, col, { head: 'card', headColor: col, size: 0.75, width: 0.22, time: 0.2, tail: 0.6, lift: 0.2, land: () => { f.burst(c.to, col, 1.2); f.impact(c.to, '#fff0c0', 0.6); } });
  },
  fx_beatline: (f, c) => { f.band(c.from, face(c), 1.5, 5.5, 0.4); f.impact(c.to, '#ffb347', 1.2); f.rise(c.to, '#ffd98a', 'note', 3, 0.8); },
  fx_mount: (f, c) => { f.pillar(c.to, '#ffcf6a', 1.1, 5, 0.7); f.brush(c.to, '#ffb347', 1.9, 0.6, 1.2, 0.3); f.dust(c.to, '#cfc4b4', 6, 1.4); },
  fx_statikk: (f, c) => {
    // Footage: a golden band snaps from enemy to enemy and a four-pointed star flashes on each.
    f.beam(c.from, c.to, '#ffc21a', 0.26, 0.2, undefined, undefined, '#fff2b0');
    f.lightning(c.from, c.to, '#ffb01e', 0.3);
    f.burst(c.to, '#ffe25a', 1.7, 0.26);
    f.glow(c.to, '#ffd84a', 1.1, 0.22);
  },
  fx_ionic: (f, c) => { f.lightning({ x: c.to.x, z: c.to.z - 0.3 }, c.to, '#7a9aff', 0.25); f.beam(c.from, c.to, '#6fb8ff', 0.12, 0.2); f.burst(c.to, '#8fd0ff', 1.1); },
  fx_electro: (f, c) => { for (let i = 0; i < 7; i++) f.lightning(c.to, around(c.to, 2.6, i * 0.9), i % 2 ? '#7fe0ff' : '#ffffff', 0.28); f.ring(c.to, '#7fd7ff', 2.8, 0.35); },
  fx_luden: (f, c) => f.streak(c.from, c.to, '#4f8aff', { headColor: '#dfeaff', size: 0.5, width: 0.25, time: 0.22, tail: 0.6, lift: 0.7, land: () => f.burst(c.to, '#6fa0ff', 1.3) }),
  fx_ricochet: (f, c) => f.bolt(c.from, c.to, '#ffcf5a', { width: 0.16, impact: 0.7 }),
  fx_lichbane: (f, c) => { f.slash(c.to, face(c), '#8f7bff', 1.4, 0.7, 0.22); f.burst(c.to, '#b58cff', 1.3); },
  fx_witsend: (f, c) => f.glow(c.to, '#a86bff', 0.8, 0.18),
  fx_goth: (f, c) => { f.drain(c.from, c.to, '#8a3ad0', 0.5); },
  fx_execute: (f, c) => { for (const o of [0.8, -0.8]) f.slash(c.to, face(c), '#e0202a', 1.8, o, 0.3); f.dust(c.to, '#3a0a10', 4, 0.8); },
  // The item text says a thunderbolt; its exact look could not be singled out in footage.
  fx_horizon: (f, c) => { f.pillar(c.to, '#ffd86a', 0.3, 7, 0.25); for (const dx of [-0.5, 0.35]) f.lightning({ x: c.to.x + dx, z: c.to.z - 1.6 }, c.to, '#fff0b0', 0.3); f.burst(c.to, '#ffe08a', 1.7); },
  fx_titan: (f, c) => { f.brush(c.to, '#ff9a2e', 1.5, 0.6, 1.1, 0.3); f.rise(c.to, '#ffc46a', 'glow', 6, 0.8); },
  fx_zhonya: (f, c) => { f.burst(c.to, '#ffe25a', 1.6, 0.3); f.rise(c.to, '#ffe9a0', 'star', 6, 0.8); },
  fx_statue: (f, c) => { f.slam(c.to, '#cfd6e6', 2.4, '#b8bcc8'); f.scatter(c.to, 'rock', '#c8ccd8', 6, 1.6, 0.35, 0.6); f.quake(0.15); },
  fx_void: (f, c) => { f.explosion(c.to, '#7a3ad8', '#e8d0ff', 3); f.dust(c.to, '#3a1a5a', 8, 2.4, 0.8); },
  fx_growth: (f, c) => { f.ring(c.to, '#7be08a', 1.4, 0.45); f.rise(c.to, '#8dff9a', 'glow', 5, 0.8); },
  fx_disco: (f, c) => { f.decal('tiles', c.to, '#ffffff', 1.7, 0.9); f.rise(c.to, '#ff9ae0', 'star', 4, 0.9); },
  fx_dash: (f, c) => f.dash(c.from, c.to, c.c),
  fx_rage: (f, c) => { f.explosion(c.to, '#e8321a', '#ffc08a', 1.6); f.brush(c.to, '#ff4a1a', 1.6, 0.7, 1.3, 0.3); f.rise(c.to, '#ff7a3a', 'glow', 8, 1); f.quake(0.15); },
  fx_dragon: (f, c) => { f.bloom(c.to, '#ff8a2e', 2.8, 0.7, '#fff0b0'); f.brush(c.to, '#ffb52e', 2.3, 0.7, 1.4, 0.4); f.dust(c.to, '#3a2c30', 8, 2.2, 1); f.rise(c.to, '#ffc46a', 'glow', 8, 1.3); f.quake(0.3); },
  fx_summon: (f, c) => { f.slam(c.to, '#9ec0db', 1.5); f.pillar(c.to, '#bfe0ff', 0.7, 5, 0.45); },
  fx_hero: (f, c) => { f.pillar(c.to, '#ffd86a', 0.8, 7, 0.7); f.brush(c.to, '#ffcf4a', 1.6, 0.7, 1.2, 0.2); f.rise(c.to, '#fff0b0', 'star', 6, 0.9); },
};
