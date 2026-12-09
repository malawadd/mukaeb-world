import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { glassbackBrace } from './glassbackWork';
import { glassbackBeats, glassbackLayout as at, glassbackSides, type GlassbackState } from './glassbackLayout';
import { beam, beamAt, chevron, inlay, rock } from './orchardArtKit';
import { glassbackFigure, type GlassbackPose } from './lanternArtFauna';
import { glassGrowth, lanternColors as p, lanternGroup, lanternLens, type Fixture } from './lanternArtKit';
import { straightMatronRails } from './lanternArtRails';
import { lanternTram } from './lanternArtTram';
import { lanternPackedTrays } from './lanternRailState';

const flat = () => 0;
const tones = { west: p.frost, east: p.amber };

function dens() {
  return glassbackSides.map((side, i) => {
    const spot = at.dens[side], sign = i ? 1 : -1, x = spot.x + sign * 1.8, z = spot.z - 1.15;
    const boxes = [craft(x, 0, z - .22, 3.6, 3.61, .15, p.dark, 'stone', 'dressed'),
      ...rock(x - 2.05, -.14, z - .17, 1.40, 4.33, 1.98, 0x548287, i + 12),
      ...rock(x + 2.02, -.10, z - .17, 1.35, 4.89, 1.81, 0x628a8b, i + 29),
      ...glassGrowth({ x: x - 1.99, y: .08, z: z + .64 }, 1.69, p.jade, 64 + i, 4),
      ...glassGrowth({ x: x + 1.90, y: .03, z: z + .48 }, 1.61, p.cobalt, 43 + i, 4)];
    for (let n = 0; n < 7; n++) {
      const dx = (n - 3) * .59, y = 3.32 + 1.12 * Math.sqrt(1 - (dx / 2.18) ** 2);
      boxes.push(craft(x + dx, y, z, .78, .57, 1.42, shade(p.teal, .82 + hash(n, i, 52) * .27), 'stone', 'outcrop'));
    }
    return lanternGroup(`den-${side}`, { x, z }, boxes, 2.2);
  });
}

function passagePanels() {
  return glassbackSides.flatMap(side => {
    const { x, z } = at.panels[side], sign = side === 'east' ? 1 : -1, tint = tones[side];
    const support = x + sign * 1.14, post = x + sign * 1.85;
    const boxes = [craft(support, .013, z, 1.39, .30, 1.09, p.slate, 'stone', 'dressed'),
      craft(support, .32, z, 1.03, .68, .77, p.ochre, 'timber', 'dressed'),
      craft(support, .98, z, 1.41, .15, 1.03, p.brass, 'tile', 'dressed'),
      craft(post, .08, z - .46, .26, 2.34, .27, p.wood, 'timber', 'dressed'),
      ...lanternLens({ x: post, y: 2.42, z: z - .46 }, tint, 1.07)];
    const marker = inlay({ x, z }, flat, tint, .88, 13);
    marker.push(...chevron({ x, z: z + 1.24 }, Math.PI, flat, tint, .76));
    return [lanternGroup(`matron-${side}-shutter-plinth`, { x, z }, boxes, .94),
      lanternGroup(`matron-${side}-shutter-marker`, { x, z }, marker, .03, true)];
  });
}

export function matronStatic() {
  const wake = at.apron, { recovery, supply } = at;
  const apron: CubeArt[] = [];
  for (let i = 0; i < 16; i++) {
    const x = -15 + i * 2;
    if (Math.abs(x) <= 1.01) continue;
    apron.push(craft(x, .02, wake, 1.72, .053, .235, p.jade, 'tile', 'dressed'));
    if (i % 3 === 0) apron.push(...chevron({ x, z: wake + .81 }, 0, flat, p.jade, .42));
  }
  const recoveryBits = [craft(recovery.x, .032, recovery.z, 1.46, .095, 1.10, p.slate, 'stone', 'dressed'),
    craft(recovery.x, .14, recovery.z + .16, .72, .42, .48, p.wood, 'timber', 'dressed'),
    beam({ x: recovery.x - .31, y: .46, z: recovery.z }, { x: recovery.x + .45, y: .85, z: recovery.z }, .11, .10, p.brass, 'tile')];
  const stock = [craft(supply.x, .021, supply.z, 1.51, .15, 1.13, p.slate, 'stone', 'dressed'),
    craft(supply.x, .16, supply.z, 1.16, .42, .79, p.wood, 'timber', 'dressed'),
    craft(supply.x, .58, supply.z, 1.45, .11, .97, p.ochre, 'timber', 'dressed')];
  const saltRim = glassbackSides.flatMap((side, i) => [-7.6, -.15, 4.7].map((z, j) => {
    const x = i ? 14.72 : -14.72, t = { x, z };
    return lanternGroup(`matron-rim-${side}-${j}`, t,
      [...rock(x, -.16, z, 2.19, .55, 2.8, p.teal, i + j * 5), ...glassGrowth({ ...t, y: .41 }, .93 + .44 * j, p.jade, i + j * 17, 4)], .64);
  }));
  return [straightMatronRails(), ...dens(), ...passagePanels(), ...saltRim,
    lanternGroup('matron-apron', { x: 0, z: wake }, apron, .04, true),
    lanternGroup('matron-recovery-crank', recovery, recoveryBits, .42), lanternGroup('matron-supply-bench', supply, stock, .42)];
}

export const matronFixtures: Fixture[] = [
  ...glassbackSides.map(side => ({ at: { ...at.panels[side], x: at.panels[side].x + (side === 'east' ? 1.14 : -1.14) },
    halfWidth: .57, halfDepth: .43, height: 1.12 })),
  { at: at.supply, halfWidth: .64, halfDepth: .45, height: .69 },
];

function bellProps(state: GlassbackState) {
  const { bells, work } = glassbackBeats[state.beat], finished = state.phase === 'clear';
  if (finished) return [];
  const props: PropGroup[] = [];
  for (const side of glassbackSides) {
    const b = bells[side], pad = at.panels[side], lit = state.lit === side, tint = tones[side];
    const ringing = state.lure === side && (state.phase === 'listening' || state.phase === 'locked');
    const leverX = pad.x + (side === 'east' ? 1.14 : -1.14), leverShift = lit ? .41 : -.19;
    const boxes = [craft(b.x, .016, b.z, 1.18, .20, .98, p.slate, 'stone', 'dressed'),
      craft(b.x + .47, .21, b.z, .17, 1.64, .19, p.wood, 'timber', 'dressed'),
      craft(b.x - .47, .21, b.z, .17, 1.64, .19, p.wood, 'timber', 'dressed'),
      craft(b.x, 1.84, b.z, 1.12, .18, .32, p.copper, 'tile', 'dressed'),
      craft(b.x, 1.29, b.z, .47, .54, .45, ringing ? tint : p.brass, ringing ? 'lamp' : 'tile', 'outcrop'),
      craft(b.x, 1.17, b.z, .65, .17, .61, lit ? tint : p.copper, 'tile', 'dressed'),
      craft(b.x, 1.05, b.z, .105, .19, .09, p.dark, 'tile'),
      beam({ ...pad, x: leverX, y: 1.1 }, { x: leverX + leverShift, y: 1.60, z: pad.z + .26 }, .103, .104, p.brass, 'tile'),
      craft(leverX + leverShift, 1.53, pad.z + .263, .30, .15, .18, lit ? tint : p.slate, 'lamp', 'dressed')];
    const ground = inlay(b, flat, lit ? tint : shade(tint, .72), 1.10, 14);
    if (lit) ground.push({ ...beamAt(pad, b, flat, .082, tint, 'lamp', .038), alpha: .81 });
    if (ringing) ground.push(...inlay(b, flat, tint, 1.46, 19));
    props.push(lanternGroup(`matron-${side}-active-bell`, b, boxes, 1.12), lanternGroup(`matron-${side}-echo`, b, ground, .038, true));
  }
  const sites = state.beat === 1 ? glassbackSides.map(side => ({ side, point: work[side] })) : [{ side: 'west' as const, point: work.west }];
  for (const { side, point } of sites) {
    const { x, z } = point, open = state.phase === 'opening' && (state.beat !== 1 || state.lure === side);
    const body = state.beat === 1 ? glassGrowth({ ...point, y: .023 }, open ? .82 : 1.38, open ? p.jade : p.cobalt, 19, 5)
      : [craft(x, .028, z, 1.61, .19, .76, p.slate, 'stone', 'dressed'),
        craft(x, .18, z, 1.35, .27, .56, p.copper, 'tile', 'dressed')];
    const marker = inlay(point, flat, open ? p.jade : p.amber, open ? 1.15 : .77, 16);
    if (open) body.push(craft(x, state.beat === 1 ? .45 : .43, z + .23, .44, .22, .32, p.jade, 'lamp', 'dressed'));
    if (open && state.beat !== 1) {
      body.push(craft(x, .38, z + .23, .16, .85, .16, p.copper, 'tile', 'dressed'),
        craft(x, 1.24, z + .23, .42, .16, .31, p.frost, 'lamp', 'dressed', Math.PI / 4));
      for (const sign of [-1, 1]) marker.push(...chevron({ x: x + sign * 1.78, z }, -sign * Math.PI / 2, () => .07, p.frost, .82));
    }
    props.push(lanternGroup(`matron-release-${side}`, point, body, .45),
      lanternGroup(`matron-work-ring-${side}`, point, marker, .043, true));
  }
  return props;
}

function chargeLane(state: GlassbackState, reduced: boolean) {
  const lane = state.threat;
  if (!lane) return [];
  const { from, to, width } = lane, dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz);
  if (length < .05) return [];
  const nx = dz / length, nz = -dx / length, yaw = Math.atan2(dx, dz);
  const charge = state.phase === 'charge', locked = state.phase === 'locked';
  const tint = charge ? p.peril : p.amber, drift = (state.tick - state.phaseStarted) * .27;
  const boxes: CubeArt[] = [{ ...beamAt(from, to, flat, width * 2, tint, 'lamp', .054), alpha: charge ? .25 : locked ? .20 : .105 }];
  for (const sign of [-1, 1]) {
    const offset = (point: Point) => ({ x: point.x + nx * width * sign, z: point.z + nz * width * sign });
    boxes.push(beamAt(offset(from), offset(to), flat, locked ? .12 : .084, tint, 'lamp', .069));
  }
  for (let i = 1; i < Math.min(12, length + 3); i++) {
    const f = i / Math.min(12, length + 3), point = { x: from.x + dx * f, z: from.z + dz * f };
    boxes.push(...chevron(point, yaw, () => .059, tint, locked ? .82 : .58));
  }
  if (charge && !reduced) for (let i = 0; i < 13; i++) {
    const side = (i - 6) * width * .131, back = hash(i, 19, 29) * 2.2 - .20;
    const x = state.matron.x - dx / length * back + nx * side, z = state.matron.z - dz / length * back + nz * side;
    boxes.push({ ...craft(x, .14 + Math.abs(Math.sin(i + drift)) * .33, z, .28, .34, .24,
      i % 2 ? p.cream : p.peril, 'salt', 'outcrop', yaw + i * .25), alpha: .77 });
  }
  return [lanternGroup('matron-echo-charge', from, boxes, .043, true)];
}

const poses: Record<GlassbackState['phase'], GlassbackPose> = {
  setup: 'idle', listening: 'listening', locked: 'locked', charge: 'charge', opening: 'opening', calming: 'calm', recover: 'listening', clear: 'hidden',
};

export function matronMotion(state: GlassbackState, reduced: boolean): PropGroup[] {
  const frac = Math.min(1, Math.max(0, (state.tick - state.phaseStarted) / Math.max(1, state.until - state.phaseStarted)));
  const shade = state.phase === 'calming' || state.phase === 'clear' ? p.jade : p.teal;
  const monster = glassbackFigure('matron', state.matron, 1.35, poses[state.phase], state.tick, frac, reduced, shade);
  const pad = glassbackBrace(state), padded = state.dampedUntil > state.tick;
  const freight = lanternTram({ ...state.tram, y: state.tram.y + .042, yaw: Math.PI }, {
    loaded: lanternPackedTrays(state.options.sealSlot ?? 'left'), carry: {}, ballast: state.options.load === 'ballast', strap: padded ? 100 : state.options.strap ?? 67,
    integrity: Math.max(1, Math.ceil(state.tram.integrity / 34)),
  }, reduced ? .30 : state.tram.z * 2.1, false, state.phase === 'recover');
  const recovery = state.phase === 'recover' ? [lanternGroup('matron-recover-signal', at.recovery,
    inlay(at.recovery, flat, p.peril, 1.09, 17), .038, true)] : [];
  const supply = state.supply === 'available' ? [lanternGroup('matron-orchard-supply', at.supply,
    state.options.orchard === 'reserve' ? glassGrowth({ ...at.supply, y: .69 }, .48, p.jade, 48, 4)
      : [craft(at.supply.x, .69, at.supply.z, .81, .27, .70, p.cream, 'cloth', 'dressed')], .85)] : [];
  const damper = state.phase === 'setup' || state.phase === 'listening' ? [lanternGroup('matron-damper', pad,
    inlay(pad, flat, padded ? p.jade : p.amber, .83, 13), .034, true)] : [];
  return [monster, freight, ...bellProps(state), ...chargeLane(state, reduced), ...recovery, ...supply, ...damper];
}
