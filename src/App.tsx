import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { MainMenu } from './menu/MainMenu';
import { useProfile } from './profiles/useProfile';

const Creator = lazy(() => import('./creator/Creator').then(({ Creator }) => ({ default: Creator })));
const Playground = lazy(() => import('./playground/Playground').then(({ Playground }) => ({ default: Playground })));

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function getScreen() {
  if (window.location.hash === '#/create') return 'create';
  if (window.location.hash === '#/playground') return 'playground';
  return 'menu';
}

export function App() {
  const screen = useSyncExternalStore(subscribe, getScreen);
  const profile = useProfile();
  const [profileWasReady, setProfileWasReady] = useState(profile.ready);
  const waitingForProfile = !profileWasReady && !profile.ready;
  const showMenu = screen === 'menu' || waitingForProfile || (screen === 'playground' && !profile.appearance);

  useEffect(() => { if (profile.ready && !profileWasReady) setProfileWasReady(true); }, [profile.ready, profileWasReady]);

  useEffect(() => {
    document.title = showMenu ? 'Mukaeb World' : screen === 'create' ? 'Character Creator · Mukaeb World' : 'Saltglass Gate · Mukaeb World';
  }, [screen, showMenu]);

  return showMenu ? <MainMenu profile={profile} /> : (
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
      ) : profile.appearance && (
        <Playground appearance={profile.appearance} onBack={() => { window.location.hash = '/'; }} />
      )}
    </Suspense>
  );
}
