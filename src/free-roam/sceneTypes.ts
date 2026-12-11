import type { EnvironmentAppearance } from './environment';
import type { Position, RoamSnapshot } from './sim/types';

export type RoamView = 'overhead' | 'perspective';
export type LoadPreset = 'baseline' | 'busy' | 'dense' | 'max';
export type ExperimentalLevel = 0 | 1 | 2 | 3;
export type BasinCamera = { yaw: number; pitch: number; zoom: number; recenter?: number };
export type ShotCamera = { position: Position; target: Position; fov: number };
export type VisibleCounts = {
  cells: number; actors: number; carts: number; blocks: number;
  builds?: number; evictions?: number; residentCells?: number; residentDetailCells?: number; residentTextures?: number;
  environmentReady?: boolean;
};
export type RoamFrame = {
  elapsed: number; reducedMotion: boolean; load: LoadPreset;
  camera?: BasinCamera; experimental?: ExperimentalLevel;
  shotCamera?: ShotCamera;
  environment?: EnvironmentAppearance;
  districtPin?: boolean;
  districtCargoLoaded?: boolean;
  districtCargoTransferred?: boolean;
};
export type RoamRendererCallbacks = { onUnavailable: () => void; gear?: RoamSnapshot['player']['gear'] };

export interface RoamRenderer {
  draw(snapshot: RoamSnapshot, frame: RoamFrame): VisibleCounts;
  destroy(): void;
}
