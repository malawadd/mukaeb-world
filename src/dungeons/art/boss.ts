import * as T from 'three';
import type { BossId } from '../catalog';
import { bellcloud, foundry } from './guardians';
import { lodestone } from './quarry';
import { archive, sundial } from './shrines';
import { gem, group, ring, Sculpture, star, tau } from './sculpt';
import { glasswater, starwell } from './tides';

const recipes = {
  gloves: [bellcloud, '#a4fcff'],
  gauntlets: [foundry, '#ffab30'],
  cannon: [starwell, '#eabfff'],
  frost: [glasswater, '#56faff'],
  bloom: [archive, '#ecff76'],
  sun: [sundial, '#ffe562'],
  magnet: [lodestone, '#ff60a8'],
} as const;

export function makeBoss(id: BossId, low: boolean) {
  const root = new T.Group();
  const rig = new Sculpture(low);
  const [model, color] = recipes[id];
  model(rig);
  root.name = 'guardian-' + id;
  root.add(rig.root);
  const drive = rig.finish();
  const aura = group(root);
  const halo = group(aura, [0, 0.104, 0]);
  halo.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 3; i++) ring(halo, [0, 0, 0], 1.402, 0.029, color, tau * 0.238).rotation.z = (tau * i) / 3;
  const n = low ? 7 : 13;
  const dust = Array.from({ length: n }, (_, i) =>
    i % 3 === 0 ? star(aura, [0, 0, 0], 0.135, '#ffffee', 4) : gem(aura, [0, 0, 0], [0.1, 0.2, 0.1], color, true),
  );

  // Inputs are weights, allowing reverse seeks in the gallery and hit pauses in play.
  function sample(t: number, wind = 0, burst = 0, hurt = 0, phase2 = false, fall = 0) {
    const heat = Number(phase2);
    drive({ t, wind, burst, hurt, heat, fall });
    const dissolve = T.MathUtils.smoothstep(fall, 0.16, 0.94);
    rig.root.visible = dissolve < 1;
    rig.root.rotation.set(0.067 * burst - 0.152 * hurt - 0.32 * fall, 0, 0.087 * hurt + 0.276 * fall);
    rig.root.position.set(0.07 * Math.sin(t * 65) * hurt, dissolve * 1.411, 0.148 * burst - 0.119 * wind);
    rig.root.scale.setScalar(1 - dissolve);
    const energy = Math.min(1, 0.395 * heat + wind + burst + fall * 3);
    aura.visible = energy > 0.01 && fall < 1;
    if (!aura.visible) return;
    halo.rotation.z = t * 1.226 + wind * 0.764;
    halo.scale.setScalar((0.798 + energy * 0.277 + burst * 0.25) * (1 - dissolve));
    for (let i = 0; i < n; i++) {
      const p = (t * 0.489 + i / n) % 1;
      const angle = i * 2.4 + t * 1.64;
      const r = 1.49 + 0.181 * Math.sin(i + t * 4.49) + burst * 0.427 + 1.12 * fall;
      const mesh = dust[i];
      mesh.position.set(Math.cos(angle) * r, 0.191 + 2.855 * p + fall * 1.35, Math.sin(angle) * r);
      const w = energy * Math.sin(p * Math.PI) * (1 - fall ** 3);
      if (i % 3) mesh.scale.set(0.061 * w, 0.144 * w, 0.061 * w);
      else mesh.scale.setScalar(w);
      mesh.rotation.set(-0.228, t * 0.81 + i, 0.436 * Math.cos(t + i));
    }
  }
  sample(0);
  return { root, sample };
}
