import type { Point } from '../../free-roam/sim/types';
import type { OrchardCheckpoint } from './orchardCheckpoint';
import type { LanternCheckpoint } from './lanternCheckpoint';
import type { LoomCheckpoint } from './loomCheckpoint';
import type { GorgeCheckpoint } from './gorgeCheckpoint';
import type { AshglassCheckpoint } from './ashglassCheckpoint';
import type { CrownCheckpoint } from './crownCheckpoint';
import type { UndertowCheckpoint } from './undertowCheckpoint';
import type { MarshCheckpoint } from './marshCheckpoint';
import type { HollowCheckpoint } from '../dungeon/hollowBell';
import type { ThreadglassCheckpoint } from '../dungeon/threadglass';
import type { CommonDrawCheckpoint } from '../dungeon/commonDrawCheckpoint';
import type { MothglassCheckpoint } from '../dungeon/mothglassState';

export type QuestSite = Point & { id: string; label: string; person?: string; tone?: number; outfit?: 'guide' | 'keeper' | 'artisan' | 'grower' | 'courier' };
export type QuestWaypoint = Point & { via?: string };
export type QuestCargo = { id: string; label: string; color: number; weight?: 'light' | 'heavy' };
export type QuestOption = {
  id: string;
  label: string;
  notice: string;
  next?: string;
  needs?: readonly string[];
  sets?: readonly string[];
  take?: QuestCargo;
  deliver?: string;
  reward?: number;
};
export type QuestVisit = { site: string; detail: string; choices: readonly QuestOption[] };
export type QuestNode = { objective: string; visits: readonly QuestVisit[] };
export type QuestDefinition = {
  id: string;
  title: string;
  summary: string;
  entry: string;
  requires?: readonly string[];
  nodes: Record<string, QuestNode>;
};
export type QuestEncounter = { quest: string; site: string };
export type QuestBook = {
  progress: Readonly<Record<string, string>>;
  flags: Readonly<Record<string, true>>;
  tracked: string | null;
  cargo: QuestCargo | null;
  marks: number;
  departedAt?: number;
  orchardCheckpoint?: OrchardCheckpoint;
  lanternCheckpoint?: LanternCheckpoint;
  loomCheckpoint?: LoomCheckpoint;
  gorgeCheckpoint?: GorgeCheckpoint;
  gorgeDispatchedAt?: number;
  ashglassCheckpoint?: AshglassCheckpoint;
  crownCheckpoint?: CrownCheckpoint;
  crownAllocatedAt?: number;
  undertowCheckpoint?: UndertowCheckpoint;
  marshCheckpoint?: MarshCheckpoint;
  marshReleasedAt?: number;
  firstDrawCommissionedAt?: number;
  hollowCheckpoint?: HollowCheckpoint;
  hollowResolvedAt?: number;
  threadglassCheckpoint?: ThreadglassCheckpoint;
  threadglassResolvedAt?: number;
  commonDrawCheckpoint?: CommonDrawCheckpoint;
  commonDrawResolvedAt?: number;
  mothglassCheckpoint?: MothglassCheckpoint;
  mothglassResolvedAt?: number;
  course: { route: 'sky' | 'foot'; gate: number; startedAt: number } | null;
};

export function chapter(objective: string, site: string, detail: string, ...choices: QuestOption[]): QuestNode {
  return { objective, visits: [{ site, detail, choices }] };
}

export function advance(id: string, label: string, next: string, notice: string, result: Partial<QuestOption> = {}): QuestOption {
  return { id, label, next, notice, ...result };
}
