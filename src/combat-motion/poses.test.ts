import { expect, it, vi } from 'vitest';
import { Group, Mesh, Vector3 } from 'three';
import { defaultAppearance } from '../character/appearance';
import { CAMERA_ELEVATION, CELL, DIRECTIONS, directionYaw } from '../character/animations/framing';
import { attachAnimationRig } from '../character/animations/rig';
import { jointChannels, sampleClip, sampleTravel, type Vec3 } from '../character/animations/model';
import { createMukaeb } from '../character/rig/character';
import { disposeTree } from '../character/rig/geometry';
import { extendedTravelerView } from '../creatures/preview/traveler';
import { combatMotions, getCombatMotion } from './motions';
import { combatStyles, motionProfiles, sampleCombatPose } from './poses';
import { sampleCombatSockets } from './sockets';

const placement = { position: [0, 0, 0] as Vec3, yaw: 0 };
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const near = (a: Vec3, b: Vec3) => expect(distance(a, b)).toBeLessThan(.000001);

it('covers all sixty original studies with four bounded, deterministic variants', () => {
  expect(new Set(combatMotions.map(({ id }) => id)).size).toBe(60);
  for (const { clip } of combatMotions) for (const style of combatStyles) {
    for (let frame = clip.frames; frame >= 0; frame--) {
      const base = sampleClip(clip, frame);
      const pose = sampleCombatPose(clip, frame, style);
      expect(pose, `${clip.id}/${style}/${frame}`).toEqual(sampleCombatPose(clip, frame, style));
      if (style === 'current') expect(pose).toEqual(base);
      expect([pose.sword, pose.shield, pose.hidden, pose.turn]).toEqual([base.sword, base.shield, base.hidden, base.turn]);
      expect(pose.body.meshScale).toBeUndefined();
      for (const id of jointChannels) expect([...pose[id].position, ...pose[id].rotation].every(Number.isFinite)).toBe(true);
      for (const id of ['leftHand', 'rightHand'] as const) {
        expect(distance(base[id].position, pose[id].position), `${clip.id}/${style}/${id}`).toBeLessThanOrEqual(motionProfiles[style].reach + .00001);
      }
    }
    if (clip.playback === 'loop') expect(sampleCombatPose(clip, 0, style)).toEqual(sampleCombatPose(clip, clip.frames, style));
  }
});

it('keeps soles at their authored ground contacts as the planted shoes squash', () => {
  const clips = ['walk', 'run', 'sprint', 'strafe-left', 'strafe-right', 'backpedal', 'land-soft'];
  for (const id of clips) {
    const { clip } = getCombatMotion(id)!;
    for (let frame = 0; frame < clip.frames; frame++) {
      const base = sampleClip(clip, frame);
      const change = sampleCombatPose(clip, frame, 'exaggerated');
      const root = { ...placement, position: sampleTravel(clip, frame) };
      const old = sampleCombatSockets(base, root), next = sampleCombatSockets(change, root);
      if (base.leftFoot.position[1] <= .035) near(old.footLeft, next.footLeft);
      if (base.rightFoot.position[1] <= .035) near(old.footRight, next.footRight);
    }
  }
});

it('extends the punch at contact and keeps sword and shield sockets independent of palm stretch', () => {
  const punch = getCombatMotion('punch')!.clip;
  const contact = punch.cues.find(({ name }) => name === 'punch-contact')!.frame;
  const fists = combatStyles.map((style) => sampleCombatSockets(sampleCombatPose(punch, contact, style), placement).fist[2]);
  expect(fists).toEqual([...fists].sort((a, b) => a - b));
  expect(fists[3] - fists[0]).toBeGreaterThan(1);
  const guard = getCombatMotion('guard-hold')!.clip;
  const pose = sampleCombatPose(guard, 0, 'exaggerated');
  const frame = { position: [.18, .04, 2.55] as Vec3, yaw: Math.PI, scale: .76 };
  const shaped = sampleCombatSockets(pose, frame);
  const neutral = sampleCombatSockets({ ...pose,
    leftHand: { ...pose.leftHand, meshScale: undefined }, rightHand: { ...pose.rightHand, meshScale: undefined },
  }, frame);
  near(shaped.hilt, neutral.hilt);
  near(shaped.tip, neutral.tip);
  near(shaped.shield, neutral.shield);
  expect(distance(shaped.hilt, shaped.tip)).toBeCloseTo(.76 * 1.56, 6);
});

it('shares grip and shield transforms with the animated rig and resets visual scale on seek', () => {
  const root = new Group(), body = new Group(), cube = new Group();
  root.add(body);
  cube.name = 'rigid-cube';
  cube.position.y = .825;
  body.add(cube);
  for (const name of ['left-hand', 'right-hand', 'left-foot', 'right-foot', 'left-coat', 'right-coat']) {
    const part = new Group();
    part.name = name;
    if (name.endsWith('foot')) part.scale.set(.21, .14, .30);
    (name.endsWith('coat') ? body : root).add(part);
  }
  const animation = attachAnimationRig({ root, applyAppearance() {}, update() {}, setFaceReaction() {} });
  const placement = { position: [.5, .14, 2.25] as Vec3, yaw: -Math.PI / 2, scale: .89 };
  root.position.set(...placement.position);
  root.rotation.y = placement.yaw;
  root.scale.setScalar(placement.scale);
  const guard = getCombatMotion('guard-shield-bash')!.clip;
  const pose = sampleCombatPose(guard, 10, 'exaggerated');
  const sockets = sampleCombatSockets(pose, placement);
  animation.apply(pose);
  const left = root.getObjectByName('left-hand')!, right = root.getObjectByName('right-hand')!;
  const sword = right.children.find(({ name }) => name !== 'hand-visual')!;
  near(cube.getWorldPosition(new Vector3()).toArray(), sockets.cube);
  near(sword.localToWorld(new Vector3(0, 1.56, 0)).toArray(), sockets.tip);
  near(left.localToWorld(new Vector3(0, .08, .38)).toArray(), sockets.shield);
  expect(root.getObjectByName('hand-visual')?.scale.toArray()).not.toEqual([1, 1, 1]);
  animation.apply(sampleClip(guard, 0));
  expect(root.getObjectByName('hand-visual')?.scale.toArray()).toEqual([1, 1, 1]);
  expect(root.getObjectByName('left-foot')?.scale.toArray()).toEqual([.21, .14, .30]);
  disposeTree(root);
});

it('keeps peak reach clear of the 2.5D cell edges in both outfits and all facings', () => {
  const { worldHeight, targetY } = extendedTravelerView;
  const context = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  const point = new Vector3();
  const scale = CELL / worldHeight;
  const cos = Math.cos(CAMERA_ELEVATION), sin = Math.sin(CAMERA_ELEVATION);
  try {
    for (const outfitId of ['original', 'traveler'] as const) {
      const character = createMukaeb({ ...defaultAppearance, outfitId });
      const rig = attachAnimationRig(character);
      const { root } = character;
      try {
        for (const [id, frame] of [['sword-thrust', 11], ['cast-lob', 16], ['punch', 15], ['sprint', 7]] as const) {
          const { clip } = getCombatMotion(id)!;
          rig.apply(sampleCombatPose(clip, frame, 'exaggerated'));
          for (const facing of DIRECTIONS) {
            root.rotation.y = directionYaw(facing);
            root.updateMatrixWorld(true);
            root.traverseVisible((mesh) => {
              if (!(mesh instanceof Mesh)) return;
              if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
              const { min, max } = mesh.geometry.boundingBox!;
              for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
                point.set(x, y, z).applyMatrix4(mesh.matrixWorld);
                const distance = Math.max(Math.abs(point.x), Math.abs(point.z * sin - (point.y - targetY) * cos));
                expect(CELL / 2 - distance * scale, `${outfitId}/${id}/${facing}`).toBeGreaterThan(8);
              }
            });
          }
        }
      } finally { disposeTree(root); }
    }
  } finally { vi.unstubAllGlobals(); }
});
