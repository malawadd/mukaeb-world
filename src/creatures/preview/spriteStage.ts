import { CanvasSource, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { effectLayer } from '../../vfx/pixiLight';
import { graphicsTier } from '../../graphics/quality';
import { getClip } from '../../character/animations/catalog';
import { createAnimationBaker } from '../../character/animations/baker';
import { createAtlasRenderer } from '../../character/animations/atlasRenderer';
import { actorSampleFrames, CELL, PAGE_ROWS, CAMERA_WORLD_HEIGHT, PIVOT } from '../../character/animations/framing';
import { disposeTree } from '../../character/rig/geometry';
import { createSurface } from '../../playground/renderers/surface';
import { createCreatureBaker, creatureFraming } from '../baker';
import { creatureClip, speciesCatalog } from '../catalog';
import { buildProp } from './props';
import { paintEffects, paintFloor, paintGroundEffects, stageLayout, type Mount, type StageRenderer } from './stage';
import { makeWarden, poseWarden, wardenFraming } from '../../vfx/warden';
import { resolveActorClip, type StageActor } from '../encounterModel';
import { dressTraveler, extendedTravelerView, travelerLook, travelerPose } from './traveler';
import type { MukaebAppearance } from '../../character/appearance';

function textures(canvas: HTMLCanvasElement) {
  // Each stage page contains one facing. Resolution changes texel density, never its world-space pivot.
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear', resolution: canvas.width / CELL });
  const rows = Array.from({ length: canvas.height / canvas.width }, (_, row) =>
    new Texture({ source, frame: new Rectangle(0, row * CELL, CELL, CELL) }));
  return { rows, destroy() { rows.forEach((texture) => texture.destroy()); source.destroy(); } };
}

const propView = { worldHeight: 3.5, targetY: .8 };
const propFraming = creatureFraming(propView);
const extendedFraming = creatureFraming(extendedTravelerView);

type AtlasRenderer = ReturnType<typeof createAtlasRenderer>;
type AtlasLease = { renderer: AtlasRenderer; release(): void };

function privateAtlas(resolution = 1): AtlasLease {
  const renderer = createAtlasRenderer(resolution);
  return { renderer, release: renderer.destroy };
}

let sharedAtlas: { renderer: AtlasRenderer; users: number } | undefined;

function comparisonAtlas(): AtlasLease {
  const atlas = sharedAtlas ??= { renderer: createAtlasRenderer(), users: 0 };
  atlas.users++;
  return {
    renderer: atlas.renderer,
    release() {
      if (--atlas.users === 0) {
        sharedAtlas = undefined;
        atlas.renderer.destroy();
      }
    },
  };
}

async function mountStage(host: HTMLElement, appearance: MukaebAppearance, onUnavailable: () => void,
  acquireAtlas: () => AtlasLease): Promise<StageRenderer> {
  const surface = await createSurface(host, { onUnavailable }, { background: 0, backgroundAlpha: 0 });
  let atlas: AtlasLease | undefined;
  let destroyed = false;
  let wildlife: ReturnType<typeof createCreatureBaker> | undefined;
  let traveler: ReturnType<typeof createAnimationBaker> | undefined;
  const dressedTravelers = new Map<string, ReturnType<typeof createAnimationBaker>>();
  const pages = new Map<string, ReturnType<typeof textures>>();
  const sprites = new Map<string, Sprite>();
  const stage = new Container({ sortableChildren: true });
  const ground = new Graphics(), groundEffects = effectLayer(), effects = effectLayer();
  surface.app.stage.addChild(ground, groundEffects.root, stage, effects.root);
  let warden: ReturnType<typeof makeWarden> | undefined;

  function getPage(key: string, render: () => HTMLCanvasElement) {
    const page = pages.get(key) ?? textures(render());
    pages.delete(key);
    pages.set(key, page);
    return page;
  }

  function bakeTraveler(actor: StageActor, direction: number, renderer: ReturnType<typeof createAtlasRenderer>) {
    const { key, look } = travelerLook(actor, appearance);
    const poseKey = actor.poseKey ?? (actor.pose ? JSON.stringify(actor.pose) : '');
    return getPage(`portrait/${key}/${actor.clip}/${actor.frame}/${direction}/${poseKey}`, () => {
      const baker = dressedTravelers.get(key) ?? createAnimationBaker(look, renderer, (rig) => dressTraveler(rig, actor.wardrobe));
      dressedTravelers.delete(key);
      dressedTravelers.set(key, baker);
      if (dressedTravelers.size > 4) {
        const oldest = dressedTravelers.keys().next().value!;
        dressedTravelers.get(oldest)?.destroy();
        dressedTravelers.delete(oldest);
      }
      return baker.posePage(travelerPose(actor), [direction], extendedTravelerView);
    });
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
    if (destroyed) return;
    destroyed = true;
    try {
      sprites.forEach((sprite) => { sprite.texture = Texture.EMPTY; });
      pages.forEach((page) => page.destroy());
      traveler?.destroy();
      dressedTravelers.forEach((baker) => baker.destroy());
      wildlife?.destroy();
      if (warden) disposeTree(warden.root);
    } finally {
      atlas?.release();
      surface.destroy();
    }
  }

  try {
    atlas = acquireAtlas();
    const { renderer } = atlas;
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
            const at = layout.project(actor.position);
            const actorScale = (actor.scale ?? 1) * layout.units;
            used.add(actor.id);
            if (species === 'traveler' && (actor.pose || actor.wardrobe || actor.appearance)) {
              const page = bakeTraveler(actor, direction, renderer);
              put(actor.id, page.rows[0], at, extendedFraming.worldUnitsPerPixel * actorScale, extendedFraming.pivot);
              continue;
            }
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
            put(actor.id, page.rows[row - first], at, framing.worldUnitsPerPixel * actorScale, framing.pivot);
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
}

export const mount: Mount = (...args) => mountStage(...args, privateAtlas);
export const mountVfx: Mount = (...args) => mountStage(...args, () => privateAtlas(graphicsTier() === 'high' ? 2 : 1));
export const mountShared: Mount = (...args) => mountStage(...args, comparisonAtlas);
