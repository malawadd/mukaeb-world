import { Buffer, BufferUsage, Geometry, GlProgram, Mesh, Shader } from 'pixi.js';
import { depth } from '../../playground/renderers/projection';
import type { CubeArt } from './cubeArt';
import { makeOverheadProjector, type OverheadFace } from './overheadFaces';

const vertex = /* glsl */ `
  in vec2 aPosition;
  in vec4 aColor;
  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform mat3 uTransformMatrix;
  uniform vec4 uWorldColorAlpha;
  uniform vec4 uColor;
  out vec4 vColor;

  void main() {
    mat3 transform = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((transform * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vColor = vec4(aColor.rgb * aColor.a, aColor.a) * uColor * uWorldColorAlpha;
  }
`;

const fragment = /* glsl */ `
  in vec4 vColor;
  out vec4 finalColor;

  void main() {
    finalColor = vColor;
  }
`;

const stride = 12;
const words = stride / Float32Array.BYTES_PER_ELEMENT;

export function makeOverheadTraffic() {
  let positions = new Float32Array(768 * words);
  let rgba = new Uint8Array(positions.buffer);
  let indices = new Uint32Array(1152);
  let vertexCount = 0, indexCount = 0;
  const verticesGpu = new Buffer({ data: positions, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST });
  const indicesGpu = new Buffer({ data: indices, usage: BufferUsage.INDEX | BufferUsage.COPY_DST });
  const geometry = new Geometry({
    attributes: {
      aPosition: { buffer: verticesGpu, stride, offset: 0, format: 'float32x2' },
      aColor: { buffer: verticesGpu, stride, offset: 8, format: 'unorm8x4' },
    },
    indexBuffer: indicesGpu,
  });
  const shader = new Shader({ glProgram: GlProgram.from({ name: 'overhead-traffic', vertex, fragment }) });
  const mesh = new Mesh({ geometry, shader });
  mesh.visible = false;
  const projectFaces = makeOverheadProjector();
  const order: { cube: CubeArt; distance: number }[] = [];

  function reserve(vertices: number, index: number) {
    if (vertices * words > positions.length) {
      const next = new Float32Array(Math.max(positions.length * 2, vertices * words));
      new Uint8Array(next.buffer).set(rgba);
      positions = next;
      rgba = new Uint8Array(next.buffer);
    }
    if (index > indices.length) {
      const next = new Uint32Array(Math.max(indices.length * 2, index));
      next.set(indices);
      indices = next;
    }
  }

  const writeFace: OverheadFace = (points, count, color, alpha) => {
    reserve(vertexCount + count, indexCount + (count - 2) * 3);
    const start = vertexCount;
    const red = color >> 16 & 255, green = color >> 8 & 255, blue = color & 255, opacity = Math.round(alpha * 255);
    for (let corner = 0; corner < count; corner++) {
      positions[vertexCount * words] = points[corner * 2];
      positions[vertexCount * words + 1] = points[corner * 2 + 1];
      const offset = vertexCount * stride + 8;
      rgba[offset] = red;
      rgba[offset + 1] = green;
      rgba[offset + 2] = blue;
      rgba[offset + 3] = opacity;
      vertexCount++;
    }
    for (let corner = 1; corner < count - 1; corner++) {
      indices[indexCount++] = start;
      indices[indexCount++] = start + corner;
      indices[indexCount++] = start + corner + 1;
    }
  };

  return {
    mesh,
    draw(boxes: readonly CubeArt[]) {
      mesh.visible = boxes.length > 0;
      if (!mesh.visible) return;
      vertexCount = 0;
      indexCount = 0;
      reserve(boxes.length * 12, boxes.length * 18);
      order.length = boxes.length;
      for (let index = 0; index < boxes.length; index++) {
        const cube = boxes[index];
        const distance = depth(cube.x, cube.z) + cube.y * .47;
        const entry = order[index];
        if (entry) { entry.cube = cube; entry.distance = distance; }
        else order[index] = { cube, distance };
      }
      order.sort((first, next) => first.distance - next.distance);
      for (const { cube } of order) projectFaces(cube, writeFace);
      verticesGpu.setDataWithSize(positions, vertexCount * words, true);
      indicesGpu.setDataWithSize(indices, indexCount, true);
      geometry.indexCount = indexCount;
    },
    destroy() {
      mesh.destroy();
      geometry.destroy(true);
      shader.destroy();
    },
  };
}
