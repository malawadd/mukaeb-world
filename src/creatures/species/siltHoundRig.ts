import { creatureRig } from '../rig';
import { block, slab, stone } from './hostileGeometry';

export const houndHeight = .91;
export const houndLegs = ['fore-left', 'fore-right', 'hind-left', 'hind-right'] as const;
export type HoundLeg = typeof houndLegs[number];
export const houndThigh = .452;
export const houndShin = .430;
export const houndAnkle = .074;

export function solveHoundLeg(fore: boolean, y: number, z: number) {
  const distance = Math.min(houndThigh + houndShin - .0005, Math.hypot(y, z));
  const kneeCosine = (distance ** 2 - houndThigh ** 2 - houndShin ** 2) / (2 * houndThigh * houndShin);
  const knee = Math.acos(Math.max(-1, Math.min(1, kneeCosine))) * (fore ? -1 : 1);
  const thigh = Math.atan2(-z, -y) - Math.atan2(houndShin * Math.sin(knee), houndThigh + houndShin * Math.cos(knee));
  return [thigh, knee, -thigh - knee] as const;
}

export function houndLegZ(leg: HoundLeg) {
  return leg.startsWith('fore') ? .48 : -.53;
}

export function houndLegRest(leg: HoundLeg) {
  const fore = leg.startsWith('fore');
  return solveHoundLeg(fore, houndAnkle - houndHeight, fore ? .024 : -.036);
}

export function createSiltHoundRig() {
  const rig = creatureRig();
  const slate = stone(0x4b4a49), shadow = stone(0x302d2b), basalt = stone(0x66605a);
  const worn = stone(0x806e5c), stoneOchre = stone(0xb67839), darkOchre = stone(0x704426);
  const eyeLight = stone(0xffd778), black = stone(0x231e19), ivory = stone(0xd8b880);
  const torso = rig.part('body', rig.root, [0, houndHeight, 0]);
  slab(torso, slate, [[-.32, -.19], [-.36, .17], [-.23, .38], [.25, .35], [.36, .16], [.33, -.19]], 1.42, [0, .07, -.09], .022);
  slab(torso, basalt, [[-.29, -.22], [-.33, .18], [-.19, .43], [.20, .39], [.33, .16], [.29, -.22]], .43, [0, .15, .43], .021);
  block(torso, shadow, [.57, .27, .66], [0, -.06, -.48]);
  block(torso, worn, [.39, .06, .54], [.027, .417, -.31]);

  for (const s of [-1, 1]) {
    const x = s * .358;
    block(torso, worn, [.028, .18, .36], [x, .215, -.28]);
    block(torso, shadow, [.032, .082, .215], [x + s * .012, .213, -.29]);
    block(torso, worn, [.028, .093, .065], [x + s * .023, .197, -.263]);
    block(torso, worn, [.032, .045, .14], [x + s * .008, .22, .018]);
    block(torso, basalt, [.02, .053, .126], [x - s * .007, -.113, -.26]).rotation.x = -.41;
  }

  const head = rig.part('head', torso, [0, .32, .63]);
  slab(head, slate, [[-.28, -.09], [-.31, .13], [-.24, .355], [.24, .355], [.31, .13], [.29, -.09]], .48, [0, .055, .13], .018);
  block(head, basalt, [.49, .074, .37], [0, .428, .08]);
  const muzzle = slab(head, stoneOchre, [[-.227, -.072], [-.249, .105], [-.19, .167], [.194, .167], [.249, .105], [.227, -.072]], .354, [0, .092, .473], .014);
  muzzle.rotation.x = .08;
  block(head, darkOchre, [.407, .06, .134], [0, .023, .63]);
  block(head, black, [.282, .105, .065], [0, .23, .644]);
  block(head, black, [.097, .043, .067], [0, .158, .648]);
  const jaw = rig.part('jaw', head, [0, .022, .225]);
  slab(jaw, slate, [[-.198, -.055], [-.215, .038], [.205, .038], [.196, -.055]], .388, [0, -.042, .22], .012);
  block(jaw, darkOchre, [.347, .067, .174], [0, -.045, .421]);
  block(jaw, black, [.366, .027, .34], [0, .003, .237]);
  for (const s of [-1, 1]) {
    block(jaw, ivory, [.034, .062, .043], [s * .145, .042, .286]);
    const eye = rig.part(s < 0 ? 'eye-left' : 'eye-right', head, [s * .196, .249, .376]);
    block(eye, black, [.117, .16, .019], [0, 0, 0]);
    block(eye, eyeLight, [.049, .119, .019], [-s * .011, .007, .012]);
    block(eye, ivory, [.020, .06, .012], [-s * .017, .024, .024]);
    const lid = rig.part(s < 0 ? 'lid-left' : 'lid-right', head, [s * .196, .417, .406]);
    block(lid, slate, [.119, .155, .028], [0, 0, 0]);
    block(head, basalt, [.115, .047, .22], [s * .23, .35, .285]).rotation.y = s * .12;
    const ear = rig.part(s < 0 ? 'ear-left' : 'ear-right', head, [s * .235, .337, .014], [-.12, s * .10, s * -.16]);
    slab(ear, slate, [[-.069, 0], [-.133, .247], [.01, .581], [.128, .241], [.086, .013]], .166, [0, 0, 0], .012);
    slab(ear, darkOchre, [[-.043, .058], [-.079, .229], [.009, .438], [.078, .219], [.055, .062]], .034, [0, 0, .087], .007);
  }

  const tail = rig.part('tail', torso, [0, .22, -.806], [.54, 0, 0]);
  block(tail, slate, [.212, .24, .435], [0, 0, -.192]);
  const tip = rig.part('tail-tip', tail, [0, .02, -.368], [-.26, 0, 0]);
  slab(tip, basalt, [[-.097, -.11], [-.132, .097], [.126, .117], [.101, -.084]], .338, [0, .015, -.141], .016);
  block(tip, worn, [.177, .052, .115], [.016, .054, -.316]).rotation.z = .16;

  for (const leg of houndLegs) {
    const fore = leg.startsWith('fore'), s = leg.endsWith('left') ? -1 : 1;
    const [a, b, c] = houndLegRest(leg);
    const hip = rig.part(leg, torso, [s * .314, 0, houndLegZ(leg)], [a, 0, 0]);
    block(hip, fore ? basalt : slate, [fore ? .218 : .252, .468, fore ? .255 : .305], [0, -.192, 0]);
    block(hip, fore ? worn : basalt, [.038, .22, .154], [s * .118, -.125, .017]).rotation.x = s * .20;
    const shin = rig.part(leg + '-shin', hip, [0, -houndThigh, 0], [b, 0, 0]);
    block(shin, slate, [.163, .435, .174], [0, -.205, 0]);
    block(shin, basalt, [.035, .172, .106], [s * .091, -.15, -.016]);
    const paw = rig.part(leg + '-paw', shin, [0, -houndShin, 0], [c, 0, 0]);
    slab(paw, worn, [[-.106, -.068], [-.117, .019], [-.069, .079], [.073, .069], [.113, .016], [.103, -.068]], .256, [0, 0, .056], .005);
    for (const x of [-.045, .032]) block(paw, shadow, [.015, .047, .018], [x, -.031, .191]);
  }

  return rig.finish();
}
