import type { StudioKit, Study } from '../types';
import { Studio } from './studio';
import { brazier, campfire } from './hearth';
import { fountain } from './fountain';
import { lava } from './lava';
import { spring } from './spring';
import { waterfall } from './waterfall';

const elements = { campfire, brazier, lava, spring, waterfall, fountain };

export function makeElement(id: string, kit: StudioKit): Study {
  const studio = new Studio(kit);
  const build = elements[id as keyof typeof elements];
  if (!build) throw new Error(`Unknown element study: ${id}`);
  build(studio);
  return studio.finish();
}
