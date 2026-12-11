import { Graphics } from 'pixi.js';
import { CAMERA_ELEVATION } from '../../character/animations/framing';
import type { MukaebAppearance } from '../../character/appearance';
import { stagePosition, type StageFrame } from '../encounterModel';
import type { Vec3 } from '../model';
import { drawPixiEffects } from '../../vfx/drawing';
import type { effectLayer } from '../../vfx/pixiLight';
import { graphicsTier } from '../../graphics/quality';

export type View = 'sprites' | 'mesh';
export type StageRenderer = { draw(frame: StageFrame): void; destroy(): void };
export type Mount = (host: HTMLElement, appearance: MukaebAppearance, onUnavailable: () => void) => Promise<StageRenderer>;
export const viewNames = ['Front', 'Front right', 'Right', 'Back right', 'Back', 'Back left', 'Left', 'Front left'];

export function stageLayout(width: number, height: number, frame: StageFrame) {
  const { view, direction } = frame;
  const elevation = view.elevation ?? CAMERA_ELEVATION;
  const elevationCos = Math.cos(elevation), elevationSin = Math.sin(elevation);
  const units = Math.min(width * .94 / view.width, height * .92 / view.height);
  const x = width / 2, y = height / 2 + view.targetY * elevationCos * units;
  return {
    units, x, y, direction, elevationSin,
    project(position: Vec3) {
      const [px, py, pz] = stagePosition(position, frame);
      return { x: x + px * units, y: y + (pz * elevationSin - py * elevationCos) * units, depth: pz * elevationCos + py * elevationSin };
    },
  };
}

type Layout = ReturnType<typeof stageLayout>;

export function paintFloor(ground: Graphics, frame: StageFrame, layout: Layout) {
  const { x, y, units, project, elevationSin } = layout;
  const width = frame.view.width * .42 * units;
  ground.clear();
  if (!frame.courtyard) {
    ground.ellipse(x, y, width, width * elevationSin * .55).fill({ color: 0x754d37, alpha: .21 });
    ground.ellipse(x, y, width, width * elevationSin * .55).stroke({ color: 0xeac799, alpha: .36, width: 1 });
    ground.ellipse(x, y, width * .82, width * elevationSin * .45).stroke({ color: 0xeac799, alpha: .15, width: 1 });
  }
  for (const actor of frame.actors) {
    const [ax, ay, az] = actor.position;
    const floor = project([ax, 0, az]);
    const radius = (actor.species === 'traveler' ? .65 : .43) * units * (actor.scale ?? 1);
    if (frame.courtyard) {
      ground.ellipse(floor.x + radius * .33, floor.y - radius * .24, radius * 1.43, radius * .88)
        .fill({ color: 0x512b3f, alpha: .13 });
      ground.ellipse(floor.x, floor.y, radius * 1.16, radius * .55).fill({ color: 0x602629, alpha: .15 });
    }
    ground.ellipse(floor.x, floor.y, radius, radius * .43)
      .fill({ color: 0x301e19, alpha: .23 / (1 + Math.max(0, ay) * .65) });
  }
}

type EffectPlane = ReturnType<typeof effectLayer>;

function paintPlane(plane: EffectPlane, frame: StageFrame, layout: Layout, ground: boolean) {
  if (!frame.vfx?.length) return;
  const marks = frame.vfx.filter(({ layer }) => (layer === 'ground') === ground);
  const lights = !frame.reducedEffects && graphicsTier() === 'high';
  drawPixiEffects(plane.ink, marks, layout.project, layout.units, lights ? plane.stamp : undefined);
}

export function paintEffects(plane: EffectPlane, frame: StageFrame, layout: Layout) {
  plane.clear();
  const layer = plane.ink;
  for (const effect of frame.effects) {
    const { x, y } = layout.project(effect.position);
    const { units } = layout;
    const progress = effect.age;
    const color = effect.kind === 'glow' ? 0xffc365 : effect.kind === 'dust' ? 0xe0b789 : 0xff9d56;
    layer.ellipse(x, y, units * (.2 + progress * .7), units * (.10 + progress * .39))
      .stroke({ color, width: effect.kind === 'glow' ? 2 : 1.4, alpha: (1 - progress) * .65 });
    for (let index = 0; index < 7; index++) {
      const angle = index * Math.PI * 2 / 7;
      const dx = Math.cos(angle) * units * (.11 + progress * .72);
      const dy = Math.sin(angle) * units * (.05 + progress * .29);
      layer.circle(x + dx, y + dy - Math.sin(progress * Math.PI) * units * .23, 1 + (1 - progress) * 2)
        .fill({ color, alpha: (1 - progress) * .77 });
    }
  }
  paintPlane(plane, frame, layout, false);
}

export function paintGroundEffects(plane: EffectPlane, frame: StageFrame, layout: Layout) {
  plane.clear();
  paintPlane(plane, frame, layout, true);
}
