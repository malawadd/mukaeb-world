import type { WorldState } from '../world';

export type RenderFrame = { elapsed: number; reducedMotion: boolean; conversation?: number | null };
export type RendererCallbacks = {
  onUnavailable: () => void;
  // Multi-camera scenes attach a complete frame atomically instead of exposing an empty canvas.
  onCanvas?: (canvas: HTMLCanvasElement) => void;
};

export interface SceneRenderer {
  draw(snapshot: WorldState, frame: RenderFrame): void;
  destroy(): void;
}
