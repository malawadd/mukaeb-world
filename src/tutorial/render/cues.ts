import { box, finish, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { readSpellArt } from '../../free-roam/renderers/spellArt';
import type { TutorialActor, TutorialEvent, TutorialState, TutorialSwing } from '../sim/types';
import { isTalking, lessonPoint, type TutorialRenderFrame } from './camera';
import { lamp } from './trainingArt';

type Point = { x: number; y: number; z: number };
const cream = 0xffe8ae;
const ochre = 0xf0a646;
const warning = 0xe47751;
const guard = 0x7dd4d3;

function forward(point: Point, yaw: number, radius: number, y: number): Point {
  return { x: point.x + Math.sin(yaw) * radius, y: point.y + y, z: point.z + Math.cos(yaw) * radius };
}

function arc(point: Point, yaw: number, reach: number, angle: number, depth: number, y: number, color: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const heading = yaw + angle * (2 * i / (count - 1) - 1);
    const at = forward(point, heading, reach, y);
    return lamp(at.x, at.y, at.z, reach * angle * 1.5 / count + .055, .030, depth, color, heading);
  });
}

function objective(point: Point, approach: boolean, tick: number, reduced: boolean) {
  const float = reduced ? 0 : Math.sin(tick * .071) * .075;
  const y = point.y + (approach ? 2.04 : 1.52) + float;
  return [
    lamp(point.x, y, point.z, .178, .106, .178, 0x4e5143, Math.PI / 4),
    lamp(point.x, y + .064, point.z, .128, .107, .128, cream, Math.PI / 4),
    ...arc(point, 0, approach ? .86 : .52, Math.PI * .92, .046, .026, ochre, 12),
  ];
}

function incoming(state: TutorialState, swing: TutorialSwing, reduced: boolean) {
  const { father, tick } = state;
  if (tick >= swing.contactTick) return [];
  const progress = (tick - swing.startedTick) / Math.max(1, swing.contactTick - swing.startedTick);
  const color = progress > .72 ? cream : warning;
  const y = father.y + 2.14;
  const bars = [
    lamp(father.x, y, father.z, .081, .293, .092, color),
    lamp(father.x, y - .145, father.z, .089, .067, .096, color),
    ...arc(father, swing.yaw, 1.17, .62, .094, .029, warning, 7),
  ];
  if (!reduced && progress > .33) bars.push(...arc(father, swing.yaw, 1.54, .64, .12, .031, color, 7));
  return bars;
}

function cut(actor: TutorialActor, swing: TutorialSwing | null, tick: number, reduced: boolean) {
  if (!swing || tick < swing.contactTick || tick > swing.contactTick + 8) return [];
  const age = reduced ? 0 : (tick - swing.contactTick) / 8;
  const yaw = swing.yaw + (age - .4) * .73;
  const parts = arc(actor, yaw, .91 + age * .16, .81, .113, .89, cream, 7);
  return parts.map((piece, i) => ({ ...piece, alpha: .86 - age * .68, y: piece.y + (i - 3) * .073 }));
}

function impact(event: TutorialEvent, tick: number, reduced: boolean): CubeArt[] {
  if (event.cue !== 'shield-block' && event.cue !== 'sword-hit' && event.cue !== 'player-hit'
    && event.cue !== 'restore-focus' && event.cue !== 'practice-success') return [];
  const age = (tick - event.tick) / 14;
  if (age < 0 || age >= 1) return [];
  const color = event.cue === 'shield-block' || event.cue === 'restore-focus' ? guard : cream;
  const height = event.cue === 'restore-focus' || event.cue === 'practice-success' ? .3 : .93;
  return Array.from({ length: reduced ? 4 : 7 }, (_, i) => {
    const theta = i * 2.39996;
    const at = forward(event.at, theta, .17 + (reduced ? .22 : age * .66), height + .04 * (i % 3));
    return { ...lamp(at.x, at.y, at.z, .081, .088, .116, color, theta), alpha: 1 - age * .78 };
  });
}

export function trainingCues(state: TutorialState, frame: TutorialRenderFrame, mentorYaw: number) {
  const { player, father, tick, combat } = state;
  const reduced = frame.reducedMotion;
  const cues = readSpellArt(state, frame, () => true, () => 0).flatMap(({ boxes }) => boxes);
  if (frame.demonstration !== undefined && frame.demonstration < .42) {
    cues.push(...cut(father, { startedTick: 0, contactTick: 10, endTick: 25, yaw: mentorYaw }, frame.demonstration * 60, reduced));
  }
  if (isTalking(state) || state.stage === 'complete') return cues;
  if (state.stage === 'approach' || state.stage === 'strike' || state.stage === 'ember'
    || state.stage === 'frost' || state.stage === 'focus' || state.stage === 'lantern') {
    cues.push(...objective(lessonPoint(state), state.stage === 'approach', tick, reduced));
  }
  if (combat.fatherSwing) cues.push(...incoming(state, combat.fatherSwing, reduced));
  const aiming = state.stage === 'ember' || state.stage === 'frost' || state.stage === 'lantern'
    || (state.stage === 'practice' && state.lesson === 'magic');
  if (aiming && !state.magic.cast) {
    for (const [index, distance] of [.94, 1.29, 1.64].entries()) {
      const at = forward(player, player.yaw, distance, .04);
      cues.push({ ...lamp(at.x, at.y, at.z, .09, .025, .16, cream, player.yaw), alpha: .72 - index * .14 });
    }
  }
  if (combat.guardSince !== null) {
    cues.push(...arc(player, player.yaw, .84, .88, .072, .025, guard, 7));
    const front = forward(player, player.yaw, .8, .72);
    cues.push({ ...finish(box(front.x, front.y, front.z, .45, .065, .065, guard, player.yaw), 'lamp', 'dressed'), alpha: .7 });
  }
  cues.push(...cut(player, combat.playerSwing, tick, reduced), ...cut(father, combat.fatherSwing, tick, reduced),
    ...state.events.flatMap((event) => impact(event, tick, reduced)));
  return cues;
}
