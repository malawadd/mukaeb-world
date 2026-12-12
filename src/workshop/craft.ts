import * as T from 'three';
import { marketStallStudy } from './marketStallStudy';
import { gold, ink, teal, trim, bronze } from './elements/hearth';
import { Studio, seed, tau, unlit } from './elements/studio';
import type { StudioKit } from './types';

const sine = (t: number) => Math.sin(tau * t);

function canopy(s: Studio) {
  const wood = s.paint(0xe4c092, 'wood');
  for (const side of [-1, 1]) {
    const x = side * 1.73;
    s.shadow([x, .01, 0], .42, .45);
    s.block([x, 1.59, 0], [.17, 3.18, .17], wood);
    s.block([x, .22, 0], [.42, .44, .42], teal, s.fixed, true);
    for (const y of [.44, 2.5, 3.14]) s.block([x, y, 0], [.29, .095, .29], gold);
    s.gem([x, 3.36, 0], [.18, .28, .18], trim);
  }
  s.block([0, 2.94, 0], [4, .14, .14], wood);
  const fabric = new T.PlaneGeometry(3.19, 2.58, 20, 22);
  const silk = s.paint(0xffffff, 'cloth');
  silk.side = T.DoubleSide;
  s.mesh(fabric, silk, [0, 1.62, .08], s.kit.root);
  const fringe = Array.from({ length: 19 }, (_, i) => {
    const x = (i - 9) * .166;
    return s.gem([x, .25, .12], [.06, .13, .058], i % 2 ? gold : 0xf0905a, s.kit.root);
  });
  const position = fabric.getAttribute('position');
  function sway(x: number, depth: number, t: number) {
    return depth * (.26 + .15 * sine(3 * t - depth + x * .45) + .09 * sine(x * 1.8 + t) + .29 * sine(t - depth * .5));
  }
  s.motion.push(t => {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), down = .5 - position.getY(i) / 2.58;
      position.setZ(i, sway(x, down, t));
    }
    position.needsUpdate = true;
    fabric.computeVertexNormals();
    for (const tassel of fringe) tassel.position.z = .08 + sway(tassel.position.x, 1, t);
  });
}

function gate(s: Studio) {
  const tile = s.paint(0xffffff, 'mosaic');
  const stone = s.paint(0xffeaca, 'sandstone');
  s.shadow([0, .008, -.12], 1.99, .92);
  for (const side of [-1, 1]) {
    const x = side * 1.43;
    s.block([x, 1.38, 0], [.69, 2.76, .78], stone);
    s.block([x, 1.35, 0], [.43, 1.69, .83], tile);
    for (const y of [.18, 2.38]) {
      s.block([x, y, 0], [.91, .3, .95], stone, s.fixed, true);
      s.block([x, y + .15, 0], [.94, .066, 1], gold);
    }
    s.gem([x, 3.13, 0], [.21, .36, .21], gold);
    for (let i = 0; i < 4; i++) {
      s.block([side * (1.02 - i * .24), 2.22 + .17 * i, 0], [.28, .5, .68], 0xf1b972);
    }
  }
  s.block([0, 2.81, 0], [3.5, .48, .84], tile);
  s.block([0, 3.1, 0], [3.83, .1, .94], trim);
  const badge = s.group([0, 2.84, .51], s.kit.root);
  for (let i = 0; i < 2; i++) s.block([0, 0, 0], [.68, .68, .11], gold, badge).rotation.z = i * tau / 8;
  s.block([0, 0, .05], [.51, .51, .12], ink, badge).rotation.z = tau / 8;
  s.gem([0, 0, .12], [.22, .22, .2], unlit(0x84ffde), badge);
  s.motion.push(t => { badge.rotation.z = t * tau; });
  for (let i = 0; i < 16; i++) {
    const bit = s.gem([0, 0, 0], [.036, .08, .036], unlit(i % 2 ? 0x70ffe9 : 0xffd98b), s.kit.root);
    s.motion.push(t => {
      const h = (t + seed(i)) % 1;
      bit.position.set(.85 * sine(i * .72 + t), 2.46 * h, .19 * sine(h * 2 + i));
      bit.scale.setScalar(.07 * Math.sin(Math.PI * h));
      bit.scale.y *= 2;
    });
  }
}

function lamps(s: Studio) {
  const metal = s.paint(0xffdbb3, 'copper');
  for (const side of [-1, 1]) {
    s.block([1.82 * side, 1.59, -.14], [.15, 3.18, .15], ink);
    s.block([1.82 * side, .18, -.14], [.41, .36, .41], metal);
    s.gem([1.82 * side, 3.29, -.14], [.17, .3, .17], gold);
    s.shadow([1.82 * side, .009, -.14], .38, .28);
  }
  s.block([0, 3.04, -.14], [4.05, .14, .17], gold);
  for (let i = -1; i <= 1; i++) {
    const size = i === 0 ? 1.08 : .74;
    const y = i === 0 ? -1.75 : -.91;
    const hook = s.group([i * 1.14, 3, -.14], s.kit.root);
    s.block([0, y / 2, 0], [.03, -y, .03], bronze, hook);
    const lamp = s.group([0, y, 0], hook);
    lamp.scale.setScalar(size);
    const glass = unlit([0x52f4d5, 0xffcd56, 0xff8050][i + 1]);
    s.drum([0, 0, 0], .38, .38, .93, 8, glass, lamp);
    for (const d of [-1, 1]) {
      s.drum([0, d * .47, 0], .46, .46, .095, 8, gold, lamp);
      s.drum([0, d * .61, 0], d === 1 ? .14 : .48, d === 1 ? .48 : .14, .24, 8, metal, lamp);
      s.gem([0, d * .75, 0], [.1, .21, .1], trim, lamp);
    }
    for (let j = 0; j < 8; j++) {
      const panel = s.group([0, 0, 0], lamp);
      panel.rotation.y = tau * j / 8;
      s.block([0, 0, .375], [.046, .96, .06], ink, panel);
      s.block([.137, 0, .335], [.117, .117, .047], gold, panel).rotation.z = tau / 8;
    }
    const light = new T.PointLight(glass.color, 1, 3.3);
    lamp.add(light);
    s.motion.push(t => {
      hook.rotation.z = .11 * sine(2 * t + .21 * i);
      hook.rotation.x = .17 * sine(t + .27 * i);
      light.intensity = 2.3 + .42 * sine(t * 5 + i * .27);
    });
  }
}

function cargo(s: Studio) {
  const timber = s.paint(0xffdfa9, 'wood');
  const slat = 0xdf9655;
  for (const [i, [x, y, z]] of [[-.83, 0, -.25], [.83, 0, -.25], [-.25, 1.48, -.34], [.4, 0, 1.05]].entries()) {
    const crate = s.group([x, y, z]);
    crate.rotation.y = [-.07, .12, -.28, -.19][i];
    if (i === 3) crate.scale.setScalar(.68);
    s.shadow([x, .008, z], i === 3 ? .74 : 1, .89);
    s.block([0, .74, 0], [1.42, 1.38, 1.33], timber, crate);
    for (const d of [-1, 1]) {
      const face = s.group([0, 0, 0], crate);
      face.rotation.y = d === 1 ? 0 : Math.PI;
      for (const r of [-1, 1]) {
        s.block([.643 * r, .74, .621], [.155, 1.46, .21], slat, face);
        s.block([0, .74 + .662 * r, .67], [1.45, .145, .126], slat, face);
        s.block([.44 * r, .74, 0], [.099, 1.49, 1.51], 0x433a38, face);
        s.block([.44 * r, .74, .762], [.154, .18, .047], gold, face);
      }
      s.block([0, .74, .68], [1.6, .165, .079], slat, face).rotation.z = .79;
    }
  }
  const relic = s.group([.4, 1.4, 1.05], s.kit.root);
  s.block([0, 0, 0], [.42, .42, .42], teal, relic, true);
  for (const axis of ['x', 'y', 'z'] as const) {
    const band = s.block([0, 0, 0], [.438, .438, .438], gold, relic);
    band.scale[axis] = .085;
  }
  s.motion.push(t => { relic.rotation.set(.42, tau * t, .51); relic.position.y = 1.61 + .14 * sine(2 * t); });
}

function pottery(s: Studio) {
  const clay = s.paint(0xffffff, 'terracotta');
  for (const [i, [x, z, size]] of [[-.95, -.45, 1.22], [.83, -.23, .91], [-.03, 1.01, .68]].entries()) {
    s.shadow([x, .01, z], size * .68, size * .67);
    const vase = s.group([x, 0, z], s.kit.root);
    vase.scale.setScalar(size);
    const body = i === 1 ? s.paint(0xffeec2, 'mosaic') : clay;
    s.drum([0, .07, 0], .42, .49, .14, 12, bronze, vase);
    s.drum([0, .57, 0], .69, .41, .9, 12, body, vase);
    s.drum([0, 1.19, 0], .73, .69, .34, 12, teal, vase);
    s.drum([0, 1.65, 0], .29, .73, .58, 12, body, vase);
    s.drum([0, 2.03, 0], .315, .29, .19, 12, clay, vase);
    for (const y of [1.03, 1.35, 2.15]) {
      const r = y > 2 ? .36 : .74;
      s.drum([0, y, 0], r, r, .058, 12, trim, vase);
    }
    s.drum([0, 2.185, 0], .263, .263, .01, 12, ink, vase);
    for (let j = 0; j < 12; j++) {
      const inset = s.group([0, 1.19, 0], vase);
      inset.rotation.y = (j + .5) * tau / 12;
      s.block([0, 0, .7], [.15, .15, .065], gold, inset).rotation.z = tau / 8;
    }
    for (const side of [-1, 1]) {
      s.mesh(new T.TorusGeometry(.29, .064, 5, 9), gold, [.57 * side, 1.74, 0], vase);
    }
    s.motion.push(t => { vase.rotation.y = tau * t * (i === 1 ? -1 : 1); });
  }
}

function kiln(s: Studio) {
  s.shadow([0, .012, 0], 1.77, 1.57);
  const brick = s.paint(0xfff5e3, 'brick');
  s.drum([0, 1, -.19], 1.29, 1.56, 2, 12, brick);
  s.drum([0, 2.23, -.19], .44, 1.31, .48, 12, brick);
  s.drum([0, 2.6, -.19], .42, .44, .38, 8, ink);
  s.drum([0, 2.8, -.19], .51, .51, .13, 8, bronze);
  s.drum([0, 1.96, -.19], 1.38, 1.38, .12, 12, teal);
  s.block([0, .63, 1.32], [1.59, 1.26, .39], ink, s.fixed, true);
  const heat = unlit(0xff8438);
  s.block([0, .6, 1.534], [1.41, 1.09, .04], heat, s.kit.root, true);
  for (const x of [-.54, -.27, 0, .27, .54]) s.block([x, .6, 1.58], [.08, 1.17, .07], 0x643338);
  for (const side of [-1, 1]) {
    s.block([side * .87, .63, 1.31], [.23, 1.26, .61], 0xf0af68);
    s.block([0, .63 + side * .57, 1.51], [1.78, .15, .23], bronze);
  }
  const glow = new T.PointLight(0xff7021, 1, 2.7);
  glow.position.set(0, .44, 1.84);
  s.kit.root.add(glow);
  s.motion.push(t => { glow.intensity = 2 + sine(7 * t); heat.color.setHSL(.065 + sine(4 * t) * .025, 1, .51); });
  for (let i = 0; i < 8; i++) {
    const puff = s.block([0, 0, 0], [.1, .1, .1], i % 2 ? 0xab8e88 : 0xc7a49c, s.kit.root, true);
    s.motion.push(t => {
      const f = (t + i / 8) % 1;
      puff.position.set(.9 * f * f + .12 * sine(2 * f), 2.79 + f * 1.18, -.19 + .11 * sine(f + i * .13));
      puff.scale.setScalar(.38 * Math.sin(f * Math.PI));
      puff.rotation.y = f * tau;
    });
  }
}

export function makeCraft(id: string, kit: StudioKit) {
  if (id.endsWith('-stall')) return marketStallStudy(id, kit);
  const s = new Studio(kit);
  const crafts: Record<string, (s: Studio) => void> = { arch: gate, awning: canopy, lantern: lamps, cargo, pottery, kiln };
  crafts[id](s);
  return s.finish();
}
