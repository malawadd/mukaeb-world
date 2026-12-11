import * as T from 'three';
import { polar, seed, Studio, tau, unlit, type XYZ } from '../../workshop/elements/studio';
import { halo } from '../../workshop/hands/forms';
import { puff } from './sculpt';

function chime(s: Studio, pos: XYZ, scale: number) {
  const bell = s.group(pos, s.kit.root);
  bell.scale.setScalar(scale);
  s.block([0, -0.26, 0], [0.081, 0.64, 0.085], 0x603748, bell);
  s.drum([0, -0.83, 0], 0.21, 0.47, 0.64, 9, 0xf3a439, bell);
  s.drum([0, -1.01, 0], 0.453, 0.481, 0.065, 9, 0x9b4129, bell);
  s.drum([0, -1.176, 0], 0.511, 0.537, 0.091, 9, 0xffdb71, bell);
  s.gem([0, -1.305, 0], [0.122, 0.212, 0.121], unlit(0xfff298), bell);
  s.block([0, -1.677, 0], [0.147, 0.497, 0.059], 0xdb4351, bell).rotation.z = -0.153;
  s.batch(bell);
  s.motion.push(p => {
    bell.rotation.z = 0.293 * Math.sin(p * tau * 3 + pos[0]);
  });
}

export function steps(s: Studio) {
  for (let i = 0; i < 32; i++) {
    const pos = polar(i * 2.4, -1.53 + seed(i + 17) * 0.911, 10.15 + seed(i + 57) * 3.78);
    if (pos[2] > 0) pos[1] -= 1.19;
    const bank = s.group(pos, s.kit.root);
    const size = 0.88 + 0.824 * seed(i);
    bank.scale.setScalar(size);
    for (let j = -1; j <= 1; j++) {
      const m = j === 0 ? 1.49 : 0.89;
      puff(bank, [j * 0.93, m * 0.43, 0], [1.821, m, 1.804], j ? '#cce2f2' : '#fff5e3');
    }
    puff(bank, [0, 0.048, 0.242], [3.86, 0.716, 1.98], '#99bbdc');
    s.batch(bank);
    s.motion.push(p => {
      bank.position.y = pos[1] + 0.22 * Math.cos(p * tau + i);
    });
  }
  for (const side of [-1, 1]) {
    const x = side * 5.581,
      z = -5.137;
    const pillar = s.group([x, 0, z]);
    s.drum([0, 0.33, 0], 0.652, 0.852, 2.8, 8, 0x458496, pillar);
    s.drum([0, 2.213, 0], 0.421, 0.511, 2.02, 8, 0xffecc5, pillar);
    for (const h of [1.54, 2.733, 3.011]) s.drum([0, h, 0], 0.544, 0.553, 0.124, 8, 0xda913d, pillar);
    s.block([0, 3.331, 0], [3.591, 0.319, 0.591], 0x994030, pillar, true);
    s.block([0, 3.544, 0], [3.854, 0.147, 0.682], 0xffc04b, pillar);
    s.gem([0, 3.965, 0], [0.258, 0.482, 0.255], 0x33dade, pillar);
    for (let j = 0; j < 2; j++) chime(s, [x + (j * 2 - 1) * 1.082, 3.175, z], j ? 1 : 0.781);
    for (let i = 0; i < 5; i++) {
      const step = s.group([side * (7.352 + 0.837 * i), -0.389 + i * 0.422, 1.881 - i * 0.668]);
      s.block([0, 0, 0], [0.891, 0.368, 1.604], 0xf5dfbd, step, true);
      s.block([0, -0.21, 0], [0.863, 0.109, 1.585], 0xb67c32, step);
    }
  }
}

export function orrery(s: Studio) {
  const lavender = unlit(0xbc9aff);
  const gilt = unlit(0xf7bc64);
  for (let i = 0; i < 2; i++) {
    const path = new T.TorusGeometry(7.61 + i * 0.66, 0.036, 5, 96);
    s.mesh(path, i ? lavender : gilt, [0, -0.91, 0]).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 23; i++) {
    const a = (tau * i) / 23;
    const point = polar(a, -1.472, 9.648);
    const stem = s.group(point);
    const length = 1.1 + seed(i + 3) * (point[2] > 0 ? 1.001 : 3.3);
    s.gem([0, 0, 0], [0.711, length, 0.701], s.paint(0xffffff, 'crystal'), stem);
    s.gem([0, length * 0.82, 0], [0.212, 0.539, 0.176], lavender, stem);
  }
  for (let i = 0; i < 6; i++) {
    const globe = s.group([0, 0, 0], s.kit.root);
    const r = i % 2 ? 0.413 : 0.232;
    s.mesh(new T.IcosahedronGeometry(r, 1), i % 2 ? 0x78c5eb : 0xff9574, [0, 0, 0], globe);
    s.mesh(new T.TorusGeometry(1.55 * r, 0.029, 4, 24), gilt, [0, 0, 0], globe).rotation.x = 1.115;
    s.batch(globe);
    s.motion.push(p => {
      globe.position.set(...polar((i * tau) / 6 + (p * tau) / 3, -0.852, 7.61 + (i % 2) * 0.661));
      globe.rotation.z = 0.54 * Math.sin(p * tau + i);
    });
  }
  for (const side of [-1, 1]) {
    const mount = s.group([side * 6.053, 0.932, -5.786], s.kit.root);
    for (let i = 0; i < 3; i++) {
      const path = new T.TorusGeometry(1.58 - i * 0.257, 0.056, 5, 40);
      s.mesh(path, i === 1 ? lavender : gilt, [0, 0, 0], mount).rotation.set(0.261 + i * 0.484, i * 0.638, 0);
    }
    s.gem([0, 0, 0], [0.438, 0.916, 0.44], unlit(0xffeaa2), mount);
    s.batch(mount);
    s.motion.push(p => {
      mount.rotation.set(-0.49, 0, p * tau * side);
    });
    halo(s.kit.root, [side * 6.053, 0.932, -5.725], 1.42, '#ffab5b').material.opacity = 0.655;
  }
}

export function terraces(s: Studio) {
  const warm = s.paint(0xffb590, 'sandstone');
  s.drum([0, -1.4, 0], 32, 32, 1.6, 48, s.paint(0xffffff, 'sand'));
  for (let i = 0; i < 31; i++) {
    const [x, , z] = polar(i * 2.399, 0, 9.854 + 2.613 * seed(i));
    const n = z > 0 ? 1 : 4 + Math.floor(seed(i + 31) * 6);
    const wall = s.group([x, -0.58, z]);
    wall.rotation.y = 0.3 * Math.sin(i * 1.34);
    for (let j = 0; j < n; j++) {
      const w = 3.351 - j * 0.275;
      s.block([0, 0.224 + j * 0.458, 0], [w, 0.479, w * 0.904], j % 2 ? 0xce6745 : warm, wall, true);
      s.block([0, 0.452 + j * 0.458, 0], [w + 0.058, 0.078, w * 0.918], 0xf2b55e, wall);
    }
  }
  for (const side of [-1, 1]) {
    const monument = s.group([side * 6.58, -0.66, -3.483]);
    s.drum([0, 0.332, 0], 1.022, 1.196, 0.668, 4, 0x933933, monument).rotation.y = Math.PI / 4;
    s.drum([0, 2.263, 0], 0.483, 0.821, 3.323, 4, 0x136978, monument).rotation.y = Math.PI / 4;
    for (const y of [0.692, 1.019, 3.482, 3.867]) {
      const size = 0.984 - y * 0.088;
      s.drum([0, y, 0], size, size, 0.143, 4, 0xffb736, monument).rotation.y = Math.PI / 4;
    }
    for (let i = 0; i < 3; i++) s.gem([0, 1.632 + 0.59 * i, 0.526 - i * 0.043], [0.156, 0.221, 0.108], unlit(0xffdb78), monument);
    s.drum([0, 4.389, 0], 0.002, 0.673, 0.95, 4, 0xffdc7e, monument).rotation.y = Math.PI / 4;
    for (let j = 0; j < 4; j++) {
      const pos: XYZ = [side * (6.85 + 0.324 * j), -0.54, 2.971 + 0.224 * j];
      s.gem(pos, [0.415, 0.711, 0.41], j % 2 ? 0xf9b45f : 0xa74b30);
    }
  }
  const solar = s.group([0, 1.541, -8.432], s.kit.root);
  s.drum([0, 0, 0], 1.417, 1.417, 0.231, 28, unlit(0xffed89), solar).rotation.x = Math.PI / 2;
  s.mesh(new T.TorusGeometry(1.591, 0.05, 5, 40), unlit(0xff9935), [0, 0, 0], solar);
  for (let i = 0; i < 24; i++) {
    const ray = s.group([0, 0, 0], solar);
    ray.rotation.z = (i * tau) / 24;
    s.gem([0, 1.891, 0], [0.132, i % 2 ? 0.217 : 0.373, 0.086], unlit(i % 2 ? 0xffc346 : 0xfffb9d), ray);
  }
  s.batch(solar);
  s.motion.push(p => {
    solar.rotation.set(-0.576, 0, (p * tau) / 12);
  });
}
