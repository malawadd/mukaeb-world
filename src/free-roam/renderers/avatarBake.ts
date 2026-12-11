import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import type { MukaebAppearance } from '../../character/appearance';
import type { Clip } from '../../character/animations/model';
import type { GearId } from '../../dungeons/catalog';
import { attachTraveler } from './travelerGear';
import { createMukaeb } from '../../character/rig/character';
import { disposeTree } from '../../character/rig/geometry';
import { overheadElevation } from '../../playground/renderers/actors';

export const avatarCell = 128;
export const avatarDirections = 8;
export const avatarDirectionStep = Math.PI / 4;
export const avatarWorldSpan = 6.5;
export const avatarTargetY = 1.9;
const sampledFrames = new WeakMap<Clip, readonly number[]>();

export function framesFor(clip: Clip) {
  let frames = sampledFrames.get(clip);
  if (!frames) {
    const step = clip.id === 'idle' ? 10 : clip.id === 'glide' ? 7 : clip.id.startsWith('sword-') ? 2 : 4;
    frames = [...new Set([...Array.from({ length: Math.ceil(clip.frames / step) }, (_, i) => i * step),
      ...clip.cues.map(({ frame }) => frame), clip.frames])].sort((a, b) => a - b);
    sampledFrames.set(clip, frames);
  }
  return frames;
}

export function makeAvatarBaker(appearance: MukaebAppearance, gear: GearId) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new Scene();
  const rig = createMukaeb(appearance);
  const apply = attachTraveler(rig, gear);
  const key = new DirectionalLight(0xffe1c4, 2.55), rim = new DirectionalLight(0xffc999, .75);
  key.position.set(-3, 7, 5);
  rim.position.set(3, 4, -5);
  scene.add(new AmbientLight(0xfff2db, 1.22), key, rim, rig.root);
  const half = avatarWorldSpan / 2;
  const camera = new OrthographicCamera(-half, half, half, -half, .1, 30);
  camera.position.set(0, avatarTargetY + Math.sin(overheadElevation) * 8, Math.cos(overheadElevation) * 8);
  camera.lookAt(0, avatarTargetY, 0);
  renderer.setClearColor(0, 0);
  renderer.setSize(avatarCell, avatarCell, false);

  let disposed = false;
  let lost = false;
  function unavailable() {
    lost = true;
    destroy();
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    renderer.domElement.removeEventListener('webglcontextlost', unavailable);
    disposeTree(rig.root);
    renderer.dispose();
    if (!lost) renderer.forceContextLoss();
  }
  renderer.domElement.addEventListener('webglcontextlost', unavailable);
  return {
    bake(clip: Clip, frame: number, direction: number) {
      apply(clip, frame);
      rig.root.rotation.y = direction * avatarDirectionStep;
      renderer.render(scene, camera);
      const output = document.createElement('canvas');
      output.width = avatarCell;
      output.height = avatarCell;
      const context = output.getContext('2d');
      if (!context) throw new Error('Avatar texture needs Canvas 2D');
      context.drawImage(renderer.domElement, 0, 0);
      return output;
    },
    get lost() { return lost || renderer.getContext().isContextLost(); },
    destroy,
  };
}
