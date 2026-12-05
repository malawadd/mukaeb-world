import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { defaultAppearance } from './character/appearance';
import { MainMenu } from './menu/MainMenu';
import { primeOriginAudio } from './origin/sound/originAudio';
import { useProfile } from './profiles/useProfile';

const Creator = lazy(() => import('./creator/Creator').then(({ Creator }) => ({ default: Creator })));
const Playground = lazy(() => import('./playground/Playground').then(({ Playground }) => ({ default: Playground })));
const FreeRoam = lazy(() => import('./free-roam/FreeRoam').then(({ FreeRoam }) => ({ default: FreeRoam })));
const AnimationPreview = lazy(() => import('./animations-preview/AnimationPreview').then(({ AnimationPreview }) => ({ default: AnimationPreview })));
const CreaturePreview = lazy(() => import('./creatures/preview/CreaturePreview').then(({ CreaturePreview }) => ({ default: CreaturePreview })));
const Origin = lazy(() => import('./origin/Origin').then(({ Origin }) => ({ default: Origin })));
const Childhood = lazy(() => import('./origin/Childhood').then(({ Childhood }) => ({ default: Childhood })));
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
  origin: 'A Light in the Court · Mukaeb World',
  replay: 'A Light in the Court · Mukaeb World',
  originPreview: 'Opening Preview · Mukaeb World',
  childhood: 'Childhood · Mukaeb World',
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
  if (window.location.hash === '#/origin') return 'origin';
  if (window.location.hash === '#/origin/replay') return 'replay';
  if (window.location.hash === '#/childhood') return 'childhood';
  if (import.meta.env.DEV && window.location.hash === '#/origin-preview') return 'originPreview';
  if (labEnabled && window.location.hash === '#/integration-lab') return 'lab';
  return 'menu';
}

export function App() {
  const requestedScreen = useSyncExternalStore(subscribe, getScreen);
  const profile = useProfile();
  const screen = requestedScreen === 'origin' && profile.story === 'childhood' ? 'childhood' : requestedScreen;
  const [profileWasReady, setProfileWasReady] = useState(profile.ready);
  const waitingForProfile = !profileWasReady && !profile.ready;
  const publicPreview = screen === 'animations' || screen === 'creatures' || screen === 'originPreview';
  const worldOpen = profile.story === 'legacy' || profile.story === 'complete';
  const showMenu = screen === 'menu' || (waitingForProfile && !publicPreview)
    || ((screen === 'playground' || screen === 'roam' || screen === 'lab' || screen === 'replay') && !worldOpen)
    || (screen === 'origin' && profile.story !== 'opening')
    || (screen === 'childhood' && profile.story !== 'childhood' && profile.story !== 'complete');
  const menu = () => { window.location.hash = '/'; };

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
            const firstSave = !profile.appearance;
            if (firstSave) primeOriginAudio();
            await profile.save(appearance);
            window.location.hash = firstSave ? '/origin' : '/';
          }}
          onBack={menu}
        />
      ) : screen === 'origin' || screen === 'replay' || screen === 'originPreview' ? (
        <Origin key={screen} appearance={profile.appearance ?? defaultAppearance} preview={screen === 'originPreview'} replay={screen === 'replay'}
          onRetryConnection={profile.error ? profile.retry : undefined} onBack={menu}
          onFinish={async () => {
            if (screen !== 'origin') { menu(); return; }
            await profile.advanceStory('childhood');
            window.location.hash = '/childhood';
          }} />
      ) : screen === 'childhood' && profile.appearance ? (
        <Childhood appearance={profile.appearance} completed={profile.story === 'complete'} onFinish={() => profile.advanceStory('complete')}
          onRetryConnection={profile.error ? profile.retry : undefined} onBack={menu} />
      ) : screen === 'animations' ? (
        <AnimationPreview appearance={profile.appearance ?? defaultAppearance} saved={Boolean(profile.appearance)} />
      ) : screen === 'creatures' ? (
        <CreaturePreview appearance={profile.appearance ?? defaultAppearance} saved={Boolean(profile.appearance)} />
      ) : screen === 'lab' ? (
        profile.appearance && IntegrationLab && <IntegrationLab appearance={profile.appearance} onBack={menu} />
      ) : screen === 'roam' ? (
        profile.appearance && <FreeRoam appearance={profile.appearance} onBack={menu} />
      ) : profile.appearance && (
        <Playground appearance={profile.appearance} onBack={menu} />
      )}
    </Suspense>
  );
}
