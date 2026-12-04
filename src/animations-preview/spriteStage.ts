import { CanvasSource, Rectangle, Sprite, Texture } from 'pixi.js';
import { CELL, PAGE_ROWS, actorSampleFrames, createAnimationBaker } from '../character/animations/baker';
import { createSurface } from '../playground/renderers/surface';
import { createEffectLayer, createStageFloor, stageLayout } from './stageDrawing';
import type { MountPreview } from './stageTypes';

function sheetTextures(canvas: HTMLCanvasElement) {
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear' });
  const textures = Array.from({ length: canvas.height / CELL }, (_, row) => (
    new Texture({ source, frame: new Rectangle(0, row * CELL, CELL, CELL) })
  ));
  return {
    textures,
    destroy() {
      for (const texture of textures) texture.destroy();
      source.destroy();
    },
  };
}

export const mount: MountPreview = async (host, appearance, onUnavailable) => {
  const surface = await createSurface(host, { onUnavailable }, { background: 0, backgroundAlpha: 0 });
  const pages = new Map<number, ReturnType<typeof sheetTextures>>();
  const floor = createStageFloor();
  const avatar = new Sprite(Texture.EMPTY);
  let baker: ReturnType<typeof createAnimationBaker> | undefined;
  let effect: ReturnType<typeof createEffectLayer> | undefined;
  let current = '';
  let frames: number[] = [];

  function releasePages() {
    avatar.texture = Texture.EMPTY;
    for (const page of pages.values()) page.destroy();
    pages.clear();
  }

  function destroy() {
    releasePages();
    baker?.destroy();
    effect?.destroy();
    surface.destroy();
  }

  try {
    const actorBaker = baker = createAnimationBaker(appearance);
    const overlay = effect = createEffectLayer();
    surface.app.stage.addChild(floor.graphics, avatar, overlay.sprite);
    return {
      draw(state) {
        surface.draw(() => {
          const { clip, direction, frame } = state;
          const key = `${clip.id}:${direction}`;
          if (key !== current) {
            releasePages();
            current = key;
            frames = actorSampleFrames(clip);
          }
          const next = frames.findIndex((sample) => sample > frame);
          const row = next === -1 ? frames.length - 1 : Math.max(0, next - 1);
          const first = Math.floor(row / PAGE_ROWS) * PAGE_ROWS;
          let page = pages.get(first);
          if (!page) {
            page = sheetTextures(actorBaker.bakeActorPage(clip, first, [direction]));
            pages.set(first, page);
          }
          const { width, height } = surface.size;
          const layout = stageLayout(width, height);
          floor.draw(layout);
          avatar.texture = page.textures[row - first];
          avatar.position.set(layout.x, layout.y);
          avatar.scale.set(layout.scale);
          overlay.draw(state, layout);
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
