import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { animalShelters, animalStations, roomTide, waterStations, waterTargets, type RoomsState } from './rooms';
import { vaultMetal, wheelArt } from './vaultDevices';
import { vaultGroup } from './vaultStone';

const cool = 0x73e0d1, warm = 0xffbd76, danger = 0xf2856d, quiet = 0x727f85, violet = 0xb7b3f4;
const { bronze, brass, slate, silver } = vaultMetal;

function line(a: Point, b: Point, width: number, y: number, tint: number, finish: CubeArt['finish'] = 'lamp') {
  const dx = b.x - a.x, dz = b.z - a.z;
  return craft((a.x + b.x) * .5, y, (a.z + b.z) * .5, width, .018, Math.hypot(dx, dz) + .027,
    tint, finish ?? 'lamp', undefined, Math.atan2(dx, dz));
}

function chevron(x: number, z: number, span: number, color: number, y = .081, flip = false): CubeArt[] {
  const tip = { x, z: z + span * .46 * (flip ? 1 : -1) };
  return [-1, 1].map(side => line({ x: x + side * span * .45, z }, tip, .103, y, color));
}

function faceChevrons(x: number, z: number, y: number, adjust: number, color: number) {
  return [-1, 1].map(side => ({ ...craft(x + side * .122, y, z, .237, .053, .061, color, 'lamp'), riseX: side * adjust }));
}

function dial(point: Point, id: string, value: number, tint: number) {
  const { x, z } = point;
  const boxes = [craft(x, .013, z, 1.22, .24, .89, slate, 'stone', 'dressed'),
    craft(x, .26, z, .61, .97, .51, bronze, 'tile', 'dressed'),
    craft(x, 1.17, z, .72, .15, .52, silver, 'tile', 'dressed')];
  for (let i = 0; i < 3; i++) {
    boxes.push(craft(x + (i - 1) * .19, .87, z + .274, .12, .187, .039,
      i === value ? tint : quiet, i === value ? 'lamp' : 'tile', 'dressed'));
  }
  return vaultGroup(`${id}-dial`, x, z, boxes);
}

function rangeStand(id: string, x: number, z: number, amount: number, target: number, tint: number) {
  const y = .49, range = 1.99;
  const level = y + range * amount / 76, mark = y + range * target / 76;
  const active = Math.abs(target - amount) <= 4;
  const boxes: CubeArt[] = [craft(x, .0, z, 1.31, .22, .8, slate, 'stone', 'dressed'),
    craft(x, .24, z, .92, 2.47, .31, slate, 'stone', 'dressed'),
    craft(x, y, z + .18, .51, range, .08, 0x253942, 'tile', 'dressed'),
    craft(x, 2.54, z + .02, 1.02, .17, .62, bronze, 'tile', 'dressed'),
    craft(x, 2.72, z + .02, .24, .19, .21, active ? cool : quiet, active ? 'lamp' : 'tile', 'outcrop')];
  for (let i = 0; i <= 8; i++) {
    const b = y + i / 8 * range;
    for (const side of [-1, 1]) boxes.push(craft(x + side * .34, b, z + .21, i % 2 ? .12 : .18, .035, .037, silver, 'tile'));
  }
  if (amount > .2) boxes.push(craft(x, y, z + .257, .24, Math.max(.04, level - y), .073, tint, 'lamp', 'dressed'));
  boxes.push(...faceChevrons(x, z + .327, mark, .052, warm));
  return vaultGroup(`${id}-drum-meter`, x, z, boxes, 1.2);
}

function branchArt(side: -1 | 1, mode: number, inlet: number, level: number, tick: number, reduced: boolean) {
  const origin = { x: side * 10, z: 1.04 }, bank = { x: side * 13, z: -2.79 };
  const tint = mode === 2 ? warm : inlet && mode === 1 ? cool : 0x41606a;
  const tubes = [line({ x: side * 1.41, z: 8 }, { x: side * 7.38, z: 8 }, .28, .038, tint, 'tile'),
    line({ x: side * 7.38, z: 8 }, { x: side * 10, z: 2.31 }, .28, .038, tint, 'tile'),
    line(origin, bank, .28, .031, tint, 'tile')];
  if ((inlet && mode === 1) || (mode === 2 && level > 1)) {
    const velocity = mode === 2 ? -.0042 : .0034 + inlet * .001;
    for (let i = 0; i < 3; i++) {
      const f = ((i / 3 + (reduced ? 0 : tick * velocity)) % 1 + 1) % 1;
      tubes.push(...chevron(origin.x + (bank.x - origin.x) * f, origin.z + (bank.z - origin.z) * f, .58, tint, .062, mode === 2));
    }
  }
  const depth = level * .006;
  const tank = [craft(bank.x, .345, -6.45, 3.43, Math.max(.018, depth), 7.16,
    shade(0x438a92, .72 + depth * 1.05), 'water', 'dressed')];
  const crestY = .37 + depth;
  if (level > 1) for (let i = 0; i < 4; i++) {
    const pulse = reduced ? 0 : Math.sin(tick * .041 + i * 1.63);
    tank.push(craft(bank.x + pulse * .26, crestY, -8.91 + i * 1.62, 1.4 + pulse * .39, .014,
      .052 + i % 2 * .07, shade(0x60a8a7, .75 + pulse * .11), 'water', 'dressed'));
  }
  return [{ ...vaultGroup(`bank-flow-${side}`, origin.x, -2.2, tubes), groundEffect: true },
    vaultGroup(`bank-fill-${side}`, bank.x, -6.45, tank, .16)];
}

function waterMeter(state: RoomsState, tick: number, reduced: boolean) {
  const { pressure, lockedUntil, round, stableTicks } = state.water;
  const caution = lockedUntil > 0 || pressure > 62;
  const color = caution ? danger : warm;
  const box = [craft(0, .08, 6.76, 1.36, 1.61, .60, slate, 'stone', 'dressed'),
    craft(0, 1.68, 6.76, 1.44, .18, .68, bronze, 'tile', 'dressed')];
  for (let i = 0; i < 5; i++) {
    const lit = pressure > i * 18 || lockedUntil > 0;
    box.push(craft((i - 2) * .206, 1.32, 7.072, .148, .185 + i * .014, .037,
      lit ? color : quiet, lit ? 'lamp' : 'tile', 'dressed'));
  }
  for (let i = 0; i < 2; i++) {
    const active = i < round;
    box.push(craft((i - .5) * .386, 1.88, 6.78, .221, .19, .235, active ? cool : quiet, active ? 'lamp' : 'tile', 'outcrop'));
  }
  if (stableTicks) box.push(craft(0, 2.09 + (reduced ? 0 : Math.sin(tick * .08) * .035), 6.78, .23, .20, .22, cool, 'lamp', 'outcrop'));
  return vaultGroup('pressure-and-balancing', 0, 6.76, box, 1);
}

export function waterworksArt(state: RoomsState, tick: number, reduced: boolean): PropGroup[] {
  const { inlet, left, right, leftFill, rightFill, lockedUntil: lock, orders } = state.water;
  const targets = waterTargets(state.water);
  const leftColor = left === 1 ? cool : left === 2 ? warm : quiet;
  const rightColor = right === 1 ? violet : right === 2 ? warm : quiet;
  const handle = (at: Point, id: string, level: number, tint: number) => wheelArt(id, at.x, at.z, .52 + level * 1.04, tint);
  const result = [waterMeter(state, tick, reduced), handle(waterStations.feed, 'feed', inlet, inlet > 1 ? warm : inlet ? cool : silver),
    handle(waterStations.left, 'left', left, leftColor), handle(waterStations.right, 'right', right, rightColor),
    handle(waterStations.relief, 'relief', lock ? 2 : 0, lock ? danger : brass),
    rangeStand('west', -10, -.52, leftFill, targets.left, cool),
    rangeStand('east', 10, -.52, rightFill, targets.right, violet),
    ...branchArt(-1, left, inlet, leftFill, tick, reduced), ...branchArt(1, right, inlet, rightFill, tick, reduced),
    { ...vaultGroup('relief-trail', 0, -.8, [-1, -2.36, -3.72, -5.08].flatMap(z => chevron(0, z, 1.20, lock ? danger : 0x587981))),
      groundEffect: true }];
  if (state.partySize === 1) {
    result.push(dial(waterStations.relayLeft, 'west-relay', orders.left?.valve ?? left, orders.left ? warm : cool),
      dial(waterStations.relayRight, 'east-relay', orders.right?.valve ?? right, orders.right ? warm : violet));
  }
  return result;
}

function crossing(tide: ReturnType<typeof roomTide>, tick: number, reduced: boolean) {
  const dangerHigh = tide === 'surge', imminent = tide === 'rising', covered = tide === 'covered';
  const tint = dangerHigh ? danger : imminent ? warm : cool;
  const wet = dangerHigh ? .22 : imminent ? .125 : covered ? .023 : .072;
  const results: PropGroup[] = [];
  for (let band = 0; band < 3; band++) {
    const z = -1.85 + band * 2.78;
    const boxes = [craft(0, .033, z, 9.68, wet, 2.756, dangerHigh ? 0x4b778f : imminent ? 0x366e82 : 0x3d6874, 'water')];
    if (!covered) for (let i = 0; i < 3; i++) {
      const wave = reduced ? 0 : Math.sin(tick * (dangerHigh ? .103 : .04) + i * .9 + band * .8);
      boxes.push(craft((i - 1) * 2.59 + wave * .40, wet + .046, z + wave * .32, dangerHigh ? 2.37 : 1.44, .013,
        dangerHigh ? .13 : .047, dangerHigh ? 0x809eaa : 0x619694, 'water', 'dressed'));
    }
    results.push({ ...vaultGroup(`tide-water-${band}`, 0, z, boxes), groundEffect: true });
  }
  for (const z of [-3.24, 5.1]) {
    const lights = [-4, -2, 0, 2, 4].flatMap(x => chevron(x, z, .94, tint, wet + .066, z > 0));
    results.push({ ...vaultGroup(`signal-crossing-${z}`, 0, z, lights, .21), groundEffect: true });
    for (const x of [-4.85, 4.85]) results.push(vaultGroup(`signal-post-${x}-${z}`, x, z, [craft(x, .13, z, .26, .48, .26, vaultMetal.slate, 'stone', 'dressed'),
      craft(x, .55, z, .18, .20, .18, tint, 'lamp', 'outcrop')]));
  }
  return results;
}

export function animalRoomArt(state: RoomsState, tick: number, reduced: boolean): PropGroup[] {
  const { sluice, keep, bell, hearth } = animalStations;
  const { aidReady, stage, pup, spillHeldUntil, spillReadyAt, snackReadyAt, shelter } = state.animal;
  const tea = tick >= snackReadyAt ? 0xb9da95 : quiet;
  const { x, z } = keep;
  const keeper = [craft(x, .01, z, 1.71, .21, 1.28, slate, 'stone', 'dressed'),
    craft(x, .22, z, 1.30, .57, .94, bronze, 'timber', 'dressed'),
    craft(x, .77, z, 1.46, .13, .90, silver, 'timber', 'dressed')];
  for (let i = 0; i < 4; i++) keeper.push(craft(x + (i - 1.5) * .29, .88, z + (i % 2 ? .09 : -.11), .23, .27 - i * .03, .31,
    i % 2 ? shade(tea, .86) : tea, 'cloth', 'outcrop', i * .36));
  const rung = aidReady ? warm : cool, covered = tick < spillHeldUntil;
  const ring = [craft(bell.x, -.002, bell.z, 1.20, .23, .97, slate, 'stone', 'dressed'),
    craft(bell.x, .22, bell.z, .27, 1.45, .27, bronze, 'tile', 'dressed'),
    craft(bell.x + .34, 1.6, bell.z, .91, .12, .28, bronze, 'tile', 'dressed'),
    craft(bell.x + .69, 1.15, bell.z, .34, .48, .36, rung, 'lamp', 'outcrop')];
  const result = [...crossing(roomTide(state, tick), tick, reduced),
    wheelArt('grotto-diversion', sluice.x, sluice.z, covered ? 2.38 : .53, covered ? cool : tick < spillReadyAt ? quiet : violet),
    vaultGroup('saltleaf', x, z, keeper), vaultGroup('arrival-bell', bell.x, bell.z, ring),
    vaultGroup('hearth-lamp', hearth.x, hearth.z, [-1, 1].flatMap(side => {
      const x = hearth.x + side * 2.24, z = hearth.z -.17;
      return [craft(x, 1.71, z, .36, .47, .38, stage === 2 ? cool : warm, 'lamp', 'outcrop'),
        craft(x, 2.12, z, .59, .15, .59, bronze, 'tile', 'dressed')];
    }), 1.25)];
  for (const [i, at] of animalShelters.entries()) {
    const isShelter = Math.hypot(shelter.x - at.x, shelter.z - at.z) < 1;
    const highlight = pup.behavior === 'retreat' && isShelter ? danger : isShelter ? cool : 0xa7a49c;
    result.push(vaultGroup(`shelter-trail-${i}`, at.x, at.z, chevron(at.x, at.z + .98, .94, highlight, .174)));
  }
  return result;
}
