import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import type { GlassbackState } from './glassbackLayout';
import { lanternColors as p, lanternGroup, lanternLens, type LanternChamber } from './lanternArtKit';
import { lanternRailStations as station } from './lanternRailLayout';
import type { LanternRailState } from './lanternRailState';

type Pose = Position & { yaw: number };
type CrewName = 'roya' | 'zayd';

function headWrap(name: CrewName): CubeArt[] {
  if (name === 'roya') return [
    craft(0, 2.075, -.03, 1.43, .26, 1.28, 0xa05964, 'cloth', 'dressed'),
    craft(.07, 2.32, -.13, 1.05, .17, .76, 0x7d4672, 'cloth', 'dressed'),
    craft(.64, 2.19, -.39, .17, .40, .45, 0x8d515e, 'cloth', 'dressed', .31),
    craft(.61, 2.04, -.60, .20, .39, .18, p.amber, 'cloth', 'outcrop'),
  ];
  return [
    craft(0, 2.015, -.02, 1.48, .186, 1.32, p.cobalt, 'cloth', 'dressed'),
    craft(-.05, 2.184, -.15, 1.10, .27, 1.01, 0x465d7c, 'cloth', 'dressed'),
    craft(.24, 2.410, -.28, .38, .11, .56, p.brass, 'tile', 'dressed', -.17),
  ];
}

function workKit(name: CrewName): CubeArt[] {
  if (name === 'roya') return [
    craft(-.412, .61, .372, .15, .21, .087, p.brass, 'tile', 'dressed'),
    craft(-.374, .59, .433, .075, .109, .060, p.frost, 'lamp', 'dressed'),
    craft(.26, .31, .38, .40, .37, .139, 0x855260, 'cloth', 'dressed'),
  ];
  return [
    craft(0, .66, .375, .54, .14, .07, p.copper, 'tile', 'dressed'),
    craft(0, .23, .38, .42, .49, .12, 0x926647, 'cloth', 'dressed'),
    craft(-.29, .345, .47, .13, .27, .096, p.brass, 'tile', 'dressed'),
  ];
}

function lanternCrew(name: CrewName, pose: Pose, active: boolean, walking: boolean, tick: number, reduced: boolean) {
  const boxes: CubeArt[] = [], scope = name === 'roya';
  const trace = reduced ? 0 : Math.sin(tick * (walking ? .225 : .107) + (scope ? 1.7 : .3));
  paintCitizen(boxes, pose, scope ? 0x8d677f : 0x4c6f81, scope ? 0xb47d60 : 0xd29d73,
    { stride: walking ? trace * .43 : 0, wave: active ? Math.max(0, trace) * .18 : trace * .037,
      working: active, headwear: headWrap(name) });
  const kit = workKit(name);
  if (scope) kit.push(...lanternLens({ x: .79, y: .55, z: .26 }, p.frost, .40));
  else kit.push(craft(-.70, .58, .31, .105, .37, .10, p.brass, 'tile', 'dressed', -.19),
    craft(-.70, .86, .31, .26, .101, .13, p.slate, 'tile', 'dressed'));
  placeBoxes(boxes, pose, kit);
  return lanternGroup(`crew-${name}`, pose, boxes, pose.y + .89);
}

export function railCrew(room: LanternChamber, rail: LanternRailState, tick: number, reduced: boolean) {
  if (room === 'matron') return [];
  const useSwitch = rail.helper?.job === 'switch', job = rail.helper?.job;
  const point = room === 'yard' ? station.strap : job === 'bell' ? station.bell : station.siding;
  const mapped = useSwitch ? station.switch : point;
  const reach = rail.helper ? Math.min(1, Math.max(0, 1 - (rail.helper.due - tick) / 86)) : 0;
  const walk = (base: Pose, side: number): Pose => ({ x: base.x + (mapped.x + side * .92 - base.x) * reach,
    y: 0, z: base.z + (mapped.z + .59 - base.z) * reach,
    yaw: reach ? Math.atan2(mapped.x - base.x, mapped.z - base.z) : base.yaw });
  const roya = { x: 3.59, y: 0, z: 6.65, yaw: -1.14 };
  const zayd = { x: point.x - 1.30, y: 0, z: point.z + .33, yaw: 1.92 };
  return [lanternCrew('roya', useSwitch ? walk(roya, 1) : roya, useSwitch, useSwitch && reach < 1, tick, reduced),
    lanternCrew('zayd', rail.helper && !useSwitch ? walk(zayd, -1) : zayd, !!rail.helper && !useSwitch,
      !!rail.helper && !useSwitch && reach < 1, tick, reduced)];
}

export function matronCrew(state: GlassbackState, reduced: boolean) {
  return state.helpers.map(helper => lanternCrew(helper.job === 'shutter' ? 'roya' : 'zayd', helper,
    state.ordered !== null, state.ordered !== null && state.phase === 'setup', state.tick, reduced));
}
