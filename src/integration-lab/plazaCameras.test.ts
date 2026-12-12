import { afterEach, expect, it, vi } from 'vitest';
import { defaultAppearance } from '../character/appearance';
import type { RendererCallbacks } from '../playground/renderers/types';
import type { LabRenderer, MountLabView, PlazaArt } from './labRender';
import { createPlazaCameras, type LabView } from './plazaCameras';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const views = ['overhead', 'perspective'] as const;
function fixture(prepare?: LabRenderer['prepare']) {
  let warm: () => void = () => {};
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => { warm = run; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const stages = views.map(view => ({
    view, draw: vi.fn(), destroy: vi.fn(), lost: () => {}, canvas: { view },
    prepare: view === 'perspective' ? prepare : undefined,
  }));
  const mount = vi.fn((view: LabView, callbacks: RendererCallbacks) => {
    const stage = stages.find(s => s.view === view)!;
    stage.lost = callbacks.onUnavailable;
    callbacks.onCanvas?.(stage.canvas as unknown as HTMLCanvasElement);
    return Promise.resolve(stage);
  });
  const load = (view: LabView) => async (): Promise<{ mount: MountLabView }> => ({
    mount: (_, __, callbacks) => mount(view, callbacks),
  });
  const attach = vi.fn();
  const status = vi.fn();
  const frame = vi.fn(() => ({ elapsed: 1, reducedMotion: false }));
  const state = { player: { x: 1, z: 10, yaw: 0, walking: false }, nearby: null, open: null };
  const cameras = createPlazaCameras({
    target: { replaceChildren: attach } as unknown as HTMLDivElement,
    art: { neighborhood: {} } as PlazaArt, player: defaultAppearance,
    load: { overhead: load('overhead'), perspective: load('perspective') },
    frame, world: () => state, status,
  });
  return { cameras, stages, attach, status, frame, state, mount, warm: () => warm() };
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('falls back to ordinary first-frame compilation when shader staging is unavailable', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { cameras, stages, status } = fixture(async () => { throw new TypeError('Unsupported material API'); });
  cameras.select('perspective');
  await flush();
  expect(warn).toHaveBeenCalledOnce();
  expect(stages[1].draw).toHaveBeenCalledOnce();
  expect(status).toHaveBeenLastCalledWith({ view: 'perspective', status: 'ready' });
  cameras.destroy();
});

it('reuses exactly two canvases and only repaints the active view after a single warmup', async () => {
  const { cameras, frame, state, attach, mount, stages, warm } = fixture();
  cameras.select('overhead');
  await flush();
  warm();
  await flush();
  expect(attach).toHaveBeenCalledTimes(1);
  expect(frame).toHaveBeenCalledTimes(2);
  cameras.draw();
  expect(stages[0].draw).toHaveBeenLastCalledWith(state, expect.objectContaining({ cameraCut: false }));
  for (let i = 1; i <= 8; i++) {
    cameras.select(views[i % 2]);
    expect(cameras.ready()).toBe(true);
    expect(attach).toHaveBeenLastCalledWith(stages[i % 2].canvas);
    expect(stages[i % 2].draw).toHaveBeenLastCalledWith(state, expect.objectContaining({ cameraCut: true }));
    cameras.draw();
    expect(stages[i % 2].draw).toHaveBeenLastCalledWith(state, expect.objectContaining({ cameraCut: false }));
  }
  expect(frame).toHaveBeenCalledTimes(19);
  expect(mount).toHaveBeenCalledTimes(2);
  cameras.destroy();
  cameras.destroy();
  for (const stage of stages) expect(stage.destroy).toHaveBeenCalledTimes(1);
});

it('retains the active view if a pending request changes while the other camera is warming', async () => {
  let done!: () => void;
  const { cameras, attach, mount, warm, status } = fixture(() => new Promise<void>(resolve => { done = resolve; }));
  cameras.select('overhead');
  await flush();
  warm();
  await flush();
  cameras.select('perspective');
  expect(cameras.ready()).toBe(false);
  cameras.select('overhead');
  done();
  await flush();
  expect(status).toHaveBeenLastCalledWith({ view: 'overhead', status: 'ready' });
  expect(attach).toHaveBeenCalledTimes(1);
  expect(mount).toHaveBeenCalledTimes(2);
  cameras.destroy();
});

it('discards a pending generation on scene replacement without painting stale actors', async () => {
  let finish!: () => void;
  const { cameras, warm, stages } = fixture(signal => new Promise<void>(resolve => {
    finish = vi.fn(resolve);
    signal.addEventListener('abort', finish);
  }));
  cameras.select('overhead');
  await flush();
  warm();
  await flush();
  cameras.destroy();
  await flush();
  expect(finish).toHaveBeenCalledOnce();
  expect(stages[1].draw).not.toHaveBeenCalled();
  for (const stage of stages) expect(stage.destroy).toHaveBeenCalledOnce();
});

it('losing a detached context leaves the active view available, and retry rebuilds only the failed camera', async () => {
  const { cameras, warm, stages, mount, status } = fixture();
  cameras.select('overhead');
  await flush();
  warm();
  await flush();
  stages[1].lost();
  expect(cameras.ready()).toBe(true);
  expect(status).toHaveBeenLastCalledWith({ view: 'overhead', status: 'ready' });
  cameras.select('perspective');
  await flush();
  expect(mount).toHaveBeenCalledTimes(3);
  stages[1].lost();
  expect(status).toHaveBeenLastCalledWith({ view: 'perspective', status: 'unavailable' });
  cameras.select('overhead');
  expect(cameras.ready()).toBe(true);
  cameras.destroy();
});
