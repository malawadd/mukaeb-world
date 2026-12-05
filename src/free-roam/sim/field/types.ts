import type { SpellId } from '../spells/types';
import type { Position, Zone } from '../types';

export type FieldPlace = Position & { zone: Zone };
export type FieldSiteStyle = 'camp' | 'cairn' | 'cart' | 'shrine' | 'kiln' | 'salt'
  | 'nest' | 'vane' | 'well' | 'lamp' | 'ruin' | 'yard' | 'skull' | 'spring';
export type FieldSite = FieldPlace & { id: string; name: string; style: FieldSiteStyle; summary: string };

export type FieldFindKind = 'tile' | 'salt' | 'fossil' | 'letter' | 'hardware' | 'seed' | 'glass' | 'relic';
export type FieldFind = FieldPlace & {
  id: string;
  name: string;
  kind: FieldFindKind;
  description: string;
  revealedBy?: { storyId: string; stage: number };
};

export type FieldStoryStep = FieldPlace & { label: string; text: string; spell?: SpellId };
export type FieldStory = {
  id: string;
  name: string;
  siteId: string;
  effect: 'cloth' | 'wheel' | 'lamp' | 'flag' | 'vane' | 'cache' | 'marker' | 'salt';
  steps: readonly FieldStoryStep[];
};

export type FieldCheckpoint = Position & { radius: number; landing?: true };
export type FieldChoice = FieldPlace & { id: string; name: string };
export type FieldStation = FieldPlace & { label: string; hint: string; confirmation: string; requiresCart?: true };
export type SaltSample = { name: string; clue: string; tray: string };
export type TrackClue = FieldPlace & { text: string };
export type FieldSpellTarget = FieldPlace & { id: string; spell: SpellId; radius: number };

type ActivityBase = {
  id: string;
  name: string;
  siteId: string;
  instructions: string;
  limit: number | null;
  completion?: string;
};

export type FieldTravel = ActivityBase & {
  mode: 'horse' | 'driver' | 'flight';
  gates: readonly FieldCheckpoint[];
};
export type FieldActivity = FieldTravel
  | (ActivityBase & { mode: 'route'; stations: readonly FieldStation[] })
  | (ActivityBase & { mode: 'puzzle'; choices: readonly FieldChoice[]; sequence: readonly string[] })
  | (ActivityBase & { mode: 'sorting'; choices: readonly FieldChoice[]; samples: readonly SaltSample[] })
  | (ActivityBase & { mode: 'tracking'; tracks: readonly TrackClue[] })
  | (ActivityBase & { mode: 'practice'; targets: readonly FieldSpellTarget[] });

export type ActiveTrial = { id: string; nextGate: number; startedTick: number | null };

export type FieldState = {
  discovered: readonly string[];
  finds: readonly string[];
  stories: Readonly<Partial<Record<string, number>>>;
  activeTrial: ActiveTrial | null;
  bestTimes: Readonly<Partial<Record<string, number>>>;
};
