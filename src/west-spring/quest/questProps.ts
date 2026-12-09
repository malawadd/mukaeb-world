import { box, placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import type { SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { freightMarks } from './freightTrial';
import { courseMarks } from './questCourse';

function cartArt(world: SpringWorld): PropGroup[] {
  const trial = world.freightTrial;
  if (!trial) return [];
  const { x, y, z, yaw } = world.player, water = trial.load === 'water';
  const cargoColor = water ? 0x378987 : 0xdc9a57;
  const local: CubeArt[] = [box(0, .56, 1.53, 1.83, .25, 1.46, 0x855237),
    box(0, .8, 1.5, 1.78, .22, 1.38, 0xae784c), box(0, .88, 1.48, water ? 1.0 : 1.25, .73, .95, cargoColor),
    box(0, 1.57, 1.48, water ? .59 : 1.29, .14, .81, 0xcaa472)];
  for (const side of [-1, 1]) local.push(box(.53 * side, .82, .54, .09, .12, 1.41, 0x6b4533),
    box(.94 * side, .045, 1.61, .22, .93, .93, 0x433735), box(.94 * side, .22, 1.61, .25, .58, .58, 0x986d42, world.player.speed * world.tick / 28),
    box(.42 * side, 1.44, 1.48, .072, .104, 1.08, 0x79513b));
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, y, z, yaw }, local);
  const gates = freightMarks(trial.load).map(({ x, z }, index) => routeFlag(`cart-${index}`, x, z,
    index === trial.gate ? cargoColor : 0x7c8364, index === trial.gate ? 1.14 : .74));
  return [{ id: 'spring-freight-trial-cart', x, y, z, boxes }, ...gates];
}

function courseArt(world: SpringWorld): PropGroup[] {
  const { book } = world;
  if (!book.course || book.progress.kite !== 'course') return [];
  return courseMarks(book.course.route).map(({ x, y, z }, index) => {
    const tone = index === book.course!.gate ? 0xfec45e : 0xc38a48;
    if (book.course!.route === 'foot') return routeFlag(`survey-${index}`, x, z, tone, 1.05);
    const boxes: CubeArt[] = [];
    for (let i = 0; i < 14; i++) {
      const theta = i / 14 * Math.PI * 2;
      const px = x + Math.cos(theta) * 2.8 + Math.sin(theta) * .47, py = y + Math.sin(theta) * 2.58;
      boxes.push(craft(px, py - .26, z + Math.cos(theta) * -.55, .58, .61, .51, tone, index === book.course!.gate ? 'lamp' : 'tile', 'dressed', theta));
    }
    return { id: `spring-kite-survey-${index}`, x, y, z, boxes };
  });
}

function parcelArt(world: SpringWorld): PropGroup[] {
  const load = world.book.cargo;
  if (!load) return [];
  const { x, y, z, yaw } = world.player, large = load.weight === 'heavy';
  const boxes: CubeArt[] = [], w = large ? 1.22 : .76, h = large ? .66 : .37;
  placeBoxes(boxes, { x, y, z, yaw }, [box(0, .68, .82, w, h, .66, load.color),
    box(0, .68 + h, .82, w + .05, .074, .70, 0xc8a16d),
    box(.28, .73, 1.16, .086, h, .055, 0x725345), box(-.28, .73, 1.16, .086, h, .055, 0x725345)]);
  return [{ id: 'spring-charter-cargo', x, y, z, boxes }];
}

export function questProps(world: SpringWorld) { return [...cartArt(world), ...courseArt(world), ...parcelArt(world)]; }
