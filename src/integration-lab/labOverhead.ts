import { Container, Graphics, Sprite } from 'pixi.js';
import { conversationSpeechDuration } from '../character/animations/conversation';
import { guideScale, playerScale } from '../playground/renderers/actors';
import { depth, diamond, groundOval, markerRect, paintStone, project } from '../playground/renderers/projection';
import { avatarConversationRow, avatarRow, bakeSprites, guideConversationRow, spriteFloorAnchor, spriteUnitsPerPixel } from '../playground/renderers/spriteAtlas';
import { createSurface } from '../playground/renderers/surface';
import { traceTiles } from './labScenery';
import { createStationLabels, labArt, stationFocused, type MountLabView } from './labRender';
import { waymarks } from './labWorld';

const labTints = [0xcaeaf6, 0xeadcf9, 0xffdadb, 0xffe9c5, 0xd2edc5];

export const mount: MountLabView = async (host, appearance, callbacks, art = labArt) => {
  const { stations } = art;
  const surface = await createSurface(host, callbacks, { background: art.backdrop });
  let sheets: ReturnType<typeof bakeSprites> | undefined;
  const destroy = () => {
    surface.destroy();
    sheets?.avatar.destroy();
    sheets?.guide.destroy();
  };
  try {
    const spriteSheets = sheets = bakeSprites(appearance);
    const world = new Container();
    const ground = new Graphics();
    markerRect(ground, 0, -6, 64, 45, 0xd2a374, 0, 1, -.43);
    paintStone(ground, art.floor);
    [...art.scenery].sort((a, b) => depth(a.x, a.z) - depth(b.x, b.z)).forEach((piece) => paintStone(ground, piece));
    ground.cacheAsTexture({ resolution: 36 });
    const effects = new Graphics();
    const actors = new Container({ sortableChildren: true });
    const player = new Sprite({ texture: sheets.avatar.texture(Math.PI, 0), anchor: { x: .5, y: spriteFloorAnchor } });
    player.scale.set(spriteUnitsPerPixel * playerScale);
    const visitors = stations.map((station, index) => {
      const npc = new Sprite({ texture: spriteSheets.guide.texture(.1, 0), anchor: { x: .5, y: spriteFloorAnchor } });
      npc.scale.set(spriteUnitsPerPixel * guideScale);
      npc.tint = station.tint ?? labTints[index % labTints.length];
      npc.position.copyFrom(project(station.x, .24, station.z));
      npc.zIndex = depth(station.x, station.z);
      return npc;
    });
    const labels = createStationLabels(stations);
    const trails = { shortcut: traceTiles('shortcut'), sheltered: traceTiles('sheltered') };
    actors.addChild(...visitors, player);
    world.addChild(ground, effects, actors);
    surface.app.stage.addChild(world, labels.root);

    let previous: number | undefined;
    let dialoguePan = 0;
    return {
      draw(snapshot, frame) {
        surface.draw(() => {
          const { player: motion, route, seals } = snapshot;
          const { width, height } = surface.size;
          const scale = Math.min(64, Math.max(23, Math.min(width / 22, height / 9.6)));
          const follow = project(motion.x * (width < 700 ? .86 : .42), 0, motion.z * .28 - .9);
          world.scale.set(scale);
          const targetPan = art.dialogueSpace && snapshot.open && width >= 700 ? .095 : 0;
          const ease = previous === undefined || frame.reducedMotion ? 1 : 1 - Math.exp(-8 * Math.min(.08, frame.elapsed - previous));
          previous = frame.elapsed;
          dialoguePan += (targetPan - dialoguePan) * ease;
          world.position.set(width * (.5 - dialoguePan) - follow.x * scale, height * .51 - follow.y * scale);
          player.position.copyFrom(project(motion.x, 0, motion.z));
          player.zIndex = depth(motion.x, motion.z);
          const playerRow = snapshot.open ? avatarConversationRow(frame.elapsed, frame.reducedMotion)
            : avatarRow(motion.walking ? 'walk' : 'idle', frame.elapsed, frame.reducedMotion, 0);
          player.texture = spriteSheets.avatar.texture(motion.yaw, playerRow);

          effects.clear();
          if (frame.cargo) for (const crate of art.cargo ?? []) paintStone(effects, crate);
          if (route) for (const tile of trails[route]) paintStone(effects, tile);
          groundOval(effects, motion.x, motion.z, .62, 0x674f44, .31);
          visitors.forEach((sprite, i) => {
            const station = stations[i];
            const focused = stationFocused(snapshot, station.id);
            const yaw = focused ? Math.atan2(motion.x - station.x, motion.z - station.z) : .13;
            const open = snapshot.open === station.id;
            const speech = open ? frame.speech : undefined;
            const speaking = !!speech && speech.seconds < conversationSpeechDuration(speech.text, 'warm');
            const row = open ? guideConversationRow(speaking ? speech.seconds : frame.elapsed, frame.reducedMotion, speaking)
              : focused ? 1 + Number(!frame.reducedMotion && frame.elapsed % 1 < .5) : 0;
            sprite.texture = spriteSheets.guide.texture(yaw, row);
            groundOval(effects, station.x, station.z + .15, focused ? .82 : .65, station.color, focused ? .95 : .48, true);
            const sign = project(station.x, 3.45, station.z - .60);
            labels.place(i, { x: world.x + sign.x * scale, y: world.y + sign.y * scale });
          });
          for (const seal of waymarks) {
            if (!route) continue;
            const collected = seals?.includes(seal.id);
            diamond(effects, seal.x, .93, seal.z, .25, collected ? 0x846951 : 0xffe29f);
            groundOval(effects, seal.x, seal.z, .68, 0xffd888, collected ? .26 : .92, true);
          }
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
};
