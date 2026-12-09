import { buildCaravanTerrace } from './caravanTerrace';
import { arrivalArch, arrivalParapets } from './stonework/arrival';
import { joinArchitecture } from './stonework/domestic';
import { westGallery } from './stonework/gallery';
import type { Architecture, GroundHeight } from './stonework/masonry';
import { buildLivingArchitecture } from './livingArchitecture';

export function buildWestSpringArchitecture(groundHeight: GroundHeight): Architecture {
  return joinArchitecture([arrivalArch(groundHeight), arrivalParapets(groundHeight), westGallery(groundHeight),
    buildLivingArchitecture(groundHeight), buildCaravanTerrace(groundHeight)]);
}
