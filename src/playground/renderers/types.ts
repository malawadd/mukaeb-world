import type { WorldState } from '../world';

export type RenderFrame = { elapsed: number; reducedMotion: boolean; conversation?: number | null };
export type RendererCallbacks = { onUnavailable: () => void };

export interface SceneRenderer {
  draw(snapshot: WorldState, frame: RenderFrame): void;
  destroy(): void;
}
