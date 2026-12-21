import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHAMPIONS, DEFAULT_CHAMPION_ID, ITEMS } from './data';
import {
  BENCH_SIZE,
  BOARD_COLS,
  BOARD_ROWS,
  HEX_RADIUS,
  benchIndexToWorld,
  hexToWorld,
  isPlayerHex,
} from './rules';
import {
  buildChampionRig,
  buildTacticianRig,
  ChampionRig,
} from './championModels';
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
  onMoveUnit: (uid: string, dest: { location: 'board'; col: number; row: number } | { location: 'bench'; benchIndex: number }) => void;
  onPickupOrb: (orbId: string) => void;
  onPickCarousel: (offerId: string) => void;
  onEquipOnUnit: (uid: string) => void;
}

export interface CombatEventVfx {
  kind: 'attack' | 'spell' | 'hit' | 'heal' | 'merge' | 'death';
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  color: string;
  text?: string;
  isCrit?: boolean;
  isRanged?: boolean;
}

interface UnitVisualEntry {
  uid: string;
  champId: string;
  star: 1 | 2 | 3;
  team: 'player' | 'enemy';
  location: 'board' | 'bench';
  rig: ChampionRig;
  targetX: number;
  targetZ: number;
  targetFacing: number;
  attackTimer: number;
  castTimer: number;
  castKind: SpellKind;
  prevX: number;
  prevZ: number;
  walkPhase: number;
  flashTimer: number;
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
  domShieldFill?: HTMLDivElement;
  domManaFill?: HTMLDivElement;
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
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private trauma = 0;

  private hexMeshes: Array<{ mesh: THREE.Mesh; col: number; row: number; baseMat: THREE.MeshStandardMaterial }> = [];
  private benchMeshes: Array<{ mesh: THREE.Mesh; index: number; side: 'player' | 'enemy' }> = [];
  private hoverHexMesh: THREE.Mesh;
  private interestOrbsLeft: THREE.Mesh[] = [];
  private interestOrbsRight: THREE.Mesh[] = [];
  private orbGlowMat: THREE.MeshStandardMaterial;
  private orbDimMat: THREE.MeshStandardMaterial;
  private dirLight: THREE.DirectionalLight;

  private carouselGroup: THREE.Group;
  private carouselUnits: Array<{ offerId: string; rig: ChampionRig; itemMesh: THREE.Object3D; angle: number }> = [];
  private carouselActive = false;

  private tactician: THREE.Group;
  private tacticianTarget = new THREE.Vector3(-8.4, 0, 5.2);
  private tacticianPhase = 0;
  private tacticianDomBar: HTMLDivElement;
  private tacticianNameEl: HTMLDivElement;
  private tacticianHpFill: HTMLDivElement;
  private tacticianName = '전략가';
  private tacticianHp = 100;

  private unitVisuals = new Map<string, UnitVisualEntry>();
  private orbVisuals = new Map<string, { group: THREE.Group; rarity: LootOrb['rarity']; mat: THREE.MeshStandardMaterial; ringMat: THREE.MeshBasicMaterial }>();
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
  private projectiles: ProjectileEntry[] = [];
  private ringVfxPool: RingVfx[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleState[] = [];
  private particleCursor = 0;
  private readonly MAX_PARTICLES = 120;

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

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#273b4f');
    this.scene.fog = new THREE.FogExp2('#273b4f', 0.0095);

    // Studio PBR environment reflections (keeps bronze/silver/gold gleaming on every device)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = Math.max(320, container.clientWidth || window.innerWidth);
    const height = Math.max(240, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 180);
    this.camera.position.set(0, 17.5, 19.5);
    this.camera.lookAt(0, 0, 0.8);
    this.renderer.setSize(width, height);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Bright daytime Sanctuary studio lighting matching tft.yxshadxw.dev
    const hemi = new THREE.HemisphereLight('#d6ebff', '#7ea169', 1.24);
    hemi.position.set(0, 40, 0);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight('#fff4d8', 2.35);
    this.dirLight.position.set(14, 24, 14);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 14;
    this.dirLight.shadow.camera.bottom = -14;
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 55;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight('#7cd4ff', 0.65);
    rimLight.position.set(-14, 12, -16);
    this.scene.add(rimLight);

    // Shared orb materials
    this.orbGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffd666',
      emissive: '#ffb020',
      emissiveIntensity: 1.5,
      roughness: 0.14,
      metalness: 0.92,
    });
    this.orbDimMat = new THREE.MeshStandardMaterial({
      color: '#1b2636',
      emissive: '#0a1929',
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.72,
    });

    // Build Sanctuary Sky Island Arena
    this.buildArenaEnvironment();

    // Hover hex highlight ring
    const hoverGeo = new THREE.RingGeometry(HEX_RADIUS * 0.78, HEX_RADIUS * 0.96, 6);
    hoverGeo.rotateX(-Math.PI / 2);
    hoverGeo.rotateY(Math.PI / 6);
    this.hoverHexMesh = new THREE.Mesh(
      hoverGeo,
      new THREE.MeshBasicMaterial({
        color: '#0ac8b9',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.hoverHexMesh.position.y = 0.09;
    this.hoverHexMesh.visible = false;
    this.scene.add(this.hoverHexMesh);

    // Golden Carousel Dais
    this.carouselGroup = this.buildCarouselDais();
    this.carouselGroup.visible = false;
    this.scene.add(this.carouselGroup);

    // Tactician (Little Legend)
    this.tactician = buildTacticianRig(this.textures.contactShadow);
    this.tactician.position.copy(this.tacticianTarget);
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

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Pointer listeners
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    this.onContextLost = (e: Event) => {
      e.preventDefault();
    };
    this.onContextRestored = () => {
      this.renderer.render(this.scene, this.camera);
    };
    el.addEventListener('webglcontextlost', this.onContextLost);
    el.addEventListener('webglcontextrestored', this.onContextRestored);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.loop();
  }

  private buildArenaEnvironment(): void {
    // 1. Floating Sanctuary Island Cliff Underside + Top Meadow Plateau
    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(23.5, 21.8, 1.4, 24),
      new THREE.MeshStandardMaterial({
        map: this.textures.groundAlbedo,
        bumpMap: this.textures.groundBump,
        bumpScale: 0.08,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    islandTop.position.y = -0.72;
    islandTop.receiveShadow = true;
    this.scene.add(islandTop);

    const cliffUnder = new THREE.Mesh(
      new THREE.CylinderGeometry(21.6, 8.5, 11, 14),
      new THREE.MeshStandardMaterial({
        color: '#4f4a43',
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.14,
        roughness: 0.92,
        metalness: 0.04,
      }),
    );
    cliffUnder.position.y = -6.8;
    this.scene.add(cliffUnder);

    // Subtle sunlit grass courtyard matching Sanctuary TFT arena
    const courtyard = new THREE.Mesh(
      new THREE.BoxGeometry(17.6, 0.16, 15.2),
      new THREE.MeshStandardMaterial({
        color: '#8ab875',
        map: this.textures.groundAlbedo,
        roughness: 0.88,
        metalness: 0.02,
      }),
    );
    courtyard.position.y = -0.09;
    courtyard.receiveShadow = true;
    this.scene.add(courtyard);

    // Dashed golden center divider line (matching tft.yxshadxw.dev)
    const dividerMat = new THREE.MeshStandardMaterial({
      color: '#e6c56e',
      roughness: 0.35,
      metalness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dashCount = 11;
    const dashSpan = 13.8;
    for (let i = 0; i < dashCount; i++) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.11), dividerMat);
      dash.position.set(-dashSpan * 0.5 + (i / (dashCount - 1)) * dashSpan, 0.015, 0);
      this.scene.add(dash);
    }

    // 2. Carved stone side walls + corner pillars + glowing lanterns
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneAlbedo,
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.08,
      roughness: 0.78,
      metalness: 0.08,
    });
    const trimGoldMat = new THREE.MeshStandardMaterial({
      map: this.textures.goldAlbedo,
      roughness: 0.25,
      metalness: 0.86,
    });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#ffdf88',
      emissive: '#ffb845',
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.1,
    });

    const wallZPositions = [-9.3, 9.3];
    for (const wz of wallZPositions) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.65, 0.85), wallMat);
      cap.position.set(0, 0.3, wz);
      cap.castShadow = true;
      cap.receiveShadow = true;
      this.scene.add(cap);
    }

    const wallXPositions = [-9.45, 9.45];
    for (const wx of wallXPositions) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 18.8), wallMat);
      sideWall.position.set(wx, 0.45, 0);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      this.scene.add(sideWall);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 19.0), trimGoldMat);
      trim.position.set(wx, 1.02, 0);
      this.scene.add(trim);
    }

    const cornerCoords = [
      [-9.5, -9.3],
      [9.5, -9.3],
      [-9.5, 9.3],
      [9.5, 9.3],
    ];
    for (const [cx, cz] of cornerCoords) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.6), wallMat);
      pillar.position.set(cx, 1.0, cz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.scene.add(pillar);

      const pCap = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.24, 1.85), trimGoldMat);
      pCap.position.set(cx, 2.15, cz);
      this.scene.add(pCap);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lanternMat);
      lantern.position.set(cx, 2.65, cz);
      this.scene.add(lantern);
    }

    // 3. Classic TFT Interest Orb Pedestals (5 left + 5 right = 10g..50g each!)
    const pedGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.42, 10);
    const orbGeo = new THREE.SphereGeometry(0.34, 16, 14);
    for (let i = 0; i < 5; i++) {
      const z = 5.0 - i * 2.5;
      // Left (player interest orbs)
      const lp = new THREE.Mesh(pedGeo, wallMat);
      lp.position.set(-9.45, 1.25, z);
      this.scene.add(lp);
      const lo = new THREE.Mesh(orbGeo, this.orbDimMat);
      lo.position.set(-9.45, 1.82, z);
      this.scene.add(lo);
      this.interestOrbsLeft.push(lo);

      // Right (mirror enemy/visual orbs)
      const rp = new THREE.Mesh(pedGeo, wallMat);
      rp.position.set(9.45, 1.25, z);
      this.scene.add(rp);
      const ro = new THREE.Mesh(orbGeo, this.orbDimMat);
      ro.position.set(9.45, 1.82, z);
      this.scene.add(ro);
      this.interestOrbsRight.push(ro);
    }

    // 4. Landmark Arcane Trophy Pedestal (top-right vista matching ref)
    const trophyBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.9, 12), wallMat);
    trophyBase.position.set(12.2, 0.4, -7.8);
    trophyBase.castShadow = true;
    this.scene.add(trophyBase);
    const trophyGem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.86, 2.2, 14),
      new THREE.MeshStandardMaterial({
        map: this.textures.goldAlbedo,
        emissive: '#a66d00',
        emissiveIntensity: 0.42,
        roughness: 0.16,
        metalness: 0.92,
      }),
    );
    trophyGem.position.set(12.2, 1.9, -7.8);
    trophyGem.castShadow = true;
    this.scene.add(trophyGem);

    // 5. Stylized multi-tier Pine Trees around the perimeter (InstancedMesh!)
    const treePositions: Array<[number, number, number]> = [
      [-13.5, -10.5, 1.15],
      [-15.8, -5.2, 1.3],
      [-14.2, 1.5, 1.05],
      [-15.4, 7.6, 1.2],
      [-11.8, 12.2, 0.95],
      [14.8, -10.8, 1.25],
      [15.8, -3.5, 1.1],
      [14.2, 3.2, 1.32],
      [15.5, 8.8, 1.0],
      [11.4, 12.6, 0.92],
      [-6.5, -13.2, 1.28],
      [0.8, -14.2, 1.4],
      [7.2, -13.0, 1.18],
    ];
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 1.6, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.9, metalness: 0.02 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);

    const cone1Geo = new THREE.ConeGeometry(1.75, 2.8, 8);
    const cone2Geo = new THREE.ConeGeometry(1.3, 2.4, 8);
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#3b6b45', roughness: 0.84, metalness: 0.02 });
    const foliage1 = new THREE.InstancedMesh(cone1Geo, foliageMat, treePositions.length);
    const foliage2 = new THREE.InstancedMesh(cone2Geo, foliageMat, treePositions.length);

    treePositions.forEach(([x, z, s], i) => {
      this._dummy.position.set(x, 0.8 * s, z);
      this._dummy.rotation.set(0, i * 1.1, 0);
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      trunks.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(x, 2.3 * s, z);
      this._dummy.updateMatrix();
      foliage1.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(x, 3.6 * s, z);
      this._dummy.updateMatrix();
      foliage2.setMatrixAt(i, this._dummy.matrix);

      const shade = 0.85 + (i % 4) * 0.09;
      this._color.setRGB(0.23 * shade, 0.44 * shade, 0.27 * shade);
      foliage1.setColorAt(i, this._color);
      foliage2.setColorAt(i, this._color);
    });
    trunks.computeBoundingSphere();
    foliage1.computeBoundingSphere();
    foliage2.computeBoundingSphere();
    if (foliage1.instanceColor) foliage1.instanceColor.needsUpdate = true;
    if (foliage2.instanceColor) foliage2.instanceColor.needsUpdate = true;
    this.scene.add(trunks, foliage1, foliage2);

    // Scatter carved boulders around island edge
    const rockGeo = new THREE.DodecahedronGeometry(0.9, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#6b7075', roughness: 0.86, metalness: 0.06 });
    const rocks: Array<[number, number, number]> = [
      [-12.2, -3.4, 1.0],
      [-12.8, 5.2, 0.72],
      [12.6, -2.2, 0.88],
      [12.8, 5.8, 1.15],
      [-4.2, -11.6, 0.75],
      [5.5, -11.4, 0.82],
    ];
    rocks.forEach(([x, z, s], i) => {
      const m = new THREE.Mesh(rockGeo, rockMat);
      m.position.set(x, 0.35 * s, z);
      m.scale.set(s * 1.2, s * 0.7, s);
      m.rotation.set(i * 0.4, i * 0.9, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    });

    // 6. Build the 7×8 Interactive Hex Board
    const hexGeo = new THREE.CylinderGeometry(HEX_RADIUS * 0.94, HEX_RADIUS * 0.98, 0.14, 6);
    hexGeo.rotateY(0);
    for (let row = 0; row < BOARD_ROWS; row++) {
      for (let col = 0; col < BOARD_COLS; col++) {
        const isPlayer = isPlayerHex(col, row);
        const pos = hexToWorld(col, row);
        const baseMat = new THREE.MeshStandardMaterial({
          map: isPlayer ? this.textures.hexAlbedoPlayer : this.textures.hexAlbedoEnemy,
          bumpMap: this.textures.hexBump,
          bumpScale: 0.04,
          roughness: 0.62,
          metalness: 0.14,
          color: 0xffffff,
        });
        const mesh = new THREE.Mesh(hexGeo, baseMat);
        mesh.position.set(pos.x, 0.01, pos.z);
        mesh.receiveShadow = true;
        mesh.userData = { kind: 'hex', col, row };
        this.scene.add(mesh);
        this.hexMeshes.push({ mesh, col, row, baseMat });
      }
    }

    // 7. Build 9 Player & 9 Enemy Bench Slots
    const benchGeo = new THREE.BoxGeometry(1.42, 0.16, 1.42);
    const benchMatPlayer = new THREE.MeshStandardMaterial({
      color: '#a89f8d',
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.03,
      roughness: 0.68,
      metalness: 0.12,
    });
    const benchMatEnemy = new THREE.MeshStandardMaterial({
      color: '#736c63',
      bumpMap: this.textures.stoneBump,
      bumpScale: 0.03,
      roughness: 0.72,
      metalness: 0.1,
    });
    for (let i = 0; i < BENCH_SIZE; i++) {
      const pp = benchIndexToWorld(i, 'player');
      const pm = new THREE.Mesh(benchGeo, benchMatPlayer);
      pm.position.set(pp.x, 0.02, pp.z);
      pm.receiveShadow = true;
      pm.userData = { kind: 'bench', index: i, side: 'player' };
      this.scene.add(pm);
      this.benchMeshes.push({ mesh: pm, index: i, side: 'player' });

      const ep = benchIndexToWorld(i, 'enemy');
      const em = new THREE.Mesh(benchGeo, benchMatEnemy);
      em.position.set(ep.x, 0.02, ep.z);
      em.receiveShadow = true;
      em.userData = { kind: 'bench', index: i, side: 'enemy' };
      this.scene.add(em);
      this.benchMeshes.push({ mesh: em, index: i, side: 'enemy' });
    }
  }

  private buildCarouselDais(): THREE.Group {
    const group = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 5.6, 48),
      new THREE.MeshStandardMaterial({
        color: '#c9bfa9',
        roughness: 0.82,
        metalness: 0.06,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.095;
    group.add(outerRing);

    const goldMat = new THREE.MeshStandardMaterial({
      map: this.textures.goldAlbedo,
      metalness: 0.92,
      roughness: 0.18,
      emissive: '#6e4c00',
      emissiveIntensity: 0.25,
    });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.35, 0.9, 32), goldMat);
    dais.position.y = 0.48;
    dais.castShadow = true;
    dais.receiveShadow = true;
    group.add(dais);

    const runePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(10.8, 10.8),
      new THREE.MeshBasicMaterial({
        map: this.textures.runeRing,
        color: '#f5d273',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    runePlane.rotation.x = -Math.PI / 2;
    runePlane.position.y = 0.11;
    group.add(runePlane);

    return group;
  }

  public setPhaseState(phase: RoundPhase, isTitle: boolean): void {
    this.currentPhase = phase;
    this.isTitleScreen = isTitle;
    this.carouselActive = phase === 'carousel' && !isTitle;
    const showCarousel = this.carouselActive || isTitle;
    this.carouselGroup.visible = showCarousel;
    // Hide hex tiles under Carousel dais for a clean circular arena matching tft.yxshadxw.dev
    for (const h of this.hexMeshes) {
      h.mesh.visible = !showCarousel;
    }
  }

  public setTacticianLabel(name: string, hp: number): void {
    this.tacticianName = name.trim() || '전략가';
    this.tacticianHp = Math.max(0, Math.min(100, hp));
    this.tacticianNameEl.textContent = this.tacticianName;
    this.tacticianHpFill.style.width = `${this.tacticianHp}%`;
  }

  public getUnitAtScreenPoint(clientX: number, clientY: number): string | null {
    this.updatePointer(clientX, clientY);
    this._raycaster.setFromCamera(this._pointer, this.camera);
    const unitRoots = Array.from(this.unitVisuals.values())
      .filter((u) => u.alive && u.team === 'player')
      .map((u) => u.rig.root);
    const hits = this._raycaster.intersectObjects(unitRoots, true);
    for (const h of hits) {
      if (h.object.userData?.kind === 'unit' && h.object.userData.uid && h.object.userData.team === 'player') {
        return h.object.userData.uid as string;
      }
    }
    return null;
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
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : high ? Math.min(window.devicePixelRatio || 1, 2) : 1,
    );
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

  public setInterestGold(gold: number): void {
    const lit = Math.min(5, Math.floor(gold / 10));
    this.interestOrbsLeft.forEach((orb, idx) => {
      orb.material = idx < lit ? this.orbGlowMat : this.orbDimMat;
    });
    this.interestOrbsRight.forEach((orb, idx) => {
      orb.material = idx < lit ? this.orbGlowMat : this.orbDimMat;
    });
  }

  public setSelectionState(selectedUid: string | null, hasSelectedItem: boolean): void {
    this.selectedUid = selectedUid;
    this.hasSelectedItem = hasSelectedItem;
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
      const rig = buildChampionRig(offer.champId, 1, 'player', this.textures.contactShadow, []);
      rig.root.userData = { kind: 'carousel', offerId: offer.id };
      rig.root.traverse((ch) => {
        ch.userData = { kind: 'carousel', offerId: offer.id };
      });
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
          emissiveIntensity: 0.45,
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

  public syncPlanningUnits(playerUnits: OwnedUnit[], enemyUnits: OwnedUnit[]): void {
    const aliveIds = new Set<string>();

    const upsert = (u: OwnedUnit, team: 'player' | 'enemy') => {
      aliveIds.add(u.uid);
      const pos =
        u.location === 'board'
          ? hexToWorld(u.col, u.row)
          : benchIndexToWorld(u.benchIndex, team);
      const facing = team === 'player' ? Math.PI : 0;

      const existing = this.unitVisuals.get(u.uid);
      if (existing && existing.star === u.star && existing.champId === u.champId && existing.team === team) {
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
        existing.rig.updateItems(u.items);
        this.updateDomItems(existing, u.items);
        if (this.dragUid !== u.uid) {
          existing.rig.root.position.set(pos.x, 0.08, pos.z);
        }
        return;
      }

      if (existing) {
        this.removeUnitVisual(u.uid);
      }

      const def = CHAMPIONS[u.champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
      const rig = buildChampionRig(u.champId, u.star, team, this.textures.contactShadow, u.items);
      rig.root.position.set(pos.x, 0.08, pos.z);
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
        castKind: def.spellKind,
        prevX: pos.x,
        prevZ: pos.z,
        walkPhase: Math.random() * Math.PI * 2,
        flashTimer: 0,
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
    };

    playerUnits.forEach((u) => upsert(u, 'player'));
    enemyUnits.forEach((u) => upsert(u, 'enemy'));

    for (const [uid] of this.unitVisuals) {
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
        const rig = buildChampionRig(u.champId, u.star, u.team, this.textures.contactShadow, u.items);
        rig.root.position.set(u.x, 0.08, u.z);
        rig.root.rotation.y = u.facing;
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
          castKind: CHAMPIONS[u.champId]?.spellKind ?? 'arcane_nova',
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
      entry.targetX = u.x;
      entry.targetZ = u.z;
      entry.targetFacing = u.facing;
      entry.hp = u.hp;
      entry.maxHp = u.maxHp;
      entry.shield = u.shield;
      entry.mana = u.mana;
      entry.maxMana = u.maxMana;
      entry.alive = u.alive;
      entry.rig.updateItems(u.items);
      this.updateDomItems(entry, u.items);
    }

    // Hide bench units during combat check? Keep bench visible, only remove gone combat ghosts
    for (const [uid, entry] of this.unitVisuals) {
      if (entry.location === 'board' && !seen.has(uid)) {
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
          ? { color: '#7cf5f0', emissive: '#d678ff', ring: '#ffe066', ei: 1.15 }
          : orb.rarity === 'gold'
            ? { color: '#ffd24c', emissive: '#e69a12', ring: '#ffe57f', ei: 0.95 }
            : orb.rarity === 'blue'
              ? { color: '#3ea6ff', emissive: '#176fe6', ring: '#78c6ff', ei: 0.9 }
              : { color: '#d0d8e2', emissive: '#7b8b9e', ring: '#cbd5e1', ei: 0.55 };

      const sphereMat = new THREE.MeshStandardMaterial({
        color: palette.color,
        emissive: palette.emissive,
        emissiveIntensity: palette.ei,
        roughness: 0.12,
        metalness: 0.55,
      });
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 18), sphereMat);
      sphere.position.y = 0.54;

      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 }),
      );
      core.position.y = 0.54;

      const ringMat = new THREE.MeshBasicMaterial({
        color: palette.ring,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.72, 28), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      group.add(sphere, core, ring);

      if (orb.rarity === 'blue' || orb.rarity === 'gold' || orb.rarity === 'prismatic') {
        const outerHalo = new THREE.Mesh(
          new THREE.TorusGeometry(0.55, 0.04, 8, 24),
          new THREE.MeshBasicMaterial({ color: palette.ring, transparent: true, opacity: 0.78 }),
        );
        outerHalo.position.y = 0.54;
        outerHalo.rotation.x = Math.PI * 0.36;
        group.add(outerHalo);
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
      this.orbVisuals.set(orb.id, { group, rarity: orb.rarity, mat: sphereMat, ringMat });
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
    if (ev.kind === 'attack' && ev.isRanged) {
      this.spawnProjectile(ev.fromX, ev.fromZ, ev.toX, ev.toZ, ev.color, 1.35);
    } else if (ev.kind === 'spell') {
      this.spawnRing(ev.toX, ev.toZ, ev.color, 3.2);
      this.spawnBurst(ev.toX, 0.9, ev.toZ, ev.color, 14);
      this.trauma = Math.min(1, this.trauma + 0.32);
    } else if (ev.kind === 'merge') {
      this.spawnRing(ev.toX, ev.toZ, '#ffd452', 3.6);
      this.spawnBurst(ev.toX, 1.1, ev.toZ, '#ffd452', 20);
      this.trauma = Math.min(1, this.trauma + 0.25);
    } else if (ev.kind === 'hit') {
      this.spawnBurst(ev.toX, 0.9, ev.toZ, ev.color, ev.isCrit ? 10 : 5);
    } else if (ev.kind === 'heal') {
      this.spawnBurst(ev.toX, 0.85, ev.toZ, '#64f090', 7);
    } else if (ev.kind === 'death') {
      this.spawnBurst(ev.toX, 0.7, ev.toZ, ev.color, 12);
    }

    if (ev.text) {
      this.spawnFloatingText(ev.toX, ev.toZ, ev.text, ev.color, ev.isCrit);
    }
  }

  public triggerUnitSwing(uid: string): void {
    const entry = this.unitVisuals.get(uid);
    if (entry) entry.attackTimer = 0.34;
  }

  public triggerUnitCast(uid: string, spellKind: SpellKind): void {
    const entry = this.unitVisuals.get(uid);
    if (!entry) return;
    entry.castKind = spellKind;
    entry.castTimer = 0.58;
  }

  public triggerUnitFlash(uid: string): void {
    const entry = this.unitVisuals.get(uid);
    if (entry) entry.flashTimer = 0.14;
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
    p.mesh.position.set(fromX, 1.0, fromZ);
    p.mesh.visible = true;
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
    this._vec3.set(x, 2.2, z).project(this.camera);
    if (this._vec3.z < -1 || this._vec3.z > 1) return;
    const w = this.hudOverlayEl.clientWidth || window.innerWidth;
    const h = this.hudOverlayEl.clientHeight || window.innerHeight;
    const sx = (this._vec3.x * 0.5 + 0.5) * w;
    const sy = (-this._vec3.y * 0.5 + 0.5) * h;

    const el = document.createElement('div');
    el.className = 'dmg-pop font-num font-bold pointer-events-none';
    el.style.position = 'absolute';
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.style.color = color;
    el.style.fontSize = isCrit ? '18px' : '13px';
    el.style.textShadow = '0 2px 5px rgba(0,0,0,0.92)';
    el.textContent = text;
    this.hudOverlayEl.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, 860);
  }

  private attachDomBar(entry: UnitVisualEntry): void {
    const def = CHAMPIONS[entry.champId];
    const bar = document.createElement('div');
    bar.style.position = 'absolute';
    bar.style.width = entry.star === 3 ? '72px' : '64px';
    bar.style.transform = 'translate(-50%, -100%)';
    bar.style.pointerEvents = 'none';

    const itemRow = document.createElement('div');
    itemRow.style.display = 'none';
    itemRow.style.justifyContent = 'center';
    itemRow.style.alignItems = 'center';
    itemRow.style.gap = '2px';
    itemRow.style.marginBottom = '2px';
    itemRow.style.minHeight = '17px';
    bar.appendChild(itemRow);

    const stars = document.createElement('div');
    stars.style.fontSize = '9px';
    stars.style.lineHeight = '10px';
    stars.style.textAlign = 'center';
    stars.style.fontWeight = '900';
    stars.style.textShadow = '0 1px 3px rgba(0,0,0,0.95)';
    stars.style.color = entry.star === 3 ? '#ffd859' : entry.star === 2 ? '#e2edf7' : '#d6a572';
    stars.textContent = def?.isPvE ? '' : '★'.repeat(entry.star);

    const hpTrack = document.createElement('div');
    hpTrack.style.height = '6px';
    hpTrack.style.background = 'rgba(5, 10, 16, 0.9)';
    hpTrack.style.border = '1px solid rgba(255,255,255,0.22)';
    hpTrack.style.position = 'relative';
    hpTrack.style.overflow = 'hidden';

    const hpFill = document.createElement('div');
    hpFill.style.height = '100%';
    hpFill.style.width = '100%';
    hpFill.style.background = entry.team === 'player' ? '#24c48a' : '#df4f4f';

    const shieldFill = document.createElement('div');
    shieldFill.style.position = 'absolute';
    shieldFill.style.top = '0';
    shieldFill.style.right = '0';
    shieldFill.style.height = '100%';
    shieldFill.style.width = '0%';
    shieldFill.style.background = '#e6f4ff';

    hpTrack.appendChild(hpFill);
    hpTrack.appendChild(shieldFill);

    const manaTrack = document.createElement('div');
    manaTrack.style.height = '3px';
    manaTrack.style.background = 'rgba(5, 10, 16, 0.85)';
    manaTrack.style.marginTop = '1px';

    const manaFill = document.createElement('div');
    manaFill.style.height = '100%';
    manaFill.style.width = '0%';
    manaFill.style.background = '#33b9ff';
    manaTrack.appendChild(manaFill);

    bar.appendChild(stars);
    bar.appendChild(hpTrack);
    bar.appendChild(manaTrack);
    this.hudOverlayEl.appendChild(bar);

    entry.domBar = bar;
    entry.domItemRow = itemRow;
    entry.domHpFill = hpFill;
    entry.domShieldFill = shieldFill;
    entry.domManaFill = manaFill;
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
      icon.width = 17;
      icon.height = 17;
      icon.alt = item.name;
      icon.title = item.name;
      icon.draggable = false;
      icon.style.width = '17px';
      icon.style.height = '17px';
      icon.style.objectFit = 'cover';
      icon.style.border = `1px solid ${item.color}`;
      icon.style.background = 'rgba(5, 11, 18, 0.95)';
      if (item.iconUrl) icon.src = item.iconUrl;
      row.appendChild(icon);
    }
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

  private handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || this.isTitleScreen) return;
    this.updatePointer(e.clientX, e.clientY);
    this._raycaster.setFromCamera(this._pointer, this.camera);

    // 1. Carousel picking
    if (this.carouselActive) {
      const hits = this._raycaster.intersectObjects(this.carouselGroup.children, true);
      for (const h of hits) {
        if (h.object.userData?.kind === 'carousel' && h.object.userData.offerId) {
          this.callbacks.onPickCarousel(h.object.userData.offerId);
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
        if (team === 'player' && this.currentPhase === 'planning') {
          this.dragUid = uid;
        }
        return;
      }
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
    this.updatePointer(e.clientX, e.clientY);
    this._raycaster.setFromCamera(this._pointer, this.camera);

    if (this.dragUid) {
      const entry = this.unitVisuals.get(this.dragUid);
      if (entry && this._raycaster.ray.intersectPlane(this.dragPlane, this._hitPoint)) {
        entry.rig.root.position.set(this._hitPoint.x, 0.95, this._hitPoint.z);
      }
      // Show target hex glow
      const targets = this.hexMeshes.filter((h) => isPlayerHex(h.col, h.row)).map((h) => h.mesh);
      const hits = this._raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const { col, row } = hits[0].object.userData;
        const p = hexToWorld(col, row);
        this.hoverHexMesh.position.set(p.x, 0.11, p.z);
        this.hoverHexMesh.visible = true;
      } else {
        this.hoverHexMesh.visible = false;
      }
      return;
    }

    this.hoverHexMesh.visible = false;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.dragUid) return;
    const uid = this.dragUid;
    this.dragUid = null;
    this.hoverHexMesh.visible = false;
    this.updatePointer(e.clientX, e.clientY);
    this._raycaster.setFromCamera(this._pointer, this.camera);

    // Check drop on player hex grid
    const playerHexes = this.hexMeshes.filter((h) => isPlayerHex(h.col, h.row)).map((h) => h.mesh);
    const hexHits = this._raycaster.intersectObjects(playerHexes, false);
    if (hexHits.length > 0) {
      const { col, row } = hexHits[0].object.userData;
      this.callbacks.onMoveUnit(uid, { location: 'board', col, row });
      return;
    }

    // Check drop on player bench
    const playerBench = this.benchMeshes.filter((b) => b.side === 'player').map((b) => b.mesh);
    const benchHits = this._raycaster.intersectObjects(playerBench, false);
    if (benchHits.length > 0) {
      const { index } = benchHits[0].object.userData;
      this.callbacks.onMoveUnit(uid, { location: 'bench', benchIndex: index });
      return;
    }

    // Snap back to original position
    const entry = this.unitVisuals.get(uid);
    if (entry) {
      entry.rig.root.position.set(entry.targetX, 0.08, entry.targetZ);
    }
  };

  private handleResize(): void {
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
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
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.onTickCallback(dt);
    this.animateScene(dt);
    this.renderer.render(this.scene, this.camera);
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
      this._camPos.set(Math.sin(a) * 20, 14.5, Math.cos(a) * 19.5);
      this._camLook.set(0, 0.8, 0);
    } else if (this.cameraPreset === 'close') {
      this._camPos.set(0, 12.2, 14.8);
      this._camLook.set(0, 0.4, 1.4);
    } else if (this.cameraPreset === 'orbit') {
      const a = this.elapsed * 0.22;
      this._camPos.set(Math.sin(a) * 19.5, 14.8, Math.cos(a) * 18.8);
      this._camLook.set(0, 0.2, 0.8);
    } else {
      // Raise the board in the viewport so the player bench clears the bottom shop dock.
      this._camPos.set(0, 18.4, 19.6);
      this._camLook.set(0, 0, 3.35);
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

    // 2. Rotate Carousel dais champions facing forward along the circle tangent
    if (this.carouselGroup.visible) {
      const rot = this.elapsed * 0.45;
      const radius = 3.9;
      for (const cu of this.carouselUnits) {
        const a = cu.angle + rot;
        cu.rig.root.position.set(Math.cos(a) * radius, 0.08, Math.sin(a) * radius);
        cu.rig.root.rotation.y = -a;
        cu.itemMesh.position.set(
          Math.cos(a) * radius,
          2.25 + Math.sin(this.elapsed * 3 + cu.angle) * 0.14,
          Math.sin(a) * radius,
        );
        cu.itemMesh.rotation.y += dt * 2.2;
      }
    }

    // 3. Animate Little Legend Tactician movement + idle hop + auto-collect nearby loot orbs
    const tx = this.tacticianTarget.x - this.tactician.position.x;
    const tz = this.tacticianTarget.z - this.tactician.position.z;
    const dist = Math.hypot(tx, tz);
    if (dist > 0.12) {
      const step = Math.min(dist, dt * 7.0);
      this.tactician.position.x += (tx / dist) * step;
      this.tactician.position.z += (tz / dist) * step;
      this.tactician.rotation.y = Math.atan2(tx, tz);
      this.tacticianPhase += dt * 11;
      this.tactician.position.y = Math.abs(Math.sin(this.tacticianPhase)) * 0.28;
    } else {
      this.tactician.position.y = Math.sin(this.elapsed * 3) * 0.05;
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

    // 4. Animate Champions (idle breathing, smooth move, swing, hit flash, KO topple)
    const damp = 1 - Math.exp(-10 * dt);
    let idx = 0;
    for (const u of this.unitVisuals.values()) {
      idx += 1;
      if (this.dragUid !== u.uid) {
        u.rig.root.position.x = THREE.MathUtils.lerp(u.rig.root.position.x, u.targetX, damp);
        u.rig.root.position.z = THREE.MathUtils.lerp(u.rig.root.position.z, u.targetZ, damp);
        u.rig.root.position.y = THREE.MathUtils.lerp(u.rig.root.position.y, 0.08, damp);
        // Smooth shortest-angle yaw interpolation
        let diff = u.targetFacing - u.rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        u.rig.root.rotation.y += diff * damp;
      }

      // KO topple transition
      if (!u.alive) {
        u.rig.root.rotation.x = THREE.MathUtils.lerp(u.rig.root.rotation.x, -Math.PI * 0.48, dt * 8);
        u.rig.root.scale.lerp(this._vec3.set(0.01, 0.01, 0.01), dt * 3.8);
        continue;
      } else {
        const targetS = u.rig.baseScale * (u.uid === this.selectedUid ? 1.09 : 1);
        u.rig.root.scale.lerp(this._vec3.set(targetS, targetS, targetS), damp);
      }

      // Grounded idle breathing & walk stride bob (expressive pose without skeletal .anm clips)
      const moveDist = Math.hypot(u.rig.root.position.x - u.prevX, u.rig.root.position.z - u.prevZ);
      u.prevX = u.rig.root.position.x;
      u.prevZ = u.rig.root.position.z;
      const isMoving = moveDist > 0.015 && this.dragUid !== u.uid;

      if (u.rig.haloMesh) {
        u.rig.haloMesh.rotation.z += dt * 1.4;
      }
      u.rig.itemOrbGroup.rotation.y += dt * 0.85;

      // Distinct, upright spell cast & attack motion (never tipping whole .skn body over!)
      if (u.castTimer > 0) {
        u.castTimer = Math.max(0, u.castTimer - dt);
        const p = 1 - u.castTimer / 0.58;
        const arch = Math.sin(p * Math.PI);
        const tilt = u.rig.hasRealModel ? 0.14 : 0.35;
        if (u.castKind === 'meteor_crash' || u.castKind === 'fire_pillar') {
          u.rig.body.position.y = 0.08 + arch * 0.85;
          u.rig.body.rotation.x = p < 0.45 ? -tilt * (p / 0.45) : tilt * Math.sin(((p - 0.45) / 0.55) * Math.PI);
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -arch * 1.1;
        } else if (u.castKind === 'shadow_strike') {
          u.rig.body.position.z = arch * 0.45;
          u.rig.body.position.y = 0.08 + arch * 0.25;
          u.rig.body.rotation.x = arch * tilt;
          u.rig.body.rotation.y = Math.sin(p * Math.PI * 2) * 0.35;
        } else if (u.castKind === 'arcane_nova' || u.castKind === 'heal_bloom') {
          u.rig.body.position.y = 0.08 + arch * 0.38;
          const pulse = 1 + arch * 0.1;
          u.rig.body.scale.set(pulse, 1 + arch * 0.06, pulse);
          u.rig.body.rotation.x = -arch * 0.08;
        } else if (u.castKind === 'arrow_volley') {
          u.rig.body.position.z = -arch * 0.2;
          u.rig.body.rotation.x = -arch * 0.12;
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -Math.sin(p * Math.PI * 2) * 0.35;
        } else {
          // shield_slam / sun_spear
          u.rig.body.position.z = arch * 0.28;
          u.rig.body.position.y = 0.08 + arch * 0.2;
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -arch * 0.85;
        }
      } else if (u.attackTimer > 0) {
        u.attackTimer = Math.max(0, u.attackTimer - dt);
        const p = 1 - u.attackTimer / 0.34;
        const swing = Math.sin(p * Math.PI);
        const isRanged = (CHAMPIONS[u.champId]?.range ?? 1) >= 2;
        if (isRanged) {
          u.rig.body.position.z = -swing * 0.14;
          u.rig.body.rotation.x = -swing * 0.08;
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -swing * 0.22;
        } else {
          u.rig.body.position.z = swing * 0.26;
          u.rig.body.rotation.x = swing * (u.rig.hasRealModel ? 0.12 : 0.18);
          if (!u.rig.hasRealModel) u.rig.weaponPivot.rotation.x = -swing * 0.82;
        }
        u.rig.body.scale.set(1, 1, 1);
      } else {
        const breath = Math.sin(this.elapsed * 2.8 + idx * 1.13);
        const targetY = isMoving
          ? 0.08 + Math.abs(Math.sin(u.walkPhase)) * 0.14
          : 0.08 + (breath * 0.5 + 0.5) * 0.02;
        if (isMoving) u.walkPhase += dt * 11.5;
        u.rig.body.position.y = THREE.MathUtils.lerp(u.rig.body.position.y, targetY, dt * 12);
        u.rig.body.position.z = THREE.MathUtils.lerp(u.rig.body.position.z, 0, dt * 12);
        u.rig.body.rotation.x = THREE.MathUtils.lerp(u.rig.body.rotation.x, isMoving ? 0.08 : 0, dt * 10);
        u.rig.body.rotation.y = THREE.MathUtils.lerp(u.rig.body.rotation.y, 0, dt * 10);
        u.rig.body.rotation.z = THREE.MathUtils.lerp(
          u.rig.body.rotation.z,
          isMoving ? Math.sin(u.walkPhase) * 0.05 : Math.sin(this.elapsed * 1.4 + idx) * 0.012,
          dt * 10,
        );
        u.rig.weaponPivot.rotation.x = THREE.MathUtils.lerp(u.rig.weaponPivot.rotation.x, 0, dt * 12);
        const sy = isMoving ? 1 : 1 + breath * 0.018;
        const sxz = isMoving ? 1 : 1 - breath * 0.008;
        u.rig.body.scale.set(sxz, sy, sxz);
      }

      // Hit flash decay
      if (u.flashTimer > 0) {
        u.flashTimer = Math.max(0, u.flashTimer - dt);
        u.rig.setFlash(u.flashTimer / 0.14);
      } else {
        u.rig.setFlash(0);
      }
    }

    // 5. Float loot orbs gently + shimmer prismatic orbs across cyan -> magenta -> gold
    let oi = 0;
    for (const entry of this.orbVisuals.values()) {
      oi += 1;
      entry.group.position.y = 0.1 + Math.sin(this.elapsed * 3.2 + oi) * 0.14;
      entry.group.rotation.y += dt * (entry.rarity === 'prismatic' ? 2.4 : 1.5);
      if (entry.rarity === 'prismatic') {
        const hue = (this.elapsed * 0.28 + oi * 0.2) % 1;
        entry.mat.color.setHSL(hue, 0.85, 0.72);
        entry.mat.emissive.setHSL((hue + 0.14) % 1, 0.9, 0.56);
        entry.ringMat.color.setHSL((hue + 0.5) % 1, 0.9, 0.72);
      }
    }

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
      const y = 1.05 + Math.sin(p.t * Math.PI) * p.arc;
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
    const w = this.hudOverlayEl.clientWidth || window.innerWidth;
    const h = this.hudOverlayEl.clientHeight || window.innerHeight;
    const showBars = !this.isTitleScreen && !this.carouselActive;

    for (const u of this.unitVisuals.values()) {
      if (!u.domBar) continue;
      if (!showBars || !u.alive || (u.location === 'bench' && this.currentPhase === 'combat')) {
        u.domBar.style.display = 'none';
        continue;
      }
      const def = CHAMPIONS[u.champId];
      const baseH = def?.isPvE && def.archetype === 'minion'
        ? 1.5
        : def?.cost === 7
          ? 2.45
          : 2.05;
      const heightOffset = baseH * u.rig.baseScale;
      this._vec3.set(u.rig.root.position.x, heightOffset, u.rig.root.position.z).project(this.camera);
      if (this._vec3.z < -1 || this._vec3.z > 1) {
        u.domBar.style.display = 'none';
        continue;
      }
      u.domBar.style.display = 'block';
      u.domBar.style.left = `${(this._vec3.x * 0.5 + 0.5) * w}px`;
      u.domBar.style.top = `${(-this._vec3.y * 0.5 + 0.5) * h}px`;

      const hpPct = Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100));
      const shieldPct = Math.max(0, Math.min(100, (u.shield / Math.max(1, u.maxHp)) * 100));
      const manaPct = Math.max(0, Math.min(100, (u.mana / Math.max(1, u.maxMana)) * 100));
      if (u.domHpFill) u.domHpFill.style.width = `${hpPct}%`;
      if (u.domShieldFill) u.domShieldFill.style.width = `${shieldPct}%`;
      if (u.domManaFill) u.domManaFill.style.width = `${manaPct}%`;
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
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    el.removeEventListener('webglcontextlost', this.onContextLost);
    el.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.tacticianDomBar.remove();
    for (const u of this.unitVisuals.values()) {
      u.domBar?.remove();
    }
    this.unitVisuals.clear();
    this.textures.dispose();
    this.renderer.dispose();
    if (el.parentElement) el.parentElement.removeChild(el);
  }
}
