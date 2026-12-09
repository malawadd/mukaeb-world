import { lazy, Suspense, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import type { RoamView } from '../free-roam/sceneTypes';
import { createStoryBasinVisit } from '../free-roam/storyBasinVisit';

const FreeRoam = lazy(() => import('../free-roam/FreeRoam').then(({ FreeRoam }) => ({ default: FreeRoam })));
const StoryMarket = lazy(() => import('./StoryMarket').then(({ StoryMarket }) => ({ default: StoryMarket })));

type Props = {
  appearance: MukaebAppearance;
  stage: 'tutorial-complete' | 'open-world';
  onFinishTour: () => Promise<void>;
  onBack: () => void;
};

export function StoryWorld({ appearance, stage, onFinishTour, onBack }: Props) {
  const [visit] = useState(createStoryBasinVisit);
  const [marketView, setMarketView] = useState<RoamView | null>(null);
  const touring = stage === 'tutorial-complete';
  const inMarket = touring || marketView !== null;

  return <div data-story-checkpoint={stage}>
    <Suspense fallback={<main className="screen-loading" role="status">Opening {inMarket ? 'Caravan Exchange' : 'Windscar Basin'}…</main>}>
      {inMarket ? <StoryMarket appearance={appearance} mode={touring ? 'tour' : 'revisit'} initialView={marketView ?? undefined}
        onFinishTour={onFinishTour} onReturnToBasin={() => setMarketView(null)} onBack={onBack} />
        : <FreeRoam appearance={appearance} storyVisit={visit} onEnterMarket={setMarketView} onBack={onBack} />}
    </Suspense>
  </div>;
}
