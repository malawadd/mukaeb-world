export const skinTones = [
  { id: 'original', name: 'Original', color: '#93817f', dark: false },
  { id: 'warm-light', name: 'Warm light', color: '#e8c5aa', dark: false },
  { id: 'sand', name: 'Sand', color: '#c89b79', dark: false },
  { id: 'copper', name: 'Copper', color: '#a97454', dark: false },
  { id: 'brown', name: 'Brown', color: '#7a513f', dark: true },
  { id: 'deep', name: 'Deep', color: '#51382f', dark: true },
  { id: 'lavender', name: 'Lavender', color: '#b5a1cc', dark: false },
  { id: 'mint', name: 'Mint', color: '#9bc4ae', dark: false },
  { id: 'sky', name: 'Sky', color: '#9dbfd5', dark: false },
] as const;

export const faceStyles = [{ id: 'original', name: 'Original' }, { id: 'cute', name: 'Cute' }, { id: 'serious', name: 'Serious' }] as const;
export const eyeStyles = [{ id: 'oval', name: 'Oval' }, { id: 'round', name: 'Round' }, { id: 'almond', name: 'Almond' }, { id: 'sparkle', name: 'Sparkle' }] as const;
export const markings = [{ id: 'none', name: 'None' }, { id: 'freckles', name: 'Freckles' }, { id: 'scar', name: 'Scar' }] as const;

export type CharacterFeatures = {
  skinToneId: typeof skinTones[number]['id'];
  faceStyleId: typeof faceStyles[number]['id'];
  eyeStyleId: typeof eyeStyles[number]['id'];
  markingId: typeof markings[number]['id'];
};

export const defaultFeatures: CharacterFeatures = { skinToneId: 'original', faceStyleId: 'original', eyeStyleId: 'oval', markingId: 'none' };

export function normalizeFeatures(value: Partial<CharacterFeatures>): CharacterFeatures {
  return {
    skinToneId: skinTones.find(({ id }) => id === value.skinToneId)?.id ?? defaultFeatures.skinToneId,
    faceStyleId: faceStyles.find(({ id }) => id === value.faceStyleId)?.id ?? defaultFeatures.faceStyleId,
    eyeStyleId: eyeStyles.find(({ id }) => id === value.eyeStyleId)?.id ?? defaultFeatures.eyeStyleId,
    markingId: markings.find(({ id }) => id === value.markingId)?.id ?? defaultFeatures.markingId,
  };
}

export const skinTone = (value: CharacterFeatures) => skinTones.find(({ id }) => id === value.skinToneId) ?? skinTones[0];
export const featureKey = (value: CharacterFeatures) => `${value.skinToneId}:${value.faceStyleId}:${value.eyeStyleId}:${value.markingId}`;