import * as T from 'three';
import { gem, group, halo, ring, star, tau } from '../../workshop/hands/forms';
import type { BossId } from '../catalog';
import type { GameState, Spark } from './model';
import { shapeAt } from './patterns';

function burst(parent: T.Group, low: boolean) {
  const root = group(parent);
  const flare = halo(root, [0, 0, .4], 1.56, '#ffe282');
  const icon = star(root, [0, 0, .62], .68, '#fff9df', 4);
  const parts = Array.from({ length: low ? 7 : 13 }, (_, i) =>
    gem(root, [0, 0, 0], [1, 1, 1], i % 2 ? '#ff9a37' : '#fffac7', true));
  return (fx?: Spark) => {
    root.visible = !!fx;
    if (!fx) return;
    const t = fx.age / .68, k = (1 - t) ** 2;
    const color = fx.kind === 'hurt' ? '#ff415e' : fx.kind === 'hit' ? '#ffc547' : '#6fffe2';
    const size = fx.kind === 'dodge' ? .62 : 1;
    root.position.set(fx.x, fx.kind === 'hit' ? 1.39 : .76, fx.z);
    root.scale.setScalar(size);
    flare.material.color.set(color);
    flare.material.opacity = .93 * k;
    icon.scale.setScalar(Math.max(0, 1 - t * 3));
    icon.rotation.z = .52 + t;
    parts.forEach((part, i) => {
      const a = i * 2.43;
      const d = (.26 + (1 - k) * 1.25) * (.84 + .16 * Math.sin(31 * i));
      part.position.set(d * Math.cos(a), d * Math.sin(a) + 1.1 * t - t * t, .67 + .54 * Math.cos(a * 2));
      part.scale.set(.067 * k, .42 * k, .084 * k);
      part.rotation.z = a - Math.PI / 2;
      if (i % 2) part.material.color.set(color);
    });
  };
}

function emission(parent: T.Group, id: BossId, color: string, low: boolean, slot: number) {
  const root = group(parent);
  const glow = halo(root, [0, .23, 0], 1.54, color);
  const count = low ? 8 : 14;
  const stars = id === 'cannon' || id === 'sun';
  const parts = Array.from({ length: count }, (_, i) => {
    const paint = i % 3 === 0 ? '#fff6c7' : color;
    return stars ? star(root, [0, 0, 0], 1, paint, id === 'sun' ? 8 : 4)
      : gem(root, [0, 0, 0], [1, 1, 1], paint, true);
  });
  const line = ring(root, [0, .15, 0], 1, .025, color);
  line.rotation.x = Math.PI / 2;
  return (s: GameState) => {
    const p = s.pattern, z = p?.zones[slot];
    root.visible = !!p && !!z && p.age >= z.delay - .12 && p.age < z.delay + z.duration + .13;
    if (!root.visible || !p || !z) return;
    const shape = shapeAt(z, p.age);
    const t = (p.age - z.delay + .12) / (z.duration + .25);
    const k = Math.sin(Math.PI * t);
    root.position.set(z.x, 0, z.z);
    root.rotation.y = z.angle;
    const r = shape.inner || Math.min(s.sanctum ? 22 : 6.1, shape.radius);
    line.visible = z.shape !== 'lane';
    line.scale.setScalar(Math.max(.01, r));
    line.position.y = .06 + .17 * k;
    glow.material.opacity = shape.inner ? 0 : .53 * k;
    parts.forEach((part, i) => {
      const a = tau * i / count + t * .68;
      let x = Math.sin(a) * r, dz = Math.cos(a) * r;
      if (z.shape === 'lane') {
        dz = z.length * ((i + .5) / count - .5);
        x = (i % 2 ? .46 : -.46) * z.radius;
      }
      part.visible = Math.hypot(x * Math.cos(z.angle) + dz * Math.sin(z.angle) + z.x,
        dz * Math.cos(z.angle) - x * Math.sin(z.angle) + z.z) < (s.sanctum ? 22.5 : 6.62);
      const height = (.54 + .14 * Math.sin(i * 16.2)) * k;
      part.position.set(x, id === 'cannon' ? 3.42 * (1 - t) ** 3 + .22 : height * .67, dz);
      const tall = id === 'frost' || id === 'bloom';
      const width = (stars ? .27 : tall ? .22 : .14) * k;
      part.scale.set(width, stars ? width : height * (tall ? 1.97 : 1.06), width);
      part.rotation.z = stars ? t * 3 + a : .31 * Math.sin(i);
    });
  };
}

export function makeImpacts(parent: T.Group, id: BossId, color: string, low: boolean, large = false) {
  const pops = Array.from({ length: 4 }, () => burst(parent, low));
  const slots = { gloves: 3, gauntlets: 3, cannon: 7, frost: 4, bloom: 6, sun: 2, magnet: 2 };
  const eruptions = Array.from({ length: large ? 9 : slots[id] }, (_, i) => emission(parent, id, color, low, i));
  return (s: GameState) => {
    pops.forEach((animate, i) => animate(s.sparks.at(-1 - i)));
    for (const animate of eruptions) animate(s);
  };
}
