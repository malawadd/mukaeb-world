import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { appearanceKey, defaultAppearance } from './character/appearance';
import { districtRoute } from './free-roam/districts/model';
import { MainMenu } from './menu/MainMenu';
import { keeperRoute } from './dungeons/catalog';
import { primeOriginAudio } from './origin/sound/originAudio';
import { useProfile } from './profiles/useProfile';
import { storyRoute } from './story/routes';
import { liveSealPreview } from './story/runtime';
import { tutorialPreviewEnabled, tutorialPreviewRoutes } from './tutorial/previewRoutes';

const Creator = lazy(() => import('./creator/Creator').then(({ Creator }) => ({ default: Creator })));
const Playground = lazy(() => import('./playground/Playground').then(({ Playground }) => ({ default: Playground })));
const FreeRoam = lazy(() => import('./free-roam/FreeRoam').then(({ FreeRoam }) => ({ default: FreeRoam })));
const WestSpring = lazy(() => import('./west-spring/WestSpring').then(({ WestSpring }) => ({ default: WestSpring })));
const DistrictScreen = import.meta.env.DEV
  ? lazy(() => import('./free-roam/districts/DistrictScreen').then(({ DistrictScreen }) => ({ default: DistrictScreen }))) : null;
const AnimationPreview = lazy(() => import('./animations-preview/AnimationPreview').then(({ AnimationPreview }) => ({ default: AnimationPreview })));
const Workshop = lazy(() => import('./workshop/Workshop'));
const ComboStudio = lazy(() => import('./combat-motion/combos/ComboStudio'));
const Keepers = lazy(() => import('./dungeons/Keepers'));
const CreaturePreview = lazy(() => import('./creatures/preview/CreaturePreview').then(({ CreaturePreview }) => ({ default: CreaturePreview })));
const VfxPreview = lazy(() => import('./vfx/VfxPreview').then(({ VfxPreview }) => ({ default: VfxPreview })));
const CombatMotionPreview = lazy(() => import('./combat-motion/CombatMotionPreview').then(({ CombatMotionPreview }) => ({ default: CombatMotionPreview })));
const Origin = lazy(() => import('./origin/Origin').then(({ Origin }) => ({ default: Origin })));
const Childhood = lazy(() => import('./origin/Childhood').then(({ Childhood }) => ({ default: Childhood })));
const StoryMode = lazy(() => import('./story/StoryMode').then(({ StoryMode }) => ({ default: StoryMode })));
const SealPreview = lazy(() => import('./story/SealPreview').then(({ SealPreview }) => ({ default: SealPreview })));
const CourtyardTutorial = lazy(() => import('./tutorial/CourtyardTutorial').then(({ CourtyardTutorial }) => ({ default: CourtyardTutorial })));
const labEnabled = import.meta.env.DEV && import.meta.env.VITE_INTEGRATION_LAB === '1';
const IntegrationLab = labEnabled
  ? lazy(() => import('./integration-lab/IntegrationLab').then(({ IntegrationLab }) => ({ default: IntegrationLab }))) : null;
const CaravanExchange = labEnabled
  ? lazy(() => import('./market/CaravanExchange').then(({ CaravanExchange }) => ({ default: CaravanExchange }))) : null;
const TrailerWorld = import.meta.env.DEV
  ? lazy(() => import('./trailer/TrailerWorld').then(({ TrailerWorld }) => ({ default: TrailerWorld }))) : null;
const TrailerStory = import.meta.env.DEV
  ? lazy(() => import('./trailer/TrailerStory').then(({ TrailerStory }) => ({ default: TrailerStory }))) : null;

const titles = {
  menu: 'Mukaeb World',
  keepers: 'The Seven Keepers · Mukaeb World',
  create: 'Character Creator · Mukaeb World',
  playground: 'Saltglass Gate · Mukaeb World',
  roam: 'Windscar Basin · Mukaeb World',
  westSpring: 'West Spring · Mukaeb World',
  districts: 'Windscar Districts · Mukaeb World',
  animations: 'Animation Preview · Mukaeb World',
  textures: 'Texture Preview · Mukaeb World',
  hands: 'Hand Gear Preview · Mukaeb World',
  creatures: 'Creature Animation Preview · Mukaeb World',
  vfx: 'VFX Preview · Mukaeb World',
  combatMotion: 'Combat Motion · Mukaeb World',
  combos: 'Combo Studio · Mukaeb World',
  lab: 'Integration Lab · Mukaeb World',
  market: 'Caravan Exchange · Mukaeb World',
  origin: 'A Light in the Court · Mukaeb World',
  replay: 'A Light in the Court · Mukaeb World',
  originPreview: 'Opening Preview · Mukaeb World',
  childhood: 'Childhood · Mukaeb World',
  story: 'Story Mode · Mukaeb World',
  sealPreview: 'Seal Interaction Preview · Mukaeb World',
  swordTutorial: 'Sword Tutorial · Mukaeb World',
  magicTutorial: 'Magic Tutorial · Mukaeb World',
  trailer: 'Trailer Stage · Mukaeb World',
};

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

const currentHash = () => window.location.hash;

function getScreen(hash: string) {
  if (storyRoute(hash)) return 'story';
  if (hash === '#/west-spring') return 'westSpring';
  if (keeperRoute(hash)) return 'keepers';
  if (hash === '#/training') return 'animations';
  if (hash === '#/training/textures') return 'textures';
  if (hash === '#/training/hands') return 'hands';
  if (hash === '#/training/creatures') return 'creatures';
  if (hash === '#/training/vfx') return 'vfx';
  if (hash === '#/training/combat') return 'combatMotion';
  if (hash === '#/training/combos') return 'combos';
  if (!import.meta.env.DEV) return 'menu';
  if (['#/trailer/origin', '#/trailer/sword', '#/trailer/magic', '#/trailer/world'].includes(hash)) return 'trailer';
  if (hash === '#/create') return 'create';
  if (hash === '#/playground') return 'playground';
  if (hash === '#/free-roam') return 'roam';
  if (districtRoute(hash)) return 'districts';
  if (hash === '#/animations') return 'animations';
  if (hash === '#/animations/textures') return 'textures';
  if (hash === '#/animations/hands') return 'hands';
  if (hash === '#/animations/creatures') return 'creatures';
  if (hash === '#/animations/vfx') return 'vfx';
  if (hash === '#/animations/combat') return 'combatMotion';
  if (hash === '#/animations/combos') return 'combos';
  if (hash === '#/origin') return 'origin';
  if (hash === '#/origin/replay') return 'replay';
  if (hash === '#/childhood') return 'childhood';
  if (hash === '#/origin-preview') return 'originPreview';
  if (hash === '#/seal-preview') return 'sealPreview';
  if (tutorialPreviewEnabled && hash === tutorialPreviewRoutes.sword) return 'swordTutorial';
  if (tutorialPreviewEnabled && hash === tutorialPreviewRoutes.magic) return 'magicTutorial';
  if (labEnabled && hash === '#/integration-lab') return 'lab';
  if (labEnabled && hash === '#/market') return 'market';
  return 'menu';
}

export function App() {
  const hash = useSyncExternalStore(subscribe, currentHash);
  const requestedScreen = getScreen(hash);
  const profile = useProfile();
  const screen = requestedScreen === 'origin' && profile.story === 'childhood' ? 'childhood' : requestedScreen;
  const [profileWasReady, setProfileWasReady] = useState(profile.ready);
  const waitingForProfile = !profileWasReady && !profile.ready;
  const tutorialPreview = screen === 'swordTutorial' || screen === 'magicTutorial';
  const publicPreview = tutorialPreview || screen === 'keepers' || screen === 'animations' || screen === 'creatures' || screen === 'vfx'
    || screen === 'combatMotion' || screen === 'combos' || screen === 'originPreview' || screen === 'sealPreview' || screen === 'trailer'
    || screen === 'districts' || screen === 'westSpring' || screen === 'textures' || screen === 'hands';
  const sealCharacter = profile.sealPreview?.characters[0];
  const devAppearance = profile.appearance ?? profile.storySlots[0]?.appearance ?? sealCharacter?.appearance;
  const sandboxAppearance = devAppearance ?? defaultAppearance;
  const tutorialCharacter = profile.storySlots.find((slot) => slot.certificate?.displayName) ?? sealCharacter;
  const sandbox = screen === 'playground' || screen === 'roam' || screen === 'lab' || screen === 'replay';
  const sandboxOpen = liveSealPreview || profile.story === 'legacy' || profile.story === 'complete' || profile.storySlots.length > 0;
  const showMenu = screen === 'menu' || (waitingForProfile && !publicPreview && screen !== 'story' && screen !== 'market' && !(liveSealPreview && sandbox))
    || (sandbox && !sandboxOpen)
    || (screen === 'origin' && profile.story !== 'opening')
    || (screen === 'childhood' && profile.story !== 'childhood' && profile.story !== 'complete');
  const menu = () => { window.location.hash = '/'; };

  useEffect(() => { if (profile.ready && !profileWasReady) setProfileWasReady(true); }, [profile.ready, profileWasReady]);

  useEffect(() => {
    document.title = titles[showMenu ? 'menu' : screen];
  }, [screen, showMenu]);

  if (screen === 'market' && waitingForProfile && !profile.error) {
    return <main className="screen-loading" role="status">Opening Caravan Exchange…</main>;
  }
  return showMenu ? <MainMenu profile={profile} labEnabled={labEnabled} /> : (
    <Suspense fallback={<main className="screen-loading" role="status">Loading Mukaeb World…</main>}>
      {screen === 'keepers' ? (
        <Keepers key={hash} route={keeperRoute(hash)!} appearance={sandboxAppearance} profile={profile.keepers} />
      ) : screen === 'story' ? (
        <StoryMode route={storyRoute(hash)!} profile={profile} onMenu={menu} />
      ) : import.meta.env.DEV && screen === 'trailer' ? (
        hash === '#/trailer/world' ? TrailerWorld && <TrailerWorld /> : TrailerStory && <TrailerStory key={hash} route={hash} />
      ) : screen === 'sealPreview' ? (
        <SealPreview profile={profile} onBack={menu} />
      ) : tutorialPreview ? (
        <CourtyardTutorial key={screen} appearance={tutorialCharacter?.appearance ?? sandboxAppearance}
          displayName={tutorialCharacter?.certificate?.displayName} lesson={screen === 'swordTutorial' ? 'sword' : 'magic'} onBack={menu} />
      ) : screen === 'create' ? (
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
        <Origin key={screen} appearance={(screen === 'origin' ? profile.appearance : devAppearance) ?? defaultAppearance} preview={screen === 'originPreview'} replay={screen === 'replay'}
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
        <AnimationPreview appearance={devAppearance ?? defaultAppearance} saved={Boolean(devAppearance)} />
      ) : screen === 'textures' || screen === 'hands' ? (
        <Workshop key={screen} mode={screen} appearance={sandboxAppearance} saved={Boolean(devAppearance)} />
      ) : screen === 'creatures' ? (
        <CreaturePreview appearance={devAppearance ?? defaultAppearance} saved={Boolean(devAppearance)} />
      ) : screen === 'vfx' ? (
        <VfxPreview appearance={sandboxAppearance} saved={Boolean(devAppearance)} />
      ) : screen === 'combatMotion' ? (
        <CombatMotionPreview appearance={sandboxAppearance} saved={Boolean(devAppearance)} />
      ) : screen === 'combos' ? (
        <ComboStudio appearance={sandboxAppearance} />
      ) : screen === 'lab' ? (
        IntegrationLab && <IntegrationLab appearance={sandboxAppearance} onBack={menu} />
      ) : screen === 'market' ? (
        CaravanExchange && <CaravanExchange appearance={sandboxAppearance} onBack={menu} />
      ) : screen === 'roam' ? (
        <FreeRoam appearance={sandboxAppearance} onBack={menu} />
      ) : screen === 'westSpring' ? (
        <WestSpring key={appearanceKey(sandboxAppearance)} appearance={sandboxAppearance} onBack={menu} />
      ) : screen === 'districts' && DistrictScreen ? (
        <DistrictScreen key={hash} id={districtRoute(hash)!} appearance={sandboxAppearance} onBack={menu} />
      ) : (
        <Playground appearance={sandboxAppearance} onBack={menu} />
      )}
    </Suspense>
  );
}
