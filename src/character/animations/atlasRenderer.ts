import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer, type Object3D } from 'three';
import { CAMERA_ELEVATION, CELL, directionYaw } from './framing';

export function createAtlasRenderer(resolution = 1) {
  const cell = CELL * resolution;
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const key = new DirectionalLight(0xffe5ca, 2.4);
  key.position.set(-3, 6, 4);
  const fill = new DirectionalLight(0xd6eefa, .9);
  fill.position.set(4, 3, -4);
  scene.add(new AmbientLight(0xffeee0, 1.22), key, fill);
  let destroyed = false;

  return {
    page(root: Object3D, frames: readonly number[], directions: readonly number[], worldHeight: number, targetY: number,
      pose: (frame: number) => boolean | void) {
      if (destroyed) throw new Error('Animation baker has been disposed');
      if (!frames.length || !directions.length) throw new Error('Animation atlas page is empty');
      const canvas = document.createElement('canvas');
      canvas.width = directions.length * cell;
      canvas.height = frames.length * cell;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D unavailable');
      const half = worldHeight / 2;
      const camera = new OrthographicCamera(-half, half, half, -half, .1, 30);
      camera.position.set(0, targetY + Math.sin(CAMERA_ELEVATION) * 10, Math.cos(CAMERA_ELEVATION) * 10);
      camera.lookAt(0, targetY, 0);
      scene.add(root);
      try {
        renderer.setSize(canvas.width, canvas.height, false);
        renderer.setScissorTest(false);
        renderer.clear();
        renderer.setScissorTest(true);
        for (const [row, frame] of frames.entries()) {
          if (pose(frame) === false) continue;
          for (const [column, direction] of directions.entries()) {
            root.rotation.y = directionYaw(direction);
            const x = column * cell, y = canvas.height - (row + 1) * cell;
            renderer.setViewport(x, y, cell, cell);
            renderer.setScissor(x, y, cell, cell);
            renderer.render(scene, camera);
          }
        }
        context.drawImage(renderer.domElement, 0, 0);
        return canvas;
      } finally {
        scene.remove(root);
        root.rotation.y = 0;
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
