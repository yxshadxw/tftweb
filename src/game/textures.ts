import * as THREE from 'three';

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export interface ProceduralTextureSet {
  groundAlbedo: THREE.CanvasTexture;
  stageAlbedo: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  hexAlbedoPlayer: THREE.CanvasTexture;
  hexAlbedoEnemy: THREE.CanvasTexture;
  hexBump: THREE.CanvasTexture;
  goldAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeRing: THREE.CanvasTexture;
  fireGlow: THREE.CanvasTexture;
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

  // ---------------------------------------------------------------------------
  // 1. Set 19 "Prismatic Tour" concert stage floor: glossy violet panels, hot pink
  //    dance floor, neon cyan/magenta trim, spotlights and gold sparkles.
  // ---------------------------------------------------------------------------
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 1024;
  gCanvas.height = 1024;
  const gCtx = gCanvas.getContext('2d')!;

  const stageBase = gCtx.createLinearGradient(0, 0, 1024, 1024);
  stageBase.addColorStop(0, '#3a1a72');
  stageBase.addColorStop(0.35, '#57239c');
  stageBase.addColorStop(0.68, '#3b1a7c');
  stageBase.addColorStop(1, '#220f4a');
  gCtx.fillStyle = stageBase;
  gCtx.fillRect(0, 0, 1024, 1024);

  // Large soft color pools (magenta / cyan / violet) to fake stage wash lighting.
  gCtx.save();
  gCtx.filter = 'blur(38px)';
  const pools: Array<[number, number, number, string]> = [
    [270, 300, 240, 'rgba(255, 72, 190, 0.5)'],
    [760, 330, 260, 'rgba(86, 196, 255, 0.38)'],
    [520, 640, 300, 'rgba(178, 84, 255, 0.42)'],
    [820, 760, 230, 'rgba(255, 96, 200, 0.32)'],
    [180, 770, 220, 'rgba(64, 226, 255, 0.26)'],
  ];
  for (const [x, y, r, color] of pools) {
    gCtx.fillStyle = color;
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  gCtx.restore();

  // Glossy center stage platform: pink-magenta dance floor with beveled panels.
  const cx = 512;
  const cy = 500;
  const platform = (scale: number, color: string, blur: number) => {
    gCtx.save();
    gCtx.filter = `blur(${blur}px)`;
    gCtx.fillStyle = color;
    gCtx.beginPath();
    gCtx.ellipse(cx, cy, 365 * scale, 318 * scale, 0, 0, Math.PI * 2);
    gCtx.fill();
    gCtx.restore();
  };
  platform(1.06, 'rgba(255, 70, 200, 0.5)', 24);
  platform(1.0, 'rgba(110, 34, 160, 0.92)', 6);
  const floorGrad = gCtx.createRadialGradient(cx - 70, cy - 90, 40, cx, cy, 380);
  floorGrad.addColorStop(0, '#d14fe0');
  floorGrad.addColorStop(0.42, '#a53bd6');
  floorGrad.addColorStop(0.78, '#7a2ec4');
  floorGrad.addColorStop(1, '#56209c');
  gCtx.save();
  gCtx.filter = 'blur(4px)';
  gCtx.fillStyle = floorGrad;
  gCtx.beginPath();
  gCtx.ellipse(cx, cy, 330, 288, 0, 0, Math.PI * 2);
  gCtx.fill();
  gCtx.restore();

  // Diagonal glossy panel seams across the platform (like LED stage tiles).
  gCtx.save();
  gCtx.beginPath();
  gCtx.ellipse(cx, cy, 326, 284, 0, 0, Math.PI * 2);
  gCtx.clip();
  gCtx.lineWidth = 3;
  for (let i = -10; i <= 10; i++) {
    const off = i * 82;
    gCtx.strokeStyle = i % 2 === 0 ? 'rgba(255, 196, 255, 0.16)' : 'rgba(28, 8, 60, 0.34)';
    gCtx.beginPath();
    gCtx.moveTo(cx + off - 420, cy - 360);
    gCtx.lineTo(cx + off + 420, cy + 360);
    gCtx.stroke();
    gCtx.beginPath();
    gCtx.moveTo(cx + off + 420, cy - 360);
    gCtx.lineTo(cx + off - 420, cy + 360);
    gCtx.stroke();
  }
  // Bright specular sheen band across the polished floor.
  const sheen = gCtx.createLinearGradient(140, 200, 860, 760);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.46, 'rgba(255, 232, 255, 0.2)');
  sheen.addColorStop(0.54, 'rgba(255, 232, 255, 0.05)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  gCtx.fillStyle = sheen;
  gCtx.fillRect(0, 0, 1024, 1024);
  gCtx.restore();

  // Neon concentric rings (cyan outer, gold inner) around the stage.
  const neonRing = (radius: number, width: number, color: string, glow: number, alpha = 0.9) => {
    gCtx.save();
    gCtx.globalAlpha = alpha;
    gCtx.strokeStyle = color;
    gCtx.lineWidth = width;
    gCtx.shadowColor = color;
    gCtx.shadowBlur = glow;
    gCtx.beginPath();
    gCtx.ellipse(cx, cy, radius, radius * 0.87, 0, 0, Math.PI * 2);
    gCtx.stroke();
    gCtx.restore();
  };
  neonRing(356, 7, '#5ff4ff', 22, 0.82);
  neonRing(336, 3, '#ffe36e', 14, 0.7);
  neonRing(190, 4, '#ff7ae6', 16, 0.55);
  neonRing(110, 3, '#9ff8ff', 12, 0.5);

  // Gold diamond emblem in the heart of the stage (Prismatic Tour crest).
  gCtx.save();
  gCtx.translate(cx, cy);
  gCtx.strokeStyle = 'rgba(255, 226, 140, 0.55)';
  gCtx.fillStyle = 'rgba(255, 226, 140, 0.12)';
  gCtx.lineWidth = 5;
  gCtx.shadowColor = '#ffd86b';
  gCtx.shadowBlur = 16;
  const diamond = (r: number) => {
    gCtx.beginPath();
    gCtx.moveTo(0, -r);
    gCtx.lineTo(r * 1.15, 0);
    gCtx.lineTo(0, r);
    gCtx.lineTo(-r * 1.15, 0);
    gCtx.closePath();
    gCtx.fill();
    gCtx.stroke();
  };
  diamond(96);
  diamond(58);
  // Four-point star sparkle in the middle.
  gCtx.fillStyle = 'rgba(255, 244, 196, 0.8)';
  gCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 34 : 9;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) gCtx.moveTo(px, py);
    else gCtx.lineTo(px, py);
  }
  gCtx.closePath();
  gCtx.fill();
  gCtx.restore();

  // Overhead spotlight beams fanning across the stage.
  gCtx.save();
  gCtx.globalCompositeOperation = 'lighter';
  const beams: Array<[number, number, string, number]> = [
    [-0.9, 0.34, '#ff7ae6', 0.2],
    [-0.32, 0.24, '#6ff3ff', 0.17],
    [0.28, 0.26, '#ffb3f4', 0.16],
    [0.86, 0.3, '#7ad8ff', 0.18],
  ];
  for (const [slope, spread, color, alpha] of beams) {
    const grad = gCtx.createLinearGradient(512, -80, 512, 1040);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gCtx.globalAlpha = alpha;
    gCtx.fillStyle = grad;
    gCtx.beginPath();
    gCtx.moveTo(512 - 30, -60);
    gCtx.lineTo(512 + 30, -60);
    gCtx.lineTo(512 + (slope + spread) * 900, 1040);
    gCtx.lineTo(512 + (slope - spread) * 900, 1040);
    gCtx.closePath();
    gCtx.fill();
  }
  gCtx.restore();

  // Golden confetti / sparkles scattered over the glossy stage.
  for (let i = 0; i < 240; i++) {
    const x = hash2d(i, 11) * 1024;
    const y = hash2d(i, 12) * 1024;
    const r = 1 + hash2d(i, 13) * 2.6;
    const tone = hash2d(i, 14);
    gCtx.fillStyle =
      tone < 0.45
        ? 'rgba(255, 228, 150, 0.85)'
        : tone < 0.75
          ? 'rgba(130, 246, 255, 0.75)'
          : 'rgba(255, 170, 246, 0.75)';
    gCtx.save();
    gCtx.translate(x, y);
    gCtx.rotate(hash2d(i, 15) * Math.PI);
    if (tone < 0.45) {
      gCtx.fillRect(-r, -r * 0.45, r * 2, r * 0.9);
    } else {
      gCtx.beginPath();
      gCtx.arc(0, 0, r, 0, Math.PI * 2);
      gCtx.fill();
    }
    gCtx.restore();
  }

  // Dark violet vignette so the arena rim stays readable under the HUD.
  const rimGrad = gCtx.createRadialGradient(512, 512, 380, 512, 512, 750);
  rimGrad.addColorStop(0, 'rgba(14, 5, 34, 0)');
  rimGrad.addColorStop(1, 'rgba(14, 5, 34, 0.66)');
  gCtx.fillStyle = rimGrad;
  gCtx.fillRect(0, 0, 1024, 1024);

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

  // ---------------------------------------------------------------------------
  // 2. Hand-painted weathered mossy sandstone blocks (walls, benches, ledges).
  // ---------------------------------------------------------------------------
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 512;
  const sCtx = sCanvas.getContext('2d')!;
  // Dark recessed mortar base
  sCtx.fillStyle = '#332f23';
  sCtx.fillRect(0, 0, 512, 512);
  const rows = 4;
  const bh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 2;
    const bw = 512 / cols;
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const jitter = (hash2d(r * 13, c * 7) - 0.5) * 18;
      const baseR = Math.round(139 + jitter);
      const baseG = Math.round(130 + jitter * 0.95);
      const baseB = Math.round(106 + jitter * 0.8);
      const bGrad = sCtx.createLinearGradient(bx, by, bx, by + bh);
      bGrad.addColorStop(0, `rgb(${baseR + 16}, ${baseG + 15}, ${baseB + 12})`);
      bGrad.addColorStop(0.5, `rgb(${baseR}, ${baseG}, ${baseB})`);
      bGrad.addColorStop(1, `rgb(${baseR - 20}, ${baseG - 19}, ${baseB - 16})`);
      sCtx.fillStyle = bGrad;
      sCtx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);

      // Hand-painted chiseled surface mottling
      for (let m = 0; m < 10; m++) {
        const mx = bx + 12 + hash2d(r * 31 + m, c * 17) * (bw - 24);
        const my = by + 12 + hash2d(r * 19 + m, c * 29) * (bh - 24);
        const mr = 8 + hash2d(r + m, c * 41) * 18;
        sCtx.fillStyle = m % 3 === 0 ? 'rgba(218, 208, 178, 0.14)' : 'rgba(58, 52, 38, 0.14)';
        sCtx.beginPath();
        sCtx.ellipse(mx, my, mr * 1.25, mr * 0.75, hash2d(m, r) * Math.PI, 0, Math.PI * 2);
        sCtx.fill();
      }

      // Top bevel highlight & dark lower undercut
      sCtx.fillStyle = 'rgba(226, 218, 190, 0.28)';
      sCtx.fillRect(bx + 4, by + 4, bw - 8, 5);
      sCtx.fillStyle = 'rgba(36, 33, 24, 0.65)';
      sCtx.fillRect(bx + 4, by + bh - 10, bw - 8, 6);

      // Subtle hairline stone crack
      if (hash2d(r * 7, c * 23) > 0.35) {
        const cx1 = bx + 30 + hash2d(r, c * 11) * (bw - 60);
        const cy1 = by + 14 + hash2d(r * 5, c) * (bh * 0.4);
        sCtx.strokeStyle = 'rgba(42, 38, 28, 0.45)';
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.moveTo(cx1, cy1);
        sCtx.lineTo(cx1 + (hash2d(c, r) - 0.5) * 32, cy1 + 26 + hash2d(r, c) * 24);
        sCtx.stroke();
      }

      // Subtle olive-moss smudge hugging seam edges
      if (hash2d(r * 17, c * 31) > 0.42) {
        sCtx.fillStyle = 'rgba(72, 98, 38, 0.24)';
        sCtx.beginPath();
        sCtx.ellipse(
          bx + 18 + hash2d(r, c * 3) * (bw - 36),
          by + (hash2d(r * 3, c) > 0.5 ? 10 : bh - 12),
          28 + hash2d(r, c) * 24,
          10 + hash2d(c, r) * 8,
          0,
          0,
          Math.PI * 2,
        );
        sCtx.fill();
      }
    }
  }

  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 256;
  sbCanvas.height = 256;
  const sbCtx = sbCanvas.getContext('2d')!;
  sbCtx.fillStyle = '#242424';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    const bh2 = 64;
    const bw2 = 128;
    const off = r % 2 === 0 ? 0 : 64;
    for (let c = -1; c <= 2; c++) {
      const bx2 = c * bw2 + off;
      const by2 = r * bh2;
      const v = 165 + Math.floor((hash2d(r * 13, c * 7) - 0.5) * 35);
      sbCtx.fillStyle = `rgb(${v},${v},${v})`;
      sbCtx.fillRect(bx2 + 3, by2 + 3, bw2 - 6, bh2 - 6);
      sbCtx.fillStyle = 'rgba(255,255,255,0.28)';
      sbCtx.fillRect(bx2 + 3, by2 + 3, bw2 - 6, 3);
      sbCtx.fillStyle = 'rgba(0,0,0,0.45)';
      sbCtx.fillRect(bx2 + 3, by2 + bh2 - 6, bw2 - 6, 3);
    }
  }
  for (let i = 0; i < 900; i++) {
    const n = 100 + Math.floor(hash2d(i, 91) * 90);
    sbCtx.fillStyle = `rgba(${n},${n},${n},0.22)`;
    sbCtx.fillRect(hash2d(i, 92) * 256, hash2d(i, 93) * 256, 2, 2);
  }

  // ---------------------------------------------------------------------------
  // 3. Board hex tiles: crisp transparent TFT gold-ivory placement outlines.
  // ---------------------------------------------------------------------------
  const makeHexTex = (fillRgba: string, rimHex: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    const traceHex = (rad: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const x = 128 + Math.cos(a) * rad;
        const y = 128 + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    traceHex(110);
    ctx.fillStyle = fillRgba;
    ctx.fill();
    ctx.strokeStyle = 'rgba(28, 24, 16, 0.35)';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = rimHex;
    ctx.lineWidth = 7;
    ctx.stroke();
    return c;
  };

  const hpCanvas = makeHexTex('rgba(228, 212, 162, 0.08)', 'rgba(232, 214, 160, 0.78)');
  const heCanvas = makeHexTex('rgba(180, 198, 164, 0.05)', 'rgba(186, 196, 168, 0.45)');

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

  // ---------------------------------------------------------------------------
  // 4. Brushed gold / brass texture
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // 5. Soft radial contact shadow disc
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // 6. Ornate arcane rune circle texture
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // 1b. Set 19 "Prismatic Tour" circular concert stage top: peach performance
  //     floor, magenta crest, gold/pink rim ring over a dark starry crowd.
  // ---------------------------------------------------------------------------
  const stCanvas = document.createElement('canvas');
  stCanvas.width = 1024;
  stCanvas.height = 1024;
  const stCtx = stCanvas.getContext('2d')!;
  stCtx.fillStyle = '#1a0b34';
  stCtx.fillRect(0, 0, 1024, 1024);
  stCtx.save();
  stCtx.filter = 'blur(42px)';
  for (const [x, y, r, c] of [
    [150, 160, 200, 'rgba(160, 70, 255, 0.5)'],
    [870, 180, 220, 'rgba(255, 80, 170, 0.42)'],
    [820, 860, 240, 'rgba(110, 60, 240, 0.45)'],
    [180, 850, 200, 'rgba(255, 70, 190, 0.38)'],
  ] as Array<[number, number, number, string]>) {
    stCtx.fillStyle = c;
    stCtx.beginPath();
    stCtx.arc(x, y, r, 0, Math.PI * 2);
    stCtx.fill();
  }
  stCtx.restore();

  const scx = 512;
  const scy = 512;
  // Classic TFT sunlit meadow arena (hand-painted Summoner's Rift palette matched to v1/v2/v3 frames).
  const meadowBase = stCtx.createRadialGradient(scx, scy - 10, 120, scx, scy, 620);
  meadowBase.addColorStop(0, '#577c2d');
  meadowBase.addColorStop(0.5, '#446622');
  meadowBase.addColorStop(0.82, '#314c17');
  meadowBase.addColorStop(1, '#213510');
  stCtx.fillStyle = meadowBase;
  stCtx.fillRect(0, 0, 1024, 1024);

  // Hand-painted dappled sunlight & mossy shade patches across the grass.
  stCtx.save();
  for (let i = 0; i < 200; i++) {
    const x = hash2d(i, 11) * 1024;
    const y = hash2d(i, 13) * 1024;
    const r = 20 + hash2d(i, 17) * 58;
    const light = hash2d(i, 19) > 0.48;
    stCtx.fillStyle = light ? 'rgba(128, 168, 62, 0.16)' : 'rgba(26, 44, 14, 0.22)';
    stCtx.beginPath();
    stCtx.ellipse(x, y, r * 1.2, r * 0.8, hash2d(i, 23) * Math.PI, 0, Math.PI * 2);
    stCtx.fill();
  }
  stCtx.restore();

  // Irregular organic ochre-tan combat clearing built from overlapping painterly lobes (no sterile oval!).
  const clearingLobes: Array<[number, number, number, number, number]> = [
    [scx, scy + 6, 305, 210, -0.04],
    [scx - 195, scy - 62, 168, 118, -0.32],
    [scx + 190, scy - 72, 155, 110, 0.28],
    [scx - 180, scy + 92, 158, 112, 0.24],
    [scx + 188, scy + 84, 166, 116, -0.26],
    [scx - 45, scy - 115, 160, 92, 0.08],
    [scx + 60, scy + 118, 175, 96, -0.1],
    [scx - 275, scy + 14, 110, 92, 0.4],
    [scx + 282, scy + 10, 108, 86, -0.35],
  ];
  stCtx.save();
  stCtx.filter = 'blur(20px)';
  stCtx.fillStyle = '#7a663d';
  for (const [lx, ly, rx, ry, rot] of clearingLobes) {
    stCtx.beginPath();
    stCtx.ellipse(lx, ly, rx * 1.07, ry * 1.07, rot, 0, Math.PI * 2);
    stCtx.fill();
  }
  stCtx.fillStyle = '#917a4b';
  for (const [lx, ly, rx, ry, rot] of clearingLobes) {
    stCtx.beginPath();
    stCtx.ellipse(lx, ly, rx * 0.94, ry * 0.94, rot, 0, Math.PI * 2);
    stCtx.fill();
  }
  stCtx.restore();

  // Warm sunlit center soil highlights with subtle irregular scuffs.
  const dirtGrad = stCtx.createRadialGradient(scx - 36, scy - 34, 24, scx, scy + 6, 355);
  dirtGrad.addColorStop(0, 'rgba(182, 156, 102, 0.86)');
  dirtGrad.addColorStop(0.48, 'rgba(166, 142, 91, 0.56)');
  dirtGrad.addColorStop(0.85, 'rgba(122, 102, 61, 0.16)');
  dirtGrad.addColorStop(1, 'rgba(122, 102, 61, 0)');
  stCtx.fillStyle = dirtGrad;
  for (const [lx, ly, rx, ry, rot] of clearingLobes.slice(0, 5)) {
    stCtx.beginPath();
    stCtx.ellipse(lx, ly, rx * 0.88, ry * 0.88, rot, 0, Math.PI * 2);
    stCtx.fill();
  }

  // Soft encroaching grass tufts breaking the edge between meadow and dirt.
  stCtx.save();
  for (let i = 0; i < 65; i++) {
    const a = (i / 65) * Math.PI * 2 + (hash2d(i, 41) - 0.5) * 0.12;
    const radX = 278 + hash2d(i, 43) * 105;
    const radY = 192 + hash2d(i, 47) * 78;
    const gx = scx + Math.cos(a) * radX;
    const gy = scy + 6 + Math.sin(a) * radY;
    stCtx.fillStyle = i % 2 === 0 ? 'rgba(72, 106, 34, 0.42)' : 'rgba(98, 136, 46, 0.34)';
    stCtx.beginPath();
    stCtx.ellipse(gx, gy, 18 + hash2d(i, 53) * 20, 12 + hash2d(i, 59) * 12, a, 0, Math.PI * 2);
    stCtx.fill();
  }
  stCtx.restore();

  // Worn recessed cobblestone smudges near the board perimeter.
  stCtx.save();
  for (let i = 0; i < 24; i++) {
    const px = 110 + hash2d(i, 61) * 804;
    const py = i % 2 === 0 ? 102 + hash2d(i, 63) * 76 : 842 + hash2d(i, 67) * 76;
    stCtx.fillStyle = 'rgba(138, 128, 102, 0.28)';
    stCtx.strokeStyle = 'rgba(42, 38, 28, 0.22)';
    stCtx.lineWidth = 2;
    stCtx.beginPath();
    stCtx.ellipse(px, py, 20 + hash2d(i, 69) * 16, 10 + hash2d(i, 70) * 6, (hash2d(i, 71) - 0.5) * 0.5, 0, Math.PI * 2);
    stCtx.fill();
    stCtx.stroke();
  }
  stCtx.restore();

  // Dark foliage shadow vignette hugging the four retaining walls.
  const wallVig = stCtx.createRadialGradient(scx, scy, 330, scx, scy, 680);
  wallVig.addColorStop(0, 'rgba(0,0,0,0)');
  wallVig.addColorStop(0.75, 'rgba(16, 26, 8, 0.24)');
  wallVig.addColorStop(1, 'rgba(10, 18, 6, 0.54)');
  stCtx.fillStyle = wallVig;
  stCtx.fillRect(0, 0, 1024, 1024);

  // Fine organic dirt pebbles, subtle soil cracks, and grass-blade clusters.
  for (let i = 0; i < 520; i++) {
    const x = hash2d(i, 71) * 1024;
    const y = hash2d(i, 72) * 1024;
    const dx = (x - scx) / 340;
    const dy = (y - (scy + 6)) / 245;
    const inDirt = dx * dx + dy * dy < 0.88;
    if (inDirt) {
      stCtx.fillStyle = i % 2 === 0 ? 'rgba(72, 56, 30, 0.28)' : 'rgba(202, 182, 134, 0.2)';
      stCtx.beginPath();
      stCtx.arc(x, y, 1.2 + hash2d(i, 73) * 2.5, 0, Math.PI * 2);
      stCtx.fill();
    } else {
      stCtx.strokeStyle = i % 3 === 0 ? 'rgba(132, 168, 64, 0.44)' : 'rgba(34, 54, 16, 0.42)';
      stCtx.lineWidth = 2;
      const len = 5 + hash2d(i, 74) * 7;
      for (let b = -1; b <= 1; b++) {
        stCtx.beginPath();
        stCtx.moveTo(x + b * 2, y);
        stCtx.lineTo(x + b * 5 + (hash2d(i, 75) - 0.5) * 4, y - len * (b === 0 ? 1 : 0.8));
        stCtx.stroke();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Soft radial flame/ember glow sprite for corner brazier torches.
  // ---------------------------------------------------------------------------
  const fgCanvas = document.createElement('canvas');
  fgCanvas.width = 128;
  fgCanvas.height = 128;
  const fgCtx = fgCanvas.getContext('2d')!;
  const fgGrad = fgCtx.createRadialGradient(64, 68, 4, 64, 64, 62);
  fgGrad.addColorStop(0, '#fffbe0');
  fgGrad.addColorStop(0.3, '#ffd452');
  fgGrad.addColorStop(0.62, 'rgba(255, 123, 20, 0.72)');
  fgGrad.addColorStop(1, 'rgba(255, 48, 0, 0)');
  fgCtx.fillStyle = fgGrad;
  fgCtx.fillRect(0, 0, 128, 128);

  const stageAlbedo = finalizeTexture(stCanvas, true, aniso);
  stageAlbedo.wrapS = THREE.ClampToEdgeWrapping;
  stageAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  const groundAlbedo = finalizeTexture(gCanvas, true, aniso);
  const groundBump = finalizeTexture(gbCanvas, false, aniso);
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
  const fireGlow = finalizeTexture(fgCanvas, true, 1);
  fireGlow.wrapS = THREE.ClampToEdgeWrapping;
  fireGlow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    groundAlbedo,
    stageAlbedo,
    groundBump,
    stoneAlbedo,
    stoneBump,
    hexAlbedoPlayer,
    hexAlbedoEnemy,
    hexBump,
    goldAlbedo,
    contactShadow,
    runeRing,
    fireGlow,
    dispose: () => {
      groundAlbedo.dispose();
      stageAlbedo.dispose();
      groundBump.dispose();
      stoneAlbedo.dispose();
      stoneBump.dispose();
      hexAlbedoPlayer.dispose();
      hexAlbedoEnemy.dispose();
      hexBump.dispose();
      goldAlbedo.dispose();
      contactShadow.dispose();
      runeRing.dispose();
      fireGlow.dispose();
    },
  };
}
