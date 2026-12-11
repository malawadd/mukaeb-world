import * as T from 'three';
import { Studio, unlit } from '../../workshop/elements/studio';
import { group, halo, ring, star } from '../../workshop/hands/forms';
import type { BossId } from '../catalog';
import type { GameState } from './model';
import { ready } from './trial';

function build(root: T.Group, id: BossId, low: boolean, s: GameState) {
  const kit = new Studio({ root, low, texture: () => { throw new Error('Unpainted court stone'); } });
  const trim = 0xf5b762;
  for (const [index, r] of s.ruins.entries()) {
    const floor = kit.group([r.x, 0, r.z]);
    floor.scale.setScalar(r.size);
    floor.rotation.y = r.yaw;
    kit.shadow([r.x + .1, .017, r.z + .08], r.size * 2.47, r.size * 2.16);
    kit.drum([0, .1, 0], .95, 1.04, .21, 8, 0x27374e, floor);
    kit.drum([0, .25, 0], .91, .9, .087, 8, trim, floor);
    if (id === 'gloves') {
      for (let i = -1; i <= 1; i++) {
        const h = i ? 1.05 : 1.92;
        kit.drum([i * .55, .27 + h / 2, 0], .25, .31, h, 6, 0x5095aa, floor);
        kit.drum([i * .55, .28 + h, 0], .31, .27, .18, 6, trim, floor);
        kit.drum([i * .55, .387 + h, 0], .165, .165, .03, 6, 0x284552, floor);
      }
    } else if (id === 'gauntlets') {
      for (let i = 0; i < 3; i++) {
        kit.block([0, .48 + .38 * i, 0], [1.42, .32, 1.4], i === 1 ? 0x84463b : 0x553544, floor, true);
        kit.block([0, .638 + .38 * i, 0], [1.29, .08, 1.29], unlit(0xff803f), floor);
      }
    } else if (id === 'cannon') {
      kit.drum([0, .65, 0], .55, .76, .82, 8, 0x343568, floor);
      const orb = kit.group([0, 1.62, 0], floor);
      kit.gem([0, 0, 0], [.61, .74, .61], unlit(0x90d5ff), orb);
      kit.mesh(new T.TorusGeometry(.76, .06, 5, 12), trim, [0, 0, 0], orb).rotation.x = 1.05;
      kit.mesh(new T.TorusGeometry(.79, .06, 5, 12), trim, [0, 0, 0], orb).rotation.y = .5;
    } else if (id === 'frost') {
      for (let i = -1; i <= 1; i++) {
        kit.gem([i * .43, .85, 0], [.41, i ? .79 : 1.34, .51],
          i ? 0x5aa1df : 0xa9f9ff, floor).rotation.z = -i * .4;
      }
    } else if (id === 'bloom') {
      kit.drum([0, .62, 0], .92, .73, .69, 7, 0x685039, floor);
      for (let i = 0; i < 9; i++) {
        const a = 2.4 * i;
        const leaf = kit.gem([.47 * Math.sin(a), 1.13, .47 * Math.cos(a)], [.31, .8, .27],
          i % 2 ? 0x91c34a : 0x44835d, floor);
        leaf.rotation.set(.55, a, .52);
      }
      kit.gem([0, 1.76, 0], [.39, .51, .39], 0xe8687d, floor);
    } else if (id === 'sun') {
      kit.drum([0, 1.34, 0], .43, .81, 2.17, 4, 0xe9a25c, floor);
      kit.drum([0, 2.41, 0], .48, .54, .2, 4, 0x925241, floor);
      kit.drum([0, 2.8, 0], .03, .51, .67, 4, trim, floor);
    } else {
      for (const side of [-1, 1]) {
        kit.block([side * .39, .86, 0], [.53, 1.25, .85], 0x302f52, floor, true);
        kit.block([side * .39, 1.55, 0], [.6, .36, .89], unlit((index + side + 1) % 4 < 2 ? 0x36dbed : 0xfb4998), floor, true);
      }
    }
  }
  kit.finish();
}

export function makeRuins(parent: T.Group, id: BossId, low: boolean) {
  let root: T.Group | undefined;
  const door = group(parent);
  const nimbus = halo(door, [0, .83, 0], 1.25, '#f2b86e');
  const plate = ring(door, [0, .74, 0], .52, .052, '#c4804b');
  const sigil = star(door, [0, .74, 0], .31, '#ffc37e', 4);
  return (s: GameState) => {
    if (s.mode === 'trial' && !root) {
      root = group(parent);
      build(root, id, low, s);
    }
    if (root) root.visible = s.mode === 'trial';
    door.visible = s.mode === 'trial' && !ready(s);
    plate.rotation.z = s.time;
    sigil.rotation.z = s.time * .44;
    nimbus.material.opacity = .29 + .11 * Math.sin(s.time * 2);
  };
}
