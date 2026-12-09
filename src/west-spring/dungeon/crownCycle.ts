import type { Position } from '../../free-roam/sim/types';
import { crownQualifies, crownTetheredCradle } from './crownBallast';
import { crownClamp, crownCompanionRail, crownHeight, crownLaneNames, crownLayout, crownOther, crownRouteNames, crownSign,
  crownStepToward, type CrownActor, type CrownCycle, type CrownLane, type CrownRoute } from './crownLayout';
import { crownRack, type CrownRecord, type CrownState, type CrownThreat } from './crownState';

const sweepTicks = 252;
const echoTicks = 135;
const echoTurnTicks = 35;
const tellTicks = 116;

function crownThreat(state: CrownState, lane: CrownLane, outlet: CrownRoute, echo = false): CrownThreat {
  const z = crownLayout.rows[lane], side = crownSign(outlet);
  const at = (x: number): Position => ({ x, z, y: crownHeight(x, z, state) });
  return { from: at(-side * 11.55), to: at(side * 11.55), lane, outlet, echo, width: echo ? 2.9 : state.cycle === 2 ? 3.1 : 2.65 };
}

export function crownArmed(state: CrownState, lane: CrownLane): CrownState {
  if (state.phase !== 'rig') return state;
  if (!state.gate) return { ...state, notice: 'Jun’s blade is parked. Deploy a route at the outlet wheel first.' };
  if (!state.ballast.some(ballast => ballast.status === 'loose' && ballast.lane === lane)) {
    return { ...state, notice: `Place a loose weight in the ${crownLaneNames[lane]} before you ring that call plate.` };
  }
  const route = state.gate, second = crownCompanionRail(lane), started = state.tick + tellTicks;
  const threat = crownThreat(state, lane, route), threats = state.cycle === 2 ? [threat, crownThreat(state, second, route)] : [threat];
  const cable = state.cycle === 1 && crownTetheredCradle(state, second);
  const warning = state.cycle === 1 ? cable ? `The cradle is hooked on the ${crownLaneNames[second]}. Watch it release when the flow reverses.`
    : `The backwash will reverse down the ${crownLaneNames[second]}. Chock it and clear the floor.` :
    state.cycle === 2 ? `The split sweep will pass through both the ${crownLaneNames[lane]} and ${crownLaneNames[second]}.` : 'Follow the marked sweep from the side gallery.';
  return { ...state, phase: 'tell', until: started, threat, threats,
    plan: { lane, route, started, second, struck: [], echo: false, echoBraced: false }, boss: { ...state.boss, mode: 'brace' },
    attempts: state.attempts + 1, notice: `Siltback is turning toward ${crownRouteNames[route]}. ${warning}` };
}

function rigBoss(state: CrownState): CrownState {
  const target = { ...crownLayout.bossHome, x: Math.sin(state.tick / 125) * 4.6,
    z: crownLayout.bossHome.z + Math.sin(state.tick / 178) * 1.2 };
  const boss = crownStepToward(state.boss, target, .085);
  return { ...state, boss: { ...boss, mode: 'patrol' }, tilt: state.tilt * .91 };
}

function settle(state: CrownState): CrownState {
  const eased = { ...state, tilt: state.tilt * .9, boss: crownStepToward(state.boss, crownLayout.bossRest, .14) };
  if (state.tick < state.until) return eased;
  if (state.solved === 3) return { ...eased, phase: 'clear', boss: { ...eased.boss, mode: 'reset' } };
  return { ...eased, phase: 'rig', cycle: state.solved, ballast: crownRack(state.options, state), plan: null, threat: null, threats: [], tilt: 0 };
}

function crownSweep(state: CrownState) {
  const plan = state.plan!;
  const elapsed = state.tick - plan.started, echo = state.cycle === 1 && elapsed >= sweepTicks;
  const current = echo ? crownOther(plan.route) : plan.route, side = crownSign(current);
  const lane = echo ? plan.second : plan.lane;
  const during = echo ? elapsed - sweepTicks : elapsed;
  const timing = echo ? echoTicks : sweepTicks;
  const turnTicks = echo ? echoTurnTicks : 0;
  const turning = during < turnTicks;
  const targetTilt = turning ? 0 : side;
  const tilt = state.tilt + crownClamp(targetTilt - state.tilt, -.048, .048);
  const tilted = { ...state, tilt };
  const threat = crownThreat(tilted, lane, current, echo);
  const threats = state.cycle === 2 ? [threat, crownThreat(tilted, plan.second, current)] : [threat];
  const x = threat.from.x + (threat.to.x - threat.from.x) * crownClamp((during - turnTicks) / (timing - turnTicks - 22), 0, 1);
  const z = turning ? crownLayout.rows[plan.lane] + (threat.to.z - crownLayout.rows[plan.lane]) * (during / turnTicks) : threat.to.z;
  const boss = { ...state.boss, x, z, y: crownHeight(x, z, tilted), yaw: side * Math.PI / 2, mode: turning ? 'brace' as const : 'push' as const };
  const next = echo === plan.echo ? plan : { ...plan, echo, struck: [], echoBraced: state.ballast.some(item => item.status === 'chocked' && item.lane === lane) };
  const changed = echo && !plan.echo;
  const notice = changed ? `Backwash switched to ${crownRouteNames[current]}. ${crownTetheredCradle(state, lane)
    ? 'The cable cradle is still hooked until the reverse current takes.' : `The ${crownLaneNames[lane]} chock must hold.`}` : state.notice;
  return { ...tilted, plan: next, boss, threat, threats, notice };
}

export function crownAdvance(state: CrownState): CrownState {
  if (state.phase === 'rig') return rigBoss(state);
  if (state.phase === 'settle') return settle(state);
  if (state.phase === 'tell') {
    const boss = crownStepToward(state.boss, state.threat!.from, .19);
    if (state.tick < state.until) return { ...state, boss };
    return crownSweep({ ...state, phase: 'sweep', until: state.until + sweepTicks + (state.cycle === 1 ? echoTicks : 0) });
  }
  return state.phase === 'sweep' ? crownSweep(state) : state;
}

export function crownImpact(state: CrownState, actors: readonly CrownActor[]): CrownState {
  const plan = state.plan;
  if (!plan || state.phase !== 'sweep' || state.boss.mode !== 'push') return state;
  const front = state.boss.x;
  const hits = actors.filter(actor => !plan.struck.includes(actor.id) && Math.abs(actor.x) < 11.35 &&
    Math.abs(actor.x - front) < 1.72 && Math.abs(actor.y - crownHeight(actor.x, actor.z, state)) < 1.25 &&
    state.threats.some(threat => Math.abs(actor.z - threat.to.z) < threat.width * .5)).map(actor => actor.id);
  if (!hits.length) return state;
  const dx = crownSign(state.threat!.outlet) * 2.2;
  return { ...state, plan: { ...plan, struck: [...plan.struck, ...hits] }, hits,
    impulses: Object.fromEntries(hits.map(id => [id, { x: dx, z: 0 }])) };
}

export function crownConclude(state: CrownState): CrownState {
  const plan = state.plan;
  if (!plan || state.phase !== 'sweep' || state.tick < state.until) return state;
  const required = state.cycle === 2 ? [plan.lane, plan.second] : [plan.lane];
  const catches = required.flatMap(lane => {
    const item = state.ballast.find(item => item.status === 'caught' && item.lane === lane &&
      item.outlet === plan.route && (item.capturedTick ?? 0) >= plan.started && crownQualifies(state, item, plan.route));
    return item ? [item] : [];
  });
  const cable = state.options.dispatch === 'cable' && state.cycle === 1 ? state.ballast.find(item => item.material === 'cable cradle') : undefined;
  const cableCatch = !!cable && cable.status === 'caught' && cable.lane === plan.second && cable.outlet === crownOther(plan.route) &&
    cable.cableReleasedTick !== undefined && cable.cableReleasedTick >= plan.started + sweepTicks + echoTurnTicks &&
    (cable.capturedTick ?? 0) >= cable.cableReleasedTick;
  const braced = state.cycle !== 1 || cableCatch || plan.echoBraced && state.ballast.some(item => item.status === 'chocked' && item.lane === plan.second);
  const settled = { ...state, phase: 'settle' as const, until: state.tick + 74, threat: null, threats: [],
    boss: { ...state.boss, mode: 'reset' as const } };
  if (catches.length < required.length || !braced) {
    const missing = required.find(lane => !catches.some(item => item.lane === lane));
    const notice = missing ? `The ${crownLaneNames[missing]} did not catch a suitable weight. Fresh ballast is coming down the rack.` :
      cable?.cableReleasedTick !== undefined || cable?.status === 'tethered'
        ? `The cradle missed the ${crownRouteNames[crownOther(plan.route)]} return catch. Use the return-side stud or an ordinary chock.`
        : `The ${crownLaneNames[plan.second]} lacked a chocked brace when the backwash arrived.`;
    return { ...settled, lastAttempt: 'missed', notice };
  }
  const dispatchSupport = state.options.dispatch === (plan.route === 'public' ? 'refuge' : 'express') || cableCatch ||
    state.options.dispatch === 'cable' && state.cycle === 2 && !!state.records[1]?.cableCatch && catches.some(item => item.material === 'cable cradle');
  const record: CrownRecord = { route: plan.route, lane: plan.lane, catches: catches.length, echo: state.cycle === 1, dispatchSupport,
    ...(cableCatch ? { cableCatch: true } : {}) };
  const solved = (state.solved + 1) as CrownCycle | 3, outcome = solved === 3 ? plan.route : null;
  return { ...settled, solved, outcome, lastAttempt: 'solved', records: [...state.records, record], notice: outcome
    ? `The outlet is secure. Tell Salma the ${crownRouteNames[outcome]} can reopen.`
    : state.cycle === 0 ? 'One outlet is stable. Next, send a loose weight and chock a second rail against the reversing backwash.'
      : cableCatch ? `The reverse catch seated the cradle’s second jaw. The crew will stage it in the ${crownLaneNames[plan.second]} for the split sweep.`
        : 'Backwash braced. Next, load two rails so the split sweep catches both counterweights.' };
}
