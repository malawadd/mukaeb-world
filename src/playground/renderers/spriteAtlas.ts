import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { appearanceKey, type MukaebAppearance } from '../../character/appearance';
import { createMukaeb } from '../../character/rig/character';
import { disposeTree } from '../../character/rig/geometry';
import { cameraYaw, guideAppearance, overheadElevation, positionRig, type PoseMode, type Rig } from './actors';

const width = 152;
const height = 160;
const worldHeight = 4.28;
const targetY = 1.6;
const directions = 8;
const quarter = Math.PI / 20;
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
const guidePoses = [poses[0], poses[14], poses[15]];
let lastBake: { key: string; avatar: HTMLCanvasElement; guide: HTMLCanvasElement } | undefined;

export const spriteUnitsPerPixel = worldHeight / height;
export const spriteFloorAnchor = .5 + targetY * Math.cos(overheadElevation) / worldHeight;

function renderSheet(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: OrthographicCamera,
  rig: Rig,
  frames: readonly { mode: PoseMode; time: number; reach?: number }[],
) {
  const canvas = document.createElement('canvas');
  canvas.width = width * directions;
  canvas.height = height * frames.length;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D unavailable');
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.setScissorTest(true);
  scene.add(rig.root);
  try {
    for (const [row, frame] of frames.entries()) {
      positionRig(rig, frame.mode, frame.time, false, frame.reach);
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

function renderAtlases(appearance: MukaebAppearance) {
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
    return {
      avatar: renderSheet(renderer, scene, camera, createMukaeb(appearance), poses),
      guide: renderSheet(renderer, scene, camera, createMukaeb(guideAppearance), guidePoses),
    };
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

export function bakeSprites(appearance: MukaebAppearance) {
  const key = appearanceKey(appearance);
  if (lastBake?.key !== key) {
    lastBake = undefined;
    lastBake = { key, ...renderAtlases(appearance) };
  }
  const avatar = createSheet(lastBake.avatar, poses.length);
  try {
    return { avatar, guide: createSheet(lastBake.guide, guidePoses.length) };
  } catch (error) {
    avatar.destroy();
    throw error;
  }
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
