import type { Group } from 'three';
import { band, block, brass, cyan, disc, gem, gold, group, halo, ink, ivory, petrol, star, tau } from './forms';

export type Gesture = { clock: number; curl: number; power: number };

const yarns: Record<string, [string, string, string, string]> = {
  gloves: ['#f6e4c6', '#fff4de', '#a8353b', ivory],
  gauntlets: [petrol, brass, ink, gold],
  frost: ['#335696', '#86d8fd', '#313c7b', '#d4fbfc'],
  bloom: ['#214f45', '#87be4a', '#803d2f', '#ffca62'],
  sun: ['#492864', '#7f4a98', '#451e55', gold],
  cannon: ['#1753b0', '#44bce6', '#13396e', ivory],
};

function cuff(root: Group, id: string, bandColor: string, trim: string) {
  const sleeve = group(root, [0, -.27, 0]);
  sleeve.scale.z = .82;
  if (id === 'gloves') {
    band(sleeve, -.065, .303, .315, .287, bandColor);
    band(sleeve, -.201, .33, .31, .044, gold);
    block(sleeve, [0, -.012, 0], [.764, .182, .672], ivory, .087);
    disc(sleeve, [.222, -.012, .325], .073, .038, brass);
    disc(sleeve, [.222, -.012, .35], .043, .025, gold);
    return;
  }
  band(sleeve, -.055, .32, .31, .31, ink);
  band(sleeve, -.1, .335, .38, .17, bandColor);
  band(sleeve, -.18, .38, .36, .055, trim);
  band(sleeve, .005, .34, .37, .07, id === 'gauntlets' ? brass : trim);
  for (let i = 0; i < 8; i++) {
    const tab = group(sleeve);
    tab.rotation.y = tau * i / 8;
    if (id === 'frost') gem(tab, [0, -.08, .37], [.072, .19, .07], i % 2 ? '#89e9ff' : '#daeaff').rotation.x = -.4;
    else block(tab, [0, -.10, .35], [.074, .074, .04], trim, .01).rotation.z = Math.PI / 4;
  }
}

function blossom(parent: Group, x: number, y: number, z: number, scale: number) {
  const flower = group(parent, [x, y, z]);
  flower.scale.setScalar(scale);
  for (let i = 0; i < 6; i++) {
    const petal = group(flower);
    petal.rotation.z = tau * i / 6;
    block(petal, [0, .139, 0], [.15, .19, .097], i % 2 ? '#ff805b' : '#ffb177', .06).rotation.x = .25;
  }
  disc(flower, [0, 0, .05], .105, .063, brass);
  disc(flower, [0, 0, .09], .078, .045, '#ffe171');
  return flower;
}

function crest(root: Group, id: string) {
  if (id === 'gloves') {
    for (const i of [-1, 0, 1]) {
      block(root, [i * .115, .026, .205], [.038, i ? .139 : .185, .029], '#654b41', .013).rotation.z = -.15 * i;
    }
    return;
  }
  if (id === 'bloom') {
    for (const side of [-1, 1]) {
      gem(root, [side * .196, -.125, .226], [.109, .254, .075], '#80c94e').rotation.z = -side * 1.06;
      gem(root, [side * .31, -.159, -.055], [.139, .295, .104], '#4d9f53').rotation.z = -side * .6;
    }
    const flower = blossom(root, 0, 0, .248, 1.06);
    const bud = blossom(root, .31, -.24, .184, .51);
    return ({ clock, power }: Gesture) => {
      flower.scale.setScalar(.95 + .07 * Math.sin(clock) + power * .42);
      flower.rotation.z = .13 * Math.sin(clock) + power * .77;
      bud.rotation.z = -.23 * Math.sin(clock * 2);
    };
  }
  if (id === 'gauntlets') {
    block(root, [0, 0, .159], [.77, .48, .206], '#783e26', .07);
    block(root, [0, .016, .209], [.72, .436, .137], brass, .06);
    for (const side of [-1, 1]) {
      block(root, [side * .235, .015, .287], [.172, .065, .04], gold).rotation.z = side * .33;
      for (const y of [-.125, .15]) disc(root, [.284 * side, y, .271], .034, .041, gold, 6);
    }
  }
  const z = id === 'gauntlets' ? .293 : .221;
  const seal = group(root, [0, 0, z]);
  const solar = id === 'sun', ice = id === 'frost';
  const radiance = solar ? '#ffe174' : cyan;
  if (solar) star(seal, [0, 0, 0], .27, '#ffb848', 9);
  disc(seal, [0, 0, 0], .197, .054, ink, 8);
  disc(seal, [0, 0, .032], .172, .047, ice ? '#98deff' : gold, 8);
  disc(seal, [0, 0, .067], .133, .048, solar ? '#a24324' : petrol, 8);
  if (id === 'cannon') star(seal, [0, 0, .101], .126, ivory);
  else {
    gem(seal, [0, 0, .094], [.097, .138, .081], solar ? '#ffb629' : '#40e3df');
    gem(seal, [0, .02, .149], [.042, .062, .025], '#fffde6', true);
  }
  if (ice) for (let i = 0; i < 6; i++) {
    const spoke = group(seal);
    spoke.rotation.z = tau * i / 6;
    gem(spoke, [0, .191, .034], [.039, .102, .035], '#e2feff');
  }
  const light = halo(seal, [0, 0, .18], .26, radiance);
  return ({ clock, power }: Gesture) => {
    seal.rotation.z = solar ? clock + power : 0;
    light.material.opacity = .25 + .12 * Math.cos(clock * 2) + power * .51;
  };
}

export function mitt(root: Group, id: string) {
  const [hide, cap, bandColor, trim] = yarns[id];
  const heavy = id === 'gauntlets', cloth = id === 'gloves', ice = id === 'frost';
  const width = heavy ? .253 : .215;
  block(root, [0, -.018, 0], [width * 3.08, .513, .414], hide, .143);
  cuff(root, id, bandColor, trim);
  const animateSeal = crest(root, id);
  const fingers = [-1, 0, 1].map((i) => {
    const length = i === 0 ? .302 : i < 0 ? .272 : .239;
    const base = group(root, [i * width, .131, .052]);
    const tip = group(base, [0, length - .057, 0]);
    block(base, [0, length / 2, 0], [width * .985, length + .083, .303], heavy ? ink : hide, .089);
    block(tip, [0, .125, -.011], [width * .942, .296, .263], cap, .093);
    if (heavy) {
      block(base, [0, .163, .052], [.246, .312, .321], brass, .061);
      block(base, [0, .213, .205], [.162, .076, .04], gold, .017);
      block(tip, [0, .151, .092], [.215, .165, .085], gold, .042);
    } else if (ice) {
      gem(tip, [0, .274, -.031], [.117, .323, .138], '#78dfff').rotation.x = -.28;
      gem(tip, [0, .34, .023], [.058, .193, .068], '#e1ffff').rotation.x = -.28;
    } else if (!cloth) {
      block(base, [0, .131, 0], [.22, .046, .32], trim, .016);
      if (id === 'bloom') gem(tip, [0, .272, .017], [.09, .156, .078], '#cee660').rotation.z = -.2 * i;
    }
    return { base, tip, i };
  });
  const thumb = group(root, [-width * 1.235, -.095, .005]);
  block(thumb, [0, .098, 0], [.281, .371, .32], hide, .12);
  const pad = group(thumb, [0, .168, 0]);
  block(pad, [0, .127, 0], [.249, .34, .298], cap, .109);
  if (heavy) block(pad, [0, .138, .131], [.218, .207, .097], gold, .034);
  return (pose: Gesture) => {
    animateSeal?.(pose);
    fingers.forEach(({ base, tip, i }) => {
      const flex = pose.curl + (.064 * i + .035 * Math.sin(pose.clock + i)) * (1 - pose.curl);
      base.position.y = .131 + .047 * flex;
      base.rotation.set(-.1 - flex * 1.17, i * .05, -i * (.24 - .22 * flex));
      tip.rotation.x = -.089 - flex * 1.47;
      tip.scale.setScalar(1 + (ice ? .34 * pose.power : 0));
    });
    thumb.rotation.set(-.13 - pose.curl * 1.06, -.17, .742 - pose.curl * .416);
    pad.rotation.z = -.288 - pose.curl * .97;
    pad.rotation.x = -.193 - pose.curl * .513;
  };
}
