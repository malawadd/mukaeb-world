import { CanvasSource, Graphics, Sprite, Texture } from 'pixi.js';
import { drawClipEffect } from '../character/animations/effects';
import { CELL, PIVOT } from '../character/animations/framing';
import type { PreviewFrame } from './stageTypes';

export function stageLayout(width: number, height: number) {
  const cellSize = Math.min(width * .95, height * 1.03);
  const scale = cellSize / CELL;
  const x = (width - cellSize) / 2;
  const y = (height - cellSize) / 2;
  return { cellSize, scale, x, y, floorX: x + PIVOT.x * scale, floorY: y + PIVOT.y * scale };
}

type StageLayout = ReturnType<typeof stageLayout>;

export function createStageFloor() {
  const graphics = new Graphics();
  let previousSize = 0;
  return {
    graphics,
    draw({ cellSize, floorX, floorY }: StageLayout) {
      const changed = cellSize !== previousSize;
      graphics.position.set(floorX, floorY);
      if (!changed) return;
      previousSize = cellSize;
      const radius = cellSize * .38;
      graphics.clear();
      graphics.ellipse(0, 1, radius * .53, radius * .23).fill({ color: 0x081210, alpha: .18 });
      graphics.ellipse(0, 1, radius * .40, radius * .17).fill({ color: 0x081210, alpha: .22 });
      graphics.ellipse(0, 0, radius, radius * .43).stroke({ color: 0x95b2a2, alpha: .25, width: 1 });
      graphics.ellipse(0, 0, radius * .78, radius * .34).stroke({ color: 0x95b2a2, alpha: .18, width: 1 });
      graphics.moveTo(-radius * 1.13, 0).lineTo(-radius, 0)
        .moveTo(radius, 0).lineTo(radius * 1.13, 0)
        .moveTo(0, radius * .43).lineTo(0, radius * .51)
        .stroke({ color: 0xeec580, alpha: .75, width: 1 });
    },
  };
}

export function createEffectLayer() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The animation effects need a 2D canvas.');
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear' });
  const texture = new Texture({ source });
  const sprite = new Sprite(texture);
  let previous = '';
  return {
    sprite,
    draw({ clip, effect, frame, direction }: PreviewFrame, { x, y, scale }: StageLayout) {
      sprite.visible = Boolean(effect);
      if (!effect) return;
      sprite.position.set(x, y);
      sprite.scale.set(scale);
      const key = `${clip.id}:${effect}:${frame}:${direction}`;
      if (previous === key) return;
      previous = key;
      drawClipEffect(context, clip, effect, frame, direction);
      source.update();
    },
    destroy() { texture.destroy(true); },
  };
}
