import * as T from 'three';
import type { MukaebAppearance } from '../../character/appearance';
import { disposeTree } from '../../character/rig/geometry';
import { group, shadows } from '../../workshop/hands/forms';
import { makeBoss, makeEnvironment } from '../art';
import { bossFor, type BossId, type GearId } from '../catalog';
import { makeHero } from './hero';
import { makeImpacts } from './impacts';
import { bossMax, type GameState, type Point } from './model';
import { makeRuins } from './ruins';
import { makeSigils } from './sigils';

const { smoothstep } = T.MathUtils;

export function beat(s: GameState) {
  let wind = 0, strike = 0;
  if (s.pattern) {
    for (const z of s.pattern.zones) {
      const age = s.pattern.age - z.delay;
      wind = Math.max(wind, smoothstep(age, -.88, -.11) * (1 - smoothstep(age, -.11, .04)));
      strike = Math.max(strike, smoothstep(age, -.09, .02) * (1 - smoothstep(age, .02, .47)));
    }
  }
  return { wind, strike };
}

export function createStage(host: HTMLElement, id: BossId, gear: GearId, appearance: MukaebAppearance,
  low: boolean, onLost: () => void = () => {}) {
  const scene = new T.Scene();
  const boss = bossFor(id);
  scene.background = new T.Color('#102535');
  const renderer = new T.WebGLRenderer({ antialias: !low, powerPreference: low ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(low ? 1 : 1.65, devicePixelRatio));
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  host.append(canvas);
  const environment = makeEnvironment(id, low);
  const enemy = makeBoss(id, low);
  const hero = makeHero(appearance, gear, low);
  scene.add(environment.root, enemy.root, hero.root);
  const effects = group(scene);
  const floor = makeSigils(effects, id, boss.color, low);
  const impact = makeImpacts(effects, id, boss.color, low);
  const ruins = makeRuins(effects, id, low);
  const cast = shadows(effects);
  const underBoss = cast(0, 0, 4.32, 3.18, .59);
  const underHero = cast(0, 0, 2.65, 1.68, .52);
  const camera = new T.OrthographicCamera(-8, 8, 6, -6, .1, 90);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0;
  function contextLost(event: Event) {
    event.preventDefault();
    onLost();
  }
  canvas.addEventListener('webglcontextlost', contextLost);

  function render(s: GameState, overhead: boolean, zoom = 1, focus: Point = { x: 0, z: 0 }) {
    if (host.clientWidth !== width || host.clientHeight !== height) {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
    }
    const aspect = width / height;
    const vertical = Math.max(overhead ? 15.94 : 12.97, 14.61 / aspect) / zoom;
    camera.top = vertical / 2;
    camera.bottom = -camera.top;
    camera.right = vertical * aspect / 2;
    camera.left = -camera.right;
    const kick = reduce.matches ? 0 : s.shake * .25 * Math.sin(s.time * 83);
    camera.position.set(focus.x + kick, overhead ? 18.8 : 11.9, (overhead ? 5.5 : 15) + focus.z);
    camera.lookAt(focus.x, .78 + kick, focus.z);
    camera.updateProjectionMatrix();

    environment.sample(s.time);
    const trial = s.mode === 'trial' || s.mode === 'lost' && s.marks.some(m => m.value < 1);
    enemy.root.visible = underBoss.visible = !trial;
    if (!trial) {
      const { wind, strike } = beat(s);
      const fall = s.mode === 'won' ? smoothstep(s.resultTime, 0, 1.42) : 0;
      enemy.root.position.set(s.boss.x, 0, s.boss.z);
      enemy.root.rotation.y = s.bossFacing - .27 * Math.sin(s.bossFacing) * (1 - Math.max(wind, strike));
      enemy.sample(s.time, wind, strike, Math.max(s.recoil / .3, s.stagger > 0 ? .31 : 0),
        s.bossHp <= bossMax / 2, fall);
      underBoss.position.set(s.boss.x, .016, s.boss.z);
      underBoss.material.opacity = .59 * (1 - fall);
    }
    hero.sample(s);
    ruins(s);
    underHero.position.set(s.player.x, .015, s.player.z);
    floor(s);
    impact(s);
    renderer.render(scene, camera);
  }

  return {
    render,
    destroy() {
      canvas.removeEventListener('webglcontextlost', contextLost);
      scene.traverse(node => {
        if (node instanceof T.DirectionalLight) node.shadow.dispose();
        if (node instanceof T.InstancedMesh) node.dispose();
        if (node instanceof T.Sprite) {
          node.material.map?.dispose();
          node.material.dispose();
        }
      });
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
