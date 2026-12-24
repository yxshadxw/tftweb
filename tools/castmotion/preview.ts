// Contact sheets of every skill as the game plays it: /tools/castmotion/preview.html?m=yasuo_truedamage2,zac_poolparty
// One row per skill version; the frame where the ability lands is outlined in red, frames after the lock are dimmed.
import * as THREE from 'three';
import { buildChampionRig } from '../../src/game/championModels';
import { CAST_SEQUENCES } from '../../src/game/castSequenceData';
import { CHAMPIONS } from '../../src/game/data';
import { getModelViewerId } from '../../src/game/modelviewerMap';

const W = 150;
const H = 170;
const FRAMES = 12;
const ids = (new URLSearchParams(location.search).get('m') ?? '').split(',').map((s) => `tft19_${s}`);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x3a4a63);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8090a0, 2.6), new THREE.GridHelper(6, 6, 0x90a0c0, 0x607090));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(2, 5, 4);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 50);
camera.position.set(3.4, 2.9, 4.6);
camera.lookAt(0, 0.85, 0);

for (const id of ids) {
  const champ = Object.entries(CHAMPIONS).find(([, d]) => getModelViewerId(d.apiName) === id);
  const set = CAST_SEQUENCES[id];
  if (!champ || !set) continue;
  const rig = buildChampionRig(champ[0], 1, 'player', new THREE.Texture());
  scene.add(rig.root);
  for (let i = 0; i < 400 && !rig.mixer; i++) await new Promise((r) => setTimeout(r, 100));
  for (const v of [...set.variants, ...(set.alt ? [set.alt] : [])]) {
    const total = Math.min(v.steps.reduce((s, x) => s + x.seconds, 0), Math.max(v.lock + 0.5, 1.2));
    const cv = document.createElement('canvas');
    cv.width = W * FRAMES;
    cv.height = H;
    cv.style.display = 'block';
    const g = cv.getContext('2d')!;
    rig.playAction('idle', 0);
    rig.mixer?.update(1);
    const ok = rig.startCast(v);
    const dt = 1 / 60;
    let t = 0;
    for (let f = 0; f < FRAMES; f++) {
      const until = (f / (FRAMES - 1)) * total;
      while (t < until) {
        rig.mixer?.update(dt);
        rig.updateCast(dt);
        t += dt;
      }
      renderer.render(scene, camera);
      g.globalAlpha = t > v.lock + 0.02 ? 0.55 : 1;
      g.drawImage(renderer.domElement, f * W, 0, W, H);
      g.globalAlpha = 1;
      g.fillStyle = '#fff';
      g.font = '12px sans-serif';
      g.fillText(t.toFixed(2), f * W + 4, H - 6);
      if (Math.abs(t - v.hit) <= total / (FRAMES - 1) / 2) {
        g.strokeStyle = '#f33';
        g.lineWidth = 4;
        g.strokeRect(f * W + 2, 2, W - 4, H - 4);
      }
    }
    g.fillStyle = ok ? '#ffe066' : '#f55';
    g.fillText(`${id.slice(6)} hit ${v.hit} lock ${v.lock}  ${v.steps.map((s) => s.clip).join(' > ')}`, 6, 14);
    document.body.append(cv);
  }
  scene.remove(rig.root);
}
document.title = 'done';
