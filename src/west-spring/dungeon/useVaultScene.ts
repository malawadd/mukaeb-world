import type { MukaebAppearance } from '../../character/appearance';
import type { RoamView } from '../../free-roam/sceneTypes';
import { craft } from '../../free-roam/renderers/storybookKit';
import { useState } from 'react';
import type { UndertowCheckpoint } from '../quest/undertowCheckpoint';
import { bossCompanions } from './boss';
import { vaultEffects, vaultScenery } from './vaultArt';
import { courtDressing, createVault, stepVault, type VaultState } from './vaultSimulation';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';

const undertowRules: ExpeditionRules<ReturnType<typeof createVault>> = {
  create: createVault, step: stepVault, scenery: vaultScenery,
  effects: (world, reducedMotion) => {
    const effects = vaultEffects({ room: world.room, tick: world.tick, player: world.player,
      rooms: world.rooms, boss: world.boss, allies: world.room === 'boss' ? bossCompanions(world.boss) : undefined, reducedMotion });
    if (world.room === 'boss') {
      const { x, z } = courtDressing;
      effects.push({ id: 'undertow-court-dressing', x, y: 0, z, boxes: [
        craft(x, .015, z, 2.0, .12, 1.22, 0x468485, 'tile', 'dressed'),
        craft(x, .14, z, .76, .26, .55, 0xb09e76, 'cloth', 'dressed'),
        craft(x, .38, z, .51, .12, .43, world.dressingUsed ? 0x7e7464 : 0xa7df7f, world.dressingUsed ? 'cloth' : 'lamp'),
      ] });
    }
    if (world.tick >= world.wardUntil) return effects;
    const { x, y, z } = world.player;
    effects.push({ id: 'undertow-player-ward', x, y, z, groundEffect: true, boxes: Array.from({ length: 14 }, (_, index) => {
      const angle = index * Math.PI / 7;
      return craft(x + Math.sin(angle) * 1.17, y + .095, z + Math.cos(angle) * 1.17,
        .45, .12, .19, 0x91e0d6, 'lamp', 'dressed', angle);
    }) });
    return effects;
  },
};

export function useVaultScene(appearance: MukaebAppearance, startingView: RoamView, dry: boolean, reduced: boolean,
  onReturn: (cleared: boolean, world: VaultState) => void, resume?: UndertowCheckpoint) {
  const [rules] = useState(() => ({ ...undertowRules, create: (dry: boolean) => createVault(dry, resume) }));
  return useExpeditionScene(appearance, startingView, dry, reduced, onReturn, rules);
}
