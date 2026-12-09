import type { RoamFrame } from '../free-roam/sceneTypes';
import type { Tile } from '../free-roam/renderers/groundArt';
import type { PropGroup } from '../free-roam/renderers/storybookKit';
import type { Player, Position } from '../free-roam/sim/types';
import type { GroundShade, SurfaceArt } from './renderers/surfaceArt';

export type SpringScenery = {
  tiles: readonly Tile[];
  art: readonly PropGroup[];
  surfaces?: readonly SurfaceArt[];
  shades?: readonly GroundShade[];
  heightAt: (x: number, z: number) => number;
  blocked: (point: Position, radius: number, height: number) => boolean;
  interior?: { background: number; fill: number; sun: number; tint: number };
};

export type SpringAvatar = Player & {
  carryingLoad?: boolean;
  flightTrim?: number;
  raftStroke?: number;
  workshopAction?: { clip: 'pickup' | 'place' | 'use'; tick: number };
};

export type SpringFrame = RoamFrame & { workFocus?: Position };

export type SpringRenderer = {
  draw: (player: SpringAvatar, frame: SpringFrame, effects: readonly PropGroup[]) => void;
  destroy: () => void;
};
