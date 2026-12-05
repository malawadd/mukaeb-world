import { SenderError } from 'spacetimedb/server';
import { isAppearance, parseAppearance } from '../../src/character/appearance';

export function appearanceFromJson(value: string) {
  const invalid = 'Invalid version 1 Mukaeb appearance.';
  if (value.length > 1024) throw new SenderError(invalid);
  let appearance: unknown;
  try { appearance = JSON.parse(value); }
  catch { throw new SenderError(invalid); }
  if (!isAppearance(appearance)) throw new SenderError(invalid);
  return JSON.stringify(parseAppearance(appearance));
}
