import * as T from 'three';
import { block, cyan, gem, gold, group, halo, ivory, ring, star, tau } from '../forms';
import { ease, pulse, ribbon, rise, spray, trail, unit, type Fx } from './flow';

export function hook(fx: Fx) {
  const beats = fx.special ? [.29, .39, .49, .63] : [.42];
  const warm = ['#ff863a', '#ffdc61', '#fffada'];
  const cool = ['#5ccaff', '#a3fcff', '#fffffa'];
  fx.hands.forEach((hand, i) => {
    const color = i ? '#ff6c2b' : '#31b7fc';
    if (i || fx.special) trail(fx, hand, color, t => pulse(t, fx.special ? .14 : .22, .42, fx.peak + .22), .33, .12);
  });
  beats.forEach((beat, i) => {
    const hand = fx.hands[fx.special ? i % 2 : 1];
    const center = hand.path(new T.Vector3(), beat);
    const finish = beat === fx.peak;
    center.z += .18;
    spray(fx, center, beat, finish ? 1.36 : .88, hand.side > 0 ? warm : cool, finish ? 15 : 8);
    const scale = finish ? 1.06 : .78;
    ribbon(fx, hand.side > 0 ? '#ff7522' : '#36abfc', ivory, .194 * scale,
      t => pulse(t, beat - .1, beat, beat + .136), (out, t, u) => {
        const a = (u - .7) * 3.96 + unit(t, beat - .086, beat + .15) * 2;
        const r = scale * (.76 + .125 * u);
        out.set(center.x + hand.side * r * Math.cos(a), center.y + .54 * r * Math.sin(a),
          center.z - .14 + r * Math.sin(a) * .7);
      });
  });
}

export function quake(fx: Fx) {
  const { peak, special } = fx;
  const arena = group(fx.root, [special ? 0 : 1.1, .045, special ? .54 : 1.34]);
  const radius = special ? 2.03 : 1.16;
  const begin = peak - .042;
  for (const hand of fx.hands) {
    if (!special && hand.side < 0) continue;
    trail(fx, hand, '#18dbc6', t => pulse(t, peak - .16, peak - .03, peak + .09), .24, .094);
  }
  const shock = ring(arena, [0, 0, 0], 1, .03, cyan);
  shock.rotation.x = Math.PI / 2;
  const ground = ring(arena, [0, .02, 0], 1, .018, '#fff369');
  ground.rotation.x = Math.PI / 2;
  shock.material.transparent = ground.material.transparent = true;
  shock.material.depthWrite = ground.material.depthWrite = false;
  fx.add(t => {
    const f = unit(t, begin, peak + .22);
    shock.scale.setScalar(.23 + ease(f) * radius);
    ground.scale.setScalar(.14 + ease(f) * radius * .83);
    shock.material.opacity = ground.material.opacity = pulse(t, begin, peak, peak + .23);
  });
  const count = fx.low ? 8 : special ? 16 : 11;
  for (let i = 0; i < count; i++) {
    const a = tau * i / count + .14, r = radius * (.66 + .21 * Math.sin(17 * i));
    const pivot = group(arena);
    pivot.rotation.y = a;
    const chip = block(pivot, [0, 0, 0], [.25, .21, .22], i % 2 ? '#a85c3b' : '#ec9842', .029);
    const flare = gem(pivot, [0, 0, 0], [1, 1, 1], i % 2 ? '#ffda67' : cyan, true);
    const crack = gem(pivot, [0, 0, 0], [1, 1, 1], i % 3 ? '#a34632' : '#fff2ad', true);
    const h = (special ? 1.32 : .75) * (.77 + .24 * Math.cos(i * 23));
    fx.add(t => {
      const delay = i % 3 * .011;
      const f = unit(t, begin + delay, peak + .24 + delay);
      const k = pulse(t, begin + delay, peak + .029, peak + .25);
      const d = r * (.61 + .74 * ease(f));
      pivot.visible = k > .003;
      chip.position.set(0, .11 + 4 * h * f * (1 - f), d);
      chip.scale.setScalar(k * (i % 3 ? .85 : 1.46));
      chip.rotation.set(a + 7 * f, i + f * 4, a - 6 * f);
      flare.position.set(0, .12 + d * .19, d * .88);
      flare.rotation.x = .38;
      flare.scale.set(.082 * k, h * .67 * k, .069 * k);
      crack.position.z = d * .57;
      crack.scale.set(.064 * k, .014, d * .53 * k);
    });
  }
  if (!special) return;
  const load = ring(arena, [0, .035, 0], 1, .028, '#36ffd3');
  load.rotation.x = Math.PI / 2;
  fx.add(t => { load.scale.setScalar(pulse(t, .097, .46, .63) * 1.37); });
}

export function palmPop(fx: Fx) {
  const { special, peak } = fx;
  const palette = ['#ffa338', '#fff385', '#ff6650', '#95ffff'];
  const taps = special ? [.2, .4, peak] : [peak];
  const points = taps.map((beat, i) => {
    const hand = fx.hands[special && i !== 1 ? 0 : 1];
    const center = hand.path(new T.Vector3(), beat);
    center.z += .18;
    const finish = beat === peak;
    const size = finish ? special ? 1.43 : 1.14 : .73;
    spray(fx, center, beat, size, palette, finish ? 15 : 7, true);
    const pop = ring(fx.root, [center.x, center.y, center.z], 1, .028, i % 2 ? cyan : '#ffde65');
    pop.material.transparent = true;
    pop.material.depthWrite = false;
    fx.add(t => {
      const f = unit(t, beat - .04, beat + .19);
      pop.scale.setScalar((.09 + .69 * ease(f)) * size);
      pop.material.opacity = pulse(t, beat - .04, beat, beat + .19);
    });
    return center;
  });
  if (!special) return;
  const meteor = group(fx.root);
  gem(meteor, [0, 0, 0], [.29, .31, .29], '#ff6d26', true);
  star(meteor, [0, 0, .26], .19, '#fffec0', 4);
  halo(meteor, [0, 0, 0], .72, gold).material.opacity = .7;
  const bounce = (out: T.Vector3, t: number) => {
    const i = t < .4 ? 0 : 1;
    const u = unit(t, taps[i], taps[i + 1]);
    out.copy(points[i]).lerp(points[i + 1], u);
    out.y -= (i ? 1.54 : 1.38) * 4 * u * (1 - u);
    out.z += .51 * Math.sin(Math.PI * u);
  };
  fx.add(t => {
    bounce(meteor.position, t);
    meteor.rotation.z = 17 * t;
    meteor.scale.setScalar(rise(t, .14, .2) * (1 - rise(t, .63, .718)));
  });
  ribbon(fx, '#ff6b29', '#fff387', .218, t => pulse(t, .196, .37, .735),
    (out, t, u) => bounce(out, t - .131 * (1 - u)));
}
