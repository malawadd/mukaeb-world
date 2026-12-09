import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { bellrootLayout as station, bellrootPoses, bellrootShelter, bellrootStompTicks, bellrootTensionBand, type BellrootState } from './bellroot';
import { bellrootRoutes, type BellrootRoute } from './bellrootLayout';
import { beam, beamAt, chevron, inlay, lensPost, nurseryLantern, orchardGroup, orchardPigments as p, type OrchardArtPlayer } from './orchardArtKit';
import { bellrootMachine } from './orchardArtMachine';

const flat = () => 0;
const routeTint: Record<BellrootRoute, number> = { upper: p.pale, lower: p.cold };

function wallGantry() {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const x = side * 14.51;
    for (const z of [-7.92, 1.0, 9.92]) {
      const boxes: CubeArt[] = [craft(x, -.04, z, 1.46, .42, 1.47, p.basalt, 'stone', 'dressed'),
        craft(x, .38, z, .63, 5.20, .60, p.root, 'timber', 'dressed'),
        craft(x, 4.81, z, .92, .39, .92, p.copper, 'tile', 'dressed'),
        craft(x + side * .62, 4.90, z, 2.29, .36, .57, p.wood, 'timber', 'dressed'),
        craft(x + side * .88, 5.28, z + .04, 2.95, .14, 6.90, p.root, 'timber', 'dressed')];
      boxes.push(beam({ x: x + side * 1.38, y: 3.6, z }, { x: x - side * .09, y: 4.78, z }, .28, .34, p.wood));
      for (const q of [-1, 1]) {
        boxes.push(beam({ x, y: 3.24, z }, { x, y: 5.05, z: z + 2.01 * q }, .23, .26, p.wood));
        for (let n = 0; n < 3; n++) boxes.push(craft(x - side * .10, 5.26, z + q * (.90 + n * .88), .15, 1.07,
          .18, p.copper, 'timber', 'dressed'));
        boxes.push(beam({ x: x - side * .10, y: 6.30, z }, { x: x - side * .10, y: 6.30, z: z + q * 3.05 },
          .18, .124, p.wood));
      }
      boxes.push(...nurseryLantern({ x: x - side * .69, y: 3.02, z }, p.warning, .85));
      groups.push(orchardGroup(`engine-load-gallery-${side}-${z}`, { x, z }, boxes, 3.7));
    }
  }
  return groups;
}

function equipment() {
  const { rack, toolBench: tool, clip, winch } = station;
  const rackBoxes = [craft(rack.x, 0, rack.z, 1.78, .25, 1.33, p.basalt, 'stone', 'dressed'),
    craft(rack.x, .24, rack.z, 1.68, .15, 1.29, p.wood, 'timber', 'dressed')];
  for (const side of [-1, 1]) rackBoxes.push(craft(side * .77, .28, rack.z, .145, 1.16, .17, p.root, 'timber', 'dressed'),
    craft(side * .71, 1.43, rack.z, .25, .10, .26, p.brass, 'tile', 'dressed'));
  const winchBoxes = [craft(winch.x, 0, winch.z, 2.10, .25, 1.25, p.basalt, 'stone', 'dressed'),
    craft(winch.x, .25, winch.z, 1.71, .78, .91, p.root, 'timber', 'dressed'),
    craft(winch.x, .77, winch.z + .46, 1.61, .47, .12, p.ink, 'tile', 'dressed'),
    craft(winch.x, 1.03, winch.z, .64, .54, .67, p.copper, 'tile', 'dressed')];
  const tools = [craft(tool.x, 0, tool.z, 1.91, .23, 1.39, p.basalt, 'stone', 'dressed'),
    craft(tool.x, .22, tool.z, 1.38, .64, .89, p.wood, 'timber', 'dressed'),
    craft(tool.x, .86, tool.z, 1.88, .13, 1.23, p.pale, 'timber', 'dressed'),
    ...nurseryLantern({ x: tool.x + .91, y: .10, z: tool.z + .57 }, p.glow, .81)];
  const salvage = [craft(clip.x, 0, clip.z, 1.84, .17, 1.31, p.basalt, 'stone', 'dressed'),
    craft(clip.x, .16, clip.z, 1.39, .10, 1.0, p.pale, 'cloth', 'dressed')];
  return [orchardGroup('engine-tie-rack', rack, rackBoxes, .49), orchardGroup('engine-hand-winch', winch, winchBoxes, .75),
    orchardGroup('engine-supplies-table', tool, tools, .51), orchardGroup('engine-lost-clip', clip, salvage, .07)];
}

export function orchardEngineArt() {
  const foundation: CubeArt[] = [];
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9, x = Math.sin(a) * 4.26, z = station.center.z + Math.cos(a) * 4.26;
    foundation.push(craft(x, .002, z, .73, .079, 1.54, shade(p.basalt, .84 + hash(i, 12, 67) * .30), 'stone', 'dressed', a + Math.PI / 2));
  }
  for (const sign of [-1, 1]) for (let i = 0; i < 8; i++) {
    const x = sign * 11.89, z = -.86 + i * .48;
    foundation.push(craft(x, .004, z, 3.55, .078, .21, p.basalt, 'tile', 'dressed'));
  }
  const flags: CubeArt[] = [];
  for (const z of [6.13, 4.31, 2.80]) flags.push(...chevron({ x: 0, z }, Math.PI, flat, p.warning, .88));
  return [...wallGantry(), ...equipment(), orchardGroup('engine-drain-plates', { x: 0, z: 0 }, foundation, 0, true),
    orchardGroup('engine-warning-tiles', { x: 0, z: 4.5 }, flags, 0, true)];
}

function routeWork(state: BellrootState) {
  const pose = bellrootPoses[state.pose], groups: PropGroup[] = [];
  for (const route of bellrootRoutes) {
    const { footing, brake } = pose[route], chosen = state.route === route;
    const origin = { x: Math.sign(footing.x) * (state.pose === 0 ? 2.88 : 10.07), z: 8.81 };
    const tint = state.route && !chosen ? 0x9e8d79 : routeTint[route];
    const dx = footing.x - origin.x, dz = footing.z - origin.z, yaw = Math.atan2(dx, dz);
    const arrows = inlay(footing, flat, chosen ? p.glow : tint, 1.15, 14);
    if (state.phase !== 'clear') for (let i = 1; i <= 5; i++) {
      arrows.push(...chevron({ x: origin.x + dx * i / 6, z: origin.z + dz * i / 6 }, yaw, flat, tint, .69));
    }
    const foot = [craft(footing.x, .01, footing.z, .94, .19, .76, p.basalt, 'stone', 'dressed'),
      craft(footing.x, .20, footing.z, .48, .28, .43, p.copper, 'tile', 'dressed')];
    for (const side of [-1, 1]) foot.push(craft(footing.x + side * .235, .37, footing.z, .10, .25, .30, tint, 'tile', 'dressed'));
    const active = chosen && state.phase === 'brake', brakeTint = active ? p.glow : chosen ? p.warning : p.copper;
    const slots = [craft(brake.x, 0, brake.z, 1.39, .24, 1.07, p.basalt, 'stone', 'dressed'),
      craft(brake.x, .22, brake.z, 1.01, .41, .69, p.copper, 'tile', 'dressed'),
      craft(brake.x, .41, brake.z + .35, .71, .105, .061, brakeTint, active ? 'lamp' : 'tile', 'dressed')];
    if (active) {
      const rise = state.brakeToolPose === state.pose ? .24 : .11;
      slots.push(craft(brake.x, .65, brake.z, .61, .18 + rise, .37, p.glow, 'lamp', 'dressed'));
      arrows.push(...inlay(brake, flat, p.glow, 1.12, 14));
    }
    if (chosen) {
      const { x, z } = station.winch, strain = state.tie.fray > 63, beamLift = .56 + state.tension * .008;
      const stop = { x: (x + footing.x) * .50, y: .29 + state.tension * .002, z: (z + footing.z) * .50 };
      foot.push(beam({ x, y: 1.44, z }, stop, .086, .089, strain ? p.danger : p.reed, 'cloth'),
        beam(stop, { ...footing, y: .52 }, .086, .082, strain ? p.danger : p.reed, 'cloth'),
        beam({ ...footing, y: .51 }, { ...brake, y: beamLift }, .102, .097, strain ? p.danger : p.reed, 'cloth'));
    }
    groups.push(orchardGroup(`engine-route-${route}`, footing, arrows, .03, true),
      orchardGroup(`engine-cleat-${route}`, footing, foot, .27),
      orchardGroup(`engine-slot-${route}`, brake, slots, .46));
  }
  return groups;
}

function pressureAndSupplies(state: BellrootState, player: OrchardArtPlayer) {
  const { rack, clip, winch, toolBench: tools } = station;
  const targets = bellrootTensionBand(state), gauge: CubeArt[] = [];
  for (let i = 0; i < 19; i++) {
    const value = i * 100 / 18;
    const tint = value >= targets.low && value <= targets.high ? p.cold : value < targets.low ? p.basalt : p.copper;
    gauge.push(craft(winch.x + (i - 9) * .077, .899, winch.z + .532, .066, .11, .035, tint, 'tile'));
    if (Math.abs(value - state.tension) < 3) gauge.push(craft(winch.x + (i - 9) * .077, .861,
      winch.z + .568, .05, .23, .038, p.pale, 'lamp', 'dressed'));
  }
  const lever = state.winch === 'hold' ? .46 : state.winch === 'wind' ? -.48 : .08;
  gauge.push(beam({ ...winch, y: 1.59 }, { x: winch.x + lever, y: 1.92, z: winch.z + .53 }, .14, .12, p.brass, 'tile'));
  const kit = [craft(tools.x - .27, 1.02, tools.z - .12, .62, .21, .61, state.waterUsed ? p.ink : p.teal, 'tile', 'dressed'),
    craft(tools.x + .29, 1.03, tools.z + .12, .44, .34, .38,
      state.brakeToolUsed ? p.ink : state.options.kiln === 'basins' ? p.cold : p.copper, 'tile', 'dressed')];
  const key: CubeArt[] = [];
  let here: Point = rack, h = .39;
  if (state.phase === 'recover') { here = clip; h = .32; }
  const carrying = state.tie.carrier === 'guest';
  if (carrying) {
    const yaw = player.yaw ?? Math.PI;
    here = { x: player.x + Math.cos(yaw) * .71, z: player.z - Math.sin(yaw) * .71 };
    h = player.y + .74;
  }
  if (!state.route && state.phase !== 'clear' && (!state.tie.carrier || carrying)) {
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      key.push(craft(here.x + Math.sin(a) * .45, h, here.z + Math.cos(a) * .34, .24, .095, .33,
        i % 2 ? p.reed : p.pale, 'cloth', 'dressed', a + Math.PI / 2));
    }
    key.push(craft(here.x - .38, h + .09, here.z + .13, .28, .12, .23, p.brass, 'lamp', 'dressed'));
  }
  return [orchardGroup('engine-gauge', winch, gauge, 1.15), orchardGroup('engine-packed-tools', tools, kit, .99),
    orchardGroup('engine-tie-clip', here, key, h)];
}

function warningLane(state: BellrootState, reduced: boolean) {
  const lane = state.threat;
  if (!lane || !['windup', 'locked', 'stomp'].includes(state.phase)) return [];
  const dx = lane.to.x - lane.from.x, dz = lane.to.z - lane.from.z, distance = Math.hypot(dx, dz);
  if (distance < .1) return [];
  const yaw = Math.atan2(dx, dz), nx = dz / distance, nz = -dx / distance;
  const attack = state.phase === 'stomp', locked = state.phase === 'locked', paint = attack ? p.danger : p.warning;
  const alpha = attack ? .30 : locked ? .22 : .11;
  const boxes: CubeArt[] = [{ ...beamAt(lane.from, lane.to, flat, lane.width * 2, paint, 'lamp', .057), alpha }];
  for (const side of [-1, 1]) {
    const offset = lane.width * side, move = (at: Point) => ({ x: at.x + nx * offset, z: at.z + nz * offset });
    boxes.push({ ...beamAt(move(lane.from), move(lane.to), flat, .10, paint, 'lamp', .074), alpha: .88 });
  }
  for (let i = 1; i < 10; i++) {
    const at = { x: lane.from.x + dx * i / 10, z: lane.from.z + dz * i / 10 };
    boxes.push(...chevron(at, yaw, () => .050, paint, .82));
  }
  if (attack && state.pose !== 1) {
    const into = Math.min(1, (state.tick - state.phaseStarted) / bellrootStompTicks);
    const x = lane.from.x + dx * into, z = lane.from.z + dz * into;
    for (let i = 0; i < 7; i++) {
      const across = (i - 3) * lane.width * .29, ripple = reduced ? .10 : Math.sin(state.tick * .21 + i) * .14;
      boxes.push({ ...craft(x + nx * across, .123 + ripple, z + nz * across, lane.width * .30, .16, .39,
        p.danger, 'lamp', 'outcrop', yaw), alpha: .67 });
    }
  }
  return [orchardGroup('engine-stomp-warning', lane.from, boxes, .050, true)];
}

function shelterArt(state: BellrootState) {
  const shelter = bellrootShelter(state);
  if (!shelter) return [];
  const { at, radius } = shelter, water = state.waterPose === state.pose;
  const posts = inlay(at, () => .076, p.glow, radius, 25);
  if (water && state.options.water === 'nursery') {
    for (let i = 0; i < 5; i++) posts.push(craft(at.x + (i - 2) * .58, .043, at.z - radius + .39, .54,
      1.22 + (2 - Math.abs(i - 2)) * .13, .11, shade(p.reed, .91 + i * .045), 'cloth', 'dressed', (i - 2) * .11));
  } else posts.push(...lensPost({ x: at.x + radius * .69, z: at.z - radius * .33 }, .02, p.glow, .52));
  return [orchardGroup('engine-safe-footing', at, posts, .30)];
}

export function engineEffects(state: BellrootState, player: OrchardArtPlayer, reduced: boolean): PropGroup[] {
  return [bellrootMachine(state, reduced), ...routeWork(state), ...pressureAndSupplies(state, player),
    ...warningLane(state, reduced), ...shelterArt(state)];
}
