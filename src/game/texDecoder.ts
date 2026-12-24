// Pure decoder for Riot TEX\0 files served by assets.modelviewer.lol/tft/set19/models/*.
// Verified formats from real Set 19 assets:
//   0x0A (10): BC1 / DXT1 (8 bytes per 4x4 block)
//   0x0C (12): BC3 / DXT5 (16 bytes per 4x4 block)
//   0x14 (20): BGRA8 (4 bytes per pixel)
// Header: 12 bytes -> "TEX\0" (4B), width (u16 LE), height (u16 LE), unk/version (u8), format (u8), resourceType (u8), hasMipmaps (u8).
// When hasMipmaps !== 0, Riot stores mips smallest-first so mip 0 (full resolution) sits at the END of the buffer.

export interface DecodedTexImage {
  width: number;
  height: number;
  rgba: Uint8Array;
}

const TEX_MAGIC = 0x00584554; // "TEX\0" little-endian
const FMT_BC1 = 0x0a;
const FMT_BC3 = 0x0c;
const FMT_BGRA8 = 0x14;
const HEADER_SIZE = 12;

function rgb565ToRgb888(c: number, out: Uint8Array, idx: number): void {
  const r5 = (c >> 11) & 0x1f;
  const g6 = (c >> 5) & 0x3f;
  const b5 = c & 0x1f;
  out[idx] = (r5 << 3) | (r5 >> 2);
  out[idx + 1] = (g6 << 2) | (g6 >> 4);
  out[idx + 2] = (b5 << 3) | (b5 >> 2);
}

function decodeBc1Block(
  src: Uint8Array,
  srcOff: number,
  dst: Uint8Array,
  width: number,
  height: number,
  bx: number,
  by: number,
  isDxt1: boolean,
  colors: Uint8Array,
): void {
  const c0 = src[srcOff] | (src[srcOff + 1] << 8);
  const c1 = src[srcOff + 2] | (src[srcOff + 3] << 8);

  rgb565ToRgb888(c0, colors, 0);
  colors[3] = 255;
  rgb565ToRgb888(c1, colors, 4);
  colors[7] = 255;

  if (!isDxt1 || c0 > c1) {
    colors[8] = (2 * colors[0] + colors[4] + 1) / 3;
    colors[9] = (2 * colors[1] + colors[5] + 1) / 3;
    colors[10] = (2 * colors[2] + colors[6] + 1) / 3;
    colors[11] = 255;

    colors[12] = (colors[0] + 2 * colors[4] + 1) / 3;
    colors[13] = (colors[1] + 2 * colors[5] + 1) / 3;
    colors[14] = (colors[2] + 2 * colors[6] + 1) / 3;
    colors[15] = 255;
  } else {
    colors[8] = (colors[0] + colors[4]) >> 1;
    colors[9] = (colors[1] + colors[5]) >> 1;
    colors[10] = (colors[2] + colors[6]) >> 1;
    colors[11] = 255;

    colors[12] = 0;
    colors[13] = 0;
    colors[14] = 0;
    colors[15] = 0;
  }

  const bits =
    src[srcOff + 4] |
    (src[srcOff + 5] << 8) |
    (src[srcOff + 6] << 16) |
    ((src[srcOff + 7] << 24) >>> 0);

  for (let py = 0; py < 4; py++) {
    const y = by + py;
    if (y >= height) continue;
    for (let px = 0; px < 4; px++) {
      const x = bx + px;
      if (x >= width) continue;
      const code = (bits >>> ((py * 4 + px) * 2)) & 0x3;
      const ci = code * 4;
      const di = (y * width + x) * 4;
      dst[di] = colors[ci];
      dst[di + 1] = colors[ci + 1];
      dst[di + 2] = colors[ci + 2];
      dst[di + 3] = colors[ci + 3];
    }
  }
}

function decodeBc3Alpha(src: Uint8Array, srcOff: number, outAlphas: Uint8Array, outIndices: Uint8Array): void {
  const a0 = src[srcOff];
  const a1 = src[srcOff + 1];
  outAlphas[0] = a0;
  outAlphas[1] = a1;
  if (a0 > a1) {
    outAlphas[2] = Math.round((6 * a0 + 1 * a1) / 7);
    outAlphas[3] = Math.round((5 * a0 + 2 * a1) / 7);
    outAlphas[4] = Math.round((4 * a0 + 3 * a1) / 7);
    outAlphas[5] = Math.round((3 * a0 + 4 * a1) / 7);
    outAlphas[6] = Math.round((2 * a0 + 5 * a1) / 7);
    outAlphas[7] = Math.round((1 * a0 + 6 * a1) / 7);
  } else {
    outAlphas[2] = Math.round((4 * a0 + 1 * a1) / 5);
    outAlphas[3] = Math.round((3 * a0 + 2 * a1) / 5);
    outAlphas[4] = Math.round((2 * a0 + 3 * a1) / 5);
    outAlphas[5] = Math.round((1 * a0 + 4 * a1) / 5);
    outAlphas[6] = 0;
    outAlphas[7] = 255;
  }

  // 48-bit little-endian stream of 16x 3-bit alpha indices
  let lo =
    src[srcOff + 2] |
    (src[srcOff + 3] << 8) |
    (src[srcOff + 4] << 16);
  let hi =
    src[srcOff + 5] |
    (src[srcOff + 6] << 8) |
    (src[srcOff + 7] << 16);
  for (let i = 0; i < 8; i++) {
    outIndices[i] = lo & 0x7;
    lo >>>= 3;
  }
  for (let i = 0; i < 8; i++) {
    outIndices[8 + i] = hi & 0x7;
    hi >>>= 3;
  }
}

export function decodeRiotTex(buffer: ArrayBuffer): DecodedTexImage | null {
  if (buffer.byteLength < HEADER_SIZE) return null;
  const dv = new DataView(buffer);
  const magic = dv.getUint32(0, true);
  if (magic !== TEX_MAGIC) return null;

  const width = dv.getUint16(4, true);
  const height = dv.getUint16(6, true);
  const format = dv.getUint8(9);
  const hasMipmaps = dv.getUint8(11) !== 0;

  if (width === 0 || height === 0 || width > 4096 || height > 4096) return null;

  const payloadSize = buffer.byteLength - HEADER_SIZE;
  const bytes = new Uint8Array(buffer);

  if (format === FMT_BGRA8) {
    const mip0Bytes = width * height * 4;
    if (payloadSize < mip0Bytes) return null;
    const start = hasMipmaps ? buffer.byteLength - mip0Bytes : HEADER_SIZE;
    const rgba = new Uint8Array(mip0Bytes);
    for (let i = 0; i < mip0Bytes; i += 4) {
      rgba[i] = bytes[start + i + 2];
      rgba[i + 1] = bytes[start + i + 1];
      rgba[i + 2] = bytes[start + i];
      rgba[i + 3] = bytes[start + i + 3];
    }
    return { width, height, rgba };
  }

  if (format === FMT_BC1 || format === FMT_BC3) {
    const bw = Math.max(1, (width + 3) >> 2);
    const bh = Math.max(1, (height + 3) >> 2);
    const blockBytes = format === FMT_BC1 ? 8 : 16;
    const mip0Bytes = bw * bh * blockBytes;
    if (payloadSize < mip0Bytes) return null;
    const start = hasMipmaps ? buffer.byteLength - mip0Bytes : HEADER_SIZE;

    const rgba = new Uint8Array(width * height * 4);
    const colors = new Uint8Array(16);
    const alphas = new Uint8Array(8);
    const alphaIdx = new Uint8Array(16);

    let off = start;
    for (let by = 0; by < bh; by++) {
      for (let bx = 0; bx < bw; bx++) {
        if (format === FMT_BC3) {
          decodeBc3Alpha(bytes, off, alphas, alphaIdx);
          decodeBc1Block(bytes, off + 8, rgba, width, height, bx * 4, by * 4, false, colors);
          for (let py = 0; py < 4; py++) {
            const y = by * 4 + py;
            if (y >= height) continue;
            for (let px = 0; px < 4; px++) {
              const x = bx * 4 + px;
              if (x >= width) continue;
              const di = (y * width + x) * 4;
              rgba[di + 3] = alphas[alphaIdx[py * 4 + px]];
            }
          }
          off += 16;
        } else {
          decodeBc1Block(bytes, off, rgba, width, height, bx * 4, by * 4, true, colors);
          off += 8;
        }
      }
    }
    return { width, height, rgba };
  }

  return null;
}
