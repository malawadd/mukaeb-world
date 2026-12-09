import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { fitted, gorgeColors as p, gorgeGroup } from './gorgeArtKit';
import { cableHeading } from './gorgeArtCable';
import { gorgeLayout as layout } from './gorgeLayout';
import type { GorgeState } from './gorgeState';

type Person = 'meysa' | 'ramin' | 'azra';
const outfits = {
  meysa: { clothing: 0x8d5960, wrap: 0xb77661, skin: 0xba8868, badge: p.ice },
  ramin: { clothing: 0x416b76, wrap: 0x6c9c86, skin: 0x9e6e56, badge: p.amber },
  azra: { clothing: 0x7f688f, wrap: 0x8f706c, skin: 0xc49b74, badge: p.linen },
};

function crew(id: Person, pose: Position & { yaw: number }, tick: number, reduced: boolean, seated: boolean, working: boolean) {
  const style = outfits[id], wave = reduced ? 0 : Math.sin(tick * .108 + (id === 'meysa' ? .22 : 1.22));
  const boxes: CubeArt[] = [];
  paintCitizen(boxes, pose, style.clothing, style.skin, { seated, carrying: id === 'azra' && !seated, stride: 0,
    wave: working ? .15 + wave * .13 : wave * .075, working });
  const sit = seated ? -.26 : 0, parts: CubeArt[] = [
    craft(0, 2.045 + sit, -.04, 1.44, .22, 1.32, style.wrap, 'cloth', 'dressed'),
    craft(0, 2.213 + sit, -.16, 1.03, .18, .84, id === 'azra' ? p.saffron : p.linen, 'cloth', 'dressed'),
    craft(.19, .23 + sit, .38, .41, .46, .135, style.wrap, 'cloth', 'dressed'),
    craft(-.22, .67 + sit, .40, .22, .21, .09, style.badge, 'tile', 'dressed'),
  ];
  if (id === 'azra') {
    parts.push(craft(0, 1.71 + sit, .666, .54, .11, .092, p.timber, 'cloth', 'dressed'),
      ...[-1, 1].map(side => craft(side * .166, 1.73 + sit, .73, .221, .143, .075, p.amber, 'tile', 'dressed')));
  } else if (id === 'ramin') {
    parts.push(beam({ x: .50, y: .78, z: .42 }, { x: .99, y: 1.02 + wave * .13, z: .38 }, .135, .139, p.reed),
      craft(.93, 1.03 + wave * .13, .38, .245, .18, .16, p.brass, 'tile', 'dressed'));
  } else {
    parts.push(craft(-.75, .70, .27, .22, .45, .36, p.timber, 'timber', 'dressed'),
      craft(-.75, 1.02, .32, .18, .36, .255, p.ice, 'lamp', 'outcrop'));
  }
  placeBoxes(boxes, pose, parts);
  return gorgeGroup(`crew-${id}`, { ...pose, y: pose.y + 1.21 + sit }, boxes);
}

function riderArt(state: GorgeState, reduced: boolean) {
  const { rider } = state, pilot = rider.owner ? state.pilots[rider.owner] : null;
  const carried = !!pilot && rider.status === 'carried';
  const yaw = pilot?.yaw ?? (rider.status === 'slung' ? cableHeading : rider.status === 'home' ? .63 : -.26);
  const at = carried ? { x: rider.x - Math.sin(yaw) * 1.17, y: rider.y - .11,
    z: rider.z - Math.cos(yaw) * 1.17, yaw } : rider.status === 'slung'
    ? { ...rider, x: rider.x - .40, y: rider.y + .26, yaw } : { ...rider, yaw };
  const stationary = rider.status !== 'home' && !carried;
  const body = crew('azra', at, state.tick, reduced, stationary || carried, stationary);
  if (!carried) return [body];
  const brace = state.options.lot === 'repair' ? p.night : p.timber;
  const fittedBraces = fitted(at, [craft(0, -.18, -.11, 1.36, .17, 1.18, brace, 'timber', 'dressed'),
    craft(0, -.10, .56, 1.42, .19, .13, p.brass, 'tile', 'dressed'),
    ...[-1, 1].map(sign => craft(sign * .51, .34, .29, .074, .13, .74, p.linen, 'cloth', 'dressed'))], yaw);
  return [body, gorgeGroup('occupied-rescue-cradle', at, fittedBraces)];
}

function surveyPack(state: GorgeState) {
  const { record } = state, pilot = record.owner ? state.pilots[record.owner] : null;
  const angle = pilot?.yaw ?? (record.status === 'slung' ? cableHeading : .22);
  const at = pilot ? { x: record.x + Math.cos(angle) * .67, y: record.y + .52,
    z: record.z - Math.sin(angle) * .67 } : record.status === 'slung'
    ? { ...record, x: record.x + .55, y: record.y + .26 } : record;
  const notes = [craft(0, .05, 0, .79, .49, .57, p.timber, 'timber', 'dressed'),
    craft(0, .49, 0, .83, .08, .59, p.reed, 'timber', 'dressed'),
    craft(0, .51, 0, .66, .07, .44, p.linen, 'cloth', 'dressed'),
    craft(.07, .22, .31, .29, .14, .049, p.jade, 'tile', 'dressed')];
  const trim = state.options.lot === 'paired' ? p.ice : p.amber;
  for (const x of [-.32, .32]) notes.push(craft(x, .223, .307, .105, .27, .068, trim, 'tile', 'dressed'));
  return gorgeGroup('survey-record-pack', { ...at, y: at.y + .36 }, fitted(at, notes, angle));
}

export function gorgePeople(state: GorgeState, reduced: boolean) {
  const helpers = state.helpers.map(helper => {
    const meysa = helper.id === 'meysa';
    const dx = meysa ? -.82 : 1.06, dz = meysa ? .55 : .91;
    const pose = { ...helper, x: helper.x + dx, z: helper.z + dz,
      yaw: Math.atan2(-dx, -dz) };
    return crew(meysa ? 'meysa' : 'ramin', pose, state.tick, reduced, false, helper.until >= state.tick - 96);
  });
  const yard = layout.shelves.yard;
  const trainingPacker = state.phase === 'survey' ? [crew('ramin', { x: yard.x - 5.8, y: yard.y, z: yard.z - 1.9,
    yaw: -1.05 }, state.tick, reduced, false, true)] : [];
  return [...helpers.filter(part => !trainingPacker.length || part.id !== 'gorge-crew-ramin'), ...trainingPacker,
    ...riderArt(state, reduced), surveyPack(state)];
}
