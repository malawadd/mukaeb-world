import { Application } from 'pixi.js';
import { overheadGrade } from './colorGrade';
import type { RendererCallbacks } from './types';

type SurfaceOptions = { background?: number; backgroundAlpha?: number; antialias?: boolean; overhead?: boolean };

export async function createSurface(host: HTMLElement, callbacks: RendererCallbacks, options: SurfaceOptions = {}) {
  const app = new Application();
  const dimensions = () => ({
    width: Math.max(1, host.clientWidth),
    height: Math.max(1, host.clientHeight),
  });
  const resolution = () => Math.min(1.5, window.devicePixelRatio || 1);
  await app.init({
    ...dimensions(), resolution: resolution(), autoDensity: true, antialias: options.antialias ?? true,
    background: options.background ?? 0xdfae78, backgroundAlpha: options.backgroundAlpha ?? 1,
    preference: 'webgl', preferWebGLVersion: 2,
    autoStart: false, sharedTicker: false, powerPreference: 'low-power',
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
  });
  if (!(app.canvas instanceof HTMLCanvasElement)) {
    app.destroy(true, { children: true });
    throw new Error('The playground needs a browser canvas');
  }
  const canvas = app.canvas;
  const grade = options.overhead ? overheadGrade() : undefined;
  if (grade) {
    app.stage.filterArea = app.screen;
    app.stage.filters = [grade];
  }
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'block';
  let unavailable = false;
  let destroyed = false;
  const fail = () => {
    if (unavailable || destroyed) return;
    unavailable = true;
    callbacks.onUnavailable();
  };
  const contextLost = (event: Event) => {
    event.preventDefault();
    fail();
  };
  canvas.addEventListener('webglcontextlost', contextLost);
  host.append(canvas);
  let size = { ...dimensions(), resolution: resolution() };
  const resize = () => {
    if (destroyed || unavailable) return;
    const next = { ...dimensions(), resolution: resolution() };
    if (next.width === size.width && next.height === size.height && next.resolution === size.resolution) return;
    size = next;
    try {
      app.renderer.resize(size.width, size.height, size.resolution);
    } catch (error) {
      console.error(error);
      fail();
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  window.addEventListener('resize', resize);
  return {
    app,
    get size() { return size; },
    draw(render: () => void) {
      if (destroyed || unavailable) return;
      try {
        render();
        app.render();
      } catch (error) {
        console.error(error);
        fail();
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', contextLost);
      if (grade) {
        app.stage.filters = null;
        grade.destroy();
      }
      app.destroy(true, { children: true });
    },
  };
}
