import type { CreatureRig } from '../creatures/model';
import { creatureRig } from '../creatures/rig';
import { box } from '../character/rig/geometry';
import { joint } from '../character/animations/model';

export const wardenFraming = { worldHeight: 6.6, targetY: 1.6 };

export function makeWarden(): CreatureRig {
  const rig = creatureRig();
  const body = rig.part('body', rig.root, [0, 1.02, 0]);
  const head = rig.part('head', body, [0, .86, .11]);
  const arm = rig.part('arm', body, [.65, .32, .05]);
  const guard = rig.part('guard', body, [-.71, .29, .2]);
  const stone = '#8e6043', clay = '#bd854f', brass = '#dfab5e', shadow = '#513f36';
  for (const side of [-1, 1]) {
    box(rig.root, [.48, .44, .63], [side * .43, .22, .13], shadow);
    box(body, [.43, .86, .49], [side * .43, -.54, 0], stone);
    box(body, [.57, .38, .63], [side * .61, .36, -.026], clay);
    box(head, [.15, .10, .07], [side * .22, .14, .41], '#ffe0a1');
  }
  box(body, [1.19, .91, .65], [0, .02, 0], stone);
  box(body, [.92, .16, .12], [0, -.03, .37], brass);
  box(head, [1.02, .69, .79], [0, .16, 0], clay);
  box(head, [1.08, .16, .82], [0, .54, 0], brass);
  box(arm, [.32, .44, .38], [.23, -.13, .08], stone);
  box(arm, [.17, .83, .16], [.34, -.38, .43], shadow).rotation.x = 1.06;
  box(arm, [.58, .37, .42], [.34, -.01, .87], brass).rotation.y = .32;
  box(guard, [.40, .51, .46], [-.15, -.10, .13], shadow);
  box(guard, [.51, .59, .16], [-.16, -.09, .36], clay);
  rig.part('weapon', arm, [.34, -.01, 1.07]);
  return rig.finish();
}

export function poseWarden(rig: CreatureRig, clip: string, frame: number) {
  if (clip === 'sweep') {
    const wind = Math.min(1, frame / 7);
    const cut = Math.min(1, Math.max(0, frame - 7) / 3);
    const recover = Math.min(1, Math.max(0, frame - 10) / 10);
    const turn = (wind * -.72 + cut * 1.73) * (1 - recover);
    rig.apply({ body: joint(0, -.12 * wind * (1 - recover), 0, -.12 * wind, turn * .58),
      arm: joint(0, .22 * wind * (1 - cut), 0, -.18 * wind, turn), guard: joint(0, 0, .12, 0, turn * -.14) });
    return;
  }
  const recoil = clip === 'flinch' ? Math.sin(Math.PI * Math.min(1, frame / 16)) : 0;
  rig.apply({ body: joint(0, recoil * .06, -recoil * .17, -recoil * .26), head: joint(0, 0, 0, recoil * .21) });
}
