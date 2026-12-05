export const environmentStyles = ['classic', 'sunlit', 'saltglass', 'honey'] as const;
export type EnvironmentStyle = typeof environmentStyles[number];
export type EnvironmentLook = { lighting: EnvironmentStyle; textures: EnvironmentStyle; sky: EnvironmentStyle };

export const environmentTimes = ['live', 'dawn', 'noon', 'sunset', 'night'] as const;
export type EnvironmentTime = typeof environmentTimes[number];
export type EnvironmentAppearance = EnvironmentLook & { time: EnvironmentTime };

export const classicLook: EnvironmentLook = environmentLook('classic');
export const classicAppearance: EnvironmentAppearance = { ...classicLook, time: 'live' };

export function environmentLook(style: EnvironmentStyle): EnvironmentLook {
  return { lighting: style, textures: style, sky: style };
}

export function environmentPreset(look: EnvironmentLook): EnvironmentStyle | 'custom' {
  return look.lighting === look.textures && look.textures === look.sky ? look.sky : 'custom';
}

export function environmentKey({ lighting, textures, sky, time }: EnvironmentAppearance) {
  return `${lighting}:${textures}:${sky}:${time}`;
}

export function readEnvironmentLook(value: unknown): EnvironmentLook {
  if (value === null || typeof value !== 'object') return classicLook;
  const saved = value as Record<string, unknown>;
  const style = (key: keyof EnvironmentLook) => environmentStyles.find((id) => id === saved[key]) ?? 'classic';
  return { lighting: style('lighting'), textures: style('textures'), sky: style('sky') };
}
