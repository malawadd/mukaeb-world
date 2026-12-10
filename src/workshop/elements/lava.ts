import * as T from 'three';
import { bank } from './bank';
import { cascade } from './cascade';
import { sparks } from './flame';
import { polar, seed, Studio, tau, unlit } from './studio';

function basalt(s: Studio, x: number, z: number, height: number, radius: number, id: number) {
  const column = s.group([x, 0, z]);
  column.rotation.y = id * 1.36;
  column.rotation.z = (seed(id) - .5) * .108;
  const tile = s.paint(0xffefff, 'basalt');
  const stone = [0x412f3e, 0x322938, 0x57414d, 0x302837];
  const seam = .57 + .24 * seed(id + 1);
  s.drum([0, height * seam / 2, 0], radius * .96, radius * 1.13, height * seam, 6, stone[id % 4], column);
  s.drum([0, height * seam, 0], radius * .904, radius * .931, .063, 6, unlit(0xff5212), column);
  s.drum([0, height * (.5 + seam * .5) + .026, 0], radius * .92, radius,
    height * (1 - seam), 6, id % 2 ? tile : stone[(id + 2) % 4], column);
  s.drum([0, height + .076, 0], radius * .758, radius * .923, .112, 6, stone[(id + 1) % 4], column);
  if (height < 1) return;
  for (let i = 0; i < 3; i++) {
    const a = tau / 6 * (i + .5);
    const len = .17 + .33 * seed(id + i);
    s.block(polar(a, height * seam - len / 2, radius * .86), [.044, len, .038],
      unlit(i === 0 ? 0xffbd23 : 0xff5309), column).rotation.y = a;
  }
}

export function lava(s: Studio) {
  bank(s, true);
  const rock = s.paint(0xe9ceff, 'basalt');
  s.block([-.467, 1.12, -1.444], [1.336, 2.247, 1.013], rock, s.fixed, true);
  s.block([-.433, .708, -.914], [1.478, 1.389, 1.319], 0x412736, s.fixed, true);
  s.block([.11, .463, -.23], [1.652, .832, 1.256], rock, s.fixed, true);
  const pillars = [
    [-1.575, -1.475, 2.832, .519], [-1.733, -.803, 2.14, .407], [-1.179, -.523, 1.598, .387],
    [-1.544, .042, 1.156, .471], [-1.522, .643, .602, .319], [.512, -1.456, 2.485, .506],
    [1.248, -1.436, 1.925, .576], [1.707, -.913, 1.491, .44], [.88, -.722, 1.265, .512],
    [1.358, -.129, .811, .453], [1.596, .396, .555, .342], [-.923, .047, .717, .392],
  ];
  pillars.forEach(([x, z, h, r], i) => basalt(s, x, z, h, r, i));
  cascade(s, [
    [-.48, 2.286, -1.93, 1.206], [-.478, 2.276, -1.158, 1.197], [-.45, 2.225, -.921, 1.095],
    [-.4, 2.097, -.777, 1.005], [-.362, 1.533, -.714, .846], [-.317, 1.459, -.59, .9],
    [-.161, 1.452, -.267, 1.193], [.017, 1.369, -.118, 1.111], [.091, 1.002, -.05, .906],
    [.214, .935, .127, 1.098], [.305, .932, .335, 1.261], [.339, .815, .502, 1.196],
    [.412, .319, .682, 1.229],
  ], true);
  for (let i = 0; i < 19; i++) {
    const x = seed(i + 1) * 3.254 - 1.628, z = .558 + seed(i + 45) * 1.188;
    const r = .08 + .198 * seed(51 + i);
    const shard = s.drum([x, .348, z], r * .704, r, .112, 5, i % 2 ? 0x3d2532 : 0x241c29, s.kit.root);
    s.motion.push(p => {
      const t = p * tau + i;
      shard.rotation.set(.109 * Math.sin(t), i + .132 * Math.cos(t), .129 * Math.cos(t));
      shard.position.set(x + .075 * Math.sin(t), .346 + .025 * Math.cos(t * 2), z + .066 * Math.cos(t));
    });
  }
  const hot = unlit(0xffbe24);
  for (let i = 0; i < 11; i++) {
    const x = seed(i + 71) * 2.98 - 1.49, z = .672 + seed(i + 95) * .956;
    const bubble = s.mesh(new T.IcosahedronGeometry(1, 0), hot, [x, .33, z], s.kit.root);
    s.motion.push(p => {
      const t = (p * 2 + seed(i)) % 1;
      bubble.scale.setScalar(.127 * Math.sin(Math.PI * t) ** 3);
      bubble.position.y = .282 + .462 * Math.max(0, Math.sin((t - .41) * 8));
    });
  }
  const light = new T.PointLight(0xff5410, 4.151, 4, 1.4);
  light.position.set(-.39, 1.76, .241);
  s.kit.root.add(light);
  s.motion.push(p => { light.intensity = 3.6 + .44 * Math.sin(p * tau * 5); });
  sparks(s, .462, 2.7, 1.21, 31);
}
