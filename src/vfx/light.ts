type Point = { x: number; y: number };
type Mark = {
  points: Point[]; width: number; color: number; alpha: number; filled?: boolean;
  phase: string; ground: boolean;
};
export type Stamp = (kind: 'glow' | 'flare', x: number, y: number, width: number, height: number,
  rotation: number, color: number, alpha: number) => void;

// The same two small masks light the live Pixi layers and transparent atlas exports.
export function lightMask(kind: 'glow' | 'flare', color = 0xffffff) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const pigment = '#' + color.toString(16).padStart(6, '0');
  ctx.translate(48, 48);
  if (kind === 'glow') {
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 48);
    shade.addColorStop(0, pigment);
    shade.addColorStop(.23, pigment + 'ac');
    shade.addColorStop(.52, pigment + '3f');
    shade.addColorStop(.82, pigment + '09');
    shade.addColorStop(1, pigment + '00');
    ctx.fillStyle = shade;
    ctx.fillRect(-48, -48, 96, 96);
  } else {
    ctx.fillStyle = pigment;
    ctx.moveTo(0, -47);
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(3, -3, 47, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
  }
  return canvas;
}

export function illuminate(marks: Mark[], units: number, stamp: Stamp) {
  let glows = 0;
  let flares = 0;
  for (const { points, width, color, alpha, filled, phase, ground } of marks) {
    if (glows >= 36) break;
    if (phase === 'tell' || alpha < .22) continue;
    const r = color >> 16, g = color >> 8 & 255, b = color & 255;
    const peak = Math.max(r, g, b);
    if (peak < 218) continue;
    const first = points[0], last = points[points.length - 1];
    let left = first.x, right = first.x, top = first.y, bottom = first.y;
    for (const { x, y } of points) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    const length = Math.hypot(right - left, bottom - top);
    const small = length < .49 * units;
    if (filled && length > 1.4 * units) continue;
    const energy = Math.min(1, (peak - 202) / 44) * alpha;
    const diameter = Math.min(.95 * units, .37 * units + width * 4 + length * .39);
    const x = (left + right) / 2, y = (top + bottom) / 2;
    if (!filled && !small) {
      // Follow bends and leave the empty center of a large ring clear.
      for (let i = 1; i < points.length && glows < 36; i++) {
        const a = points[i - 1], b = points[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const spread = Math.min(.56 * units, width * 5 + .2 * units);
        const length = Math.hypot(dx, dy);
        stamp('glow', a.x + dx / 2, a.y + dy / 2, length + Math.min(.24 * units, length * .52) + spread, spread,
          Math.atan2(dy, dx), color, .27 * energy);
        glows++;
      }
    } else {
      stamp('glow', x, y, Math.max(diameter, length * 1.45), diameter * (ground ? .6 : 1),
        Math.atan2(last.y - first.y, last.x - first.x), color, energy * (small ? .32 : .46));
      glows++;
    }
    if (small && !ground && filled && Math.min(r, g, b) > 169 && length > units * .11 && flares < 6) {
      const size = Math.min(.42 * units, length * 1.19);
      stamp('flare', x, y, size * .76, size, .23, 0xfff9de, .94 * energy);
      flares++;
    }
  }
}

const tinted = new Map<string, HTMLCanvasElement>();
export function canvasLight(ctx: CanvasRenderingContext2D): Stamp {
  return (kind, x, y, width, height, rotation, color, alpha) => {
    const key = kind + color;
    let mask = tinted.get(key);
    if (!mask) {
      if (tinted.size >= 96) tinted.delete(tinted.keys().next().value!);
      mask = lightMask(kind, color);
      tinted.set(key, mask);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(mask, -width / 2, -height / 2, width, height);
    ctx.restore();
  };
}
