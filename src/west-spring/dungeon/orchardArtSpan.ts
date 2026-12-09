import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam, chevron, inlay, nurseryLantern, orchardGroup, orchardPigments as p, reedClump, rock, type OrchardArtPlayer } from './orchardArtKit';
import { orchardFooting, orchardSpanStations as stations, orchardWash as wash, type SpanAnchor, type SpanRoute } from './orchardRoomsLayout';

export type SpanVisual = {
  tension: number;
  strain: number;
  load: 'light' | 'heavy';
  brace: SpanAnchor | null;
  route: SpanRoute | null;
  basket: Point & { y?: number; carrier: string | null; snagged: boolean; tilt: number };
};

const height = (x: number, z: number) => orchardFooting('span', x, z);
const deckCap = (x: number, z: number) => height(x, z) - .062;

function planking() {
  const boxes: CubeArt[] = [], width = 2 * wash.deckHalfWidth, span = 2 * wash.deckApproach;
  for (let i = 0; i < 22; i++) {
    const a = -wash.deckApproach + span * i / 22, b = a + span / 22, z = (a + b) * .5;
    const slant = height(0, b) - height(0, a);
    const plank = i % 6 === 0 ? p.pale : shade(p.wood, .91 + hash(i, 16, 26) * .31);
    boxes.push({ ...craft(0, height(0, z) - .116, z, width, .116, (b - a) * .92, plank, 'timber',
      'dressed', (hash(i, 19, 22) - .5) * .024), riseZ: slant });
    for (const side of [-1, 1]) {
      const x = side * 1.40;
      boxes.push(craft(x, height(x, z) + .004, z, .085, .023, .085, p.brass, 'tile', 'dressed'));
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 1.38;
    for (const [z, next] of [[-6.5, -3.2], [-3.2, 3.2], [3.2, 6.5]]) {
      const a = { x, z, y: deckCap(x, z) - .10 }, b = { x, z: next, y: deckCap(x, next) - .1 };
      boxes.push(beam(a, b, .29, .15, p.root));
    }
    for (const z of [-6.15, -3.47, 0, 3.47, 6.15]) {
      const rail = side * 1.72;
      boxes.push(craft(rail, .18, z, .28, height(x, z) + .98, .31, p.root, 'timber', 'dressed'),
        craft(rail, height(x, z) + .94, z, .405, .11, .43, p.brass, 'tile', 'dressed'));
    }
  }
  return orchardGroup('span-deck', { x: 0, z: 0 }, boxes, .32);
}

function mast(x: number, z: number) {
  const boxes = [craft(x, -.03, z, 1.08, .22, 1.18, p.basalt, 'stone', 'dressed'),
    craft(x, .19, z, .61, 4.08, .58, p.root, 'timber', 'dressed'),
    craft(x, 3.88, z, .78, .21, .74, p.copper, 'tile', 'dressed'),
    craft(x, 4.20, z, .86, .14, .78, p.pale, 'tile', 'dressed')];
  for (const slope of [-1, 1]) boxes.push(beam({ x, y: .32, z: z + slope * .96 }, { x, y: 2.75, z }, .29, .27, p.wood));
  return boxes;
}

function routes() {
  const rails: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const z = side * 4.13, boxes = [...mast(-2.34, z), ...mast(2.34, z)];
    boxes.push(beam({ x: -2.34, y: 4.15, z }, { x: 2.34, y: 4.15, z }, .40, .29, p.root));
    boxes.push(...nurseryLantern({ x: -1.83, y: 2.91, z }, p.pale, .75),
      ...nurseryLantern({ x: 1.83, y: 2.91, z }, p.pale, .75));
    rails.push(orchardGroup(`span-masts-${side}`, { x: 0, z }, boxes, 2.0));
  }
  const going: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const tint = side > 0 ? p.pale : p.fern;
    for (const z of [5.4, 7.45, 11.45, 13.3]) going.push(...chevron({ x: 0, z: side * z }, Math.PI, height, tint, .72));
    for (const z of [5.1, 7.2, 11.15]) going.push(...chevron({ x: 10.6, z: side * z }, Math.PI, height, p.glow, .70));
  }
  for (const x of [4.92, 6.80, 8.95, 10.60]) going.push(...chevron({ x, z: 10.3 }, Math.PI / 2, height, p.glow));
  for (const x of [7.7, 4.94, 2.57]) going.push(...chevron({ x, z: -9.58 }, -Math.PI / 2, height, p.glow));
  rails.push(orchardGroup('span-trails', { x: 0, z: 0 }, going, 0, true));
  return rails;
}

function washBanks() {
  const banks: PropGroup[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 12; i++) {
    const x = -14.85 + 2.61 * i, z = side * (3.05 + hash(side, i, 556) * .16);
    if (Math.abs(x) < 2.30 || x > 7.65 && x < 13.50) continue;
    const blocks = rock(x, -1.0, z, 2.85, .97, .99, shade(p.basalt, .91 + hash(i, side, 33) * .22), i * 12 + side);
    if (i % 3 !== 1) blocks.push(...reedClump(x + .24, -.10, z + side * .39, .60 + hash(i, side, 11) * .51, i, i % 4 === 0));
    banks.push(orchardGroup(`span-river-edge-${side}-${i}`, { x, z }, blocks));
  }
  for (const side of [-1, 1]) {
    const x = side > 0 ? wash.bankEast + .12 : wash.bankWest - .12, boxes: CubeArt[] = [];
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * .98;
      boxes.push(craft(x, -1.16, z, .55, 1.18 + hash(i, side, 69) * .12, .96, p.basalt, 'stone', 'outcrop'),
        craft(x - side * .05, -.05, z, .48, .23, .85, shade(p.teal, .91 + hash(i, side, 56) * .28), 'stone', 'dressed'));
    }
    for (const z of [-3.91, 3.91]) boxes.push(...nurseryLantern({ x, y: .06, z }, p.glow, .81));
    banks.push(orchardGroup(`span-causeway-${side}`, { x, z: 0 }, boxes));
  }
  return banks;
}

function tools() {
  const winch = stations.winch, jig = stations.jig, drop = stations.cradle, basket = stations.basket;
  const stops = [{ id: 'start', at: basket, tone: p.pale }, { id: 'delivery', at: drop, tone: p.glow },
    { id: 'catch', at: stations.catch, tone: p.warning }];
  const boxes = [craft(winch.x, .02, winch.z, 2.10, .25, 1.50, p.basalt, 'stone', 'dressed'),
    craft(winch.x, .27, winch.z, 1.35, .80, .96, p.root, 'timber', 'dressed'),
    craft(winch.x, 1.07, winch.z, 1.02, .43, .46, p.copper, 'tile', 'dressed'),
    craft(winch.x, .55, winch.z + .53, 1.18, .41, .10, p.ink, 'tile', 'dressed'),
    ...nurseryLantern({ x: winch.x - .79, y: .22, z: winch.z - .50 }, p.pale, .62)];
  const scales = [craft(jig.x, .01, jig.z, 1.72, .22, 1.64, p.basalt, 'stone', 'dressed'),
    craft(jig.x, .23, jig.z, .52, .47, .55, p.copper, 'tile', 'dressed'),
    craft(jig.x, .70, jig.z, 1.58, .11, 1.28, p.wood, 'timber', 'dressed')];
  for (const side of [-1, 1]) scales.push(craft(jig.x + .49 * side, .80, jig.z, .37,
    .16, 1.11, side === -1 ? p.pale : p.teal, 'tile', 'dressed'));
  return [orchardGroup('span-winch-base', winch, boxes, .5), orchardGroup('span-load-jig', jig, scales, .46), ...stops.map(stop => {
    const { x, z } = stop.at;
    const base = inlay(stop.at, height, stop.tone, .88, 10);
    for (const side of [-1, 1]) base.push(craft(x + side * .74, .014, z, .18, .39, 1.6, p.root, 'timber', 'dressed'));
    base.push(craft(x, .018, z, 1.33, .060, 1.40, p.pale, 'cloth', 'dressed'));
    return orchardGroup(`span-cradle-${stop.id}`, stop.at, base, .20);
  })];
}

export function orchardSpanArt() {
  return [planking(), ...routes(), ...washBanks(), ...tools()];
}

function haulRopes(state: SpanVisual, tick: number, reduced: boolean): PropGroup[] {
  const boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = 1.73 * side;
    const sway = reduced ? 0 : Math.sin(tick * .055 + side) * .023 * state.strain;
    for (let i = 0; i < 14; i++) {
      const z = -4.15 + .592 * i, next = z + .592;
      const rise = (at: number) => 3.89 - (1 - Math.min(1, Math.abs(at) / 4.15) ** 2) * (1.10 - state.tension * .19);
      boxes.push(beam({ x, y: rise(z) + sway * .07, z }, { x, y: rise(next) + sway * .07, z: next },
        .084, .079, state.strain > 71 ? p.warning : p.reed, 'cloth'));
      if (i % 2 === 0) boxes.push(beam({ x, y: height(side * 1.55, z) + .04, z },
        { x, y: rise(z), z: z + .071 }, .076, .069, p.reed, 'cloth'));
    }
  }
  return [orchardGroup('span-live-rope', { x: 0, z: 0 }, boxes, 2.46),
    ...(['near', 'far'] as const).map(side => {
      const at = stations[side], ready = state.brace === side, base = height(at.x, at.z);
      const parts = [craft(at.x, base, at.z, .83, .28, .72, p.basalt, 'stone', 'dressed'),
        craft(at.x, base + .28, at.z, .31, .42, .36, p.copper, 'tile', 'dressed'),
        craft(at.x, base + .64, at.z, .20, .20, .24, ready ? p.glow : p.pale, 'lamp', 'dressed')];
      if (ready) parts.push(beam({ ...at, y: base + .66 }, { x: -1.72, y: 2.87, z: at.z }, .139, .117, p.glow, 'cloth'));
      return orchardGroup(`span-tie-${side}`, at, parts, .31);
    })];
}

function spanBasket(state: SpanVisual, player: OrchardArtPlayer, tick: number, reduced: boolean) {
  const { carrier, snagged, tilt } = state.basket, yaw = player.yaw ?? Math.PI;
  const at = state.basket;
  const x = at.x + (carrier ? Math.sin(yaw) * .79 : 0), z = at.z + (carrier ? Math.cos(yaw) * .79 : 0);
  const grounded = at.y ?? height(at.x, at.z);
  const drift = carrier && !reduced ? Math.sin(tick * .125) * .055 + Math.sin(tick * .16) * state.strain / 1300 : 0;
  const y = grounded + (carrier ? .73 : .085), c = state.load === 'heavy' ? p.teal : p.fern;
  const boxes: ReturnType<typeof craft>[] = [craft(x + drift, y, z, 1.04, .09, .76, p.root, 'timber', 'dressed', yaw),
    craft(x + drift, y + .09, z, 1.2, .37, .89, p.reed, 'cloth', 'outcrop', yaw),
    craft(x + drift, y + .37, z, 1.31, .10, .99, p.brass, 'timber', 'dressed', yaw)]
    .map(box => ({ ...box, riseX: tilt * .175 }));
  for (let i = 0; i < (state.load === 'heavy' ? 4 : 3); i++) {
    const dx = (i % 2 - .5) * .54, dz = (Math.floor(i / 2) - .43) * .37;
    boxes.push(craft(x + drift + dx, y + .43, z + dz, .43, .17 + .04 * i, .35,
      i % 2 ? c : shade(c, .87), 'cloth', 'outcrop', .13 * (i - 1)));
  }
  if (snagged) boxes.push(...inlay({ x, z }, height, p.warning, .71, 8));
  return orchardGroup('span-basket-load', { x, z }, boxes, y + .18);
}

export function spanEffects(state: SpanVisual, player: OrchardArtPlayer, tick: number, reduced: boolean): PropGroup[] {
  const angle = state.tension * .65 + (reduced ? 0 : Math.sin(tick * .088) * .015), at = stations.winch;
  const gauge = Array.from({ length: 4 }, (_, i) =>
    craft(at.x + (i - 1.5) * .24, .66, at.z + .60, .16, .22, .05,
      i === state.tension ? p.glow : p.basalt, i === state.tension ? 'lamp' : 'tile', 'dressed'));
  gauge.push(beam({ x: at.x, y: 1.51, z: at.z }, { x: at.x + Math.sin(angle) * .76,
    y: 1.7, z: at.z + Math.cos(angle) * .76 }, .19, .14, state.strain > 71 ? p.warning : p.brass, 'tile'));
  const water: CubeArt[] = [];
  for (let i = 0; i < 17; i++) {
    const x = -15.6 + ((i * 3.27 + (reduced ? 0 : tick / 52)) % 30.9), z = (i % 4 - 1.5) * 1.45;
    if (Math.abs(x) < 1.9 || x > 7.75 && x < 13.45) continue;
    water.push({ ...craft(x, -.873, z, .92 + hash(i, 8, 56) * .41, .018, .059,
      i % 3 === 2 ? p.cold : p.teal, 'water', 'dressed', (hash(i, 3, 15) - .5) * .08), alpha: .45 });
  }
  return [...haulRopes(state, tick, reduced), spanBasket(state, player, tick, reduced),
    orchardGroup('span-tension-gauge', at, gauge, .91), orchardGroup('span-silt-ripples', { x: 0, z: 0 }, water, -.87, true)];
}
