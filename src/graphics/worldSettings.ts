export type WorldSettings = {
  scale: 'auto' | '75' | '100' | '125' | '150' | '200';
  antialias: boolean;
  materials: boolean;
  shadows: 'off' | 'low' | 'medium' | 'high';
  filter: 'default' | 'hard' | 'pcf' | 'pcf-high';
  contact: boolean;
  shade2d: boolean;
  grade: boolean;
  fps: boolean;
};

export type Overrides = Partial<WorldSettings>;

export function worldDefaults(enhanced: boolean): WorldSettings {
  return {
    scale: 'auto', antialias: enhanced, materials: enhanced,
    shadows: enhanced ? 'medium' : 'off', filter: 'default',
    contact: enhanced, grade: enhanced, shade2d: enhanced, fps: false,
  };
}

const choices = {
  scale: ['auto', '75', '100', '125', '150', '200'],
  shadows: ['off', 'low', 'medium', 'high'],
  filter: ['default', 'hard', 'pcf', 'pcf-high'],
} as const;

export function validOverrides(value: unknown): Overrides {
  if (!value || typeof value !== 'object') return {};
  const defaults = worldDefaults(true);
  return Object.fromEntries(Object.entries(value).filter(([key, entry]) => {
    if (Object.hasOwn(choices, key)) return (choices[key as keyof typeof choices] as readonly unknown[]).includes(entry);
    return typeof entry === 'boolean' && typeof defaults[key as keyof WorldSettings] === 'boolean';
  }));
}

// Manual scales are relative to the HUD's CSS size, even on a standard-density display.
export function renderScale(scale: WorldSettings['scale'], enhanced: boolean, pixelRatio: number) {
  return scale === 'auto' ? Math.min(enhanced ? 1.5 : 1, pixelRatio || 1) : Number(scale) / 100;
}

export function sunSettings(settings: WorldSettings, market: boolean) {
  const shadowQuality = settings.shadows === 'off' ? 'medium' : settings.shadows;
  const shadowFilter = settings.filter === 'default' ? (market ? 'pcf' : 'pcf-high') : settings.filter;
  return { shadowQuality, shadowFilter, castShadow: settings.shadows !== 'off' } as const;
}
