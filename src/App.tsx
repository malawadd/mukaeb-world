import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { defaultAppearance } from './character/appearance';
import { MainMenu } from './menu/MainMenu';
import { useProfile } from './profiles/useProfile';

const Creator = lazy(() => import('./creator/Creator').then(({ Creator }) => ({ default: Creator })));
const Playground = lazy(() => import('./playground/Playground').then(({ Playground }) => ({ default: Playground })));
const FreeRoam = lazy(() => import('./free-roam/FreeRoam').then(({ FreeRoam }) => ({ default: FreeRoam })));
const AnimationPreview = lazy(() => import('./animations-preview/AnimationPreview').then(({ AnimationPreview }) => ({ default: AnimationPreview })));
const CreaturePreview = lazy(() => import('./creatures/preview/CreaturePreview').then(({ CreaturePreview }) => ({ default: CreaturePreview })));
const labEnabled = import.meta.env.DEV && import.meta.env.VITE_INTEGRATION_LAB === '1';
const IntegrationLab = labEnabled
  ? lazy(() => import('./integration-lab/IntegrationLab').then(({ IntegrationLab }) => ({ default: IntegrationLab }))) : null;

const titles = {
  menu: 'Mukaeb World',
  create: 'Character Creator · Mukaeb World',
  playground: 'Saltglass Gate · Mukaeb World',
  roam: 'Windscar Basin · Mukaeb World',
  animations: 'Animation Preview · Mukaeb World',
  creatures: 'Creature Animation Preview · Mukaeb World',
  lab: 'Integration Lab · Mukaeb World',
};

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function getScreen() {
  if (window.location.hash === '#/create') return 'create';
  if (window.location.hash === '#/playground') return 'playground';
  if (window.location.hash === '#/free-roam') return 'roam';
  if (window.location.hash === '#/animations') return 'animations';
  if (window.location.hash === '#/animations/creatures') return 'creatures';
  if (labEnabled && window.location.hash === '#/integration-lab') return 'lab';
  return 'menu';
}

export function App() {
  const screen = useSyncExternalStore(subscribe, getScreen);
  const profile = useProfile();
  const [profileWasReady, setProfileWasReady] = useState(profile.ready);
  const waitingForProfile = !profileWasReady && !profile.ready;
  const showMenu = screen === 'menu' || (waitingForProfile && screen !== 'animations' && screen !== 'creatures')
    || ((screen === 'playground' || screen === 'roam' || screen === 'lab') && !profile.appearance);

  useEffect(() => { if (profile.ready && !profileWasReady) setProfileWasReady(true); }, [profile.ready, profileWasReady]);

  useEffect(() => {
    document.title = titles[showMenu ? 'menu' : screen];
  }, [screen, showMenu]);

  return showMenu ? <MainMenu profile={profile} labEnabled={labEnabled} /> : (
    <Suspense fallback={<main className="screen-loading" role="status">Loading Mukaeb World…</main>}>
      {screen === 'create' ? (
        <Creator
          saved={profile.appearance}
          connectionError={profile.error}
          onRetryConnection={profile.retry}
          onSave={async (appearance) => {
            await profile.save(appearance);
            window.location.hash = '/';
          }}
          onBack={() => { window.location.hash = '/'; }}
        />
      ) : screen === 'animations' ? (
        <AnimationPreview appearance={profile.appearance ?? defaultAppearance} saved={Boolean(profile.appearance)} />
      ) : screen === 'creatures' ? (
        <CreaturePreview appearance={profile.appearance ?? defaultAppearance} saved={Boolean(profile.appearance)} />
      ) : screen === 'lab' ? (
        profile.appearance && IntegrationLab && <IntegrationLab appearance={profile.appearance} onBack={() => { window.location.hash = '/'; }} />
      ) : screen === 'roam' ? (
        profile.appearance && <FreeRoam appearance={profile.appearance} onBack={() => { window.location.hash = '/'; }} />
      ) : profile.appearance && (
        <Playground appearance={profile.appearance} onBack={() => { window.location.hash = '/'; }} />
      )}
    </Suspense>
  );
}
