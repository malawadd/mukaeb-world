import { polar, seed, Studio, tau, type XYZ } from './studio';
import { glitter, surface } from './liquid';

export function bank(s: Studio, hot = false) {
  const stone = hot ? [0x413040, 0x342439, 0x6e4650, 0x543540] : [0xb67451, 0xeab57a, 0xc68a60, 0xd89a61];
  const tile = s.paint(0xffffff, hot ? 'basalt' : 'sandstone');
  s.block([0, .145, 0], [4.135, .29, 4.135], hot ? 0x391f2c : 0x417067, s.fixed, true);
  surface(s, .326, 1.97, hot ? 'magma' : 'water');
  if (!hot) glitter(s, .342, 19, 1.8);
  for (let k = 0; k < 4; k++) {
    const edge = s.group([0, 0, 0]);
    edge.rotation.y = k * tau / 4;
    for (let i = 0; i < 7; i++) {
      const n = i + k * 7, h = .39 + .16 * seed(n);
      const x = -1.488 + i * .496, z = 1.96 + .025 * seed(n + 7);
      const block = s.block([x, h / 2, z], [.5, h, .418], n % 4 ? stone[n % 4] : tile, edge, true);
      block.rotation.y = (seed(n + 54) - .5) * .14;
      if (n % 3) {
        s.block([x + .05, h + .008, z], [.18, .025, .164], stone[(n + 1) % 4], edge, true);
      }
      if (i === 6) s.block([1.946, h / 2, 1.944], [.436, h + .09, .436], tile, edge, true);
    }
  }
}

export function rosette(s: Studio, pos: XYZ, size: number, pink = false) {
  const group = s.group(pos);
  group.scale.setScalar(size);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const petal = s.gem(polar(a, i < 5 ? .24 : .34, i < 5 ? .304 : .169),
      [.194, .42, .129], pink ? [0xff669c, 0xffa2b5, 0xe4407e][i % 3] : [0x1e7752, 0x83b63b, 0x369653][i % 3], group);
    petal.rotation.set(i < 5 ? 1.08 : .5, a, 0, 'YXZ');
  }
  if (pink) s.drum([0, .56, 0], .15, .1, .18, 7, 0xffce33, group);
}

export function reeds(s: Studio, pos: XYZ, size: number) {
  const bush = s.group(pos, s.kit.root);
  bush.scale.setScalar(size);
  for (let i = 0; i < 8; i++) {
    const a = tau * i / 8, h = .42 + seed(i) * .46;
    const stem = s.block(polar(a, h / 2, .144), [.057, h, .052], [0x408350, 0xa0bf40, 0x267761][i % 3], bush);
    stem.rotation.set(.22, a, 0, 'YXZ');
    if (i % 3) continue;
    const top = s.block(polar(a, h, .144 + h * .106), [.092, .19, .094], 0xb95727, bush, true);
    top.rotation.copy(stem.rotation);
  }
  s.batch(bush);
  s.motion.push(p => { bush.rotation.z = .062 * Math.sin(tau * p * 2 + pos[0]); });
}
