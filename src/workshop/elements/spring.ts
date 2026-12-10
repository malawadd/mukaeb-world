import * as T from 'three';
import { bank, reeds, rosette } from './bank';
import { rings, splash } from './liquid';
import { polar, seed, Studio, tau, type XYZ } from './studio';

function palm(s: Studio) {
  const wood = s.paint(0xffeed9, 'wood');
  for (let i = 0; i < 9; i++) {
    const r = .243 - i * .008;
    const pos: XYZ = [-1.34 + .006 * i * i, .708 + i * .227, -1.219];
    const trunk = s.group(pos);
    trunk.rotation.z = -.051 * i;
    s.drum([0, 0, 0], r * .972, r, .276, 7, i % 2 ? 0x92512b : wood, trunk);
    s.drum([0, -.061, 0], r, r * 1.13, .082, 7, 0xc17838, trunk);
  }
  const crown = s.group([-.852, 2.615, -1.219], s.kit.root);
  const colors = [0x128155, 0x669f26, 0x3b9835, 0x117052, 0xb0bf36];
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.4;
    const blade = s.group([0, .018 * i, 0], crown);
    blade.rotation.y = angle;
    const reach = (.78 + seed(i) * .28) * (i < 7 ? 1 : .68);
    blade.scale.set(reach, reach, reach);
    const shade = colors[i % 5];
    for (let j = 0; j < 6; j++) {
      const w = [.198, .404, .496, .422, .308, .156][j];
      const h = .214 * j - .051 * j * j;
      const leaf = s.block([0, h, .124 + .237 * j], [w, .113, .309],
        j >= 4 ? colors[(i + 1) % 5] : shade, blade);
      leaf.rotation.x = Math.atan((j * .102 - .214) / .237);
      leaf.rotation.z = j % 2 ? .109 : -.11;
    }
    s.batch(blade);
    s.motion.push(p => {
      blade.rotation.x = (i < 7 ? .072 : -.667) + .053 * Math.sin(p * tau * 2 + i);
    });
  }
  for (let i = 0; i < 8; i++) {
    const pos = polar(i * 2.4, 2.485 - (i % 2) * .15, .235);
    s.block([pos[0] - .852, pos[1], pos[2] - 1.219], [.147, .195, .166],
      i % 2 ? 0xf59820 : 0xc85720, s.fixed, true).rotation.z = i;
  }
}

function koi(s: Studio, offset: number, tint: number) {
  const fish = s.group([0, .345, 0], s.kit.root);
  s.block([0, 0, .047], [.155, .102, .281], tint, fish, true);
  s.block([0, .012, -.038], [.163, .097, .066], 0xffefb9, fish);
  s.block([0, .014, .117], [.131, .091, .063], 0xffefb9, fish);
  for (const sign of [-1, 1]) {
    s.gem([.085 * sign, -.007, .036], [.068, .024, .062], tint, fish);
    s.block([.057 * sign, .044, .131], [.03, .024, .034], 0x182938, fish);
  }
  s.batch(fish);
  const fin = s.group([0, 0, -.078], fish);
  s.gem([0, 0, -.117], [.117, .037, .139], tint, fin);
  s.motion.push(p => {
    const a = p * tau + offset;
    fish.position.set(.087 + Math.sin(a) * .94, .334 + .011 * Math.sin(a * 3), .22 + Math.cos(a) * .659);
    fish.rotation.y = Math.atan2(.94 * Math.cos(a), -.659 * Math.sin(a)) + .088 * Math.cos(a * 7);
    fin.rotation.y = .532 * Math.sin(a * 7);
  });
}

export function spring(s: Studio) {
  bank(s);
  const rock = s.paint(0xffffff, 'sandstone');
  s.block([-1.195, .432, -1.237], [1.488, .592, 1.39], rock, s.fixed, true);
  s.block([-1.217, .726, -1.265], [1.408, .145, 1.36], 0x83a532, s.fixed, true);
  s.block([1.462, .408, -1.254], [.901, .804, 1.243], rock, s.fixed, true);
  s.block([1.152, .335, -1.006], [.893, .503, .984], 0xad754c, s.fixed, true);
  s.block([1.566, .326, -.538], [.649, .549, .693], 0xd09a65, s.fixed, true);
  palm(s);
  rosette(s, [-.811, .784, -.879], .451, true);
  rosette(s, [-1.614, .78, -.771], .566);
  rosette(s, [1.468, .819, -1.045], .742);
  rosette(s, [1.208, .568, -.648], .42, true);
  reeds(s, [1.502, .337, .007], 1.123);
  reeds(s, [.569, .336, -1.566], .911);
  reeds(s, [-1.51, .333, .441], .835);
  for (const [i, [x, z, r]] of [[-.824, 1.287, .327], [-1.236, 1.058, .262], [-.441, 1.087, .2],
    [1.183, -.135, .284], [1.368, .28, .215], [.117, -1.047, .215]].entries()) {
    s.shadow([x, .338, z], r * 1.047, r * 1.047, .3);
    const leaf = new T.CylinderGeometry(r, r * .88, .044, 10, 1, false, i, tau - .452);
    s.mesh(leaf, i % 2 ? 0x469039 : 0x82ac39, [x, .365, z]);
    if (i === 0 || i === 3) rosette(s, [x, .388, z], r * 1.09, true);
  }
  koi(s, 0, 0xff5615);
  koi(s, 2.81, 0xffb31e);
  rings(s, 0, .345, .173, .86, 0, 2);
  splash(s, [0, .327, .173], .151, .221, 9);
}
