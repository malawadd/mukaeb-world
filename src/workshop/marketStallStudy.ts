import { createMukaeb } from '../character/rig/character';
import { dressTradeCharacter, tradeAppearance } from '../character/rig/tradeCostume';
import type { GuildAppearance } from '../market/guildPitches';
import { guildStall } from '../market/guild/guildStallArt';
import { pitchFacing } from '../market/marketDistricts';
import { guideScale, positionRig } from '../playground/renderers/actors';
import { Studio } from './elements/studio';
import type { StudioKit } from './types';

export function buildShopDisplay(kit: StudioKit, look: GuildAppearance, pitch: number, clerkOnly = false) {
  const studio = new Studio(kit);
  const { decor, outfit } = look;
  if (!clerkOnly) {
    const facing = pitchFacing(pitch);
    const site = { x: 0, z: 1.04 * facing, pitch, color: 0x63998f, decor };
    for (const box of guildStall(site).boxes) {
      const mesh = studio.block([box.x * facing, box.y + box.h / 2, box.z * facing], [box.w, box.h, box.d], box.color,
        studio.fixed, !kit.low && box.shape === 'dressed');
      mesh.rotation.y = (box.yaw ?? 0) - (facing < 0 ? Math.PI : 0);
      if (box.riseZ) mesh.rotation.x = -Math.atan2(box.riseZ, box.d);
      if (box.riseX) mesh.rotation.z = Math.atan2(box.riseX, box.w);
    }
  }
  const variant = (pitch - 1) % 8;
  const clerk = createMukaeb(tradeAppearance(outfit, variant));
  dressTradeCharacter(clerk, outfit, variant);
  clerk.root.scale.setScalar(guideScale);
  clerk.root.position.set(0, .02, clerkOnly ? 0 : 1.04);
  clerk.root.rotation.y = clerkOnly ? 0 : .17;
  kit.root.add(clerk.root);
  studio.motion.push(phase => positionRig(clerk, 'wave', phase * 4, false));
  return studio.finish();
}

export function marketStallStudy(id: string, kit: StudioKit) {
  const look: GuildAppearance = id === 'weaver-stall' ? { decor: 'woven', outfit: 'weaver' }
    : id === 'potter-stall' ? { decor: 'pottery', outfit: 'apron' } : { decor: 'lanterns', outfit: 'porter' };
  return buildShopDisplay(kit, look, 1);
}
