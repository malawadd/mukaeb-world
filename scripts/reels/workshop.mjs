import * as T from 'three';
import { createExhibit } from '/src/workshop/exhibit.ts';
import { defaultAppearance } from '/src/character/appearance.ts';
import { hands, textures } from '/src/workshop/catalog.ts';
import { W, ease, between, shot } from './design.mjs';

const textureCuts = ['campfire','waterfall','clouds','rocks','spring','palm','brazier','storm','crystals','fountain',
  'sandstorm','lava','reeds','ice','awning','arch','lantern','cargo','pottery','kiln'];
const handheld = [
  [0, .6, 'special', 'SIGNATURE', .585, .739, -.31, .05, 5.45, 5.96],
  [.6, 2, 'equip', 'FOUND IN', .115, .859, .54, .12, 5.66, 4.89],
  [2, 4, 'action', 'FIRST MOVE', .05, .959, .26, -.28, 5.32, 5.07],
  [4, 6, 'attack', 'SECOND MOVE', .06, .908, -.81, -.36, 5.78, 5.33],
  [6, 10, 'special', 'SIGNATURE', .032, .99, .46, -.48, 5.86, 5.18],
];

export function studio(reel, output) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(W, 1420, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const camera = new T.OrthographicCamera(-4, 4, 3, -3, .05, 65);
  const gear = hands.find(h => h.id === reel.id);
  let previous = '', exhibit;
  function render(item, motion, phase, width, azimuth, lift, y = 1.47, offset = 0) {
    if (previous !== item.id + motion) {
      exhibit?.destroy();
      exhibit = createExhibit(item, defaultAppearance, motion, false);
      previous = item.id + motion;
    }
    camera.right = width / 2;
    camera.left = -camera.right;
    camera.top = camera.right * 1420 / W;
    camera.bottom = -camera.top;
    camera.position.set(offset + Math.sin(azimuth) * 9, lift + y, Math.cos(azimuth) * 9);
    camera.lookAt(offset, y, 0);
    camera.updateProjectionMatrix();
    exhibit.sample(phase);
    renderer.render(exhibit.scene, camera);
    shot(output.ctx, renderer.domElement, 1, gear ? 886 : 930);
  }
  function frame(t) {
    if (!gear) {
      const part = Math.min(19, Math.floor(t)), u = t - part;
      const item = textures.find(a => a.id === textureCuts[part]);
      const direction = part % 2 ? 1 : -1;
      render(item, 'idle', .11 + (part * .19) % .51 + u * .32, 6.93 - .46 * ease(u),
        .38 + direction * (.33 * u - .16), 2.5 + .72 * ease(u), 1.16);
      return { title: 'Living textures', overline: 'Twenty details from Windscar', detail: item.category,
        label: item.label, age: u, parts: 5, part: Math.floor(part / 4), progress: (t % 4) / 4 };
    }
    const part = handheld.findIndex(([, end]) => t < end);
    const [start, end, motion, detail, a, b, begin, finish, from, to] = handheld[part];
    const age = t - start, u = age / (end - start);
    const angle = between(begin, finish, ease(u));
    const focus = part === 4 ? Math.exp(-(((u - .616) / .162) ** 2)) : 0;
    const width = between(from, to, ease(u)) + .86 * focus;
    const phase = between(a, b, u);
    const down = gear.id === 'gauntlets' || gear.id === 'sun';
    const right = gear.id === 'cannon' || gear.id === 'bloom';
    const offset = !part ? right ? .85 : .32 : part === 3 ? right ? .64 : .32 : right ? .47 * focus : 0;
    render(gear, motion, phase, width, angle, 1.56 + (down ? 1.76 : .67) * focus, 1.5, offset);
    const equipped = part === 1;
    const label = equipped ? reel.place : gear[motion];
    const overline = reel.name ? 'Defeat ' + reel.name + ' to unlock' : 'Where the journey begins';
    const flash = [1.13, 3.01, 4.85, 8.5].reduce((v, peak) => Math.max(v, 1 - Math.abs(t - peak) * 7), 0);
    return { title: gear.label, overline, detail: equipped && !reel.name ? 'HOME' : detail,
      label, age, part, parts: handheld.length, progress: u, flash };
  }
  return { frame, destroy() { exhibit?.destroy(); renderer.dispose(); renderer.forceContextLoss(); } };
}
