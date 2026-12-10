import * as T from 'three';
import type { StudioKit, Study } from './types';

// Each displacement repeats in space and in time, so the seam can be checked at 2× and 4×.
const flow: Record<string, string> = {
  fire: 'p.y -= phase; p.x += .046 * sin(k * (2. * p.y + phase)) + .016 * cos(k * (p.x + 3. * phase));',
  water: 'p += .025 * vec2(sin(k * (p.y * 3. + phase)), cos(k * (p.x * 2. + phase)));',
  cascade: 'p.y += phase * 3.; p.x += .012 * cos(k * (p.y * 2. + phase));',
  rain: 'p.y += phase * 4.; p.x += phase;',
  cloud: 'p.x -= phase; p.y += .018 * sin(k * (2. * p.x + phase));',
  sand: 'p.x -= phase; p.y += .013 * sin(k * (p.x + phase));',
  lava: 'p += .011 * vec2(sin(k * (3. * p.y + phase)), cos(k * (p.x + phase)));',
  cloth: 'p.y += .028 * sin(k * (p.x - phase)) + .006 * sin(k * (4. * p.x - 3. * phase));',
  palm: 'p.x += .018 * sin(k * (p.y + phase));',
  moss: 'p.x += .012 * sin(k * (2. * p.y + phase));',
};

export function makeTile(id: string, kit: StudioKit): Study {
  const heat = id === 'coal' || id === 'lava' || id === 'fire';
  const material = new T.ShaderMaterial({
    uniforms: { tile: { value: kit.texture(id) }, phase: { value: 0 }, repeatCount: { value: 2 }, aspect: { value: 1 } },
    vertexShader: `
      varying vec2 coords;
      void main() {
        coords = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D tile;
      uniform float phase, repeatCount, aspect;
      varying vec2 coords;
      const float k = 6.28318531;
      void main() {
        vec2 p = (coords - .5) * vec2(aspect, 1.) * repeatCount + .5;
        ${flow[id] ?? ''}
        vec3 pigment = texture2D(tile, p).rgb;
        float grain = sin(k * (p.x - p.y + phase));
        float beam = pow(max(0., grain), 8.);
        ${heat ? 'pigment *= 1. + .18 * sin(k * (p.y + 4. * phase)) + .15 * beam;'
          : 'pigment *= .94 + .09 * grain + .18 * beam;'}
        gl_FragColor = vec4(pigment, 1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  plane.frustumCulled = false;
  kit.root.add(plane);
  return {
    sample(phase) { material.uniforms.phase.value = phase; },
    setTile(aspect, repeat) {
      material.uniforms.aspect.value = aspect;
      material.uniforms.repeatCount.value = repeat;
    },
  };
}
