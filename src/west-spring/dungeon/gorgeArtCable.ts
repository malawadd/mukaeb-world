import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { arrow, diamond, fitted, gorgeColors as p, gorgeGroup, laid } from './gorgeArtKit';
import { gorgeRigBand, gorgeRigLimit, gorgeRigLoaded, gorgeRigPoint } from './gorgeFreightRig';
import { gorgeFacing, gorgeLayout as at } from './gorgeLayout';
import type { GorgeState } from './gorgeState';
import { gorgeCatchHeadwind } from './gorgeWind';

export const cableHeading = gorgeFacing(at.cargoDock, at.cargoArrival);
const cableHeight = 3.25;

function tower(id: string, position: Position, receiving: boolean): PropGroup {
  const trim = receiving ? p.jade : p.amber;
  const parts: CubeArt[] = [craft(0, 0, 0, 4.3, .12, 3.45, p.shale, 'brick', 'dressed'),
    craft(0, 3.55, 0, 4.78, .22, .44, p.timber, 'timber', 'dressed'),
    craft(0, 3.76, 0, 3.96, .17, .46, trim, 'tile', 'dressed'),
    craft(0, 2.93, 0, 1.07, .31, .43, p.brass, 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    const x = side * 1.91;
    parts.push(craft(x, 0, 0, .62, .22, .86, p.shadow, 'stone', 'dressed'),
      craft(x, .08, .01, .69, .09, .91, receiving ? p.jade : p.blue, 'tile', 'dressed'),
      craft(x, .22, 0, .24, 3.47, .34, p.timber, 'timber', 'dressed'),
      craft(x, 2.68, -.02, .42, .19, .49, trim, 'tile', 'dressed'),
      beam({ x, y: 2.86, z: 0 }, { x: side * .92, y: 3.63, z: 0 }, .17, .17, p.reed, 'timber'),
      craft(x, 3.8, .07, .13, 1.21, .15, p.timber, 'timber'),
      craft(x - side * .34, 4.13, .08, .65, .72, .09, trim, 'cloth', 'dressed'),
      craft(x - side * .34, 4.22, .139, .54, .12, .035, p.linen, 'cloth'));
  }
  return gorgeGroup(`cable-${id}-tower`, { ...position, y: position.y + 2.4 }, fitted(position, parts, cableHeading));
}

function cableSpan() {
  const parts: CubeArt[] = [];
  for (let section = 0; section < 16; section++) {
    const a = gorgeRigPoint(section / 16), b = gorgeRigPoint((section + 1) / 16);
    const gold = gorgeRigBand(section / 16) !== 'Cable span';
    for (const offset of [-.18, .18]) parts.push(beam({ ...a, y: a.y + cableHeight, z: a.z + offset },
      { ...b, y: b.y + cableHeight, z: b.z + offset }, .10, .085, gold ? p.brass : p.shadow, 'timber'));
    if (section > 0 && section % 2 === 0) parts.push(craft(a.x, a.y + cableHeight - .22, a.z, .29, .34, .50,
      gold ? p.amber : p.reed, gold ? 'lamp' : 'tile', 'dressed', cableHeading));
  }
  return gorgeGroup('cargo-cable-span', { ...gorgeRigPoint(.5), y: gorgeRigPoint(.5).y + cableHeight }, parts);
}

function brakeConsole(): PropGroup {
  const position = at.cargoBrake;
  const parts = [craft(0, 0, 0, 1.87, .19, 1.19, p.shadow, 'stone', 'dressed'),
    craft(0, .16, -.18, 1.33, .83, .69, p.timber, 'timber', 'dressed'),
    craft(0, .83, -.24, 1.51, .14, .70, p.brass, 'tile', 'dressed'),
    craft(.35, 1.36, -.59, .15, 2.94, .15, p.timber, 'timber', 'dressed'),
    craft(.36, 3.94, -.58, .41, .44, .39, p.amber, 'lamp', 'dressed'),
    craft(.72, 3.18, -.59, .71, .60, .09, p.saffron, 'cloth', 'dressed')];
  return gorgeGroup('cargo-brake-console', { ...position, y: position.y + 1.6 }, fitted(position, parts));
}

export function gorgeCableStructures() {
  const pad = at.catchApproach;
  const marks = [...diamond(pad, 1.8, p.saffron, .17), ...arrow(pad, 1.39, p.linen, -1.33)];
  for (let row = -3; row <= 3; row++) for (let col = -3; col <= 3; col++) {
    const edge = Math.abs(row) + Math.abs(col);
    if (edge < 4) marks.push(craft(pad.x + col * .38, pad.y - .055, pad.z + row * .38,
      .36, .05, .36, edge === 3 ? p.blue : (row + col) % 2 ? p.brass : p.amber, 'tile', 'dressed'));
  }
  for (const z of [-1.6, 1.6]) marks.push(laid({ x: pad.x - 1.64, z: pad.z + z }, { x: pad.x + 1.64, z: pad.z + z },
    pad.y + .02, .16, p.reed));
  for (let i = 1; i < 7; i++) {
    const x = pad.x + (at.cargoDock.x - pad.x) * i / 7, z = pad.z + (at.cargoDock.z - pad.z) * i / 7;
    marks.push(...diamond({ x, y: pad.y, z }, .23, i % 2 ? p.amber : p.linen));
  }
  marks.push(laid({ x: pad.x + .9, z: pad.z - 2.7 }, { x: pad.x + .9, z: pad.z - .9 }, pad.y, .13, p.saffron));
  return [tower('sender', at.cargoDock, false), tower('receiver', at.cargoArrival, true), cableSpan(), brakeConsole(),
    gorgeGroup('catch-landing-and-cradle-lane', pad, marks, true)];
}

export function gorgeCableEffects(state: GorgeState, reduced: boolean) {
  const { rig } = state;
  const atCart = gorgeRigPoint(rig.progress), sway = reduced || rig.mode !== 'haul' ? 0 : Math.sin(state.tick * .16) * .065;
  const loaded = gorgeRigLoaded(state);
  const lamp = rig.mode === 'rewind' || rig.mode === 'haul' && rig.speed > gorgeRigLimit(state) ? p.peril
    : rig.mode === 'return' ? p.jade : rig.brake ? p.ice : p.amber;
  const cart: CubeArt[] = [craft(0, .05, 0, 2.04, .18, 1.78, p.timber, 'timber', 'dressed'),
    craft(0, .23, 0, 1.87, .07, 1.52, p.reed, 'timber', 'dressed'),
    craft(0, cableHeight - .24, 0, .65, .36, .58, p.brass, 'tile', 'dressed'),
    craft(0, .40, -.90, .32, .24, .12, lamp, 'lamp', 'dressed')];
  for (const x of [-.9, .9]) {
    cart.push(craft(x, .22, 0, .15, .64, 1.65, p.teal, 'tile', 'dressed'),
      beam({ x: x + sway, y: .79, z: -.47 }, { x: x * .23, y: cableHeight - .19, z: -.07 }, .078, .095, p.reed),
      beam({ x: x + sway, y: .79, z: .47 }, { x: x * .23, y: cableHeight - .19, z: .07 }, .078, .095, p.reed));
  }
  const wheelAngle = rig.progress * 36;
  const parts: CubeArt[] = [craft(0, .99, -.08, .19, .19, .30, p.brass, 'tile', 'dressed')];
  for (const angle of [wheelAngle, wheelAngle + Math.PI * .5]) {
    const x = Math.cos(angle) * .39, y = Math.sin(angle) * .39;
    parts.push(beam({ x, y: 1.13 + y, z: .12 }, { x: -x, y: 1.13 - y, z: .12 }, .12, .10, p.reed, 'timber'));
  }
  parts.push(craft(.35, 4.11, -.56, .47, .15, .45, lamp, 'lamp', 'dressed'));
  const flags = state.phase === 'return' ? approachFlags(state) : [];
  return [gorgeGroup('moving-cargo-cradle', atCart, fitted(atCart, cart, cableHeading)),
    gorgeGroup('cargo-wheel-motion', at.cargoBrake, fitted(at.cargoBrake, parts)), arrivalSling(state), catchHeadwindStream(state, reduced), ...flags,
    ...(loaded && rig.mode === 'dock' ? [gorgeGroup('loaded-cable-cue', at.cargoDock,
      diamond(at.cargoDock, 1.55, p.amber, .18), true)] : [])];
}

function catchHeadwindStream(state: GorgeState, reduced: boolean) {
  const strands: CubeArt[] = [];
  for (let i = 0; i < 7; i++) {
    const travel = reduced ? i / 7 : (i / 7 + state.tick / 210) % 1;
    const head = { x: -5.2 + (i % 3) * .70, y: 17 + travel * 20, z: -13.5 - travel * 18 };
    const strength = gorgeCatchHeadwind(head);
    if (strength <= .2) continue;
    const end = { ...head, y: head.y + .52, z: head.z - strength * .65 };
    strands.push({ ...beam(head, end, .085, .064, p.linen, 'lamp'), alpha: .34 + strength * .055 });
  }
  return gorgeGroup('catch-lee-headwind', { x: -5.2, y: 25, z: -24 }, strands);
}

function arrivalSling(state: GorgeState) {
  const open = state.net === 'open', anchors = [-.96, -.32, .32, .96];
  const mesh = anchors.flatMap(x => [beam({ x, y: 1.1, z: .6 }, { x: x + .12, y: open ? .23 : 1.02, z: open ? -.64 : .44 },
    .043, .06, open ? p.linen : p.reed, 'cloth')]);
  for (let i = 0; i < (open ? 4 : 2); i++) {
    const z = open ? .57 - i * .39 : .58 - i * .11;
    const y = open ? 1.06 - i * .27 : 1.04 - i * .06;
    mesh.push(beam({ x: -1.20, y, z }, { x: 1.20, y, z }, .05, .075, open ? p.jade : p.reed, 'cloth'));
  }
  const anchor = { ...at.cargoArrival, x: at.cargoArrival.x + .82, z: at.cargoArrival.z + .28 };
  return gorgeGroup('cable-receiver-sling', anchor, fitted(anchor, mesh, cableHeading));
}

function approachFlags(state: GorgeState) {
  const { x, y, z } = at.shelves.notch;
  return [-1, 1].map(side => {
    const anchor = { x: x + side * 2.7, y, z: z + 5.1 }, tint = side < 0 ? p.amber : p.ice;
    const active = (side < 0) === (state.returnLine === 'catch');
    return gorgeGroup(`return-flag-${side}`, anchor, fitted(anchor, [craft(0, 0, 0, .13, active ? 3.20 : 2.24, .16, p.timber, 'timber'),
      craft(-side * .40, active ? 2.35 : 1.45, 0, .82, .67, .07, active ? tint : p.linen, 'cloth', 'dressed'),
      craft(0, active ? 3.15 : 2.20, 0, .29, .23, .28, active ? tint : p.shadow, 'lamp', 'dressed')]));
  });
}
