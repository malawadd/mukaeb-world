import { normalizeCertificateLabel, normalizeCertificateName } from './model';

const registryNumberCount = 10_000;
const registryLabelLimit = 24;

export function newRegistryNumber(previous?: string): string {
  const sample = crypto.getRandomValues(new Uint32Array(1))[0];
  const number = sample % registryNumberCount;
  const next = number === Number(previous) ? (number + 1) % registryNumberCount : number;
  return String(next).padStart(4, '0');
}

function asciiName(name: string): string {
  const label = name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  if (/^[a-z0-9-]+$/.test(label)) return label;

  // Use the URL parser's internationalized-label encoding without looking up the name.
  try {
    return new URL(`https://${label}.invalid`).hostname.split('.')[0].replace(/^xn--/, '').replace(/-{2,}/g, '-');
  } catch {
    return Array.from(label, (letter) => letter.codePointAt(0)?.toString(36)).join('');
  }
}

export function suggestRegistryHandle(displayName: string, registryNumber: string): string {
  const name = normalizeCertificateName(displayName);
  if (!name || !/^\d{4}$/.test(registryNumber)) return '';

  const roomForName = registryLabelLimit - registryNumber.length - 1;
  const stem = asciiName(name).slice(0, roomForName).replace(/-+$/g, '');
  return normalizeCertificateLabel(`${stem || 'mukaeb'}-${registryNumber}`) ?? `mukaeb-${registryNumber}`;
}
