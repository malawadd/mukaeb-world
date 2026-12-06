import { getClip } from '../../../character/animations/catalog';
import { FPS } from '../../../character/animations/model';
import type { RoamSnapshot } from '../types';
import { CHARGE_TICKS, getSpell } from './catalog';

const charge = getClip('cast-charge')!;

export function spellPlayback(world: Pick<RoamSnapshot, 'tick' | 'magic'>, reducedMotion: boolean) {
  const { cast } = world.magic;
  if (!cast) return null;
  const spell = getSpell(cast.id);
  const age = world.tick - cast.startedTick;
  const charging = spell.id === 'ridge-lightning' && age < CHARGE_TICKS;
  const clip = charging ? charge : getClip(spell.clip)!;
  const localAge = spell.id === 'ridge-lightning' && !charging ? age - CHARGE_TICKS : age;
  const heldFrame = charging ? 20 : age < spell.release ? 0 : (clip.cues.find(({ name }) => name === 'release')?.frame ?? 0);
  return { clip, at: reducedMotion ? heldFrame : localAge * FPS / 60 };
}
