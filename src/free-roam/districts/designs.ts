import { lowerOasisArrival } from '../sim/springLowerOasisLayout';
import { highDistricts } from './design/highDistricts';
import { marketDistricts } from './design/marketDistricts';
import { waterDistricts } from './design/waterDistricts';
import type { DistrictDesign, DistrictId, DistrictPreview } from './model';

export const districtDesigns = [...marketDistricts, ...waterDistricts, ...highDistricts];
const byId = new Map(districtDesigns.map((design) => [design.id, design]));

export function districtDesign(id: DistrictId): DistrictDesign {
  const found = byId.get(id);
  if (!found) throw new Error(`Missing Windscar district: ${id}`);
  return found;
}

export function districtStart(preview: DistrictPreview): DistrictDesign['start'] {
  if (preview.id === 'spring' && preview.arrival === 'oasis') return { ...lowerOasisArrival, x: lowerOasisArrival.x - .85, yaw: 2.23 };
  return districtDesign(preview.id === 'joined' ? 'court' : preview.id).start;
}
