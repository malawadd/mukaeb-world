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
    case 'wall':
      box(group, [2.22, 1.99, .46], [0, .995, .16], '#a0876b');
      for (let index = 0; index < 4; index++) {
        box(group, [2.25, .038, .48], [0, .32 + .43 * index, .158], '#735a48');
      }
      break;
    case 'receiver': {
      box(group, [.73, .19, .76], [0, .095, 0], '#8a6652');
      box(group, [.44, .75, .42], [0, .5, 0], '#3c7777');
      box(group, [.24, .24, .07], [0, .69, -.244], '#e1ab64').rotation.z = .785;
      break;
    }
    case 'pot':
      cylinder(group, .33, .52, [0, .26, 0], '#b56f4a', 8);
      cylinder(group, .38, .125, [0, .555, 0], '#db9966', 8);
      cylinder(group, .24, .025, [0, .626, 0], '#674535', 8);
      break;
    case 'crate':
      box(group, [.83, .78, .83], [0, .39, 0], '#a5764a');
      for (const x of [-.33, .33]) box(group, [.11, .8, .08], [x, .39, -.425], '#be935b');
      box(group, [.09, .98, .08], [0, .39, -.43], '#c09866').rotation.z = .78;
      break;
    case 'barrier':
      for (let index = 0; index < 3; index++) {
        box(group, [1.15 - .1 * index, .28, .54], [0, .14 + index * .28, 0], index % 2 ? '#997760' : '#bb9876').rotation.y = index * .1;
      }
      break;
    case 'gate':
    case 'portal':
      for (const x of [-.86, .86]) {
        box(group, [.28, 1.65, .42], [x, .825, 0], '#987253');
        box(group, [.32, .15, .47], [x, 1.64, 0], '#bd9b6e');
      }
      box(group, [1.78, .21, .42], [0, 1.72, 0], '#ba966a');
      if (kind === 'gate') box(group, [1.33, 1.4, .16], [0, .7, .05], '#4e5353');
      break;
    case 'water':
      box(group, [1.94, .037, 1.84], [0, .024, 0], '#437677');
      break;
    case 'chime':
      box(group, [.58, .09, .42], [0, .045, 0], '#896343');
      box(group, [.095, 1.28, .095], [-.28, .64, 0], '#90633e');
      box(group, [.6, .09, .095], [0, 1.26, 0], '#b98c58');
      box(group, [.23, .42, .22], [.08, .93, 0], '#5f8c85');
      break;
  }
  return group;
}
