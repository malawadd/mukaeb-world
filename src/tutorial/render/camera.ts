import type { Camera3D } from '@pixi/3d';
import { initialCamera } from '../../free-roam/cameraInput';
import type { BasinCamera } from '../../free-roam/sceneTypes';
import type { TutorialPresentation } from '../conversation';
import { isInsideTutorialHouse, tutorialLayout } from '../sim/layout';
import type { TutorialState } from '../sim/types';

export type TutorialView = 'perspective' | 'overhead';
export type TutorialRenderFrame = {
  deltaSeconds: number; reducedMotion: boolean; demonstration?: number; camera?: BasinCamera;
  presentation?: TutorialPresentation;
};
type Point = { x: number; y: number; z: number };
type Framing = { eye: Point; target: Point; width: number; fov: number };

const headings = { perspective: -.83, overhead: Math.PI * .75 };

export function tutorialMove(view: TutorialView, x: number, z: number, orbit = 0) {
  const yaw = headings[view] + (view === 'perspective' ? orbit : 0);
  return { x: x * Math.cos(yaw) + z * Math.sin(yaw), z: z * Math.cos(yaw) - x * Math.sin(yaw) };
}

const mix = (a: number, b: number, weight: number) => a + (b - a) * weight;
const mixPoint = (a: Point, b: Point, weight: number): Point => ({
  x: mix(a.x, b.x, weight), y: mix(a.y, b.y, weight), z: mix(a.z, b.z, weight),
});

export function isTalking(state: TutorialState) {
  return state.stage === 'dialogue' || state.stage === 'debrief';
}

export function lessonMentor(state: TutorialState) {
  return state.lesson === 'sword' ? state.father : state.mother;
}

export function mentorFacing(state: TutorialState, eye?: Point) {
  const mentor = lessonMentor(state);
  if (!isTalking(state)) return mentor.yaw;
  const towardPlayer = Math.atan2(state.player.x - mentor.x, state.player.z - mentor.z);
  if (!eye) return towardPlayer;
  const angle = Math.atan2(eye.x - mentor.x, eye.z - mentor.z) - towardPlayer;
  return towardPlayer + .58 * Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function lessonPoint(state: TutorialState): Point {
  switch (state.stage) {
    case 'strike': return state.targets.dummy;
    case 'ember': return state.targets.receiver;
    case 'frost': return state.targets.runner;
    case 'focus': return state.targets.rest;
    case 'lantern': return state.targets.lantern;
    default: return lessonMentor(state);
  }
}

function eyeAt(target: Point, yaw: number, boom: number, rise: number): Point {
  return { x: target.x + Math.sin(yaw) * boom, y: target.y + rise, z: target.z + Math.cos(yaw) * boom };
}

function clearFraction(target: Point, eye: Point, padding: number, interiorCutaway = false) {
  const count = Math.max(1, Math.ceil(Math.hypot(eye.x - target.x, eye.y - target.y, eye.z - target.z) / .20));
  for (let i = 1; i <= count; i++) {
    const { x, y, z } = mixPoint(target, eye, i / count);
    const blocked = tutorialLayout.obstacles.some(({ id, minX, maxX, minZ, maxZ, height }) =>
      !(interiorCutaway && (id.startsWith('house-') || id.startsWith('entry-jamb-')))
      && y < height + padding && x > minX - padding && x < maxX + padding && z > minZ - padding && z < maxZ + padding);
    if (blocked) return Math.max(0, (i - 1) / count);
  }
  return 1;
}

function reveals(face: Point, eye: Point) {
  return clearFraction(face, eye, .05) === 1;
}

function shortenBoom(target: Point, eye: Point, player: Point) {
  return mixPoint(target, eye, Math.max(.06, clearFraction(target, eye, .25, isInsideTutorialHouse(player))));
}

function blockedByPlayer(state: TutorialState, eye: Point) {
  const { player } = state;
  const mentor = lessonMentor(state);
  const yaw = mentorFacing(state, eye);
  const cosine = Math.cos(yaw), sine = Math.sin(yaw);
  const playerCosine = Math.cos(player.yaw), playerSine = Math.sin(player.yaw);
  const center = { x: mentor.x + sine * .60, y: mentor.y + 1.65, z: mentor.z + cosine * .60 };
  for (const offset of [-.39, 0, .39]) {
    const face = { x: center.x + cosine * offset, y: center.y, z: center.z - sine * offset };
    for (let i = 1; i <= 24; i++) {
      const point = mixPoint(face, eye, i / 24);
      const x = point.x - player.x, z = point.z - player.z;
      if (point.y > player.y + 1.17 && point.y < player.y + 2.73
        && Math.abs(x * playerCosine - z * playerSine) < .77 && Math.abs(z * playerCosine + x * playerSine) < .77) return true;
    }
  }
  return false;
}

function conversationEye(state: TutorialState, target: Point, portrait: boolean) {
  const { player } = state;
  const mentor = lessonMentor(state);
  const yaw = Math.atan2(player.x - mentor.x, player.z - mentor.z);
  const boom = portrait ? 5.85 : 4.85;
  const face = { ...mentor, y: 1.64 + mentor.y };
  let solo: Point | undefined;
  for (const offset of [.72, -.72, 1.04, -1.04, 1.32, -1.32, 1.57, -1.57]) {
    const eye = eyeAt(target, yaw + offset, boom, 1.15);
    if (!reveals(face, eye)) continue;
    solo ??= eye;
    if (!blockedByPlayer(state, eye)) return { eye, twoShot: true };
  }
  return { eye: solo ?? eyeAt(target, headings.perspective, boom + .60, 3.08), twoShot: false };
}

function frameAt(view: TutorialView, state: TutorialState, aspect: number, camera: BasinCamera): Framing {
  const player = state.player;
  const talking = isTalking(state);
  const mentor = lessonMentor(state);
  const focal = lessonPoint(state);
  const portrait = aspect < .9;
  const offset = talking ? (view === 'perspective' ? .90 : .78)
    : Math.min(.23, 1.55 / Math.max(1, Math.hypot(focal.x - player.x, focal.z - player.z)));
  const target = mixPoint(player, talking ? mentor : focal, offset);
  target.y += talking ? 1.01 : 1.05;
  if (!talking && !reveals({ ...player, y: player.y + 1.05 }, target)) {
    target.x = player.x;
    target.z = player.z;
  }

  if (view === 'overhead') {
    return {
      eye: eyeAt(target, headings.overhead, 21, 21), target,
      width: talking ? Math.min(4.3, 2.35 * aspect + 1.2) : Math.min(12.9, 6.1 * aspect + 4.5) * camera.zoom, fov: 48,
    };
  }

  if (talking) {
    const shot = conversationEye(state, target, portrait);
    if (shot.twoShot) {
      target.x = mix(target.x, player.x, .26);
      target.z = mix(target.z, player.z, .26);
    }
    return { eye: shot.eye, target, width: 5, fov: portrait ? 52 : shot.twoShot ? 44 : 40 };
  }

  const distance = (portrait ? 13 : 11.8) * camera.zoom;
  const eye = eyeAt(target, headings.perspective + camera.yaw, Math.cos(camera.pitch) * distance, Math.sin(camera.pitch) * distance);
  return { eye: shortenBoom(target, eye, player), target, width: 5, fov: portrait ? 55 : 49 };
}

export function makeTutorialCamera(camera: Camera3D, view: TutorialView) {
  let previous: Framing | undefined;
  return (state: TutorialState, frame: TutorialRenderFrame, width: number, height: number) => {
    const intended = frameAt(view, state, width / Math.max(height, 1), frame.camera ?? initialCamera);
    let next = { ...intended };
    if (previous && !frame.reducedMotion) {
      const easing = 1 - Math.exp(-14 * Math.min(.1, Math.max(frame.deltaSeconds, 0)));
      next.eye = mixPoint(previous.eye, next.eye, easing);
      next.target = mixPoint(previous.target, next.target, easing);
      next.width = mix(previous.width, next.width, easing);
      next.fov = mix(previous.fov, next.fov, easing);
      if (view === 'perspective') {
        if (!isTalking(state)) next.eye = shortenBoom(next.target, next.eye, state.player);
        else {
          const anchor = lessonMentor(state);
          if (!reveals({ ...anchor, y: anchor.y + 1.65 }, next.eye)) next = intended;
        }
      }
    }
    previous = next;
    camera.position.set(next.eye.x, next.eye.y, next.eye.z);
    camera.lookAt(next.target);
    camera.fov = next.fov;
    camera.orthographicSize = next.width;
    return {
      mentorYaw: mentorFacing(state, next.eye),
      obscuredByPlayer: isTalking(state) && blockedByPlayer(state, next.eye),
    };
  };
}
