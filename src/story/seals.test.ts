import { expect, it } from 'vitest';
import { resolveSealIdentity, verifySealPresentation, type CharacterIdentity } from './seals';

const guide: CharacterIdentity = { id: 'gate-keeper', kind: 'npc', displayName: 'Iris',
  seal: { sealId: 'keeper-seal', fullName: 'iris.mukaeb.eth', source: 'ens', status: 'confirmed' } };

it('requires the exact verified seal of the encounter participant', () => {
  const player: CharacterIdentity = { id: 'player-character', kind: 'player', displayName: 'Daya',
    seal: { ...guide.seal, sealId: 'player-seal', fullName: 'daya.mukaeb.eth' } };
  const directory = [guide, player];
  expect(resolveSealIdentity(directory, guide.seal)).toBe(guide);
  expect(verifySealPresentation(directory, guide.id, guide.seal)).toBe('verified');
  expect(verifySealPresentation(directory, player.id, guide.seal)).toBe('mismatch');
  expect(verifySealPresentation(directory, guide.id, { ...guide.seal, fullName: player.seal.fullName })).toBe('mismatch');
});

it('keeps fixture, pending, and conflict states distinct from an ENS verification', () => {
  const agent: CharacterIdentity = { ...guide, kind: 'agent', seal: { ...guide.seal, source: 'fixture', status: 'simulated' } };
  expect(verifySealPresentation([agent], agent.id, agent.seal)).toBe('simulated');
  expect(verifySealPresentation([{ ...guide, seal: { ...guide.seal, status: 'submitted' } }], guide.id, guide.seal)).toBe('pending');
  expect(verifySealPresentation([{ ...guide, seal: { ...guide.seal, status: 'conflict' } }], guide.id, guide.seal)).toBe('unavailable');
});
