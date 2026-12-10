import { PostEffect } from '@pixi/3d';
import { SsaoEffect } from '@pixi/3d/extras';
import { colorGrade } from './colorGrade';

// All world surfaces request WebGL 2. Run in display space so float targets are optional.
class WorldGrade extends PostEffect {
  protected readonly fragment = {
    gpu: '',
    gl: `${colorGrade}
      vec4 effect(vec2 uv) {
        return gradeWorld(sampleColor(uv), uv);
      }`,
  };
}

export function worldPasses(enhanced: boolean, perspective = true) {
  if (!enhanced) return [];
  const grade = new WorldGrade({ stage: 'afterToneMapping' });
  // The depth reconstruction used by SSAO assumes perspective projection.
  if (!perspective) return [grade];
  const contact = new SsaoEffect({
    stage: 'afterToneMapping', resolution: .5, samples: 10, radius: .62,
    maxDistance: .42, bias: .028, intensity: .85, power: 1.25, fadeDistance: [27, 56],
  });
  return [contact, grade];
}

export const outdoorShadow = {
  cascades: 2 as const, maxDistance: 65, lambda: .43, bias: .00095, normalBias: .038, update: [1, 2],
};
