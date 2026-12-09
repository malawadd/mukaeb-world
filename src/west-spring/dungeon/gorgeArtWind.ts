import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { arrow, diamond, fitted, gorgeColors as p, gorgeGroup } from './gorgeArtKit';
import { gorgeFacing, gorgeLayout as layout } from './gorgeLayout';
import type { GorgeState } from './gorgeState';
import { gorgeWind } from './gorgeWind';

const s = layout.shelves;
const windsocks = [
  { at: { ...s.yard, x: -3.3, z: s.yard.z - 5.79 }, to: s.practice, tint: p.ice },
  { at: { ...s.practice, x: 4.5, z: s.practice.z - 3.91 }, to: s.watch, tint: p.ice },
  { at: { ...s.watch, x: -6.8, z: s.watch.z - 1.76 }, to: s.windward, tint: p.jade },
  { at: { ...s.watch, x: 6.8, z: s.watch.z - 1.76 }, to: s.saddle, tint: p.saffron },
  { at: { ...s.windward, x: s.windward.x + 5.75, z: s.windward.z - 3.99 }, to: s.notch, tint: p.jade },
  { at: { ...s.saddle, x: s.saddle.x - 5.70, z: s.saddle.z - 3.57 }, to: s.notch, tint: p.saffron },
  { at: { ...s.notch, x: s.notch.x + 5.65, z: s.notch.z + 2.26 }, to: s.depot, tint: p.linen },
];

function windsock(index: number, state: GorgeState, reduced: boolean) {
  const { at, to, tint } = windsocks[index], wind = gorgeWind(state, { ...at, y: at.y + 2.0 });
  const high = 3.62, opening = .45 + Math.min(.36, wind.lift * .052);
  const drift = reduced ? 0 : Math.sin(state.tick * .129 + index * .9);
  const yaw = gorgeFacing(at, to) + wind.drift * .13;
  const boxes: CubeArt[] = [craft(0, -.02, 0, .57, .18, .59, p.shadow, 'stone', 'dressed'),
    craft(0, .16, 0, .16, high, .17, p.timber, 'timber', 'dressed'),
    craft(0, high + .12, 0, .32, .20, .29, p.brass, 'tile', 'dressed'),
    craft(0, high - .19, .169, .68, .16, .30, p.linen, 'cloth', 'dressed')];
  for (let i = 0; i < 5; i++) {
    const z = .43 + i * .36, width = opening * (1 - i * .126);
    const wave = drift * (1 + i) * .034, swell = high - .23 + i * (wind.lift > 1.1 ? .096 : -.12);
    boxes.push({ ...craft(wave, swell, z, width, .109 + (4 - i) * .035, .43,
      i % 2 === 0 ? tint : p.linen, 'cloth', 'dressed'), riseZ: wind.lift > 1.1 ? .073 + wave * .1 : -.11 });
  }
  return gorgeGroup(`windsock-${index}`, { ...at, y: at.y + 1.99 }, fitted(at, boxes, yaw));
}

const routes = [
  { from: s.yard, to: s.watch, tint: p.ice },
  { from: s.watch, to: s.windward, tint: p.jade },
  { from: s.watch, to: s.saddle, tint: p.amber },
  { from: s.windward, to: s.notch, tint: p.jade },
  { from: s.saddle, to: s.notch, tint: p.amber },
  { from: s.recovery, to: s.windward, tint: p.linen },
];

function ribbons(state: GorgeState, reduced: boolean): PropGroup[] {
  return routes.flatMap(({ from, to, tint }, index) => {
    if (index > 2 && state.phase === 'survey') return [];
    const dx = to.x - from.x, dz = to.z - from.z, course = Math.atan2(dx, dz);
    const boxes: CubeArt[] = [];
    for (let i = 0; i < 6; i++) {
      const motion = reduced ? .43 : (state.tick * .0061 + i * .13 + index * .23) % 1;
      const t = .18 + (i + motion) / 6 * .73;
      const x = from.x + dx * t, z = from.z + dz * t, y = from.y + (to.y - from.y) * t + 2.17;
      const wind = gorgeWind(state, { x, y, z });
      if (wind.lift <= .26 || Math.abs(x) > layout.bounds.x - .5) continue;
      const direction = course + wind.drift * .116, sides = reduced ? [-1] : [-1, 1];
      for (const sign of sides) {
        const offset = sign * (index === 0 ? 2.02 : 4.18);
        const a = { x: x + Math.cos(course) * offset, z: z - Math.sin(course) * offset, y: y + sign * .38 };
        const b = { x: a.x + Math.sin(direction) * 2.21, z: a.z + Math.cos(direction) * 2.21, y: a.y + .17 + wind.lift * .09 };
        boxes.push({ ...beam(a, b, .11, .061, tint, 'lamp'), alpha: .39 + Math.min(.25, wind.lift * .055) },
          ...arrow(b, .65, tint, direction, .119).map(part => ({ ...part, alpha: .77 })));
      }
    }
    return [gorgeGroup(`lift-ribbon-${index}`, { x: (from.x + to.x) * .5, y: (from.y + to.y) * .5 + 3,
      z: (from.z + to.z) * .5 }, boxes)];
  });
}

function baffleRig(state: GorgeState) {
  const at = layout.baffle, safe = state.baffle === 'windward', tint = safe ? p.ice : p.saffron;
  const direction = safe ? -.79 : .79;
  const panels = [craft(0, 0, 0, 2.36, .24, 1.55, p.shadow, 'stone', 'dressed'),
    craft(0, .26, 0, .42, 1.40, .51, p.reed, 'timber', 'dressed'),
    craft(0, 1.64, .13, 3.09, .17, .27, p.timber, 'timber', 'dressed'),
    craft(0, .81, .13, 2.91, .15, .26, p.timber, 'timber', 'dressed')];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .383;
    panels.push({ ...craft(x, 1.01, .18, .35, .65, .13, i % 2 ? p.linen : tint, 'cloth', 'dressed'), riseZ: .23 },
      craft(x, 1.59 - i % 2 * .13, .29, .25, .10, .075, shade(tint, .83 + i * .05), 'cloth', 'dressed'));
  }
  return gorgeGroup('steerable-baffle', { ...at, y: at.y + .92 }, fitted(at, panels, direction));
}

function surveyFlags(state: GorgeState, reduced: boolean) {
  const { flag } = layout, at = { x: flag.x + .82, z: flag.z - 1.28, y: flag.y };
  const tint = state.surveyed ? state.air === 'crosswind' ? p.amber : p.jade : p.saffron;
  const boxes = [craft(0, 0, 0, .57, .19, .62, p.shadow, 'stone', 'dressed'),
    craft(0, .18, 0, .149, 3.92, .12, p.timber, 'timber', 'dressed'),
    craft(0, 4.11, 0, .245, .21, .253, p.brass, 'tile', 'dressed')];
  for (let i = 0; i < 7; i++) {
    const flex = reduced ? 0 : Math.sin(state.tick * .162 - i * .49) * (.065 + i * .019);
    const color = i % 3 ? tint : p.linen;
    boxes.push({ ...craft(i * .24 + .16, 3.09 + flex + i * .037, flex * .56, .28,
      1.01 - i * (state.surveyed ? .075 : .119), .068, color, 'cloth', 'dressed'), riseX: -.064 });
  }
  const flags = [gorgeGroup('survey-pennant', { ...at, y: at.y + 2.08 }, fitted(at, boxes, state.air === 'crosswind' ? 1.09 : .48))];
  if (state.route) {
    const shelf = s[state.route], marker = { ...shelf, x: shelf.x + .87, z: shelf.z - 1.07 };
    const confirmed = state.route === 'saddle' ? p.amber : p.ice;
    flags.push(gorgeGroup('verified-route-seal', marker, [...diamond(marker, .89, confirmed, .19),
      craft(marker.x, marker.y + .06, marker.z, .57, .099, .60, confirmed, 'lamp', 'dressed')], true));
  }
  return flags;
}

function leeMarkers(state: GorgeState, reduced: boolean) {
  const boxes: CubeArt[] = [];
  for (let i = 0; i < 5; i++) {
    const z = -5 - i * 5.38, x = (i % 2 - .5) * 3.79;
    const wind = gorgeWind(state, { x, y: 30.4, z });
    if (!wind.lift || wind.lift > 0) continue;
    const drop = reduced ? 0 : (state.tick * .021 + i * .51) % 1.3;
    const low = { x: x + wind.drift * .47, y: 27.62 - drop, z: z + .45 };
    boxes.push({ ...beam({ x, y: 31.38 - drop, z }, low, .15, .095, p.saffron, 'lamp'), alpha: .50 },
      ...[-1, 1].map(sign => ({ ...beam({ x: low.x + sign * .45, y: low.y + .68, z: low.z + .26 }, low,
        .106, .082, p.peril, 'lamp'), alpha: .67 })));
  }
  return gorgeGroup('low-lee-warning', { x: 0, y: 28.7, z: -15.7 }, boxes);
}

function receivingNet(state: GorgeState) {
  const at = layout.net, open = state.net === 'open', tint = open ? p.jade : p.saffron;
  const rig: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = side * 2.95;
    rig.push(craft(x, -.016, -.8, .48, .16, .50, p.shadow, 'stone', 'dressed'),
      craft(x, .14, -.82, .20, 2.11, .25, p.timber, 'timber', 'dressed'),
      beam({ x: x + side * .53, y: .12, z: -1.78 }, { x, y: 2.22, z: -.83 }, .088, .085, p.reed),
      craft(x, 2.22, -.82, .31, .19, .34, tint, 'lamp', 'dressed'));
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * .79;
    const a = { x, y: open ? 1.63 : 1.33 + i % 3 * .091, z: -.82 };
    const b = { x: x + .33, y: open ? .26 : 1.12 + i % 2 * .085, z: open ? 1.37 : -.41 };
    rig.push(beam(a, b, .079, .082, i % 2 ? p.linen : tint, 'cloth'));
  }
  for (let i = 0; i < (open ? 5 : 2); i++) {
    const z = open ? -.83 + i * .53 : -.68 + i * .21, y = open ? 1.67 - i * .331 : 1.27;
    rig.push(beam({ x: -2.95, y, z }, { x: 2.95, y, z }, .093, .081, i % 2 ? p.linen : tint, 'cloth'));
  }
  return [gorgeGroup('receiving-net-mesh', { ...at, y: at.y + 1.27 }, fitted(at, rig)),
    gorgeGroup('receiving-net-inlay', at, diamond(at, 1.49, tint, .155), true)];
}

export function gorgeWindEffects(state: GorgeState, reduced: boolean) {
  return [...windsocks.map((_, index) => windsock(index, state, reduced)), baffleRig(state), ...receivingNet(state),
    ...surveyFlags(state, reduced), ...ribbons(state, reduced), leeMarkers(state, reduced)];
}
