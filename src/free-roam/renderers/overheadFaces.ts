import { cameraYaw, overheadElevation } from '../../playground/renderers/actors';
import { hash, shade, solidOutline, topScale, type CubeArt } from './cubeArt';

const viewCosine = Math.cos(cameraYaw), viewSine = Math.sin(cameraYaw);
const tilt = Math.sin(overheadElevation), vertical = Math.cos(overheadElevation);
const square = solidOutline();

export type OverheadFace = (points: Float64Array, count: number, color: number, alpha: number, surface?: boolean) => void;

export function makeOverheadProjector() {
  const bottom = new Float64Array(16), top = new Float64Array(16);
  const depths = new Float64Array(8), face = new Float64Array(8);
  const tones = new Map<number, readonly [number, number, number]>();
  let contrastBefore = 1;

  function bandPoint(first: number, next: number, across: number, rise: number, destination: number) {
    for (let axis = 0; axis < 2; axis++) {
      const a = bottom[first + axis] + (top[first + axis] - bottom[first + axis]) * rise;
      const b = bottom[next + axis] + (top[next + axis] - bottom[next + axis]) * rise;
      face[destination + axis] = a + (b - a) * across;
    }
  }

  return (item: CubeArt, draw: OverheadFace, contrast = 1) => {
    const { x, y, z, w, h, d, color, shape, finish } = item;
    const yaw = item.yaw ?? 0;
    const sine = Math.sin(yaw), cosine = Math.cos(yaw);
    const outline = shape ? solidOutline(shape) : square;
    const pinch = topScale(shape);
    const alpha = item.alpha ?? 1;
    const centerX = x * viewCosine - z * viewSine;
    const centerY = (x * viewSine + z * viewCosine) * tilt - y * vertical;
    const high = centerY - h * vertical;
    const bands = finish && h > .48 && w > .9 && finish !== 'lamp' && finish !== 'water'
      ? finish === 'stone' || finish === 'brick' ? Math.min(4, Math.floor(h + .7)) : 1
      : 0;
    if (contrast !== contrastBefore) {
      contrastBefore = contrast;
      tones.clear();
    }
    let shades = tones.get(color);
    if (!shades) {
      shades = [shade(color, 1 - .16 * contrast), shade(color, 1 - .31 * contrast), shade(color, 1 + .12 * contrast)];
      tones.set(color, shades);
    }
    for (let i = 0; i < outline.length; i++) {
      const u = outline[i][0] * w, v = outline[i][1] * d;
      const dx = u * cosine + v * sine, dz = v * cosine - u * sine;
      const across = dx * viewCosine - dz * viewSine;
      const depth = dx * viewSine + dz * viewCosine;
      depths[i] = depth;
      bottom[2 * i] = centerX + across;
      const slope = ((item.riseX ?? 0) * outline[i][0] + (item.riseZ ?? 0) * outline[i][1]) * vertical;
      bottom[2 * i + 1] = centerY + depth * tilt - slope;
      top[2 * i] = centerX + across * pinch;
      top[2 * i + 1] = high + depth * tilt * pinch - slope;
    }
    for (let index = 0; index < outline.length; index++) {
      const next = (index + 1) % outline.length;
      if (depths[index] + depths[next] < 0) continue;
      const a = 2 * index, b = 2 * next;
      face[0] = bottom[a]; face[1] = bottom[a + 1];
      face[2] = bottom[b]; face[3] = bottom[b + 1];
      face[4] = top[b]; face[5] = top[b + 1];
      face[6] = top[a]; face[7] = top[a + 1];
      const color = shades[index & 1];
      draw(face, 4, color, alpha);
      for (let band = 0; band < bands; band++) {
        const y0 = (band + .36 + hash(index, band, 22) * .16) / bands;
        const y1 = y0 + Math.min(.055, .12 / bands);
        const start = .05 + .11 * hash(band, index, 4), end = .83 + .11 * hash(index, band, 8);
        bandPoint(a, b, start, y0, 0);
        bandPoint(a, b, end, y0, 2);
        bandPoint(a, b, end, y1, 4);
        bandPoint(a, b, start, y1, 6);
        draw(face, 4, shade(color, band % 2 ? 1.18 : .79), alpha * .70, false);
      }
    }
    draw(top, outline.length, shades[2], alpha);
  };
}
