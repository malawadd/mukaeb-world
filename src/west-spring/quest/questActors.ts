import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { instanceJobs } from '../instanceWork';
import { springHeightAt } from '../terrain';
import { freightPose, villageStations, type VillageState } from '../village';
import { charterSites } from './questSites';
import { residentQuestSites } from './residentQuests';
import { undertowSites } from './undertowQuest';
import { ashglassSites } from './ashglassQuest';
import { crownDesk } from './crownQuest';
import { marshKeeper } from './marshQuest';
import { mothglassKeeper } from './mothglassQuest';
import type { QuestBook, QuestEncounter, QuestSite } from './questTypes';

type ActorScene = {
  tick: number;
  player: Position;
  book: QuestBook;
  opened?: boolean;
  questEncounter?: QuestEncounter | null;
  village?: VillageState;
};

const flax = 0xe4c391, bronze = 0xc48a4a, leather = 0x865635, pine = 0x71513b;
const brass = 0xe5b656, ink = 0x39464a, glaze = 0x398b8b;
const faces = [0xbd906d, 0xa9785f, 0xd0a878, 0xb18371, 0x9e755e];
const bodyScale = 1.19;
const nameOf = (person?: string) => person?.split(' · ')[0];
const knownResidents = new Set([...instanceJobs.map(({ name }) => name),
  ...Object.values(villageStations).map(({ person }) => nameOf(person)), 'Amira']);

const staging = [...charterSites, ...residentQuestSites, ...undertowSites, ...ashglassSites, crownDesk, marshKeeper, mothglassKeeper].filter(({ id, person }) =>
  person && (id === 'departure' || !knownResidents.has(nameOf(person))));

type Costume = 'guide' | 'mechanic' | 'watch' | 'grower' | 'potter' | 'kite' | 'signal' | 'marshal' | 'standard';
type Direction = { outfit: Costume; yaw: number; tone: number; carry?: boolean };
const roles: Readonly<Record<string, Direction>> = {
  sana: { outfit: 'guide', yaw: .05, tone: 0x388e93 },
  'undertow-hafsa': { outfit: 'watch', yaw: .7, tone: 0x39767f },
  'ashglass-faris': { outfit: 'potter', yaw: -.46, tone: 0xb66843, carry: true },
  'intake-tech': { outfit: 'mechanic', yaw: .82, tone: 0x7e8a57 },
  'intake-refuge': { outfit: 'watch', yaw: 1.03, tone: 0xa0714b },
  'irrigation-advisor': { outfit: 'grower', yaw: -.39, tone: 0x668b48, carry: true },
  'charter-kiln': { outfit: 'potter', yaw: -.60, tone: 0xa8654d, carry: true },
  'audit-stamp': { outfit: 'potter', yaw: -.60, tone: 0xa8654d, carry: true },
  'meal-crock': { outfit: 'potter', yaw: -.82, tone: 0xb37f47, carry: true },
  'kite-base': { outfit: 'kite', yaw: -.51, tone: 0x76639b },
  'crown-salma': { outfit: 'marshal', yaw: -.45, tone: 0x426c76 },
  'marsh-yasra': { outfit: 'grower', yaw: -.27, tone: 0x527956 },
  'mothglass-laleh': { outfit: 'grower', yaw: -.58, tone: 0x7588ae },
  'kite-landing': { outfit: 'signal', yaw: -.86, tone: 0x586689 },
  'freight-ready': { outfit: 'marshal', yaw: .36, tone: 0x506f86 },
  departure: { outfit: 'marshal', yaw: .63, tone: 0x64785c },
};

function staff(color: number, wave: number, split: boolean): CubeArt[] {
  const x = .82, z = .36, top = 2.77 + wave;
  const flag = [
    craft(x, .37 + wave, z, .072, 2.38, .074, pine, 'timber'),
    craft(x, top - .055, z, .14, .14, .14, brass, 'tile', 'dressed'),
  ];
  for (let strip = 0; strip < (split ? 4 : 3); strip++) {
    const width = split && strip > 1 ? .39 : .74;
    // Hinge each strip at the outer edge of the pole so the cloth stays attached as it turns.
    const yaw = -wave * .19 * strip;
    flag.push(craft(x + .036 + Math.cos(yaw) * width * .5, top - .21 - strip * .136, z - Math.sin(yaw) * width * .5,
      width, .136, .065, strip === 1 ? flax : color, 'cloth', undefined, yaw));
  }
  return flag;
}

function collar(color: number) {
  return [
    craft(0, .88, .23, .77, .15, .35, color, 'cloth', 'dressed'),
    craft(-.48, .92, .17, .37, .23, .59, shade(color, .84), 'cloth', 'dressed'),
    craft(.48, .92, .17, .37, .23, .59, shade(color, .84), 'cloth', 'dressed'),
  ];
}

function apron(color: number): CubeArt[] {
  return [
    craft(0, .34, .31, .66, .51, .12, color, 'cloth', 'dressed'),
    craft(.16, .53, .38, .21, .17, .045, shade(color, .84), 'cloth'),
    ...[-.21, .21].map((x) => craft(x, .72, .31, .094, .27, .07, shade(color, .72), 'cloth')),
  ];
}

function outfit(role: Costume, tone: number, wave: number, flags: QuestBook['flags']): CubeArt[] {
  if (role === 'guide') return [...collar(0x489a9c), ...staff(glaze, wave, false),
    craft(-.21, .58, .39, .18, .35, .06, flax, 'cloth'), craft(-.23, 1.97, .48, .42, .19, .30, 0x4e9997, 'cloth')];
  if (role === 'mechanic') {
    const grip = .96 + wave;
    return [...apron(leather),
      craft(.82, grip - .06, .41, .10, .53, .10, bronze, 'tile'),
      craft(.82, grip + .37, .43, .33, .13, .11, 0xb19777, 'tile'),
      ...[-.12, .12].map((x) => craft(.82 + x, grip + .47, .43, .084, .15, .13, 0xa68365, 'tile')),
      craft(-.46, 2.05, -.03, .37, .16, .67, flax, 'cloth', 'dressed'),
    ];
  }
  if (role === 'watch') {
    return [...collar(0xb28054), craft(0, 1.65, .65, 1.2, .18, .11, bronze, 'tile'),
      ...[-.23, .23].flatMap((x) => [
        craft(x, 1.61, .72, .35, .27, .12, bronze, 'tile', 'dressed'),
        craft(x, 1.648, .79, .247, .19, .051, ink, 'tile', 'dressed'),
        craft(x - .07, 1.756, .818, .07, .029, .023, glaze, 'tile'),
      ]),
      craft(0, 2.07, -.04, 1.42, .225, 1.13, tone, 'cloth', 'dressed'),
      craft(0, 2.09, .60, .99, .09, .43, bronze, 'tile', 'dressed')];
  }
  if (role === 'grower') {
    const leaf = flags.irrigationProved ? 0x4e9957 : 0x8da651;
    return [...collar(0x78a353),
      craft(0, 2.09, -.07, 1.32, .23, .92, 0x567849, 'cloth', 'dressed'),
      craft(0, .83, .77, .53, .26, .47, 0xa76e44, 'brick', 'dressed'),
      craft(0, 1.06, .77, .57, .08, .51, flax, 'stone', 'dressed'),
      craft(0, 1.11, .77, .09, .31 + wave * .16, .071, 0x507449, 'cloth'),
      ...[-1, 1].map((side) => craft(side * .19, 1.31 + wave * .17, .77, .32, .17, .24,
        leaf, 'cloth', 'outcrop', side * .36))];
  }
  if (role === 'potter') return [...apron(0xb1865d),
    craft(0, 2.04, -.1, 1.46, .19, 1.34, 0xb46e5b, 'cloth', 'dressed'),
    craft(0, 2.11, -.35, 1.03, .19, .87, 0xa05b4d, 'cloth', 'dressed'),
    craft(0, .82, .77, .57, .32, .49, 0xad6a46, 'brick', 'dressed'),
    craft(0, 1.105, .77, .38, .16, .34, glaze, 'tile', 'dressed'),
    craft(0, 1.238, .77, .46, .071, .41, flax, 'tile', 'dressed'),
  ];
  if (role === 'kite') {
    const kite = [.15, .38, .58, .82, .62, .38, .17].map((w, index) =>
      craft(.80, 2.26 + index * .11, -.52 + wave * index * .07, w, .11, .075,
        index % 3 === 0 ? 0x6f5b8d : 0xdba04a, 'cloth'));
    return [...collar(0x8b729e), ...kite, craft(.80, 2.04, -.54, .11, .29, .045, flax, 'cloth'),
      craft(-.54, .67, -.20, .29, .37, .43, 0xad8957, 'timber', 'dressed')];
  }
  if (role === 'signal') return [...collar(0x8898b4), ...staff(flags.kiteRaised ? glaze : bronze, wave, true),
    craft(-.46, .52, .30, .29, .38, .28, pine, 'timber'),
    craft(-.46, .58, .32, .21, .22, .18, 0xf3c47e, 'lamp')];
  if (role === 'marshal') return [...collar(0x6e91a4),
    craft(0, 2.08, -.18, 1.39, .21, 1.13, ink, 'cloth', 'dressed'),
    craft(.22, .65, .38, .28, .33, .085, flax, 'cloth'),
    craft(.79, .99 + wave, .43, .46, .58, .10, pine, 'timber', 'dressed'),
    craft(.79, 1.055 + wave, .50, .35, .43, .032, flags.freightCleared ? glaze : flax, 'tile'),
  ];
  return collar(shade(tone, .83));
}

function person(site: QuestSite, scene: ActorScene, reduced: boolean, index: number): PropGroup {
  const { id, x, z } = site, y = springHeightAt(x, z);
  const speaking = scene.opened && scene.questEncounter?.site === id;
  const profile = roles[id] ?? { outfit: 'standard', tone: site.tone ?? 0x968363, yaw: -.35 };
  const wave = reduced ? .06 : .07 + Math.sin(scene.tick * (speaking ? .105 : .052) + index * 1.9) * (speaking ? .18 : .10);
  const yaw = speaking ? Math.atan2(scene.player.x - x, scene.player.z - z) : profile.yaw;
  const joint = { x, y, z, yaw }, boxes: CubeArt[] = [];
  paintCitizen(boxes, joint, profile.tone, faces[index % faces.length],
    { stride: 0, wave, working: !speaking && !profile.carry, carrying: !!profile.carry });
  placeBoxes(boxes, joint, outfit(profile.outfit, profile.tone, wave, scene.book.flags));
  const scaled = boxes.map((piece) => ({
    ...piece, x: x + (piece.x - x) * bodyScale, y: y + (piece.y - y) * bodyScale, z: z + (piece.z - z) * bodyScale,
    w: piece.w * bodyScale, h: piece.h * bodyScale, d: piece.d * bodyScale,
  }));
  return { id: `quest-actor-${id}`, x, y, z, boxes: scaled };
}

export function questActors(world: ActorScene, reduced: boolean): PropGroup[] {
  const details = Math.min(116, 76 + Math.max(0, world.player.y - springHeightAt(world.player.x, world.player.z)) * 1.3);
  const audit = world.book.progress['two-marks'];
  const speaking = world.questEncounter?.site;
  const atRegister = speaking === 'audit-stamp' || (speaking !== 'charter-kiln'
    && (audit === 'register' || audit === 'counterproof' || audit === 'collect') && world.book.tracked !== 'waterworks' && world.book.tracked !== 'glass-loom');
  const dimaEnRoute = world.village && freightPose(world.village, world.tick);
  return staging.flatMap((site, index) => {
    const away = Math.hypot(site.x - world.player.x, site.z - world.player.z);
    if (away > details || (site.id === 'departure' && (!world.book.flags.freightCleared || world.book.flags.wagonDeparted))) return [];
    if ((site.id === 'audit-stamp' && !atRegister) || (site.id === 'charter-kiln' && atRegister)) return [];
    if (site.id === 'audit-dima' && dimaEnRoute) return [];
    return [person(site, world, reduced, index)];
  });
}
