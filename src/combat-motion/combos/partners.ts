import { MathUtils } from 'three';
import { getClip } from '../../character/animations/catalog';
import { attachAnimationRig } from '../../character/animations/rig';
import { defaultAppearance, type MukaebAppearance } from '../../character/appearance';
import { createMukaeb } from '../../character/rig/character';
import { addParentClothing, parentAppearance } from '../../character/rig/familyCostume';
import { creatureClip, speciesCatalog } from '../../creatures/catalog';
import { sampleClip, type Pose } from '../../creatures/model';
import { mix } from '../../vfx/art';
import { makeWarden, poseWarden } from '../../vfx/warden';
import { blendPose } from '../curves';
import { sampleCombatPose } from '../poses';
import type { Sequence } from './sequence';

export const partners = [
  { id: 'dad', name: 'Dad', kind: 'NPC', height: 1.46, scale: .78, x: 1.64 },
  { id: 'scout', name: 'Scout', kind: 'NPC', height: 1.53, scale: .83, x: 1.63 },
  { id: 'silt-hound', name: 'Silt Hound', kind: 'Creature', height: 1.26, scale: 1, x: 1.98 },
  { id: 'shardback', name: 'Shardback', kind: 'Creature', height: 1.23, scale: .96, x: 2 },
  { id: 'ridge-kite', name: 'Ridge Kite', kind: 'Creature', height: 1.7, scale: 1.05, x: 1.67 },
  { id: 'ochre', name: 'Sentry', kind: 'Enemy', height: 1.52, scale: .84, x: 1.84 },
  { id: 'indigo', name: 'Bandit', kind: 'Enemy', height: 1.54, scale: .87, x: 1.65 },
  { id: 'warden', name: 'Warden', kind: 'Enemy', height: 1.56, scale: 1.07, x: 1.61 },
] as const;

export type Partner = typeof partners[number];
export const braced = (id: Partner['id']) => id === 'ochre' || id === 'shardback';

function traveler(id: 'dad' | 'scout' | 'ochre' | 'indigo', appearance: MukaebAppearance) {
  const npc = id === 'dad' || id === 'scout';
  const look: MukaebAppearance = id === 'dad' ? parentAppearance('father', appearance) : {
    ...defaultAppearance, outfitId: 'traveler', paletteId: id === 'scout' ? 'sage' : id,
    faceStyleId: npc ? 'original' : 'serious', eyeStyleId: id === 'scout' ? 'almond' : defaultAppearance.eyeStyleId,
  };
  const rig = createMukaeb(look);
  if (id === 'dad') addParentClothing(rig.root.getObjectByName('rigid-cube')!.parent!, 'father');
  const animator = attachAnimationRig(rig);
  const guard = id === 'ochre';
  const base = getClip(guard ? 'guard-hold' : 'sword-ready')!;
  const response = getClip(guard ? 'guard-block-recoil' : 'flinch')!;
  return { root: rig.root, apply(phase: number, recoil: number) {
    const ready = sampleCombatPose(base, phase * base.frames, 'elastic');
    const hit = sampleCombatPose(response, (guard ? 7 : 4) * recoil, 'elastic');
    const pose = blendPose(ready, hit, recoil);
    animator.apply({ ...pose, sword: id === 'indigo' ? 'hand' : 'none', shield: guard ? 'hand' : 'none',
      face: recoil > .45 && !guard ? 'hurt' : 'focused' });
  } };
}

function creature(id: 'silt-hound' | 'shardback' | 'ridge-kite') {
  const rig = speciesCatalog[id].createRig();
  const flying = id === 'ridge-kite';
  const rest = creatureClip(id, flying ? 'flap' : 'idle');
  const reaction = creatureClip(id, id === 'shardback' ? 'shell-raise' : flying ? 'airbrake' : 'flinch');
  const zero = [0, 0, 0] as const;
  function respond(a: Pose, b: Pose, t: number) {
    const pose: Record<string, Pose[string]> = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      pose[key] = { position: mix(a[key]?.position ?? zero, b[key]?.position ?? zero, t),
        rotation: mix(a[key]?.rotation ?? zero, b[key]?.rotation ?? zero, t) };
    }
    return pose;
  }
  return { root: rig.root, apply(phase: number, recoil: number) {
    const pose = sampleClip(rest, phase * rest.frames);
    rig.apply(recoil ? respond(pose, sampleClip(reaction, reaction.frames * .42), recoil) : pose);
  } };
}

export function createPartner(id: Partner['id'], appearance: MukaebAppearance) {
  if (id === 'warden') {
    const rig = makeWarden();
    return { root: rig.root, apply: (_phase: number, recoil: number) => poseWarden(rig, 'flinch', 8 * recoil) };
  }
  if (id === 'shardback' || id === 'silt-hound' || id === 'ridge-kite') return creature(id);
  return traveler(id, appearance);
}

export function posePartner(actor: ReturnType<typeof createPartner>, partner: Partner, track: Sequence, time: number) {
  const { id, x, scale } = partner;
  const guard = braced(id);
  let recoil = 0, turn = 0;
  for (const beat of track.beats) {
    const age = time - beat.frame;
    if (age < 0 || age > 13) continue;
    const wave = MathUtils.smoothstep(age, 0, 2.6) * (1 - MathUtils.smoothstep(age, 2.6, 13));
    recoil = Math.max(recoil, wave);
    turn += wave * (beat.left ? -1 : 1);
  }
  const period = id === 'ridge-kite' ? 24 : 40;
  const cycles = Math.max(1, Math.round(track.frames / period));
  const phase = (track.playback === 'once' ? time / period : time / track.frames * cycles) % 1;
  actor.apply(phase, recoil);
  const hop = guard ? 0 : id === 'ridge-kite' ? .32 : id === 'scout' ? .23 : .08;
  actor.root.position.set(x + recoil * (guard ? .09 : .35), hop * recoil, .1 - .085 * turn);
  const facing = partner.kind === 'Creature' ? -1.15 : -.89;
  actor.root.rotation.set(0, facing + .142 * turn, (guard ? -.027 : -.084) * recoil);
  actor.root.scale.setScalar(scale);
}
