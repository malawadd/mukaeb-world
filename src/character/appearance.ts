import { defaultFeatures, eyeStyles, faceStyles, featureKey, markings, normalizeFeatures, skinTone, skinTones, type CharacterFeatures } from './characterFeatures';

export type OutfitId = 'original' | 'traveler';
export type PaletteId = 'original' | 'sage' | 'ochre' | 'indigo';
export type MukaebAppearance = { version: 1; outfitId: OutfitId; paletteId: PaletteId } & CharacterFeatures;
export type CostumeColors = { blue: string; light: string; red: string; cream: string; ink: string; skin: string; blush: string; leather: string; brass: string };

export const defaultAppearance: MukaebAppearance = { version: 1, outfitId: 'original', paletteId: 'original', ...defaultFeatures };

export const outfits = [
  { id: 'original', name: 'Original', description: 'Cream-striped hood and the familiar coat.' },
  { id: 'traveler', name: 'Traveler', description: 'Stitched canvas, leather corners, and a satchel.' },
] as const;

export const palettes = [
  { id: 'original', name: 'Original' }, { id: 'sage', name: 'Sage' }, { id: 'ochre', name: 'Ochre' }, { id: 'indigo', name: 'Indigo' },
] as const;

const variants = {
  sage: { blue: '#647e5d', light: '#a5b695', red: '#eee1be', cream: '#f1e5c9' },
  ochre: { blue: '#bb8743', light: '#d5ad70', red: '#8c4d44', cream: '#f5e4be' },
  indigo: { blue: '#384f70', light: '#718ba4', red: '#e8dac0', cream: '#f4e5c7' },
};

export function costumeColors(appearance: MukaebAppearance): CostumeColors {
  const original = appearance.outfitId === 'traveler'
    ? { blue: '#743e48', light: '#a46b70', red: '#eddfbf', cream: '#f1dfb9' }
    : { blue: '#039bc5', light: '#53c0d8', red: '#b54f61', cream: '#ffe7c4' };
  return {
    ...(appearance.paletteId === 'original' ? original : variants[appearance.paletteId]),
    ink: '#053f50', skin: skinTone(appearance).color, blush: '#f4adb0', leather: '#694932', brass: '#c6a465',
  };
}

export function parseAppearance(value: unknown): MukaebAppearance {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...defaultAppearance };
  const candidate = value as Partial<MukaebAppearance>;
  const outfit = outfits.find(({ id }) => id === candidate.outfitId);
  const palette = palettes.find(({ id }) => id === candidate.paletteId);
  if (candidate.version !== 1 || !outfit || !palette) return { ...defaultAppearance };
  return { version: 1, outfitId: outfit.id, paletteId: palette.id, ...normalizeFeatures(candidate) };
}

const appearanceFields = Object.keys(defaultAppearance);

export function isAppearance(value: unknown): value is MukaebAppearance {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const fields = Reflect.ownKeys(value);
  if (fields.length !== appearanceFields.length || !appearanceFields.every((field) => fields.includes(field))) return false;
  const candidate = value as Partial<MukaebAppearance>;
  return candidate.version === 1
    && outfits.some(({ id }) => id === candidate.outfitId)
    && palettes.some(({ id }) => id === candidate.paletteId)
    && skinTones.some(({ id }) => id === candidate.skinToneId)
    && faceStyles.some(({ id }) => id === candidate.faceStyleId)
    && eyeStyles.some(({ id }) => id === candidate.eyeStyleId)
    && markings.some(({ id }) => id === candidate.markingId);
}

export const costumeKey = (value: MukaebAppearance) => `${value.outfitId}:${value.paletteId}`;
export const appearanceKey = (value: MukaebAppearance) => `${costumeKey(value)}:${featureKey(value)}`;
export const resetCharacterFeatures = (value: MukaebAppearance): MukaebAppearance => ({ ...value, ...defaultFeatures });