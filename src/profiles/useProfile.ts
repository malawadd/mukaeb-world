import { useBrowserProfile } from './browserProfile';
import { useSpacetimeProfile } from './spacetimeProfile';

export type { Profile } from './types';

export const useProfile = !import.meta.env.DEV || import.meta.env.VITE_PROFILE_MODE === 'spacetime'
  ? useSpacetimeProfile
  : useBrowserProfile;
