import { Container, Graphics, Sprite } from 'pixi.js';
import { paintSolid, paintSolids } from '../free-roam/renderers/overheadArt';
import { depth, groundOval, project } from '../playground/renderers/projection';
import { avatarRow, type bakeSprites, spriteFloorAnchor, spriteUnitsPerPixel } from '../playground/renderers/spriteAtlas';
import { citizenPatrol, insideCutaway, type LabFrame, type PlazaArt, type PlazaWorld } from './labRender';

export function buildNeighborhoodOverhead(
  neighborhood: NonNullable<PlazaArt['neighborhood']>,
  floor: PlazaArt['floor'],
  cargoArt: PlazaArt['cargo'],
  ground: Graphics,
  actors: Container,
  sheet: ReturnType<typeof bakeSprites>['avatar'],
) {
  paintSolid(ground, floor);
  paintSolids(ground, neighborhood.land);
  const groups = neighborhood.structures.map(({ x, z, boxes, cameraCutout, cutaway }) => {
    const shape = new Graphics();
    paintSolids(shape, boxes);
    shape.cacheAsTexture({ resolution: 27 });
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
  const citizens = neighborhood.citizens.map((entry) => {
    const sprite = new Sprite({ texture: sheet.texture(0, 0), anchor: { x: .5, y: spriteFloorAnchor }, tint: entry.tint });
    sprite.scale.set(spriteUnitsPerPixel * entry.scale);
    return { entry, sprite, patrol: citizenPatrol(entry) };
  });
  actors.addChild(...groups.map(({ shape }) => shape), ...cargo, ...motion, ...citizens.map(({ sprite }) => sprite));

  let lastMotion = -1;
  let lastOpen: PlazaWorld['open'];
  return (state: PlazaWorld, frame: LabFrame, effects: Graphics) => {
    const { player } = state;
    const now = frame.reducedMotion ? 0 : frame.elapsed;
    for (const crate of cargo) crate.visible = Boolean(frame.cargo);
    for (const { shape, x, z, cameraCutout, cutaway } of groups) {
      if (cameraCutout || cutaway) {
        const fade = cutaway ? insideCutaway(cutaway, player) : Math.abs(player.x - x) < 4.4 && player.z < z + 1 && player.z > z - 8;
        shape.alpha = fade ? .24 : 1;
      }
    }
    for (const { entry, sprite, patrol } of citizens) {
      const { x, z, yaw, walking } = patrol(now);
      const mode = entry.carry ? (walking ? 'carry-walk' : 'carry') : walking ? 'walk' : 'idle';
      sprite.texture = sheet.texture(yaw, avatarRow(mode, now + entry.start, frame.reducedMotion, 0));
      sprite.position.copyFrom(project(x, 0, z));
      sprite.zIndex = depth(x, z);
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
