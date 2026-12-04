import { normalize, packetToBytes } from 'viem/ens';
import { toHex } from 'viem';

export const seals = {
  storm: { label: 'storm-scout', capability: 'storm-mapper' },
  supply: { label: 'supply-runner', capability: 'supply-runner' },
} as const;

export type Seal = keyof typeof seals;

export function parentName(value = process.env.ENS_LAB_PARENT): string | undefined {
  if (!value || value.length > 180 || !value.toLowerCase().endsWith('.eth')) return undefined;
  try { return normalize(value); } catch { return undefined; }
}

export function sealName(parent: string, seal: Seal) {
  return normalize(`${seals[seal].label}.${parent}`);
}

export function resolverName(name: string) {
  return toHex(packetToBytes(name));
}

export function resolveCapability(context: string | null): string | null {
  if (!context || context.length > 2048) return null;
  try {
    const data: unknown = JSON.parse(context);
    if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1 || !('capability' in data)) return null;
    return data.capability === seals.storm.capability || data.capability === seals.supply.capability ? data.capability : null;
  } catch { return null; }
}

export function displayEndpoint(value: string | null): string | null {
  if (!value || value.length > 300) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:', 'ipfs:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
