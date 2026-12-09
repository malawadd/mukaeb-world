import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { beam } from './orchardArtKit';
import { crownCradleArt } from './crownArtCable';
import { crownLaneTint } from './crownArtDeck';
import { arrowStroke, crownGroup, crownPigments as p, markerDiamond, positioned } from './crownArtKit';
import { crownHeight, crownLanes, crownLayout as layout, crownSign } from './crownLayout';
import type { CrownBallast, CrownHelper, CrownState } from './crownState';

function ballast(item: CrownBallast, state: CrownState, reduced: boolean) {
  if (item.material === 'cable cradle') return crownCradleArt(item, state, reduced);
  const clay = item.material === 'ceramic', lintel = item.id === 'lintel';
  const at = { x: item.x, z: item.z, y: item.y + (item.status === 'rack' ? .66 : item.status === 'carried' ? -.31 : .028) };
  const face = clay ? 0xb87962 : lintel ? 0x7d9397 : 0xa09480, w = clay ? .84 : lintel ? .95 : .87;
  const d = clay ? .73 : lintel ? .63 : .81, h = clay ? .77 : lintel ? .73 : .87;
  const yaw = item.status === 'loose' && !reduced ? Math.sin(state.tick * .037) * Math.min(.68, Math.abs(item.velocity) * .39) : .13;
  const tint = item.status === 'caught' ? p.jade : lintel ? p.blue : clay ? p.gold : p.pale;
  const solid = [craft(0, 0, 0, w, h, d, face, clay ? 'tile' : 'stone', clay ? 'dressed' : 'outcrop'),
    craft(0, h * .18, 0, w * 1.029, .123, d * 1.026, p.ink, 'tile', 'dressed'),
    craft(0, h * .65, 0, w * 1.031, .126, d * 1.030, p.copper, 'tile', 'dressed'),
    craft(0, h - .04, 0, w * .72, .105, d * .79, shade(face, 1.21), 'stone', 'dressed'),
    craft(0, h * .44, d * .51, w * .48, .184, .069, tint, item.status === 'caught' ? 'lamp' : 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    const xx = side * w * .47;
    solid.push(craft(xx, h * .29, 0, .105, .23, d * .54, p.gold, 'tile', 'dressed'));
    if (item.status === 'chocked') solid.push({ ...craft(xx * 1.76, 0, 0, .42, .36, .59, p.copper, 'timber', 'dressed'), riseX: -.27 * side });
  }
  for (let i = 0; i < (lintel ? 3 : clay ? 1 : 2); i++) {
    solid.push(craft(-.24 + i * .21, h + .052, 0, .108, .071, d * .33, tint, 'tile', 'dressed'));
  }
  const boxes = positioned(at, solid, yaw);
  if (item.status === 'chocked' || item.status === 'caught') boxes.push(...markerDiamond(at, .81, tint, .119));
  return crownGroup(`physical-ballast-${item.id}`, { ...at, y: at.y + .52 }, boxes);
}

function helperArt(person: CrownHelper, state: CrownState, reduced: boolean) {
  const gate = person.job === 'gate', tint = gate ? p.gold : p.frost;
  const x = person.x + (gate ? .87 : .96), z = person.z + (gate ? -.75 : .57), y = crownHeight(x, z, state);
  const yaw = Math.atan2(person.x - x, person.z - z), pose = { x, y, z, yaw };
  const phase = reduced ? 0 : Math.sin(state.tick * (person.busy ? .211 : .085));
  const boxes: CubeArt[] = [];
  paintCitizen(boxes, pose, gate ? 0x895b56 : 0x577f83, gate ? 0xc18e73 : 0xa77b63,
    { stride: 0, wave: person.busy ? .22 + phase * .16 : .065 + phase * .08, working: true });
  const cape = gate ? p.copper : p.teal;
  const wrap = [craft(0, 2.045, -.033, 1.43, .23, 1.28, cape, 'cloth', 'dressed'),
    craft(.03, 2.207, -.15, 1.05, .22, .90, gate ? 0xa66a53 : 0x65958b, 'cloth', 'dressed'),
    craft(0, 2.054, .63, .78, .07, .070, tint, 'cloth', 'dressed'),
    craft(0, .28, .35, .59, .51, .162, gate ? p.bronze : p.worn, 'cloth', 'dressed'),
    craft(.23, .61, .415, .223, .147, .08, tint, 'tile', 'dressed')];
  if (gate) wrap.push(beam({ x: .55, y: .88, z: .43 }, { x: 1.03, y: 1.13 + phase * .09, z: .51 }, .13, .17, p.bronze),
    craft(1.01, 1.04 + phase * .09, .51, .218, .24, .174, p.ink, 'tile', 'dressed'));
  else wrap.push({ ...craft(-.61, .87 + phase * .07, .46, .42, .076, .54, p.pale, 'timber', 'dressed', -.24), riseZ: -.12 });
  placeBoxes(boxes, pose, wrap);
  return crownGroup(`crew-${person.id}`, { ...pose, y: pose.y + 1.15 }, boxes);
}

function activeControls(state: CrownState) {
  return crownLanes.map(lane => {
    const point = layout.panels[lane];
    const on = state.threats.some(threat => threat.lane === lane), tint = on ? state.phase === 'sweep' ? p.peril : p.amber : crownLaneTint[lane];
    const x = point.x + .52, z = point.z;
    const boxes = [craft(x, 1.78, z, .59, .11, .75, tint, on ? 'lamp' : 'tile', 'dressed')];
    if (on) {
      const num = state.phase === 'tell' ? Math.min(6, Math.max(0, Math.ceil((state.until - state.tick) / 20))) : 6;
      for (let i = 0; i < num; i++) boxes.push(craft(x - .31, 1.31, z + (i - 2.5) * .123, .073, .12, .083,
        i % 2 ? p.pale : tint, 'lamp', 'dressed'));
      boxes.push(...arrowStroke({ ...point, y: .055 }, -Math.PI / 2, .81, tint, .156));
    }
    return crownGroup(`caller-live-${lane}`, { ...point, y: 1.23 }, boxes);
  });
}

function taskSignal(state: CrownState) {
  const plan = state.plan;
  if (!plan || !state.gate) return [];
  const side = crownSign(state.gate), at = { x: side * 12.78, y: 0, z: layout.rows[plan.lane] };
  const safe = state.phase === 'settle' || state.phase === 'rig', tint = safe ? p.jade : p.amber;
  const braces = [craft(at.x, 1.74, at.z, .45, .36, .40, tint, 'lamp', 'outcrop'),
    craft(at.x, .12, at.z, .26, 1.65, .21, p.ink, 'timber', 'dressed'),
    ...markerDiamond(at, .76, tint, .143)];
  return [crownGroup('selected-safe-gallery', { ...at, y: 1.25 }, braces)];
}

export function crownCrew(state: CrownState, reduced: boolean) {
  return [...state.ballast.map(item => ballast(item, state, reduced)), ...state.helpers.map(helper => helperArt(helper, state, reduced)),
    ...activeControls(state), ...taskSignal(state)];
}
