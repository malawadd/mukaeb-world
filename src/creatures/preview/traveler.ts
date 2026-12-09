import { getClip } from '../../character/animations/catalog';
import { CAMERA_TARGET_Y } from '../../character/animations/framing';
import { sampleClip } from '../../character/animations/model';
import { appearanceKey, type MukaebAppearance } from '../../character/appearance';
import type { createMukaeb } from '../../character/rig/character';
import { addParentClothing, parentAppearance } from '../../character/rig/familyCostume';
import type { StageActor } from '../encounterModel';

// Use the same fixed pivot and span for all extended poses and facings.
export const extendedTravelerView = { worldHeight: 9.6, targetY: CAMERA_TARGET_Y };

export function travelerLook(actor: StageActor, fallback: MukaebAppearance) {
  const appearance = actor.appearance ?? fallback;
  const { wardrobe } = actor;
  const look = wardrobe ? parentAppearance(wardrobe, appearance) : appearance;
  return { look, key: `${wardrobe ?? 'traveler'}/${appearanceKey(look)}` };
}

export function dressTraveler(rig: ReturnType<typeof createMukaeb>, wardrobe: StageActor['wardrobe']) {
  if (!wardrobe) return;
  const core = rig.root.getObjectByName('rigid-cube')?.parent;
  if (!core) throw new Error('Missing the preview Traveler costume body');
  addParentClothing(core, wardrobe);
}

export function travelerPose(actor: StageActor) {
  if (actor.pose) return actor.pose;
  const clip = getClip(actor.clip);
  if (!clip) throw new Error(`Missing Traveler clip ${actor.clip}`);
  return sampleClip(clip, actor.frame);
}
