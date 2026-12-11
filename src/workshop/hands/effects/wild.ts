import * as T from 'three';
import { block, cyan, gem, group, halo, ivory, ring, star, tau } from '../forms';
import { pulse, ribbon, rise, spray, trail, unit, type Fx, type Path } from './flow';

function glacier(fx: Fx) {
  const crown = group(fx.root, [0, .038, .37]);
  const frost = ring(crown, [0, .038, 0], 1, .031, '#72efff');
  frost.rotation.x = Math.PI / 2;
  fx.add(t => { frost.scale.setScalar(1.86 * pulse(t, .376, .63, .888)); });
  const count = fx.low ? 9 : 15;
  for (let i = 0; i < count; i++) {
    const a = i * tau / count;
    const shard = group(crown, [Math.sin(a) * 1.76, 0, Math.cos(a) * 1.76]);
    const rear = (1 - Math.cos(a)) * .5;
    const h = .49 + 2.63 * rear + .41 * (i % 2);
    const w = .246 + .071 * (i % 2);
    const mineral = group(shard);
    gem(mineral, [0, h * .49, 0], [w, h * .49, w], i % 2 ? '#36a7fb' : '#6486ea', true);
    gem(mineral, [0, h * .58, .039], [w * .746, h * .46, w * .81], '#78ebff', true);
    gem(mineral, [-w * .21, h * .68, w * .235], [w * .347, h * .37, w * .385], '#ecffff', true);
    mineral.rotation.z = -.179 * Math.sin(a);
    const snow = star(shard, [0, h + .167, .036], .159, '#e3ffff', 4);
    fx.add(t => {
      const grow = pulse(t, .447 + .083 * (1 - rear), .603 + .041 * (1 - rear), .871 + .056 * rear);
      shard.scale.set(.52 + .48 * grow, grow, .52 + .48 * grow);
      shard.visible = grow > .01;
      snow.rotation.z = 5 * t + i;
      snow.scale.setScalar(.65 + .32 * Math.sin(38 * t + i));
    });
  }
}

export function winter(fx: Fx) {
  const { special, peak } = fx;
  if (special) glacier(fx);
  for (const hand of fx.hands) {
    const side = hand.side;
    const alpha = (t: number) => pulse(t, peak - .148, peak, peak + .223);
    trail(fx, hand, '#258cff', alpha, .19);
    if (special) {
      spray(fx, hand.path(new T.Vector3(), peak), peak, .934, [cyan, '#83bcff', '#e4ffff'], 8, true);
    } else {
      for (let i = -1; i <= 1; i++) {
        ribbon(fx, '#249dff', '#dbffff', i === 0 ? .133 : .086, alpha, (out, t, u) => {
          const k = rise(t, .27, .428), retreat = rise(t, .425, .676);
          const v = k * (u + .61 * (1 - u) * retreat);
          out.set(side * (-1.48 + 3.28 * v), .312 + (1.55 + .305 * side) * v + .155 * i + .14 * Math.sin(Math.PI * v),
            1.712 + .21 * Math.sin(Math.PI * v) + i * .043);
        });
      }
    }
  }
}

function flower(parent: T.Group) {
  const flower = group(parent);
  for (let i = 0; i < 5; i++) {
    const a = i * tau / 5;
    const petal = gem(flower, [.123 * Math.sin(a), .123 * Math.cos(a), 0],
      [.093, .151, .078], i % 2 ? '#ff6980' : '#ff9972', true);
    petal.rotation.z = -a;
  }
  gem(flower, [0, 0, .054], [.118, .118, .098], '#ffec74', true);
  return flower;
}

export function briar(fx: Fx) {
  const { special, peak } = fx;
  for (const hand of fx.hands) {
    if (!special && hand.side < 0) continue;
    const side = hand.side;
    const stem = new T.Vector3();
    const growth = (t: number) => rise(t, special ? .077 : .15, peak) * (1 - rise(t, peak + .066, peak + .312));
    const vine: Path = (out, t, u) => {
      const v = u * growth(t);
      hand.tip(out);
      // The first bend grows out of the curled fingers. The rest of the
      // vine keeps its broad arc as the wrist rolls through the release.
      hand.direction(stem).multiplyScalar(3.4 * v).add(out);
      if (special) {
        const angle = side * Math.PI / 2 + v * tau * .873 + 1.89 * (t - peak);
        const weight = rise(v, 0, .26);
        out.x += (2.28 * Math.sin(angle) - out.x) * weight;
        out.y += (.36 + 2.9 * (1 - v) + .23 * Math.sin(angle) - out.y) * weight;
        out.z += (1.56 * Math.cos(angle) - out.z) * weight;
      } else {
        out.x += .789 * Math.sin(v * 5.81) - 3.75 * v ** 2;
        const swing = .82 * Math.sin(v * tau) - .56 * v;
        out.y += swing * Math.min(1, (out.y - .23) / 1.27);
        out.z += .47 * Math.sin(v * 3.3) + .38 * v;
      }
      out.lerp(stem, 1 - rise(v, .028, .241));
    };
    ribbon(fx, '#29b754', '#e1ff67', .156, growth, vine);
    const count = fx.low ? 7 : 12;
    for (let i = 0; i < count; i++) {
      const f = (i + 1) / count;
      const bud = i === count - 1 || i % 5 === 3;
      const sprig = bud ? flower(fx.root) : group(fx.root);
      if (!bud) {
        gem(sprig, [0, .116, 0], [.101, .208, .068], i % 2 ? '#99e843' : '#3cc974', true);
        gem(sprig, [-.029, .093, .041], [.021, .16, .012], '#ddff6c', true);
      }
      fx.add(t => {
        const scale = rise(growth(t), f * .48, f * .48 + .49);
        vine(sprig.position, t, f);
        sprig.rotation.set(.33 * Math.sin(17 * f), .4 * Math.cos(t * 13 + i), i * 2.4 + t * 2.8);
        sprig.scale.setScalar(scale);
      });
    }
    spray(fx, hand.path(new T.Vector3(), peak), peak, .938, ['#ffb555', '#e9ff90', '#fa7288'], 9, true);
  }
}

export function flux(fx: Fx) {
  const { special, peak, hands } = fx;
  const a = new T.Vector3(), b = new T.Vector3();
  for (const hand of hands) {
    const color = hand.side > 0 ? '#ff383c' : '#2087ff';
    trail(fx, hand, color, t => pulse(t, .17, peak, peak + .196), .166);
    const light = halo(fx.root, [0, 0, 0], .618, color);
    fx.add(t => {
      hand.tip(light.position);
      light.material.opacity = .91 * pulse(t, .102, peak, peak + .231);
    });
    for (let i = 0; i < (special ? 2 : 1); i++) {
      const side = hand.side;
      ribbon(fx, color, i ? ivory : cyan, i ? .049 : .096, t => pulse(t, .083, peak, peak + .231),
        (out, t, u) => {
          hands[0].tip(a);
          hands[1].tip(b);
          out.copy(a).lerp(b, u);
          const envelope = Math.sin(u * Math.PI);
          const wave = Math.sin(u * 46 + t * 18) * .088 + .049 * Math.sin(u * 123 + t * 31);
          const dip = Math.max(0, (a.y + b.y) * .5 - 1.066);
          out.y += envelope * (side * (.23 + .247 * i + .079 * Math.sin(17 * t)) + wave - dip);
          out.z += envelope * (.54 + .19 * Math.cos(15 * t + 7 * u));
        });
    }
  }
  if (!special) return;
  const count = fx.low ? 8 : 16;
  for (let i = 0; i < count; i++) {
    const shard = group(fx.root);
    block(shard, [0, 0, 0], [.208, .124, .161], '#354365', .021);
    block(shard, [.061, 0, 0], [.073, .13, .166], i % 2 ? '#fb4841' : '#41bcff', .012);
    fx.add(t => {
      const f = unit(t, .073, peak + .26);
      const k = pulse(t, .11 + .016 * (i % 4), .55, .904);
      const theta = i * 2.4 + 9 * f, r = 1.004 + 1.35 * rise(t, .517, .739);
      shard.position.set(r * Math.cos(theta), 1.656 + .864 * Math.sin(theta) + .44 * Math.cos(i * 5), 1.36 * Math.sin(theta * 2));
      shard.scale.setScalar(k);
      shard.rotation.set(theta * 2, theta, -2 * theta);
    });
  }
}
