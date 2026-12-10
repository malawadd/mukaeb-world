import { bank, reeds, rosette } from './bank';
import { cascade } from './cascade';
import { rings, splash } from './liquid';
import { seed, Studio, tau, unlit, type XYZ } from './studio';

function ledge(s: Studio, pos: XYZ, w: number, d: number, id: number) {
  const [x, y, z] = pos;
  const stone = [0xc68452, 0xe9b37a, 0xa16149, 0xdf9c66];
  const tile = s.paint(0xfffaf3, 'sandstone');
  const levels = Math.ceil(y / .65);
  const h = y / levels;
  for (let i = 0; i < levels; i++) {
    const drift = .082 * seed(i + id);
    s.block([x, (i + .5) * h, z], [w + drift, h + .016, d + drift],
      i % 2 ? tile : stone[(i + id) % 4], s.fixed, true);
  }
  s.block([x, y, z], [w + .012, .144, d + .026], 0x438342, s.fixed, true);
  s.block([x, y + .064, z], [w * .964, .085, d * .969], id % 2 ? 0x7faa3e : 0xa4ba42, s.fixed, true);
  for (let i = 0; i < 3; i++) {
    const xx = x + (i - 1) * w * .269, zz = z + d * .5 + .027;
    const len = Math.min(y - .3, .19 + .58 * seed(i + id * 13));
    s.block([xx, y - len / 2, zz], [.063, len, .064], 0x26683c);
    for (let j = 0; j < len * 7; j++) {
      const sign = j % 2 ? -1 : 1;
      s.block([xx + sign * .052, y - .075 - j * .131, zz + .03], [.127, .141, .089],
        j % 3 ? 0x559937 : 0x236944, s.fixed, true).rotation.z = .47 * sign;
    }
  }
}

export function waterfall(s: Studio) {
  bank(s);
  const stone = s.paint(0xfff1dc, 'sandstone');
  s.block([-.205, 1.31, -1.235], [1.85, 2.62, 1.53], stone, s.fixed, true);
  s.block([-.205, 2.59, -1.205], [1.91, .27, 1.64], 0xac754e, s.fixed, true);
  ledge(s, [-1.51, 3.041, -1.425], .992, 1.096, 0);
  ledge(s, [-1.593, 2.478, -.501], .914, .87, 3);
  ledge(s, [-1.698, 1.206, .143], .68, .78, 4);
  ledge(s, [1.169, 2.845, -1.45], 1.07, 1.06, 2);
  ledge(s, [1.776, 2.205, -1.016], .63, 1.54, 1);
  ledge(s, [1.043, 1.663, -.586], .87, .786, 4);
  ledge(s, [1.57, .924, .061], .974, .848, 3);
  rosette(s, [-1.46, 3.095, -1.3], .64);
  rosette(s, [-1.599, 2.531, -.488], .48, true);
  rosette(s, [1.145, 2.924, -1.34], .63);
  rosette(s, [1.508, 1.003, .166], .575, true);
  reeds(s, [1.438, .342, .927], .88);
  reeds(s, [-1.537, .343, .872], .673);
  cascade(s, [
    [-.205, 2.732, -1.936, 1.709], [-.205, 2.732, -.673, 1.706], [-.214, 2.715, -.415, 1.726],
    [-.23, 2.581, -.212, 1.681], [-.24, 2.31, -.065, 1.573], [-.238, 1.713, .102, 1.525],
    [-.203, .924, .204, 1.548], [-.202, .31, .294, 1.693],
  ]);
  const colors = [0xeeffff, 0xb2f9ff, 0x7de5f6].map(unlit);
  for (let i = 0; i < 27; i++) {
    const x = -1.065 + seed(i + 83) * 1.787, z = .187 + seed(i + 3) * .351;
    const w = .152 + seed(i + 44) * .206;
    const foam = s.block([x, .38, z], [w, w, w], colors[i % 3], s.kit.root, true);
    s.motion.push(p => {
      const t = tau * p * (3 + i % 3) + i;
      foam.position.y = .41 + Math.sin(t) * .071;
      foam.rotation.set(.3 * Math.sin(t), i + t, .38 * Math.cos(t));
    });
  }
  for (const x of [-.76, -.13, .425]) splash(s, [x, .503, .339], .44, .721, 11);
  rings(s, -.21, .337, .305, 1.365);
}
