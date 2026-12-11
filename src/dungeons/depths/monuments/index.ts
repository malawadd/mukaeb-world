import type { BossId } from '../../catalog';
import { Masonry, type Build, type Site } from './masonry';
import { belltower } from './bells';
import { foundry } from './foundry';
import { starwell } from './starwell';
import { winter } from './ice';
import { orchard } from './orchard';
import { eclipse } from './solar';
import { quarry } from './lodestone';
import { sunken } from './sunken';

const halls: Record<BossId, Build> = {
  gloves: belltower,
  gauntlets: foundry,
  cannon: starwell,
  frost: winter,
  bloom: orchard,
  sun: eclipse,
  magnet: quarry,
};

export function monuments(id: BossId, low: boolean, sites: Site[]) {
  const s = new Masonry(low);
  if (sites.length) {
    halls[id](s, sites);
    sunken(s, id, sites);
  }
  const sample = (time: number, overhead = false, viewerZ?: number) => {
    for (const { root, z, roof } of s.regions) {
      const depth = viewerZ === undefined ? 0 : viewerZ - z;
      root.visible = !(overhead && roof) && depth > -52 && depth < 153;
    }
    for (const tick of s.animate) tick(time);
    for (const effect of s.motion) effect((time / 6) % 1);
  };
  sample(0);
  return { root: s.kit.root, sample };
}
