import * as THREE from 'three';
import { CHAMPIONS, DEFAULT_CHAMPION_ID } from './data';
import {
  DEFAULT_PENGU_CUSTOMIZATION,
  PenguCustomization,
  getPenguAuraPreset,
  getPenguSkinPreset,
  getPenguStarScale,
} from './penguCustomization';
import { loadChampionModelGroup } from './sknLoader';
import type { CastVariant } from './castTimings';

export type ChampionAnimState = 'idle' | 'run' | 'attack' | 'cast' | 'death';

export interface ChampionRig {
  root: THREE.Group;
  body: THREE.Group;
  weaponPivot: THREE.Group;
  leftArm: THREE.Group;
  haloMesh?: THREE.Object3D;
  baseRingMat: THREE.MeshStandardMaterial;
  hitFlashMats: THREE.MeshStandardMaterial[];
  baseScale: number;
  headY: number;
  hasRealModel: boolean;
  hasRealAnimation: boolean;
  mixer?: THREE.AnimationMixer;
  actions?: Partial<Record<ChampionAnimState, THREE.AnimationAction>>;
  activeAction?: ChampionAnimState;
  playAction: (state: ChampionAnimState, fadeSeconds?: number) => void;
  /** Plays a skill as its real clip chain. Returns false when the clips are not loaded (yet). */
  startCast: (variant: CastVariant) => boolean;
  /** Advances the clip chain; returns false once it has finished. */
  updateCast: (dt: number) => boolean;
  setFlash: (amount: number) => void;
  setTint: (hex: number, intensity: number) => void;
  /** Turns the whole model to solid gold and back. */
  /** Bright gold (Zhonya), or grey stone. */
  setGilded: (on: boolean, stone?: boolean) => void;
}

const ANIM_CLIP_PATTERNS: Record<ChampionAnimState, RegExp> = {
  idle: /(idle|stand|breath)/i,
  run: /(run|walk|move)/i,
  attack: /(attack|auto|slash|strike|shoot)/i,
  cast: /(spell|cast|ult|skill|channel|ewarpattack|demonwindup|roar|ability|activation|[qwer]activate|[qwer]dash|attack2|attack02)/i,
  death: /(death|die|dead)/i,
};

function bindGlbActions(
  mixer: THREE.AnimationMixer,
  clips: THREE.AnimationClip[],
): Partial<Record<ChampionAnimState, THREE.AnimationAction>> {
  const actions: Partial<Record<ChampionAnimState, THREE.AnimationAction>> = {};
  for (const state of Object.keys(ANIM_CLIP_PATTERNS) as ChampionAnimState[]) {
    const matches = clips.filter(
      (c) =>
        ANIM_CLIP_PATTERNS[state].test(c.name) &&
        (state === 'idle' || !/(toidle|intoidle|spell_exit|traitactivation)/i.test(c.name)),
    );
    const clip =
      state === 'cast'
        ? matches.find((c) => /_spell$/i.test(c.name)) ??
          matches.find((c) => /spell1a|spell1$|spell$/i.test(c.name)) ??
          matches.find((c) => /spell_loop/i.test(c.name)) ??
          matches.find((c) => /spell_intro/i.test(c.name)) ??
          matches.find((c) => /spell2/i.test(c.name)) ??
          matches.find((c) => /ewarpattack01/i.test(c.name)) ??
          matches[0]
        : matches[0];
    if (!clip) continue;
    const action = mixer.clipAction(clip);
    if (state === 'idle' || state === 'run') {
      action.setLoop(THREE.LoopRepeat, Infinity);
    } else if (state === 'death') {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = false;
    }
    actions[state] = action;
  }
  if (!actions.idle && clips.length > 0) {
    const fallback = mixer.clipAction(clips[0]);
    fallback.setLoop(THREE.LoopRepeat, Infinity);
    actions.idle = fallback;
  }
  return actions;
}

const STAR_RING_COLORS: Record<number, { color: number; metalness: number; roughness: number; emissive: number }> = {
  1: { color: 0xb07a42, metalness: 0.72, roughness: 0.36, emissive: 0x000000 },
  2: { color: 0xdce6f2, metalness: 0.9, roughness: 0.2, emissive: 0x1d354d },
  3: { color: 0xffd25a, metalness: 0.95, roughness: 0.14, emissive: 0x704900 },
  4: { color: 0xfff0a8, metalness: 0.98, roughness: 0.1, emissive: 0x9a5f00 },
};

function makeMat(
  color: string | number,
  roughness: number,
  metalness: number,
  emissive: string | number = 0x000000,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function addShadow(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

// Champions are rendered at real TFT board scale: tall, readable silhouettes that fill the hex.
const PROC_MODEL_SCALE = 1.24;
/** Yordles, children and the cat stand well below everyone else, as in the real game. */
const SHORT_CHAMPIONS: Readonly<Record<string, number>> = {
  sru_scuttle: 1.2,
  sru_scuttle_giant: 3,
  sru_murkwolf_big: 1.7,
  sru_murkwolf: 1.25,
  sru_raptor: 1.9,
  sru_raptormini: 1.25,
  sru_dragon_air: 3.2,
  sru_elderdragon: 3.4,
  sru_riftherald: 3,
  DA_Yuumi19: 1.2,
  DA_Teemo19: 1.4,
  DA_Ziggs19: 1.4,
  DA_Tristana19: 1.4,
  DA_Lulu19: 1.45,
  DA_Kennen19: 1.4,
  DA_Gnar19: 1.4,
  DA_Kobuko19: 1.45,
  DA_Amumu19: 1.45,
  DA_Annie19: 1.5,
};

export function getChampionBaseScale(def: { isPvE?: boolean; archetype: string }, star: 1 | 2 | 3 | 4): number {
  return def.isPvE
    ? def.archetype === 'golem'
      ? 1.12
      : 0.84
    : star === 1
      ? 1.0
      : star === 2
        ? 1.14
        : star === 3
          ? 1.28
          : 1.42;
}

export function buildChampionRig(
  champId: string,
  star: 1 | 2 | 3 | 4,
  team: 'player' | 'enemy',
  contactShadowTex: THREE.Texture,
): ChampionRig {
  const def = CHAMPIONS[champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
  const pal = def.palette;

  const root = new THREE.Group();
  root.userData = { champId, star, team };

  const baseScale = getChampionBaseScale(def, star);

  // Soft radial contact shadow disc (anchored firmly against the sunlit dirt clearing)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // Star color is reserved for the three-star crown and selection feedback.
  const sr = STAR_RING_COLORS[star];
  const baseRingMat = new THREE.MeshStandardMaterial({
    color: sr.color,
    metalness: sr.metalness,
    roughness: sr.roughness,
    emissive: sr.emissive,
    emissiveIntensity: star >= 3 ? 0.65 : star === 2 ? 0.3 : 0,
  });
  // Character feet sit directly on the board hex, as in TFT.
  const body = new THREE.Group();
  body.position.y = 0;
  root.add(body);

  const primaryMat = makeMat(pal.primary, 0.68, 0.18);
  const armorMat = makeMat(pal.secondary, 0.28, 0.78);
  const accentMat = makeMat(pal.accent, 0.24, 0.85, pal.glow, star >= 3 ? 0.28 : 0.08);
  const skinMat = makeMat(pal.skin, 0.72, 0.04);
  const weaponMat = makeMat(pal.weapon, 0.18, 0.88, pal.glow, 0.2);
  const glowMat = makeMat(pal.glow, 0.18, 0.1, pal.glow, 1.35);

  const hitFlashMats = [primaryMat, armorMat, accentMat, skinMat, weaponMat];

  const weaponPivot = new THREE.Group();
  const leftArm = new THREE.Group();
  let haloMesh: THREE.Object3D | undefined;

  // Build silhouette by archetype (8-14 distinct articulated parts each)
  if (def.archetype === 'knight' || def.archetype === 'paladin') {
    // Greaves / Legs
    const legGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.48, 10);
    const lLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    lLeg.position.set(-0.16, 0.24, 0);
    const rLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    rLeg.position.set(0.16, 0.24, 0);
    body.add(lLeg, rLeg);

    // Armored Cuirass
    const torso = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.23, 0.66, 8), armorMat));
    torso.position.y = 0.76;
    body.add(torso);

    // Tabard / Waist cloth
    const tabard = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.12), primaryMat));
    tabard.position.set(0, 0.44, 0.2);
    body.add(tabard);

    // Chest crest
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), accentMat);
    crest.scale.set(1, 1.25, 0.55);
    crest.position.set(0, 0.88, 0.26);
    body.add(crest);

    // Heroic flowing cape
    const cape = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.92, 0.06), primaryMat));
    cape.position.set(0, 0.64, -0.26);
    cape.rotation.x = 0.22;
    body.add(cape);

    // Beveled Pauldrons
    const pauldronGeo = new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const lPauldron = addShadow(new THREE.Mesh(pauldronGeo, accentMat));
    lPauldron.position.set(-0.37, 0.98, 0);
    lPauldron.rotation.z = 0.4;
    const rPauldron = addShadow(new THREE.Mesh(pauldronGeo, accentMat));
    rPauldron.position.set(0.37, 0.98, 0);
    rPauldron.rotation.z = -0.4;
    body.add(lPauldron, rPauldron);

    // Head & Helmet
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), skinMat));
    head.position.set(0, 1.28, 0);
    body.add(head);

    const helm = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.22, 10), armorMat));
    helm.position.set(0, 1.38, 0);
    body.add(helm);

    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 6), def.archetype === 'paladin' ? glowMat : accentMat);
    plume.position.set(0, 1.62, -0.05);
    plume.rotation.x = -0.4;
    body.add(plume);

    // Eyes visor glow
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.08), glowMat);
    visor.position.set(0, 1.29, 0.17);
    body.add(visor);

    // Left Arm + Kite Shield
    leftArm.position.set(-0.38, 0.92, 0.05);
    const shield = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.48), primaryMat));
    shield.position.set(-0.16, -0.14, 0.22);
    const shieldRim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.08), accentMat);
    shieldRim.position.set(-0.16, -0.14, 0.44);
    leftArm.add(shield, shieldRim);
    body.add(leftArm);

    // Right Arm + Broadsword or Sun Spear
    weaponPivot.position.set(0.38, 0.92, 0.05);
    if (def.archetype === 'paladin') {
      const shaft = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.65, 8), armorMat));
      shaft.position.set(0.1, 0.26, 0.25);
      shaft.rotation.x = Math.PI * 0.18;
      const spearHead = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.52, 4), weaponMat);
      spearHead.position.set(0.1, 0.95, 0.62);
      spearHead.rotation.x = Math.PI * 0.18;
      weaponPivot.add(shaft, spearHead);

      // Radiant wing crests & halo
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 8, 24), glowMat);
      halo.position.set(0, 1.52, -0.22);
      body.add(halo);
      haloMesh = halo;
    } else {
      const hilt = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), accentMat));
      hilt.position.set(0.1, -0.05, 0.22);
      hilt.rotation.x = Math.PI * 0.35;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), accentMat);
      guard.position.set(0.1, 0.08, 0.32);
      const blade = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.05), weaponMat));
      blade.position.set(0.1, 0.56, 0.42);
      blade.rotation.x = 0.22;
      weaponPivot.add(hilt, guard, blade);
    }
    body.add(weaponPivot);
  } else if (def.archetype === 'mage') {
    // Flared arcane robe via LatheGeometry
    const robePts = [
      new THREE.Vector2(0.44, 0),
      new THREE.Vector2(0.36, 0.35),
      new THREE.Vector2(0.24, 0.78),
      new THREE.Vector2(0.3, 1.05),
      new THREE.Vector2(0.16, 1.12),
    ];
    const robeGeo = new THREE.LatheGeometry(robePts, 14);
    const robe = addShadow(new THREE.Mesh(robeGeo, primaryMat));
    body.add(robe);

    // Ornate shoulder mantle
    const mantle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.22, 12), accentMat));
    mantle.position.y = 1.0;
    body.add(mantle);

    // Front arcane sash
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.76, 0.08), accentMat);
    sash.position.set(0, 0.58, 0.26);
    body.add(sash);

    // Head + Crown / Tiara
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), skinMat));
    head.position.set(0, 1.3, 0);
    body.add(head);

    const hair = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.215, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.7), armorMat));
    hair.position.set(0, 1.34, -0.04);
    body.add(hair);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.032, 6, 12), accentMat);
    crown.rotation.x = Math.PI / 2 - 0.15;
    crown.position.set(0, 1.46, 0);
    body.add(crown);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.06), glowMat);
    eyes.position.set(0, 1.3, 0.16);
    body.add(eyes);

    // Floating arcane focus ring behind head
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.028, 8, 24), glowMat);
    ring.position.set(0, 1.24, -0.26);
    body.add(ring);
    haloMesh = ring;

    // Left arm gesturing
    leftArm.position.set(-0.32, 0.96, 0.08);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), glowMat);
    orb.position.set(-0.14, 0.12, 0.28);
    leftArm.add(orb);
    body.add(leftArm);

    // Right arm + Crystal Staff
    weaponPivot.position.set(0.34, 0.94, 0.06);
    const staff = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.5, 8), accentMat));
    staff.position.set(0.1, 0.28, 0.22);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), glowMat);
    crystal.scale.set(0.85, 1.35, 0.85);
    crystal.position.set(0.1, 1.12, 0.22);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), accentMat);
    cradle.position.set(0.1, 1.04, 0.22);
    weaponPivot.add(staff, crystal, cradle);
    body.add(weaponPivot);
  } else if (def.archetype === 'archer') {
    // Boots & legs
    const legGeo = new THREE.CylinderGeometry(0.095, 0.11, 0.48, 10);
    const lLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    lLeg.position.set(-0.14, 0.24, 0);
    const rLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    rLeg.position.set(0.14, 0.24, 0);
    body.add(lLeg, rLeg);

    // Ranger tunic
    const torso = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.62, 10), primaryMat));
    torso.position.y = 0.72;
    body.add(torso);

    // Leather belt + buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.09, 10), armorMat);
    belt.position.y = 0.52;
    body.add(belt);

    // Cloak & Quiver
    const cloak = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.76, 0.06), primaryMat));
    cloak.position.set(0, 0.66, -0.22);
    cloak.rotation.x = 0.25;
    body.add(cloak);

    const quiver = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.48, 8), armorMat));
    quiver.position.set(-0.18, 0.94, -0.22);
    quiver.rotation.z = -0.35;
    body.add(quiver);

    // Head + Ranger Hood
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), skinMat));
    head.position.set(0, 1.24, 0);
    body.add(head);

    const hood = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.44, 8), primaryMat));
    hood.position.set(0, 1.38, -0.05);
    hood.rotation.x = -0.28;
    body.add(hood);

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.06), glowMat);
    eyes.position.set(0, 1.25, 0.15);
    body.add(eyes);

    // Left arm steady
    leftArm.position.set(-0.3, 0.9, 0.08);
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.34, 8), armorMat);
    bracer.rotation.x = Math.PI * 0.42;
    bracer.position.set(0, -0.05, 0.18);
    leftArm.add(bracer);
    body.add(leftArm);

    // Right arm + Recurve Energy Bow
    weaponPivot.position.set(0.32, 0.9, 0.12);
    const bowArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.042, 8, 20, Math.PI * 0.85),
      weaponMat,
    );
    bowArc.position.set(0.08, 0, 0.24);
    bowArc.rotation.y = Math.PI / 2;
    bowArc.rotation.z = Math.PI * 0.08;
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.78, 6), glowMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0.08, 0.02, 0.45);
    weaponPivot.add(bowArc, arrow);
    body.add(weaponPivot);
  } else if (def.archetype === 'assassin') {
    const legGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.46, 8);
    const lLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    lLeg.position.set(-0.15, 0.22, -0.06);
    const rLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    rLeg.position.set(0.15, 0.22, 0.06);
    body.add(lLeg, rLeg);

    // Crouched lean torso
    const torso = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.56, 8), primaryMat));
    torso.position.set(0, 0.68, 0.05);
    torso.rotation.x = 0.24;
    body.add(torso);

    // Flowing scarf tails
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.05), accentMat);
    scarf.position.set(0, 0.76, -0.26);
    scarf.rotation.x = 0.58;
    body.add(scarf);

    // Hooded head + glowing eyes
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), primaryMat));
    head.position.set(0, 1.14, 0.12);
    body.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.06), glowMat);
    visor.position.set(0, 1.16, 0.27);
    body.add(visor);

    // Twin curved daggers
    leftArm.position.set(-0.32, 0.84, 0.1);
    const d1 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.65, 4), weaponMat);
    d1.rotation.x = Math.PI * 0.42;
    d1.position.set(-0.08, -0.06, 0.34);
    leftArm.add(d1);
    body.add(leftArm);

    weaponPivot.position.set(0.32, 0.84, 0.1);
    const d2 = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.65, 4), weaponMat);
    d2.rotation.x = Math.PI * 0.42;
    d2.position.set(0.08, -0.06, 0.34);
    weaponPivot.add(d2);
    body.add(weaponPivot);
  } else {
    // beast, golem, or minion — hulking armored bruiser silhouette
    const isBig = def.archetype !== 'minion';
    const legH = isBig ? 0.44 : 0.32;
    const legGeo = new THREE.BoxGeometry(isBig ? 0.26 : 0.16, legH, isBig ? 0.26 : 0.16);
    const lLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    lLeg.position.set(isBig ? -0.22 : -0.13, legH * 0.5, 0);
    const rLeg = addShadow(new THREE.Mesh(legGeo, armorMat));
    rLeg.position.set(isBig ? 0.22 : 0.13, legH * 0.5, 0);
    body.add(lLeg, rLeg);

    // Massive chest hull
    const chest = addShadow(
      new THREE.Mesh(
        new THREE.DodecahedronGeometry(isBig ? 0.48 : 0.3, 0),
        primaryMat,
      ),
    );
    chest.position.y = isBig ? 0.86 : 0.56;
    chest.scale.set(1.15, 0.96, 0.95);
    body.add(chest);

    // Glowing elemental core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(isBig ? 0.16 : 0.1, 0), glowMat);
    core.position.set(0, isBig ? 0.88 : 0.58, isBig ? 0.38 : 0.24);
    body.add(core);

    // Head + Horns
    const head = addShadow(
      new THREE.Mesh(new THREE.BoxGeometry(isBig ? 0.38 : 0.24, isBig ? 0.32 : 0.22, isBig ? 0.36 : 0.24), armorMat),
    );
    head.position.set(0, isBig ? 1.32 : 0.9, 0.08);
    body.add(head);

    if (isBig) {
      const hornGeo = new THREE.ConeGeometry(0.08, 0.42, 6);
      const lHorn = new THREE.Mesh(hornGeo, accentMat);
      lHorn.position.set(-0.22, 1.56, 0.04);
      lHorn.rotation.z = 0.48;
      const rHorn = new THREE.Mesh(hornGeo, accentMat);
      rHorn.position.set(0.22, 1.56, 0.04);
      rHorn.rotation.z = -0.48;
      body.add(lHorn, rHorn);
    }

    const eyes = new THREE.Mesh(new THREE.BoxGeometry(isBig ? 0.26 : 0.16, 0.06, 0.06), glowMat);
    eyes.position.set(0, isBig ? 1.34 : 0.92, isBig ? 0.26 : 0.2);
    body.add(eyes);

    // Heavy fists / warhammer
    leftArm.position.set(isBig ? -0.52 : -0.34, isBig ? 0.9 : 0.6, 0);
    const lFist = addShadow(new THREE.Mesh(new THREE.BoxGeometry(isBig ? 0.28 : 0.16, isBig ? 0.48 : 0.3, isBig ? 0.28 : 0.16), armorMat));
    lFist.position.set(-0.08, -0.18, 0.12);
    leftArm.add(lFist);
    body.add(leftArm);

    weaponPivot.position.set(isBig ? 0.52 : 0.34, isBig ? 0.9 : 0.6, 0);
    const rFist = addShadow(new THREE.Mesh(new THREE.BoxGeometry(isBig ? 0.32 : 0.18, isBig ? 0.5 : 0.3, isBig ? 0.32 : 0.18), weaponMat));
    rFist.position.set(0.08, -0.16, 0.16);
    weaponPivot.add(rFist);
    body.add(weaponPivot);
  }

  // 3-star radiant crown halo (and 4-star double prismatic-gold crown) floating above champion
  if (star >= 3 && !def.isPvE) {
    const starCrown = new THREE.Mesh(
      new THREE.TorusGeometry(star >= 4 ? 0.4 : 0.32, star >= 4 ? 0.052 : 0.04, 8, 6),
      baseRingMat,
    );
    starCrown.rotation.x = Math.PI / 2;
    starCrown.position.y = 1.9;
    if (star >= 4) {
      const innerCrown = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.036, 8, 6),
        makeMat('#7cf5f0', 0.12, 0.4, '#7cf5f0', 0.9),
      );
      innerCrown.position.z = -0.14;
      starCrown.add(innerCrown);
    }
    body.add(starCrown);
    if (!haloMesh) haloMesh = starCrown;
  }

  // Wrap the procedural fallback parts so they can be scaled up to match the real .skn model size.
  const procGroup = new THREE.Group();
  const procKids = [...body.children];
  for (const child of procKids) procGroup.add(child);
  if (haloMesh && star >= 3 && !def.isPvE) body.add(haloMesh);
  procGroup.scale.setScalar(PROC_MODEL_SCALE);
  // The stand-in shape only shows when there turns out to be no real model, never while one is on its way.
  procGroup.visible = false;
  body.add(procGroup);

  root.scale.setScalar(baseScale);

  const realHitMats: THREE.MeshStandardMaterial[] = [];
  const baseEmissives = new Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>();
  for (const m of hitFlashMats) {
    baseEmissives.set(m, { color: m.emissive.getHex(), intensity: m.emissiveIntensity });
  }

  // Skill clip chain currently playing, and the action the next clip has to blend out of.
  let castClips: Map<string, THREE.AnimationAction> | undefined;
  let castRun: { steps: Array<{ action: THREE.AnimationAction; from: number; seconds: number }>; index: number; t: number } | null = null;
  let currentAction: THREE.AnimationAction | undefined;
  const enterCastStep = (fadeSeconds: number): void => {
    if (!castRun) return;
    const { action, from, seconds } = castRun.steps[castRun.index];
    const prev = currentAction;
    const loops = from + seconds > action.getClip().duration + 0.05;
    action.reset();
    action.setLoop(loops ? THREE.LoopRepeat : THREE.LoopOnce, loops ? Infinity : 1);
    action.clampWhenFinished = true;
    action.time = from;
    action.setEffectiveTimeScale(1);
    action.setEffectiveWeight(1);
    action.play();
    if (prev && prev !== action) {
      prev.fadeOut(fadeSeconds);
      action.fadeIn(fadeSeconds);
    }
    currentAction = action;
  };

  const rig: ChampionRig = {
    root,
    body,
    weaponPivot,
    leftArm,
    haloMesh,
    baseRingMat,
    hitFlashMats,
    baseScale,
    headY: def.cost === 7 ? 4.2 : def.isPvE && def.archetype === 'minion' ? 2.4 : 3.55,
    hasRealModel: false,
    hasRealAnimation: false,
    playAction: (state: ChampionAnimState, fadeSeconds = 0.15) => {
      if (!rig.actions) return;
      const targetState: ChampionAnimState = rig.actions[state]
        ? state
        : state === 'cast' && rig.actions.attack
          ? 'attack'
          : state === 'death'
            ? state
            : 'idle';
      const next = rig.actions[targetState];
      if (!next) return;
      if (rig.activeAction === targetState && currentAction === next) {
        if (targetState === 'idle' || targetState === 'run' || targetState === 'death') return;
        if (next.isRunning()) return;
      }
      const prev = currentAction;
      const fromCast = castRun !== null;
      castRun = null;
      next.reset();
      next.setEffectiveTimeScale(1);
      next.setEffectiveWeight(1);
      next.play();
      if (prev && prev !== next) {
        // Never time-warp out of a skill: its clips are far shorter than the idle loop.
        prev.crossFadeTo(next, fadeSeconds, !fromCast);
      }
      currentAction = next;
      rig.activeAction = targetState;
    },
    startCast: (variant: CastVariant) => {
      if (!castClips) return false;
      const steps = variant.steps.flatMap((s) => {
        const action = castClips?.get(s.clip);
        return action ? [{ action, from: s.from ?? 0, seconds: s.seconds }] : [];
      });
      if (steps.length === 0) return false;
      castRun = { steps, index: 0, t: 0 };
      rig.activeAction = 'cast';
      enterCastStep(0.08);
      return true;
    },
    updateCast: (dt: number) => {
      if (!castRun) return false;
      castRun.t += dt;
      while (castRun.t >= castRun.steps[castRun.index].seconds) {
        castRun.t -= castRun.steps[castRun.index].seconds;
        if (castRun.index + 1 >= castRun.steps.length) {
          castRun = null;
          return false;
        }
        castRun.index += 1;
        enterCastStep(0.06);
      }
      return true;
    },
    setFlash: (amount: number) => {
      const list = rig.hasRealModel ? realHitMats : hitFlashMats;
      for (const m of list) {
        if (amount > 0.01) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = amount * 0.85;
        } else {
          const orig = baseEmissives.get(m);
          if (orig) {
            m.emissive.setHex(orig.color);
            m.emissiveIntensity = orig.intensity;
          } else {
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
          }
        }
      }
    },
    setGilded: (on: boolean, stone = false) => {
      for (const m of rig.hasRealModel ? realHitMats : hitFlashMats) {
        if (on === (m.userData.plainColor !== undefined)) continue;
        if (on) {
          m.userData.plainColor = m.color.getHex();
          m.color.setHex(stone ? 0x8e939c : 0x9a8030);
        } else {
          m.color.setHex(m.userData.plainColor);
          delete m.userData.plainColor;
        }
      }
      rig.setTint(on ? (stone ? 0x555b66 : 0xe0a000) : 0, on ? 1 : 0);
    },
    setTint: (hex: number, intensity: number) => {
      const list = rig.hasRealModel ? realHitMats : hitFlashMats;
      for (const m of list) {
        if (intensity > 0.01) {
          m.emissive.setHex(hex);
          m.emissiveIntensity = intensity;
        } else {
          const orig = baseEmissives.get(m);
          if (orig) {
            m.emissive.setHex(orig.color);
            m.emissiveIntensity = orig.intensity;
          } else {
            m.emissive.setHex(0x000000);
            m.emissiveIntensity = 0;
          }
        }
      }
    },
  };

  // Asynchronously load the REAL Riot .skn / modelviewer.lol 3D mesh + textures for this champion
  const targetH = SHORT_CHAMPIONS[def.apiName] ?? (def.cost === 7 ? 2.4 : def.isPvE && def.archetype === 'golem' ? 2.1 : def.isPvE ? 1.3 : 1.88);
  void loadChampionModelGroup(def.apiName, targetH, pal.primary).catch(() => null).then((loaded) => {
    if (!loaded) {
      procGroup.visible = true;
      return;
    }
    const keepHalo = star >= 3 && !def.isPvE ? haloMesh : undefined;
    const removeList = [...body.children];
    for (const child of removeList) {
      if (child === keepHalo) continue;
      body.remove(child);
    }
    if (keepHalo) {
      keepHalo.position.y = targetH + 0.3;
      body.add(keepHalo);
    }

    loaded.group.traverse((ch) => {
      if ((ch as THREE.Mesh).isMesh) {
        ch.userData = { ...root.userData };
      }
    });
    weaponPivot.position.set(0, 0, 0);
    weaponPivot.rotation.set(0, 0, 0);
    while (weaponPivot.children.length > 0) {
      weaponPivot.remove(weaponPivot.children.pop()!);
    }
    body.add(loaded.group);

    realHitMats.push(...loaded.materials);
    rig.headY = Math.max(targetH + 0.2, Math.min(loaded.topY + 0.2, targetH * 1.45));
    rig.hasRealModel = true;

    if (loaded.animations && loaded.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(loaded.group);
      const actions = bindGlbActions(mixer, loaded.animations);
      if (Object.keys(actions).length > 0) {
        rig.mixer = mixer;
        rig.actions = actions;
        rig.hasRealAnimation = true;
        castClips = new Map(loaded.animations.map((c) => [c.name, mixer.clipAction(c)]));
        rig.playAction('idle', 0);
      }
    }
  });

  return rig;
}

export function applyTacticianCustomization(group: THREE.Group, config: PenguCustomization): void {
  group.userData.penguConfig = config;
  const visual = group.userData.penguVisual as THREE.Group | undefined;
  const extras = group.userData.penguExtras as THREE.Group | undefined;
  const topY = typeof group.userData.penguTopY === 'number' ? group.userData.penguTopY : 1.28;
  const skin = getPenguSkinPreset(config.skin);
  const aura = getPenguAuraPreset(config.aura);
  const starScale = getPenguStarScale(config.star);

  group.scale.setScalar(starScale);

  // Tint real .skn or procedural body meshes cleanly
  if (visual) {
    const tintColor = new THREE.Color(skin.tint);
    const emissiveColor = new THREE.Color(skin.emissive);
    visual.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.color.copy(tintColor);
          m.emissive.copy(emissiveColor);
          m.emissiveIntensity = skin.emissiveIntensity;
          m.metalness = skin.metalness;
          m.roughness = skin.roughness;
          m.needsUpdate = true;
        }
      }
    });
  }

  // Rebuild real 3D aura ring & crown/halo accessories cleanly
  if (extras) {
    while (extras.children.length > 0) {
      const child = extras.children.pop()!;
      child.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = o as THREE.Mesh;
          m.geometry?.dispose?.();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose?.();
        }
      });
    }

    if (config.aura !== 'none') {
      const ringGeo = new THREE.RingGeometry(0.62, 0.78, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(aura.color),
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.name = 'pengu_aura_ring';
      extras.add(ring);

      if (aura.secondary || config.star >= 3) {
        const outerGeo = new THREE.RingGeometry(0.84, 0.9, 32);
        const outerMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(aura.secondary ?? '#ffd452'),
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const outer = new THREE.Mesh(outerGeo, outerMat);
        outer.rotation.x = -Math.PI / 2;
        outer.position.y = 0.045;
        outer.name = 'pengu_aura_outer';
        extras.add(outer);
      }
    }

    if (config.accessory === 'crown') {
      const crownGroup = new THREE.Group();
      crownGroup.name = 'pengu_acc_crown';
      crownGroup.position.y = topY + 0.08;
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xffd452,
        metalness: 0.92,
        roughness: 0.18,
        emissive: 0x704900,
        emissiveIntensity: 0.25,
      });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 6), goldMat);
      crownGroup.add(band);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), goldMat);
        tip.position.set(Math.cos(a) * 0.16, 0.12, Math.sin(a) * 0.16);
        crownGroup.add(tip);
      }
      extras.add(crownGroup);
    } else if (config.accessory === 'halo') {
      const haloGeo = new THREE.TorusGeometry(0.32, 0.035, 10, 32);
      const haloMat = new THREE.MeshStandardMaterial({
        color: 0xc2f8ff,
        emissive: 0x7c5cff,
        emissiveIntensity: 1.1,
        metalness: 0.6,
        roughness: 0.15,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = topY + 0.24;
      halo.name = 'pengu_acc_halo';
      extras.add(halo);
    }
  }
}

// Royal Knight Penguin Tactician (loads real petpenguknight .skn model asynchronously)
export function buildTacticianRig(contactShadowTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const visual = new THREE.Group();
  group.add(visual);
  const extras = new THREE.Group();
  group.add(extras);

  group.userData.penguVisual = visual;
  group.userData.penguExtras = extras;
  group.userData.penguTopY = 1.28;
  group.userData.penguConfig = DEFAULT_PENGU_CUSTOMIZATION;

  const navyMat = makeMat('#1f3b64', 0.72, 0.12);
  const whiteMat = makeMat('#eef4fc', 0.78, 0.05);
  const goldMat = makeMat('#f0c454', 0.22, 0.88, '#9e6f14', 0.18);
  const woodMat = makeMat('#8d5b34', 0.82, 0.04);
  const cyanMat = makeMat('#22e0d4', 0.2, 0.2, '#22e0d4', 1.2);
  const beakMat = makeMat('#f59f3d', 0.55, 0.1);

  const body = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), navyMat));
  body.scale.set(1, 1.22, 0.94);
  body.position.y = 0.52;
  visual.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), whiteMat);
  belly.scale.set(0.9, 1.05, 0.55);
  belly.position.set(0, 0.48, 0.24);
  visual.add(belly);

  const crown = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, 0.22, 6), goldMat));
  crown.position.y = 1.05;
  visual.add(crown);
  const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), cyanMat);
  crownGem.position.set(0, 1.08, 0.24);
  visual.add(crownGem);

  const eyeGeo = new THREE.SphereGeometry(0.06, 10, 8);
  const eyeMat = makeMat('#0a0f18', 0.15, 0.1);
  const lEye = new THREE.Mesh(eyeGeo, eyeMat);
  lEye.position.set(-0.14, 0.72, 0.35);
  const rEye = new THREE.Mesh(eyeGeo, eyeMat);
  rEye.position.set(0.14, 0.72, 0.35);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 6), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.62, 0.42);
  visual.add(lEye, rEye, beak);

  const cape = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.07), navyMat));
  cape.position.set(0, 0.54, -0.36);
  cape.rotation.x = 0.28;
  visual.add(cape);

  const sword = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.05), woodMat));
  sword.position.set(0.46, 0.66, 0.18);
  sword.rotation.z = -0.35;
  sword.rotation.x = 0.3;
  visual.add(sword);

  const footGeo = new THREE.BoxGeometry(0.18, 0.08, 0.26);
  const lFoot = new THREE.Mesh(footGeo, beakMat);
  lFoot.position.set(-0.18, 0.05, 0.1);
  const rFoot = new THREE.Mesh(footGeo, beakMat);
  rFoot.position.set(0.18, 0.05, 0.1);
  visual.add(lFoot, rFoot);

  loadChampionModelGroup('petpenguknight', 1.28, '#1f3b64').then((loaded) => {
    if (!loaded) return;
    while (visual.children.length > 0) {
      visual.remove(visual.children.pop()!);
    }
    visual.add(loaded.group);
    group.userData.penguTopY = Math.max(1.1, loaded.topY || 1.28);
    const pending = group.userData.penguConfig as PenguCustomization | undefined;
    if (pending) applyTacticianCustomization(group, pending);
  });

  return group;
}
