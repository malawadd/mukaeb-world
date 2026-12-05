import { Group } from 'three';
import { box, cylinder } from '../../character/rig/geometry';
import type { PropKind } from '../encounterModel';

export function buildProp(kind: PropKind) {
  const group = new Group();
  group.name = kind;
  switch (kind) {
    case 'lantern':
      box(group, [.47, .12, .47], [0, .06, 0], '#306b66');
      box(group, [.31, .43, .31], [0, .35, 0], '#ffc171');
      box(group, [.42, .12, .42], [0, .64, 0], '#316862');
      for (const x of [-.17, .17]) for (const z of [-.17, .17]) {
        box(group, [.055, .51, .055], [x, .36, z], '#a66c46');
      }
      box(group, [.23, .14, .09], [0, .75, 0], '#315954');
      break;
    case 'ledge':
      box(group, [1.65, .25, 1.19], [0, .125, 0], '#9d704e');
      box(group, [1.39, .25, .98], [.09, .355, -.03], '#bc8b60');
      box(group, [.47, .14, .61], [-.63, .19, .04], '#d2a97a');
      break;
    case 'scree':
      box(group, [1.27, .24, .87], [0, .12, 0], '#ac7959').rotation.y = -.15;
      box(group, [.87, .32, .67], [.18, .35, -.05], '#c09666').rotation.y = .29;
      box(group, [.48, .16, .39], [.23, .56, -.14], '#ddb68b').rotation.y = .29;
      break;
    case 'scrub':
      for (let i = 0; i < 7; i++) {
        const angle = i * 2.399;
        const stem = cylinder(group, .045, .34 + (i % 3) * .10,
          [Math.cos(angle) * .17, .17, Math.sin(angle) * .16], i % 2 ? '#76804e' : '#9ba760', 4);
        stem.rotation.set(Math.cos(angle) * .64, .3, Math.sin(angle) * .61);
      }
      break;
    case 'salt':
      for (let i = 0; i < 5; i++) {
        box(group, [.18, .045 + i * .011, .16], [Math.cos(i * 2.4) * .31, .04, Math.sin(i * 2.4) * .22],
          i % 2 ? '#dbc4a0' : '#fce2b8').rotation.y = i;
      }
      break;
    case 'nectar':
      cylinder(group, .033, .57, [0, .285, 0], '#68865b', 5);
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * .4;
        box(group, [.15, .058, .11], [Math.sin(angle) * .10, .578, Math.cos(angle) * .10], '#c187a3').rotation.y = angle;
      }
      cylinder(group, .063, .055, [0, .605, 0], '#e9b667', 5);
      break;
  }
  return group;
}
