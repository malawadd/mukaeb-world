import { FIELD_FINDS, FIELD_SITES, FIELD_STORIES, fieldSitesById } from '../sim/field/content';
import { activityStatus } from '../sim/field/activityRuntime';
import { firelight, linkTrail } from './keeperEffects';
import { fieldFindAvailable, fieldSpellTargets } from '../sim/field/field';
import type { FieldCheckpoint, FieldFind, FieldStory } from '../sim/field/types';
import { groundHeight } from '../sim/terrain';
import type { Position, RoamSnapshot } from '../sim/types';
import type { RoamFrame } from '../sceneTypes';
import { worldWind } from '../basinWind';
import { box, finish, type CubeArt } from './cubeArt';
import { paintFrontier, paintWildlife } from './fieldCreatureArt';
import type { PropGroup } from './layoutArt';
import { collectSpellArt, spellColors } from './spellArt';
import { colors, craft } from './storybookKit';

type InView = (x: number, z: number, radius?: number, y?: number) => boolean;
type Append = (id: string, point: Position, boxes: CubeArt[]) => void;
const { oldTimber, pale, terra, glaze, deepGlaze, ochre, sandstone } = colors;
const campfires = FIELD_SITES.filter(({ style }) => style === 'camp').map((site) => {
  const x = site.x + 3.8, z = site.z + .35;
  return { id: site.id, x, z, y: groundHeight(x, z) };
});

const findColor: Record<FieldFind['kind'], number> = {
  fossil: 0xf3dcab, glass: 0x68c8cb, tile: 0x61a69a, salt: 0xf3efda,
  letter: 0xb66048, hardware: 0xd4a155, seed: 0x92ae61, relic: 0xe18d63,
};

function pickup(find: FieldFind, time: number, reduced: boolean, selected: boolean) {
  const { x, y, z, kind } = find;
  const height = y + .22 + (reduced ? .045 : Math.sin(time * 2.7 + x) * .07);
  const yaw = reduced ? .45 : time * 1.18;
  const base = craft(x, y + .012, z, .73, .056, .66, 0x6d574d, 'stone', 'dressed');
  const color = findColor[kind];
  const shallow = kind === 'letter' || kind === 'tile';
  const treasure = craft(x, height, z, shallow ? .58 : .41, shallow ? .14 : .38, .42, color,
    kind === 'letter' ? 'cloth' : kind === 'salt' ? 'salt' : 'tile', 'dressed', yaw);
  const rim = craft(x, height + (shallow ? .13 : .37), z, .23, .055, .24, pale, 'lamp', 'dressed', yaw);
  const boxes = [base, treasure, rim];
  if (selected) boxes.push(finish(box(x, y + .94, z, .14, .16, .14, 0xffdf97, .78), 'lamp'));
  return boxes;
}

function flightGate(gate: FieldCheckpoint, yaw: number, active: boolean) {
  if (gate.landing) {
    const color = active ? 0xffdb8a : 0x9dd6c6;
    return [-1, 1].flatMap((side) => [craft(gate.x + side * 1.73, gate.y + .057, gate.z, .14, .041, 2.44, color, 'lamp'),
      craft(gate.x + side * .34, gate.y + 2.1, gate.z, .55, .13, .16, color, 'lamp', 'dressed', side * -.52)]);
  }
  const radius = gate.radius * .94;
  const color = active ? 0xffc45f : 0xdba268;
  return Array.from({ length: 12 }, (_, index) => {
    const angle = index * Math.PI / 6;
    const side = Math.cos(angle) * radius;
    return craft(gate.x + side * Math.cos(yaw), gate.y + Math.sin(angle) * radius, gate.z - side * Math.sin(yaw),
      .52, .45, .52, color, 'lamp', 'dressed', yaw);
  });
}

function roadGate(gate: FieldCheckpoint, yaw: number, active: boolean) {
  const pieces: CubeArt[] = [];
  const color = active ? 0xffbd58 : glaze;
  for (const sign of [-1, 1]) {
    const x = gate.x + sign * Math.cos(yaw) * gate.radius * .84;
    const z = gate.z - sign * Math.sin(yaw) * gate.radius * .84;
    const y = groundHeight(x, z);
    pieces.push(craft(x, y, z, .22, 1.65, .24, oldTimber, 'timber'),
      craft(x, y + 1.56, z, .43, .27, .41, color, 'lamp', 'dressed'),
      craft(x, y + .13, z, .49, .38, .46, sandstone, 'stone', 'dressed'));
  }
  return pieces;
}

function activityArt(world: RoamSnapshot, within: InView, append: Append) {
  const trial = activityStatus(world.field);
  if (!trial || world.zone !== 'basin') return;
  const { activity, step } = trial;
  if ('gates' in activity) {
    const ahead = activity.gates.slice(step - 1, step + 1);
    for (const [index, gate] of ahead.entries()) {
      if (!within(gate.x, gate.z, gate.radius + 1.5, gate.y)) continue;
      const neighbor = activity.gates[Math.min(activity.gates.length - 1, step + index)];
      const before = activity.gates[Math.max(0, step + index - 2)];
      const yaw = Math.atan2(neighbor.x - before.x, neighbor.z - before.z);
      const boxes = activity.mode === 'flight' ? flightGate(gate, yaw, index === 0) : roadGate(gate, yaw, index === 0);
      append('gate-' + activity.id + '-' + (step + index), gate, boxes);
    }
  } else if (activity.mode === 'route') {
    const station = activity.stations[step - 1];
    if (!station || !within(station.x, station.z, 2.2, station.y)) return;
    const { x, y, z } = station;
    append(`${activity.id}-station-${step}`, station, [craft(x, y + .05, z, .76, .075, .76, deepGlaze, 'tile', 'dressed'),
      craft(x, y + 1.45, z, .23, .31, .23, 0xffc879, 'lamp', 'dressed', .78),
      craft(x, y + 1.27, z, .11, .15, .11, 0xffe8af, 'lamp', 'dressed')]);
  } else if (activity.mode === 'puzzle' || activity.mode === 'sorting') {
    const isChime = activity.mode === 'puzzle';
    for (const [index, choice] of activity.choices.entries()) {
      const { x, y, z } = choice;
      if (!within(x, z, .8, y)) continue;
      const tone = [0xb5654b, 0x65a99e, 0xe1ae5a][index];
      const parts = isChime ? [
        craft(x - .31, y, z, .13, 1.54, .13, oldTimber, 'timber'),
        craft(x + .31, y, z, .13, 1.54, .13, oldTimber, 'timber'),
        craft(x, y + 1.46, z, .78, .13, .17, oldTimber, 'timber'),
        craft(x, y + .55 + index * .14, z, .37, .84 - index * .14, .31, tone, 'tile', 'dressed'),
      ] : [
        craft(x, y, z, 1.03, .22, .93, terra, 'brick', 'dressed'),
        craft(x, y + .19, z, .86, .13, .78, tone, 'tile', 'dressed'),
        craft(x, y + .28, z, .57, .035, .52, pale, 'salt', 'dressed'),
      ];
      append(activity.id + '-' + choice.id, choice, parts);
    }
  } else if (activity.mode === 'tracking') {
    const track = activity.tracks[step - 1];
    if (!track || !within(track.x, track.z, 1.4, track.y)) return;
    append('track-' + step, track, [-1, 0, 1].flatMap((index) => [
      craft(track.x - .23, track.y + .029, track.z + index * .42, .22, .017, .28, 0x644638, 'stone', 'dressed'),
      craft(track.x + .24, track.y + .029, track.z + index * .42 + .18, .22, .017, .28, 0x644638, 'stone', 'dressed'),
    ]));
  }
}

function completedStory(story: FieldStory, point: Position, frame: RoamFrame) {
  const { x, y, z } = point;
  const time = frame.reducedMotion ? 0 : frame.elapsed;
  switch (story.effect) {
    case 'wheel': return [craft(x + 2.42, y + .12, z - .35, .79, .72, .27, oldTimber, 'timber', 'dressed'),
      craft(x + 2.42, y + .38, z - .18, .36, .21, .053, ochre, 'tile', 'dressed')];
    case 'lamp': return [
      craft(x + .6, y + .91, z, .31, .38, .29, 0xffc071, 'lamp', 'dressed'),
      { ...craft(x + .6, y + 1.01, z, .52, .14, .49, 0xfaa35c, 'lamp', 'dressed'), alpha: .38 },
    ];
    case 'flag': case 'cloth': return [
      craft(x + .16, y, z, .11, 2.2, .11, oldTimber, 'timber'),
      craft(x + .58, y + 1.53 + Math.sin(time * 1.9) * .06, z, .91, .60, .09, 0xe27643, 'cloth', 'dressed'),
    ];
    case 'vane': return [
      craft(x + 1.65, y + 3.19, z - 1.1, 1.63, .115, .17, ochre, 'tile', 'dressed', time * 1.05),
      craft(x + 1.65, y + 3.23, z - 1.1, .36, .20, .27, 0x9ff5e0, 'lamp', 'dressed'),
    ];
    case 'cache': return [craft(x - 3.5, y + .08, z + .9, .88, .22, .77, deepGlaze, 'tile', 'dressed')];
    case 'marker': return [
      craft(x + 1.65, y + 1.31, z - 1.1, .53, .18, .47, 0xffe5b6, 'stone', 'dressed'),
      craft(x + 1.65, y + 1.53, z - 1.1, .27, .43, .26, 0xffce76, 'lamp', 'dressed'),
    ];
    case 'salt': return [
      craft(x + 1.65, y + .41, z - 1.1, .78, .08, .40, 0x73dac2, 'tile', 'dressed'),
      craft(x + 1.09, y, z - .7, .13, 1.25, .13, oldTimber, 'timber'),
      craft(x + 1.09, y + 1.17, z - .7, .33, .40, .32, 0xffd478, 'lamp', 'dressed'),
    ];
  }
}

function campfire(at: Position, frame: RoamFrame) {
  const { x, y, z } = at;
  const time = frame.reducedMotion ? 0 : frame.elapsed;
  const wind = worldWind(time);
  const pieces = Array.from({ length: 5 }, (_, index) => {
    const angle = index * 1.256;
    return craft(x + Math.sin(angle) * .54, y, z + Math.cos(angle) * .54, .35, .22, .32, terra, 'stone', 'outcrop', angle);
  });
  pieces.push(craft(x, y + .03, z, .65, .15, .44, oldTimber, 'timber', 'dressed', .4),
    ...firelight(at, time, frame.reducedMotion));
  for (let index = 0; index < (frame.reducedMotion ? 2 : 5); index++) {
    const age = ((index + .75) / 5 + time * .24) % 1;
    const drift = age ** 1.43 * 2.65 * wind.strength;
    pieces.push({
      ...craft(x + Math.sin(wind.yaw) * drift, y + .6 + age * 3.1, z + Math.cos(wind.yaw) * drift,
        .22 + age * .51, .17 + age * .41, .22 + age * .43, 0xc7a295, 'lamp', 'outcrop', age * 1.4),
      alpha: .12 + Math.sin(age * Math.PI) * .3,
    });
  }
  return pieces;
}

export function collectFieldActors(world: RoamSnapshot, frame: RoamFrame, within: InView) {
  const groups = collectSpellArt(world, frame, within);
  let actors = 0;
  const append: Append = (id, point, boxes) => {
    if (boxes.length) groups.push({ id: 'field-' + id, ...point, boxes });
  };
  if (world.player.swingTick !== null) append('combo', world.player, linkTrail(world, frame));
  if (world.zone === 'basin') {
    for (const fire of campfires) {
      if (within(fire.x, fire.z, 2.2, fire.y + 1.2)) append('fire-' + fire.id, fire, campfire(fire, frame));
    }
    for (const animal of world.wildlife.actors) {
      if (!within(animal.x, animal.z, 1.4, animal.y)) continue;
      const t = (world.tick - 1) % 8 / 8;
      const before = animal.previous;
      const pose = !before || frame.reducedMotion ? animal : {
        ...animal, x: before.x + (animal.x - before.x) * t, y: before.y + (animal.y - before.y) * t,
        z: before.z + (animal.z - before.z) * t,
      };
      append(animal.id, pose, paintWildlife(pose, frame.elapsed, frame.reducedMotion));
      actors++;
    }
    for (const enemy of world.frontier.enemies) {
      if ((enemy.health === 0 && world.tick - enemy.modeTick > 24) || !within(enemy.x, enemy.z, 2.25, enemy.y)) continue;
      append(enemy.id, enemy, paintFrontier(enemy, world.tick, frame.reducedMotion));
      if (enemy.health > 0) actors++;
    }
  }
  for (const find of FIELD_FINDS) {
    if (find.zone !== world.zone || !within(find.x, find.z, .8, find.y) || !fieldFindAvailable(world, find)) continue;
    append(find.id, find, pickup(find, frame.elapsed, frame.reducedMotion, world.prompt?.id === 'find-' + find.id));
  }
  for (const target of fieldSpellTargets(world)) {
    if (!within(target.x, target.z, 1.1, target.y)) continue;
    const [tone, accent] = spellColors[target.spell];
    const ringY = Math.max(target.y-.22, .08 + (world.zone === 'basin' ? groundHeight(target.x, target.z) : 0));
    append(target.id, target, [
      craft(target.x, ringY, target.z, .63, .20, .57, tone, 'stone', 'dressed'),
      craft(target.x, ringY + .17, target.z, .24, .26, .24, accent, 'lamp', 'dressed', .78),
    ]);
  }
  for (const story of FIELD_STORIES) {
    const released = story.steps.findIndex(({ spell }) => !!spell);
    const appearsAfter = released >= 0 ? released + 1 : story.steps.length;
    if ((world.field.stories[story.id] ?? 0) < appearsAfter) continue;
    const site = fieldSitesById.get(story.siteId);
    if (site?.zone === world.zone && within(site.x, site.z, 3.4, site.y)) append(story.id, site, completedStory(story, site, frame));
  }
  activityArt(world, within, append);
  return { groups, actors, blocks: groups.reduce((sum, group) => sum + group.boxes.length, 0) };
}
