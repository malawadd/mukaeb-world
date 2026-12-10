import type { StudioKit, Study } from '../types';
import { dust } from './dust';
import { palm, reeds } from './flora';
import { crystals, ice, rocks } from './minerals';
import { weather } from './weather';

export function makeNature(id: string, kit: StudioKit): Study {
  switch (id) {
    case 'clouds': return weather(kit, false);
    case 'storm': return weather(kit, true);
    case 'sandstorm': return dust(kit);
    case 'rocks': return rocks(kit);
    case 'crystals': return crystals(kit);
    case 'palm': return palm(kit);
    case 'reeds': return reeds(kit);
    case 'ice': return ice(kit);
    default: throw new Error('Unknown nature study ' + id);
  }
}
