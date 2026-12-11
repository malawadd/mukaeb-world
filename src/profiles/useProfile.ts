import { useBrowserProfile } from './browserProfile';
import { useBrowserKeepers } from './browserKeepers';
import { useSpacetimeProfile } from './spacetimeProfile';

export type { Profile } from './types';

const useStoryProfile = !import.meta.env.DEV || import.meta.env.VITE_PROFILE_MODE === 'spacetime'
  ? useSpacetimeProfile
  : useBrowserProfile;

export function useProfile() {
  const profile = useStoryProfile();
  const keepers = useBrowserKeepers();
  return { ...profile, keepers };
}
