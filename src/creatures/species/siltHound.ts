import type { Species } from '../model';
import { siltHoundClips } from './siltHoundMotion';
import { createSiltHoundRig } from './siltHoundRig';

export const siltHound: Species = {
  id: 'silt-hound', label: 'Silt Hound', worldHeight: 5.3, targetY: 1.04,
  createRig: createSiltHoundRig, clips: siltHoundClips,
};
