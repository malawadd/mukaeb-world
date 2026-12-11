import * as T from 'three';
import { cyan, disc, gem, gold, group, halo, ivory, ring, star, tau } from '../forms';
import { ease, pulse, ribbon, rise, spray, trail, unit, type Fx } from './flow';

export function festival(fx: Fx) {
  const { peak, special } = fx;
  const hand = fx.hands[1];
  const palette = ['#3fbbff', '#fff7ba', '#ffca32', '#73f9ff'];
  const focus = hand.path(new T.Vector3(), peak);
  focus.z += .29;
  const core = group(fx.root);
  const small = star(core, [0, 0, 0], .52, '#ffa227');
  star(core, [0, 0, .087], .425, '#fff379');
  star(core, [0, 0, .168], .223, '#fffef1');
  const shine = halo(core, [0, 0, -.09], 1.05, '#479bff');
  const orbit = ring(core, [0, 0, 0], .702, .027, cyan);
  const equator = ring(core, [0, 0, 0], .78, .015, gold, tau * .69);
  fx.add(t => {
    const charge = special ? pulse(t, .105, .593, .7) : pulse(t, .17, .28, .357) * .58;
    const release = pulse(t, peak - .055, peak, peak + .2);
    const f = rise(t, peak - .037, peak + .091);
    hand.tip(core.position).lerp(focus, f);
    core.position.z += .11 + .57 * rise(t, peak, peak + .194);
    core.scale.setScalar((special ? 1 : .68) * (charge * .76 + release * (special ? .72 : 1)));
    core.rotation.z = t * 2.2;
    small.rotation.z = .2 * Math.sin(t * 21);
    shine.material.opacity = .52 + .33 * release;
    orbit.rotation.set(1.18, .51, 7 * t);
    equator.rotation.set(-.8, .66, -10 * t);
  });
  spray(fx, focus, peak, special ? 1.98 : 1.11, palette, special ? 21 : 10, true);
  if (!special) {
    spray(fx, hand.path(new T.Vector3(), .28), .28, .86, palette, 9, true);
    return;
  }
  const count = fx.low ? 7 : 14;
  for (let i = 0; i < count; i++) {
    const satellite = star(fx.root, [0, 0, 0], .094 + .035 * (i % 2), palette[i % 4], i % 3 ? 4 : 5);
    fx.add(t => {
      const a = i * tau / count + t * 11;
      const u = unit(t, .08 + .041 * (i % 6), .585 + .014 * (i % 3));
      const r = 1.97 * (1 - u) + .13;
      hand.tip(satellite.position);
      satellite.position.x += Math.cos(a) * r;
      satellite.position.y += Math.sin(a) * r * .72;
      satellite.position.z += .31 + Math.sin(a * 2) * r * .47;
      satellite.scale.setScalar(Math.sin(u * Math.PI));
      satellite.rotation.z = a;
    });
  }
  for (let i = 0; i < 3; i++) {
    ribbon(fx, i === 1 ? '#ffaf25' : '#298fff', i === 1 ? '#fff4a4' : cyan, .136,
      t => pulse(t, .515, .646, .875), (out, t, u) => {
        const f = ease(unit(t, .573, .827));
        const a = i * tau / 3 + 4.2 * u + 8 * t;
        const r = (.29 + 1.65 * f) * (.53 + .46 * u);
        out.set(focus.x + Math.sin(a) * r, focus.y + Math.cos(a) * r * .79,
          focus.z + .51 * Math.cos(a * 2) + .39 * f);
      });
  }
}

function eclipse(fx: Fx) {
  const crest = group(fx.root, [0, 3.17, -.14]);
  const aura = halo(crest, [0, 0, -.12], 1.33, '#f79428');
  const corona = group(crest);
  disc(crest, [0, 0, 0], .617, .078, '#ff9428', 40, true);
  disc(crest, [0, 0, .064], .571, .064, '#fff8ad', 40, true);
  const moon = disc(crest, [0, 0, .14], .519, .048, '#321f59', 40, true);
  const rim = ring(crest, [0, 0, .159], .52, .019, '#9357e5');
  const disk = ring(crest, [0, 0, .042], .747, .012, gold);
  for (let i = 0; i < 20; i++) {
    const a = tau * i / 20;
    const r = i % 2 ? .762 : .81;
    const mark = gem(corona, [Math.sin(a) * r, Math.cos(a) * r, .04],
      [.048, i % 2 ? .083 : .185, .045], i % 2 ? ivory : gold, true);
    mark.rotation.z = -a;
  }
  fx.add(t => {
    const k = pulse(t, .187, .593, .921);
    const release = pulse(t, .566, .642, .84);
    aura.material.opacity = .39 + .43 * release;
    crest.scale.setScalar(.84 * k + .086 * release);
    crest.position.y = 2.63 + .481 * rise(t, .18, .53);
    moon.position.x = rim.position.x = -.48 + .46 * rise(t, .194, .602) + .26 * rise(t, .648, .86);
    disk.scale.setScalar(1 + .51 * release);
    corona.rotation.z = t * 2.72;
  });
  spray(fx, new T.Vector3(0, 3.05, -.17), .643, 1.22, ['#ffbb32', '#ef93fe', ivory], 12, true);
}

export function solar(fx: Fx) {
  const { special, peak } = fx;
  if (special) eclipse(fx);
  for (const hand of fx.hands) {
    const side = hand.side;
    trail(fx, hand, side > 0 ? '#fc6829' : '#ffae28', t => pulse(t, .12, peak, peak + .215), .19);
    const path = (out: T.Vector3, t: number, u: number) => {
      const start = special ? .22 : .11;
      const sweep = rise(t, start, peak + .28);
      const theta = (side < 0 ? Math.PI : 0) + 5.68 * sweep + 2.4 * u;
      const r = (special ? 2.26 : 1.96) * (.7 + .27 * u);
      out.set(Math.cos(theta) * r, 1.75 + Math.sin(theta) * r * .79, .23 + .45 * Math.cos(2 * theta));
    };
    ribbon(fx, special && side < 0 ? '#ae5afc' : '#ff8525', '#fff69c', special ? .239 : .175,
      t => pulse(t, .089, peak, peak + .26), path);
    const spark = star(fx.root, [0, 0, 0], .23, '#fff7af', 8);
    fx.add(t => {
      path(spark.position, t, 1);
      spark.rotation.z = t * 9;
      spark.scale.setScalar(pulse(t, .098, peak, peak + .24));
    });
  }
}
