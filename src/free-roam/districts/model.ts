import type { Point, Zone } from '../sim/types';

export const districtNames = {
  court: 'Caravan Court', canyon: 'Canyon Crossing and Amber Cistern', ridge: 'Windscar Ridge',
  northwatch: 'Northwatch', east: 'East Waystation', flats: 'Glasswind Flats', spring: 'West Spring',
} as const;

export type DistrictId = keyof typeof districtNames;
export type DistrictMode = DistrictId | 'joined';
export type DistrictPreview = { id: DistrictMode; variant: 0 | 1; changed: boolean; arrival?: 'oasis' };
export type DistrictBounds = { west: number; east: number; north: number; south: number };
type Start = Point & { y?: number; yaw?: number };

export type DistrictRun = {
  variant: 0 | 1;
  changed: boolean;
  stage: string;
  facts: Readonly<Record<string, string | number>>;
  notice: string;
  completed: boolean;
  attempts: number;
  startedTick: number;
  finishedTick?: number;
};

type Line = string | ((run: DistrictRun) => string);
export const readLine = (line: Line, run: DistrictRun) => typeof line === 'function' ? line(run) : line;

export type Outcome = {
  next?: string;
  message: string;
  facts?: Record<string, string | number>;
  finish?: boolean;
  mistake?: boolean;
};
export type DistrictChoice = { id: string; label: Line; outcome: (run: DistrictRun) => Outcome };
export type Stage = {
  id: string;
  station: Line;
  goal: Line;
  read: Line;
  choices: readonly DistrictChoice[];
  requires?: 'cistern-barrier';
};
export type DistrictVariant = { label: string; stages: readonly Stage[] };
export type DistrictStation = Point & {
  id: string;
  label: string;
  y?: number;
  zone?: Zone;
  ride?: 'foot' | 'driver';
  near?: number;
  approach?: string;
  visual: 'desk' | 'rack' | 'gauge' | 'scale' | 'bed' | 'beacon' | 'vane';
};
export type DistrictCrew = { id: string; name: string; station: string; alternate: string; trade: string };
export type DistrictDiscovery = { id: string; station: string; label: string; text: string };
export type DistrictDesign = {
  id: DistrictId;
  title: string;
  brief: string;
  contribution: string;
  start: Start;
  cart?: Start;
  bounds: DistrictBounds;
  route: readonly Point[];
  variants: readonly [DistrictVariant, DistrictVariant];
  stations: readonly DistrictStation[];
  crew?: readonly DistrictCrew[];
  discoveries?: readonly DistrictDiscovery[];
};
export type DistrictVisit = {
  scenario: DistrictPreview;
  allowLegacyTrials?: boolean;
  runs: Partial<Record<DistrictId, DistrictRun>>;
  focus: DistrictId;
  opened: string | null;
  discovery: DistrictDiscovery | null;
  finds: readonly string[];
  steps: number;
};

export function districtHash(id: DistrictMode) {
  return id === 'joined' ? '#/free-roam/district' : `#/free-roam/district/${id}`;
}

export function districtRoute(hash: string): DistrictMode | null {
  const route = hash.split('?', 1)[0];
  if (route === districtHash('joined')) return 'joined';
  const prefix = '#/free-roam/district/';
  if (!route.startsWith(prefix)) return null;
  const candidate = route.slice(prefix.length);
  return Object.hasOwn(districtNames, candidate) ? candidate as DistrictId : null;
}
