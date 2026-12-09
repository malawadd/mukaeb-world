import type { Position } from '../../free-roam/sim/types';
import { orchardCrossing, orchardDistance, orchardFooting, orchardLimit, orchardNear, orchardSpanStations as stations, orchardWash,
  type OrchardActor, type OrchardRoomGuide, type SpanAnchor, type SpanRoute } from './orchardRoomsLayout';

type Tension = 0 | 1 | 2 | 3;
type Basket = Position & { carrier: string | null; snagged: boolean; tilt: number };
export type OrchardSpanState = {
  load: 'light' | 'heavy';
  dry: boolean;
  tension: Tension;
  brace: SpanAnchor | null;
  strain: number;
  basket: Basket;
  lane: SpanRoute | null;
  route: SpanRoute | null;
  helper: boolean;
  braceOrder: { anchor: SpanAnchor; at: number } | null;
  delivered: boolean;
  faults: number;
  notice: string;
};

const washEdge = orchardWash.halfDepth;
const tensionNames = ['Slack', 'Single mark', 'Double mark', 'Locked'] as const;
const nextMark = (tension: Tension) => ((tension + 1) % 4) as Tension;
const targetMark = (span: OrchardSpanState) => span.load === 'heavy' ? 2 : 1;
const stance = (z: number): SpanAnchor => z > .35 ? 'near' : 'far';
const restBasket = (point: { x: number; z: number }, snagged = false): Basket =>
  ({ ...point, y: orchardFooting('span', point.x, point.z), carrier: null, snagged, tilt: 0 });

export function createOrchardSpan(dry: boolean): OrchardSpanState {
  return { load: dry ? 'light' : 'heavy', dry, tension: 0, brace: null, strain: 0, basket: restBasket(stations.basket),
    lane: null, route: null, helper: false, braceOrder: null, delivered: false, faults: 0,
    notice: dry ? 'The basket is dry. Carry it along the east bank, or set a single mark and brace the center span.'
      : 'The basket is wet and heavy. The east bank has solid footing. For the span, use the double mark or drain the load on the jig.' };
}

type Station = 'basket' | 'winch' | 'jig' | SpanAnchor | 'cradle';
function spanStation(span: OrchardSpanState, actor: OrchardActor): Station | null {
  const at = { ...stations, basket: span.basket };
  const available: Station[] = ['winch', 'near', 'far'];
  if (!span.basket.carrier) available.push('basket');
  if (span.basket.carrier === actor.id) available.push(span.route ? 'cradle' : 'jig');
  let nearest: Station | null = null, limit = 2.05;
  for (const id of available) {
    const distance = orchardDistance(actor, at[id]);
    if (distance > limit || Math.abs(actor.y) > 2) continue;
    nearest = id;
    limit = distance;
  }
  return nearest;
}

function operateStation(span: OrchardSpanState, actor: OrchardActor, station: Station): OrchardSpanState {
  switch (station) {
    case 'basket': return { ...span, basket: { ...span.basket, carrier: actor.id, snagged: false }, strain: 0,
      notice: span.basket.snagged ? 'The basket is free. The winch and anchors kept their settings.' : 'Basket raised. Aim for the east bank or check the winch marks for the deck.' };
    case 'winch': {
      const tension = nextMark(span.tension);
      return { ...span, tension, notice: `${tensionNames[tension]} set. This basket calls for the ${tensionNames[targetMark(span)].toLowerCase()}.` };
    }
    case 'jig': {
      const load = span.load === 'light' && !span.dry ? 'heavy' : 'light';
      return { ...span, load, strain: 0,
        notice: load === 'light' ? 'Water drained from the tray and the roots stayed in their slings. Use the single mark.'
          : 'Water returned to the trays. Use the double mark.' };
    }
    case 'near': case 'far':
      return { ...span, brace: station, helper: false, braceOrder: null, notice: `Brace seated in the ${station} socket.` };
    case 'cradle': return { ...span, delivered: true, basket: restBasket(stations.cradle), notice: span.route === 'span'
      ? 'Basket seated. The lashed bridge leaves the raised approach to the engine open.'
      : 'Basket seated. You brought an unused brace for the lower engine footing.' };
  }
}

function availableHelp(actor: OrchardActor) {
  return actor.z > washEdge || actor.z < -washEdge;
}

function spanHelp(span: OrchardSpanState, party: readonly OrchardActor[], tick: number): OrchardSpanState {
  if (party.length > 1 && span.helper) return { ...span, helper: false, braceOrder: null };
  const actor = party.length === 1 ? party[0] : undefined;
  if (actor?.cast && availableHelp(actor)) {
    const helper = !span.helper;
    return { ...span, helper, braceOrder: helper ? { anchor: stance(actor.z), at: tick + 38 } : null,
      notice: helper ? 'The climber is seating the brace and will move the line as the basket crosses.' : 'You recalled the climber. The last brace stays seated.' };
  }
  if (span.braceOrder && tick >= span.braceOrder.at) {
    const brace = span.braceOrder.anchor;
    return { ...span, brace, braceOrder: null, notice: `Climber seated the ${brace} brace.` };
  }
  if (span.helper && !span.braceOrder && span.basket.carrier) {
    const target = stance(span.basket.z);
    if (target !== span.brace) return { ...span, braceOrder: { anchor: target, at: tick + 28 } };
  }
  return span;
}

function moveBasket(span: OrchardSpanState, party: readonly OrchardActor[]): OrchardSpanState {
  if (!span.basket.carrier || span.delivered) return span;
  const carrier = party.find(actor => actor.id === span.basket.carrier);
  if (!carrier) return { ...span, basket: restBasket(span.basket), notice: 'The basket was set down when its hauler left.' };
  const { x, y, z } = carrier;
  const inside = Math.abs(z) < washEdge, crossing = orchardCrossing(x, .37);
  const entered = inside && span.basket.z >= washEdge ? crossing : span.lane;
  const crossed = entered && z <= -washEdge && span.basket.z > -washEdge ? entered : null;
  const run = carrier.run && orchardDistance(carrier, span.basket) > .02;
  const tensionError = Math.abs(span.tension - targetMark(span));
  const unbraced = span.brace !== stance(z);
  let rate = -1.55;
  if (inside && crossing === 'span') {
    const added = tensionError * 1.12 + (unbraced ? span.load === 'heavy' ? 1.16 : .71 : 0)
      + (run ? .84 : 0) + (Math.abs(x) > 1.02 ? .52 : 0);
    if (added) rate = added;
  }
  if (inside && crossing === 'bank') {
    if (run && span.load === 'heavy') rate = 1.03 + (Math.abs(x - 10.6) > 1.5 ? 1.13 : 0);
  }
  const strain = orchardLimit(span.strain + rate, 0, 100);
  if (strain >= 100) {
    return { ...span, strain: 0, lane: null, route: null, basket: restBasket(stations.catch, true), faults: span.faults + 1,
      notice: 'The tray swung into the yellow catch cradle on the south bank. Free it and adjust the tension or take the bank.' };
  }
  const tilt = (strain / 100) * .35 * (x < .04 ? -1 : 1);
  return { ...span, basket: { ...span.basket, x, y, z, tilt }, strain,
    lane: inside ? entered : null, route: crossed ?? span.route,
    notice: crossed ? 'Crossing clear. Set the basket in the north cradle.' : strain > 67
      ? crossing === 'bank' ? 'The tray is sliding. Slow down and stay on the center of the bank.'
        : 'The line is straining. Match the load mark, brace the lead or back out.' : span.notice };
}

export function stepOrchardSpan(previous: OrchardSpanState, party: readonly OrchardActor[], tick: number) {
  let span = spanHelp(previous, party, tick);
  const used = new Set<Station>();
  for (const actor of party) {
    if (!actor.interact) continue;
    const station = spanStation(span, actor);
    if (!station || used.has(station)) continue;
    used.add(station);
    span = operateStation(span, actor, station);
  }
  return moveBasket(span, party);
}

export function orchardSpanGuide(span: OrchardSpanState, actor: OrchardActor, partySize: number): OrchardRoomGuide {
  const station = spanStation(span, actor);
  const prompts: Record<Station, string> = {
    basket: span.basket.snagged ? 'Free the basket from the catch' : 'Lift the root basket',
    winch: `Set winch to ${tensionNames[nextMark(span.tension)].toLowerCase()}`,
    jig: span.load === 'heavy' ? 'Drain the water trays' : span.dry ? 'Check the drained trays' : 'Return water to the trays',
    near: 'Seat the brace in the near socket', far: 'Seat the brace in the far socket', cradle: 'Set the basket in the north cradle',
  };
  return { objective: span.basket.snagged ? 'Recover the basket from the yellow catch cradle.' : span.route
    ? 'Deliver the basket to the marked north cradle.' : span.basket.carrier
      ? 'Cross by the winched center deck or the solid east bank.' : 'Lift the marked root basket.',
    detail: `${span.load === 'light' ? 'Dry load' : 'Wet load'} · ${tensionNames[span.tension]} / ${tensionNames[targetMark(span)]} · ${span.brace ?? 'no'} brace · Strain ${Math.round(span.strain)}%`,
    notice: span.notice, prompt: station ? prompts[station] : null, warning: span.strain > 61 || span.basket.snagged,
    tool: partySize < 2 && availableHelp(actor) && !span.route ? span.helper ? 'Recall climber' : 'Call climber' : undefined };
}
