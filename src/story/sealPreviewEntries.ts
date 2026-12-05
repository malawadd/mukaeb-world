import { defaultAppearance, type MukaebAppearance } from '../character/appearance';
import type { SealPreviewCharacter } from '../profiles/types';
import type { StorySlot } from './model';
import type { CharacterIdentity } from './seals';

export type PreviewEntry = CharacterIdentity & {
  appearance: MukaebAppearance;
  label: string;
  certificate?: SealPreviewCharacter['certificate'];
};

export function previewEntry(character: SealPreviewCharacter, subtitle: string): PreviewEntry {
  const { id, appearance, certificate } = character;
  return {
    id, appearance, certificate, kind: 'player', displayName: certificate.displayName,
    label: `${certificate.displayName} · ${subtitle}`,
    seal: { ...certificate, source: certificate.status === 'simulated' ? 'fixture' : 'ens' },
  };
}

export function storyPreviewEntries(slots: readonly StorySlot[], fixtures: boolean) {
  return slots.flatMap(({ certificate, saveId, appearance, slot }) =>
    certificate && (fixtures || certificate.network === 'sepolia')
      ? [previewEntry({ id: saveId, appearance, certificate }, `Slot ${slot}`)] : []);
}

function fixture(id: string, displayName: string, label: string, kind: PreviewEntry['kind'], paletteId: MukaebAppearance['paletteId']): PreviewEntry {
  return { id, displayName, label, kind, appearance: { ...defaultAppearance, paletteId },
    seal: { sealId: id, fullName: `${id}.story-preview.eth`, status: 'simulated', source: 'fixture' } };
}

export const fixturePresenter = fixture('safa', 'Safa', 'Sample player · Fixture', 'player', defaultAppearance.paletteId);
export const fixtureContacts = [
  fixture('rima', 'Rima', 'Sample player · Fixture', 'player', 'ochre'),
  fixture('archivist', 'Dune Archivist', 'Scripted AI agent · Fixture', 'agent', 'sage'),
];
