import { Geometry, GlProgram, Mesh, Shader, UniformGroup } from 'pixi.js';
import type { Position } from '../../free-roam/sim/types';
import { waterWaves } from '../../playground/renderers/worldMaterials';

const vertex = `#version 300 es
  precision highp float;
  in vec2 aPosition;
  in vec4 aSurface;
  in vec3 aColor;
  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform mat3 uTransformMatrix;
  out vec4 vSurface;
  out vec3 vColor;
  void main() {
    mat3 transform = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((transform * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vSurface = aSurface;
    vColor = aColor;
  }
`;

const fragment = `#version 300 es
  precision highp float;
  in vec4 vSurface;
  in vec3 vColor;
  uniform float uWaterTime;
  out vec4 finalColor;
  void main() {
    vec3 waterPoint = vSurface.xyz;
    float flatness = smoothstep(0.35, 0.9, vSurface.w);
    float clock = uWaterTime;
    ${waterWaves}
    vec3 color = vColor * (1.0 + 0.052 * (a + b));
    finalColor = vec4(mix(color, vec3(0.87, 1.0, 0.98), crest * 0.59), 1.0);
  }
`;

type WaterFace = { points: number[]; corners: readonly Position[]; normal: Position; color: number };

export function overheadWater() {
  const waves = new UniformGroup({ uWaterTime: { value: 0, type: 'f32' } });
  const program = GlProgram.from({ name: 'spring-water', vertex, fragment });
  const shader = new Shader({ glProgram: program, resources: { waves } });
  return {
    draw(time: number) { waves.uniforms.uWaterTime = time; },
    surface(faces: WaterFace[]) {
      const positions: number[] = [], surfaces: number[] = [], colors: number[] = [];
      for (const { points, corners, normal, color } of faces) {
        positions.push(...points);
        for (const { x, y, z } of corners) {
          surfaces.push(x, y, z, Math.abs(normal.y));
          colors.push((color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255);
        }
      }
      const geometry = new Geometry({
        attributes: {
          aPosition: { buffer: new Float32Array(positions), format: 'float32x2' },
          aSurface: { buffer: new Float32Array(surfaces), format: 'float32x4' },
          aColor: { buffer: new Float32Array(colors), format: 'float32x3' },
        },
        indexBuffer: Uint32Array.from({ length: positions.length / 2 }, (_, i) => i),
      });
      const mesh = new Mesh({ geometry, shader });
      mesh.once('destroyed', () => geometry.destroy(true));
      return mesh;
    },
    destroy() { shader.destroy(); },
  };
}
