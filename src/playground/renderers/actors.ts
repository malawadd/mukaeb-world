import { MathUtils, type Object3D } from 'three';
import { getClip } from '../../character/animations/catalog';
import { sampleConversation } from '../../character/animations/conversation';
import { guildWorkBeat, guildWorkHoldsTool, sampleGuildWork } from '../../character/animations/guildWork';
import { joint, sampleClip } from '../../character/animations/model';
import { attachAnimationRig } from '../../character/animations/rig';
import { defaultAppearance } from '../../character/appearance';
import { createMukaeb } from '../../character/rig/character';
import type { GuildCostume } from '../../character/rig/guildCostume';
import { CONTACT_TIME, LEVEL, type WorldState } from '../world';
import type { RenderFrame } from './types';

export type Rig = ReturnType<typeof createMukaeb>;
export type PoseMode = 'idle' | 'walk' | 'carry' | 'carry-walk' | 'reach' | 'wave' | 'cheer';
export const cameraYaw = .25;
export const overheadElevation = .76;
export const playerScale = .89;
export const guideScale = .82;
export const guideAppearance = { ...defaultAppearance, outfitId: 'traveler', paletteId: 'sage' } as const;

export type RigConversation = Parameters<typeof sampleConversation>[0] & { holding?: boolean };
type ActorControl = { animation: ReturnType<typeof attachAnimationRig>; posing: boolean;
  workTools?: { held?: Object3D; stowed?: Object3D } };
const rigs = new WeakMap<Rig, ActorControl>();
const restPose = sampleClip(getClip('idle')!, 0);
const cubeGrip = {
  leftHand: joint(.75, .18, .84, 0, 0, -.25), rightHand: joint(-.75, .18, .84, 0, 0, .25),
};

export function prepareConversationRig(rig: Rig) {
  rigs.set(rig, { animation: attachAnimationRig(rig, { equipment: false }), posing: false });
}

function showWorkTool(actor: ActorControl, visible: boolean) {
  const { held, stowed } = actor.workTools ?? {};
  if (held) held.visible = visible;
  if (stowed) stowed.visible = !visible;
}

export function positionGuildWorkFrame(rig: Rig, role: GuildCostume, frame: number) {
  const actor = rigs.get(rig);
  if (!actor) return;
  actor.workTools ??= { held: rig.root.getObjectByName('guild-held-tool'), stowed: rig.root.getObjectByName('guild-stowed-tool') };
  actor.animation.apply(sampleGuildWork(role, frame));
  actor.posing = true;
  showWorkTool(actor, guildWorkHoldsTool(role, frame));
}

export function positionGuildWorkRig(rig: Rig, role: GuildCostume, elapsed: number, reduced: boolean) {
  positionGuildWorkFrame(rig, role, guildWorkBeat(role, elapsed, reduced).frame);
}

export function positionConversationRig(rig: Rig, input: RigConversation) {
  const actor = rigs.get(rig);
  if (!actor) return;
  const pose = sampleConversation(input);
  actor.animation.apply(input.holding ? { ...pose, ...cubeGrip } : pose);
  actor.posing = true;
  showWorkTool(actor, false);
}

export function poseMode(state: WorldState): PoseMode {
  if (state.action) return 'reach';
  if (state.dialogue) return 'wave';
  if (state.complete && !state.player.walking) return 'cheer';
  if (state.cube === 'held') return state.player.walking ? 'carry-walk' : 'carry';
  return state.player.walking ? 'walk' : 'idle';
}

export function positionRig(rig: Rig, mode: PoseMode, time: number, reduced: boolean, reach = 1) {
  const actor = rigs.get(rig);
  if (actor?.posing) {
    actor.animation.apply(restPose);
    actor.posing = false;
    showWorkTool(actor, false);
  }
  const base = mode === 'cheer' ? 'celebrating' : mode === 'wave' ? 'greeting' : 'neutral';
  rig.update(base, time, 1, reduced);
  if (mode === 'idle' || mode === 'wave' || mode === 'cheer') return;
  const walking = mode === 'walk' || mode === 'carry-walk';
  const carrying = mode === 'carry' || mode === 'carry-walk';
  const gait = reduced ? 0 : time * 10;
  const bob = walking && !reduced ? Math.abs(Math.sin(gait)) * .075 : 0;
  const body = rig.root.getObjectByName('rigid-cube')?.parent;
  if (body) {
    body.position.y += bob - (mode === 'reach' ? .16 * reach : 0);
    body.rotation.x = mode === 'reach' ? .18 * reach : walking ? .04 : .015;
    body.rotation.z = walking ? Math.cos(gait) * .027 : 0;
  }
  for (const [index, label] of ['left', 'right'].entries()) {
    const side = index * 2 - 1;
    const foot = rig.root.getObjectByName(`${label}-foot`);
    const hand = rig.root.getObjectByName(`${label}-hand`);
    const cycle = Math.sin(gait) * side;
    if (foot && walking) {
      foot.position.y = .16 + Math.max(0, cycle) * .19;
      foot.position.z = .15 + Math.cos(gait) * side * .37;
      foot.rotation.x = cycle * .3;
    }
    if (!hand) continue;
    if (carrying || mode === 'reach') {
      const amount = mode === 'reach' ? reach : 1;
      hand.position.set(side * MathUtils.lerp(1.15, .40, amount), 1.0 + amount * .16 + bob, .40 + amount * .84);
      hand.rotation.z = side * .25 * amount;
    } else {
      hand.position.z = .4 - Math.cos(gait) * side * .24;
      hand.position.y = .98 + bob + cycle * .075;
    }
  }
}

export function actionReach(state: WorldState) {
  if (!state.action) return 0;
  const progress = state.action.elapsed / state.action.duration;
  return smooth(Math.min(1, progress / .6, (1 - progress) / .25));
}

export function guideYaw(state: WorldState) {
  if (state.dialogue || state.prompt === 'guide') {
    return Math.atan2(state.player.x - LEVEL.guide.x, state.player.z - LEVEL.guide.z);
  }
  return .56;
}

export function objective(state: WorldState) {
  if (state.complete || state.action || state.dialogue) return;
  if (state.gateOpen) return 'overlook';
  if (!state.clueSeen && state.cube === 'pedestal') return 'guide';
  if (state.cube === 'pedestal') return 'pickup';
  if (state.cube === 'held') return 'socket';
  return 'gate';
}

type Place = { x: number; y: number; z: number };
const smooth = (t: number) => t * t * (3 - 2 * t);

export function cubeTransform(state: WorldState, frame: RenderFrame): Place & { angle: number } {
  const { player, action } = state;
  const gait = frame.reducedMotion ? 0 : frame.elapsed * 10;
  const bob = player.walking && !frame.reducedMotion ? Math.abs(Math.sin(gait)) * .075 : 0;
  const distance = (action ? 1.06 + .32 * actionReach(state) : 1.38) * playerScale;
  const held = {
    x: player.x + Math.sin(player.yaw) * distance,
    y: (1.27 + bob) * playerScale,
    z: player.z + Math.cos(player.yaw) * distance,
  };
  const idleLift = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 2.7) * .1;
  const pedestal = { ...LEVEL.pickup, y: 1.39 + (action?.kind === 'pickup' ? 0 : idleLift) };
  const socket = { ...LEVEL.socket, y: .91 };
  let center = state.cube === 'held' ? held : state.cube === 'socket' ? socket : pedestal;
  if (action) {
    const place = action.kind === 'pickup' ? pedestal : socket;
    const t = smooth(MathUtils.clamp(action.elapsed / CONTACT_TIME, 0, 1));
    const toHand = action.kind === 'pickup' ? t : 1 - t;
    center = {
      x: MathUtils.lerp(place.x, held.x, toHand),
      y: MathUtils.lerp(place.y, held.y, toHand) + Math.sin(toHand * Math.PI) * .32,
      z: MathUtils.lerp(place.z, held.z, toHand),
    };
  }
  const spin = frame.reducedMotion ? .36 : frame.elapsed * .64;
  return { ...center, angle: state.cube === 'held' ? player.yaw + .42 : spin };
}
