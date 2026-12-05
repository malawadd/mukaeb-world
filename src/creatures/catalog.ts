import { saltSkitter } from './species/saltSkitter';
import { glassLizard } from './species/glassLizard';
import { duneHare } from './species/duneHare';
import { lanternMoth } from './species/lanternMoth';
import { ridgeKite } from './species/ridgeKite';
import { siltHound } from './species/siltHound';
import { shardback } from './species/shardback';
import type { Species } from './model';

export const speciesIds = ['salt-skitter', 'glass-lizard', 'dune-hare', 'lantern-moth', 'ridge-kite', 'silt-hound', 'shardback'] as const;
export type SpeciesId = typeof speciesIds[number];
export const speciesCatalog: Record<SpeciesId, Species> = {
  'salt-skitter': saltSkitter, 'glass-lizard': glassLizard, 'dune-hare': duneHare,
  'lantern-moth': lanternMoth, 'ridge-kite': ridgeKite, 'silt-hound': siltHound, shardback,
};
export const creatureSpecies = speciesIds.map((id) => ({ ...speciesCatalog[id], id }));

export function creatureClip(species: SpeciesId, id: string) {
  const clip = speciesCatalog[species].clips.find((entry) => entry.id === id);
  if (!clip) throw new Error(`Missing clip ${species}/${id}`);
  return clip;
}
