import type { Graphics } from 'pixi.js';
import { groundOval, project } from '../playground/renderers/projection';
import type { PlazaScenery } from './labRender';

/** Project the roof and the footprint into a single shadow, avoiding stacked dark bands. */
export function paintPlazaShade(target: Graphics, structures: readonly PlazaScenery[]) {
  for (const { boxes, cameraCutout, cutaway } of structures) {
    if (!boxes.length || cutaway || cameraCutout) continue;
    const roof = boxes.filter((b) => b.finish === 'cloth' && b.riseZ && b.d > 1);
    const body = boxes.reduce((a, b) => b.w * b.d * b.h > a.w * a.d * a.h ? b : a);
    const piece = roof.length > 2 ? roof[Math.floor(roof.length / 2)] : body;
    const side = Math.abs(Math.sin(piece.yaw ?? 0)) > .75;
    const w = piece.w * (piece === body ? 1 : roof.length);
    const rx = (side ? piece.d : w) / 2, rz = (side ? w : piece.d) / 2;
    const height = piece.y + piece.h;
    if (height < .3 || rx * rz < .03 || height > 10) continue;
    const dx = height * .64, dz = height * .43;
    const polygon = [[-rx, -rz], [rx, -rz], [rx + dx, -rz + dz],
      [rx + dx, rz + dz], [-rx + dx, rz + dz], [-rx, rz]];
    target.poly(polygon.flatMap(([u, v]) => {
      const p = project(piece.x + u, .031, piece.z + v);
      return [p.x, p.y];
    })).fill({ color: 0x3a2753, alpha: .26 });
    groundOval(target, piece.x, piece.z, Math.min(2.9, Math.sqrt(rx * rz) * 1.34), 0x3d2244, .16);
  }
}
