import { craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import { placeBoxes, type CubeArt } from '../free-roam/renderers/cubeArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import type { GroundHeight } from './stonework/masonry';

const shifts = [
  { id: 'dyer', a: { x: -81.3, z: 51.7 }, b: { x: -77.6, z: 53.05 }, clothing: 0x875678, skin: 0xc19072, cargo: 0xb96b52, phase: 9 },
  { id: 'weaver', a: { x: -82.6, z: 63.1 }, b: { x: -79.5, z: 63.55 }, clothing: 0xb07047, skin: 0xae7d67, cargo: 0xd5b176, phase: 2 },
  { id: 'drying-hand', a: { x: -75, z: 69.55 }, b: { x: -78.6, z: 68.55 }, clothing: 0x537f86, skin: 0xcb9b74, cargo: 0x555276, phase: 17 },
];

export function reedmereShiftArt(tick: number, reduced: boolean, ground: GroundHeight): readonly PropGroup[] {
  return shifts.map(({ id, a, b, phase, clothing, skin, cargo }) => {
    const cycle = (tick / 60 + phase) % 24;
    const walking = cycle >= 6 && cycle < 12 || cycle >= 18;
    const outbound = cycle < 12;
    const progress = outbound ? Math.max(0, (cycle - 6) / 6) : Math.min(1, (24 - cycle) / 6);
    const x = a.x + (b.x - a.x) * progress, z = a.z + (b.z - a.z) * progress;
    const y = ground(x, z), yaw = Math.atan2(b.x - a.x, b.z - a.z) + (outbound ? 0 : Math.PI);
    const pulse = reduced ? 0 : Math.sin(tick * .125 + phase), boxes: CubeArt[] = [];
    paintCitizen(boxes, { x, y, z, yaw }, clothing, skin,
      { stride: walking ? pulse * .68 : 0, wave: walking ? 0 : .10 + pulse * .08, working: !walking, carrying: walking });
    if (walking) {
      placeBoxes(boxes, { x, y, z, yaw }, [craft(0, .88, .68, .91, .23, .40, cargo, 'cloth', 'dressed'),
        craft(.24, .85, .69, .051, .30, .43, 0xc4a272, 'cloth')]);
    }
    return { id: `spring-reedmere-worker-${id}`, x, y, z, boxes };
  });
}
