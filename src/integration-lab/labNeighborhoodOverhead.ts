import { Container, Graphics } from 'pixi.js';
import type { WorldSettings } from '../graphics/worldSettings';
import { makeLandscapePaint, paintSolid, paintSolids } from '../free-roam/renderers/overheadArt';
import { makeOverheadMaterials } from '../free-roam/renderers/overheadMaterials';
import { paintPlazaShade } from './plazaShade';
import { depth, groundOval } from '../playground/renderers/projection';
import type { CubeArt } from '../free-roam/renderers/cubeArt';
import { makeStreetCitizen } from './labStreetCitizen';
import { insideCutaway, type LabFrame, type PlazaArt, type PlazaWorld } from './labRender';

// Pixi caches texture bindings across views. Reuse the small, fixed set of sunlit tiles
// so each return to this district uses the same sources and sampler IDs.
const materials = makeOverheadMaterials();
materials.setStyle('sunlit');

export function buildNeighborhoodOverhead(
  neighborhood: NonNullable<PlazaArt['neighborhood']>,
  floor: PlazaArt['floor'],
  cargoArt: PlazaArt['cargo'],
  ground: Graphics,
  actors: Container,
  settings: WorldSettings,
) {
  const day = makeLandscapePaint({ lift: 0, tint: 0xfff8fa, shade: 1.2 }, materials);
  paintSolids(ground, [floor], day);
  // Broad paving beds span several depth rows. Lay flat inlays by elevation so a bed cannot cover its own tiles.
  const paving = [...neighborhood.land].sort((a, b) => a.y + a.h - b.y - b.h || depth(a.x, a.z) - depth(b.x, b.z));
  for (const piece of paving) paintSolid(ground, piece);
  if (settings.shade2d) paintPlazaShade(ground, neighborhood.structures);
  const groups = neighborhood.structures.map(({ x, z, boxes, cameraCutout, cutaway }) => {
    const shape = new Graphics();
    paintSolids(shape, boxes, settings.materials ? day : undefined);
    shape.zIndex = depth(x, z);
    return { shape, x, z, cameraCutout, cutaway };
  });
  const cargo = cargoArt?.map((piece) => {
    const shape = new Graphics();
    paintSolid(shape, piece);
    shape.zIndex = depth(piece.x, piece.z) + 1.5 + piece.y * .13;
    return shape;
  }) ?? [];
  const motion = neighborhood.motion(0).map(() => new Graphics());
  const work: Graphics[] = [];
  const citizens = neighborhood.citizens.map((entry, index) => ({ ...makeStreetCitizen(entry, index), sprite: new Graphics(), beat: -1 }));
  actors.addChild(...groups.map(({ shape }) => shape), ...cargo, ...motion, ...citizens.map(({ sprite }) => sprite));

  let lastMotion = -1;
  let lastOpen: PlazaWorld['open'];
  return (state: PlazaWorld, frame: LabFrame, effects: Graphics) => {
    const { player } = state;
    const now = frame.reducedMotion ? 0 : frame.elapsed;
    for (const crate of cargo) crate.visible = Boolean(frame.cargo);
    for (const { shape, x, z, cameraCutout, cutaway } of groups) {
      shape.visible = Math.abs(x - player.x) < 43 && Math.abs(z - player.z) < 52;
      if (shape.visible && (cameraCutout || cutaway)) {
        const fade = cutaway ? insideCutaway(cutaway, player) : Math.abs(player.x - x) < 4.4 && player.z < z + 1 && player.z > z - 8;
        // Sections have separate foundations. Lift the roof and leave those foundations in place.
        shape.alpha = fade ? (cutaway ? 0 : .24) : 1;
      }
    }
    const citizenTime = Math.floor(frame.elapsed * 15) / 15;
    for (const citizen of citizens) {
      const motion = citizen.read();
      const shape = citizen.sprite;
      if (!motion) { shape.visible = false; continue; }
      const { x, z } = motion;
      shape.visible = Math.abs(x - player.x) < 23 && Math.abs(z - player.z) < 27;
      if (!shape.visible) continue;
      if (citizen.beat !== citizenTime) {
        citizen.beat = citizenTime;
        const parts: CubeArt[] = [];
        citizen.paint(parts, motion, citizenTime, frame.reducedMotion);
        shape.clear();
        paintSolids(shape, parts);
        shape.zIndex = depth(x, z);
      }
      groundOval(effects, x, z, .41, 0x5b434b, .19);
    }
    const beat = Math.floor(now * 20) / 20;
    if (beat === lastMotion && state.open === lastOpen) return;
    lastMotion = beat;
    lastOpen = state.open;
    for (const [index, piece] of neighborhood.motion(beat).entries()) {
      const shape = motion[index];
      shape.clear();
      paintSolid(shape, piece);
      shape.zIndex = depth(piece.x, piece.z) + .4 + piece.y * .19;
    }
    const pieces = neighborhood.work?.(state, frame) ?? [];
    for (const [index, piece] of pieces.entries()) {
      if (!work[index]) work.push(actors.addChild(new Graphics()));
      const shape = work[index];
      shape.clear();
      shape.visible = true;
      paintSolid(shape, piece);
      shape.zIndex = depth(piece.x, piece.z) + .4 + piece.y * .19;
    }
    for (const shape of work.slice(pieces.length)) shape.visible = false;
  };
}
