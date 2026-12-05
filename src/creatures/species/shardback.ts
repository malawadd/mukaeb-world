import type { Species } from '../model';
import { shardbackClips } from './shardbackMotion';
import { createShardbackRig } from './shardbackRig';

export const shardback: Species = {
  id: 'shardback', label: 'Shardback', worldHeight: 5.8, targetY: 1.18,
  createRig: createShardbackRig, clips: shardbackClips,
};
