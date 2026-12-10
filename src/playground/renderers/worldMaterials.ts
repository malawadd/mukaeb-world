import type { ShaderBit } from '@pixi/3d';

// Broad wind ripples follow the ground across tile seams. Fade them before they alias.
export const sandShader: ShaderBit = {
  name: 'mukaebSand',
  gl: { fragment: { material: `
    vec2 dune = vPosition.xz;
    float drift = sin(dune.x * 0.79 + dune.y * 0.43) + 0.47 * sin(dune.x * 1.57 - dune.y * 0.22);
    float wave = dune.y * 12.0 + dune.x * 3.4 + 2.2 * drift;
    float coverage = smoothstep(0.15, 1.25, drift) * (1.0 - smoothstep(0.35, 2.4, fwidth(wave)));
    float ripple = sin(wave) + 0.41 * sin(2.0 * wave + 1.1);
    albedo *= 1.0 + 0.054 * coverage * ripple;
  ` } },
};

// Work in local height so a dressed block keeps its lit lip when rotated or instanced.
export const stoneShader: ShaderBit = {
  name: 'mukaebStone',
  interStage: { vStoneHeight: 'f32' },
  gl: {
    vertex: { end: 'vStoneHeight = position.y + 0.5;' },
    fragment: { material: `
      float side = 1.0 - abs(normal.y);
      float ledge = smoothstep(0.92, 1.0, vStoneHeight);
      float foot = 1.0 - smoothstep(0.0, 0.48, vStoneHeight);
      albedo *= 1.0 + side * (0.16 * ledge - 0.24 * foot);
    ` },
  },
};

// Both cameras sample the same waves on the world axes, including vertical falls.
export const waterWaves = `
    vec2 pool = waterPoint.xz * vec2(2.6, 8.0);
    vec2 fall = vec2((waterPoint.x + waterPoint.z) * 15.0, waterPoint.y * 1.8 + clock * 5.0);
    vec2 p = mix(fall, pool, flatness);
    float a = sin(p.x + 1.5 * sin(p.y * 0.39 + clock * 0.74) - clock * 0.79);
    float b = sin(p.y + 1.1 * sin(p.x * 0.64 - clock * 0.57) + clock * 1.45);
    float crest = smoothstep(1.53, 1.91, a + b) * (1.0 - smoothstep(0.5, 2.6, fwidth(p.y)));
`;

export const waterShader: ShaderBit = {
  name: 'mukaebWater',
  bindings: { material: { waterTime: 'f32' } },
  gl: { fragment: { material: `
    float clock = material.waterTime;
    float flatness = smoothstep(0.35, 0.9, abs(normal.y));
    vec3 waterPoint = vPosition;
    ${waterWaves}
    float grazing = pow(1.0 - min(1.0, abs(dot(normal, viewDir))), 3.0);
    normal = normalize(normal + vec3(a, 0.0, b) * 0.095 * flatness);
    albedo *= 1.0 + 0.086 * (a + b);
    emissive += vec3(0.11, 0.32, 0.48) * grazing * flatness
              + vec3(0.42, 0.62, 0.64) * crest;
  ` } },
};
