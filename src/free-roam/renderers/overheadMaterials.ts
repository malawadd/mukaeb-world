import { CanvasSource, Matrix, Texture, type FillStyle } from 'pixi.js';
import { cameraYaw, overheadElevation } from '../../playground/renderers/actors';
import type { EnvironmentStyle } from '../environment';
import { artTextureSize, paintArtTexture, type ArtTexture } from './artTextures';

type MaterialFill = Pick<FillStyle, 'texture' | 'matrix' | 'textureSpace'>;
type Slot = { context: CanvasRenderingContext2D; source: CanvasSource; texture: Texture; fill: MaterialFill };

const dimensions = {
  sand: [8.7, 6.5], stone: [4.2, 2.6], brick: [3, 2.3], tile: [1.8, 1.1],
  timber: [2.9, 2], cloth: [1.7, 1.2], salt: [3.4, 2.4], water: [4, 2],
} satisfies Record<ArtTexture, readonly [number, number]>;

function textureMatrix(material: ArtTexture) {
  const [width, height] = dimensions[material];
  const w = width / artTextureSize, h = height / artTextureSize;
  if (material !== 'sand') return new Matrix(w, 0, 0, h);
  const cosine = Math.cos(cameraYaw), sine = Math.sin(cameraYaw), tilt = Math.sin(overheadElevation);
  return new Matrix(cosine * w, sine * tilt * w, -sine * h, cosine * tilt * h);
}

export function makeOverheadMaterials() {
  const slots = new Map<ArtTexture, Slot>();
  let style: EnvironmentStyle = 'classic';

  function paint(material: ArtTexture, slot: Slot) {
    const { context, source } = slot;
    if (style === 'classic') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, artTextureSize, artTextureSize);
    } else paintArtTexture(context, material, style);
    source.update();
  }

  function fill(material: ArtTexture): MaterialFill | undefined {
    const known = slots.get(material);
    if (known) return known.fill;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = artTextureSize;
    const context = canvas.getContext('2d');
    if (!context) return;
    const source = new CanvasSource({ resource: canvas, addressMode: 'repeat', scaleMode: 'linear', autoGenerateMipmaps: true });
    const texture = new Texture({ source });
    const slot: Slot = { context, source, texture, fill: { texture, matrix: textureMatrix(material), textureSpace: 'global' } };
    paint(material, slot);
    slots.set(material, slot);
    return slot.fill;
  }

  return {
    fill,
    setStyle(next: EnvironmentStyle) {
      if (next === style) return;
      style = next;
      for (const [material, slot] of slots) paint(material, slot);
    },
    get residentTextures() { return slots.size; },
    destroy() { for (const { texture } of slots.values()) texture.destroy(true); slots.clear(); },
  };
}
