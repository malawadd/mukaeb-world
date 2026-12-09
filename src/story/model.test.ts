import { describe, expect, it } from 'vitest';
import { advanceSlotCheckpoint, certificateDetails, checkpointAfterCertificate, checkpointRequiresCertificate, createFixtureStoryCertificate,
  fixtureStoryCertificatePolicy, isStoryCheckpoint, normalizeCertificateLabel, normalizeCertificateName, storyManifest } from './model';

const { termsVersion, termsDigest } = fixtureStoryCertificatePolicy;
const signature = { displayName: ' سلمى  من الساحة ', label: ' Salma-of-Court ', termsVersion, termsDigest };

describe('the opening story contract', () => {
  it('uses stable stage IDs and leaves the certificate transition to signing', () => {
    expect(storyManifest.version).toBe(2);
    expect(storyManifest.steps.map(({ id }) => id)).toEqual([
      'creation', 'opening', 'birth-certificate', 'years-later', 'prologue-ready', 'sword-trained', 'tutorial-complete', 'open-world',
    ]);
    expect(isStoryCheckpoint('creation')).toBe(false);
    expect(advanceSlotCheckpoint('opening', 'birth-certificate')).toBe('birth-certificate');
    expect(() => advanceSlotCheckpoint('birth-certificate', 'years-later')).toThrow(/checkpoint/);
    expect(checkpointAfterCertificate('birth-certificate')).toBe('years-later');
    expect(checkpointAfterCertificate('childhood')).toBe('childhood');
    expect(advanceSlotCheckpoint('years-later', 'prologue-ready')).toBe('prologue-ready');
  });

  it('requires the sword lesson before magic and accepts repeated tutorial acknowledgments', () => {
    expect(checkpointRequiresCertificate('prologue-ready')).toBe(true);
    expect(checkpointRequiresCertificate('sword-trained')).toBe(true);
    expect(checkpointRequiresCertificate('tutorial-complete')).toBe(true);
    expect(() => advanceSlotCheckpoint('prologue-ready', 'tutorial-complete')).toThrow(/checkpoint/);
    expect(() => advanceSlotCheckpoint('complete', 'sword-trained')).toThrow(/checkpoint/);
    expect(advanceSlotCheckpoint('prologue-ready', 'sword-trained')).toBe('sword-trained');
    expect(advanceSlotCheckpoint('sword-trained', 'sword-trained')).toBe('sword-trained');
    expect(advanceSlotCheckpoint('sword-trained', 'tutorial-complete')).toBe('tutorial-complete');
    expect(advanceSlotCheckpoint('tutorial-complete', 'sword-trained')).toBe('tutorial-complete');
    expect(advanceSlotCheckpoint('tutorial-complete', 'tutorial-complete')).toBe('tutorial-complete');
  });

  it('unlocks Windscar after the market and preserves progress across late saves', () => {
    expect(checkpointRequiresCertificate('open-world')).toBe(true);
    expect(() => advanceSlotCheckpoint('sword-trained', 'open-world')).toThrow(/checkpoint/);
    expect(() => advanceSlotCheckpoint('complete', 'open-world')).toThrow(/checkpoint/);
    expect(advanceSlotCheckpoint('tutorial-complete', 'open-world')).toBe('open-world');
    for (const stage of ['sword-trained', 'tutorial-complete', 'open-world'] as const) {
      expect(advanceSlotCheckpoint('open-world', stage)).toBe('open-world');
    }
  });

  it('separates the display name from the normalized ENS label', () => {
    expect(normalizeCertificateName(signature.displayName)).toBe('سلمى من الساحة');
    expect(normalizeCertificateLabel(signature.label)).toBe('salma-of-court');
    expect(normalizeCertificateLabel('salma.eth')).toBeNull();
    expect(normalizeCertificateLabel('-salma')).toBeNull();
    expect(normalizeCertificateName('Salma\nSecond line')).toBeNull();
    expect(() => certificateDetails({ ...signature, termsVersion: 'outdated' }, fixtureStoryCertificatePolicy)).toThrow(/terms have changed/);
  });

  it('stores the signed document and terms references with a clearly simulated receipt', () => {
    const first = createFixtureStoryCertificate(signature);
    expect(first).toMatchObject({ status: 'simulated', network: 'fixture', fullName: 'salma-of-court.mukaeb-preview.eth',
      documentVersion: 'mukaeb-birth-certificate-1', termsVersion, termsDigest });
    expect(first.documentDigest).toMatch(/^0x[0-9a-f]{64}$/);
    expect(createFixtureStoryCertificate({ ...signature, label: 'salma-of-court' }).documentDigest).toBe(first.documentDigest);
    expect(createFixtureStoryCertificate({ ...signature, displayName: 'Salma' }).documentDigest).not.toBe(first.documentDigest);
  });
});
