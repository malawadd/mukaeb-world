import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { beam } from './orchardArtKit';
import { marshChevron, marshGroup, marshPigments as p, marshRing } from './marshArtKit';
import { marshWaterLevel } from './marshArtReserve';
import { gateTint } from './marshArtStations';
import { marshLayout as layout, marshSign } from './marshLayout';
import type { MarshHelper, MarshState } from './marshState';

function marshWorker(helper: MarshHelper, state: MarshState, reduced: boolean) {
  const tender = helper.role === 'tender', hasJob = helper.busy;
  const phase = reduced ? 0 : Math.sin(state.tick * (hasJob ? .191 : .092) + (tender ? .51 : 1.44));
  const offset = tender ? -.64 : .49, x = helper.x + offset, z = helper.z + .58, y = helper.y;
  const yaw = hasJob && helper.target ? Math.atan2(helper.target.x - x, helper.target.z - z) : helper.yaw;
  const pose = { x, y, z, yaw }, boxes: CubeArt[] = [];
  const face = tender ? 0xb9886d : 0xc99e7e, cloak = tender ? 0x71968a : 0xa86959;
  paintCitizen(boxes, pose, cloak, face, { stride: hasJob && helper.target ? phase * .42 : 0,
    wave: hasJob ? .18 + phase * .20 : .08 + phase * .08, working: hasJob || tender });
  const kit = [craft(0, 2.048, -.053, 1.43, .236, 1.31, tender ? p.flax : p.limewash, 'cloth', 'dressed'),
    craft(0, 2.212, -.13, 1.08, .253, .96, tender ? p.oyster : 0xc79178, 'cloth', 'dressed'),
    craft(0, 2.148, .64, 1.22, .087, .071, tender ? p.glaze : p.burgundy, 'cloth', 'dressed'),
    craft(.02, .245, .34, .57, .54, .142, tender ? p.limewash : p.flax, 'cloth', 'dressed'),
    craft(-.27, .57, .411, .164, .146, .064, tender ? p.gold : p.teal, 'tile', 'dressed')];
  if (tender) {
    kit.push(beam({ x: .57, y: .77, z: .53 }, { x: .98, y: 1.20 + phase * .072, z: .51 }, .105, .116, p.rattan),
      craft(.96, 1.14 + phase * .072, .49, .225, .152, .14, p.copper, 'tile', 'dressed'));
  } else {
    const alert = state.lookoutUntil > state.tick;
    kit.push(beam({ x: -.46, y: alert ? 1.53 : .92, z: .52 }, { x: .114, y: alert ? 1.77 : 1.13, z: .72 },
      .09, .092, alert ? p.flame : p.rattan, alert ? 'lamp' : 'timber'));
  }
  placeBoxes(boxes, pose, kit);
  return marshGroup(`wetland-crew-${helper.id}`, { ...pose, y: y + 1.23 }, boxes);
}

function releaseCues(state: MarshState) {
  const gate = state.gate;
  if (!gate || state.gateUntil <= state.tick || state.phase !== 'release') return [];
  const side = marshSign(gate), at = { ...layout.brushes[gate], y: .078 }, tint = gateTint[gate];
  const marker = [...marshRing(at, .79, .53, tint, .136, 12), ...marshChevron(at, side * Math.PI / 2, .68, p.flame, .101)];
  const parts: CubeArt[] = [];
  const aim = layout.outlets[gate];
  for (let i = 1; i <= 5; i++) {
    const position = { x: aim.x * i / 6, z: layout.shoalPen.z + (aim.z - layout.shoalPen.z) * i / 6, y: marshWaterLevel + .10 };
    parts.push(...marshChevron(position, side * Math.PI / 2, .61, p.foam, .097));
  }
  return [marshGroup(`signal-priority-${gate}`, { ...at, y: .11 }, marker),
    marshGroup(`nursery-guidance-${gate}`, { x: side * 3.67, z: -11.17, y: .11 }, parts)];
}

export function marshCrewArt(state: MarshState, reduced: boolean) {
  return [...state.helpers.map(helper => marshWorker(helper, state, reduced)), ...releaseCues(state)];
}
