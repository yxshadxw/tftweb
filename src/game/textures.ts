import * as THREE from 'three';

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export interface ProceduralTextureSet {
  groundAlbedo: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  hexAlbedoPlayer: THREE.CanvasTexture;
  hexAlbedoEnemy: THREE.CanvasTexture;
  hexBump: THREE.CanvasTexture;
  goldAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeRing: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // Muted grass and stone textures keep the board readable beneath champions and UI.
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 512;
  gCanvas.height = 512;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.fillStyle = '#85845a';
  gCtx.fillRect(0, 0, 512, 512);
  // Broad worn patches break up the field like the old stone-and-grass arena.
  for (let i = 0; i < 115; i++) {
    const x = hash2d(i, 1) * 512;
    const y = hash2d(i, 2) * 512;
    const rx = 9 + hash2d(i, 3) * 30;
    const ry = 5 + hash2d(i, 4) * 18;
    const tone = hash2d(i, 4);
    if (tone < 0.34) gCtx.fillStyle = 'rgba(190, 177, 112, 0.28)';
    else if (tone < 0.72) gCtx.fillStyle = 'rgba(104, 111, 65, 0.25)';
    else gCtx.fillStyle = 'rgba(218, 200, 133, 0.2)';
    gCtx.beginPath();
    gCtx.ellipse(x, y, rx, ry, hash2d(i, 5) * Math.PI, 0, Math.PI * 2);
    gCtx.fill();
  }
  // Fine low-contrast grain remains visible between the broad ground patches.
  gCtx.strokeStyle = 'rgba(216, 205, 147, 0.13)';
  gCtx.lineWidth = 1.2;
  for (let i = 0; i < 220; i++) {
    const x = hash2d(i, 11) * 512;
    const y = hash2d(i, 12) * 512;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + (hash2d(i, 13) - 0.5) * 5, y - 3 - hash2d(i, 14) * 4);
    gCtx.stroke();
  }

  const gbCanvas = document.createElement('canvas');
  gbCanvas.width = 256;
  gbCanvas.height = 256;
  const gbCtx = gbCanvas.getContext('2d')!;
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = Math.floor(110 + hash2d(i, 21) * 40);
    gbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gbCtx.fillRect(hash2d(i, 22) * 256, hash2d(i, 23) * 256, 3, 3);
  }

  // 2. Clean pale cream ivory stone wall texture matching tft.yxshadxw.dev
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 512;
  const sCtx = sCanvas.getContext('2d')!;
  sCtx.fillStyle = '#cfc7b5';
  sCtx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const bw = 512 / cols;
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const shade = 204 + Math.floor((hash2d(r * 13, c * 7) - 0.5) * 18);
      sCtx.fillStyle = `rgb(${shade + 4}, ${shade - 2}, ${shade - 16})`;
      sCtx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
      // Warm bevel highlight top/left
      sCtx.fillStyle = 'rgba(255, 250, 235, 0.28)';
      sCtx.fillRect(bx + 3, by + 3, bw - 6, 4);
      // Soft shadow bottom
      sCtx.fillStyle = 'rgba(84, 74, 58, 0.18)';
      sCtx.fillRect(bx + 3, by + bh - 8, bw - 6, 5);
    }
  }
  // Subtle moss touches along bottom
  for (let i = 0; i < 32; i++) {
    const x = hash2d(i, 31) * 512;
    const y = 340 + hash2d(i, 32) * 170;
    sCtx.fillStyle = 'rgba(116, 152, 92, 0.14)';
    sCtx.beginPath();
    sCtx.ellipse(x, y, 16 + hash2d(i, 33) * 20, 5 + hash2d(i, 34) * 8, 0, 0, Math.PI * 2);
    sCtx.fill();
  }

  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 256;
  sbCanvas.height = 256;
  const sbCtx = sbCanvas.getContext('2d')!;
  sbCtx.fillStyle = '#383838';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const bh2 = 32;
    const bw2 = 64;
    const off = r % 2 === 0 ? 0 : 32;
    for (let c = -1; c <= 4; c++) {
      sbCtx.fillStyle = `rgb(${155 + Math.floor(hash2d(r, c) * 50)},180,180)`;
      sbCtx.fillRect(c * bw2 + off + 2, r * bh2 + 2, bw2 - 4, bh2 - 4);
    }
  }

  // 3. Clean beveled Hex Tile Albedo (sunlit sage-teal player vs warm sandstone enemy)
  const makeHexTex = (baseHex: string, edgeHex: string, runeHex: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 130);
    grad.addColorStop(0, baseHex);
    grad.addColorStop(0.78, edgeHex);
    grad.addColorStop(1, '#3b4a3f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    // Subtle grain speckles
    for (let i = 0; i < 420; i++) {
      const a = hash2d(i, 41) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
      ctx.fillStyle = a;
      ctx.fillRect(hash2d(i, 42) * 256, hash2d(i, 43) * 256, 3, 3);
    }
    // Crisp engraved bevel line
    ctx.strokeStyle = runeHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 88, 0, Math.PI * 2);
    ctx.stroke();
    return c;
  };

  const hpCanvas = makeHexTex('#77794f', '#686b45', 'rgba(212, 197, 132, 0.1)');
  const heCanvas = makeHexTex('#77714b', '#686341', 'rgba(221, 190, 125, 0.1)');

  const hbCanvas = document.createElement('canvas');
  hbCanvas.width = 256;
  hbCanvas.height = 256;
  const hbCtx = hbCanvas.getContext('2d')!;
  hbCtx.fillStyle = '#999999';
  hbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i++) {
    const v = 110 + Math.floor(hash2d(i, 51) * 70);
    hbCtx.fillStyle = `rgb(${v},${v},${v})`;
    hbCtx.fillRect(hash2d(i, 52) * 256, hash2d(i, 53) * 256, 4, 4);
  }
  hbCtx.strokeStyle = '#404040';
  hbCtx.lineWidth = 5;
  hbCtx.beginPath();
  hbCtx.arc(128, 128, 88, 0, Math.PI * 2);
  hbCtx.stroke();

  // 4. Brushed Gold / Brass texture
  const goldCanvas = document.createElement('canvas');
  goldCanvas.width = 256;
  goldCanvas.height = 256;
  const gdCtx = goldCanvas.getContext('2d')!;
  const gGrad = gdCtx.createLinearGradient(0, 0, 256, 256);
  gGrad.addColorStop(0, '#c89e48');
  gGrad.addColorStop(0.5, '#f0d37b');
  gGrad.addColorStop(1, '#9d742b');
  gdCtx.fillStyle = gGrad;
  gdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    gdCtx.strokeStyle = i % 2 === 0 ? 'rgba(255,248,215,0.14)' : 'rgba(90,62,18,0.14)';
    gdCtx.lineWidth = 1;
    const y = i * 1.6;
    gdCtx.beginPath();
    gdCtx.moveTo(0, y);
    gdCtx.lineTo(256, y);
    gdCtx.stroke();
  }

  // 5. Soft radial contact shadow disc
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 128;
  csCanvas.height = 128;
  const csCtx = csCanvas.getContext('2d')!;
  const csGrad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
  csGrad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);

  // 6. Ornate arcane rune circle texture
  const rrCanvas = document.createElement('canvas');
  rrCanvas.width = 256;
  rrCanvas.height = 256;
  const rrCtx = rrCanvas.getContext('2d')!;
  rrCtx.clearRect(0, 0, 256, 256);
  rrCtx.strokeStyle = 'rgba(255,255,255,0.85)';
  rrCtx.lineWidth = 5;
  rrCtx.beginPath();
  rrCtx.arc(128, 128, 108, 0, Math.PI * 2);
  rrCtx.stroke();
  rrCtx.lineWidth = 2.5;
  rrCtx.beginPath();
  rrCtx.arc(128, 128, 92, 0, Math.PI * 2);
  rrCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = 128 + Math.cos(a) * 92;
    const y1 = 128 + Math.sin(a) * 92;
    const x2 = 128 + Math.cos(a) * 108;
    const y2 = 128 + Math.sin(a) * 108;
    rrCtx.beginPath();
    rrCtx.moveTo(x1, y1);
    rrCtx.lineTo(x2, y2);
    rrCtx.stroke();
  }

  const groundAlbedo = finalizeTexture(gCanvas, true, aniso, 5, 5);
  const groundBump = finalizeTexture(gbCanvas, false, aniso, 5, 5);
  const stoneAlbedo = finalizeTexture(sCanvas, true, aniso, 2, 1);
  const stoneBump = finalizeTexture(sbCanvas, false, aniso, 2, 1);
  const hexAlbedoPlayer = finalizeTexture(hpCanvas, true, aniso);
  const hexAlbedoEnemy = finalizeTexture(heCanvas, true, aniso);
  const hexBump = finalizeTexture(hbCanvas, false, aniso);
  const goldAlbedo = finalizeTexture(goldCanvas, true, aniso);
  const contactShadow = finalizeTexture(csCanvas, true, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;
  const runeRing = finalizeTexture(rrCanvas, true, 1);
  runeRing.wrapS = THREE.ClampToEdgeWrapping;
  runeRing.wrapT = THREE.ClampToEdgeWrapping;

  return {
    groundAlbedo,
    groundBump,
    stoneAlbedo,
    stoneBump,
    hexAlbedoPlayer,
    hexAlbedoEnemy,
    hexBump,
    goldAlbedo,
    contactShadow,
    runeRing,
    dispose: () => {
      groundAlbedo.dispose();
      groundBump.dispose();
      stoneAlbedo.dispose();
      stoneBump.dispose();
      hexAlbedoPlayer.dispose();
      hexAlbedoEnemy.dispose();
      hexBump.dispose();
      goldAlbedo.dispose();
      contactShadow.dispose();
      runeRing.dispose();
    },
  };
}
