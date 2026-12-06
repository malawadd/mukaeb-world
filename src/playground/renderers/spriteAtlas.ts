import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { conversationSpeechDuration } from '../../character/animations/conversation';
import { guildWorkSpriteFrames, guildWorkSpriteRow } from '../../character/animations/guildWork';
import { appearanceKey, type MukaebAppearance } from '../../character/appearance';
import { createMukaeb } from '../../character/rig/character';
import { disposeTree } from '../../character/rig/geometry';
import { dressGuildCharacter, type GuildCostume } from '../../character/rig/guildCostume';
import { keeperDialogue } from '../dialogue';
import { cameraYaw, guideAppearance, overheadElevation, positionConversationRig, positionGuildWorkFrame, positionRig, prepareConversationRig,
  type PoseMode, type Rig, type RigConversation } from './actors';

const width = 152;
const height = 160;
const worldHeight = 4.28;
const targetY = 1.6;
const directions = 8;
const quarter = Math.PI / 20;
export const spriteConversationPeriod = 4.8;
export const keeperSpeechSeconds = conversationSpeechDuration(keeperDialogue);
const listenSamples = 4;
const carrySamples = 3;
const speakSamples = 16;
const quietSamples = 3;
const poses = [
  { mode: 'idle', time: 0 }, { mode: 'idle', time: 4.475 },
  ...[0, 1, 2, 3].map((i) => ({ mode: 'walk' as const, time: i * quarter })),
  { mode: 'carry', time: 0 },
  ...[0, 1, 2, 3].map((i) => ({ mode: 'carry-walk' as const, time: i * quarter })),
  { mode: 'reach', time: 0, reach: .35 }, { mode: 'reach', time: 0, reach: .75 },
  { mode: 'reach', time: 0, reach: 1 },
  { mode: 'wave', time: .25 }, { mode: 'wave', time: 1.05 },
  { mode: 'cheer', time: 0 }, { mode: 'cheer', time: .36 },
] satisfies { mode: PoseMode; time: number; reach?: number }[];
type AtlasFrame = { mode: PoseMode; time: number; reach?: number } | { work: GuildCostume; frame: number } | RigConversation;

function conversationRows(count: number, role: 'speak' | 'listen' | 'idle', holding = false): RigConversation[] {
  return Array.from({ length: count }, (_, index) => {
    let seconds = spriteConversationPeriod * index / count;
    if (role === 'speak') seconds = keeperSpeechSeconds * index / count;
    else if (index === count - 1) seconds = 3.46;
    else if (role === 'listen' && index === 1) seconds = .91;
    return { role, seconds, lineSeconds: seconds, holding, style: 'steady', intent: 'explain', text: keeperDialogue };
  });
}

const avatarPoses = [...poses, ...conversationRows(listenSamples, 'listen'), ...conversationRows(carrySamples, 'listen', true)];
const guidePoses = [poses[0], poses[14], poses[15], ...conversationRows(speakSamples, 'speak'), ...conversationRows(quietSamples, 'idle')];
const guildSpeakSamples = 6;
const guildQuietSamples = 2;
const guildPoseCount = 3 + guildSpeakSamples + guildQuietSamples;
const guildAtlas = new Map<GuildCostume, HTMLCanvasElement>();
const guildWorkAtlas = new Map<GuildCostume, HTMLCanvasElement>();
const guildStyles = { registrar: 'steady', directory: 'warm', crier: 'bright', comptroller: 'steady' } as const;
let lastBake: { key: string; avatar: HTMLCanvasElement; guide: HTMLCanvasElement } | undefined;

export const spriteUnitsPerPixel = worldHeight / height;
export const spriteFloorAnchor = .5 + targetY * Math.cos(overheadElevation) / worldHeight;

function renderSheet(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: OrthographicCamera,
  rig: Rig,
  frames: readonly AtlasFrame[],
) {
  const canvas = document.createElement('canvas');
  canvas.width = width * directions;
  canvas.height = height * frames.length;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D unavailable');
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.setScissorTest(true);
  prepareConversationRig(rig);
  scene.add(rig.root);
  try {
    for (const [row, frame] of frames.entries()) {
      if ('mode' in frame) positionRig(rig, frame.mode, frame.time, false, frame.reach);
      else if ('work' in frame) positionGuildWorkFrame(rig, frame.work, frame.frame);
      else positionConversationRig(rig, frame);
      for (let direction = 0; direction < directions; direction++) {
        rig.root.rotation.y = direction * Math.PI / 4;
        const x = direction * width, y = canvas.height - (row + 1) * height;
        renderer.setViewport(x, y, width, height);
        renderer.setScissor(x, y, width, height);
        renderer.render(scene, camera);
      }
    }
    context.drawImage(renderer.domElement, 0, 0);
  } finally {
    scene.remove(rig.root);
    disposeTree(rig.root);
  }

  return canvas;
}

function createSheet(canvas: HTMLCanvasElement, rows: number) {
  const source = new CanvasSource({ resource: canvas, scaleMode: 'linear' });
  const textures = Array.from({ length: rows }, (_, row) => Array.from({ length: directions }, (_, direction) => new Texture({
    source, frame: new Rectangle(direction * width, row * height, width, height),
  })));
  return {
    texture(yaw: number, row: number) {
      const direction = Math.round((yaw - cameraYaw) / (Math.PI / 4));
      return textures[row][((direction % directions) + directions) % directions];
    },
    destroy() {
      textures.flat().forEach((texture) => texture.destroy());
      source.destroy();
    },
  };
}

function useAtlasStage<T>(draw: (renderer: WebGLRenderer, scene: Scene, camera: OrthographicCamera) => T) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const sun = new DirectionalLight(0xffe2be, 2.7);
  sun.position.set(-3, 6, 4);
  const bounce = new DirectionalLight(0xffd1a1, .95);
  bounce.position.set(4, 3, -4);
  scene.add(new AmbientLight(0xffece0, 1.02), sun, bounce);
  const halfWidth = worldHeight / 2 * width / height;
  const camera = new OrthographicCamera(-halfWidth, halfWidth, worldHeight / 2, -worldHeight / 2, .1, 24);
  camera.position.set(0, targetY + Math.sin(overheadElevation) * 7, Math.cos(overheadElevation) * 7);
  camera.lookAt(0, targetY, 0);
  try {
    return draw(renderer, scene, camera);
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

function renderAtlases(appearance: MukaebAppearance) {
  return useAtlasStage((renderer, scene, camera) => ({
    avatar: renderSheet(renderer, scene, camera, createMukaeb(appearance), avatarPoses),
    guide: renderSheet(renderer, scene, camera, createMukaeb(guideAppearance), guidePoses),
  }));
}

function guildPoses(role: GuildCostume) {
  const expression = [...conversationRows(guildSpeakSamples, 'speak'), ...conversationRows(guildQuietSamples, 'idle')]
    .map((frame) => ({ ...frame, style: guildStyles[role] }));
  return [poses[0], poses[14], poses[15], ...expression];
}

function guildTextureRow(row: number) {
  if (row < 3) return row;
  if (row < 3 + speakSamples) return 3 + Math.floor((row - 3) / speakSamples * guildSpeakSamples);
  return 3 + guildSpeakSamples + Math.floor((row - 3 - speakSamples) / quietSamples * guildQuietSamples);
}

export function bakeGuildGuides(roles: readonly GuildCostume[]) {
  const unique = [...new Set(roles)];
  const missing = unique.filter((role) => !guildAtlas.has(role));
  if (missing.length) useAtlasStage((renderer, scene, camera) => {
    for (const role of missing) {
      function rig() {
        const actor = createMukaeb(guideAppearance);
        try { dressGuildCharacter(actor, role); }
        catch (error) { disposeTree(actor.root); throw error; }
        return actor;
      }
      const work = guildWorkSpriteFrames(role).map((frame) => ({ work: role, frame }));
      guildWorkAtlas.set(role, renderSheet(renderer, scene, camera, rig(), work));
      guildAtlas.set(role, renderSheet(renderer, scene, camera, rig(), guildPoses(role)));
    }
  });
  const sheets = new Map(unique.map((role) => [role, createSheet(guildAtlas.get(role)!, guildPoseCount)]));
  const workSheets = new Map(unique.map((role) => [role, createSheet(guildWorkAtlas.get(role)!, guildWorkSpriteFrames(role).length)]));
  return {
    texture(role: GuildCostume, yaw: number, row: number) { return sheets.get(role)!.texture(yaw, guildTextureRow(row)); },
    workTexture(role: GuildCostume, yaw: number, elapsed: number, reduced: boolean) {
      return workSheets.get(role)!.texture(yaw, guildWorkSpriteRow(role, elapsed, reduced));
    },
    destroy() { for (const sheet of [...sheets.values(), ...workSheets.values()]) sheet.destroy(); },
  };
}

export function bakeSprites(appearance: MukaebAppearance) {
  const key = appearanceKey(appearance);
  if (lastBake?.key !== key) {
    lastBake = undefined;
    lastBake = { key, ...renderAtlases(appearance) };
  }
  const avatar = createSheet(lastBake.avatar, avatarPoses.length);
  try {
    return { avatar, guide: createSheet(lastBake.guide, guidePoses.length) };
  } catch (error) {
    avatar.destroy();
    throw error;
  }
}

function conversationRow(seconds: number, reduced: boolean, samples: number) {
  return reduced ? 0 : Math.floor((seconds % spriteConversationPeriod) / spriteConversationPeriod * samples);
}

export function avatarConversationRow(seconds: number, reduced: boolean, holding = false) {
  return poses.length + (holding ? listenSamples : 0) + conversationRow(seconds, reduced, holding ? carrySamples : listenSamples);
}

export function guideConversationRow(seconds: number, reduced: boolean, speaking = true) {
  if (speaking) return 3 + conversationRow(seconds, reduced, speakSamples);
  return reduced ? 0 : 3 + speakSamples + conversationRow(seconds, false, quietSamples);
}

export function avatarRow(mode: PoseMode, time: number, reduced: boolean, reach: number) {
  const step = reduced ? 0 : Math.floor(time / quarter) % 4;
  const alternate = reduced ? 0 : Math.floor(time * 4) % 2;
  switch (mode) {
    case 'idle': return !reduced && time % 4.6 > 4.38 ? 1 : 0;
    case 'walk': return 2 + step;
    case 'carry': return 6;
    case 'carry-walk': return 7 + step;
    case 'reach': return reach < .25 ? 0 : reach < .53 ? 11 : reach < .87 ? 12 : 13;
    case 'wave': return 14 + alternate;
    case 'cheer': return 16 + alternate;
  }
}
