import { Assets, Container, Graphics, Mesh, MeshGeometry, Sprite, type Texture } from 'pixi.js';
import { conversationSpeechDuration } from '../character/animations/conversation';
import { guideScale, playerScale } from '../playground/renderers/actors';
import { depth, diamond, groundOval, markerRect, paintStone, project } from '../playground/renderers/projection';
import { avatarConversationRow, avatarRow, bakeGuildGuides, bakeSprites, tradeAtlasScale, guideConversationRow, spriteFloorAnchor, spriteUnitsPerPixel } from '../playground/renderers/spriteAtlas';
import { loadMarketClerks } from './marketClerkAtlas';
import { createSurface } from '../playground/renderers/surface';
import { traceTiles } from './labScenery';
import { createStationLabels, labArt, showDeskSign, showLandmark, stationFocused, type MountLabView } from './labRender';
import { buildNeighborhoodOverhead } from './labNeighborhoodOverhead';
import { shopPanelStacks, shopPanelWidth } from './labConversationCamera';
import { workingClerk } from './labGuildWork';
import { waymarks } from './labWorld';
import { streetSpeech } from './streetSpeech';

const labTints = [0xcaeaf6, 0xeadcf9, 0xffdadb, 0xffe9c5, 0xd2edc5];

export const mount: MountLabView = async (host, appearance, callbacks, art = labArt) => {
  const { stations, neighborhood, landmarks = [] } = art;
  const surface = await createSurface(host, callbacks, { background: art.backdrop,
    world: neighborhood ? '2d' : undefined });
  let sheets: ReturnType<typeof bakeSprites> | undefined;
  let costumes: ReturnType<typeof bakeGuildGuides> | undefined;
  let trades: Awaited<ReturnType<typeof loadMarketClerks>> | undefined;
  const destroy = () => {
    surface.destroy();
    trades?.destroy();
    sheets?.avatar.destroy();
    sheets?.guide.destroy();
    costumes?.destroy();
  };
  try {
    const scale = neighborhood ? .625 : 1;
    const spriteSheets = sheets = bakeSprites(appearance, scale);
    const roles = stations.flatMap((station) => station.guildCostume ? [station.guildCostume] : []);
    const guildGuides = costumes = roles.length ? bakeGuildGuides(roles) : undefined;
    const tradeGuides = trades = await loadMarketClerks(stations.flatMap((s) => s.tradeCostume ? [{ role: s.tradeCostume, variant: s.tradeVariant }] : []));
    const world = new Container();
    const ground = new Graphics();
    const effects = new Graphics();
    const actors = new Container({ sortableChildren: true });
    if (art.wallArt) {
      const { x, y, z, width, height, image } = art.wallArt;
      const texture = await Assets.load<Texture>(image).catch(() => undefined);
      if (texture) {
        const vertices = [[-1, 1], [1, 1], [1, -1], [-1, -1]].flatMap(([u, v]) => {
          const point = project(x + u * width / 2, y + v * height / 2, z);
          return [point.x, point.y];
        });
        const geometry = new MeshGeometry({
          positions: new Float32Array(vertices), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
          indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
        });
        const textile = new Mesh({ texture, geometry, label: 'Guild crest textile' });
        textile.zIndex = depth(x, z) + .48;
        actors.addChild(textile);
        textile.once('destroyed', () => geometry.destroy());
      }
    }
    const drawNeighborhood = neighborhood
      ? buildNeighborhoodOverhead(neighborhood, art.floor, art.cargo, ground, actors, surface.settings)
      : undefined;
    if (!drawNeighborhood) {
      markerRect(ground, 0, -6, 64, 45, 0xd2a374, 0, 1, -.43);
      paintStone(ground, art.floor);
      [...art.scenery].sort((a, b) => depth(a.x, a.z) - depth(b.x, b.z)).forEach((piece) => paintStone(ground, piece));
    }
    if (!neighborhood) ground.cacheAsTexture({ resolution: 36 });
    const player = new Sprite({ texture: sheets.avatar.texture(Math.PI, 0), anchor: { x: .5, y: spriteFloorAnchor } });
    player.scale.set(spriteUnitsPerPixel * playerScale / scale);
    const visitors = stations.map((station, index) => {
      const role = station.guildCostume;
      const texture = role && guildGuides ? guildGuides.texture(role, .1, 0) : spriteSheets.guide.texture(.1, 0);
      const npc = new Sprite({ texture, anchor: { x: .5, y: spriteFloorAnchor } });
      npc.scale.set(spriteUnitsPerPixel * guideScale / (station.tradeCostume ? tradeAtlasScale : scale));
      npc.visible = !station.vacant;
      npc.tint = role || station.tradeCostume ? 0xffffff : station.tint ?? labTints[index % labTints.length];
      npc.position.copyFrom(project(station.x, neighborhood ? 0 : .24, station.z));
      npc.zIndex = depth(station.x, station.z);
      return npc;
    });
    const labels = createStationLabels(stations);
    const signs = createStationLabels(landmarks);
    const trails = { shortcut: traceTiles('shortcut'), sheltered: traceTiles('sheltered') };
    actors.addChild(...visitors, player);
    world.addChild(ground, effects, actors);
    surface.app.stage.addChild(world, labels.root, signs.root);
    const chatter = streetSpeech(surface.app.stage, neighborhood);

    let previous: number | undefined;
    let dialoguePan = 0;
    let dialogueLift = 0;
    let followX = 0;
    let followZ = 0;
    return {
      draw(snapshot, frame) {
        surface.draw(() => {
          const { player: motion, route, seals, waypoint } = snapshot;
          const { width, height } = surface.size;
          const narrow = width < 700;
          const stacked = frame.shopWorkspace ? shopPanelStacks(width) : narrow;
          const scale = neighborhood
            ? Math.min(55, Math.max(22, Math.min(width / (narrow ? 16.5 : 31), height / (narrow ? 19 : 19.3))))
            : Math.min(64, Math.max(23, Math.min(width / 22, height / 9.6)));
          world.scale.set(scale);
          const targetPan = art.dialogueSpace && snapshot.open && !stacked
            ? (frame.shopWorkspace ? shopPanelWidth(width) / (2 * width) : neighborhood ? Math.min(.30, 212 / width) : .095) : 0;
          const targetLift = neighborhood && snapshot.open && stacked ? (frame.shopWorkspace ? .31 : .25) : 0;
          const ease = frame.cameraCut || previous === undefined || frame.reducedMotion ? 1 : 1 - Math.exp(-8 * Math.min(.08, frame.elapsed - previous));
          previous = frame.elapsed;
          followX += (motion.x - followX) * ease;
          followZ += (motion.z - followZ) * ease;
          const follow = neighborhood
            ? project(followX, 0, followZ - (narrow ? 3.0 : 4.45))
            : project(motion.x * (narrow ? .86 : .42), 0, motion.z * .28 - .9);
          dialoguePan += (targetPan - dialoguePan) * ease;
          dialogueLift += (targetLift - dialogueLift) * ease;
          world.position.set(width * (.5 - dialoguePan) - follow.x * scale, height * ((neighborhood ? .49 : .51) - dialogueLift) - follow.y * scale);
          player.position.copyFrom(project(motion.x, 0, motion.z));
          player.zIndex = depth(motion.x, motion.z);
          const playerRow = snapshot.open ? avatarConversationRow(frame.elapsed, frame.reducedMotion)
            : avatarRow(motion.walking ? 'walk' : 'idle', frame.elapsed, frame.reducedMotion, 0);
          player.texture = spriteSheets.avatar.texture(motion.yaw, playerRow);

          effects.clear();
          drawNeighborhood?.(snapshot, frame, effects);
          chatter?.(snapshot, surface.size, (x, y, z) => {
            const spot = project(x, y, z);
            return { x: world.x + spot.x * scale, y: world.y + spot.y * scale };
          }, frame.reducedMotion);
          landmarks.forEach((site, index) => {
            const point = project(site.x, site.height, site.z);
            const visible = showLandmark(site, snapshot);
            signs.place(index, visible ? { x: world.x + point.x * scale, y: world.y + point.y * scale } : null);
          });
          if (!neighborhood && frame.cargo) for (const crate of art.cargo ?? []) paintStone(effects, crate);
          if (route) for (const tile of trails[route]) paintStone(effects, tile);
          groundOval(effects, motion.x, motion.z, .62, 0x674f44, .31);
          if (waypoint && !snapshot.open) {
            const lift = frame.reducedMotion ? 0 : Math.sin(frame.elapsed * 3) * .12;
            groundOval(effects, waypoint.x, waypoint.z, .76, 0xffd888, .91, true);
            diamond(effects, waypoint.x, 3.67 + lift, waypoint.z, .208, 0xffdf90);
          }
          visitors.forEach((sprite, i) => {
            const station = stations[i];
            const focused = stationFocused(snapshot, station.id);
            const close = !neighborhood || focused || Math.abs(motion.x - station.x) < 22 && Math.abs(motion.z - station.z) < 25;
            sprite.visible = close && !station.vacant;
            if (!close) { labels.place(i, null); return; }
            const working = workingClerk(station, snapshot);
            const yaw = focused && !working ? Math.atan2(motion.x - station.x, motion.z - station.z) : station.yaw ?? .13;
            const open = snapshot.open === station.id;
            const speech = open ? frame.speech : undefined;
            const speaking = !!speech && speech.seconds < conversationSpeechDuration(speech.text, station.conversationStyle ?? 'warm');
            const row = open ? guideConversationRow(speaking ? speech.seconds : frame.elapsed, frame.reducedMotion, speaking)
              : focused ? 1 + Number(!frame.reducedMotion && frame.elapsed % 1 < .5) : 0;
            sprite.texture = working && guildGuides ? guildGuides.workTexture(working, yaw, frame.elapsed, frame.reducedMotion)
              : station.guildCostume && guildGuides
              ? guildGuides.texture(station.guildCostume, yaw, row) : station.tradeCostume
              ? tradeGuides.texture(station.tradeCostume, yaw, row, station.tradeVariant) : spriteSheets.guide.texture(yaw, row);
            if (neighborhood) {
              if (!station.vacant) groundOval(effects, station.x, station.z, .55, 0x604450, .24);
              if (focused && !open) diamond(effects, station.x, 2.79, station.z, .116, station.color);
            }
            if (!neighborhood || focused) {
              groundOval(effects, station.x, station.z + .15, focused ? .82 : .65, station.color, focused ? .95 : .48, true);
            }
            const sign = station.guildCostume ? project(station.x, 3.45, station.z) : project(station.x, 3.45, station.z - .60);
            labels.place(i, !neighborhood || showDeskSign(station, snapshot)
              ? { x: world.x + sign.x * scale, y: world.y + sign.y * scale } : null);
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
