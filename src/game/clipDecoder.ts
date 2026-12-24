import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Decoder for modelviewer.lol TFT .clip animation files.
// Binary layout verified from real Set 19 assets & viewer engine:
//   [0..3]                 uint32 LE JSON header byte length
//   [4..4+jsonLen]         UTF-8 JSON { name, duration, channels[], accessors[] }
//   [binStart..]           4-byte-aligned Meshopt-compressed Float32 accessor payloads

interface ClipChannel {
  node: number;
  path: 'translation' | 'rotation' | 'scale';
  interpolation?: 'LINEAR' | 'STEP' | string;
  input: number;
  output: number;
}

interface ClipAccessor {
  byteOffset: number;
  byteLength: number;
  count: number;
  components: 1 | 3 | 4;
  byteStride: number;
}

interface ClipHeader {
  name?: string;
  duration?: number;
  channels: ClipChannel[];
  accessors: ClipAccessor[];
}

export async function decodeModelViewerClip(
  buffer: ArrayBuffer,
  nodeNameByIndex: ReadonlyMap<number, string>,
  fallbackName: string,
): Promise<THREE.AnimationClip | null> {
  if (buffer.byteLength < 8) return null;

  const dv = new DataView(buffer);
  const jsonLen = dv.getUint32(0, true);
  if (jsonLen === 0 || 4 + jsonLen > buffer.byteLength) return null;

  let head: ClipHeader;
  try {
    const jsonText = new TextDecoder('utf-8').decode(new Uint8Array(buffer, 4, jsonLen));
    head = JSON.parse(jsonText) as ClipHeader;
  } catch {
    return null;
  }

  if (!Array.isArray(head.channels) || !Array.isArray(head.accessors)) return null;

  const afterJson = 4 + jsonLen;
  const binStart = afterJson + ((4 - (afterJson % 4)) % 4);

  await MeshoptDecoder.ready;

  const decoded: Array<Float32Array | null> = new Array(head.accessors.length).fill(null);
  const getArray = (idx: number): Float32Array | null => {
    if (idx < 0 || idx >= head.accessors.length) return null;
    if (decoded[idx]) return decoded[idx];
    const acc = head.accessors[idx];
    if (!acc || acc.count <= 0 || acc.byteStride <= 0) return null;
    const srcStart = binStart + acc.byteOffset;
    if (srcStart < binStart || srcStart + acc.byteLength > buffer.byteLength) return null;
    const out = new Uint8Array(acc.count * acc.byteStride);
    try {
      MeshoptDecoder.decodeGltfBuffer(
        out,
        acc.count,
        acc.byteStride,
        new Uint8Array(buffer, srcStart, acc.byteLength),
        'ATTRIBUTES',
        'NONE',
      );
    } catch {
      return null;
    }
    const f32 = new Float32Array(out.buffer);
    decoded[idx] = f32;
    return f32;
  };

  const tracks: THREE.KeyframeTrack[] = [];

  for (const ch of head.channels) {
    const rawName = nodeNameByIndex.get(ch.node);
    if (!rawName) continue;

    const times = getArray(ch.input);
    const values = getArray(ch.output);
    const outAcc = head.accessors[ch.output];
    if (!times || !values || !outAcc || times.length === 0) continue;

    const targetName = THREE.PropertyBinding.sanitizeNodeName(rawName);
    const interp = ch.interpolation === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear;

    if (ch.path === 'translation' && outAcc.components === 3) {
      tracks.push(new THREE.VectorKeyframeTrack(`${targetName}.position`, times, values, interp));
    } else if (ch.path === 'scale' && outAcc.components === 3) {
      tracks.push(new THREE.VectorKeyframeTrack(`${targetName}.scale`, times, values, interp));
    } else if (ch.path === 'rotation' && outAcc.components === 4) {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${targetName}.quaternion`, times, values, interp));
    }
  }

  if (tracks.length === 0) return null;

  const duration = Number.isFinite(head.duration) && (head.duration ?? 0) > 0 ? head.duration! : -1;
  return new THREE.AnimationClip(head.name || fallbackName, duration, tracks);
}
