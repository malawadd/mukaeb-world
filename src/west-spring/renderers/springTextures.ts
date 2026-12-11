import { CanvasSource, Texture } from 'pixi.js';
import { finishStudy, makeArtTexture, type ArtTexture } from '../../free-roam/renderers/artTextures';
import { hash } from '../../free-roam/renderers/cubeArt';

const size = 128;

function ochreBlocks(context: CanvasRenderingContext2D) {
  const courses = 6, course = size / courses;
  for (let row = 0; row < courses; row++) {
    const height = Math.ceil(course);
    for (let col = -1; col < 6; col++) {
      const x = col * 24 + (row % 2 ? -12 : 0), top = Math.round(row * course);
      const tone = Math.floor(hash(col, row, 861) * 24);
      context.fillStyle = `rgb(${232 + tone},${217 + tone},${198 + tone})`;
      context.beginPath();
      context.moveTo(x + 2, top + 2);
      context.lineTo(x + 20, top + 1);
      context.lineTo(x + 23, top + 3);
      context.lineTo(x + 23, top + height - 3);
      context.lineTo(x + 21, top + height - 1);
      context.lineTo(x + 3, top + height - 1);
      context.lineTo(x + 1, top + height - 4);
      context.closePath();
      context.fill();
      context.fillStyle = '#fcf5df';
      context.fillRect(x + 5, top + 2, 14, 1);
    }
  }
}

function pores(context: CanvasRenderingContext2D, material: ArtTexture) {
  const seed = material.length * 11;
  for (let i = 0; i < 1900; i++) {
    const x = hash(i, 12, seed) * size, y = hash(i, 27, seed) * size;
    const scale = hash(i, 13, seed), contrast = material === 'sand' ? .23 : .58;
    context.fillStyle = scale > .63 ? `rgba(255,253,244,${scale * contrast})` : `rgba(86,52,41,${(1 - scale) * contrast * .25})`;
    context.fillRect(x, y, .65 + scale, .52 + scale * 1.2);
  }
}

export function makeSpringTexture(material: ArtTexture) {
  if (material !== 'stone' && material !== 'brick' && material !== 'sand') return makeArtTexture(material, 'sunlit');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  context.fillStyle = material === 'brick' ? '#bd9f82' : material === 'sand' ? '#f6eee1' : '#f5e9d7';
  context.fillRect(0, 0, size, size);
  if (material === 'brick') ochreBlocks(context);
  pores(context, material);
  finishStudy(context, material);
  return new Texture({ source: new CanvasSource({ resource: canvas, scaleMode: 'linear', addressMode: 'repeat', autoGenerateMipmaps: true }) });
}
