import * as T from 'three';
import { defaultAppearance } from '/src/character/appearance.ts';
import { disposeTree } from '/src/character/rig/geometry.ts';
import { hands } from '/src/workshop/catalog.ts';
import { shadows } from '/src/workshop/hands/forms.ts';
import { makeHands } from '/src/workshop/hands/index.ts';
import { bossFor } from '/src/dungeons/catalog.ts';
import { makeBoss, makeEnvironment } from '/src/dungeons/art/index.ts';
import { createStage } from '/src/dungeons/game/stage.ts';
import { between, ease, H, host, W } from './design.mjs';
import { take } from './spar.mjs';

const moves = {
  gloves: 'Rolling thunder', gauntlets: 'Molten rings', cannon: 'Falling stars',
  frost: 'Crossing ice', bloom: 'Tangled roots', sun: 'The moving eclipse', magnet: 'Changing polarity',
};

function showcase(id, output) {
  const scene = new T.Scene();
  scene.background = new T.Color('#182632');
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.setSize(W, H, false);
  const camera = new T.OrthographicCamera(-4, 4, 7, -7, .05, 84);
  const room = makeEnvironment(id, false);
  const boss = makeBoss(id, false);
  const model = new T.Group();
  const shadow = shadows(boss.root)(0, 0, 4, 2.43, .54);
  const hero = makeHands(id, { root: model, low: false }, defaultAppearance, 'special');
  scene.add(room.root, boss.root, model);
  scene.traverse(mesh => {
    if (mesh instanceof T.Mesh && !mesh.material.transparent && mesh.material.isMeshStandardMaterial) {
      mesh.castShadow = mesh.receiveShadow = true;
    }
  });
  function cameraAt(yaw, height, width, lift, x = 0) {
    camera.right = width / 2;
    camera.left = -camera.right;
    camera.top = camera.right * H / W;
    camera.bottom = -camera.top;
    camera.position.set(11 * Math.sin(yaw) + x, height + lift, 11 * Math.cos(yaw));
    camera.lookAt(x, lift, 0);
    camera.updateProjectionMatrix();
  }
  function render(t, end = false) {
    // Close-ups share the same landmarks, lighting and animated geometry as the playable arena.
    room.sample(t);
    model.visible = end;
    boss.root.visible = !end;
    if (!end) {
      const u = ease(t / 2.5);
      const wind = ease(t / 1.58) * (1 - ease((t - 1.58) / .27));
      const burst = ease((t - 1.59) / .26) * (1 - ease((t - 1.85) / .62));
      boss.sample(t, wind, burst, 0, t >= 1.705, 0);
      shadow.material.opacity = .52;
      cameraAt(between(-.75, .46, u), 2.74 + 1.08 * u, between(5.11, 5.88, u) + burst * .57, 1.49);
    } else {
      const phase = (t - 13) / 3;
      const wide = id === 'cannon' || id === 'bloom';
      const peak = Math.exp(-(((phase - .628) / .172) ** 2));
      hero.sample(phase);
      cameraAt(between(.37, -.41, ease(phase)), 2.26 + 1.55 * peak, 5.25 + 1.07 * peak, 1.51, wide ? .54 * peak : .06);
    }
    renderer.render(scene, camera);
    output.ctx.drawImage(renderer.domElement, 0, 0, W, H);
  }
  function destroy() {
    scene.traverse(node => {
      if (node instanceof T.Light) node.shadow?.dispose();
      if (node instanceof T.Sprite) { node.material.map?.dispose(); node.material.dispose(); }
      if (node instanceof T.InstancedMesh) node.dispose();
    });
    disposeTree(scene);
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { render, destroy };
}

export function montage(reel, output) {
  const { id } = reel;
  const entry = bossFor(id);
  const gear = hands.find(g => g.id === id);
  const hero = showcase(id, output);
  const stage = host(W, H);
  const arena = createStage(stage, id, id, defaultAppearance, false, () => { throw new Error('Lost arena'); });
  const sampleGame = take(id);
  function frame(t) {
    const header = { title: entry.name, overline: entry.title, parts: 4 };
    if (t < 2.5) {
      hero.render(t);
      return { ...header, detail: 'Dungeon', label: entry.dungeon, age: t, progress: t / 2.5, part: 0 };
    }
    if (t < 13) {
      const age = t - 2.5;
      const { game, focus, zoom } = sampleGame(age);
      arena.render(game, false, zoom, focus);
      output.ctx.drawImage(stage.firstElementChild, 0, 0, W, H);
      if (t < 6.5) return { ...header, detail: 'Keeper magic', label: moves[id], age, progress: age / 4, part: 1 };
      return { ...header, detail: game.mode === 'won' ? 'Victory' : entry.name + '   /   ' + game.bossHp + ' HP',
        label: 'Mukaeb vs. ' + entry.name, part: 2, age: t - 6.5, progress: (t - 6.5) / 6.5 };
    }
    hero.render(t, true);
    return { ...header, overline: entry.dungeon, detail: 'Keeper drop', label: gear.label, age: t - 13,
      part: 3, progress: (t - 13) / 3 };
  }
  return { frame, destroy() { hero.destroy(); arena.destroy(); stage.remove(); } };
}
