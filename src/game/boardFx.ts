import * as THREE from 'three';
import { HEX_RADIUS, hexToWorld } from './rules';
import type { HexCoord } from './types';

/** What the floor of the board shows: the unit count while planning, and the stages some traits build on it. */
export interface BoardStage {
  /** Fielded units and the cap, painted on the far half while planning. */
  count: { fielded: number; cap: number } | null;
  /** Hexes a Beach Pop instrument reaches. */
  beach: HexCoord[];
  /** Middle of the Ionic Spark group; fans gather beside the board. */
  spark: { x: number; z: number } | null;
  /** K/DA's big songs frame the whole board in violet light. */
  kda: boolean;
}

const EDGE_X = 7.35;
const EDGE_Z = 7.0;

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
  private readonly beachRing: THREE.BufferGeometry;
  private readonly beachDisc: THREE.BufferGeometry;
  private beachKey = '';

  private readonly spark: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly fans = new THREE.Group();

  private readonly frame = new THREE.Group();
  private readonly frameLine: THREE.MeshBasicMaterial;
  private readonly frameWall: THREE.MeshBasicMaterial;
  private readonly frameShade: THREE.MeshBasicMaterial;
  private readonly shards: THREE.Mesh[] = [];
  private frameAge = -1;

  constructor(scene: THREE.Scene) {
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
    this.spark = new THREE.Mesh(
      this.keep(flat(new THREE.PlaneGeometry(5.6, 5.6))),
      this.keep(new THREE.MeshBasicMaterial({ map: stage, transparent: true, depthWrite: false })),
    );
    this.spark.position.y = 0.07;
    this.spark.visible = false;
    this.root.add(this.spark);

    // Their fans: small round heads waving light sticks on the left bank.
    const head = this.keep(new THREE.SphereGeometry(0.3, 14, 10));
    const stick = this.keep(new THREE.CapsuleGeometry(0.045, 0.4, 3, 6));
    const skins = ['#c9b2ac', '#d08fae', '#a88fc8'].map((c) => this.keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })));
    const bow = this.keep(new THREE.MeshBasicMaterial({ color: '#ff5f9a' }));
    const glow = this.keep(new THREE.MeshBasicMaterial({ color: '#ffd23a' }));
    for (let i = 0; i < 9; i++) {
      const fan = new THREE.Group();
      const body = new THREE.Mesh(head, skins[i % skins.length]);
      const ribbon = new THREE.Mesh(head, bow);
      ribbon.scale.setScalar(0.32);
      ribbon.position.set(0.1, 0.3, 0);
      const light = new THREE.Mesh(stick, glow);
      light.position.set(0.32, 0.3, 0);
      fan.add(body, ribbon, light);
      fan.position.set(-9.1 - (i % 3) * 0.75, 0.6, -3.4 + Math.floor(i / 3) * 0.95 + (i % 3) * 0.3);
      this.fans.add(fan);
    }
    this.fans.visible = false;
    this.root.add(this.fans);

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

    const beachKey = s.beach.map((h) => `${h.col},${h.row}`).join(' ');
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
    }

    this.spark.visible = this.fans.visible = !!s.spark;
    if (s.spark) this.spark.position.set(s.spark.x, 0.07, s.spark.z);

    if (s.kda && this.frameAge < 0) this.frameAge = 0;
    else if (!s.kda) this.frameAge = -1;
  }

  public openPortal(): void {
    this.portalAge = 0;
  }

  private paintCount(): void {
    const g = this.countCanvas.getContext('2d');
    if (!g) return;
    const lit = this.countFlash > 0;
    g.clearRect(0, 0, 1024, 256);
    g.fillStyle = lit ? '#4aa8ff' : '#15120c';
    // Crown mark, then the count.
    g.beginPath();
    for (const [x, y] of [[90, 72], [140, 112], [185, 52], [230, 112], [280, 72], [262, 204], [214, 204], [205, 158], [165, 158], [156, 204], [108, 204]]) g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.font = '900 210px "Arial Black", Arial, sans-serif';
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
    this.countMesh.material.opacity = this.countFlash > 0 ? 0.95 : 0.62;

    if (this.portalAge >= 0) {
      this.portalAge += dt;
      const left = 1.7 - this.portalAge;
      const s = Math.min(1, this.portalAge * 5, Math.max(0, left * 4));
      this.portal.visible = left > 0 && s > 0;
      this.portal.scale.set(Math.max(0.01, s), 1, Math.max(0.01, s));
      this.portalSwirl.rotation.y = this.portalAge * 3;
      if (left <= 0) this.portalAge = -1;
    } else this.portal.visible = false;

    this.beachMat.opacity = 0.78 + Math.sin(this.time * 2.4) * 0.16;
    if (this.spark.visible) {
      this.spark.material.opacity = 0.86 + Math.sin(this.time * 4) * 0.12;
      this.fans.children.forEach((fan, i) => {
        fan.position.y = 0.6 + Math.abs(Math.sin(this.time * 5 + i * 0.8)) * 0.26;
        fan.rotation.z = Math.sin(this.time * 5 + i * 0.8) * 0.16;
      });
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
