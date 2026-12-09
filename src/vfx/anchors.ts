import { Euler, Vector3 } from 'three';
import { getClip } from '../character/animations/catalog';
import { sampleClip as sampleMukaeb, sampleTravel } from '../character/animations/model';
import { animationJointRests } from '../character/animations/rig';
import { disposeTree } from '../character/rig/geometry';
import { creatureClip, speciesCatalog } from '../creatures/catalog';
import { resolveActorClip, rotateStage, type StageActor } from '../creatures/encounterModel';
import { clipFrame, sampleClip, type CreatureRig } from '../creatures/model';
import { mix, offset } from './art';
import type { ActorSpec, Anchors, Vec3 } from './model';
import { makeWarden, poseWarden } from './warden';

export const originPoint: Vec3 = [0, 0, 0];

function authoredTime(keys: ActorSpec['keys'], age: number, phaseFrame: number) {
  if (!keys?.length) return age;
  const right = keys.findIndex(([time]) => time >= phaseFrame);
  if (right < 0) return keys.at(-1)![1];
  const [end, b] = keys[right];
  if (right === 0) return b;
  const [start, a] = keys[right - 1];
  return a + (b - a) * (phaseFrame - start) / (end - start);
}

export function actorAt(spec: ActorSpec, time: number, target: Vec3, isTarget = false): StageActor {
  const segments = spec.segments ?? [];
  const after = segments.findIndex(({ start }) => start > time);
  const segment = after < 0 ? segments.at(-1) : segments[after - 1];
  const id = segment?.clip ?? spec.clip;
  const raw = authoredTime(segment?.keys ?? spec.keys, time - (segment?.start ?? spec.start ?? 0), time);
  const clip = resolveActorClip(spec.species, id);
  let position = spec.position ?? (isTarget ? target : originPoint);
  const direction = spec.direction ?? (isTarget ? 4 : 0);
  const local = clipFrame(clip, raw);
  if (spec.travel && spec.species !== 'warden') {
    const movement = spec.species === 'traveler'
      ? sampleTravel(getClip(id)!, raw)
      : creatureTravel(creatureClip(spec.species, id).travel, raw);
    position = offset(position, ...rotateStage(movement, direction));
  }
  return { id: isTarget ? 'vfx-target' : 'vfx-actor', species: spec.species, clip: id, frame: local, direction, position };
}

function creatureTravel(keys: readonly (readonly [number, Vec3])[], frame: number) {
  if (!keys.length) return originPoint;
  if (frame <= keys[0][0]) return keys[0][1];
  const next = keys.findIndex(([time]) => time > frame);
  if (next < 0) return keys.at(-1)![1];
  const [start, a] = keys[next - 1], [end, b] = keys[next];
  return mix(a, b, (frame - start) / (end - start));
}

function anchorDefaults(root: Vec3): Anchors {
  return {
    root, hand: offset(root, .85, 1, .52), offHand: offset(root, -.85, 1, .52),
    hilt: offset(root, .7, 1, .6), tip: offset(root, .7, 1.7, 1.2),
    shield: offset(root, -.6, 1, .66), mouth: offset(root, 0, 1.05, .6),
    footLeft: offset(root, -.31, .1, .14), footRight: offset(root, .31, .1, .14),
  };
}

function heroAnchors(actor: StageActor): Anchors {
  const clip = getClip(actor.clip)!;
  const pose = sampleMukaeb(clip, actor.frame);
  const degrees = actor.direction + pose.turn / (Math.PI / 4);
  function jointPoint(id: 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot' | 'body', local: Vec3 = originPoint) {
    const transformation = pose[id];
    const point = new Vector3(...local).applyEuler(new Euler(...transformation.rotation)).toArray();
    const resting = offset(animationJointRests[id], ...transformation.position);
    return offset(actor.position, ...rotateStage(offset(resting, ...point), degrees));
  }
  return {
    root: actor.position, hand: jointPoint('rightHand'), offHand: jointPoint('leftHand'),
    hilt: jointPoint('rightHand', [0, .19, 0]), tip: jointPoint('rightHand', [0, 1.56, 0]),
    shield: jointPoint('leftHand', [0, .08, .38]), mouth: jointPoint('body', [0, .66, .83]),
    footLeft: jointPoint('leftFoot', [0, -.105, .05]), footRight: jointPoint('rightFoot', [0, -.105, .05]),
  };
}

function pointOn(rig: CreatureRig, nodes: readonly string[], local: Vec3 = originPoint): Vec3 | undefined {
  for (const name of nodes) {
    const node = rig.root.getObjectByName(name);
    if (node) return node.localToWorld(new Vector3(...local)).toArray();
  }
}

export function createAnchorSampler() {
  const rigs = new Map<StageActor['species'], CreatureRig>();
  function posedCreature(actor: StageActor) {
    let rig = rigs.get(actor.species);
    if (!rig) {
      if (actor.species === 'traveler') throw new Error('Use character sockets for Traveler anchors.');
      rig = actor.species === 'warden' ? makeWarden() : speciesCatalog[actor.species].createRig();
      rigs.set(actor.species, rig);
    }
    if (actor.species === 'warden') poseWarden(rig, actor.clip, actor.frame);
    else if (actor.species !== 'traveler') rig.apply(sampleClip(creatureClip(actor.species, actor.clip), actor.frame));
    rig.root.position.set(...actor.position);
    rig.root.rotation.y = actor.direction * Math.PI / 4;
    rig.root.scale.setScalar(actor.scale ?? 1);
    rig.root.updateMatrixWorld(true);
    return rig;
  }

  return {
    sample(actor?: StageActor): Anchors {
      if (!actor) return anchorDefaults(originPoint);
      if (actor.species === 'traveler') return heroAnchors(actor);
      const rig = posedCreature(actor);
      const anchors = anchorDefaults(actor.position);
      const head = pointOn(rig, ['mouth', 'muzzle', 'nose', 'head'], actor.species === 'glass-lizard' ? [0, -.03, .3] : [0, 0, .13]);
      const weapon = pointOn(rig, ['weapon', 'leaf', 'tailTip']);
      const front = head ?? anchors.mouth;
      return { ...anchors, mouth: front, hand: front, offHand: front, tip: weapon ?? front, hilt: weapon ? mix(weapon, front, .38) : front,
        footLeft: pointOn(rig, ['pad0', 'paw0', 'talon0']) ?? anchors.footLeft,
        footRight: pointOn(rig, ['pad2', 'pad1', 'paw1', 'talon1']) ?? anchors.footRight };
    },
    point(actor: StageActor, nodes: readonly string[], local?: Vec3) {
      return pointOn(posedCreature(actor), nodes, local);
    },
    destroy() {
      rigs.forEach(({ root }) => disposeTree(root));
      rigs.clear();
    },
  };
}
