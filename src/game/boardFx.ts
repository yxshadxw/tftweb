import * as THREE from 'three';
import { HEX_RADIUS, hexToWorld } from './rules';
import type { HexCoord } from './types';

/** What the floor of the board shows: the unit count while planning, and the stages some traits build on it. */
export interface BoardStage {
  /** Fielded units and the cap, painted on the far half while planning. */
  count: { fielded: number; cap: number } | null;
  /** Hexes a Beach Pop instrument reaches. */
  beach: HexCoord[];
  /** Ionic Spark's star stage with its fans: on the left bank for the player, on the right for the opponent. */
  spark: { player: boolean; enemy: boolean };
  /** Hex where Ionic Spark members sign the album. */
  fansign: HexCoord | null;
  /** Middle of the prismatic Pentakill mosh pit. */
  mosh: { x: number; z: number } | null;
  /** Prismatic True Damage, side B: the whole floor is covered in coins. */
  gold: boolean;
  /** Gu Feng's beast hangs over the board and its shadow drifts across the floor. */
  beast: boolean;
  /** Hexes under K/DA Akali's paint. */
  paint: HexCoord[];
  /** K/DA's big songs frame the whole board in violet light. */
  kda: boolean;
}

const EDGE_X = 7.35;
const EDGE_Z = 7.0;

/** A real model standing in the scenery, as the arena builds it. */
export interface StageProp {
  root: THREE.Object3D;
  mixer?: THREE.AnimationMixer;
  play: (state: 'idle' | 'run' | 'cast') => void;
}
const BANKS = [
  { side: 'player', x: -9.6, z: -1.2 },
  { side: 'enemy', x: 9.6, z: -2.6 },
] as const;

const flat = <T extends THREE.BufferGeometry>(g: T): T => {
  g.rotateX(-Math.PI / 2);
  return g;
};

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const starPath = (g: CanvasRenderingContext2D, x: number, y: number, r: number, inner = 0.45): void => {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
};

/** Beach Pop's instruments, as tall as a champion. */
export function buildInstrument(kind: string): THREE.Group {
  const g = new THREE.Group();
  const mat = (color: string): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  if (kind === 'prop_ukulele') {
    const wood = mat('#d98a3c');
    const edge = mat('#7a3f1a');
    const black = mat('#2a1a14');
    for (const [r, y] of [[0.62, 0.68], [0.46, 1.38]] as const) {
      add(new THREE.CylinderGeometry(r, r, 0.3, 28), edge, 0, y, 0).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(r * 0.93, r * 0.93, 0.33, 28), wood, 0, y, 0).rotation.x = Math.PI / 2;
    }
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.35, 20), black, 0, 1.15, 0).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.5, 0.08, 0.38), black, 0, 0.55, 0);
    add(new THREE.BoxGeometry(0.17, 1.3, 0.12), edge, 0, 2.3, 0.1);
    add(new THREE.BoxGeometry(0.28, 0.4, 0.12), black, 0, 3.05, 0.1);
    for (const x of [-0.05, 0, 0.05]) add(new THREE.BoxGeometry(0.012, 2.3, 0.01), mat('#f4ead0'), x, 1.75, 0.18);
    g.rotation.set(-0.12, 0.35, 0.14);
  } else if (kind === 'prop_bongo') {
    for (const [x, r, h] of [[-0.42, 0.44, 1], [0.44, 0.36, 0.9]] as const) {
      add(new THREE.CylinderGeometry(r, r * 0.78, h, 24), mat('#c8692c'), x, h / 2 + 0.05, 0);
      add(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.08, 24), mat('#f4e4c2'), x, h + 0.08, 0);
      for (const y of [0.2, h - 0.04]) add(new THREE.TorusGeometry(r * (y < 0.5 ? 0.86 : 1.02), 0.045, 8, 28), mat('#ffd05c'), x, y + 0.05, 0).rotation.x = Math.PI / 2;
    }
    add(new THREE.BoxGeometry(0.3, 0.3, 0.3), mat('#7a3f1a'), 0.02, 0.6, 0);
  } else if (kind === 'prop_panflute') {
    for (let i = 0; i < 7; i++) {
      const h = 2 - i * 0.2;
      add(new THREE.CylinderGeometry(0.13, 0.13, h, 14), mat(i % 2 ? '#e0b45a' : '#cf9a40'), i * 0.26 - 0.78, 2.1 - h / 2, 0);
    }
    for (const y of [1.75, 1.45]) add(new THREE.BoxGeometry(1.85 - (1.75 - y), 0.12, 0.34), mat('#2fa59b'), (y - 1.75) / 2, y, 0);
    g.rotation.set(-0.1, 0.3, 0);
  } else if (kind === 'prop_rainstick') {
    add(new THREE.CylinderGeometry(0.2, 0.2, 2.5, 20), mat('#c98a4a'), 0, 1.25, 0);
    ['#e8583a', '#ffd05c', '#2fb5a8', '#ffd05c', '#e8583a'].forEach((color, i) => add(new THREE.CylinderGeometry(0.225, 0.225, 0.16, 20), mat(color), 0, 0.3 + i * 0.47, 0));
    for (const y of [0.05, 2.5]) add(new THREE.SphereGeometry(0.23, 18, 12), mat('#7a3f1a'), 0, y, 0);
    g.rotation.z = -0.32;
  } else if (kind === 'prop_steeldrum') {
    const steel = new THREE.MeshStandardMaterial({ color: '#cfd8de', metalness: 0.75, roughness: 0.28 });
    add(new THREE.CylinderGeometry(0.72, 0.66, 0.62, 32, 1, true), mat('#1f8fc0'), 0, 1.05, 0);
    add(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 32), steel, 0, 1.26, 0);
    add(new THREE.TorusGeometry(0.73, 0.05, 8, 36), steel, 0, 1.37, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) {
      const at = i ? 0.42 : 0;
      add(new THREE.SphereGeometry(0.13, 14, 10), steel, Math.cos(i) * at, 1.25, Math.sin(i) * at).scale.y = 0.4;
    }
    for (const a of [0.5, 2.6, 4.7]) add(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 8), steel, Math.cos(a) * 0.62, 0.52, Math.sin(a) * 0.62);
  } else {
    for (const [x, lean, color] of [[-0.42, 0.22, '#e8583a'], [0.42, -0.22, '#2fb5a8']] as const) {
      const one = new THREE.Group();
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1, 12), mat('#c98a4a'));
      stick.position.y = 0.5;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), mat(color));
      head.scale.y = 1.2;
      head.position.y = 1.4;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 24), mat('#ffe08a'));
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.4;
      for (const m of [stick, head, band]) {
        m.castShadow = true;
        one.add(m);
      }
      one.position.x = x;
      one.rotation.z = lean;
      g.add(one);
    }
  }
  return g;
}

export class BoardFx {
  private readonly root = new THREE.Group();
  private readonly owned: Array<{ dispose: () => void }> = [];
  private time = 0;

  private readonly countMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly countCanvas = document.createElement('canvas');
  private readonly countTexture: THREE.CanvasTexture;
  private countKey = '';
  private countFlash = 0;

  private readonly portal = new THREE.Group();
  private readonly portalSwirl: THREE.Mesh;
  private portalAge = -1;

  private readonly beach = new THREE.Group();
  private readonly beachMat: THREE.MeshBasicMaterial;
  private readonly beachFill: THREE.MeshBasicMaterial;
  private readonly paintMat: THREE.MeshBasicMaterial;
  private readonly beachRing: THREE.BufferGeometry;
  private readonly beachDisc: THREE.BufferGeometry;
  private beachKey = '|';

  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly sparks: Array<{ group: THREE.Group; fans: StageProp[] }> = [];
  private readonly fansign: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly mosh = new THREE.Group();
  private readonly moshRings: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly moshers: StageProp[] = [];
  private readonly coins: THREE.InstancedMesh;
  private readonly beast: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly truck = new THREE.Group();
  private truckAge = -1;

  private readonly frame = new THREE.Group();
  private readonly frameLine: THREE.MeshBasicMaterial;
  private readonly frameWall: THREE.MeshBasicMaterial;
  private readonly frameShade: THREE.MeshBasicMaterial;
  private readonly shards: THREE.Mesh[] = [];
  private frameAge = -1;

  constructor(scene: THREE.Scene, private readonly makeProp: (id: string) => StageProp) {
    scene.add(this.root);

    // Unit count painted on the floor.
    this.countCanvas.width = 1024;
    this.countCanvas.height = 256;
    this.countTexture = this.keep(new THREE.CanvasTexture(this.countCanvas));
    this.countMesh = new THREE.Mesh(
      this.keep(flat(new THREE.PlaneGeometry(7, 1.75))),
      this.keep(new THREE.MeshBasicMaterial({ map: this.countTexture, transparent: true, depthWrite: false, opacity: 0.5 })),
    );
    this.countMesh.position.set(0.3, 0.075, -3.1);
    this.countMesh.renderOrder = 1;
    this.countMesh.visible = false;
    this.root.add(this.countMesh);

    // Portal the visiting team steps out of.
    const hole = canvas(256, 256, (g) => {
      const fill = g.createRadialGradient(128, 128, 10, 128, 128, 112);
      fill.addColorStop(0, '#c39a6a');
      fill.addColorStop(0.75, '#8a5f3c');
      fill.addColorStop(1, '#3a2a4a');
      g.fillStyle = fill;
      g.beginPath();
      g.arc(128, 128, 112, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(240,215,170,0.5)';
      g.lineWidth = 7;
      for (let arm = 0; arm < 4; arm++) {
        g.beginPath();
        for (let i = 0; i < 40; i++) {
          const a = arm * 1.57 + i * 0.09;
          const r = 14 + i * 2.2;
          g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
        }
        g.stroke();
      }
    });
    this.keep(hole);
    this.portalSwirl = new THREE.Mesh(
      this.keep(flat(new THREE.CircleGeometry(1.75, 40))),
      this.keep(new THREE.MeshBasicMaterial({ map: hole, transparent: true, depthWrite: false })),
    );
    this.portal.add(this.portalSwirl);
    for (const [inner, outer, color, opacity] of [[1.62, 1.95, '#1f6bff', 0.95], [1.86, 1.98, '#bfe6ff', 0.95], [1.95, 2.35, '#2f7dff', 0.3]] as const) {
      const ring = new THREE.Mesh(
        this.keep(flat(new THREE.RingGeometry(inner, outer, 48))),
        this.keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })),
      );
      ring.position.y = 0.012;
      this.portal.add(ring);
    }
    this.portal.position.set(0, 0.085, -3.4);
    this.portal.visible = false;
    this.root.add(this.portal);

    // Beach Pop: bright cyan hexes around each instrument.
    this.beachMat = this.keep(new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.9, depthWrite: false }));
    this.beachFill = this.keep(new THREE.MeshBasicMaterial({ color: '#1fb4ff', transparent: true, opacity: 0.3, depthWrite: false }));
    this.paintMat = this.keep(new THREE.MeshBasicMaterial({ color: '#f0268f', transparent: true, opacity: 0.42, depthWrite: false }));
    const turn = <T extends THREE.BufferGeometry>(g: T): T => {
      flat(g).rotateY(Math.PI / 6);
      return this.keep(g);
    };
    this.beachRing = turn(new THREE.RingGeometry(HEX_RADIUS * 0.82, HEX_RADIUS * 0.97, 6));
    this.beachDisc = turn(new THREE.CircleGeometry(HEX_RADIUS * 0.86, 6));
    this.root.add(this.beach);

    // Ionic Spark: a pink octagon stage with a lit star.
    const stage = canvas(512, 512, (g) => {
      const octagon = (r: number): void => {
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = Math.PI / 8 + (i * Math.PI) / 4;
          g.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
        }
        g.closePath();
      };
      octagon(240);
      const fill = g.createRadialGradient(256, 256, 30, 256, 256, 240);
      fill.addColorStop(0, 'rgba(255,110,210,0.85)');
      fill.addColorStop(1, 'rgba(170,40,190,0.7)');
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = '#ff9a3a';
      g.lineWidth = 14;
      g.stroke();
      octagon(205);
      g.strokeStyle = 'rgba(255,170,230,0.7)';
      g.lineWidth = 4;
      g.stroke();
      starPath(g, 256, 262, 120);
      g.fillStyle = 'rgba(255,170,90,0.28)';
      g.fill();
      g.shadowColor = '#ffb03a';
      g.shadowBlur = 24;
      g.strokeStyle = '#ffd23a';
      g.lineWidth = 17;
      g.stroke();
    });
    this.keep(stage);
    this.sparkMat = this.keep(new THREE.MeshBasicMaterial({ map: stage, transparent: true, depthWrite: false }));
    const stageGeo = this.keep(flat(new THREE.PlaneGeometry(4.6, 4.6)));
    for (const bank of BANKS) {
      const group = new THREE.Group();
      group.position.set(bank.x, 0, bank.z);
      const floor = new THREE.Mesh(stageGeo, this.sparkMat);
      floor.position.y = 0.4;
      group.add(floor);
      group.visible = false;
      this.root.add(group);
      this.sparks.push({ group, fans: [] });
    }

    // Fansign hex: a glowing star on the floor.
    const star = this.keep(canvas(256, 256, (g) => {
      g.shadowColor = '#ff7ac8';
      g.shadowBlur = 26;
      starPath(g, 128, 134, 100);
      g.fillStyle = 'rgba(255,120,205,0.55)';
      g.fill();
      g.strokeStyle = '#ffe27a';
      g.lineWidth = 11;
      g.stroke();
    }));
    this.fansign = new THREE.Mesh(
      this.keep(flat(new THREE.PlaneGeometry(HEX_RADIUS * 2, HEX_RADIUS * 2))),
      this.keep(new THREE.MeshBasicMaterial({ map: star, transparent: true, depthWrite: false })),
    );
    this.fansign.visible = false;
    this.root.add(this.fansign);

    // Pentakill's mosh pit: two orange and purple swirls turning against each other.
    for (const [main, second, size] of [['255,122,40', '255,200,90', 8.4], ['150,60,255', '230,90,255', 7]] as const) {
      const swirl = this.keep(canvas(512, 512, (g) => {
        g.lineCap = 'round';
        for (let arm = 0; arm < 16; arm++) {
          const from = (arm * Math.PI) / 8;
          const r = 178 + (arm % 4) * 15;
          for (let i = 0; i < 12; i++) {
            g.strokeStyle = `rgba(${arm % 3 ? main : second},${(0.75 * (i + 1)) / 12})`;
            g.lineWidth = 3 + i * 1.5;
            g.beginPath();
            g.arc(256, 256, r - i * 1.4, from + i * 0.07, from + (i + 1) * 0.07);
            g.stroke();
          }
        }
      }));
      const ring = new THREE.Mesh(
        this.keep(flat(new THREE.PlaneGeometry(size, size))),
        this.keep(new THREE.MeshBasicMaterial({ map: swirl, transparent: true, depthWrite: false })),
      );
      ring.position.y = 0.13 + this.moshRings.length * 0.03;
      this.mosh.add(ring);
      this.moshRings.push(ring);
    }
    this.mosh.visible = false;
    this.root.add(this.mosh);

    // Coins all over the floor.
    this.coins = this.keep(new THREE.InstancedMesh(
      this.keep(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14)),
      this.keep(new THREE.MeshStandardMaterial({ color: '#e8a818', emissive: '#6a3c00', emissiveIntensity: 0.35, metalness: 0.35, roughness: 0.55 })),
      420,
    ));
    const at = new THREE.Object3D();
    for (let i = 0; i < 420; i++) {
      // Golden-ratio spread: even cover without a visible grid.
      at.position.set(((i * 0.618034) % 1) * 13.6 - 6.8, 0.11 + (i % 5) * 0.025, ((i + 0.5) / 420) * 13 - 6.5);
      at.rotation.set(Math.sin(i * 7.1) * 0.45, i, Math.cos(i * 3.7) * 0.45);
      at.updateMatrix();
      this.coins.setMatrixAt(i, at.matrix);
    }
    this.coins.visible = false;
    this.root.add(this.coins);

    // The beast: a long winged shadow.
    const beastMap = this.keep(canvas(512, 256, (g) => {
      g.shadowColor = 'rgba(12,4,30,0.9)';
      g.shadowBlur = 18;
      g.fillStyle = g.strokeStyle = 'rgba(12,4,30,0.9)';
      g.lineCap = 'round';
      for (let i = 0; i < 60; i++) {
        const t = i / 59;
        g.lineWidth = 6 + Math.sin(Math.min(1, t * 1.25) * Math.PI) * 40;
        g.beginPath();
        g.moveTo(40 + t * 380, 128 + Math.sin(t * 7) * 34);
        g.lineTo(42 + t * 380, 128 + Math.sin(t * 7 + 0.1) * 34);
        g.stroke();
      }
      const y = 128 + Math.sin(7) * 34;
      g.beginPath();
      g.moveTo(405, y - 26); g.lineTo(492, y - 6); g.lineTo(462, y + 4); g.lineTo(490, y + 16); g.lineTo(405, y + 28);
      g.fill();
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(300, 128); g.lineTo(238, 128 + side * 118); g.lineTo(222, 128 + side * 70); g.lineTo(180, 128 + side * 96); g.lineTo(190, 128 + side * 48); g.lineTo(150, 128 + side * 58); g.lineTo(200, 128);
        g.fill();
      }
    }));
    this.beast = new THREE.Mesh(
      this.keep(flat(new THREE.PlaneGeometry(9, 4.5))),
      this.keep(new THREE.MeshBasicMaterial({ map: beastMap, transparent: true, depthWrite: false, opacity: 0.42 })),
    );
    this.beast.position.y = 0.12;
    this.beast.visible = false;
    this.root.add(this.beast);

    // HEARTSTEEL's open truck, navy with gold trim.
    const navy = this.keep(new THREE.MeshStandardMaterial({ color: '#1d2a5c', metalness: 0.45, roughness: 0.4 }));
    const gold = this.keep(new THREE.MeshStandardMaterial({ color: '#f0b440', metalness: 0.7, roughness: 0.3, emissive: '#6a4000', emissiveIntensity: 0.5 }));
    const dark = this.keep(new THREE.MeshStandardMaterial({ color: '#15151d', roughness: 0.8 }));
    const lamp = this.keep(new THREE.MeshBasicMaterial({ color: '#fff0b8' }));
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material): void => {
      const mesh = new THREE.Mesh(this.keep(new THREE.BoxGeometry(w, h, d)), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.truck.add(mesh);
    };
    box(3.4, 0.35, 2, -0.9, 0.8, 0, navy);
    for (const z of [-0.95, 0.95]) {
      box(3.4, 0.6, 0.12, -0.9, 1.25, z, navy);
      box(3.5, 0.1, 0.18, -0.9, 1.6, z, gold);
    }
    box(0.12, 0.6, 2, -2.6, 1.25, 0, navy);
    box(1.4, 1.5, 2, 1.55, 1.4, 0, navy);
    box(0.08, 0.6, 1.6, 2.27, 1.75, 0, dark);
    box(1.1, 0.75, 1.9, 2.75, 1, 0, navy);
    box(0.16, 0.5, 1.7, 3.35, 0.95, 0, gold);
    for (const z of [-0.7, 0.7]) box(0.12, 0.24, 0.3, 3.42, 1.25, z, lamp);
    const wheel = this.keep(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 18));
    for (const x of [-1.8, 2.4]) {
      for (const z of [-1, 1]) {
        const w = new THREE.Mesh(wheel, dark);
        w.rotation.x = Math.PI / 2;
        w.position.set(x, 0.55, z);
        this.truck.add(w);
      }
    }
    this.truck.visible = false;
    this.root.add(this.truck);

    // K/DA: a violet light frame standing round the board.
    this.frameLine = this.keep(new THREE.MeshBasicMaterial({ color: '#d870ff', transparent: true, depthWrite: false }));
    const fade = canvas(4, 64, (g) => {
      const up = g.createLinearGradient(0, 64, 0, 0);
      up.addColorStop(0, 'rgba(200,70,255,0.95)');
      up.addColorStop(1, 'rgba(150,40,230,0)');
      g.fillStyle = up;
      g.fillRect(0, 0, 4, 64);
    });
    this.keep(fade);
    this.frameWall = this.keep(new THREE.MeshBasicMaterial({ map: fade, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const vignette = canvas(256, 256, (g) => {
      const v = g.createRadialGradient(128, 128, 60, 128, 128, 176);
      v.addColorStop(0, 'rgba(40,12,64,0.1)');
      v.addColorStop(0.7, 'rgba(56,14,92,0.5)');
      v.addColorStop(1, 'rgba(110,24,170,0.85)');
      g.fillStyle = v;
      g.fillRect(0, 0, 256, 256);
    });
    this.keep(vignette);
    this.frameShade = this.keep(new THREE.MeshBasicMaterial({ map: vignette, transparent: true, depthWrite: false }));
    const shade = new THREE.Mesh(this.keep(flat(new THREE.PlaneGeometry(EDGE_X * 2, EDGE_Z * 2))), this.frameShade);
    shade.position.y = 0.06;
    this.frame.add(shade);
    const shardGeo = this.keep(new THREE.OctahedronGeometry(0.3));
    const shardMat = this.keep(new THREE.MeshBasicMaterial({ color: '#d85aff', transparent: true, opacity: 0.85, depthWrite: false }));
    for (const [x, z, length, spin] of [[0, -EDGE_Z, EDGE_X * 2, 0], [0, EDGE_Z, EDGE_X * 2, 0], [-EDGE_X, 0, EDGE_Z * 2, Math.PI / 2], [EDGE_X, 0, EDGE_Z * 2, Math.PI / 2]] as const) {
      const line = new THREE.Mesh(this.keep(new THREE.BoxGeometry(length, 0.07, 0.11)), this.frameLine);
      line.position.set(x, 0.13, z);
      line.rotation.y = spin;
      const wall = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(length, 1)), this.frameWall);
      wall.position.set(x, 0.12, z);
      wall.rotation.y = spin;
      wall.userData.wall = true;
      this.frame.add(line, wall);
      for (let i = 0; i < 7; i++) {
        const shard = new THREE.Mesh(shardGeo, shardMat);
        const along = -length / 2 + ((i + 0.5) * length) / 7;
        shard.position.set(x || along, 0.2, z || along);
        shard.scale.set(0.6, 1.6 + (i % 3) * 0.7, 0.6);
        this.frame.add(shard);
        this.shards.push(shard);
      }
    }
    this.frame.visible = false;
    this.root.add(this.frame);
  }

  private keep<T extends { dispose: () => void }>(o: T): T {
    this.owned.push(o);
    return o;
  }

  public setStage(s: BoardStage): void {
    this.countMesh.visible = !!s.count;
    if (s.count) {
      const key = `${s.count.fielded}/${s.count.cap}`;
      if (key !== this.countKey) {
        if (this.countKey) this.countFlash = 0.9;
        this.countKey = key;
        this.paintCount();
      }
    }

    const beachKey = [s.beach, s.paint].map((list) => list.map((h) => `${h.col},${h.row}`).join(' ')).join('|');
    if (beachKey !== this.beachKey) {
      this.beachKey = beachKey;
      this.beach.clear();
      for (const h of s.beach) {
        const p = hexToWorld(h.col, h.row);
        for (const [geo, mat, y] of [[this.beachDisc, this.beachFill, 0.078], [this.beachRing, this.beachMat, 0.088]] as const) {
          const m = new THREE.Mesh(geo, mat);
          m.position.set(p.x, y, p.z);
          this.beach.add(m);
        }
      }
      for (const h of s.paint) {
        const p = hexToWorld(h.col, h.row);
        const m = new THREE.Mesh(this.beachDisc, this.paintMat);
        m.position.set(p.x, 0.074, p.z);
        this.beach.add(m);
      }
    }

    BANKS.forEach((bank, i) => {
      const stage = this.sparks[i];
      stage.group.visible = s.spark[bank.side];
      while (stage.group.visible && stage.fans.length < 6) {
        const n = stage.fans.length;
        const fan = this.makeProp('prop_fans');
        fan.root.position.set((n % 2) * 1.1 - 0.55, 0.4, Math.floor(n / 2) * 1.2 - 1.2);
        fan.root.scale.setScalar(0.75);
        // They face the fight.
        fan.root.rotation.y = bank.side === 'player' ? Math.PI / 2 : -Math.PI / 2;
        stage.group.add(fan.root);
        stage.fans.push(fan);
      }
    });

    this.fansign.visible = !!s.fansign;
    if (s.fansign) {
      const p = hexToWorld(s.fansign.col, s.fansign.row);
      this.fansign.position.set(p.x, 0.1, p.z);
    }

    this.mosh.visible = !!s.mosh;
    if (s.mosh) {
      this.mosh.position.set(s.mosh.x, 0, s.mosh.z);
      while (this.moshers.length < 5) {
        const ghoul = this.makeProp('summon_pentakill_ghoul');
        ghoul.play('run');
        this.mosh.add(ghoul.root);
        this.moshers.push(ghoul);
      }
    }
    this.coins.visible = s.gold;
    this.beast.visible = s.beast;

    if (s.kda && this.frameAge < 0) this.frameAge = 0;
    else if (!s.kda) this.frameAge = -1;
  }

  /** The truck comes in from the left and runs across the enemy half. */
  public driveTruck(): void {
    this.truckAge = 0;
  }

  public openPortal(away: boolean): void {
    this.portal.position.z = away ? 3.4 : -3.4;
    this.portalAge = 0;
  }

  private paintCount(): void {
    const g = this.countCanvas.getContext('2d');
    if (!g) return;
    // Blue while there is room for more, dark once the team is full.
    const [fielded, cap] = this.countKey.split('/').map(Number);
    const lit = fielded < cap;
    g.clearRect(0, 0, 1024, 256);
    g.fillStyle = lit ? '#4aa8ff' : '#15120c';
    // Helmet mark, then the count.
    g.save();
    g.translate(60, 22);
    g.scale(10.5, 9.2);
    g.fill(new Path2D('M12 2C6.500 2 4 6 4 10.500c0 4 .8 7.500 3.500 11.500l2.700-1.500.4-8.200L7 10.400l.6-1.600L11 10v3l1 1 1-1v-3l3.400-1.200.6 1.600-3.600 1.900.4 8.200 2.700 1.500C19.200 18 20 14.500 20 10.500 20 6 17.500 2 12 2z'));
    g.restore();
    g.font = 'italic 600 215px "Noto Sans KR", "Segoe UI", sans-serif';
    g.textBaseline = 'middle';
    g.fillText(this.countKey, 325, 138, 680);
    this.countTexture.needsUpdate = true;
  }

  public update(dt: number): void {
    this.time += dt;
    if (this.countFlash > 0) {
      this.countFlash -= dt;
      if (this.countFlash <= 0) this.paintCount();
    }
    this.countMesh.material.opacity = this.countFlash > 0 ? 0.95 : 0.66;

    if (this.portalAge >= 0) {
      this.portalAge += dt;
      const left = 1.7 - this.portalAge;
      const s = Math.min(1, this.portalAge * 5, Math.max(0, left * 4));
      this.portal.visible = left > 0 && s > 0;
      this.portal.scale.set(Math.max(0.01, s), 1, Math.max(0.01, s));
      this.portalSwirl.rotation.y = this.portalAge * 3;
      if (left <= 0) this.portalAge = -1;
    } else this.portal.visible = false;

    if (this.beast.visible) {
      const a = this.time * 0.32;
      this.beast.position.x = Math.cos(a) * 3.6;
      this.beast.position.z = Math.sin(a) * 3.2;
      this.beast.rotation.y = -a - Math.PI / 2;
      this.beast.scale.z = 0.92 + Math.sin(this.time * 2.2) * 0.12;
    }

    this.beachMat.opacity = 0.78 + Math.sin(this.time * 2.4) * 0.16;
    this.sparkMat.opacity = 0.86 + Math.sin(this.time * 4) * 0.12;
    for (const { group, fans } of this.sparks) {
      if (!group.visible) continue;
      fans.forEach((fan, i) => {
        fan.mixer?.update(dt);
        fan.root.position.y = 0.4 + Math.abs(Math.sin(this.time * 5 + i * 0.8)) * 0.2;
      });
    }
    this.fansign.material.opacity = 0.75 + Math.sin(this.time * 3) * 0.25;
    if (this.mosh.visible) {
      // One beat a second.
      const beat = 1 - (this.time % 1);
      this.moshRings.forEach((ring, i) => {
        ring.rotation.y = this.time * (i ? 1.7 : -1.3);
        ring.scale.setScalar(1 + beat * beat * 0.1);
        ring.material.opacity = 0.55 + beat * 0.45;
      });
      this.moshers.forEach((g, i) => {
        const a = this.time * 1.5 + (i * Math.PI * 2) / this.moshers.length;
        g.root.position.set(Math.cos(a) * 3.1, 0.1 + Math.abs(Math.sin(this.time * 7 + i)) * 0.25, Math.sin(a) * 3.1);
        g.root.rotation.y = -a;
        g.mixer?.update(dt);
      });
    }
    if (this.truckAge >= 0) {
      this.truckAge += dt;
      // In at 1.1s, across the middle of the enemy half at 1.9s, gone by 2.7s.
      const way = (this.truckAge - 1.1) / 1.6;
      this.truck.visible = way > 0 && way < 1;
      this.truck.position.set(-13 + way * 26, 0.05 + Math.abs(Math.sin(this.truckAge * 17)) * 0.12, -3.3);
      this.truck.rotation.z = Math.sin(this.truckAge * 23) * 0.03;
      if (way >= 1) this.truckAge = -1;
    }

    // The frame shoots up with a violet flash two seconds into the fight, then settles to a glowing edge.
    if (this.frameAge >= 0) this.frameAge += dt;
    const t = this.frameAge - 1.7;
    this.frame.visible = t > 0;
    if (t > 0) {
      const flash = Math.max(0, 1 - t / 1.3);
      this.frameLine.opacity = Math.min(1, t * 6) * (0.85 + Math.sin(this.time * 5) * 0.12);
      this.frameWall.opacity = 0.7 + flash * 0.3;
      this.frameShade.opacity = Math.min(1, t * 6) * (0.88 + flash * 0.12);
      const height = 0.8 + Math.min(1, t * 6) * flash * 2.2;
      for (const child of this.frame.children) {
        if (!child.userData.wall) continue;
        child.scale.y = height;
        child.position.y = 0.12 + height / 2;
      }
      this.shards.forEach((s, i) => {
        s.visible = flash > 0;
        s.position.y = 0.2 + (1 - flash) * (1.6 + (i % 4) * 0.5);
        s.rotation.y = t * 3 + i;
      });
    }
  }

  public dispose(): void {
    this.root.removeFromParent();
    for (const o of this.owned) o.dispose();
  }
}
