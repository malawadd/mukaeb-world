import { Graphics } from 'pixi.js';
import { CAMERA_ELEVATION } from '../../character/animations/framing';
import type { MukaebAppearance } from '../../character/appearance';
import { stagePosition, type StageFrame } from '../encounterModel';
import type { Vec3 } from '../model';
import { drawPixiEffects } from '../../vfx/drawing';

export type View = 'sprites' | 'mesh';
export type StageRenderer = { draw(frame: StageFrame): void; destroy(): void };
export type Mount = (host: HTMLElement, appearance: MukaebAppearance, onUnavailable: () => void) => Promise<StageRenderer>;
export const viewNames = ['Front', 'Front right', 'Right', 'Back right', 'Back', 'Back left', 'Left', 'Front left'];

const elevationCos = Math.cos(CAMERA_ELEVATION);
const elevationSin = Math.sin(CAMERA_ELEVATION);

export function stageLayout(width: number, height: number, frame: StageFrame) {
  const { view, direction } = frame;
  const units = Math.min(width * .94 / view.width, height * .92 / view.height);
  const x = width / 2, y = height / 2 + view.targetY * elevationCos * units;
  return {
    units, x, y, direction,
    project(position: Vec3) {
      const [px, py, pz] = stagePosition(position, frame);
      return { x: x + px * units, y: y + (pz * elevationSin - py * elevationCos) * units, depth: pz * elevationCos + py * elevationSin };
    },
  };
}

type Layout = ReturnType<typeof stageLayout>;

export function paintFloor(ground: Graphics, frame: StageFrame, layout: Layout) {
  const { x, y, units, project } = layout;
  const width = frame.view.width * .42 * units;
  ground.clear();
  ground.ellipse(x, y, width, width * elevationSin * .55).fill({ color: 0x754d37, alpha: .21 });
  ground.ellipse(x, y, width, width * elevationSin * .55).stroke({ color: 0xeac799, alpha: .36, width: 1 });
  ground.ellipse(x, y, width * .82, width * elevationSin * .45).stroke({ color: 0xeac799, alpha: .15, width: 1 });
  for (const actor of frame.actors) {
    const [ax, ay, az] = actor.position;
    const floor = project([ax, 0, az]);
    const radius = (actor.species === 'traveler' ? .65 : .43) * units * (actor.scale ?? 1);
    ground.ellipse(floor.x, floor.y, radius, radius * .43)
      .fill({ color: 0x301e19, alpha: .23 / (1 + Math.max(0, ay) * .65) });
  }
}

export function paintEffects(layer: Graphics, frame: StageFrame, layout: Layout) {
  layer.clear();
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
  if (frame.vfx) drawPixiEffects(layer, frame.vfx.filter(({ layer: kind }) => kind !== 'ground'), layout.project, layout.units);
}

export function paintGroundEffects(layer: Graphics, frame: StageFrame, layout: Layout) {
  layer.clear();
  if (frame.vfx) drawPixiEffects(layer, frame.vfx.filter(({ layer: kind }) => kind === 'ground'), layout.project, layout.units);
}
