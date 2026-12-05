import { creatureRig } from '../rig';
import { block, crystal, slab, stone } from './hostileGeometry';

export const shardbackHeight = .66;
export const shardbackThigh = .389;
export const shardbackShin = .418;
export const shardbackAnkle = .078;
export const shardbackHipX = .49;
export const shardbackSpread = .474;
export const shardbackLegs = [
  { id: 'front-left', sign: -1, z: .57, stride: .14 },
  { id: 'middle-left', sign: -1, z: 0, stride: .00 },
  { id: 'back-left', sign: -1, z: -.54, stride: -.15 },
  { id: 'front-right', sign: 1, z: .57, stride: .14 },
  { id: 'middle-right', sign: 1, z: 0, stride: .00 },
  { id: 'back-right', sign: 1, z: -.54, stride: -.15 },
] as const;

export function solveShardbackLeg(sign: number, y: number, x: number, z: number) {
  const spread = Math.hypot(x, z), yaw = Math.atan2(-z * sign, x * sign);
  const distance = Math.min(shardbackThigh + shardbackShin - .0005, Math.hypot(y, spread));
  const kneeCosine = (distance ** 2 - shardbackThigh ** 2 - shardbackShin ** 2) / (2 * shardbackThigh * shardbackShin);
  const knee = -sign * Math.acos(Math.max(-1, Math.min(1, kneeCosine)));
  const hip = Math.atan2(sign * spread, -y) - Math.atan2(shardbackShin * Math.sin(knee), shardbackThigh + shardbackShin * Math.cos(knee));
  return [hip, knee, yaw] as const;
}

export function createShardbackRig() {
  const rig = creatureRig();
  const ember = stone(0x714631), bark = stone(0x604033), shade = stone(0x38281f);
  const copper = stone(0x9a6545), oxide = stone(0xae5733), dark = stone(0x291e18), lamp = stone(0xffba52);
  const amber = [stone(0xa85423), stone(0xd87928), stone(0xf5b648)];
  const honey = [stone(0x874122), stone(0xca6926), stone(0xffa33b)];
  const golden = [stone(0xcb6724), stone(0xe28c38), stone(0xffca66)];
  const body = rig.part('body', rig.root, [0, shardbackHeight, 0]);
  slab(body, bark, [[-.54, -.24], [-.61, .14], [-.46, .36], [.44, .36], [.61, .12], [.55, -.26]], 1.61, [0, .073, -.02], .023);
  block(body, shade, [1.056, .322, .91], [0, -.076, -.42]);
  block(body, ember, [.977, .239, .783], [0, -.098, .41]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      block(body, copper, [.034, .065, .235], [s * .597, .178 - i * .045, .531 - i * .411]).rotation.x = -.27;
      block(body, shade, [.024, .091, .079], [s * .607, .074, .53 - i * .405]);
    }
  }

  const head = rig.part('head', body, [0, .075, .685]);
  slab(head, ember, [[-.358, -.16], [-.387, .173], [-.284, .282], [.279, .282], [.389, .166], [.353, -.16]], .51, [0, .04, .163], .02);
  block(head, bark, [.66, .072, .32], [0, .331, .069]);
  block(head, shade, [.47, .094, .228], [0, -.117, .361]);
  const mouth = rig.part('mouth', head, [0, -.069, .288]);
  block(mouth, copper, [.49, .112, .264], [0, -.077, .103]);
  block(mouth, dark, [.371, .04, .148], [0, -.019, .163]);
  const cheek = rig.part('cheek', head, [0, 0, 0]);
  for (const s of [-1, 1]) {
    block(head, dark, [.076, .164, .019], [s * .182, .115, .43]);
    block(cheek, shade, [.061, .201, .261], [s * .353, .128, .165]);
    block(cheek, lamp, [.068, .127, .073], [s * .389, .124, .225]);
    block(cheek, copper, [.077, .051, .206], [s * .371, .218, .15]);
    const shutter = rig.part(s < 0 ? 'shutter-left' : 'shutter-right', head, [s * .387, .268, .225]);
    block(shutter, ember, [.077, .145, .088], [0, 0, 0]);
    const antenna = rig.part(s < 0 ? 'antenna-left' : 'antenna-right', head, [s * .198, .279, .292], [.71, 0, -s * .39]);
    block(antenna, ember, [.103, .291, .091], [0, .133, 0]);
    const tip = rig.part(s < 0 ? 'antenna-tip-left' : 'antenna-tip-right', antenna, [0, .247, 0], [.39, 0, s * .09]);
    block(tip, oxide, [.127, .244, .101], [0, .096, 0]);
    block(tip, copper, [.111, .055, .074], [0, .219, .02]);
  }

  const shell = rig.part('shell', body, [0, .334, .18]);
  slab(shell, shade, [[-.642, -.035], [-.724, .155], [-.59, .216], [.61, .216], [.715, .125], [.648, -.022]], 1.683, [0, .01, -.211], .025);
  const mantle = rig.part('mantle', shell, [0, .13, -.282]);
  crystal(shell, amber, [.786, .782, .731], [-.477, .006, .19], [-.31, -.24, -.41]);
  crystal(shell, honey, [.735, .675, .662], [.499, .014, .143], [-.24, .24, .45]);
  crystal(mantle, amber, [.88, 1.03, .79], [-.23, .09, .26], [-.42, .18, -.21]);
  crystal(mantle, golden, [.84, 1.18, .91], [.22, .103, .25], [-.51, -.22, .21]);
  crystal(mantle, honey, [.77, .88, .68], [-.369, .065, -.327], [-.45, -.44, -.32]);
  crystal(mantle, amber, [.72, .79, .74], [.385, .073, -.377], [-.47, .29, .43]);
  crystal(mantle, honey, [.60, .59, .54], [.027, .01, -.676], [-.75, .12, .13]);

  for (const { id, sign, z, stride } of shardbackLegs) {
    const [a, b, yaw] = solveShardbackLeg(sign, shardbackAnkle - shardbackHeight, sign * shardbackSpread, stride);
    const hip = rig.part(id, body, [sign * shardbackHipX, 0, z], [0, yaw, a]);
    slab(hip, copper, [[-.138, .051], [-.125, -.289], [-.091, -.418], [.104, -.418], [.14, -.314], [.138, .051]], .249, [0, -.005, 0], .011);
    block(hip, ember, [.182, .164, .237], [0, -.198, -.055]);
    const knee = rig.part(id + '-knee', hip, [0, -shardbackThigh, 0], [0, 0, b]);
    slab(knee, bark, [[-.121, .065], [-.129, -.185], [-.102, -.444], [.093, -.423], [.123, -.190], [.123, .065]], .191, [0, -.004, 0], .009);
    block(knee, ember, [.199, .079, .047], [0, -.295, .105]).rotation.z = .16;
    const foot = rig.part(id + '-paw', knee, [0, -shardbackShin, 0], [0, 0, -a - b]);
    block(foot, copper, [.168, .129, .155], [0, 0, .032]);
    block(foot, shade, [.105, .06, .038], [0, -.029, .115]);
  }

  return rig.finish();
}
