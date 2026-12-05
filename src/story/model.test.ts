import { describe, expect, it } from 'vitest';
import { advanceSlotCheckpoint, certificateDetails, checkpointAfterCertificate, createFixtureStoryCertificate,
  fixtureStoryCertificatePolicy, isStoryCheckpoint, normalizeCertificateLabel, normalizeCertificateName, storyManifest } from './model';

const { termsVersion, termsDigest } = fixtureStoryCertificatePolicy;
const signature = { displayName: ' سلمى  من الساحة ', label: ' Salma-of-Court ', termsVersion, termsDigest };

describe('the opening story contract', () => {
  it('uses stable stage IDs and leaves the certificate transition to signing', () => {
    expect(storyManifest.version).toBe(1);
    expect(storyManifest.steps.map(({ id }) => id)).toEqual(['creation', 'opening', 'birth-certificate', 'years-later', 'prologue-ready']);
    expect(isStoryCheckpoint('creation')).toBe(false);
    expect(advanceSlotCheckpoint('opening', 'birth-certificate')).toBe('birth-certificate');
    expect(() => advanceSlotCheckpoint('birth-certificate', 'years-later')).toThrow(/checkpoint/);
    expect(checkpointAfterCertificate('birth-certificate')).toBe('years-later');
    expect(checkpointAfterCertificate('childhood')).toBe('childhood');
    expect(advanceSlotCheckpoint('years-later', 'prologue-ready')).toBe('prologue-ready');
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
