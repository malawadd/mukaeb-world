import { CanvasSource, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { getClip } from '../../character/animations/catalog';
import { createAnimationBaker } from '../../character/animations/baker';
import { createAtlasRenderer } from '../../character/animations/atlasRenderer';
import { actorSampleFrames, CELL, PAGE_ROWS, CAMERA_WORLD_HEIGHT, PIVOT } from '../../character/animations/framing';
import { disposeTree } from '../../character/rig/geometry';
import { createSurface } from '../../playground/renderers/surface';
import { createCreatureBaker, creatureFraming } from '../baker';
import { creatureClip, speciesCatalog } from '../catalog';
import { buildProp } from './props';
import { paintEffects, paintFloor, paintGroundEffects, stageLayout, type Mount } from './stage';
import { makeWarden, poseWarden, wardenFraming } from '../../vfx/warden';
import { resolveActorClip } from '../encounterModel';

function textures(canvas: HTMLCanvasElement) {
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear' });
  const rows = Array.from({ length: canvas.height / CELL }, (_, row) =>
    new Texture({ source, frame: new Rectangle(0, row * CELL, CELL, CELL) }));
  return { rows, destroy() { rows.forEach((texture) => texture.destroy()); source.destroy(); } };
}

const propView = { worldHeight: 3.5, targetY: .8 };
const propFraming = creatureFraming(propView);

export const mount: Mount = async (host, appearance, onUnavailable) => {
  const surface = await createSurface(host, { onUnavailable }, { background: 0, backgroundAlpha: 0 });
  let atlas: ReturnType<typeof createAtlasRenderer> | undefined;
  let wildlife: ReturnType<typeof createCreatureBaker> | undefined;
  let traveler: ReturnType<typeof createAnimationBaker> | undefined;
  const pages = new Map<string, ReturnType<typeof textures>>();
  const sprites = new Map<string, Sprite>();
  const stage = new Container({ sortableChildren: true });
  const ground = new Graphics(), groundEffects = new Graphics(), effects = new Graphics();
  surface.app.stage.addChild(ground, groundEffects, stage, effects);
  let warden: ReturnType<typeof makeWarden> | undefined;

  function getPage(key: string, render: () => HTMLCanvasElement) {
    const page = pages.get(key) ?? textures(render());
    pages.delete(key);
    pages.set(key, page);
    return page;
  }

  function put(id: string, texture: Texture, at: { x: number; y: number; depth: number }, scale: number, pivot: typeof PIVOT) {
    let sprite = sprites.get(id);
    if (!sprite) {
      sprite = new Sprite();
      sprites.set(id, sprite);
      stage.addChild(sprite);
    }
    sprite.texture = texture;
    sprite.position.set(at.x, at.y);
    sprite.anchor.set(pivot.x / CELL, pivot.y / CELL);
    sprite.scale.set(scale);
    sprite.zIndex = at.depth;
  }

  function destroy() {
    sprites.forEach((sprite) => { sprite.texture = Texture.EMPTY; });
    pages.forEach((page) => page.destroy());
    traveler?.destroy();
    wildlife?.destroy();
    atlas?.destroy();
    if (warden) disposeTree(warden.root);
    surface.destroy();
  }

  try {
    const renderer = atlas = createAtlasRenderer();
    const creatures = wildlife = createCreatureBaker(renderer);
    return {
      draw(frame) {
        surface.draw(() => {
          const { width, height } = surface.size;
          const layout = stageLayout(width, height, frame);
          const used = new Set<string>();
          paintFloor(ground, frame, layout);
          paintGroundEffects(groundEffects, frame, layout);
          frame.props.forEach((prop, index) => {
            const direction = ((prop.direction ?? 0) + frame.direction) % 8;
            const entry = getPage(`prop/${prop.kind}/${direction}`, () => {
              const root = buildProp(prop.kind);
              try {
                return renderer.page(root, [0], [direction], propView.worldHeight, propView.targetY, () => {});
              } finally {
                disposeTree(root);
              }
            });
            const id = `prop:${index}`;
            put(id, entry.rows[0], layout.project(prop.position), propFraming.worldUnitsPerPixel * layout.units, propFraming.pivot);
            used.add(id);
          });
          for (const actor of frame.actors) {
            const { species, clip: id, frame: time } = actor;
            const direction = (actor.direction + frame.direction) % 8;
            const playerClip = species === 'traveler' ? getClip(id) : undefined;
            if (species === 'traveler' && !playerClip) throw new Error(`Missing Traveler clip ${id}`);
            const clip = species === 'traveler' ? playerClip! : species === 'warden'
              ? { ...resolveActorClip(species, id), cues: [] } : creatureClip(species, id);
            const exact = frame.vfx !== undefined;
            const frames = exact ? [time] : actorSampleFrames(clip);
            const next = frames.findIndex((sample) => sample > time);
            const row = next < 0 ? frames.length - 1 : Math.max(0, next - 1);
            const first = Math.floor(row / PAGE_ROWS) * PAGE_ROWS;
            const page = getPage(`${species}/${id}/${direction}/${exact ? `t${time}` : first}`, () => {
              const samples = frames.slice(first, first + PAGE_ROWS);
              if (species === 'warden') {
                const rig = warden ??= makeWarden();
                return renderer.page(rig.root, samples, [direction],
                  wardenFraming.worldHeight, wardenFraming.targetY, (sample) => poseWarden(rig, id, sample));
              }
              if (species !== 'traveler') return creatures.samplePage(species, id, samples, [direction]);
              traveler ??= createAnimationBaker(appearance, renderer);
              return traveler.samplePage(playerClip!, samples, [direction]);
            });
            const framing = species === 'traveler'
              ? { pivot: PIVOT, worldUnitsPerPixel: CAMERA_WORLD_HEIGHT / CELL }
              : creatureFraming(species === 'warden' ? wardenFraming : speciesCatalog[species]);
            put(actor.id, page.rows[row - first], layout.project(actor.position), framing.worldUnitsPerPixel * layout.units, framing.pivot);
            used.add(actor.id);
          }
          for (const [id, sprite] of sprites) {
            if (used.has(id)) continue;
            sprite.destroy();
            sprites.delete(id);
          }
          while (pages.size > 14) {
            const key = pages.keys().next().value!;
            pages.get(key)?.destroy();
            pages.delete(key);
          }
          paintEffects(effects, frame, layout);
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
