import { worldWind } from '../basinWind';
import type { RoamFrame } from '../sceneTypes';
import { spineCompleted, type SpineActivityId } from '../sim/field/spineActivities';
import { groundHeight } from '../sim/terrain';
import type { RoamSnapshot } from '../sim/types';
import { collectAqueductWater } from './aqueductArt';
import type { CubeArt } from './cubeArt';
import { colors as c, craft } from './storybookKit';
import { collectWestSpringWater } from './westSpringFlow';
import { collectSpringSpills } from './westSpringFlume';

type Visible = (x: number, z: number, range?: number, y?: number) => boolean;

const pennants = [
  { x: -42.2, y: 9.12, z: 5.8, color: c.terra, unlocked: 'court-roof-dispatch' },
  { x: -22, y: 12.5, z: -5, color: c.linen },
  { x: 96.25, y: 54.15, z: -147.95, color: c.glaze },
  { x: 143.8, y: 64.35, z: -150.1, color: c.linen, unlocked: 'ridge-sky-beacon' },
  { x: 79.9, y: 8.95, z: 18.9, color: c.terra, unlocked: 'east-hoist-manifest' },
  { x: 79, y: 7.14, z: 127.8, color: c.glaze, unlocked: 'glasswind-salt-load' },
] as const satisfies readonly { x: number; y: number; z: number; color: number; unlocked?: SpineActivityId }[];

function runnel(parts: CubeArt[], world: RoamSnapshot, t: number, visible: Visible) {
  if (spineCompleted(world, 'canyon-spillway-check') && visible(23, -37.55, 20, 10.7)) {
    parts.push(craft(22.45, 10.835, -37.55, 25.8, .039, .36, c.water, 'water'));
    parts.push(craft(35.35, 8.8, -37.55, .057, 2.05, .34, c.water, 'water'));
    for (let ripple = 0; ripple < 4; ripple++) {
      const x = 10.3 + ((ripple / 4 + t * .28) % 1) * 24.6;
      parts.push(craft(x, 10.877, -37.55, .43, .023, .29, 0x9cd1c0, 'water'));
    }
  }
  const spring = world.district?.runs.spring?.facts.flow ?? (spineCompleted(world, 'west-spring-gate') ? 'orchard' : undefined);
  collectWestSpringWater(parts, spring, t, visible);
}

export function collectSpineMotion(parts: CubeArt[], world: RoamSnapshot, frame: RoamFrame, visible: Visible) {
  const t = frame.reducedMotion ? 0 : frame.elapsed;
  const { yaw } = worldWind(t);
  const ax = Math.cos(yaw), az = -Math.sin(yaw);
  for (const entry of pennants) {
    const { x, y, z, color } = entry;
    if (!visible(x, z, 3.8, y) || ('unlocked' in entry && entry.unlocked && !spineCompleted(world, entry.unlocked))) continue;
    const base = entry.x === -22 ? y + groundHeight(x, z) : y;
    parts.push(craft(x, base - .65, z, .10, 1.05, .1, c.oldTimber, 'timber'));
    for (let index = 0; index < 4; index++) {
      const offset = .24 + index * .345;
      const hang = .39 - index * .047;
      const lift = Math.sin(t * 3.6 + index * 1.1 + x) * (index * .034);
      parts.push(craft(x + ax * offset, base - hang + lift, z + az * offset, .37, hang, .067, index === 1 ? c.pale : color, 'cloth', undefined, yaw));
    }
  }
  for (const [x, y, z, milestone] of [[-132, 43, -100, 'northwatch-signal-round'], [143.8, 64.5, -150.1, 'ridge-sky-beacon']] as const) {
    if (!visible(x, z, 6, y) || !spineCompleted(world, milestone)) continue;
    parts.push(craft(x, y, z, .67, .57 + .06 * Math.sin(t * 6.2), .65, c.lamp, 'lamp', 'outcrop'));
    parts.push(craft(x, y + .07, z, .31, .68, .30, 0xffd981, 'lamp', 'outcrop'));
  }
  if (spineCompleted(world, 'east-hoist-manifest') && visible(79.9, 18.4, 8, 5)) {
    const travel = frame.reducedMotion ? .74 : .5 + .45 * Math.sin(t * .82);
    const y = 1.1 + travel * 5.9;
    parts.push(craft(79.9, y, 18.4, .73, .64, .64, c.wood, 'timber', 'dressed'));
    parts.push(craft(79.9, y + .08, 18.4, .78, .12, .68, c.glaze, 'tile'));
    parts.push(craft(79.9, y + .65, 18.4, .042, Math.max(.14, 7.88 - y), .042, c.lintel, 'timber'));
  }
  runnel(parts, world, t, visible);
  collectAqueductWater(parts, t, visible);
  collectSpringSpills(parts, t, visible);
}
