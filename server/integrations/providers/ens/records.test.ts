import { describe, expect, it } from 'vitest';
import { displayEndpoint, parentName, resolveCapability, sealName } from './records';

describe('ENS contact seals', () => {
  it('accepts a normalized lab namespace and pins names to its two seals', () => {
    expect(parentName('Mukaeb-Lab.eth')).toBe('mukaeb-lab.eth');
    expect(parentName('mukaeb-lab.example.com')).toBeUndefined();
    expect(sealName('mukaeb-lab.eth', 'storm')).toBe('storm-scout.mukaeb-lab.eth');
    expect(sealName('mukaeb-lab.eth', 'supply')).toBe('supply-runner.mukaeb-lab.eth');
  });

  it('only lets the versioned known capabilities select a game role', () => {
    expect(resolveCapability('{"version":1,"capability":"storm-mapper"}')).toBe('storm-mapper');
    expect(resolveCapability('{"version":2,"capability":"storm-mapper"}')).toBeNull();
    expect(resolveCapability('{"version":1,"capability":"run-code"}')).toBeNull();
    expect(resolveCapability('invalid JSON')).toBeNull();
  });

  it('rejects active-script URLs and credentials in display metadata', () => {
    expect(displayEndpoint('javascript:alert(1)')).toBeNull();
    expect(displayEndpoint('https://user:secret@example.com')).toBeNull();
    expect(displayEndpoint('https://example.com/service')).toBe('https://example.com/service');
  });
});
