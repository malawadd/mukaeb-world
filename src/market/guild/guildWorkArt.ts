import { guildWorkBeat } from '../../character/animations/guildWork';
import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { workingClerk } from '../../integration-lab/labGuildWork';
import type { LabFrame, PlazaWorld } from '../../integration-lab/labRender';
import { guildDesks, guildWorktop } from './guildLayout';

const { y, z } = guildWorktop;
const chartMarks = [[.16, .82], [.24, .89], [.39, .88], [.49, .974], [.34, .779]];

function stampDeed(count: number, pulse: number) {
  return count ? [craft(.55, y + .031, z, .162 + pulse * .026, .022, .147, 0xac493b, 'tile', 'outcrop')] : [];
}

function markChart(count: number) {
  return chartMarks.slice(0, count).map(([x, markZ], index) =>
    craft(x, y + .044, markZ, .065, .010, .060, index === 4 ? 0xb55e42 : 0x35615a, 'tile', 'dressed'));
}

function countCoins(count: number) {
  return Array.from({ length: count }, (_, index) => craft(-.42, y + .020 + index * .042, z,
    .145 - index * .007, .038, .142 - index * .007, index % 2 ? 0xe0ae59 : 0xc48a46, 'tile', 'dressed'));
}

export function guildWorkArt(state: PlazaWorld, frame: LabFrame) {
  const parts: CubeArt[] = [];
  for (const desk of guildDesks) {
    const role = workingClerk(desk, state);
    if (!role || Math.hypot(desk.x - state.player.x, desk.z - state.player.z) > 15) continue;
    const { count, pulse } = guildWorkBeat(role, frame.elapsed, frame.reducedMotion);
    const pieces = role === 'registrar' ? stampDeed(count, pulse) : role === 'directory' ? markChart(count)
      : role === 'comptroller' ? countCoins(count) : [];
    placeBoxes(parts, { x: desk.x, z: desk.z, y: 0, yaw: desk.yaw }, pieces);
  }
  return parts;
}
