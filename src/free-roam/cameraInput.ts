import { useEffect, type RefObject } from 'react';
import type { BasinCamera, RoamView } from './sceneTypes';
import type { RoamInput } from './sim/types';

export const initialCamera: BasinCamera = { yaw: 0, pitch: .53, zoom: 1, recenter: 0 };
const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function createCameraControls() {
  let view: RoamView = 'perspective';
  let pose = { ...initialCamera };
  let overheadZoom = 1;
  let overheadReset = 0;
  return {
    setView(next: RoamView) { view = next; },
    read: (): BasinCamera => view === 'perspective' ? pose : { ...initialCamera, zoom: overheadZoom, recenter: overheadReset },
    rotate(dx: number, dy: number) {
      if (view === 'overhead') return;
      const yaw = pose.yaw + dx;
      pose = { ...pose, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)), pitch: limit(pose.pitch + dy, .13, 1.02) };
    },
    zoom(factor: number) {
      if (view === 'overhead') overheadZoom = limit(overheadZoom * factor, .61, 1.72);
      else pose = { ...pose, zoom: limit(pose.zoom * factor, .57, 1.75) };
    },
    center() {
      if (view === 'overhead') { overheadZoom = 1; overheadReset++; }
      else pose = { ...initialCamera, recenter: (pose.recenter ?? 0) + 1 };
    },
  };
}

export type CameraControls = ReturnType<typeof createCameraControls>;

export function cameraRelative(input: RoamInput, yaw: number): RoamInput {
  if (!yaw || (!input.x && !input.z)) return input;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return { ...input, x: input.x * cos + input.z * sin, z: input.z * cos - input.x * sin };
}

type TouchPoint = { x: number; y: number };

function separation(points: Map<number, TouchPoint>) {
  const [first, second] = points.values();
  return second ? Math.hypot(first.x - second.x, first.y - second.y) : 0;
}

export function useCameraInput(target: RefObject<HTMLDivElement | null>, camera: CameraControls, enabled: boolean) {
  useEffect(() => {
    const surface = target.current;
    if (!surface || !enabled) return;
    const points = new Map<number, TouchPoint>();

    function start(event: PointerEvent) {
      if (event.button !== 0 || points.size === 2) return;
      surface!.setPointerCapture(event.pointerId);
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    function move(event: PointerEvent) {
      const previous = points.get(event.pointerId);
      if (!previous) return;
      const length = separation(points);
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (points.size === 1) camera.rotate((previous.x - event.clientX) * .007, (event.clientY - previous.y) * .006);
      else if (length > 8) camera.zoom(length / Math.max(8, separation(points)));
    }
    function end(event: PointerEvent) { points.delete(event.pointerId); }
    function wheel(event: WheelEvent) {
      event.preventDefault();
      camera.zoom(Math.exp(limit(event.deltaY * (event.deltaMode ? .04 : .0014), -.21, .21)));
    }
    function keyboard(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof HTMLElement && event.target.matches('input, select, textarea, [contenteditable]')) return;
      switch (event.code) {
        case 'KeyQ': camera.rotate(-.11, 0); break;
        case 'KeyR': camera.rotate(.11, 0); break;
        case 'PageUp': camera.rotate(0, .075); break;
        case 'PageDown': camera.rotate(0, -.075); break;
        case 'Home': camera.center(); break;
        case 'Equal': case 'NumpadAdd': camera.zoom(.90); break;
        case 'Minus': case 'NumpadSubtract': camera.zoom(1.11); break;
        default: return;
      }
      event.preventDefault();
    }

    surface.addEventListener('pointerdown', start);
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
    surface.addEventListener('lostpointercapture', end);
    surface.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', keyboard);
    return () => {
      surface.removeEventListener('pointerdown', start);
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerup', end);
      surface.removeEventListener('pointercancel', end);
      surface.removeEventListener('lostpointercapture', end);
      surface.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keyboard);
      for (const id of points.keys()) if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
    };
  }, [camera, enabled, target]);
}
