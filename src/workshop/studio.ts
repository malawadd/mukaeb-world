import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { MukaebAppearance } from '../character/appearance';
import type { Item, Motion, View } from './catalog';
import { createExhibit } from './exhibit';

export type CameraAction = 'left' | 'right' | 'in' | 'out' | 'reset';

export function createStudio(host: HTMLElement, low: boolean, unavailable: () => void) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: !low, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(low ? 1 : 1.75, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  host.append(canvas);
  const camera = new T.OrthographicCamera(-4, 4, 3, -3, .05, 65);
  const orbit = new OrbitControls(camera, canvas);
  orbit.enablePan = false;
  orbit.minPolarAngle = .23;
  orbit.maxPolarAngle = Math.PI / 2 - .04;
  orbit.minZoom = .72;
  orbit.maxZoom = 2.8;
  orbit.rotateSpeed = .64;
  let exhibit: ReturnType<typeof createExhibit> | undefined;
  let view: View | undefined;
  let hands = false;
  let repeat = 2;
  let alive = true;
  function render() {
    if (exhibit && alive) renderer.render(exhibit.scene, camera);
  }
  function resize() {
    if (!alive) return;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    const aspect = w / h;
    const height = Math.max(view === 'Overhead' ? 7.8 : hands ? 5.48 : 6.18, (hands ? 6.52 : 6.92) / aspect);
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.right = camera.top * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    exhibit?.setTile?.(aspect, repeat);
    render();
  }
  function reset() {
    const overhead = view === 'Overhead';
    orbit.target.set(0, overhead ? .9 : hands ? 1.44 : 1.28, 0);
    if (overhead) camera.position.set(5.5, 9.2, 5.5);
    else if (hands) camera.position.set(2.8, 2.88, 9);
    else camera.position.set(4, 3.99, 8);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    orbit.update();
  }
  function adjust(action: CameraAction) {
    if (action === 'reset') reset();
    else if (action === 'in' || action === 'out') {
      camera.zoom = T.MathUtils.clamp(camera.zoom * (action === 'in' ? 1.2 : 1 / 1.2), orbit.minZoom, orbit.maxZoom);
      camera.updateProjectionMatrix();
    } else {
      const step = Math.PI / 6 * (action === 'left' ? -1 : 1);
      camera.position.sub(orbit.target).applyAxisAngle(camera.up, step).add(orbit.target);
      orbit.update();
    }
    render();
  }
  function lost(event: Event) {
    event.preventDefault();
    alive = false;
    unavailable();
  }
  canvas.addEventListener('webglcontextlost', lost);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  orbit.addEventListener('change', render);
  return {
    show(item: Item, appearance: MukaebAppearance, motion: Motion, nextView: View) {
      if (!alive) return false;
      const next = createExhibit(item, appearance, motion, low, nextView === 'Tile');
      exhibit?.destroy();
      exhibit = next;
      orbit.enabled = nextView !== 'Tile';
      hands = !!item.action;
      if (view !== nextView) {
        view = nextView;
        reset();
      }
      resize();
      return true;
    },
    sample(phase: number, count: number) {
      if (!alive || !exhibit) return;
      if (repeat !== count) {
        repeat = count;
        exhibit.setTile?.(camera.right / camera.top, repeat);
      }
      exhibit.sample(phase);
      render();
    },
    adjust,
    destroy() {
      alive = false;
      observer.disconnect();
      orbit.removeEventListener('change', render);
      orbit.dispose();
      canvas.removeEventListener('webglcontextlost', lost);
      exhibit?.destroy();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
