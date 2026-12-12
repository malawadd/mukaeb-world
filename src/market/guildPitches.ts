export const pitchesPerWard = 6;
export const guildPitchLimit = 65_532;
const baseWards = 4;
const wardNames = ['Glassworks', 'Copper Weighyard', 'Loom Court'];

export function guildWardOf(pitch: number) {
  return Math.ceil(pitch / pitchesPerWard);
}

export function guildWardPitches(ward: number) {
  if (!Number.isInteger(ward) || ward < 1 || ward > guildWardOf(guildPitchLimit)) return [];
  return Array.from({ length: pitchesPerWard }, (_, index) => (ward - 1) * pitchesPerWard + index + 1);
}

export function guildWardName(ward: number) {
  if (ward === 1) return 'Guild Court';
  const name = wardNames[(ward - 2) % wardNames.length];
  const edition = Math.floor((ward - 2) / wardNames.length) + 1;
  return edition === 1 ? name : `${name} ${edition}`;
}

type Address = { pitch: number | null; packed?: boolean };

export function guildOpenWards(shops: readonly Address[]) {
  const open = new Set(Array.from({ length: baseWards }, (_, index) => index + 1));
  const claimed = new Map<number, number>();
  for (const { pitch, packed } of shops) {
    if (pitch === null) continue;
    const ward = guildWardOf(pitch);
    claimed.set(ward, (claimed.get(ward) ?? 0) + 1);
    if (!packed) open.add(ward);
  }
  const vacancies = (ward: number) => pitchesPerWard - (claimed.get(ward) ?? 0);
  let free = Array.from(open).reduce((sum, ward) => sum + vacancies(ward), 0);
  for (let ward = baseWards + 1; free < pitchesPerWard && ward <= guildWardOf(guildPitchLimit); ward++) {
    if (open.has(ward) || !vacancies(ward)) continue;
    open.add(ward);
    free += vacancies(ward);
  }
  return [...open].sort((first, second) => first - second);
}

export function guildWardCount(shops: readonly Address[]) {
  return guildOpenWards(shops).length;
}

export const guildDecor = ['woven', 'pottery', 'lanterns'] as const;
export const guildOutfits = ['apron', 'weaver', 'porter'] as const;
export type GuildAppearance = { decor: typeof guildDecor[number]; outfit: typeof guildOutfits[number] };
export const defaultGuildAppearance: GuildAppearance = { decor: 'woven', outfit: 'apron' };

export function validGuildAppearance(decor: unknown, outfit: unknown) {
  return guildDecor.some((value) => value === decor) && guildOutfits.some((value) => value === outfit);
}
