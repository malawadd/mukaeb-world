import { MathUtils, type Group } from 'three';
import type { Wrist } from './wrist';
import { band, block, brass, cyan, disc, gem, gold, group, halo, ink, ivory, ring, star, tau } from './forms';
import type { Gesture } from './mitts';

function festivalStar(root: Group) {
  const blue = '#1864c9', edge = '#69cfff', shade = '#182d66';
  const body = group(root);
  body.rotation.x = Math.PI / 2;
  band(body, -.51, .32, .265, .17, shade);
  band(body, -.413, .39, .315, .122, edge);
  band(body, -.328, .392, .395, .066, shade);
  band(body, -.176, .513, .382, .248, blue);
  band(body, .094, .499, .514, .305, blue);
  band(body, .264, .455, .498, .056, edge);
  band(body, .348, .461, .447, .133, shade);
  band(body, .449, .461, .511, .101, blue);
  for (let i = 0; i < 8; i++) {
    const facet = group(body);
    facet.rotation.y = tau * i / 8;
    block(facet, [0, .009, .483], [.23, .329, .093], i % 2 ? '#2781e3' : '#3ea8f0', .045);
    block(facet, [0, .346, .46], [.111, .066, .031], cyan, .014);
    if (i % 2 === 0) {
      disc(facet, [0, 0, .533], .139, .041, shade);
      star(facet, [0, 0, .558], .11, gold, 4);
    }
  }
  disc(root, [0, 0, .495], .428, .052, '#20345c', 12);
  disc(root, [0, 0, .526], .346, .04, '#1681d1', 12);
  ring(root, [0, 0, .554], .363, .032, cyan);
  const badge = group(root, [0, 0, .556]);
  star(badge, [0, 0, 0], .29, '#ffad2f');
  star(badge, [0, .01, .052], .211, '#fffab8');
  const light = halo(badge, [0, 0, .11], .68, '#62f8ff');
  const flare = group(root, [0, 0, .747]);
  for (let i = 0; i < 10; i++) {
    const ray = group(flare);
    ray.rotation.z = tau * i / 10;
    gem(ray, [0, .46, 0], [.042, i % 2 ? .176 : .277, .056], i % 2 ? cyan : ivory, true);
  }
  return ({ clock, power }: Gesture) => {
    badge.rotation.z = .18 * Math.sin(clock) + power * tau * .4;
    badge.scale.setScalar(1 + power * .34);
    light.material.opacity = .35 + .075 * Math.cos(clock * 2) + power * .45;
    flare.visible = power > .01;
    flare.scale.setScalar(power);
    flare.rotation.z = -.5 * clock;
  };
}

function lodestone(root: Group, side: number) {
  const red = '#db3a35', blue = '#1682ce';
  const poles = [side > 0 ? red : blue, side > 0 ? blue : red];
  band(root, -.341, .29, .324, .214, ink);
  band(root, -.396, .333, .342, .069, brass);
  block(root, [0, -.153, 0], [.795, .381, .469], ink, .113);
  block(root, [0, -.127, 0], [.744, .283, .508], '#385572', .081);
  const prongs = [-1, 1].map((direction, i) => {
    const pole = group(root, [direction * .245, -.13, 0]);
    block(pole, [0, .194, 0], [.292, .641, .447], poles[i], .064);
    block(pole, [0, .393, 0], [.305, .093, .452], ink, .032);
    block(pole, [0, .506, 0], [.313, .17, .465], '#e4e6db', .035);
    block(pole, [0, .192, .224], [.152, .043, .023], ivory);
    if (poles[i] === red) block(pole, [0, .192, .225], [.043, .152, .026], ivory);
    return pole;
  });
  disc(root, [0, -.146, .278], .154, .061, ink);
  disc(root, [0, -.146, .315], .121, .047, brass);
  disc(root, [0, -.146, .349], .075, .047, '#a6ffff', 8, true);
  const field = group(root, [0, .54, 0]);
  for (const n of [-1, 1]) {
    const arc = ring(field, [0, 0, 0], .254, .014, n === 1 ? cyan : '#ffd497', Math.PI);
    arc.rotation.x = .43 * n;
  }
  const bead = group(root);
  gem(bead, [0, 0, 0], [.119, .148, .119], gold);
  ring(bead, [0, 0, 0], .152, .011, '#fff8db').rotation.x = 1.3;
  return ({ clock, power, curl }: Gesture) => {
    prongs.forEach((part, i) => { part.rotation.z = (i ? -1 : 1) * (.11 - .14 * curl); });
    field.scale.set(1.28 - .4 * curl, .68 + power * 1.12, 1 + power);
    field.rotation.x = Math.sin(clock * 2) * .74;
    bead.position.set(.116 * Math.sin(clock), .76 + Math.cos(clock * 2) * .062 + power * .33, .04);
    bead.rotation.set(clock, clock * 2, -.72);
  };
}

function daystar(root: Group) {
  const sun = group(root);
  disc(sun, [0, 0, 0], .151, .116, brass, 12);
  disc(sun, [0, 0, .056], .128, .044, '#fff6a2', 12, true);
  const rays = star(sun, [0, 0, -.01], .271, '#ffae46', 10);
  const light = halo(sun, [0, 0, .079], .391, '#ffb12d');
  const orbit = ring(sun, [0, 0, 0], .306, .014, '#ffe47f');
  for (const side of [-1, 1]) gem(orbit, [side * .307, 0, 0], [.055, .089, .051], ivory, true);
  return ({ clock, power, wrist }: Gesture & { wrist: Wrist }) => {
    // Orbit around the outside of the lowering fingers, clear of the plinth.
    const lower = MathUtils.smoothstep(wrist.pitch, .49, 2.51);
    const angle = 1.764 * lower;
    const radius = .863 + .062 * Math.cos(clock * 2) + power * .24;
    sun.position.set(.086 * Math.cos(clock), radius * Math.cos(angle), .185 + radius * .809 * Math.sin(angle));
    sun.rotation.y = -.816 * lower;
    rays.rotation.z = -clock;
    orbit.rotation.set(.88 * Math.sin(clock), .47, clock * 2);
    sun.scale.setScalar(.84 + .69 * power);
    light.material.opacity = .44 + .15 * Math.sin(clock * 2) + power * .29;
  };
}

export function charm(root: Group, id: string, side: number) {
  if (id === 'magnet') return lodestone(root, side);
  if (id === 'cannon' && side === 1) return festivalStar(root);
  if (id === 'sun') return daystar(root);
}
