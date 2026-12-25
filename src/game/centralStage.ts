import * as THREE from 'three';
import { applyTacticianCustomization, buildTacticianRig, type ChampionRig } from './championModels';
import { carouselReleaseDelay } from './data';
import { PENGU_SKIN_PRESETS } from './penguCustomization';

/** The shared stage stands far away from the arena, so neither is drawn while the other is watched. */
export const STAGE_X = 300;
const PAD_RADIUS = 9.6;
const PLATE_COLORS = ['#a23df0', '#e6c12e', '#f08a24', '#4ed06a', '#3f63f0', '#e83fd0', '#33c6d8', '#f0566a'];

export interface StagePlayer {
  id: string;
  name: string;
  hp: number;
  level: number;
  isHuman: boolean;
}

/** Whoever holds a champion on the stage: it is fetched first, then follows its owner home. */
export interface StageGuest extends StagePlayer {
  rig: THREE.Object3D;
  home: THREE.Vector3;
  plate: HTMLDivElement | null;
  prey: THREE.Object3D | null;
}

const flat = (color: string, opacity = 1, additive = false) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1 || additive,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: opacity >= 1 && !additive,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Warm brushed floor with swirls, and a pastel oil-paint disc in the middle. */
function floorTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, (g) => {
    g.translate(512, 512);
    const base = g.createRadialGradient(0, 0, 60, 0, 0, 512);
    base.addColorStop(0, '#c9a56c');
    base.addColorStop(0.7, '#b98749');
    base.addColorStop(1, '#8b6236');
    g.fillStyle = base;
    g.beginPath();
    g.arc(0, 0, 512, 0, Math.PI * 2);
    g.fill();
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      const r = 200 + rnd() * 305;
      const a = rnd() * Math.PI * 2;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(236,196,130,0.16)' : 'rgba(92,58,30,0.15)';
      g.lineWidth = 2 + rnd() * 9;
      g.beginPath();
      g.arc(0, 0, r, a, a + 0.3 + rnd() * 1.1);
      g.stroke();
    }
    g.save();
    g.beginPath();
    g.arc(0, 0, 235, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#cfc6a4';
    g.fillRect(-240, -240, 480, 480);
    const paints = ['#d9a6b4', '#a9c79a', '#e6dc9c', '#b7a6cf', '#e9e0cc', '#9fc4bb'];
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 215;
      g.globalAlpha = 0.3;
      g.fillStyle = paints[i % paints.length];
      g.beginPath();
      g.ellipse(Math.cos(a) * r, Math.sin(a) * r, 26 + rnd() * 60, 10 + rnd() * 24, a + 1.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(96,62,30,0.5)';
    g.lineWidth = 5;
    for (const r of [238, 400, 506]) {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

/** Chequered light wall with music marks. */
function wallTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 256, (g) => {
    const marks = ['♪', '♥', '★', '♫', '✦', '♬'];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 44px sans-serif';
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 4; y++) {
        const light = (x + y) % 2 === 0;
        g.fillStyle = light ? '#efe2c4' : y > 1 ? '#c58a22' : '#a94fc4';
        g.fillRect(x * 64, y * 64, 64, 64);
        g.fillStyle = light ? '#b06fd0' : '#fff3d6';
        g.fillText(marks[(x * 5 + y * 3) % marks.length], x * 64 + 32, y * 64 + 34);
      }
    }
  });
}

export class CentralStage {
  public readonly group = new THREE.Group();
  public readonly homeOfHuman = new THREE.Vector3(STAGE_X, 0, PAD_RADIUS);
  public guests: StageGuest[] = [];
  private key = '';
  private beams: THREE.Mesh[] = [];
  private crowd: THREE.Object3D[] = [];
  private pads: THREE.Mesh[] = [];
  /** Bright arcs that close while their player waits to be let go. */
  private arcs: THREE.Mesh[] = [];
  private clock = 0;
  private order: string[] = [];
  private drafting = false;
  private presenter: { id: string; root: THREE.Object3D; rig: ChampionRig; greeted: number } | null = null;

  constructor(
    private readonly shadow: THREE.Texture,
    private readonly overlay: HTMLElement,
  ) {
    this.group.position.x = STAGE_X;
    this.group.visible = false;
    this.build();
  }

  private build(): void {
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.group.add(m);
      return m;
    };
    const night = flat('#1a1440');
    night.fog = false;
    add(new THREE.SphereGeometry(95, 24, 16), night);
    const pit = add(new THREE.CircleGeometry(60, 40), flat('#231850'), 0, -3.4, 0);
    pit.rotation.x = -Math.PI / 2;

    // Magenta skirt, bronze deck, painted floor.
    const deckMat = new THREE.MeshStandardMaterial({ color: '#6b4d36', roughness: 0.6, metalness: 0.35 });
    add(new THREE.CylinderGeometry(13.6, 13.2, 0.5, 16), new THREE.MeshStandardMaterial({ color: '#d44fd6', emissive: '#b02fc0', emissiveIntensity: 0.65 }), 0, -0.75, 0);
    add(new THREE.CylinderGeometry(13.1, 13.4, 0.55, 16), deckMat, 0, -0.32, 0);
    const floor = add(new THREE.CircleGeometry(7.4, 64), new THREE.MeshStandardMaterial({ map: floorTexture(), color: '#a39a94', roughness: 0.55, metalness: 0.1 }), 0, 0.02, 0);
    floor.rotation.x = -Math.PI / 2;

    // Eight petal panels with a glowing grille: everyone waits on one.
    const petal = new THREE.Shape();
    petal.moveTo(-1.5, -2.5);
    petal.lineTo(1.5, -2.5);
    petal.lineTo(2.9, -0.4);
    petal.lineTo(2.5, 2.1);
    petal.lineTo(0, 2.9);
    petal.lineTo(-2.5, 2.1);
    petal.lineTo(-2.9, -0.4);
    petal.closePath();
    const petalGeo = new THREE.ShapeGeometry(petal);
    const plateMat = new THREE.MeshStandardMaterial({ color: '#7d5a38', roughness: 0.55, metalness: 0.4 });
    const trimMat = flat('#b98a35');
    const grilleMat = flat('#4b3a78');
    const chips = ['#a6e22e', '#f2b56b', '#f0608a'].map((c) => flat(c));
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + (i / 8) * Math.PI * 2;
      const holder = new THREE.Group();
      holder.position.set(Math.cos(a) * (PAD_RADIUS + 0.4), 0, Math.sin(a) * (PAD_RADIUS + 0.4));
      holder.rotation.y = Math.PI / 2 - a;
      const lay = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, x = 0, z = 0, s = 1) => {
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = Math.PI / 2;
        m.position.set(x, y, z);
        m.scale.setScalar(s);
        holder.add(m);
        return m;
      };
      const back = plateMat.clone();
      back.side = THREE.DoubleSide;
      lay(petalGeo, trimMat, 0.0, 0, 0, 1.04);
      lay(petalGeo, back, 0.03);
      for (let s = -2; s <= 2; s++) lay(new THREE.PlaneGeometry(0.42, 2.7 - Math.abs(s) * 0.45), grilleMat, 0.05, s * 0.62, 0.2);
      for (let s = 0; s < 3; s++) lay(new THREE.PlaneGeometry(0.42, 0.42), chips[s], 0.06, 2.75 + s * 0.06, -1.9 + s * 0.5);
      const pad = lay(new THREE.RingGeometry(1.75, 1.95, 48), flat(i === 0 ? '#ffdf7a' : '#3f7bff', 0.9, true), 0.09, 0, -0.4);
      this.pads.push(pad);
      const arc = lay(new THREE.RingGeometry(1.78, 2.06, 64), flat('#58d0ff', 1, true), 0.1, 0, -0.4);
      arc.visible = false;
      this.arcs.push(arc);
      this.group.add(holder);
    }

    // Light wall behind, orange jets around the rim.
    const wallTex = wallTexture();
    for (const [from, len] of [[Math.PI * 1.08, 0.85], [Math.PI * 1.63, 0.85]] as const) {
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(20, 18, 5.5, 32, 1, true, Math.PI / 2 - from - len, len),
        new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.DoubleSide, color: '#d9c9e6' }),
      );
      wall.position.y = 2;
      this.group.add(wall);
    }
    const jetGeo = new THREE.CylinderGeometry(0.34, 0.07, 6.5, 8, 1, true);
    jetGeo.translate(0, 3.25, 0);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
      for (let j = -1; j <= 1; j++) {
        const b = a + j * 0.075;
        const r = 14.9 + (j === 0 ? 0.6 : 0);
        const lamp = add(new THREE.CylinderGeometry(0.55, 0.65, 0.4, 12), flat('#3a2560'), Math.cos(b) * r, -1.2, Math.sin(b) * r);
        const bulb = add(new THREE.CircleGeometry(0.36, 16), flat('#ffb03a'), lamp.position.x, -0.98, lamp.position.z);
        bulb.rotation.x = -Math.PI / 2;
        const jet = add(jetGeo, flat('#ff6a1c', 0.42, true), lamp.position.x, -1, lamp.position.z);
        jet.rotation.z = -Math.cos(b) * 0.16 + j * 0.05;
        jet.rotation.x = Math.sin(b) * 0.16;
        this.beams.push(jet);
      }
    }

    // The front rows: dark heads and light sticks.
    const dark = flat('#0b0920');
    for (let i = 0; i < 12; i++) {
      const x = -16.5 + i * 3;
      const head = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1.05 + (i % 3) * 0.2, 14, 10), dark);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 2.6, 12), dark);
      body.position.y = -1.9;
      head.add(ball, body);
      if (i % 2 === 0) {
        const stick = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.5, 4, 8), flat(['#ff5fc8', '#c8ff4a', '#fff2a0'][(i / 2) % 3]));
        stick.position.set(1.3, 1.2, 0);
        stick.rotation.z = -0.35;
        head.add(stick);
      }
      head.position.set(x, -1.4 - Math.abs(x) * 0.02, 18.4 - Math.abs(x) * 0.12);
      this.group.add(head);
      this.crowd.push(head);
    }
  }

  /** Seats everyone around the stage; the human's own Tactician is the scene's. */
  public seat(players: StagePlayer[], own: THREE.Object3D): void {
    const key = players.map((p) => p.id).join('|');
    if (key === this.key) {
      for (const g of this.guests) {
        const p = players.find((x) => x.id === g.id)!;
        g.hp = p.hp;
        g.level = p.level;
        this.writePlate(g);
      }
      return;
    }
    this.clearGuests();
    this.key = key;
    const others = players.filter((p) => !p.isHuman);
    const homeAt = (i: number) => {
      const a = Math.PI / 2 + (i / 8) * Math.PI * 2;
      return new THREE.Vector3(STAGE_X + Math.cos(a) * PAD_RADIUS, 0, Math.sin(a) * PAD_RADIUS);
    };
    this.guests = players.map((p) => {
      if (p.isHuman) return { ...p, rig: own, home: this.homeOfHuman, plate: null, prey: null };
      const n = others.indexOf(p) + 1;
      const rig = buildTacticianRig(this.shadow);
      applyTacticianCustomization(rig, { skin: PENGU_SKIN_PRESETS[n % PENGU_SKIN_PRESETS.length].id, star: 1, aura: 'none', accessory: n === 3 ? 'crown' : n === 6 ? 'halo' : 'none' });
      const home = homeAt(n);
      rig.position.copy(home).x -= STAGE_X;
      rig.rotation.y = Math.atan2(-rig.position.x, -rig.position.z);
      this.group.add(rig);
      const plate = document.createElement('div');
      plate.className = 'tact-plate guest-plate';
      plate.innerHTML = '<div class="tact-name"></div><div class="tact-row"><b></b><i><div></div></i></div>';
      (plate.querySelector('i > div') as HTMLElement).style.background = PLATE_COLORS[(n - 1) % PLATE_COLORS.length];
      this.overlay.appendChild(plate);
      const guest: StageGuest = { ...p, rig, home, plate, prey: null };
      this.writePlate(guest);
      return guest;
    });
  }

  private writePlate(g: StageGuest): void {
    if (!g.plate) return;
    g.plate.querySelector('.tact-name')!.textContent = g.name;
    g.plate.querySelector('b')!.textContent = String(g.level);
    (g.plate.querySelector('i > div') as HTMLElement).style.width = `${Math.max(0, Math.min(100, g.hp))}%`;
  }

  /** `order` lists the players in the order the draft lets them go. */
  public draft(order: string[]): void {
    this.order = order;
  }

  /** Everyone back on their panels, nobody holding anything. */
  public reset(drafting: boolean): void {
    this.clock = 0;
    this.drafting = drafting;
    for (const g of this.guests) {
      g.prey = null;
      if (g.plate) g.rig.position.set(g.home.x - STAGE_X, 0, g.home.z);
    }
  }

  /** The large figure that opens the show in 1-1. */
  public present(id: string | null, build: (id: string) => ChampionRig): void {
    if (this.presenter?.id === id) return;
    if (this.presenter) this.group.remove(this.presenter.root);
    this.presenter = null;
    if (!id) return;
    const root = new THREE.Group();
    const rig = build(id);
    root.add(rig.root);
    root.scale.setScalar(2.1);
    this.group.add(root);
    this.presenter = { id, root, rig, greeted: 0 };
  }

  public show(visible: boolean): void {
    this.group.visible = visible;
    if (!visible) for (const g of this.guests) if (g.plate) g.plate.style.display = 'none';
  }

  public update(dt: number, elapsed: number): void {
    if (!this.group.visible) return;
    const host = this.presenter;
    if (host?.rig.mixer) {
      host.rig.mixer.update(dt);
      // Shows off a skill shortly after appearing, then again now and then.
      const at = Math.floor((host.greeted + 7) / 9);
      host.greeted += dt;
      if (Math.floor((host.greeted + 7) / 9) > at && host.rig.actions?.cast) host.rig.playAction('cast', 0.15);
      else if (host.rig.activeAction !== 'cast' || !host.rig.actions?.cast?.isRunning()) host.rig.playAction('idle', 0.25);
    }
    this.beams.forEach((b, i) => {
      b.scale.set(1, 0.75 + 0.3 * Math.sin(elapsed * 5 + i * 1.7), 1);
      (b.material as THREE.MeshBasicMaterial).opacity = 0.34 + 0.14 * Math.sin(elapsed * 7 + i);
    });
    this.crowd.forEach((c, i) => {
      c.position.y = -1.4 + Math.abs(Math.sin(elapsed * 3.4 + i * 0.9)) * 0.28;
      c.rotation.z = Math.sin(elapsed * 3.4 + i) * 0.06;
    });
    this.clock += dt;
    let other = 0;
    for (const g of this.guests) {
      const pad = g.isHuman ? 0 : ++other;
      const arc = this.arcs[pad];
      const wait = carouselReleaseDelay(this.order.indexOf(g.id));
      const done = !this.drafting || wait <= 0 || this.clock >= wait;
      if (arc) {
        arc.visible = !done;
        if (!done) (arc.geometry as THREE.BufferGeometry).setDrawRange(0, Math.floor((this.clock / wait) * 64) * 6);
      }
      if (this.pads[pad]) this.pads[pad].visible = this.drafting ? !done : g.isHuman;
    }
    for (const g of this.guests) {
      if (!g.plate) continue;
      // The champion first, then home with it.
      const goal = g.prey ?? { position: g.home };
      const dx = goal.position.x - STAGE_X - g.rig.position.x;
      const dz = goal.position.z - g.rig.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.12) {
        const step = Math.min(dist, dt * 9);
        g.rig.position.x += (dx / dist) * step;
        g.rig.position.z += (dz / dist) * step;
        g.rig.rotation.y = Math.atan2(dx, dz);
        g.rig.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.28;
      } else {
        g.rig.position.y = Math.sin(elapsed * 3 + g.home.x) * 0.05;
      }
    }
  }

  public layout(camera: THREE.Camera, w: number, h: number): void {
    if (!this.group.visible) return;
    const v = new THREE.Vector3();
    for (const g of this.guests) {
      if (!g.plate) continue;
      v.set(g.rig.position.x + STAGE_X, 1.9, g.rig.position.z).project(camera);
      g.plate.style.display = v.z < 1 ? 'block' : 'none';
      g.plate.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
      g.plate.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
    }
  }

  private clearGuests(): void {
    for (const g of this.guests) {
      if (!g.plate) continue;
      this.group.remove(g.rig);
      g.plate.remove();
    }
    this.guests = [];
    this.key = '';
  }

  public dispose(): void {
    this.clearGuests();
  }
}
