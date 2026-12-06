import { emitSound } from '../sound';
import { heightAt } from '../terrain';
import type { RoamSnapshot } from '../types';
import { advanceSpellMotion } from './motion';
import { recoverFocus } from './state';
import { applySpellImpact, hasContact, scanSpell } from './targeting';

export { expireCast } from './motion';

export function advanceMagic(world: RoamSnapshot): RoamSnapshot {
  return advanceSpellMotion(recoverFocus(world), {
    ground: (world, x, z) => heightAt(world.zone, x, z),
    scan: scanSpell,
    struck: hasContact,
    impact: applySpellImpact,
    sound: emitSound,
  });
}
