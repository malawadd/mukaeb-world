import type { MukaebAppearance } from '../character/appearance';
import type { LabFrame, LabRenderer, MountLabView, PlazaArt, PlazaWorld } from './labRender';

export type LabView = 'overhead' | 'perspective';
export type CameraStatus = { view: LabView; status: 'loading' | 'ready' | 'unavailable' };
type Camera = { view: LabView; pending: AbortController; renderer?: LabRenderer; canvas?: HTMLCanvasElement; ready?: boolean };
type Config = {
  target: HTMLElement;
  player: MukaebAppearance;
  art?: PlazaArt;
  load: Record<LabView, () => Promise<{ mount: MountLabView }>>;
  world(): PlazaWorld;
  frame(): LabFrame;
  status(state: CameraStatus): void;
};

// One pair belongs to one scene generation. A clerk dressing change or a ward change
// retires both cameras, while player movement and camera cuts keep all their GPU assets.
export function createPlazaCameras({ target, player, art, load, world, frame, status }: Config) {
  const cameras = new Map<LabView, Camera>();
  let selected: LabView | undefined;
  let active: Camera | undefined;
  let closed = false;
  let warmed = false;
  let warmup = 0;

  function current(camera: Camera) {
    return !closed && cameras.get(camera.view) === camera;
  }

  function failed(camera: Camera) {
    if (!current(camera)) return;
    cameras.delete(camera.view);
    camera.pending.abort();
    if (active === camera) active = undefined;
    camera.renderer?.destroy();
    if (selected === camera.view) status({ view: camera.view, status: 'unavailable' });
  }

  function draw(camera: Camera, cut: boolean) {
    if (!camera.renderer || !current(camera)) return false;
    try {
      camera.renderer.draw(world(), { ...frame(), cameraCut: cut });
      return current(camera);
    } catch (error) {
      console.error(error);
      failed(camera);
      return false;
    }
  }

  function show(camera: Camera) {
    if (!camera.canvas || !draw(camera, true)) return;
    // Detached WebGL canvases can lose their drawing buffer. Repaint the current
    // player location before attaching the warmed camera.
    if (active !== camera) target.replaceChildren(camera.canvas);
    active = camera;
    status({ view: camera.view, status: 'ready' });
  }

  function prepare(view: LabView) {
    const camera: Camera = { view, pending: new AbortController() };
    cameras.set(view, camera);
    void load[view]().then(async ({ mount }) => {
      if (!current(camera)) return;
      const renderer = await mount(target, player, {
        onUnavailable: () => failed(camera),
        onCanvas: (canvas) => { camera.canvas = canvas; },
      }, art);
      if (!current(camera)) { renderer.destroy(); return; }
      camera.renderer = renderer;
      if (!camera.canvas) { failed(camera); return; }
      if (renderer.prepare) {
        // Shader staging is only a speed-up. The first draw can compile normally
        // when the driver or a newer Pixi renderer cannot expose the warmup hooks.
        try { await renderer.prepare(camera.pending.signal, world(), frame()); }
        catch (error) {
          if (current(camera)) console.warn('Using standard plaza shader compilation.', error);
        }
        if (!current(camera)) return;
      }
      camera.ready = true;
      if (selected === view) show(camera);
      else draw(camera, true); // Compile and upload once, without stepping the simulation.
    }).catch((error) => {
      if (!current(camera)) return;
      console.error(error);
      failed(camera);
    });
  }

  return {
    select(view: LabView) {
      if (closed) return;
      selected = view;
      const camera = cameras.get(view);
      if (camera?.ready) show(camera);
      else {
        status({ view, status: 'loading' });
        if (!camera) prepare(view);
      }
      // Start once while sprites are still loading. An intervening shop snapshot
      // can invalidate this generation before the browser even paints it.
      if (warmed || !art?.neighborhood) return;
      warmed = true;
      warmup = requestAnimationFrame(() => {
        const other = view === 'overhead' ? 'perspective' : 'overhead';
        if (!closed && !cameras.has(other)) prepare(other);
      });
    },
    draw() {
      if (active && active.view === selected) draw(active, false);
    },
    ready() { return Boolean(active && active.view === selected); },
    destroy() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(warmup);
      active = undefined;
      for (const camera of cameras.values()) {
        camera.pending.abort();
        camera.renderer?.destroy();
      }
      cameras.clear();
    },
  };
}
