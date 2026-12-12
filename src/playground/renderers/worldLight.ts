import { PostEffect, SHADOW_QUALITY_SIZE, type ShadowFilter, type ShadowQuality } from '@pixi/3d';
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

export function worldPasses(enhanced: boolean, perspective = true, settings?: { contact: boolean; grade: boolean }) {
  const effects: PostEffect[] = [];
  // The depth reconstruction used by SSAO assumes perspective projection.
  if (perspective && (settings?.contact ?? enhanced)) effects.push(new SsaoEffect({
    stage: 'afterToneMapping', resolution: .5, samples: 10, radius: .62,
    maxDistance: .42, bias: .028, intensity: .85, power: 1.25, fadeDistance: [27, 56],
  }));
  if (settings?.grade ?? enhanced) effects.push(new WorldGrade({ stage: 'afterToneMapping' }));
  return effects;
}

// Larger filter kernels read farther across sloped surfaces. Scale the comparison
// offset in texels and let Pixi choose the normal offset from each map's footprint.
export function shadowBias(quality: ShadowQuality, filter: ShadowFilter) {
  return { hard: .5, pcf: 1, 'pcf-high': 1.6 }[filter] / SHADOW_QUALITY_SIZE[quality];
}

export function marketShadow(quality: ShadowQuality, filter: ShadowFilter) {
  // Reserve the near map for moving characters and close conversation shots.
  return { cascades: 2 as const, maxDistance: 38, lambda: .47, bias: shadowBias(quality, filter) };
}

export function outdoorShadow(quality: ShadowQuality, filter: ShadowFilter) {
  return { cascades: 2 as const, maxDistance: 65, lambda: .43, bias: shadowBias(quality, filter), update: [1, 2] };
}
