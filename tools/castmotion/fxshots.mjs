// Screenshots a champion's skill effect in the real game, four moments after it lands.
//   npm install --no-save --legacy-peer-deps playwright && npx playwright install chromium   (once)
//   npm run dev                                                (leave running in another terminal)
//   node tools/castmotion/fxshots.mjs Ahri Yasuo:3 [...]       (":3" shows the third cast of a combat)
// Images go to castmotion-shots/ (git-ignored). BASE_URL overrides http://localhost:3000.
import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const OUT = 'castmotion-shots';
const wanted = process.argv.slice(2);
if (!wanted.length) {
  console.error('usage: node tools/castmotion/fxshots.mjs <champion>[:cast] ...');
  process.exit(2);
}
const raw = fs.readFileSync(new URL('../../src/game/skillFx.ts', import.meta.url), 'utf8');
const ids = [...raw.slice(raw.indexOf('export const LOOKS')).matchAll(/^ {2}(\w+): /gm)].map((m) => m[1]);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`${BASE}/?autostart=1&debug=1`);
await page.waitForFunction(() => window.__tft?.scene);

for (const arg of wanted) {
  const [name, nth = '1'] = arg.split(':');
  const id = ids.find((i) => i.toLowerCase() === name.toLowerCase()) ?? ids.find((i) => i.toLowerCase().includes(name.toLowerCase()));
  if (!id) {
    console.log(`no champion matches ${name}`);
    continue;
  }
  await page.evaluate((id) => {
    const { engine: e, scene: s } = window.__tft;
    s.loop = () => {}; // stepped by hand below
    s.skillFx.clear();
    const u = (uid, champId, col, row) => ({ uid: uid + id, champId, star: 1, location: 'board', col, row, benchIndex: -1, items: [] });
    Object.assign(e, { scheduleIndex: 1, phase: 'planning', timerSec: 60, level: 9, encounter: null });
    e.units = [u('me', id, 3, 1)];
    e.currentEnemyUnits = [u('f1', 'DA_Gnar19', 3, 0), u('f2', 'DA_Gnar19', 4, 1), u('f3', 'DA_Gnar19', 2, 1)];
    e.bridge.onSyncPlanning(e.units, e.currentEnemyUnits);
  }, id);
  await page.waitForFunction((id) => {
    const v = [...window.__tft.scene.unitVisuals.values()].filter((x) => x.uid.endsWith(id));
    return v.length >= 4 && v.every((x) => x.rig.hasRealAnimation);
  }, id, { timeout: 60000 });
  await page.evaluate(([id, before]) => {
    const { engine: e, scene: s } = window.__tft;
    e.startCombat();
    const me = e.combatActors.find((a) => a.uid === `me${id}`);
    me.spellCastCount = before;
    window.__step = () => {
      for (const a of e.combatActors) {
        if (a !== me) Object.assign(a, { maxHp: 1e5, hp: 1e5, mana: 0, baseAs: 0.01 });
      }
      me.hp = me.maxHp;
      e.timerSec = 25;
      e.tick(1 / 60);
      s.animateScene(1 / 60);
    };
    for (let i = 0; i < 900 && me.spellCastCount === before; i++) {
      me.mana = me.maxMana;
      window.__step();
    }
  }, [id, Number(nth) - 1]);
  let frame = 0;
  for (const at of [4, 12, 26, 52]) {
    await page.evaluate((n) => {
      for (let i = 0; i < n; i++) window.__step();
      const s = window.__tft.scene;
      if (s.composer) s.composer.render();
      else s.renderer.render(s.scene, s.camera);
    }, at - frame);
    frame = at;
    await page.screenshot({ path: `${OUT}/${id}_${nth}_f${String(at).padStart(2, '0')}.png` });
  }
  console.log(`${id} cast ${nth}`);
}
await browser.close();
