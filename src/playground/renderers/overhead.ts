import { Container, Graphics, Sprite } from 'pixi.js';
import type { MukaebAppearance } from '../../character/appearance';
import { LEVEL } from '../world';
import { castShade } from './castShade';
import {
  actionReach, cameraYaw, cubeTransform, guideScale, guideYaw, objective, playerScale, poseMode,
} from './actors';
import { amber, entrance, gate, groundMarks, horizon, saltbeds, sand, teal, terrain } from './landscape';
import { depth, diamond, groundOval, markerRect, paintCube, paintStone, project } from './projection';
import { avatarConversationRow, avatarRow, bakeSprites, guideConversationRow, keeperSpeechSeconds, spriteConversationPeriod,
  spriteFloorAnchor, spriteUnitsPerPixel } from './spriteAtlas';
import { createSurface } from './surface';
import type { RendererCallbacks, SceneRenderer } from './types';

const pointHeight = { guide: 3.42, pickup: 2.58, socket: 1.85, gate: 5.61, overlook: 1.1 };

function makeLandscape(enhanced: boolean) {
  const ground = new Graphics();
  markerRect(ground, 0, 0, 140, 120, 0xc7966f);
  paintStone(ground, { x: 0, y: -.68, z: 0, w: LEVEL.ground.width, d: LEVEL.ground.depth, h: .68, color: 0xc89b70 });
  markerRect(ground, 0, 0, LEVEL.ground.width, LEVEL.ground.depth, sand);
  for (const mark of groundMarks) markerRect(ground, mark.x, mark.z, mark.w, mark.d, mark.color, mark.angle);
  const shade = enhanced
    ? castShade([...terrain, entrance].flatMap(cut => cut.stones), { x: 14, y: 18, z: -9 }, () => 0)
    : new Graphics();
  const objects = new Container({ sortableChildren: true });
  const facadePieces: Graphics[] = [];
  for (const cut of [...horizon, ...saltbeds, ...terrain, entrance]) {
    const shape = new Graphics();
    cut.stones.forEach((piece) => paintStone(shape, piece));
    shape.zIndex = depth(cut.x, cut.z);
    objects.addChild(shape);
    if (cut === entrance || (cut.z === LEVEL.gate.z && Math.abs(cut.x - LEVEL.gate.x) < 6)) facadePieces.push(shape);
  }
  const door = new Container();
  const facade = new Graphics();
  gate.stones.forEach((piece) => paintStone(facade, piece));
  diamond(facade, LEVEL.gate.x, 1.89, LEVEL.gate.z + .32, .31, 0xcca15c, true);
  diamond(facade, LEVEL.gate.x, 1.89, LEVEL.gate.z + .34, .11, 0xe6bb75);
  diamond(facade, LEVEL.gate.x, 4.43, LEVEL.gate.z + .95, .28, amber);
  door.zIndex = depth(LEVEL.gate.x, LEVEL.gate.z) + .18;
  door.addChild(facade);
  objects.addChild(door);
  const trim = new Graphics();
  diamond(trim, LEVEL.gate.x, 4.43, LEVEL.gate.z + .95, .28, amber);
  trim.zIndex = door.zIndex + .01;
  objects.addChild(trim);
  return { ground, shade, objects, door, trim, facadePieces };
}

export async function mount(host: HTMLElement, appearance: MukaebAppearance, callbacks: RendererCallbacks): Promise<SceneRenderer> {
  const surface = await createSurface(host, callbacks, { world: '2d' });
  let atlases: ReturnType<typeof bakeSprites> | undefined;
  const destroy = () => {
    surface.destroy();
    atlases?.avatar.destroy();
    atlases?.guide.destroy();
    atlases = undefined;
  };
  try {
    const sheets = atlases = bakeSprites(appearance);
    const { app } = surface;
    const landscape = new Container();
    const { ground, shade, objects, door, trim, facadePieces } = makeLandscape(surface.settings.shade2d);
    const contact = new Graphics();
    const highlights = new Graphics();
    const avatar = new Sprite({ texture: sheets.avatar.texture(0, 0), anchor: { x: .5, y: spriteFloorAnchor } });
    const guide = new Sprite({ texture: sheets.guide.texture(0, 0), anchor: { x: .5, y: spriteFloorAnchor } });
    const cube = new Graphics();
    avatar.scale.set(spriteUnitsPerPixel * playerScale);
    guide.scale.set(spriteUnitsPerPixel * guideScale);
    trim.visible = false;
    landscape.addChild(ground, shade, contact, objects, highlights);
    objects.addChild(avatar, guide, cube);
    app.stage.addChild(landscape);
    app.stage.eventMode = 'none';
    let camera = { x: 0, z: 0 };
    let previousTime: number | undefined;
    let doorLift = 0;
    return {
      draw(state, frame) {
        surface.draw(() => {
          const { width, height } = surface.size;
          const { player } = state;
          const time = frame.elapsed;
          const scale = Math.min(62, Math.max(26, Math.min(width / 18.8, height / 10.9)));
          const viewX = Math.max(-8, Math.min(8, player.x * (width < 600 ? .95 : .72)));
          const viewZ = Math.max(-13.8, player.z - (width < 600 ? 3.5 : 4.2));
          const dt = previousTime === undefined ? 1 : Math.max(0, Math.min(.1, time - previousTime));
          const immediate = frame.reducedMotion || previousTime === undefined || time < previousTime;
          const move = immediate ? 1 : 1 - Math.exp(-6.5 * dt);
          previousTime = time;
          camera = { x: camera.x + (viewX - camera.x) * move, z: camera.z + (viewZ - camera.z) * move };
          const look = project(camera.x, 0, camera.z);
          landscape.scale.set(scale);
          landscape.position.set(width * .5 - look.x * scale, height * .57 - look.y * scale);

          const row = state.dialogue ? avatarConversationRow(frame.conversation ?? 0, frame.reducedMotion, state.cube === 'held')
            : avatarRow(poseMode(state), time, frame.reducedMotion, actionReach(state));
          avatar.texture = sheets.avatar.texture(state.complete ? cameraYaw : player.yaw, row);
          avatar.position.copyFrom(project(player.x, 0, player.z));
          avatar.zIndex = state.complete ? depth(LEVEL.gate.x, LEVEL.gate.z) + .4 : depth(player.x, player.z);
          const wave = frame.reducedMotion ? 1 : 1 + Math.floor(time * 4) % 2;
          const seconds = frame.conversation ?? 0;
          const speaking = seconds < keeperSpeechSeconds;
          const guidePhase = speaking ? seconds * spriteConversationPeriod / keeperSpeechSeconds : seconds;
          const guideRow = state.dialogue ? guideConversationRow(guidePhase, frame.reducedMotion, speaking)
            : state.prompt === 'guide' ? wave : 0;
          guide.texture = sheets.guide.texture(guideYaw(state), guideRow);
          guide.position.copyFrom(project(LEVEL.guide.x, .10, LEVEL.guide.z));
          guide.zIndex = depth(LEVEL.guide.x, LEVEL.guide.z);

          const stone = cubeTransform(state, frame);
          paintCube(cube, stone);
          cube.zIndex = depth(stone.x, stone.z) + .04;
          const gateTarget = state.gateOpen ? 1 : 0;
          doorLift += (gateTarget - doorLift) * (immediate ? 1 : Math.min(1, dt * 5));
          door.position.y = -doorLift * 2.1;
          door.alpha = 1 - doorLift * .92;
          door.visible = doorLift < .985;
          trim.visible = state.gateOpen;
          const canopyAlpha = state.gateOpen && Math.abs(player.x - LEVEL.gate.x) < 4
            ? 1 - Math.min(.82, Math.max(0, (LEVEL.gate.z - .1 - player.z) * .59)) : 1;
          for (const piece of facadePieces) piece.alpha = canopyAlpha;
          trim.alpha = canopyAlpha;

          contact.clear();
          groundOval(contact, player.x - .35, player.z + .25, .83, 0x412f45, .24);
          groundOval(contact, player.x + .10, player.z + .01, .54, 0x634c3c, .22);
          groundOval(contact, LEVEL.guide.x + .16, LEVEL.guide.z + .14, .63, 0x604a3b, .26);
          const target = state.prompt ?? objective(state);
          highlights.clear();
          if (target && !state.action && !state.dialogue) {
            const point = LEVEL[target];
            const pulse = frame.reducedMotion ? 0 : Math.sin(time * 3) * .10;
            groundOval(contact, point.x, point.z, 1.13 + pulse, target === 'guide' ? teal : amber, .74, true);
            diamond(highlights, point.x, pointHeight[target] + pulse, point.z, .18, teal);
            diamond(highlights, point.x, pointHeight[target] + pulse, point.z, .11, amber);
          }
          if (state.gateOpen) {
            groundOval(contact, LEVEL.overlook.x, LEVEL.overlook.z, 1.03, amber, .76, true);
            groundOval(contact, LEVEL.overlook.x, LEVEL.overlook.z, .79, amber, .65, true);
          }
          if (state.complete) {
            for (let i = 0; i < 7; i++) {
              const angle = i / 7 * Math.PI * 2 + (frame.reducedMotion ? 0 : time * .62);
              diamond(highlights, player.x + Math.cos(angle) * 1.23, 2.67 + Math.sin(angle * 2) * .44,
                player.z + Math.sin(angle) * 1.23, .10 + (i % 2) * .055, i % 2 ? amber : 0xffeac0);
            }
          }
        });
      },
      destroy,
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
