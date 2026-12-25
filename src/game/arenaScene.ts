import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CHAMPIONS, DEFAULT_CHAMPION_ID, ITEMS } from './data';
import { audio } from './audio';
import {
  BENCH_SIZE,
  BOARD_COLS,
  BOARD_ROWS,
  HEX_RADIUS,
  benchIndexToWorld,
  hexToWorld,
  MANAGER_HEXES,
  isPlayerHex,
} from './rules';
import {
  applyTacticianCustomization,
  buildChampionRig,
  buildTacticianRig,
  ChampionRig,
  getChampionBaseScale,
} from './championModels';
import type { CastVariant } from './castTimings';
import { SkillFx } from './skillFx';
import { BoardFx, buildInstrument } from './boardFx';
import type { BoardStage } from './boardFx';
import {
  DEFAULT_PENGU_CUSTOMIZATION,
  getPenguStarScale,
  PenguCustomization,
} from './penguCustomization';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  CameraPreset,
  CarouselOffer,
  CombatUnitSnapshot,
  ItemId,
  LootOrb,
  OwnedUnit,
  RoundPhase,
  SpellKind,
} from './types';

export interface SceneCallbacks {
  onSelectUnit: (uid: string | null) => void;
  onHoverUnit?: (uid: string | null) => void;
  onMoveUnit: (uid: string, dest: { location: 'board'; col: number; row: number } | { location: 'bench'; benchIndex: number }) => void;
  onSellUnit?: (uid: string) => void;
  onDragStateChange?: (uid: string | null, overSellZone: boolean) => void;
  onPickupOrb: (orbId: string) => void;
  onCarouselTarget: (offerId: string) => void;
  onPickCarousel: (offerId: string) => void;
  onEquipOnUnit: (uid: string) => void;
}

export interface CombatEventVfx {
  kind: 'attack' | 'spell' | 'hit' | 'heal' | 'merge' | 'quest' | 'death' | 'number';
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  color: string;
  text?: string;
  isCrit?: boolean;
  isRanged?: boolean;
  spellKind?: NonNullable<import('./types').ChampionDef['spellKind']>;
  /** Set for a champion's own skill: selects its bespoke effect (see skillFx.ts). */
  champId?: string;
  /** Which stage of the skill this is, when it has several looks. */
  part?: string;
  /** Position of this hit inside a multi-hit skill. */
  hit?: number;
  hits?: number;
  /** Lifetime and size of effects that stay on the board. */
  seconds?: number;
  radius?: number;
  /** Seconds until a thrown projectile arrives; its damage lands then. */
  flight?: number;
}

// ---- TFT-style GLSL shaders ----
// Shared vertex stage: passes object-space position for animated patterns and world-space
// normal/view direction for fresnel rim lighting.
const HP_PER_NOTCH = 300;

const FRESNEL_VERTEX = `
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewDir;
void main() {
  vLocal = position;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

// TFT-style hex-pattern shield bubble: fresnel rim + flowing hexagonal energy cells.
/** Training bots are a straw-and-wood practice dummy instead of a champion. */
function dressAsTrainingDummy(rig: { root: THREE.Group; body: THREE.Group }): void {
  rig.body.visible = false;
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.9 });
  const straw = new THREE.MeshStandardMaterial({ color: '#d9b45b', roughness: 1 });
  const paint = new THREE.MeshStandardMaterial({ color: '#c9402f', roughness: 0.8 });
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z = 0, rz = 0, rx = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, y, z);
    mesh.rotation.set(rx, 0, rz);
    mesh.castShadow = true;
    rig.root.add(mesh);
  };
  part(new THREE.CylinderGeometry(0.34, 0.42, 0.14, 10), wood, 0.07);
  part(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 8), wood, 0.44);
  part(new THREE.CylinderGeometry(0.3, 0.26, 0.62, 12), straw, 0.98);
  part(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 8), wood, 1.12, 0, Math.PI / 2);
  part(new THREE.SphereGeometry(0.22, 14, 10), straw, 1.52);
  part(new THREE.TorusGeometry(0.15, 0.03, 8, 20), paint, 1.0, 0.3);
  part(new THREE.CircleGeometry(0.06, 16), paint, 1.0, 0.31);
}

const HEX_SHIELD_FRAGMENT = `
uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uFill;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewDir;
float hexDist(vec2 p) {
  p = abs(p);
  return max(p.x, dot(p, normalize(vec2(1.0, 1.7320508))));
}
float hexEdge(vec2 uv) {
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  float d = hexDist(gv);
  return smoothstep(0.405, 0.468, d);
}
void main() {
  float ndv = clamp(abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.0);
  vec2 hp = vec2(atan(vLocal.x, vLocal.z) * 2.4, vLocal.y * 4.6);
  float edges = hexEdge(hp);
  float flow = 0.5 + 0.5 * sin(vLocal.y * 6.0 - uTime * 3.0 + hp.x * 1.6);
  float glow = fres * 0.82 + edges * (0.08 + flow * 0.12) + 0.025;
  vec3 col = mix(uColor, vec3(1.0), clamp(fres * 0.5 + edges * 0.35, 0.0, 1.0));
  gl_FragColor = vec4(col * (0.72 + glow * 0.45), clamp(glow * uOpacity + uFill * (0.55 + fres), 0.0, 1.0));
}
`;

// Loot orb aura: fresnel shell with swirling energy bands and prismatic sparkle.
const ORB_AURA_FRAGMENT = `
uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewDir;
void main() {
  float ndv = clamp(abs(dot(normalize(vNormalW), normalize(vViewDir))), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 1.7);
  float ang = atan(vLocal.x, vLocal.z);
  float swirl = 0.5 + 0.5 * sin(vLocal.y * 7.5 + ang * 3.0 + uTime * 2.6);
  float spark = pow(0.5 + 0.5 * sin(ang * 5.0 - uTime * 1.9 + vLocal.y * 4.0), 4.0);
  float glow = fres * 0.85 + swirl * 0.22 + spark * 0.35 + 0.08;
  vec3 col = mix(uColor, vec3(1.0), clamp(fres * 0.5 + spark * 0.5 + swirl * 0.15, 0.0, 1.0));
  gl_FragColor = vec4(col * (0.7 + glow * 0.6), clamp(glow * uOpacity, 0.0, 1.0));
}
`;

// Hex tile highlight: rotating energy rays and a sweeping inner pulse (hover cyan / selected gold).
const HEX_HIGHLIGHT_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const HEX_HIGHLIGHT_FRAGMENT = `
uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec2 c = vUv - 0.5;
  float r = length(c) * 2.0;
  float ang = atan(c.y, c.x);
  float band = smoothstep(0.15, 0.55, r) * smoothstep(1.0, 0.78, r);
  float rays = 0.62 + 0.38 * sin(ang * 6.0 + uTime * 2.2);
  float sweep = 0.5 + 0.5 * sin(ang * 2.0 - uTime * 3.4);
  float pulse = 0.88 + 0.12 * sin(uTime * 4.2);
  float a = band * (0.4 + 0.6 * sweep * rays) * uOpacity * pulse;
  vec3 col = mix(uColor, vec3(1.0), sweep * 0.35);
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
}
`;

interface UnitVisualEntry {
  hidden?: boolean;
  giant?: boolean;
  lift?: number;
  sizeMul?: number;
  lying?: boolean;
  launchT?: number;
  heroRing?: THREE.Mesh;
  uid: string;
  champId: string;
  star: 1 | 2 | 3 | 4;
  team: 'player' | 'enemy';
  location: 'board' | 'bench';
  rig: ChampionRig;
  targetX: number;
  targetZ: number;
  targetFacing: number;
  attackTimer: number;
  castTimer: number;
  castDuration: number;
  castKind: SpellKind;
  castArc: number;
  /** The cast is driven by the real clip chain rather than the generic single-clip fallback. */
  castFromClips?: boolean;
  /** Skill dash in progress: a straight, constant-speed move instead of the usual smoothing. */
  dash?: { fromX: number; fromZ: number; toX: number; toZ: number; t: number; duration: number };
  prevX: number;
  prevZ: number;
  walkPhase: number;
  flashTimer: number;
  flashApplied?: boolean;
  alive: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  domBar?: HTMLDivElement;
  domItemRow?: HTMLDivElement;
  domItemSignature?: string;
  domHpFill?: HTMLDivElement;
  domHpTicks?: HTMLDivElement;
  domTickHp?: number;
  domShieldFill?: HTMLDivElement;
  domManaFill?: HTMLDivElement;
  domHpPct?: number;
  domShieldPct?: number;
  domManaPct?: number;
  domLastLeft?: string;
  domLastTop?: string;
  domStars?: HTMLDivElement;
  itemGlow?: THREE.Mesh;
  itemGlowActive?: boolean;
  savedRingEmissive?: number;
  savedRingIntensity?: number;
  starPulse?: number;
  spawnPulse?: number;
  shieldMesh?: THREE.Mesh;
  shieldMat?: THREE.ShaderMaterial;
}

interface SuckAnim {
  obj: THREE.Object3D;
  swirl?: THREE.Mesh;
  t: number;
  duration: number;
  from: THREE.Vector3;
  toX: number;
  toZ: number;
  toY: number;
  followTactician: boolean;
  spiral: number;
  arc: number;
  spin: number;
  startScale: number;
  endScale: number;
  color: string;
  onDone?: () => void;
}

interface ProjectileEntry {
  mesh: THREE.Mesh;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  t: number;
  speed: number;
  arc: number;
  active: boolean;
}

interface RingVfx {
  mesh: THREE.Mesh;
  t: number;
  maxScale: number;
  active: boolean;
}

interface ParticleState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

export class TftArenaScene {
  private container: HTMLDivElement;
  private hudOverlayEl: HTMLDivElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private isSoftwareGl: boolean;
  private readonly isTouchDevice: boolean;
  private readonly maxPixelRatio: number;
  private activePointerId: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private trauma = 0;

  private hexMeshes: Array<{ mesh: THREE.Mesh; col: number; row: number }> = [];
  private hexMatPlayer: THREE.MeshBasicMaterial | null = null;
  private hexMatEnemy: THREE.MeshBasicMaterial | null = null;
  private playerHexMeshesCache: THREE.Mesh[] | null = null;
  private playerBenchMeshesCache: THREE.Mesh[] | null = null;
  private benchMeshes: Array<{ mesh: THREE.Mesh; index: number; side: 'player' | 'enemy' }> = [];
  private overlayW = 0;
  private overlayH = 0;
  private hoverHexMesh: THREE.Mesh;
  private selectedHexMesh: THREE.Mesh;
  private dirLight: THREE.DirectionalLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private carouselGroup: THREE.Group;
  private carouselSwirl: THREE.Group | null = null;
  private carouselUnits: Array<{ offerId: string; rig: ChampionRig; itemMesh: THREE.Object3D; angle: number }> = [];
  private carouselActive = false;
  private carouselRunTargetId: string | null = null;
  private opponentTactician: THREE.Group | null = null;
  private tacticianEmote: 'victory' | 'defeat' | null = null;
  private tacticianEmoteTimer = 0;

  private tactician: THREE.Group;
  private tacticianConfig: PenguCustomization = { ...DEFAULT_PENGU_CUSTOMIZATION };
  private tacticianBaseScale = 1;
  private tacticianTarget = new THREE.Vector3(-7.7, 0, 2.9);
  private tacticianPhase = 0;
  private tacticianDomBar: HTMLDivElement;
  private tacticianNameEl: HTMLDivElement;
  private tacticianHpFill: HTMLDivElement;
  private tacticianName = '전략가';
  private tacticianHp = 100;

  private unitVisuals = new Map<string, UnitVisualEntry>();
  private suckAnims: SuckAnim[] = [];
  private orbVisuals = new Map<string, { group: THREE.Group; rarity: LootOrb['rarity']; mat: THREE.MeshStandardMaterial; ringMat: THREE.MeshBasicMaterial; auraMat: THREE.ShaderMaterial }>();
  private interestOrbsPlayer: THREE.Mesh[] = [];
  private interestLitCount = 0;
  private scuttleGroup: THREE.Group | null = null;
  private orbCollectedGuard = new Set<string>();
  private carouselItemTexCache = new Map<string, THREE.Texture>();
  private dragUid: string | null = null;
  private dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
  private selectedUid: string | null = null;
  private itemDragHoverUid: string | null = null;
  private itemHoverRing: THREE.Mesh;
  private hasSelectedItem = false;
  private currentPhase: RoundPhase = 'carousel';
  private isTitleScreen = true;
  private cameraPreset: CameraPreset = 'iso';

  // Pooled projectiles, shockwave rings, and instanced particles (zero GC in loop)
  private skillFx!: SkillFx;
  private boardFx!: BoardFx;
  private projectiles: ProjectileEntry[] = [];
  private ringVfxPool: RingVfx[] = [];
  private pillarVfxPool: Array<{ mesh: THREE.Mesh; t: number; maxRadius: number; height: number; active: boolean }> = [];
  private slashVfxPool: Array<{ mesh: THREE.Mesh; t: number; startAngle: number; active: boolean }> = [];
  private flareVfxPool: Array<{ sprite: THREE.Sprite; t: number; maxScale: number; active: boolean }> = [];
  private zonePool: Array<{ mesh: THREE.Mesh; ring: THREE.Mesh; t: number; active: boolean }> = [];
  private flameMeshes: Array<{ mesh: THREE.Object3D; baseY: number; baseScale: number; phase: number }> = [];
  private stageBars: Array<{ mesh: THREE.Mesh; height: number; phase: number }> = [];
  private stageBeams: Array<{ mesh: THREE.Mesh; phase: number; tilt: number }> = [];
  private torchLights: Array<{ light: THREE.PointLight; phase: number; base: number }> = [];
  private pondMat: THREE.MeshStandardMaterial | null = null;
  private hidden = false;
  private currentPixelRatio = 1;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleState[] = [];
  private particleCursor = 0;
  private readonly MAX_PARTICLES = 320;

  // Reusable scratch objects
  private readonly _raycaster = new THREE.Raycaster();
  private readonly _pointer = new THREE.Vector2();
  private readonly _vec3 = new THREE.Vector3();
  private readonly _camPos = new THREE.Vector3();
  private readonly _camLook = new THREE.Vector3();
  private readonly _dummy = new THREE.Object3D();
  private readonly _hitPoint = new THREE.Vector3();
  private readonly _color = new THREE.Color();

  private resizeObserver: ResizeObserver;
  private onContextLost: (e: Event) => void;
  private onContextRestored: () => void;
  private onContextMenu: (e: Event) => void;
  private onVisibilityChange: () => void;

  // Event callback for sim tick in App
  private onTickCallback: (dt: number) => void;

  constructor(
    container: HTMLDivElement,
    hudOverlayEl: HTMLDivElement,
    callbacks: SceneCallbacks,
    onTick: (dt: number) => void,
  ) {
    this.container = container;
    this.hudOverlayEl = hudOverlayEl;
    this.callbacks = callbacks;
    this.onTickCallback = onTick;
    this.overlayW = hudOverlayEl.clientWidth || window.innerWidth;
    this.overlayH = hudOverlayEl.clientHeight || window.innerHeight;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.isTouchDevice = (() => {
      try {
        const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
        const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
        const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        const ipadOs = /Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
        return coarse || mobileUa || ipadOs;
      } catch {
        return false;
      }
    })();
    // Mobile GPUs choke on 2x pixel ratio with shadows + PBR; cap at 1.5x.
    this.maxPixelRatio = this.isTouchDevice ? 1.5 : 2;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.currentPixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Classic TFT sunlit meadow arena atmosphere.
    this.scene.background = new THREE.Color('#1d2e1e');
    this.scene.fog = new THREE.FogExp2('#223320', 0.0042);

    // Studio PBR environment reflections (keeps bronze/silver/gold gleaming on every device)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 180);
    this.camera.position.set(0, 21.5, 22.8);
    this.camera.lookAt(0, 0, 2.8);
    this.fitCameraProjection(width, height);
    this.renderer.setSize(width, height);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Natural warm daylight fill + sunlit directional key + soft cool sky rim (matches TFT meadow arena).
    const hemi = new THREE.HemisphereLight('#e6f5d5', '#4c6230', 0.82);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight('#fff2d6', 1.28);
    this.dirLight.position.set(-10, 24, 13);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(this.isTouchDevice ? 1024 : 2048, this.isTouchDevice ? 1024 : 2048);
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 14;
    this.dirLight.shadow.camera.bottom = -14;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 55;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight('#ffd79a', 0.28);
    rimLight.position.set(-14, 12, -14);
    this.scene.add(rimLight);
    const rimCyan = new THREE.DirectionalLight('#8ec2e6', 0.26);
    rimCyan.position.set(15, 11, 14);
    this.scene.add(rimCyan);

    // Build the classic low-profile TFT board and surrounding benches.
    this.buildArenaEnvironment();

    // Hover hex highlight ring
    const hoverGeo = new THREE.RingGeometry(HEX_RADIUS * 0.78, HEX_RADIUS * 0.96, 6);
    hoverGeo.rotateX(-Math.PI / 2);
    hoverGeo.rotateY(Math.PI / 6);
    this.hoverHexMesh = new THREE.Mesh(
      hoverGeo,
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#3ff2e4') },
          uOpacity: { value: 0.95 },
        },
        vertexShader: HEX_HIGHLIGHT_VERTEX,
        fragmentShader: HEX_HIGHLIGHT_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.hoverHexMesh.position.y = 0.09;
    this.hoverHexMesh.visible = false;
    this.scene.add(this.hoverHexMesh);

    const selectedGeo = new THREE.RingGeometry(HEX_RADIUS * 0.78, HEX_RADIUS * 0.96, 6);
    selectedGeo.rotateX(-Math.PI / 2);
    selectedGeo.rotateY(Math.PI / 6);
    this.selectedHexMesh = new THREE.Mesh(
      selectedGeo,
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color('#ffd77a') },
          uOpacity: { value: 0.85 },
        },
        vertexShader: HEX_HIGHLIGHT_VERTEX,
        fragmentShader: HEX_HIGHLIGHT_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.selectedHexMesh.position.y = 0.095;
    this.selectedHexMesh.visible = false;
    this.scene.add(this.selectedHexMesh);

    // Golden Carousel Dais
    this.carouselGroup = this.buildCarouselDais();
    this.carouselGroup.visible = false;
    this.scene.add(this.carouselGroup);

    // Tactician (Little Legend)
    this.tactician = buildTacticianRig(this.textures.contactShadow);
    this.tactician.position.copy(this.tacticianTarget);
    applyTacticianCustomization(this.tactician, this.tacticianConfig);
    this.scene.add(this.tactician);

    // Tactician floating nameplate + green HP bar matching tft.yxshadxw.dev
    const tBar = document.createElement('div');
    tBar.style.position = 'absolute';
    tBar.style.transform = 'translate(-50%, -100%)';
    tBar.style.pointerEvents = 'none';
    tBar.style.display = 'none';
    tBar.style.textAlign = 'center';
    const tName = document.createElement('div');
    tName.textContent = this.tacticianName;
    tName.style.fontSize = '10px';
    tName.style.fontWeight = '700';
    tName.style.color = '#f7f1e3';
    tName.style.textShadow = '0 1px 3px rgba(0,0,0,0.92)';
    tName.style.marginBottom = '2px';
    tName.style.whiteSpace = 'nowrap';
    const tTrack = document.createElement('div');
    tTrack.style.width = '52px';
    tTrack.style.height = '5px';
    tTrack.style.background = 'rgba(5, 10, 16, 0.88)';
    tTrack.style.border = '1px solid rgba(255,255,255,0.28)';
    tTrack.style.overflow = 'hidden';
    const tFill = document.createElement('div');
    tFill.style.width = '100%';
    tFill.style.height = '100%';
    tFill.style.background = '#20d192';
    tTrack.appendChild(tFill);
    tBar.appendChild(tName);
    tBar.appendChild(tTrack);
    this.hudOverlayEl.appendChild(tBar);
    this.tacticianDomBar = tBar;
    this.tacticianNameEl = tName;
    this.tacticianHpFill = tFill;

    // Teal/gold highlight ring for item drag-and-drop hover targeting
    const itemRingGeo = new THREE.RingGeometry(0.76, 1.02, 24);
    itemRingGeo.rotateX(-Math.PI / 2);
    this.itemHoverRing = new THREE.Mesh(
      itemRingGeo,
      new THREE.MeshBasicMaterial({
        color: '#ffd452',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.itemHoverRing.position.y = 0.14;
    this.itemHoverRing.visible = false;
    this.scene.add(this.itemHoverRing);

    this.skillFx = new SkillFx(
      this.scene,
      (x, y, z, color, count) => this.spawnBurst(x, y, z, color, count),
      (amount) => {
        this.trauma = Math.max(this.trauma, Math.min(0.45, this.trauma + amount));
      },
    );

    // Initialize pooled projectiles
    const projGeo = new THREE.SphereGeometry(0.18, 8, 8);
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ffd966' });
      const mesh = new THREE.Mesh(projGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        fromX: 0,
        fromZ: 0,
        toX: 0,
        toZ: 0,
        t: 0,
        speed: 3,
        arc: 1,
        active: false,
      });
    }

    // Initialize pooled shockwave rings
    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 24);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.position.y = 0.14;
      mesh.visible = false;
      this.scene.add(mesh);
      this.ringVfxPool.push({ mesh, t: 0, maxScale: 3, active: false });
    }

    // Pooled vertical additive spell pillars (fire pillar, arcane nova, meteor crash, merge, quest)
    const pillarGeo = new THREE.CylinderGeometry(0.65, 1.0, 1, 20, 1, true);
    pillarGeo.translate(0, 0.5, 0);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(pillarGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pillarVfxPool.push({ mesh, t: 0, maxRadius: 1.4, height: 3.6, active: false });
    }

    // Pooled sweeping crescent slash arcs (shadow strike, shield slam, sun spear)
    const slashGeo = new THREE.RingGeometry(0.95, 1.85, 22, 1, -Math.PI * 0.42, Math.PI * 0.84);
    slashGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(slashGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.slashVfxPool.push({ mesh, t: 0, startAngle: 0, active: false });
    }

    // Pooled additive radial impact flares (uses procedural fireGlow texture)
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.fireGlow,
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.flareVfxPool.push({ sprite, t: 0, maxScale: 3.2, active: false });
    }

    // Pooled ground AoE circles (spell cast markers like the reference arena)
    const zoneGeo = new THREE.CircleGeometry(1, 32);
    zoneGeo.rotateX(-Math.PI / 2);
    const zoneRingGeo = new THREE.RingGeometry(0.82, 1.0, 32);
    zoneRingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(zoneGeo, mat);
      mesh.position.y = 0.105;
      mesh.visible = false;
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(zoneRingGeo, ringMat);
      ring.position.y = 0.012;
      mesh.add(ring);
      this.scene.add(mesh);
      this.zonePool.push({ mesh, ring, t: 0, active: false });
    }

    // Initialize InstancedMesh particle pool
    const pGeo = new THREE.OctahedronGeometry(0.13, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this._dummy.scale.setScalar(0);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color('#ffffff'));
      this.particles.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color('#ffffff'),
      });
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    this.setupPostProcessing(width, height);

    this.skillFx.prewarm();
    this.boardFx = new BoardFx(this.scene, (id) => {
      const rig = buildChampionRig(id, 1, 'player', this.textures.contactShadow);
      rig.root.traverse((o) => { o.raycast = () => {}; });
      return {
        root: rig.root,
        get mixer() { return rig.mixer; },
        play: (state) => rig.playAction(state),
      };
    });
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Pointer listeners
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerCancel);

    this.onContextMenu = (e: Event) => e.preventDefault();
    el.addEventListener('contextmenu', this.onContextMenu);

    this.onContextLost = (e: Event) => {
      e.preventDefault();
    };
    this.onContextRestored = () => {
      this.renderer.render(this.scene, this.camera);
    };
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);

    this.onVisibilityChange = () => {
      this.hidden = document.hidden;
      this.lastTime = performance.now();
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    };
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.loop();
  }

  private buildArenaEnvironment(): void {
    // Authentic Summoner's Rift / TFT sunlit meadow arena with weathered mossy sandstone stonework,
    // surrounding forest treeline, clean outer river cove, recessed interest sockets & glowing brazier torches.
    const outerLawn = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: '#233718', roughness: 0.96, metalness: 0.02 }),
    );
    outerLawn.rotation.x = -Math.PI / 2;
    outerLawn.position.y = -0.82;
    outerLawn.receiveShadow = true;
    this.scene.add(outerLawn);

    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#c2b99e',
      map: this.textures.stoneAlbedo,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.14,
      roughness: 0.88,
      metalness: 0.04,
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: '#88806c',
      map: this.textures.stoneAlbedo,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.03,
    });
    const benchTileMatPlayer = new THREE.MeshStandardMaterial({
      color: '#ddd2b0',
      map: this.textures.stoneAlbedo,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.14,
      roughness: 0.82,
      metalness: 0.04,
    });
    const benchTileMatEnemy = benchTileMatPlayer.clone();
    benchTileMatEnemy.color.set('#b0a588');

    // Main raised weathered stone terrace beneath the meadow floor.
    const terrace = new THREE.Mesh(new RoundedBoxGeometry(23.6, 0.9, 20.6, 2, 0.22), darkStoneMat);
    terrace.position.y = -0.46;
    terrace.receiveShadow = true;
    terrace.castShadow = !this.isSoftwareGl;
    this.scene.add(terrace);

    // Hand-painted Summoner's Rift meadow + irregular warm ochre-tan dirt combat clearing.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(22.4, 19.2),
      new THREE.MeshStandardMaterial({
        map: this.textures.stageAlbedo,
        roughness: 0.94,
        metalness: 0.01,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Carved weathered sandstone retaining walls bordering the arena.
    const wallSideGeo = new RoundedBoxGeometry(1.18, 0.88, 17.6, 2, 0.12);
    for (const side of [-1, 1] as const) {
      const sideWall = new THREE.Mesh(wallSideGeo, stoneMat);
      sideWall.position.set(side * 10.95, 0.36, 0);
      sideWall.receiveShadow = true;
      sideWall.castShadow = !this.isSoftwareGl;
      this.scene.add(sideWall);
    }
    const wallCapGeo = new RoundedBoxGeometry(23.1, 0.78, 1.08, 2, 0.12);
    for (const side of [-1, 1] as const) {
      const capWall = new THREE.Mesh(wallCapGeo, stoneMat);
      capWall.position.set(0, 0.31, side * 9.55);
      capWall.receiveShadow = true;
      capWall.castShadow = !this.isSoftwareGl;
      this.scene.add(capWall);
    }

    // Subtle carved sandstone side banks hosting the 5 recessed interest-sphere sockets on each flank.
    const sideBankGeo = new RoundedBoxGeometry(2.15, 0.12, 10.8, 2, 0.08);
    const podOuterGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.1, 18);
    const podInnerGeo = new THREE.CylinderGeometry(0.39, 0.41, 0.12, 18);
    const podInnerMat = new THREE.MeshStandardMaterial({
      color: '#3b382e',
      roughness: 0.9,
      metalness: 0.08,
    });
    const orbGeo = new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    for (const side of [-1, 1] as const) {
      const bank = new THREE.Mesh(sideBankGeo, stoneMat);
      bank.position.set(side * 9.5, 0.02, 0);
      bank.receiveShadow = true;
      this.scene.add(bank);

      // Side Hextech Augment Pedestal (matches real TFT flank crystal pillar)
      const augGroup = new THREE.Group();
      augGroup.position.set(side * 8.95, 0.06, side === 1 ? 2.45 : -2.45);
      const augBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.22, 6), darkStoneMat);
      augBase.position.y = 0.11;
      const augRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.08, 6),
        new THREE.MeshStandardMaterial({ color: '#d8b45c', roughness: 0.28, metalness: 0.84 }),
      );
      augRing.position.y = 0.25;
      const augCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: '#a8f0ff',
          emissive: '#6ad8ff',
          emissiveIntensity: 0.9,
          roughness: 0.15,
          metalness: 0.2,
        }),
      );
      augCrystal.scale.set(0.85, 1.55, 0.85);
      augCrystal.position.y = 0.82;
      augGroup.add(augBase, augRing, augCrystal);
      this.scene.add(augGroup);

      // Corner Tactician Stone Pedestal (bottom-left player, top-right enemy)
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.48, 0.22, 8), stoneMat);
      ped.position.set(side === 1 ? -8.55 : 8.55, 0.11, side === 1 ? 6.15 : -6.15);
      ped.receiveShadow = true;
      this.scene.add(ped);

      for (let i = 0; i < 5; i++) {
        const z = -4.2 + i * 2.1;
        const curve = Math.cos(((i - 2) / 2.6) * 0.65) * 0.45;
        const x = side * (9.2 + curve * 0.42);
        const outer = new THREE.Mesh(podOuterGeo, darkStoneMat);
        outer.position.set(x, 0.075, z);
        outer.receiveShadow = true;
        const inner = new THREE.Mesh(podInnerGeo, podInnerMat);
        inner.position.set(x, 0.085, z);
        inner.receiveShadow = true;
        this.scene.add(outer, inner);
        if (side === 1) {
          const orbMat = new THREE.MeshStandardMaterial({
            color: '#f2c44c',
            emissive: '#c88814',
            emissiveIntensity: 0.65,
            roughness: 0.24,
            metalness: 0.88,
          });
          const orb = new THREE.Mesh(orbGeo, orbMat);
          orb.position.set(x, 0.14, z);
          orb.visible = false;
          this.scene.add(orb);
          this.interestOrbsPlayer.push(orb);
        }
      }
    }

    // Upper-right river cove cleanly outside the stone wall (zero wall clipping).
    const pondWaterMat = new THREE.MeshStandardMaterial({
      color: '#1c6072',
      emissive: '#0c3544',
      emissiveIntensity: 0.38,
      roughness: 0.14,
      metalness: 0.32,
    });
    const pondRim = new THREE.Mesh(
      new THREE.RingGeometry(2.55, 3.05, 24),
      new THREE.MeshStandardMaterial({ color: '#4d7c7e', roughness: 0.78, metalness: 0.05 }),
    );
    pondRim.rotation.x = -Math.PI / 2;
    pondRim.position.set(13.0, -0.78, -6.8);
    const pondWater = new THREE.Mesh(new THREE.CircleGeometry(2.72, 24), pondWaterMat);
    this.pondMat = pondWaterMat;
    pondWater.rotation.x = -Math.PI / 2;
    pondWater.position.set(13.0, -0.76, -6.8);
    const pondFoam = new THREE.Mesh(
      new THREE.RingGeometry(2.36, 2.58, 24),
      new THREE.MeshBasicMaterial({ color: '#9cdbe8', transparent: true, opacity: 0.32, depthWrite: false }),
    );
    pondFoam.rotation.x = -Math.PI / 2;
    pondFoam.position.set(13.0, -0.75, -6.8);
    this.scene.add(pondRim, pondWater, pondFoam);

    // Corner weathered stone brazier pillars with wrought-iron bowls, hot embers, and layered glowing flame sprites.
    const brazierBowlMat = new THREE.MeshStandardMaterial({ color: '#33302b', roughness: 0.7, metalness: 0.52 });
    const emberMat = new THREE.MeshStandardMaterial({
      color: '#ff6a1a',
      emissive: '#ff5a14',
      emissiveIntensity: 1.5,
      roughness: 0.4,
    });
    const cornerPositions: Array<[number, number]> = [
      [-10.45, -8.7],
      [10.45, -8.7],
      [-10.45, 8.7],
      [10.45, 8.7],
    ];
    for (let i = 0; i < cornerPositions.length; i++) {
      const [bx, bz] = cornerPositions[i];
      const brazier = new THREE.Group();
      brazier.position.set(bx, 0, bz);
      const pillar = new THREE.Mesh(new RoundedBoxGeometry(1.48, 1.38, 1.48, 2, 0.1), stoneMat);
      pillar.position.y = 0.69;
      pillar.castShadow = !this.isSoftwareGl;
      pillar.receiveShadow = true;
      const cap = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.2, 1.66, 2, 0.06), darkStoneMat);
      cap.position.y = 1.4;
      cap.receiveShadow = true;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.36, 0.34, 8), brazierBowlMat);
      bowl.position.y = 1.62;
      const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.12, 8), emberMat);
      embers.position.y = 1.76;

      // Two layered soft additive fire sprites (realistic glowing torch, no orange plastic cones).
      const outerFlame = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.fireGlow,
          color: '#ff8a24',
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      outerFlame.position.set(0, 2.22, 0);
      outerFlame.scale.set(1.38, 1.62, 1);

      const innerFlame = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.fireGlow,
          color: '#fff0a8',
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      innerFlame.position.set(0, 2.08, 0);
      innerFlame.scale.set(0.84, 1.05, 1);

      brazier.add(pillar, cap, bowl, embers, outerFlame, innerFlame);
      if (i < 2) {
        const torchLight = new THREE.PointLight('#ff9b3d', 3.0, 11.5, 1.7);
        torchLight.position.set(0, 2.55, 0);
        brazier.add(torchLight);
        this.torchLights.push({ light: torchLight, base: 3.0, phase: i * 1.9 });
      }
      this.flameMeshes.push({ mesh: outerFlame, baseY: 2.22, baseScale: 1.48, phase: i * 1.65 });
      this.flameMeshes.push({ mesh: innerFlame, baseY: 2.08, baseScale: 0.92, phase: i * 1.65 + 0.9 });
      this.scene.add(brazier);
    }

    // Surrounding stylized Summoner's Rift forest treeline & boulders framing the arena outer edges.
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3a26', roughness: 0.94, metalness: 0.0 });
    const leafMatDark = new THREE.MeshStandardMaterial({ color: '#274719', roughness: 0.92, metalness: 0.0 });
    const leafMatMid = new THREE.MeshStandardMaterial({ color: '#396123', roughness: 0.9, metalness: 0.0 });
    const leafMatLight = new THREE.MeshStandardMaterial({ color: '#4d7c2b', roughness: 0.88, metalness: 0.0 });
    const treeSpots: Array<[number, number, number]> = [
      [-14.2, -9.8, 1.25], [-12.8, -11.4, 1.4], [-10.2, -12.1, 1.15],
      [-6.8, -12.4, 1.3], [-3.0, -12.6, 1.05], [2.4, -12.5, 1.18],
      [6.4, -12.2, 1.35], [10.4, -11.8, 1.2], [14.0, -10.5, 1.32],
      [-14.8, -5.2, 1.1], [-15.2, -0.8, 1.28], [-14.8, 3.6, 1.18],
      [-14.4, 7.8, 1.05], [14.8, -1.6, 1.12], [15.0, 2.8, 1.26],
      [14.4, 7.2, 1.1],
    ];
    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, tz, s] = treeSpots[i];
      const tree = new THREE.Group();
      tree.position.set(tx, -0.82, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.36 * s, 1.8 * s, 6), trunkMat);
      trunk.position.y = 0.9 * s;
      const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.55 * s, 2.3 * s, 7), leafMatDark);
      tier1.position.y = 2.4 * s;
      const tier2 = new THREE.Mesh(new THREE.ConeGeometry(1.22 * s, 2.0 * s, 7), leafMatMid);
      tier2.position.y = 3.55 * s;
      const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.84 * s, 1.55 * s, 7), leafMatLight);
      tier3.position.y = 4.55 * s;
      tree.rotation.y = i * 1.1;
      tree.add(trunk, tier1, tier2, tier3);
      this.scene.add(tree);
    }

    // Subtle mossy grass tufts, wildflowers & boulders around the inner corners and pond bank.
    const bushMat = new THREE.MeshStandardMaterial({ color: '#466f24', roughness: 0.92, metalness: 0.0 });
    const flowerMat = new THREE.MeshBasicMaterial({ color: '#ffae2b' });
    const boulderMat = new THREE.MeshStandardMaterial({
      color: '#7a7562',
      map: this.textures.stoneAlbedo,
      roughness: 0.94,
      metalness: 0.04,
    });
    const bushSpots: Array<[number, number, number]> = [
      [-8.7, -7.25, 0.58],
      [-7.95, -7.55, 0.42],
      [8.55, -7.2, 0.54],
      [-8.55, 7.15, 0.48],
      [8.45, 7.15, 0.54],
      [11.8, -4.4, 0.52],
      [13.6, -4.1, 0.46],
    ];
    for (const [bx, bz, s] of bushSpots) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), bushMat);
      tuft.scale.set(1.2, 0.62, 1.0);
      tuft.position.set(bx, bx > 11 ? -0.58 : s * 0.24, bz);
      tuft.receiveShadow = true;
      this.scene.add(tuft);
    }

    // Golden wildflower accents near the upper-right and upper-left bushes.
    const flowerSpots: Array<[number, number]> = [
      [8.1, -6.7], [8.35, -6.55], [7.95, -6.9], [8.75, -6.85],
      [-8.2, -6.8], [-8.0, -6.95],
    ];
    for (const [fx, fz] of flowerSpots) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), flowerMat);
      fl.position.set(fx, 0.14, fz);
      this.scene.add(fl);
    }

    // Sculpted mossy boulders anchoring the retaining walls and outer river cove shoreline.
    const rockSpots: Array<[number, number, number, number, number]> = [
      [11.9, -8.5, 0.72, 0.65, -0.5],
      [14.2, -8.9, 0.85, 0.68, -0.45],
      [15.4, -6.4, 0.78, 0.62, -0.48],
      [12.3, -4.6, 0.62, 0.56, -0.52],
      [-10.0, -6.95, 0.52, 0.55, 0.18],
      [-10.0, 6.75, 0.48, 0.5, 0.16],
      [10.0, 6.8, 0.54, 0.5, 0.16],
    ];
    for (const [rx, rz, rs, sy, ry] of rockSpots) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), boulderMat);
      rock.scale.set(1.3, sy, 1.1);
      rock.position.set(rx, ry, rz);
      rock.receiveShadow = true;
      rock.castShadow = !this.isSoftwareGl;
      this.scene.add(rock);
    }

    // Subtle carved sandstone front edge trim framing the player's bench ledge.
    const benchTrim = new THREE.Mesh(new RoundedBoxGeometry(16.1, 0.14, 0.24, 1, 0.04), darkStoneMat);
    benchTrim.position.set(0, 0.12, 7.22);
    benchTrim.receiveShadow = true;
    this.scene.add(benchTrim);

    // The 7x8 hex board: crisp placement outlines visible in planning, fading cleanly in combat.
    const hexGeo = new THREE.CylinderGeometry(HEX_RADIUS * 0.94, HEX_RADIUS * 0.98, 0.025, 6);
    const hexMatPlayer = new THREE.MeshBasicMaterial({
      map: this.textures.hexAlbedoPlayer,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const hexMatEnemy = new THREE.MeshBasicMaterial({
      map: this.textures.hexAlbedoEnemy,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.hexMatPlayer = hexMatPlayer;
    this.hexMatEnemy = hexMatEnemy;
    for (let row = 0; row < BOARD_ROWS; row++) {
      for (let col = 0; col < BOARD_COLS; col++) {
        const pos = hexToWorld(col, row);
        const mesh = new THREE.Mesh(hexGeo, isPlayerHex(col, row) ? hexMatPlayer : hexMatEnemy);
        mesh.position.set(pos.x, 0.04, pos.z);
        mesh.receiveShadow = true;
        mesh.userData = { kind: 'hex', col, row };
        this.scene.add(mesh);
        this.hexMeshes.push({ mesh, col, row });
      }
    }

    // Carved weathered sandstone bench ledges along the near and far edges.
    const benchPadGeo = new RoundedBoxGeometry(15.6, 0.22, 1.76, 2, 0.08);
    for (const side of [-1, 1] as const) {
      const benchPad = new THREE.Mesh(benchPadGeo, darkStoneMat);
      benchPad.position.set(0, 0.02, side * 8.15);
      benchPad.receiveShadow = true;
      this.scene.add(benchPad);
    }

    const benchGeo = new RoundedBoxGeometry(1.38, 0.14, 1.38, 2, 0.05);
    for (let i = 0; i < BENCH_SIZE; i++) {
      const playerPos = benchIndexToWorld(i, 'player');
      const playerBench = new THREE.Mesh(benchGeo, benchTileMatPlayer);
      playerBench.position.set(playerPos.x, 0.09, playerPos.z);
      playerBench.receiveShadow = true;
      playerBench.userData = { kind: 'bench', index: i, side: 'player' };
      this.scene.add(playerBench);
      this.benchMeshes.push({ mesh: playerBench, index: i, side: 'player' });

      const enemyPos = benchIndexToWorld(i, 'enemy');
      const enemyBench = new THREE.Mesh(benchGeo, benchTileMatEnemy);
      enemyBench.position.set(enemyPos.x, 0.09, enemyPos.z);
      enemyBench.receiveShadow = true;
      enemyBench.userData = { kind: 'bench', index: i, side: 'enemy' };
      this.scene.add(enemyBench);
      this.benchMeshes.push({ mesh: enemyBench, index: i, side: 'enemy' });
    }
  }

  private buildCarouselDais(): THREE.Group {
    // Shared carousel: glowing prismatic portal with a vertical light beam.
    const group = new THREE.Group();

    const baseDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.15, 44),
      new THREE.MeshBasicMaterial({ color: '#1b0d3a', transparent: true, opacity: 0.6, depthWrite: false }),
    );
    baseDisc.rotation.x = -Math.PI / 2;
    baseDisc.position.y = 0.09;
    group.add(baseDisc);

    const swirl = new THREE.Group();
    const addRing = (inner: number, outer: number, color: string, opacity: number, y: number) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, 48),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = y;
      swirl.add(ring);
    };
    addRing(2.05, 2.85, '#7a2fff', 0.4, 0.105);
    addRing(1.62, 2.05, '#ff4fd8', 0.9, 0.11);
    addRing(1.18, 1.42, '#6ff3ff', 0.72, 0.115);
    addRing(0.42, 0.62, '#ffe36e', 0.62, 0.12);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(0.36, 24),
      new THREE.MeshBasicMaterial({ color: '#fff3ff', transparent: true, opacity: 0.45, depthWrite: false }),
    );
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.122;
    swirl.add(core);

    const arcGeo = new THREE.TorusGeometry(1.22, 0.09, 6, 22, Math.PI * 0.62);
    arcGeo.rotateX(Math.PI / 2);
    const arcMat = new THREE.MeshBasicMaterial({
      color: '#ff8ef0',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.Mesh(arcGeo, arcMat);
      arc.rotation.y = (i / 3) * Math.PI * 2;
      arc.position.y = 0.13;
      swirl.add(arc);
    }
    group.add(swirl);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.62, 4.2, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#ff7ae6',
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    beam.position.y = 2.15;
    group.add(beam);
    this.carouselSwirl = swirl;
    return group;
  }

  public setPhaseState(phase: RoundPhase, isTitle: boolean): void {
    if (phase !== 'combat' && phase !== 'resolution') this.showOpponentTactician(false);
    const wasCarousel = this.carouselActive;
    this.currentPhase = phase;
    this.isTitleScreen = isTitle;
    this.carouselActive = phase === 'carousel' && !isTitle;
    const showCarousel = this.carouselActive || isTitle;
    this.carouselGroup.visible = showCarousel;
    if (this.carouselActive && !wasCarousel) {
      // Real TFT: at the carousel the Tactician runs onto the shared island with everyone else.
      this.carouselRunTargetId = null;
      this.tactician.position.set(0, 0, 0);
      this.tacticianTarget.set(0, 0, 0);
    } else if (!this.carouselActive && wasCarousel && !isTitle) {
      this.carouselRunTargetId = null;
      this.tacticianTarget.set(-7.7, 0, 2.9);
      // Restore all alive board/bench units when returning from the carousel zone.
      for (const u of this.unitVisuals.values()) {
        if (u.alive) u.rig.root.visible = true;
      }
    }
    // Keep invisible hit targets active in every phase; the reference arena has no visible hex grid.
  }

  public setBoardStage(stage: BoardStage): void {
    this.boardFx.setStage(stage);
  }

  public driveTruck(): void {
    this.boardFx.driveTruck();
  }

  public openPortal(): void {
    this.boardFx.openPortal();
  }

  public setCarouselRunTarget(offerId: string | null): void {
    this.carouselRunTargetId = offerId;
  }

  /** Player-round reaction: our Tactician celebrates a win; after a loss the opponent's Tactician hops in and taunts. */
  public playTacticianEmote(kind: 'victory' | 'defeat'): void {
    this.tacticianEmote = kind;
    this.tacticianEmoteTimer = kind === 'victory' ? 2.4 : 3.2;
    if (kind === 'victory') {
      this.spawnBurst(this.tactician.position.x, 1.2, this.tactician.position.z, '#ffe066', 22);
      this.spawnBurst(this.tactician.position.x, 1.0, this.tactician.position.z, '#6ff3ff', 12);
    } else {
      const rival = this.rivalTactician();
      rival.visible = true;
      rival.position.set(4.4, 0.08, 4.6);
      rival.rotation.set(0, Math.PI, 0);
    }
  }

  private rivalTactician(): THREE.Group {
    if (!this.opponentTactician) {
      this.opponentTactician = buildTacticianRig(this.textures.contactShadow);
      this.opponentTactician.scale.setScalar(1.18);
      this.scene.add(this.opponentTactician);
    }
    return this.opponentTactician;
  }

  /** During player combats the opponent's Tactician watches from the far side. */
  public showOpponentTactician(visible: boolean): void {
    if (!visible) {
      if (this.opponentTactician) this.opponentTactician.visible = false;
      return;
    }
    const rival = this.rivalTactician();
    rival.visible = true;
    rival.position.set(7.7, 0.08, -3.2);
    rival.rotation.set(0, -0.9, 0);
  }

  /** End of a fight: every surviving unit's dart hits the losing Tactician, then the winner's own big one follows. */
  public playRoundMissiles(from: Array<{ x: number; z: number }>, playerWon: boolean, damage: number): void {
    const me = { x: this.tactician.position.x, z: this.tactician.position.z };
    if (playerWon) this.showOpponentTactician(true);
    const rival = this.opponentTactician?.visible ? { x: this.opponentTactician.position.x, z: this.opponentTactician.position.z } : { x: 7.7, z: -3.2 };
    const [target, winner] = playerWon ? [rival, me] : [me, rival];
    this.skillFx.roundMissiles(from, winner, target, damage, (total, last) => {
      this.spawnFloatingText(target.x, target.z, `${total}`, last ? '#ffd9a0' : '#ffffff', last);
      if (last) this.trauma = Math.min(1, this.trauma + 0.25);
    });
  }

  public setTacticianLabel(name: string, hp: number): void {
    this.tacticianName = name.trim() || '전략가';
    this.tacticianHp = Math.max(0, Math.min(100, hp));
    this.tacticianNameEl.textContent = this.tacticianName;
    this.tacticianHpFill.style.width = `${this.tacticianHp}%`;
  }

  public setTacticianCustomization(config: PenguCustomization): void {
    this.tacticianConfig = { ...config };
    this.tacticianBaseScale = getPenguStarScale(config.star);
    applyTacticianCustomization(this.tactician, this.tacticianConfig);
  }

  private getPlayerHexMeshes(): THREE.Mesh[] {
    if (!this.playerHexMeshesCache) {
      this.playerHexMeshesCache = this.hexMeshes
        .filter((h) => isPlayerHex(h.col, h.row))
        .map((h) => h.mesh);
    }
    return this.playerHexMeshesCache;
  }

  private getPlayerBenchMeshes(): THREE.Mesh[] {
    if (!this.playerBenchMeshesCache) {
      this.playerBenchMeshesCache = this.benchMeshes
        .filter((b) => b.side === 'player')
        .map((b) => b.mesh);
    }
    return this.playerBenchMeshesCache;
  }

  public getUnitAtScreenPoint(clientX: number, clientY: number, maxDistOverride?: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    // Fast projected screen-space pick first (no mesh traversal): smooth on every device.
    let bestUid: string | null = null;
    let bestDist = Infinity;
    const maxDist = maxDistOverride ?? Math.max(76, Math.min(128, rect.width * 0.085));
    for (const entry of this.unitVisuals.values()) {
      if (!entry.alive || entry.team !== 'player') continue;
      const p = entry.rig.root.position;
      this._vec3.set(p.x, 1.15 * (entry.rig.baseScale || 1), p.z).project(this.camera);
      if (this._vec3.z < -1 || this._vec3.z > 1) continue;
      const sx = rect.left + (this._vec3.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-this._vec3.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(sx - clientX, sy - clientY);
      if (d < bestDist) {
        bestDist = d;
        bestUid = entry.uid;
      }
    }
    if (!bestUid || bestDist > maxDist) return null;
    if (bestDist <= maxDist * 0.5) return bestUid;

    // Close to the edge of a unit: refine with an exact raycast (still keep projection fallback).
    this.updatePointer(clientX, clientY);
    this._raycaster.setFromCamera(this._pointer, this.camera);
    const roots: THREE.Object3D[] = [];
    for (const entry of this.unitVisuals.values()) {
      if (entry.alive && entry.team === 'player') roots.push(entry.rig.root);
    }
    const hits = this._raycaster.intersectObjects(roots, true);
    for (const h of hits) {
      if (h.object.userData?.kind === 'unit' && h.object.userData.uid && h.object.userData.team === 'player') {
        return h.object.userData.uid as string;
      }
    }
    return bestUid;
  }

  public setItemDragHover(uid: string | null): void {
    this.itemDragHoverUid = uid;
    if (!uid) {
      this.itemHoverRing.visible = false;
      return;
    }
    const entry = this.unitVisuals.get(uid);
    if (entry && entry.alive) {
      this.itemHoverRing.position.set(entry.rig.root.position.x, 0.14, entry.rig.root.position.z);
      this.itemHoverRing.visible = true;
    } else {
      this.itemHoverRing.visible = false;
    }
  }

  public setHighQuality(high: boolean): void {
    const useShadows = high && !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = useShadows;
    this.dirLight.castShadow = useShadows;
    this.currentPixelRatio = this.isSoftwareGl
      ? 1
      : high
        ? Math.min(window.devicePixelRatio || 1, this.maxPixelRatio)
        : 1;
    if (this.bloomPass) this.bloomPass.enabled = high;
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.handleResize();
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material as THREE.Material;
        mat.needsUpdate = true;
      }
    });
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
  }

  public setInterestGold(playerGold: number): void {
    const lit = Math.max(0, Math.min(5, Math.floor(playerGold / 10)));
    this.interestLitCount = lit;
    for (let i = 0; i < this.interestOrbsPlayer.length; i++) {
      this.interestOrbsPlayer[i].visible = i < lit;
    }
  }

  public setSelectionState(selectedUid: string | null, hasSelectedItem: boolean): void {
    this.selectedUid = selectedUid;
    this.hasSelectedItem = hasSelectedItem;
  }

  private managerHexGroup: THREE.Group | null = null;

  /** Gold rings on the manager hexes while a Stakeholder augment is owned. */
  public setManagerHexes(show: boolean): void {
    if (!this.managerHexGroup) {
      if (!show) return;
      this.managerHexGroup = new THREE.Group();
      for (const h of MANAGER_HEXES) {
        const geo = new THREE.RingGeometry(HEX_RADIUS * 0.6, HEX_RADIUS * 0.9, 6);
        geo.rotateX(-Math.PI / 2);
        geo.rotateY(Math.PI / 6);
        const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffc23d', transparent: true, opacity: 0.6, depthWrite: false }));
        const pos = hexToWorld(h.col, h.row);
        ring.position.set(pos.x, 0.085, pos.z);
        this.managerHexGroup.add(ring);
      }
      this.scene.add(this.managerHexGroup);
    }
    this.managerHexGroup.visible = show;
  }

  public syncCarousel(offers: CarouselOffer[]): void {
    // Clear previous carousel units
    for (const cu of this.carouselUnits) {
      this.carouselGroup.remove(cu.rig.root);
      this.carouselGroup.remove(cu.itemMesh);
    }
    this.carouselUnits = [];

    offers.forEach((offer, i) => {
      if (offer.taken) return;
      const angle = (i / offers.length) * Math.PI * 2;
      const rig = buildChampionRig(offer.champId, 1, 'player', this.textures.contactShadow);
      rig.root.userData = { kind: 'carousel', offerId: offer.id };
      rig.root.traverse((ch) => {
        ch.userData = { kind: 'carousel', offerId: offer.id };
      });
      // Golden pick halo under each rotating champion.
      const haloGeo = new THREE.RingGeometry(0.62, 0.9, 24);
      haloGeo.rotateX(-Math.PI / 2);
      const halo = new THREE.Mesh(
        haloGeo,
        new THREE.MeshBasicMaterial({
          color: '#ffd452',
          transparent: true,
          opacity: 0.58,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      halo.position.y = 0.06;
      halo.userData = { kind: 'carousel', offerId: offer.id };
      rig.root.add(halo);
      const radius = 3.9;
      rig.root.position.set(Math.cos(angle) * radius, 0.08, Math.sin(angle) * radius);
      this.carouselGroup.add(rig.root);

      const it = ITEMS[offer.itemId];
      const itemGroup = new THREE.Group();
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.68, 0.08),
        new THREE.MeshStandardMaterial({
          color: it?.color ?? '#ffd966',
          emissive: it?.color ?? '#ffd966',
          emissiveIntensity: 0.25,
          metalness: 0.85,
          roughness: 0.2,
        }),
      );
      itemGroup.add(frame);
      if (it?.iconUrl) {
        let tex = this.carouselItemTexCache.get(it.iconUrl);
        if (!tex) {
          const loader = new THREE.TextureLoader();
          loader.setCrossOrigin('anonymous');
          tex = loader.load(it.iconUrl, (t) => {
            t.colorSpace = THREE.SRGBColorSpace;
          });
          this.carouselItemTexCache.set(it.iconUrl, tex);
        }
        const borderPlate = new THREE.Sprite(
          new THREE.SpriteMaterial({
            color: it.color,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
          }),
        );
        borderPlate.scale.set(0.76, 0.76, 1);
        borderPlate.renderOrder = 1;

        const innerBg = new THREE.Sprite(
          new THREE.SpriteMaterial({
            color: '#0a1420',
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
          }),
        );
        innerBg.scale.set(0.68, 0.68, 1);
        innerBg.renderOrder = 2;

        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
          }),
        );
        sprite.scale.set(0.62, 0.62, 1);
        sprite.renderOrder = 3;
        frame.visible = false;
        itemGroup.add(borderPlate, innerBg, sprite);
      }
      itemGroup.position.set(Math.cos(angle) * radius, 2.35, Math.sin(angle) * radius);
      this.carouselGroup.add(itemGroup);

      this.carouselUnits.push({ offerId: offer.id, rig, itemMesh: itemGroup, angle });
    });
  }

  /** `benchOnly` updates the bench during a fight and leaves everyone on the board alone. */
  public syncPlanningUnits(playerUnits: OwnedUnit[], enemyUnits: OwnedUnit[], benchOnly = false): void {
    const aliveIds = new Set<string>();

    const upsert = (u: OwnedUnit, team: 'player' | 'enemy') => {
      aliveIds.add(u.uid);
      const pos =
        u.location === 'board'
          ? hexToWorld(u.col, u.row)
          : benchIndexToWorld(u.benchIndex, team);
      const facing = u.location === 'bench' ? 0 : team === 'player' ? Math.PI : 0;

      const existing = this.unitVisuals.get(u.uid);
      if (existing && existing.champId === u.champId && existing.team === team) {
        if (existing.star !== u.star) {
          // Star-up in place: never pop/recreate the rig, so the merged champion keeps its animation.
          existing.star = u.star;
          existing.rig.baseScale = getChampionBaseScale(
            CHAMPIONS[u.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID],
            u.star,
          );
          existing.rig.root.userData.star = u.star;
          existing.starPulse = 1;
          this.updateDomBarStars(existing);
          this.spawnRing(pos.x, pos.z, '#ffd452', 2.0);
          this.spawnBurst(pos.x, 1.7, pos.z, '#fff3c4', 14);
        }
        existing.location = u.location;
        existing.targetX = pos.x;
        existing.targetZ = pos.z;
        existing.targetFacing = facing;
        existing.alive = true;
        existing.hp = existing.maxHp;
        existing.shield = 0;
        existing.mana = 0;
        existing.rig.root.visible = true;
        existing.rig.root.rotation.x = 0;
        existing.rig.root.rotation.z = 0;
        // Clear any hero-augment staging from the fight.
        existing.lift = 0;
        existing.sizeMul = 1;
        existing.hidden = false;
        existing.giant = false;
        existing.lying = false;
        existing.launchT = undefined;
        if (existing.heroRing) {
          existing.rig.root.remove(existing.heroRing);
          existing.heroRing.geometry.dispose();
          (existing.heroRing.material as THREE.Material).dispose();
          existing.heroRing = undefined;
        }
        this.updateDomItems(existing, u.items);
        // Do not snap position here: animateScene glides to targetX/targetZ smoothly.
        return;
      }

      if (existing) {
        this.removeUnitVisual(u.uid);
      }

      const def = CHAMPIONS[u.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
      const rig = buildChampionRig(u.champId, u.star, team, this.textures.contactShadow);
      if (u.champId === 'prop_guitar' || u.champId === 'prop_maracas') {
        rig.body.visible = false;
        rig.root.add(buildInstrument(u.champId));
      }
      // New champions drop onto the board/bench from above with a little spawn pop (real TFT buy-in).
      rig.root.position.set(pos.x, 1.7, pos.z);
      rig.root.rotation.y = facing;
      rig.root.traverse((ch) => {
        ch.userData = { kind: 'unit', uid: u.uid, team };
      });
      this.scene.add(rig.root);

      const entry: UnitVisualEntry = {
        uid: u.uid,
        champId: u.champId,
        star: u.star,
        team,
        location: u.location,
        rig,
        targetX: pos.x,
        targetZ: pos.z,
        targetFacing: facing,
        attackTimer: 0,
        castTimer: 0,
        castDuration: 0.58,
        castKind: def.spellKind,
        castArc: 0,
        prevX: pos.x,
        prevZ: pos.z,
        walkPhase: Math.random() * Math.PI * 2,
        flashTimer: 0,
        starPulse: 0,
        spawnPulse: 1,
        alive: true,
        hp: def.hpByStar?.[u.star - 1] ?? def.hp * (u.star === 1 ? 1 : u.star === 2 ? 1.8 : 3.24),
        maxHp: def.hpByStar?.[u.star - 1] ?? def.hp * (u.star === 1 ? 1 : u.star === 2 ? 1.8 : 3.24),
        shield: 0,
        mana: def.startMana,
        maxMana: def.maxMana,
      };
      this.attachDomBar(entry);
      this.updateDomItems(entry, u.items);
      this.unitVisuals.set(u.uid, entry);
      if (team === 'player') this.spawnRing(pos.x, pos.z, '#ffe6a3', 1.4);
    };

    playerUnits.forEach((u) => upsert(u, 'player'));
    enemyUnits.forEach((u) => upsert(u, 'enemy'));

    for (const [uid, entry] of this.unitVisuals) {
      if (benchOnly && (entry.location !== 'bench' || entry.team !== 'player')) continue;
      if (!aliveIds.has(uid)) {
        this.removeUnitVisual(uid);
      }
    }
  }

  public syncCombatUnits(units: CombatUnitSnapshot[]): void {
    const seen = new Set<string>();
    for (const u of units) {
      seen.add(u.uid);
      let entry = this.unitVisuals.get(u.uid);
      if (!entry) {
      const rig = buildChampionRig(u.champId, u.star, u.team, this.textures.contactShadow);
        if (u.uid.startsWith('bot_')) dressAsTrainingDummy(rig);
        rig.root.position.set(u.x, 0.08, u.z);
        rig.root.rotation.y = u.facing;
        rig.root.traverse((ch) => {
          ch.userData = { kind: 'unit', uid: u.uid, team: u.team };
        });
        this.scene.add(rig.root);
        entry = {
          uid: u.uid,
          champId: u.champId,
          star: u.star,
          team: u.team,
          location: 'board',
          rig,
          targetX: u.x,
          targetZ: u.z,
          targetFacing: u.facing,
          attackTimer: 0,
          castTimer: 0,
          castDuration: 0.58,
          castKind: CHAMPIONS[u.champId]?.spellKind ?? 'arcane_nova',
          castArc: 0,
          prevX: u.x,
          prevZ: u.z,
          walkPhase: Math.random() * Math.PI * 2,
          flashTimer: 0,
          alive: u.alive,
          hp: u.hp,
          maxHp: u.maxHp,
          shield: u.shield,
          mana: u.mana,
          maxMana: u.maxMana,
        };
        this.attachDomBar(entry);
        this.updateDomItems(entry, u.items);
        this.unitVisuals.set(u.uid, entry);
      }
      entry.location = 'board';
      if (entry.castTimer > 0 && Math.hypot(u.x - entry.targetX, u.z - entry.targetZ) > 0.6) {
        const { x, z } = entry.rig.root.position;
        const duration = Math.max(0.14, Math.min(0.32, Math.hypot(u.x - x, u.z - z) / 16)) + (entry.castArc > 0 ? 0.15 : 0);
        entry.dash = { fromX: x, fromZ: z, toX: u.x, toZ: u.z, t: 0, duration };
      }
      entry.targetX = u.x;
      entry.targetZ = u.z;
      entry.targetFacing = u.facing;
      entry.hp = u.hp;
      entry.maxHp = u.maxHp;
      entry.shield = u.shield;
      entry.mana = u.mana;
      entry.maxMana = u.maxMana;
      entry.alive = u.alive;
      entry.lift = u.lift ?? 0;
      entry.sizeMul = u.sizeMul ?? 1;
      entry.lying = u.lying;
      entry.giant = u.giant;
      if (entry.hidden && !u.hidden) {
        // Jumps down from the truck.
        entry.rig.root.visible = true;
        entry.rig.root.position.set(u.x, 3.4, u.z);
      }
      entry.hidden = u.hidden;
      if (u.hidden) entry.rig.root.visible = false;
      if (u.star !== entry.star) {
        entry.star = u.star;
        entry.rig.baseScale = getChampionBaseScale(CHAMPIONS[u.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID], u.star);
        entry.starPulse = 1;
        this.updateDomBarStars(entry);
      }
      if (u.launched && entry.launchT === undefined) entry.launchT = 0;
      if (u.hero && !entry.heroRing) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.72, 0.9, 32),
          new THREE.MeshBasicMaterial({ color: 0xffd452, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.03;
        entry.rig.root.add(ring);
        entry.heroRing = ring;
      }
      if (u.shield > 0.5) this.ensureShieldMesh(entry);
      if (entry.shieldMat && (entry.shieldMat.uniforms.uFill.value > 0) !== !!u.songShield) {
        entry.shieldMat.uniforms.uFill.value = u.songShield ? 0.42 : 0;
        (entry.shieldMat.uniforms.uColor.value as THREE.Color).set(u.songShield ? '#a80f45' : '#cfeaff');
        entry.shieldMat.blending = u.songShield ? THREE.NormalBlending : THREE.AdditiveBlending;
        entry.shieldMat.needsUpdate = true;
      }
      this.updateDomItems(entry, u.items);
    }

    // Hide bench units during combat check? Keep bench visible, only remove gone combat ghosts
    for (const [uid, entry] of this.unitVisuals) {
      if (entry.location === 'board' && !seen.has(uid) && !uid.startsWith('instrument_')) {
        this.removeUnitVisual(uid);
      }
    }
  }

  public syncLootOrbs(orbs: LootOrb[]): void {
    const activeIds = new Set<string>();
    for (const orb of orbs) {
      if (orb.collected) continue;
      activeIds.add(orb.id);
      if (this.orbVisuals.has(orb.id)) continue;

      const group = new THREE.Group();
      const pos = hexToWorld(orb.col, orb.row);
      // Authentic TFT loot orb palette: Gray(Common) / Blue(Rare) / Gold(Epic) / Prismatic(Iridescent)
      const palette =
        orb.rarity === 'prismatic'
          ? { color: '#7cf5f0', emissive: '#d678ff', ring: '#ffe066', ei: 0.95, beam: 0.28 }
          : orb.rarity === 'gold'
            ? { color: '#ffd24c', emissive: '#ff9d1a', ring: '#ffe88a', ei: 0.85, beam: 0.22 }
            : orb.rarity === 'blue'
              ? { color: '#4db3ff', emissive: '#1470f0', ring: '#88d0ff', ei: 0.72, beam: 0.16 }
              : { color: '#dde5ee', emissive: '#8fa0b5', ring: '#d8e0ea', ei: 0.52, beam: 0.1 };

      // Translucent glossy crystal orb shell (matches real TFT glowing glass orb look)
      const sphereMat = new THREE.MeshStandardMaterial({
        color: palette.color,
        emissive: palette.emissive,
        emissiveIntensity: palette.ei,
        roughness: 0.08,
        metalness: 0.28,
        transparent: true,
        opacity: 0.76,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), sphereMat);
      sphere.position.y = 0.56;

      // Bright incandescent inner energy core
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 12),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 }),
      );
      core.position.y = 0.56;

      // Ground halo pool & crisp rarity ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: palette.ring,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.72, 32), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;

      const glowPool = new THREE.Mesh(
        new THREE.CircleGeometry(0.86, 28),
        new THREE.MeshBasicMaterial({
          color: palette.emissive,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glowPool.rotation.x = -Math.PI / 2;
      glowPool.position.y = 0.06;

      // Soft vertical rarity light beacon so orbs read immediately across the board
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.34, orb.rarity === 'prismatic' ? 2.6 : orb.rarity === 'gold' ? 2.1 : 1.5, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: palette.ring,
          transparent: true,
          opacity: palette.beam,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      beam.position.y = orb.rarity === 'prismatic' ? 1.38 : orb.rarity === 'gold' ? 1.12 : 0.84;

      group.add(sphere, core, ring, glowPool, beam);

      // Swirling fresnel aura shell (custom shader) around the core sphere.
      const auraMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(palette.ring) },
          uOpacity: { value: orb.rarity === 'prismatic' ? 0.68 : 0.48 },
        },
        vertexShader: FRESNEL_VERTEX,
        fragmentShader: ORB_AURA_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const aura = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 18), auraMat);
      aura.position.y = 0.56;
      aura.renderOrder = 4;
      group.add(aura);

      if (orb.rarity === 'blue' || orb.rarity === 'gold' || orb.rarity === 'prismatic') {
        const outerHalo = new THREE.Mesh(
          new THREE.TorusGeometry(0.56, 0.032, 10, 32),
          new THREE.MeshBasicMaterial({ color: palette.ring, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        outerHalo.position.y = 0.56;
        outerHalo.rotation.x = Math.PI * 0.36;
        group.add(outerHalo);
      }
      if (orb.rarity === 'gold' || orb.rarity === 'prismatic') {
        const secondHalo = new THREE.Mesh(
          new THREE.TorusGeometry(0.66, 0.022, 10, 32),
          new THREE.MeshBasicMaterial({ color: orb.rarity === 'prismatic' ? '#d678ff' : '#fff0a8', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        secondHalo.position.y = 0.56;
        secondHalo.rotation.x = -Math.PI * 0.32;
        secondHalo.rotation.z = Math.PI * 0.2;
        group.add(secondHalo);
      }

      // Generous invisible hitbox (opacity: 0, NOT visible: false so Raycaster detects it!)
      const hitbox = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 10, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      hitbox.position.y = 0.55;
      group.add(hitbox);

      group.position.set(pos.x, 0.08, pos.z);
      group.traverse((ch) => {
        ch.userData = { kind: 'orb', orbId: orb.id };
      });
      this.scene.add(group);
      this.orbVisuals.set(orb.id, { group, rarity: orb.rarity, mat: sphereMat, ringMat, auraMat });
    }

    for (const [id, entry] of this.orbVisuals) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        this.orbVisuals.delete(id);
        this.orbCollectedGuard.delete(id);
      }
    }
  }

  public emitCombatEvent(ev: CombatEventVfx): void {
    if (ev.kind === 'spell' && ev.champId && SkillFx.has(ev.champId)) {
      // A champion's own skill: its bespoke look only. Damage is shown by separate 'number' events.
      this.skillFx.play(ev);
      if (ev.text && ev.champId.startsWith('fx_')) {
        this.spawnFloatingText(ev.toX, ev.toZ, ev.text, ev.champId === 'fx_gold' ? '#ffd36b' : ev.champId === 'fx_ricochet' ? '#ffa04d' : '#7cc4ff', false);
      }
      return;
    }
    if (ev.kind === 'attack' && ev.isRanged) {
      this.spawnProjectile(ev.fromX, ev.fromZ, ev.toX, ev.toZ, ev.color, 1.35);
    } else if (ev.kind === 'spell' && !ev.champId && !ev.spellKind) {
      // Item, trait and augment notices: a quiet pulse, so they never read as another skill.
      this.spawnRing(ev.toX, ev.toZ, ev.color, 2.2);
      this.spawnBurst(ev.toX, 0.9, ev.toZ, ev.color, 6);
    } else if (ev.kind === 'spell') {
      this.spawnZone(ev.toX, ev.toZ, ev.color, ev.isCrit ? 2.7 : 2.05);
      this.spawnRing(ev.toX, ev.toZ, ev.color, 3.2);
      this.spawnFlare(ev.toX, 1.0, ev.toZ, ev.color, ev.isCrit ? 3.8 : 2.8);
      this.spawnBurst(ev.toX, 0.9, ev.toZ, ev.color, 14);
      const c = ev.color || '#a855f7';
      // Per-spell silhouettes colored by the casting champion's signature palette.
      switch (ev.spellKind) {
        case 'arrow_volley':
          for (let i = -2; i <= 2; i++) {
            this.spawnProjectile(ev.fromX, ev.fromZ + i * 0.32, ev.toX, ev.toZ + i * 0.42, c, 1.05 + Math.abs(i) * 0.08);
          }
          this.spawnFlare(ev.toX, 1.35, ev.toZ, c, 3.6);
          this.spawnRing(ev.toX, ev.toZ, '#ffe9a8', 3.4);
          this.spawnBurst(ev.toX, 1.5, ev.toZ, '#ffe9a8', 14);
          break;
        case 'shadow_strike':
          this.spawnSlash(ev.fromX, ev.fromZ, ev.toX, ev.toZ, c);
          this.spawnSlash(ev.toX - 0.65, ev.toZ - 0.55, ev.toX + 0.65, ev.toZ + 0.55, '#f0e6ff');
          this.spawnFlare(ev.toX, 1.25, ev.toZ, c, 3.6);
          this.spawnRing(ev.toX, ev.toZ, c, 5.0);
          this.spawnBurst(ev.toX, 1.6, ev.toZ, c, 22);
          this.trauma = Math.min(1, this.trauma + 0.14);
          break;
        case 'arcane_nova':
          this.spawnSlash(ev.fromX, ev.fromZ, ev.toX, ev.toZ, c);
          this.spawnPillar(ev.toX, ev.toZ, c, 2.0, 4.2);
          this.spawnFlare(ev.toX, 1.45, ev.toZ, c, 4.2);
          this.spawnRing(ev.toX, ev.toZ, c, 5.8);
          this.spawnRing(ev.toX, ev.toZ, '#f0e6ff', 4.0);
          this.spawnBurst(ev.toX, 1.6, ev.toZ, '#e9d5ff', 18);
          break;
        case 'fire_pillar':
          this.spawnPillar(ev.toX, ev.toZ, c, 1.85, 5.0);
          this.spawnPillar(ev.toX, ev.toZ, '#fff0c2', 0.8, 4.2);
          this.spawnZone(ev.toX, ev.toZ, c, 3.1);
          this.spawnRing(ev.toX, ev.toZ, c, 5.2);
          this.spawnRing(ev.toX, ev.toZ, '#ffd452', 3.4);
          this.spawnBurst(ev.toX, 2.2, ev.toZ, c, 24);
          this.spawnBurst(ev.toX, 1.1, ev.toZ, '#fff0c2', 12);
          this.trauma = Math.min(1, this.trauma + 0.16);
          break;
        case 'heal_bloom':
          this.spawnPillar(ev.toX, ev.toZ, c, 1.6, 3.6);
          this.spawnZone(ev.toX, ev.toZ, '#64f090', 2.4);
          this.spawnRing(ev.toX, ev.toZ, c, 4.4);
          this.spawnRing(ev.toX, ev.toZ, '#d7ffea', 2.8);
          this.spawnBurst(ev.toX, 1.6, ev.toZ, '#b9ffd6', 20);
          break;
        case 'sun_spear':
          this.spawnSlash(ev.fromX, ev.fromZ, ev.toX, ev.toZ, c);
          this.spawnProjectile(ev.fromX, ev.fromZ, ev.toX, ev.toZ, c, 0.82);
          this.spawnPillar(ev.toX, ev.toZ, '#fff3b0', 1.1, 3.9);
          this.spawnFlare(ev.toX, 1.35, ev.toZ, '#ffe066', 3.8);
          this.spawnBurst(ev.toX, 1.3, ev.toZ, '#fff3b0', 20);
          break;
        case 'meteor_crash':
          this.spawnPillar(ev.toX, ev.toZ, c, 2.35, 5.8);
          this.spawnPillar(ev.toX, ev.toZ, '#fff3b0', 1.0, 5.0);
          this.spawnFlare(ev.toX, 1.5, ev.toZ, '#ffd452', 5.2);
          this.spawnRing(ev.toX, ev.toZ, c, 6.6);
          this.spawnRing(ev.toX, ev.toZ, '#ffd452', 4.6);
          this.spawnRing(ev.toX, ev.toZ, '#fff6d6', 2.8);
          this.spawnBurst(ev.toX, 2.6, ev.toZ, c, 28);
          this.trauma = Math.min(1, this.trauma + 0.3);
          break;
        case 'shield_slam':
          this.spawnSlash(ev.fromX, ev.fromZ, ev.toX, ev.toZ, c);
          this.spawnZone(ev.toX, ev.toZ, c, 2.6);
          this.spawnFlare(ev.toX, 1.15, ev.toZ, '#d7ecff', 3.4);
          this.spawnRing(ev.toX, ev.toZ, c, 4.9);
          this.spawnBurst(ev.toX, 1.0, ev.toZ, '#d7ecff', 20);
          this.trauma = Math.min(1, this.trauma + 0.14);
          break;
        default:
          this.spawnPillar(ev.toX, ev.toZ, c, 1.35, 3.2);
          break;
      }
      this.trauma = Math.min(1, this.trauma + 0.32);
    } else if (ev.kind === 'merge') {
      // Star-up combine: golden pillar flash, double shockwave rings and a dense star burst.
      this.spawnPillar(ev.toX, ev.toZ, '#ffd452', 1.5, 4.8);
      this.spawnFlare(ev.toX, 1.3, ev.toZ, '#fff3c4', 4.0);
      this.spawnZone(ev.toX, ev.toZ, '#ffd452', 2.0);
      this.spawnRing(ev.toX, ev.toZ, '#ffd452', 3.6);
      this.spawnRing(ev.toX, ev.toZ, '#fff3c4', 5.4);
      this.spawnBurst(ev.toX, 1.2, ev.toZ, '#ffd452', 28);
      this.spawnBurst(ev.toX, 2.0, ev.toZ, '#fff6d0', 12);
      this.trauma = Math.min(1, this.trauma + 0.42);
    } else if (ev.kind === 'quest') {
      // Prismatic quest complete: golden + prismatic shockwave and double burst.
      this.spawnPillar(ev.toX, ev.toZ, '#ffe066', 2.0, 5.4);
      this.spawnFlare(ev.toX, 1.5, ev.toZ, '#b78cff', 4.4);
      this.spawnZone(ev.toX, ev.toZ, '#ffe066', 3.0);
      this.spawnRing(ev.toX, ev.toZ, '#ffe066', 5.6);
      this.spawnRing(ev.toX, ev.toZ, '#b78cff', 4.2);
      this.spawnBurst(ev.toX, 1.3, ev.toZ, '#ffe066', 28);
      this.spawnBurst(ev.toX, 1.6, ev.toZ, '#6ff3ff', 18);
      this.trauma = Math.min(1, this.trauma + 0.45);
    } else if (ev.kind === 'hit') {
      if (ev.isCrit) this.spawnFlare(ev.toX, 1.0, ev.toZ, '#ffe08a', 2.1);
      this.spawnBurst(ev.toX, 0.9, ev.toZ, ev.color, ev.isCrit ? 10 : 5);
    } else if (ev.kind === 'heal') {
      this.spawnBurst(ev.toX, 0.85, ev.toZ, '#64f090', 7);
    } else if (ev.kind === 'death') {
      this.spawnBurst(ev.toX, 0.7, ev.toZ, ev.color, 12);
    }

    // Star-ups and quests speak for themselves; only numbers float over the board.
    if (ev.text && ev.kind !== 'merge' && ev.kind !== 'quest' && !(ev.kind === 'spell' && ev.champId)) {
      this.spawnFloatingText(ev.toX, ev.toZ, ev.text, ev.color, ev.isCrit);
    }
  }

  public triggerUnitSwing(uid: string): void {
    const entry = this.unitVisuals.get(uid);
    if (entry) entry.attackTimer = 0.34;
  }

  /** Scuttle Party encounter: show a roaming giant crab on the stage while PvE crab rounds are active. */
  public setScuttleActive(active: boolean): void {
    if (!this.scuttleGroup) {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#ff8a3d', roughness: 0.5, metalness: 0.1 });
      const shellMat = new THREE.MeshStandardMaterial({
        color: '#ffc06b',
        roughness: 0.35,
        metalness: 0.25,
        emissive: '#5a2400',
        emissiveIntensity: 0.35,
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), bodyMat);
      body.scale.set(1.15, 0.75, 1);
      body.position.y = 0.7;
      g.add(body);
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        shellMat,
      );
      shell.position.y = 0.92;
      g.add(shell);
      const eyeMat = new THREE.MeshStandardMaterial({ color: '#101820', emissive: '#101820' });
      for (const sx of [-0.28, 0.28]) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.38, 6), bodyMat);
        stalk.position.set(sx, 1.32, 0.25);
        g.add(stalk);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), eyeMat);
        eye.position.set(sx, 1.56, 0.28);
        g.add(eye);
      }
      const clawMat = new THREE.MeshStandardMaterial({ color: '#ff5d2e', roughness: 0.4 });
      for (const sx of [-0.92, 0.92]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 6), bodyMat);
        arm.position.set(sx, 0.62, 0.42);
        arm.rotation.z = sx > 0 ? 0.9 : -0.9;
        g.add(arm);
        const claw = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), clawMat);
        claw.scale.set(1.2, 0.7, 0.9);
        claw.position.set(sx * 1.35, 0.55, 0.58);
        g.add(claw);
      }
      g.position.set(0, 0.05, 3.4);
      g.visible = active;
      this.scene.add(g);
      this.scuttleGroup = g;
    }
    this.scuttleGroup.visible = active;
    if (active) audio.crab();
  }

  public cancelUnitCast(uid: string): void {
    const entry = this.unitVisuals.get(uid);
    if (!entry) return;
    entry.castTimer = 0;
    if (entry.rig.activeAction === 'cast') entry.rig.playAction('idle', 0.12);
  }

  public triggerUnitCast(uid: string, spellKind: SpellKind, lockSeconds?: number, variant?: CastVariant): void {
    const entry = this.unitVisuals.get(uid);
    if (!entry) return;
    entry.castKind = spellKind;
    entry.castDuration = lockSeconds && lockSeconds > 0 ? lockSeconds : 0.58;
    entry.castTimer = entry.castDuration;
    entry.castArc = variant?.arc ?? 0;
    entry.castFromClips = variant ? entry.rig.startCast(variant) : false;
    // Wind-up charge aura at caster's feet so every cast telegraphs cleanly before impact.
    const cx = entry.rig.root.position.x;
    const cz = entry.rig.root.position.z;
    const def = CHAMPIONS[entry.champId];
    const glow = def?.palette.glow ?? '#7cf5f0';
    const isHighCost = (def?.cost ?? 1) >= 4;
    this.spawnRing(cx, cz, glow, isHighCost ? 3.0 : 2.3);
    // Kept at ground level: a flare or pillar here would hide the champion's own wind-up.
    this.spawnBurst(cx, 0.4, cz, glow, isHighCost ? 14 : 9);
    if (isHighCost) {
      this.spawnRing(cx, cz, '#ffe9a8', 1.85);
    }
  }

  public triggerUnitFlash(uid: string): void {
    const entry = this.unitVisuals.get(uid);
    if (entry) entry.flashTimer = 0.14;
  }

  /** Star-up: the consumed copies spiral into the surviving champion before the golden burst. */
  public playMergeSuck(
    targetUid: string,
    champId: string,
    newStar: 2 | 3 | 4,
    target: { x: number; z: number },
    sources: Array<{ x: number; z: number }>,
  ): void {
    const ghostStar = Math.max(1, newStar - 1) as 1 | 2 | 3 | 4;
    const def = CHAMPIONS[champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
    sources.forEach((src, i) => {
      const rig = buildChampionRig(champId, ghostStar, 'player', this.textures.contactShadow);
      rig.root.position.set(src.x, 0.12, src.z);
      rig.root.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(rig.root);
      this.spawnRing(src.x, src.z, '#ffe6a3', 1.1);
      const anim: SuckAnim = {
        obj: rig.root,
        t: 0,
        duration: 0.52 + i * 0.05,
        from: rig.root.position.clone(),
        toX: target.x,
        toZ: target.z,
        toY: 1.2,
        followTactician: false,
        spiral: 0.95,
        arc: 0.85,
        spin: 15,
        startScale: rig.baseScale * Math.min(1.35, 1.0 + (def.cost - 1) * 0.04),
        endScale: rig.baseScale * 0.04,
        color: '#ffd452',
      };
      this.suckAnims.push(anim);
    });
    if (sources.length === 0) {
      this.spawnRing(target.x, target.z, '#ffd452', 2.2);
      this.spawnBurst(target.x, 1.3, target.z, '#ffd452', 18);
    }
    // Funnel glow at the surviving champion while copies are pulled in.
    const funnel = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.0, 24),
      new THREE.MeshBasicMaterial({
        color: '#ffd452',
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    funnel.rotation.x = -Math.PI / 2;
    funnel.position.set(target.x, 0.16, target.z);
    this.scene.add(funnel);
    const targetEntry = this.unitVisuals.get(targetUid);
    if (targetEntry) targetEntry.starPulse = 1;
    const funnelAnim: SuckAnim = {
      obj: funnel,
      t: 0,
      duration: 0.68,
      from: funnel.position.clone(),
      toX: target.x,
      toZ: target.z,
      toY: 0.16,
      followTactician: false,
      spiral: 0,
      arc: 0,
      spin: 9,
      startScale: 1.15,
      endScale: 0.55,
      color: '#ffd452',
      onDone: () => {
        this.spawnZone(target.x, target.z, '#ffd452', 1.9);
        this.spawnRing(target.x, target.z, '#fff3c4', 4.0);
        this.spawnBurst(target.x, 1.7, target.z, '#fff6d0', 16);
      },
    };
    this.suckAnims.push(funnelAnim);
  }

  /** Carousel pick: the champion (and its held item) is sucked out of the ring into the Tactician. */
  public playCarouselSuck(offerId: string): void {
    const idx = this.carouselUnits.findIndex((cu) => cu.offerId === offerId);
    if (idx === -1) return;
    const cu = this.carouselUnits[idx];
    this.carouselUnits.splice(idx, 1);

    const pull = (obj: THREE.Object3D, isItem: boolean) => {
      this.scene.attach(obj);
      obj.rotation.z = 0;
      const from = obj.position.clone();
      const anim: SuckAnim = {
        obj,
        t: 0,
        duration: isItem ? 0.56 : 0.5,
        from,
        toX: 0,
        toZ: 0,
        toY: 1.1,
        followTactician: true,
        spiral: isItem ? 1.0 : 0.7,
        arc: isItem ? 1.1 : 0.65,
        spin: isItem ? 16 : 10,
        startScale: isItem ? 1 : Math.min(1.35, cu.rig.baseScale * 1.15),
        endScale: isItem ? 0.08 : cu.rig.baseScale * 0.03,
        color: isItem ? '#ffd452' : '#b78cff',
        onDone: isItem
          ? undefined
          : () => {
              this.spawnBurst(this.tactician.position.x, 1.2, this.tactician.position.z, '#ffd452', 20);
              this.spawnRing(this.tactician.position.x, this.tactician.position.z, '#ffe6a3', 2.2);
            },
      };
      this.suckAnims.push(anim);
    };
    pull(cu.rig.root, false);
    pull(cu.itemMesh, true);
  }

  /** Loot orb pickup: the orb flies into the Tactician and pops. */
  public playOrbSuck(orbId: string): void {
    const entry = this.orbVisuals.get(orbId);
    if (!entry) return;
    this.orbVisuals.delete(orbId);
    const color = `#${entry.mat.color.getHexString()}`;
    const anim: SuckAnim = {
      obj: entry.group,
      t: 0,
      duration: 0.42,
      from: entry.group.position.clone(),
      toX: 0,
      toZ: 0,
      toY: 1.0,
      followTactician: true,
      spiral: 0.45,
      arc: 1.2,
      spin: 20,
      startScale: 1,
      endScale: 0.06,
      color,
      onDone: () => {
        this.spawnBurst(this.tactician.position.x, 1.1, this.tactician.position.z, color, 18);
        this.spawnRing(this.tactician.position.x, this.tactician.position.z, color, 2.0);
      },
    };
    this.suckAnims.push(anim);
  }

  /** Item equip: the item is pulled into the champion's chest with an absorb flash. */
  public playEquipSuck(uid: string, color: string): void {
    const entry = this.unitVisuals.get(uid);
    if (!entry || !entry.alive) return;
    const x = entry.rig.root.position.x;
    const z = entry.rig.root.position.z;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.25,
      metalness: 0.75,
      roughness: 0.2,
    });
    const gem = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 20), mat);
    ring.rotation.x = Math.PI / 2;
    gem.add(core, ring);
    gem.position.set(x + 0.5, 3.4, z + 0.5);
    gem.userData = { kind: 'vfx' };
    this.scene.add(gem);
    const anim: SuckAnim = {
      obj: gem,
      t: 0,
      duration: 0.38,
      from: gem.position.clone(),
      toX: x,
      toZ: z,
      toY: 1.45,
      followTactician: false,
      spiral: 0.65,
      arc: 0.25,
      spin: 13,
      startScale: 1.15,
      endScale: 0.05,
      color,
      onDone: () => {
        entry.flashTimer = 0.14;
        this.spawnRing(x, z, color, 1.7);
        this.spawnBurst(x, 1.3, z, color, 10);
      },
    };
    this.suckAnims.push(anim);
  }

  private spawnProjectile(fromX: number, fromZ: number, toX: number, toZ: number, color: string, arc: number): void {
    const p = this.projectiles.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.fromX = fromX;
    p.fromZ = fromZ;
    p.toX = toX;
    p.toZ = toZ;
    p.t = 0;
    p.arc = arc;
    p.speed = 3.2;
    (p.mesh.material as THREE.MeshBasicMaterial).color.set(color);
    p.mesh.position.set(fromX, 1.4, fromZ);
    p.mesh.visible = true;
  }

  private spawnPillar(x: number, z: number, color: string, maxRadius: number, height: number): void {
    const p = this.pillarVfxPool.find((item) => !item.active);
    if (!p) return;
    p.active = true;
    p.t = 0;
    p.maxRadius = maxRadius;
    p.height = height;
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(color);
    mat.opacity = 0.72;
    p.mesh.position.set(x, 0.08, z);
    p.mesh.scale.set(0.35, 0.25, 0.35);
    p.mesh.visible = true;
  }

  private spawnSlash(fromX: number, fromZ: number, toX: number, toZ: number, color: string): void {
    const s = this.slashVfxPool.find((item) => !item.active);
    if (!s) return;
    s.active = true;
    s.t = 0;
    s.startAngle = Math.atan2(toX - fromX, toZ - fromZ) - 0.65;
    const mat = s.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(color);
    mat.opacity = 0.95;
    s.mesh.position.set(toX, 1.05, toZ);
    s.mesh.rotation.set(0.18, s.startAngle, 0.14);
    s.mesh.scale.setScalar(0.8);
    s.mesh.visible = true;
  }

  private spawnFlare(x: number, y: number, z: number, color: string, maxScale: number): void {
    const f = this.flareVfxPool.find((item) => !item.active);
    if (!f) return;
    f.active = true;
    f.t = 0;
    f.maxScale = maxScale;
    const mat = f.sprite.material as THREE.SpriteMaterial;
    mat.color.set(color);
    mat.opacity = 0.95;
    f.sprite.position.set(x, y, z);
    f.sprite.scale.setScalar(maxScale * 0.45);
    f.sprite.visible = true;
  }

  private spawnRing(x: number, z: number, color: string, maxScale: number): void {
    const r = this.ringVfxPool.find((item) => !item.active);
    if (!r) return;
    r.active = true;
    r.t = 0;
    r.maxScale = maxScale;
    const mat = r.mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(color);
    mat.opacity = 0.9;
    r.mesh.position.set(x, 0.16, z);
    r.mesh.scale.setScalar(0.3);
    r.mesh.visible = true;
  }

  private spawnZone(x: number, z: number, color: string, radius: number): void {
    const zone = this.zonePool.find((item) => !item.active);
    if (!zone) return;
    zone.active = true;
    zone.t = 0;
    (zone.mesh.material as THREE.MeshBasicMaterial).color.set(color);
    (zone.mesh.material as THREE.MeshBasicMaterial).opacity = 0.3;
    (zone.ring.material as THREE.MeshBasicMaterial).color.set(color);
    (zone.ring.material as THREE.MeshBasicMaterial).opacity = 0.9;
    zone.mesh.position.set(x, 0.105, z);
    zone.mesh.scale.setScalar(radius);
    zone.ring.scale.setScalar(1);
    zone.ring.rotation.y = 0;
    zone.mesh.visible = true;
  }

  private spawnBurst(x: number, y: number, z: number, hexColor: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 4.2;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = Math.cos(angle) * spd;
      p.vy = 2.4 + Math.random() * 3.8;
      p.vz = Math.sin(angle) * spd;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.28;
      p.scale = 0.65 + Math.random() * 0.7;
      p.color.set(hexColor);
    }
  }

  private spawnFloatingText(x: number, z: number, text: string, color: string, isCrit = false): void {
    this._vec3.set(x, 2.95, z).project(this.camera);
    if (this._vec3.z < -1 || this._vec3.z > 1) return;
    const w = this.hudOverlayEl.clientWidth || window.innerWidth;
    const h = this.hudOverlayEl.clientHeight || window.innerHeight;
    const sx = (this._vec3.x * 0.5 + 0.5) * w;
    const sy = (-this._vec3.y * 0.5 + 0.5) * h;

    const el = document.createElement('div');
    el.className = `dmg-pop${isCrit ? ' dmg-pop-crit' : ''} font-num font-bold pointer-events-none`;
    el.style.position = 'absolute';
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.style.color = color;
    el.style.fontSize = isCrit ? '23px' : '14px';
    el.style.letterSpacing = isCrit ? '-0.5px' : '';
    el.style.textShadow = isCrit
      ? '0 2px 6px rgba(0,0,0,0.96), 0 0 12px rgba(0,0,0,0.6)'
      : '0 2px 5px rgba(0,0,0,0.92)';
    el.textContent = text;
    this.hudOverlayEl.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, isCrit ? 980 : 860);
  }

  private attachDomBar(entry: UnitVisualEntry): void {
    const def = CHAMPIONS[entry.champId];
    const bar = document.createElement('div');
    bar.style.position = 'absolute';
    bar.style.width = `${60 + entry.star * 6}px`;
    bar.style.transform = 'translate(-50%, -100%)';
    bar.style.pointerEvents = 'none';
    if (entry.champId.startsWith('prop_')) bar.style.visibility = 'hidden';

    const itemRow = document.createElement('div');
    itemRow.style.display = 'none';
    itemRow.style.justifyContent = 'flex-start';
    itemRow.style.alignItems = 'center';
    itemRow.style.gap = '2px';
    itemRow.style.marginTop = '2px';
    itemRow.style.paddingLeft = def?.isPvE ? '0' : '12px';
    itemRow.style.minHeight = '14px';

    const stars = document.createElement('div');
    stars.style.fontSize = '9px';
    stars.style.lineHeight = '12px';
    stars.style.textAlign = 'center';
    stars.style.fontWeight = '900';
    stars.style.letterSpacing = '-0.05em';
    stars.style.textShadow = '0 1px 2px rgba(0,0,0,0.95)';
    stars.style.color = entry.star >= 4 ? '#1e1606' : '#fff8e0';
    stars.textContent = def?.isPvE ? '' : '★'.repeat(entry.star);


    const hpRow = document.createElement('div');
    hpRow.style.display = 'flex';
    hpRow.style.alignItems = 'stretch';
    hpRow.style.gap = '0px';

    stars.style.flexShrink = '0';
    stars.style.minWidth = def?.isPvE ? '0' : '13px';
    stars.style.height = def?.isPvE ? '0' : '13px';
    stars.style.display = def?.isPvE ? 'none' : 'flex';
    stars.style.alignItems = 'center';
    stars.style.justifyContent = 'center';
    stars.style.padding = def?.isPvE ? '0' : '0 2px';
    stars.style.background =
      entry.star >= 4
        ? 'linear-gradient(135deg, #f4f0ff, #b78cff 35%, #6ff3ff 65%, #ffe066)'
        : entry.star === 3
          ? 'linear-gradient(180deg, #ffd859, #c89020)'
          : entry.star === 2
            ? 'linear-gradient(180deg, #dce8f2, #93a8bc)'
            : 'linear-gradient(180deg, #b87e4b, #6f421d)';
    stars.style.border = '1px solid rgba(0, 0, 0, 0.92)';
    stars.style.borderRight = 'none';
    stars.style.clipPath = 'polygon(25% 0%, 100% 0%, 100% 100%, 25% 100%, 0% 50%)';

    const hpFrame = document.createElement('div');
    hpFrame.style.flex = '1';
    hpFrame.style.minWidth = '0';

    const hpTrack = document.createElement('div');
    hpTrack.style.height = '8px';
    hpTrack.style.background = 'rgba(5, 10, 14, 0.96)';
    hpTrack.style.border = '1px solid rgba(0,0,0,0.92)';
    hpTrack.style.position = 'relative';
    hpTrack.style.overflow = 'hidden';

    const hpFill = document.createElement('div');
    hpFill.style.height = '100%';
    hpFill.style.width = '100%';
    hpFill.style.background =
      entry.team === 'player'
        ? 'linear-gradient(180deg, #4df052 0%, #24ab2e 100%)'
        : 'linear-gradient(180deg, #e84848 0%, #ab1f1f 100%)';

    const hpTicks = document.createElement('div');
    hpTicks.style.position = 'absolute';
    hpTicks.style.inset = '0';
    hpTicks.style.pointerEvents = 'none';

    const shieldFill = document.createElement('div');
    shieldFill.style.position = 'absolute';
    shieldFill.style.top = '0';
    shieldFill.style.right = '0';
    shieldFill.style.height = '100%';
    shieldFill.style.width = '0%';
    shieldFill.style.background = '#e6f4ff';

    hpTrack.appendChild(hpFill);
    hpTrack.appendChild(shieldFill);
    hpTrack.appendChild(hpTicks);

    const manaTrack = document.createElement('div');
    manaTrack.style.height = '4px';
    manaTrack.style.background = 'rgba(5, 10, 16, 0.94)';
    manaTrack.style.border = '1px solid rgba(0,0,0,0.85)';
    manaTrack.style.borderTop = 'none';

    const manaFill = document.createElement('div');
    manaFill.style.height = '100%';
    manaFill.style.width = '0%';
    manaFill.style.background = 'linear-gradient(180deg, #60d6ff 0%, #1d86e0 100%)';
    manaTrack.appendChild(manaFill);

    hpFrame.appendChild(hpTrack);
    hpFrame.appendChild(manaTrack);
    hpRow.appendChild(stars);
    hpRow.appendChild(hpFrame);
    bar.appendChild(hpRow);
    // Items sit directly BELOW the HP/mana bar, matching real TFT HUD layout.
    bar.appendChild(itemRow);
    this.hudOverlayEl.appendChild(bar);

    entry.domBar = bar;
    entry.domItemRow = itemRow;
    entry.domHpFill = hpFill;
    entry.domHpTicks = hpTicks;
    entry.domTickHp = undefined; // force the ticks to be drawn on the new bar
    entry.domShieldFill = shieldFill;
    entry.domManaFill = manaFill;
    entry.domStars = stars;
  }

  private updateDomBarStars(entry: UnitVisualEntry): void {
    if (!entry.domStars) return;
    const def = CHAMPIONS[entry.champId];
    entry.domStars.textContent = def?.isPvE ? '' : '★'.repeat(entry.star);
    entry.domStars.style.display = def?.isPvE ? 'none' : 'flex';
    entry.domStars.style.color = entry.star >= 4 ? '#1e1606' : '#fff8e0';
    entry.domStars.style.background =
      entry.star >= 4
        ? 'linear-gradient(135deg, #f4f0ff, #b78cff 35%, #6ff3ff 65%, #ffe066)'
        : entry.star === 3
          ? 'linear-gradient(180deg, #ffd859, #c89020)'
          : entry.star === 2
            ? 'linear-gradient(180deg, #dce8f2, #93a8bc)'
            : 'linear-gradient(180deg, #bd824d, #7a4c26)';
    if (entry.domBar) entry.domBar.style.width = `${60 + entry.star * 6}px`;
  }

  private updateDomItems(entry: UnitVisualEntry, items: ItemId[]): void {
    const row = entry.domItemRow;
    if (!row) return;
    const signature = items.join('|');
    if (entry.domItemSignature === signature) return;
    entry.domItemSignature = signature;
    row.replaceChildren();
    row.style.display = items.length > 0 ? 'flex' : 'none';
    for (const itemId of items.slice(0, 3)) {
      const item = ITEMS[itemId];
      if (!item) continue;
      const icon = document.createElement('img');
      icon.width = 16;
      icon.height = 16;
      icon.alt = item.name;
      icon.title = item.name;
      icon.draggable = false;
      icon.style.width = '16px';
      icon.style.height = '16px';
      icon.style.objectFit = 'cover';
      icon.style.border = `1px solid #d4b262`;
      icon.style.boxShadow = '0 1px 3px rgba(0,0,0,0.85)';
      icon.style.background = 'rgba(5, 11, 18, 0.95)';
      if (item.iconUrl) icon.src = item.iconUrl;
      row.appendChild(icon);
    }
  }

  private ensureItemTargetGlow(entry: UnitVisualEntry): void {
    if (entry.itemGlow) return;
    const geo = new THREE.RingGeometry(0.75, 1.06, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffd452',
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.13;
    mesh.renderOrder = 3;
    entry.rig.root.add(mesh);
    entry.itemGlow = mesh;
  }

  public removeUnitVisual(uid: string): void {
    const entry = this.unitVisuals.get(uid);
    if (!entry) return;
    this.scene.remove(entry.rig.root);
    entry.domBar?.remove();
    this.unitVisuals.delete(uid);
  }

  private updatePointer(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this._pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  /** Bench champions can be moved and sold at any time, fielded ones only outside a fight. */
  private canDrag(uid: string): boolean {
    const entry = this.unitVisuals.get(uid);
    return entry?.team === 'player' && ((this.currentPhase !== 'combat' && this.currentPhase !== 'resolution') || entry.location === 'bench');
  }

  private beginDrag(uid: string, x: number, y: number): void {
    this.dragUid = uid;
    this.dragStartX = x;
    this.dragStartY = y;
    this.dragMoved = false;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || this.isTitleScreen) return;
    // Ignore extra fingers while one touch is already active.
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.activePointerId = e.pointerId;
    this.updatePointer(e.clientX, e.clientY);
    this._raycaster.setFromCamera(this._pointer, this.camera);

    // 1. Carousel: clicking a champion makes the Tactician run over; the champion is grabbed on touch.
    if (this.carouselActive) {
      const hits = this._raycaster.intersectObjects(this.carouselGroup.children, true);
      for (const h of hits) {
        if (h.object.userData?.kind === 'carousel' && h.object.userData.offerId) {
          this.callbacks.onCarouselTarget(h.object.userData.offerId);
          return;
        }
      }
      return;
    }

    // 2. Loot orbs picking
    if (this.orbVisuals.size > 0) {
      const orbObjs = Array.from(this.orbVisuals.values()).map((o) => o.group);
      const hits = this._raycaster.intersectObjects(orbObjs, true);
      for (const h of hits) {
        if (h.object.userData?.kind === 'orb' && h.object.userData.orbId) {
          const pos = this.orbVisuals.get(h.object.userData.orbId)?.group.position;
          if (pos) this.tacticianTarget.set(pos.x, 0, pos.z);
          this.callbacks.onPickupOrb(h.object.userData.orbId);
          return;
        }
      }
    }

    // 3. Unit picking / dragging / item equipping
    const unitRoots = Array.from(this.unitVisuals.values())
      .filter((u) => u.alive)
      .map((u) => u.rig.root);
    const hits = this._raycaster.intersectObjects(unitRoots, true);
    for (const h of hits) {
      if (h.object.userData?.kind === 'unit' && h.object.userData.uid) {
        const uid = h.object.userData.uid as string;
        const team = h.object.userData.team as 'player' | 'enemy';
        if (team === 'player' && this.hasSelectedItem) {
          this.callbacks.onEquipOnUnit(uid);
          return;
        }
        this.callbacks.onSelectUnit(uid);
        if (team === 'player' && this.canDrag(uid)) {
          this.beginDrag(uid, e.clientX, e.clientY);
        }
        return;
      }
    }

    // 3b. Screen-space projection fallback: forgiving tap/click target on both touch and desktop
    // (avoids clicking through skinny .skn limbs and accidentally moving the Tactician).
    const isTouch = this.isTouchDevice || e.pointerType === 'touch';
    const pickedUid = this.getUnitAtScreenPoint(e.clientX, e.clientY, isTouch ? undefined : 56);
    if (pickedUid) {
      if (this.hasSelectedItem) {
        this.callbacks.onEquipOnUnit(pickedUid);
        return;
      }
      this.callbacks.onSelectUnit(pickedUid);
      if (this.canDrag(pickedUid)) {
        this.beginDrag(pickedUid, e.clientX, e.clientY);
      }
      return;
    }

    // 4. Tactician move click on ground plane during idle planning (plus generous near-orb pickup!)
    if (this.currentPhase === 'planning' && this._raycaster.ray.intersectPlane(this.dragPlane, this._hitPoint)) {
      this.callbacks.onSelectUnit(null);
      if (Math.abs(this._hitPoint.x) < 9 && Math.abs(this._hitPoint.z) < 9.5) {
        const tx = THREE.MathUtils.clamp(this._hitPoint.x, -8.2, 8.2);
        const tz = THREE.MathUtils.clamp(this._hitPoint.z, -7.8, 8.6);
        this.tacticianTarget.set(tx, 0, tz);

        // If the player clicked near any loot orb, trigger immediate pickup too
        for (const [orbId, orbEntry] of this.orbVisuals) {
          if (this.orbCollectedGuard.has(orbId)) continue;
          const d = Math.hypot(orbEntry.group.position.x - tx, orbEntry.group.position.z - tz);
          if (d < 1.45) {
            this.orbCollectedGuard.add(orbId);
            this.callbacks.onPickupOrb(orbId);
            return;
          }
        }
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    if (!this.dragUid) {
      if (this.hoverHexMesh.visible) this.hoverHexMesh.visible = false;
      // TFT hotkeys (E sell, W bench) act on the unit under the cursor.
      if (e.pointerType === 'mouse') {
        this.callbacks.onHoverUnit?.(e.target === this.renderer.domElement ? this.getUnitAtScreenPoint(e.clientX, e.clientY) : null);
      }
      return;
    }
    const entry = this.unitVisuals.get(this.dragUid);
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!entry || rect.width <= 0 || rect.height <= 0) return;
    // Dead zone: a tap selects the champion without moving it.
    if (
      !this.dragMoved &&
      Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) <
        (e.pointerType === 'touch' ? 10 : 5)
    ) {
      return;
    }
    this.dragMoved = true;
    const overSell = this.isPointInSellZone(e.clientX, e.clientY);
    this.callbacks.onDragStateChange?.(this.dragUid, overSell);
    // Finger occlusion compensation: show the dragged champion above the touch point.
    const touchLift = e.pointerType === 'touch' ? Math.min(56, rect.height * 0.14) : 0;
    const py = e.clientY - touchLift;
    // Lightweight drag projection: skip full raycaster setup on every touch move.
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((py - rect.top) / rect.height) * 2 + 1;
    this._vec3.set(nx, ny, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    if (this._vec3.y < -0.0001) {
      const t = (this.camera.position.y - 0.95) / -this._vec3.y;
      const px = THREE.MathUtils.clamp(this.camera.position.x + this._vec3.x * t, -9.2, 9.2);
      const pz = THREE.MathUtils.clamp(this.camera.position.z + this._vec3.z * t, -9.6, 9.8);
      entry.rig.root.position.set(px, 0.95, pz);
    }

    // Show target hex glow (projected nearest hex pick avoids raycasting 28 meshes per move)
    this.updatePointer(e.clientX, py);
    let best: { col: number; row: number; d: number } | null = null;
    for (const h of this.hexMeshes) {
      if (!isPlayerHex(h.col, h.row)) continue;
      const hp = h.mesh.position;
      this._vec3.set(hp.x, hp.y, hp.z).project(this.camera);
      const sx = rect.left + (this._vec3.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-this._vec3.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(sx - e.clientX, sy - py);
      if (!best || d < best.d) best = { col: h.col, row: h.row, d };
    }
    if (best && best.d <= Math.max(46, rect.width * 0.07)) {
      const p = hexToWorld(best.col, best.row);
      this.hoverHexMesh.position.set(p.x, 0.11, p.z);
      this.hoverHexMesh.visible = true;
    } else {
      this.hoverHexMesh.visible = false;
    }
  };

  // Resolve a board/bench drop from the dragged champion's current world position (touch friendly).
  private resolveDropTarget(): { location: 'board'; col: number; row: number } | { location: 'bench'; benchIndex: number } | null {
    const entry = this.dragUid ? this.unitVisuals.get(this.dragUid) : null;
    if (!entry) return null;
    const x = entry.rig.root.position.x;
    const z = entry.rig.root.position.z;
    let bestHex: { col: number; row: number; d: number } | null = null;
    for (const h of this.hexMeshes) {
      if (!isPlayerHex(h.col, h.row)) continue;
      const p = hexToWorld(h.col, h.row);
      const d = Math.hypot(p.x - x, p.z - z);
      if (!bestHex || d < bestHex.d) bestHex = { col: h.col, row: h.row, d };
    }
    if (bestHex && bestHex.d <= 1.15) {
      return { location: 'board', col: bestHex.col, row: bestHex.row };
    }
    let bestBench: { index: number; d: number } | null = null;
    for (const b of this.benchMeshes) {
      if (b.side !== 'player') continue;
      const d = Math.hypot(b.mesh.position.x - x, b.mesh.position.z - z);
      if (!bestBench || d < bestBench.d) bestBench = { index: b.index, d };
    }
    if (bestBench && bestBench.d <= 1.35) {
      return { location: 'bench', benchIndex: bestBench.index };
    }
    return null;
  }

  private isPointInSellZone(clientX: number, clientY: number): boolean {
    const dock = document.querySelector('[data-testid="shop-dock"] .shop-dock-shell');
    if (dock) {
      const r = dock.getBoundingClientRect();
      return clientX >= r.left - 16 && clientX <= r.right + 16 && clientY >= r.top - 12 && clientY <= r.bottom + 16;
    }
    return clientY >= window.innerHeight - 135;
  }

  private handlePointerCancel = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    this.dragUid = null;
    this.dragMoved = false;
    this.hoverHexMesh.visible = false;
    this.callbacks.onDragStateChange?.(null, false);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    if (!this.dragUid) return;
    const uid = this.dragUid;
    this.hoverHexMesh.visible = false;
    this.callbacks.onDragStateChange?.(null, false);
    if (!this.dragMoved) {
      // Tap only: keep the champion selected, do not move it to the hex under the finger.
      this.dragUid = null;
      return;
    }

    // Drag-to-sell onto the shop dock (works on both mobile touch and desktop mouse).
    if (this.isPointInSellZone(e.clientX, e.clientY) && this.callbacks.onSellUnit && !uid.startsWith('instrument_')) {
      this.dragUid = null;
      this.callbacks.onSellUnit(uid);
      return;
    }

    const rect = this.renderer.domElement.getBoundingClientRect();
    const touchLift = e.pointerType === 'touch' && rect.height > 0 ? Math.min(56, rect.height * 0.14) : 0;
    this.updatePointer(e.clientX, e.clientY - touchLift);
    this._raycaster.setFromCamera(this._pointer, this.camera);

    // Raycast first for precise drops, then fall back to nearest-tile proximity.
    const hexHits = this._raycaster.intersectObjects(this.getPlayerHexMeshes(), false);
    if (hexHits.length > 0) {
      const { col, row } = hexHits[0].object.userData;
      this.dragUid = null;
      this.callbacks.onMoveUnit(uid, { location: 'board', col, row });
      return;
    }
    const benchHits = this._raycaster.intersectObjects(this.getPlayerBenchMeshes(), false);
    if (benchHits.length > 0) {
      const { index } = benchHits[0].object.userData;
      this.dragUid = null;
      this.callbacks.onMoveUnit(uid, { location: 'bench', benchIndex: index });
      return;
    }
    const prox = this.resolveDropTarget();
    this.dragUid = null;
    if (prox) {
      this.callbacks.onMoveUnit(uid, prox);
      return;
    }
    // Invalid drop: animateScene lerps the champion smoothly back to targetX/targetZ.
  };

  /** HDR bloom + ACES output pass (desktop GPUs only; SwiftShader stays on direct render). */
  private setupPostProcessing(width: number, height: number): void {
    if (this.isSoftwareGl || this.composer) return;
    try {
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(this.currentPixelRatio);
      composer.setSize(width, height);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.12, 0.32, 0.92);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  /** Lazily creates the hex-pattern shield bubble attached to a unit's rig root. */
  private ensureShieldMesh(entry: UnitVisualEntry): void {
    if (entry.shieldMesh) return;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#cfeaff') },
        uOpacity: { value: 0.4 },
        uFill: { value: 0 },
      },
      vertexShader: FRESNEL_VERTEX,
      fragmentShader: HEX_SHIELD_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 28, 22), mat);
    mesh.position.y = 1.05;
    mesh.renderOrder = 6;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.userData = { kind: 'unit', uid: entry.uid, team: entry.team };
    entry.rig.root.add(mesh);
    entry.shieldMesh = mesh;
    entry.shieldMat = mat;
  }

  private handleResize(): void {
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.overlayW = this.hudOverlayEl.clientWidth || width;
    this.overlayH = this.hudOverlayEl.clientHeight || height;
    this.fitCameraProjection(width, height);
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(this.currentPixelRatio);
      this.composer.setSize(width, height);
    }
  }

  private fitCameraProjection(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    // Skip simulation + rendering while the tab is hidden to keep CPU/GPU idle.
    if (this.hidden) {
      this.frameId = requestAnimationFrame(this.loop);
      return;
    }
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    this.lastTime = now;
    this.elapsed += dt;

    // Adaptive resolution: lower pixel ratio when frames run slow, restore it when there is headroom.
    if (!this.isSoftwareGl) {
      this.fpsAccum += Math.min(0.25, rawDt);
      this.fpsFrames += 1;
      if (this.fpsFrames >= 45) {
        const avg = this.fpsAccum / this.fpsFrames;
        this.fpsAccum = 0;
        this.fpsFrames = 0;
        const cap = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
        if (avg > 0.03 && this.currentPixelRatio > 1) {
          this.currentPixelRatio = Math.max(1, this.currentPixelRatio - 0.5);
          this.renderer.setPixelRatio(this.currentPixelRatio);
          this.handleResize();
        } else if (avg < 0.018 && this.currentPixelRatio < cap) {
          this.currentPixelRatio = Math.min(cap, this.currentPixelRatio + 0.5);
          this.renderer.setPixelRatio(this.currentPixelRatio);
          this.handleResize();
        }
      }
    }

    this.onTickCallback(dt);
    this.animateScene(dt);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    this.updateDomOverlays();

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private animateScene(dt: number): void {
    // 1. Camera damping + presets
    if (this.isTitleScreen) {
      const a = this.elapsed * 0.16;
      this._camPos.set(Math.sin(a) * 21.5, 15.5, Math.cos(a) * 20.5);
      this._camLook.set(0, 0.4, 0);
    } else if (this.carouselActive) {
      // Shared draft: move the camera smoothly into the dedicated carousel island view.
      this._camPos.set(0, 11.2, 10.6);
      this._camLook.set(0, 0.85, 0);
    } else if (this.cameraPreset === 'close') {
      // Closer action framing that still keeps the player's bench above the Shop Dock.
      this._camPos.set(0, 15.2, 16.8);
      this._camLook.set(0, 0.1, 3.0);
    } else if (this.cameraPreset === 'orbit') {
      const a = this.elapsed * 0.22;
      this._camPos.set(Math.sin(a) * 19.5, 15.5, Math.cos(a) * 19);
      this._camLook.set(0, 0.2, 1.2);
    } else {
      this._camPos.set(0, 21.5, 22.8);
      this._camLook.set(0, 0, 2.8);
    }

    // Subtle trauma camera shake on big spells/merges
    this.trauma = Math.max(0, this.trauma - dt * 1.8);
    const shake = this.trauma * this.trauma * 0.35;
    if (shake > 0.001) {
      this._camPos.x += (Math.random() - 0.5) * shake;
      this._camPos.y += (Math.random() - 0.5) * shake;
    }

    const k = 1 - Math.exp(-5.5 * dt);
    this.camera.position.lerp(this._camPos, k);
    this.camera.lookAt(this._camLook);

    // Shared draft hides the board units so the carousel island is the focus.
    if (this.carouselActive) {
      for (const u of this.unitVisuals.values()) {
        if (u.rig.root.visible) u.rig.root.visible = false;
      }
    }

    // Animated hex tile highlight shaders (hover cyan / selected gold).
    (this.hoverHexMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = this.elapsed;
    (this.selectedHexMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = this.elapsed;

    // Smooth hex grid visibility: crisp in planning (brighter while dragging), clean dirt arena in combat/carousel.
    if (this.hexMatPlayer && this.hexMatEnemy) {
      const showGrid = !this.isTitleScreen && !this.carouselActive && this.currentPhase === 'planning';
      const targetP = showGrid ? (this.dragUid ? 0.48 : 0.36) : 0;
      const targetE = showGrid ? (this.dragUid ? 0.24 : 0.22) : 0;
      const hk = 1 - Math.exp(-9 * dt);
      this.hexMatPlayer.opacity += (targetP - this.hexMatPlayer.opacity) * hk;
      this.hexMatEnemy.opacity += (targetE - this.hexMatEnemy.opacity) * hk;
    }

    // 1b. Ambient arena life: flickering torch flames/lights, shimmering pond, and spell AoE zones
    for (const f of this.flameMeshes) {
      const flick =
        Math.sin(this.elapsed * 9.5 + f.phase) * 0.55 +
        Math.sin(this.elapsed * 18.7 + f.phase * 2.3) * 0.45;
      f.mesh.scale.set(f.baseScale * (0.72 - flick * 0.06), f.baseScale * (1.28 + flick * 0.22), 1);
      f.mesh.position.y = f.baseY + flick * 0.05;
    }
    for (const l of this.torchLights) {
      l.light.intensity =
        l.base *
        (0.86 + Math.sin(this.elapsed * 11 + l.phase) * 0.09 + Math.sin(this.elapsed * 23 + l.phase) * 0.05);
    }
    if (this.pondMat) {
      this.pondMat.emissiveIntensity = 0.42 + Math.sin(this.elapsed * 1.7) * 0.12;
    }
    // Concert stage equalizer bars pulse with the music and truss spotlights sway.
    for (const b of this.stageBars) {
      const wave = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(this.elapsed * 4.2 + b.phase));
      b.mesh.scale.y = wave;
      b.mesh.position.y = b.height * wave * 0.5 + 0.05;
      const barMat = b.mesh.material as THREE.MeshStandardMaterial;
      barMat.emissiveIntensity = 0.24 + 0.22 * wave;
    }
    for (const bm of this.stageBeams) {
      bm.mesh.rotation.z = bm.tilt + Math.sin(this.elapsed * 0.9 + bm.phase) * 0.1;
      (bm.mesh.material as THREE.MeshBasicMaterial).opacity =
        0.05 + 0.03 * (0.5 + 0.5 * Math.sin(this.elapsed * 1.6 + bm.phase));
    }
    for (const zone of this.zonePool) {
      if (!zone.active) continue;
      zone.t += dt * 1.5;
      if (zone.t >= 1) {
        zone.active = false;
        zone.mesh.visible = false;
        continue;
      }
      const fade = 1 - zone.t;
      (zone.mesh.material as THREE.MeshBasicMaterial).opacity = 0.3 * fade;
      (zone.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      zone.ring.scale.setScalar(1 + zone.t * 0.16);
      zone.ring.rotation.y = zone.t * 0.8;
    }

    // 2. Rotate Carousel portal champions facing forward along the circle tangent
    if (this.carouselGroup.visible) {
      if (this.carouselSwirl) this.carouselSwirl.rotation.y += dt * 1.7;
      const rot = this.elapsed * 0.55;
      const radius = 3.9;
      for (const cu of this.carouselUnits) {
        const a = cu.angle + rot;
        const bob = Math.abs(Math.sin(this.elapsed * 4.2 + cu.angle * 2)) * 0.14;
        cu.rig.root.position.set(Math.cos(a) * radius, 0.08 + bob, Math.sin(a) * radius);
        cu.rig.root.rotation.y = -a;
        cu.rig.root.rotation.z = Math.sin(this.elapsed * 4.2 + cu.angle * 2) * 0.04;
        cu.itemMesh.position.set(
          Math.cos(a) * radius,
          2.25 + Math.sin(this.elapsed * 3 + cu.angle) * 0.14,
          Math.sin(a) * radius,
        );
        cu.itemMesh.rotation.y += dt * 2.2;
      }
    }

    // 3. Little Legend Tactician: round-win celebration, defeat taunt by the opponent's Tactician,
    // carousel run-and-touch movement, idle hop and auto-collect of nearby loot orbs.
    if (this.tacticianEmoteTimer > 0) {
      this.tacticianEmoteTimer = Math.max(0, this.tacticianEmoteTimer - dt);
      if (this.tacticianEmote === 'victory') {
        // Our Tactician does a happy spin-jump after a player-round win.
        this.tactician.rotation.y += dt * 7.5;
        this.tactician.position.y = Math.abs(Math.sin(this.elapsed * 11)) * 0.5;
      } else if (this.tacticianEmote === 'defeat') {
        // Our Tactician slumps while the opponent's Tactician jumps in and taunts.
        this.tactician.rotation.x = THREE.MathUtils.lerp(this.tactician.rotation.x, -0.32, dt * 8);
        this.tactician.scale.y = THREE.MathUtils.lerp(this.tactician.scale.y, this.tacticianBaseScale * 0.86, dt * 8);
        if (this.opponentTactician) {
          this.opponentTactician.position.y = 0.08 + Math.abs(Math.sin(this.elapsed * 12)) * 0.38;
          this.opponentTactician.rotation.y = Math.PI + Math.sin(this.elapsed * 8) * 0.55;
          this.opponentTactician.rotation.z = Math.sin(this.elapsed * 12) * 0.12;
        }
      }
      if (this.tacticianEmoteTimer <= 0) {
        this.tacticianEmote = null;
        this.tactician.rotation.x = 0;
        this.tactician.scale.setScalar(this.tacticianBaseScale);
        if (this.opponentTactician) this.opponentTactician.visible = false;
      }
    } else {
      if (this.carouselActive && this.carouselRunTargetId) {
        const targetCu = this.carouselUnits.find((cu) => cu.offerId === this.carouselRunTargetId);
        if (targetCu) {
          this.tacticianTarget.set(targetCu.rig.root.position.x, 0, targetCu.rig.root.position.z);
        } else {
          this.carouselRunTargetId = null;
        }
      }
      const tx = this.tacticianTarget.x - this.tactician.position.x;
      const tz = this.tacticianTarget.z - this.tactician.position.z;
      const dist = Math.hypot(tx, tz);
      if (dist > 0.12) {
        const step = Math.min(dist, dt * (this.carouselActive ? 12.5 : 7.0));
        this.tactician.position.x += (tx / dist) * step;
        this.tactician.position.z += (tz / dist) * step;
        this.tactician.rotation.y = Math.atan2(tx, tz);
        this.tacticianPhase += dt * 11;
        this.tactician.position.y = Math.abs(Math.sin(this.tacticianPhase)) * 0.28;
      } else {
        this.tactician.position.y = Math.sin(this.elapsed * 3) * 0.05;
      }

      // Carousel touch: when the running Tactician reaches the chosen champion, grab it.
      if (this.carouselActive && this.carouselRunTargetId) {
        const targetCu = this.carouselUnits.find((cu) => cu.offerId === this.carouselRunTargetId);
        if (targetCu) {
          const dTouch = Math.hypot(
            targetCu.rig.root.position.x - this.tactician.position.x,
            targetCu.rig.root.position.z - this.tactician.position.z,
          );
          if (dTouch < 1.1) {
            const offerId = this.carouselRunTargetId;
            this.carouselRunTargetId = null;
            this.callbacks.onPickCarousel(offerId);
          }
        }
      }

      // Auto-collect any loot orb within generous proximity of the Tactician (just like real TFT!)
      if (!this.isTitleScreen && !this.carouselActive && this.orbVisuals.size > 0) {
        for (const [orbId, orbEntry] of this.orbVisuals) {
          if (this.orbCollectedGuard.has(orbId)) continue;
          const d = Math.hypot(
            orbEntry.group.position.x - this.tactician.position.x,
            orbEntry.group.position.z - this.tactician.position.z,
          );
          if (d < 1.85) {
            this.orbCollectedGuard.add(orbId);
            this.callbacks.onPickupOrb(orbId);
          }
        }
      }
    }

    // 3b. Suck-in animations: merge copies / carousel pick / loot orb / equipping item spiral into target.
    for (let i = this.suckAnims.length - 1; i >= 0; i--) {
      const a = this.suckAnims[i];
      a.t += dt / a.duration;
      const p = Math.min(1, a.t);
      const e = p * p * (3 - 2 * p) * 0.35 + p * p * 0.65;
      const toX = a.followTactician ? this.tactician.position.x : a.toX;
      const toZ = a.followTactician ? this.tactician.position.z : a.toZ;
      const toY = a.followTactician ? this.tactician.position.y + 1.0 : a.toY;
      const x = THREE.MathUtils.lerp(a.from.x, toX, e);
      const z = THREE.MathUtils.lerp(a.from.z, toZ, e);
      const y = THREE.MathUtils.lerp(a.from.y, toY, e) + Math.sin(p * Math.PI) * a.arc;
      const radius = (1 - e) * a.spiral;
      const ang = p * Math.PI * 6;
      a.obj.position.set(x + Math.cos(ang) * radius, y, z + Math.sin(ang) * radius);
      a.obj.rotation.y += dt * a.spin;
      a.obj.rotation.z = Math.sin(ang) * 0.22 * (1 - e);
      const s = THREE.MathUtils.lerp(a.startScale, a.endScale, e);
      a.obj.scale.setScalar(Math.max(0.001, s));
      if (p >= 1) {
        this.scene.remove(a.obj);
        const fx = toX;
        const fz = toZ;
        this.spawnBurst(fx, 1.0, fz, a.color, 8);
        a.onDone?.();
        this.suckAnims.splice(i, 1);
      }
    }

    // 4. Animate Champions (idle breathing, smooth move, swing, hit flash, KO topple)
    const damp = 1 - Math.exp(-10 * dt);
    let idx = 0;
    for (const u of this.unitVisuals.values()) {
      idx += 1;
      if (u.dash && u.alive && this.dragUid !== u.uid) {
        const d = u.dash;
        d.t = Math.min(1, d.t + dt / d.duration);
        u.rig.root.position.set(
          THREE.MathUtils.lerp(d.fromX, d.toX, d.t),
          0.08 + Math.sin(d.t * Math.PI) * u.castArc,
          THREE.MathUtils.lerp(d.fromZ, d.toZ, d.t),
        );
        if (d.t >= 1) u.dash = undefined;
      } else if (this.dragUid !== u.uid) {
        u.rig.root.position.x = THREE.MathUtils.lerp(u.rig.root.position.x, u.targetX, damp);
        u.rig.root.position.z = THREE.MathUtils.lerp(u.rig.root.position.z, u.targetZ, damp);
        u.rig.root.position.y = THREE.MathUtils.lerp(u.rig.root.position.y, 0.08 + (u.lift ?? 0) + (u.lying ? 0.25 : 0), damp);
        u.rig.root.rotation.x = u.alive ? THREE.MathUtils.lerp(u.rig.root.rotation.x, u.lying ? -Math.PI * 0.45 : 0, damp) : u.rig.root.rotation.x;
        // Smooth shortest-angle yaw interpolation
        let diff = u.targetFacing - u.rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        u.rig.root.rotation.y += diff * damp;
      }

      // KO topple transition
      if (u.rig.mixer) {
        u.rig.mixer.update(dt);
      }

      if (!u.alive) {
        if (u.shieldMesh) u.shieldMesh.visible = false;
        if (u.launchT !== undefined) {
          // Punched off the board: a high tumbling arc toward the flung position.
          u.launchT = Math.min(1, u.launchT + dt / 0.9);
          u.rig.root.position.y = 0.08 + Math.sin(u.launchT * Math.PI) * 3.2;
          u.rig.root.rotation.x -= dt * 12;
          if (u.launchT >= 1) u.rig.root.scale.setScalar(0.01);
          continue;
        }
        if (u.rig.hasRealAnimation && u.rig.actions?.death) {
          u.rig.playAction('death', 0.12);
        } else {
          u.rig.root.rotation.x = THREE.MathUtils.lerp(u.rig.root.rotation.x, -Math.PI * 0.48, dt * 8);
          u.rig.root.scale.lerp(this._vec3.set(0.01, 0.01, 0.01), dt * 3.8);
        }
        continue;
      } else {
        u.spawnPulse = Math.max(0, (u.spawnPulse ?? 0) - dt * 3.4);
        u.starPulse = Math.max(0, (u.starPulse ?? 0) - dt * 1.9);
        const pop = 1 + (u.spawnPulse ?? 0) * 0.22 + (u.starPulse ?? 0) * 0.3;
        const targetS = u.rig.baseScale * (u.uid === this.selectedUid ? 1.09 : 1) * pop * (u.sizeMul ?? 1);
        u.rig.root.scale.lerp(this._vec3.set(targetS, targetS, targetS), damp);

        // Hex-pattern shield bubble: visible while the unit carries a shield; opacity tracks shield size.
        if (u.shieldMesh && u.shieldMat) {
          const showShield = u.shield > 0.5;
          u.shieldMesh.visible = showShield;
          if (showShield) {
            const ratio = Math.min(1, u.shield / Math.max(1, u.maxHp));
            u.shieldMat.uniforms.uTime.value = this.elapsed;
            u.shieldMat.uniforms.uOpacity.value = 0.3 + 0.28 * ratio;
            u.shieldMesh.scale.setScalar(0.94 + 0.035 * Math.sin(this.elapsed * 4.2 + u.walkPhase));
            u.shieldMesh.rotation.y = this.elapsed * 0.55;
          }
        }
      }

      // Grounded idle breathing & walk stride bob (expressive pose without skeletal .anm clips)
      const moveDist = Math.hypot(u.rig.root.position.x - u.prevX, u.rig.root.position.z - u.prevZ);
      u.prevX = u.rig.root.position.x;
      u.prevZ = u.rig.root.position.z;
      const isMoving = moveDist > 0.015 && this.dragUid !== u.uid;

      if (u.rig.haloMesh) {
        u.rig.haloMesh.rotation.z += dt * 1.4;
      }
      if (u.rig.hasRealAnimation) {
        // Real skeletal .glb clips drive body motion; skip procedural bob/tilt.
        u.rig.body.position.set(0, 0, 0);
        u.rig.body.rotation.set(0, 0, 0);
        u.rig.body.scale.set(1, 1, 1);
        if (u.castFromClips) {
          u.castTimer = Math.max(0, u.castTimer - dt);
          const playing = u.rig.updateCast(dt);
          // Once the strike has landed, the recovery gives way to whatever the champion does next.
          const interrupted = u.castTimer <= 0 && !u.dash && (u.attackTimer > 0 || isMoving);
          if (!playing || interrupted) {
            // A chain a few frames shorter than the lock must not fall through to the single-clip path below.
            u.castTimer = 0;
            u.castFromClips = false;
            u.rig.playAction(u.attackTimer > 0 ? 'attack' : isMoving ? 'run' : 'idle', interrupted ? 0.1 : 0.18);
          }
        } else if (u.castTimer > 0) {
          u.castTimer = Math.max(0, u.castTimer - dt);
          u.rig.playAction('cast', 0.1);
          // Fit the real cast clip into the engine's cast lock so the animation and the damage stay in sync.
          const castAct = u.rig.actions?.cast;
          if (castAct && u.castDuration > 0) {
            const clipLen = castAct.getClip().duration;
            if (clipLen > 0) castAct.setEffectiveTimeScale(Math.min(3.5, Math.max(0.8, (clipLen / u.castDuration) * 0.97)));
          }
        } else if (u.rig.activeAction === 'cast' && u.rig.actions?.cast?.isRunning()) {
          // Let the real skill cast animation finish before returning to idle/run.
        } else if (u.attackTimer > 0) {
          u.attackTimer = Math.max(0, u.attackTimer - dt);
          u.rig.playAction('attack', 0.08);
        } else if (u.rig.activeAction === 'attack' && u.rig.actions?.attack?.isRunning()) {
          // Let the real attack animation finish before returning to idle/run.
        } else {
          u.rig.playAction(isMoving ? 'run' : 'idle', 0.15);
        }
      } else if (u.castTimer > 0) {
        u.castTimer = Math.max(0, u.castTimer - dt);
        const p = 1 - u.castTimer / Math.max(0.1, u.castDuration);
        const arch = Math.sin(p * Math.PI);
        const tilt = u.rig.hasRealModel ? 0.16 : 0.36;
        if (u.castKind === 'meteor_crash' || u.castKind === 'fire_pillar') {
          u.rig.body.position.y = arch * 0.92;
          u.rig.body.rotation.x = p < 0.42 ? -tilt * (p / 0.42) : tilt * Math.sin(((p - 0.42) / 0.58) * Math.PI);
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -arch * 1.15;
        } else if (u.castKind === 'shadow_strike') {
          u.rig.body.position.z = arch * 0.52;
          u.rig.body.position.y = arch * 0.28;
          u.rig.body.rotation.x = arch * (tilt + 0.06);
          u.rig.body.rotation.y = Math.sin(p * Math.PI * 2) * 0.42;
        } else if (u.castKind === 'arcane_nova' || u.castKind === 'heal_bloom') {
          u.rig.body.position.y = arch * 0.44;
          const pulse = 1 + arch * 0.12;
          u.rig.body.scale.set(pulse, 1 + arch * 0.08, pulse);
          u.rig.body.rotation.x = -arch * 0.1;
          u.rig.body.rotation.y = Math.sin(p * Math.PI) * 0.18;
        } else if (u.castKind === 'arrow_volley') {
          u.rig.body.position.z = -arch * 0.24;
          u.rig.body.rotation.x = -arch * 0.14;
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -Math.sin(p * Math.PI * 2) * 0.4;
        } else {
          // shield_slam / sun_spear
          u.rig.body.position.z = arch * 0.34;
          u.rig.body.position.y = arch * 0.24;
          u.rig.body.rotation.x = p < 0.35 ? -0.1 * (p / 0.35) : 0.18 * Math.sin(((p - 0.35) / 0.65) * Math.PI);
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -arch * 0.9;
        }
      } else if (u.attackTimer > 0) {
        u.attackTimer = Math.max(0, u.attackTimer - dt);
        const p = 1 - u.attackTimer / 0.34;
        // Fast wind-up -> crisp strike -> smooth settle
        const snap = p < 0.28 ? -Math.sin((p / 0.28) * Math.PI * 0.5) * 0.28 : Math.sin(((p - 0.28) / 0.72) * Math.PI);
        const isRanged = (CHAMPIONS[u.champId]?.range ?? 1) >= 2;
        if (isRanged) {
          u.rig.body.position.z = -snap * 0.16;
          u.rig.body.rotation.x = -snap * 0.09;
          u.rig.body.scale.set(1 + Math.max(0, snap) * 0.03, 1 - Math.max(0, snap) * 0.025, 1 + Math.max(0, snap) * 0.03);
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -snap * 0.28;
        } else {
          u.rig.body.position.z = snap * 0.32;
          u.rig.body.rotation.x = snap * (u.rig.hasRealModel ? 0.15 : 0.22);
          u.rig.body.position.y = Math.max(0, snap) * 0.09;
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -snap * 0.92;
        }
      } else {
        const def = CHAMPIONS[u.champId];
        const isRanged = (def?.range ?? 1) >= 2;
        const isCaster = def?.archetype === 'mage';
        const breath = Math.sin(this.elapsed * 2.9 + idx * 1.13);
        const targetY = isMoving
          ? Math.abs(Math.sin(u.walkPhase)) * 0.16
          : isCaster
            ? 0.02 + (breath * 0.5 + 0.5) * 0.035
            : 0.006 + (breath * 0.5 + 0.5) * 0.012;
        if (isMoving) u.walkPhase += dt * 12.2;
        u.rig.body.position.y = THREE.MathUtils.lerp(u.rig.body.position.y, targetY, dt * 12);
        u.rig.body.position.z = THREE.MathUtils.lerp(u.rig.body.position.z, 0, dt * 12);
        const idlePitch = isMoving ? 0.12 : isRanged ? -0.02 : 0.03;
        u.rig.body.rotation.x = THREE.MathUtils.lerp(u.rig.body.rotation.x, idlePitch, dt * 10);
        u.rig.body.rotation.y = THREE.MathUtils.lerp(
          u.rig.body.rotation.y,
          isMoving ? 0 : Math.sin(this.elapsed * 0.9 + idx * 1.7) * 0.04,
          dt * 10,
        );
        u.rig.body.rotation.z = THREE.MathUtils.lerp(
          u.rig.body.rotation.z,
          isMoving ? Math.sin(u.walkPhase) * 0.07 : Math.sin(this.elapsed * 1.5 + idx) * 0.018,
          dt * 10,
        );
        u.rig.weaponPivot.rotation.x = THREE.MathUtils.lerp(u.rig.weaponPivot.rotation.x, 0, dt * 12);
        const sy = isMoving ? 1 : 1 + breath * 0.022;
        const sxz = isMoving ? 1 : 1 - breath * 0.01;
        u.rig.body.scale.set(sxz, sy, sxz);
      }

      // Hit flash decay (only touch materials when a flash is active or just ended)
      if (u.flashTimer > 0) {
        u.flashTimer = Math.max(0, u.flashTimer - dt);
        u.rig.setFlash(u.flashTimer / 0.14);
        u.flashApplied = true;
      } else if (u.flashApplied) {
        u.rig.setFlash(0);
        u.flashApplied = false;
      }

      // Item targeting: every friendly champion that can receive the held/dragged item glows clearly (ring + 3D model!).
      const isHoveredForItem = this.itemDragHoverUid === u.uid;
      const canReceiveItem =
        (this.hasSelectedItem || this.itemDragHoverUid !== null) &&
        !this.isTitleScreen &&
        !this.carouselActive &&
        u.team === 'player' &&
        u.alive &&
        (this.currentPhase !== 'combat' || u.location !== 'board');
      if (canReceiveItem) {
        this.ensureItemTargetGlow(u);
        if (!u.itemGlowActive) {
          u.itemGlowActive = true;
          u.savedRingEmissive = u.rig.baseRingMat.emissive.getHex();
          u.savedRingIntensity = u.rig.baseRingMat.emissiveIntensity;
        }
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 7.5 + idx);
        if (u.itemGlow) {
          u.itemGlow.visible = true;
          const gm = u.itemGlow.material as THREE.MeshBasicMaterial;
          gm.color.setHex(isHoveredForItem ? 0xfff599 : 0xffd452);
          gm.opacity = isHoveredForItem ? 0.92 : 0.52 + pulse * 0.35;
          u.itemGlow.scale.setScalar(isHoveredForItem ? 1.18 + pulse * 0.08 : 1 + pulse * 0.08);
        }
        u.rig.baseRingMat.emissive.setHex(isHoveredForItem ? 0x7cf5f0 : 0xffb52e);
        u.rig.baseRingMat.emissiveIntensity = isHoveredForItem ? 1.55 : 0.9 + pulse * 0.45;
        if (u.flashTimer <= 0) {
          u.rig.setTint(
            isHoveredForItem ? 0xfff2a6 : 0xffc840,
            isHoveredForItem ? 0.52 + pulse * 0.2 : 0.22 + pulse * 0.14,
          );
        }
      } else if (u.itemGlowActive) {
        u.itemGlowActive = false;
        if (u.itemGlow) u.itemGlow.visible = false;
        u.rig.baseRingMat.emissive.setHex(u.savedRingEmissive ?? 0x000000);
        u.rig.baseRingMat.emissiveIntensity = u.savedRingIntensity ?? 0;
        if (u.flashTimer <= 0) u.rig.setTint(0, 0);
      } else if (u.castTimer > 0 && u.flashTimer <= 0) {
        // Subtle magic-energy glow tint on the caster during spell wind-up.
        const p = Math.sin((u.castTimer / Math.max(0.1, u.castDuration)) * Math.PI);
        const glowHex = new THREE.Color(CHAMPIONS[u.champId]?.palette.glow ?? '#7cf5f0').getHex();
        u.rig.setTint(glowHex, p * 0.1);
      } else if (u.flashTimer <= 0) {
        // GIANTS glow like blue crystal.
        if (u.giant) u.rig.setTint(0x2f8dff, 0.75);
        else u.rig.setTint(0, 0);
      }
    }

    const selected = this.selectedUid ? this.unitVisuals.get(this.selectedUid) : undefined;
    if (selected && selected.alive && selected.location === 'board') {
      this.selectedHexMesh.position.set(selected.rig.root.position.x, 0.095, selected.rig.root.position.z);
      this.selectedHexMesh.visible = true;
    } else {
      this.selectedHexMesh.visible = false;
    }

    // 4b. Scuttle Party crab waddles around the stage floor.
    if (this.scuttleGroup?.visible) {
      const g = this.scuttleGroup;
      g.position.x = Math.sin(this.elapsed * 1.6) * 2.4;
      g.position.z = 3.2 + Math.cos(this.elapsed * 1.1) * 1.1;
      g.rotation.y = Math.cos(this.elapsed * 1.6) * 0.45;
      g.rotation.z = Math.sin(this.elapsed * 7.5) * 0.06;
      g.position.y = 0.05 + Math.abs(Math.sin(this.elapsed * 5)) * 0.08;
    }

    // Float interest gold orbs gently on the right-side stone pedestals.
    for (let i = 0; i < this.interestOrbsPlayer.length; i++) {
      const orb = this.interestOrbsPlayer[i];
      if (!orb.visible) continue;
      orb.position.y = 0.44 + Math.sin(this.elapsed * 2.8 + i * 0.7) * 0.06;
      orb.rotation.y = this.elapsed * 1.1 + i;
    }

    // 5. Float loot orbs gently + shimmer prismatic orbs across cyan -> magenta -> gold
    let oi = 0;
    for (const entry of this.orbVisuals.values()) {
      oi += 1;
      entry.group.position.y = 0.1 + Math.sin(this.elapsed * 3.2 + oi) * 0.14;
      entry.group.rotation.y += dt * (entry.rarity === 'prismatic' ? 2.4 : 1.5);
      entry.auraMat.uniforms.uTime.value = this.elapsed;
      if (entry.rarity === 'prismatic') {
        const hue = (this.elapsed * 0.28 + oi * 0.2) % 1;
        entry.mat.color.setHSL(hue, 0.85, 0.72);
        entry.mat.emissive.setHSL((hue + 0.14) % 1, 0.9, 0.56);
        entry.ringMat.color.setHSL((hue + 0.5) % 1, 0.9, 0.72);
        (entry.auraMat.uniforms.uColor.value as THREE.Color).setHSL((hue + 0.25) % 1, 0.95, 0.68);
      } else {
        (entry.auraMat.uniforms.uColor.value as THREE.Color).copy(entry.ringMat.color);
      }
    }

    this.skillFx.update(dt);
    this.boardFx.update(dt);

    // 6. Animate pooled projectiles
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.t += dt * p.speed;
      if (p.t >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const x = THREE.MathUtils.lerp(p.fromX, p.toX, p.t);
      const z = THREE.MathUtils.lerp(p.fromZ, p.toZ, p.t);
      const y = 1.45 + Math.sin(p.t * Math.PI) * p.arc;
      p.mesh.position.set(x, y, z);
    }

    // 7. Animate shockwave rings
    for (const r of this.ringVfxPool) {
      if (!r.active) continue;
      r.t += dt * 2.2;
      if (r.t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const s = THREE.MathUtils.lerp(0.35, r.maxScale, r.t);
      r.mesh.scale.setScalar(s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - r.t) * 0.85;
    }

    // 7b. Animate vertical spell pillars, crescent slash arcs & radial impact flares
    for (const p of this.pillarVfxPool) {
      if (!p.active) continue;
      p.t += dt * 2.1;
      if (p.t >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const ease = 1 - (1 - p.t) * (1 - p.t);
      const rad = THREE.MathUtils.lerp(p.maxRadius * 0.4, p.maxRadius, ease);
      const h = THREE.MathUtils.lerp(p.height * 0.45, p.height, Math.min(1, p.t * 2.2));
      p.mesh.scale.set(rad, h, rad);
      p.mesh.rotation.y += dt * 4.5;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p.t) * 0.62;
    }
    for (const s of this.slashVfxPool) {
      if (!s.active) continue;
      s.t += dt * 3.4;
      if (s.t >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const sc = THREE.MathUtils.lerp(0.75, 1.55, s.t);
      s.mesh.scale.setScalar(sc);
      s.mesh.rotation.y = s.startAngle + s.t * 1.45;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - s.t) * 0.92;
    }
    for (const f of this.flareVfxPool) {
      if (!f.active) continue;
      f.t += dt * 3.2;
      if (f.t >= 1) {
        f.active = false;
        f.sprite.visible = false;
        continue;
      }
      const sc = THREE.MathUtils.lerp(f.maxScale * 0.45, f.maxScale, f.t);
      f.sprite.scale.setScalar(sc);
      (f.sprite.material as THREE.SpriteMaterial).opacity = (1 - f.t) * 0.92;
    }

    // 8. Animate pooled instanced particles
    let dirty = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.08, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const ratio = 1 - p.life / p.maxLife;
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this._dummy.scale.setScalar(p.scale * ratio);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateDomOverlays(): void {
    // Use cached overlay size: reading clientWidth every frame forces a layout reflow.
    const w = this.overlayW || window.innerWidth;
    const h = this.overlayH || window.innerHeight;
    const showBars = !this.isTitleScreen && !this.carouselActive;

    for (const u of this.unitVisuals.values()) {
      if (!u.domBar) continue;
      if (!showBars || !u.alive || u.hidden || (u.location === 'bench' && this.currentPhase === 'combat')) {
        if (u.domBar.style.display !== 'none') u.domBar.style.display = 'none';
        continue;
      }
      const def = CHAMPIONS[u.champId];
      const baseH = def?.isPvE && def.archetype === 'minion'
        ? 1.95
        : def?.cost === 7
          ? 3.4
          : 2.8;
      const heightOffset = (u.rig.headY ?? baseH) * u.rig.baseScale + 0.1;
      this._vec3.set(u.rig.root.position.x, heightOffset, u.rig.root.position.z).project(this.camera);
      if (this._vec3.z < -1 || this._vec3.z > 1) {
        if (u.domBar.style.display !== 'none') u.domBar.style.display = 'none';
        continue;
      }
      if (u.domBar.style.display !== 'block') u.domBar.style.display = 'block';
      const leftStr = `${((this._vec3.x * 0.5 + 0.5) * w).toFixed(1)}px`;
      const topStr = `${((-this._vec3.y * 0.5 + 0.5) * h).toFixed(1)}px`;
      // Cache last written values: avoid redundant style writes (layout/paint work) every frame.
      if (u.domLastLeft !== leftStr) {
        u.domBar.style.left = leftStr;
        u.domLastLeft = leftStr;
      }
      if (u.domLastTop !== topStr) {
        u.domBar.style.top = topStr;
        u.domLastTop = topStr;
      }

      const hpPct = Math.round(Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100)) * 10) / 10;
      const shieldPct = Math.round(Math.max(0, Math.min(100, (u.shield / Math.max(1, u.maxHp)) * 100)) * 10) / 10;
      const manaPct = Math.round(Math.max(0, Math.min(100, (u.mana / Math.max(1, u.maxMana)) * 100)) * 10) / 10;
      // One notch per HP_PER_NOTCH health, so tankier units show a denser bar.
      if (u.domHpTicks && u.domTickHp !== u.maxHp) {
        const step = `${((HP_PER_NOTCH / Math.max(HP_PER_NOTCH, u.maxHp)) * 100).toFixed(3)}%`;
        u.domHpTicks.style.backgroundImage = `repeating-linear-gradient(90deg, transparent 0, transparent calc(${step} - 1px), rgba(0,0,0,0.68) calc(${step} - 1px), rgba(0,0,0,0.68) ${step})`;
        u.domTickHp = u.maxHp;
      }
      if (u.domHpFill && u.domHpPct !== hpPct) {
        u.domHpFill.style.width = `${hpPct}%`;
        u.domHpPct = hpPct;
      }
      if (u.domShieldFill && u.domShieldPct !== shieldPct) {
        u.domShieldFill.style.width = `${shieldPct}%`;
        u.domShieldPct = shieldPct;
      }
      if (u.domManaFill && u.domManaPct !== manaPct) {
        u.domManaFill.style.width = `${manaPct}%`;
        u.domManaPct = manaPct;
      }
    }

    // Update Tactician floating nameplate & green HP bar
    if (!showBars) {
      this.tacticianDomBar.style.display = 'none';
    } else {
      this._vec3.set(this.tactician.position.x, this.tactician.position.y + 1.9, this.tactician.position.z).project(this.camera);
      if (this._vec3.z < -1 || this._vec3.z > 1) {
        this.tacticianDomBar.style.display = 'none';
      } else {
        this.tacticianDomBar.style.display = 'block';
        this.tacticianDomBar.style.left = `${(this._vec3.x * 0.5 + 0.5) * w}px`;
        this.tacticianDomBar.style.top = `${(-this._vec3.y * 0.5 + 0.5) * h}px`;
      }
    }

    // Keep item drag hover ring tracking hovered champion
    if (this.itemDragHoverUid) {
      const hovered = this.unitVisuals.get(this.itemDragHoverUid);
      if (hovered && hovered.alive) {
        this.itemHoverRing.position.set(hovered.rig.root.position.x, 0.14, hovered.rig.root.position.z);
        this.itemHoverRing.visible = true;
      } else {
        this.itemHoverRing.visible = false;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);
    el.removeEventListener('contextmenu', this.onContextMenu);
    el.removeEventListener('webglcontextlost', this.onContextLost);
    el.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.tacticianDomBar.remove();
    for (const u of this.unitVisuals.values()) {
      u.domBar?.remove();
    }
    this.unitVisuals.clear();
    for (const a of this.suckAnims) {
      this.scene.remove(a.obj);
    }
    this.suckAnims = [];
    this.skillFx.dispose();
    this.boardFx.dispose();
    this.textures.dispose();
    this.composer?.dispose();
    this.bloomPass?.dispose();
    this.renderer.dispose();
    if (el.parentElement) el.parentElement.removeChild(el);
  }
}
