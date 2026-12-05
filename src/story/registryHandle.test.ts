import { describe, expect, it } from 'vitest';
import { normalizeCertificateLabel } from './model';
import { newRegistryNumber, suggestRegistryHandle } from './registryHandle';

describe('suggested Caravan Court registry handles', () => {
  it('keeps the supplied number while the baby name is edited', () => {
    expect(suggestRegistryHandle(' Sable ', '0042')).toBe('sable-0042');
    expect(suggestRegistryHandle('Sablé  Fern', '0042')).toBe('sable-fern-0042');
    expect(suggestRegistryHandle('Sablé Fern', '0921')).toBe('sable-fern-0921');
    expect(suggestRegistryHandle('', '0042')).toBe('');
    expect(suggestRegistryHandle('Sable Fern', '42')).toBe('');
  });

  it('encodes non-Latin names and fits the registry label limit', () => {
    const arabic = suggestRegistryHandle('سلمى من الساحة', '0321');
    const han = suggestRegistryHandle('安山', '0321');
    expect(arabic).not.toBe(han);
    for (const handle of [arabic, han, suggestRegistryHandle('First Second Third Fourth Fifth Sixth', '0321')]) {
      expect(handle).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*-0321$/);
      expect(handle.length).toBeLessThanOrEqual(24);
      expect(normalizeCertificateLabel(handle)).toBe(handle);
    }
  });

  it('chooses another four-digit number when the registry requests a replacement', () => {
    const first = newRegistryNumber();
    const replacement = newRegistryNumber(first);
    expect(first).toMatch(/^\d{4}$/);
    expect(replacement).toMatch(/^\d{4}$/);
    expect(replacement).not.toBe(first);
  });
});
