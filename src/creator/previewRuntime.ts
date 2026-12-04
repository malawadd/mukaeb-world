import * as THREE from 'three';
import type { MukaebAppearance } from '../character/appearance';
import type { CharacterPose } from '../character/pose';
import { createMukaeb } from '../character/rig/character';
import { disposeTree } from '../character/rig/geometry';
import { buildPreviewStage } from './previewStage';

export type PreviewFraming = 'face' | 'full';
export type PreviewState = { appearance: MukaebAppearance; yaw: number; framing: PreviewFraming; pose: CharacterPose; dragging: boolean };

function getRenderer(canvas: HTMLCanvasElement) {
  for (const antialias of [true, false]) {
    let context: WebGL2RenderingContext | null;
    try {
      context = canvas.getContext('webgl2', { alpha: true, antialias, failIfMajorPerformanceCaveat: false });
    } catch {
      continue;
    }
    if (context) return new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias });
  }
  throw new Error('WebGL 2 is unavailable');
}

export function createPreviewRuntime(host: HTMLElement, initial: PreviewState, unavailable: () => void) {
  const canvas = document.createElement('canvas');
  canvas.className = 'creator-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = getRenderer(canvas);
  const scene = new THREE.Scene();
  const shadow = buildPreviewStage(scene);
  const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, .1, 30);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state = initial;
  let yaw = initial.yaw;
  let pendingFrame = 0;
  let last = 0;
  let elapsed = 0;
  let disposed = false;
  let inViewport = true;
  let character: ReturnType<typeof createMukaeb>;

  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  function draw(dt: number) {
    if (disposed || !inViewport || document.hidden) return;
    const angle = state.dragging || motion.matches ? state.yaw : yaw + Math.atan2(Math.sin(state.yaw - yaw), Math.cos(state.yaw - yaw));
    yaw = state.dragging || motion.matches ? angle : THREE.MathUtils.lerp(yaw, angle, 1 - Math.exp(-14 * dt));
    character.root.rotation.y = yaw;
    character.update(state.pose, elapsed, dt, motion.matches);
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    pendingFrame = 0;
    const dt = last ? Math.min((now - last) / 1000, .05) : 1 / 60;
    last = now;
    elapsed += dt;
    draw(dt);
    if (!motion.matches) start();
  }

  function start() {
    if (!pendingFrame && !disposed && inViewport && !document.hidden) pendingFrame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
    last = 0;
  }

  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    const close = state.framing === 'face';
    const aspect = width / height;
    const viewHeight = close ? Math.max(2.48, 2.75 / aspect) : Math.max(4.35, 4.1 / aspect);
    camera.position.set(0, close ? 3.04 : 3.9, 10);
    camera.lookAt(0, close ? 2.43 : 1.66, 0);
    camera.left = -viewHeight * aspect / 2;
    camera.right = -camera.left;
    camera.top = viewHeight / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    renderer.setSize(width, height, false);
    draw(1);
    start();
  }

  function visibility() { if (document.hidden) stop(); else start(); }
  function motionChanged() { stop(); start(); }
  function contextLost(event: Event) { event.preventDefault(); stop(); unavailable(); }

  const resizeObserver = new ResizeObserver(resize);
  const intersectionObserver = new IntersectionObserver(([entry]) => {
    inViewport = entry.isIntersecting;
    if (inViewport) start(); else stop();
  });

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    canvas.removeEventListener('webglcontextlost', contextLost);
    document.removeEventListener('visibilitychange', visibility);
    motion.removeEventListener('change', motionChanged);
    disposeTree(scene);
    shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  try {
    character = createMukaeb(initial.appearance);
    character.root.position.y = .19;
    scene.add(character.root);
    host.append(canvas);
    canvas.addEventListener('webglcontextlost', contextLost);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', motionChanged);
    resize();
    resizeObserver.observe(host);
    intersectionObserver.observe(host);
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    update(next: PreviewState) {
      const reframe = state.framing !== next.framing;
      state = next;
      character.applyAppearance(state.appearance);
      if (reframe) resize();
      else if (state.dragging) draw(1 / 60);
      start();
    },
    dispose,
  };
}
