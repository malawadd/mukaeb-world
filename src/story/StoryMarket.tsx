import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import { usePlazaScene, type LabView } from '../integration-lab/useLabScene';
import { MarketMovement } from '../market/MarketHud';
import { MarketIcon } from '../market/marketHudIcons';
import { useMarketRoute } from '../market/useMarketRoute';
import type { MarketWaypoint } from '../market/marketWorld';
import { useControls } from '../playground/controls';
import { marketTourStops, marketBasinGate, storyMarketModel, type StoryMarketMode } from './storyMarketModel';
import market from '../market/market.module.css';
import hud from '../market/marketHud.module.css';
import styles from './StoryMarket.module.css';

type StoryMarketProps = {
  appearance: MukaebAppearance;
  mode: StoryMarketMode;
  onFinishTour: () => Promise<unknown>;
  onReturnToBasin: () => void;
  onBack: () => void;
  initialView?: LabView;
};

export function StoryMarket({ appearance, mode, onFinishTour, onReturnToBasin, onBack, initialView }: StoryMarketProps) {
  const activeIndex = useRef(0);
  const [stopIndex, setStopIndex] = useState(0);
  const [reading, setReading] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const pendingSave = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const dialogueHeading = useRef<HTMLHeadingElement>(null);
  const model = useMemo(() => storyMarketModel(mode, () => activeIndex.current), [mode]);
  const scene = usePlazaScene(appearance, model, { initialView });
  const { update, samplePlayer, setDialogue } = scene;
  const showGuide = useCallback((waypoint: MarketWaypoint | null) => update((world) => ({ ...world, waypoint })), [update]);
  const tour = mode === 'tour';
  const stop = marketTourStops[stopIndex];
  const route = useMarketRoute(tour && !reading ? stop : null, samplePlayer, showGuide);
  const vendor = reading ? stop : marketTourStops.find(({ id }) => id === scene.open);
  const line = vendor && (tour ? vendor.introduction : vendor.greeting);
  const nextVendor = marketTourStops[stopIndex + 1];
  const ready = scene.status === 'ready' && !reading;
  const controls = useControls(ready && !saving && !saveError, Boolean(vendor));
  const gateNearby = scene.nearby === marketBasinGate.id;
  const nearbyVendor = marketTourStops.find(({ id }) => id === scene.nearby && (!tour || id === stop.id));
  const interaction = nearbyVendor ? { label: `Talk to ${nearbyVendor.label}`, text: 'Talk', icon: nearbyVendor.id }
    : gateNearby ? { label: marketBasinGate.label, text: marketBasinGate.label, icon: 'back' as const } : undefined;

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { dialogueHeading.current?.focus({ preventScroll: true }); }, [vendor]);
  useEffect(() => { scene.input.current = controls; }, [controls, scene.input]);
  useEffect(() => { setDialogue(scene.open ?? undefined, vendor?.id, line); }, [line, scene.open, setDialogue, vendor]);
  useEffect(() => {
    if (mode === 'revisit' && scene.open === marketBasinGate.id) onReturnToBasin();
  }, [mode, onReturnToBasin, scene.open]);

  function advanceTour() {
    if (!nextVendor) { void saveTour(); return; }
    activeIndex.current = stopIndex + 1;
    setStopIndex(activeIndex.current);
    scene.close();
  }

  async function saveTour() {
    if (pendingSave.current) return;
    pendingSave.current = true;
    controls.clear();
    setSaving(true);
    setSaveError('');
    try { await onFinishTour(); }
    catch (failure) { setSaveError(failure instanceof Error ? failure.message : 'Could not save your story.'); }
    finally { pendingSave.current = false; setSaving(false); }
  }

  const guide = ready && !vendor && (tour
    ? nearbyVendor ? 'You’re here. Talk to the vendor.' : route ? 'Follow the gold marker.' : 'Walk toward the stall.'
    : 'Return through the south gate whenever you’re ready.');

  return <main className={market.market}>
    <section className={`${market.square} ${styles.square}`} aria-label="Caravan Exchange square"
      data-graphics={scene.status} data-market-view={scene.renderView} data-appearance-key={appearanceKey(appearance)}
      data-market-mode={mode}>
      <div className={market.canvas} ref={scene.map} aria-hidden="true" />
      <header className={hud.header}>
        <div className={hud.location}>
          <button type="button" className={hud.iconButton} onClick={onBack} aria-label="Return to save slots" title="Return to save slots">
            <MarketIcon name="back" />
          </button>
          <div><p>{tour ? 'Market tour' : 'Windscar Basin'}</p><h1 tabIndex={-1} ref={heading}>Caravan Exchange</h1></div>
        </div>
        <div className={`${hud.viewSwitch} ${styles.views}`} role="group" aria-label="Market view">
          <button type="button" aria-pressed={scene.view === 'overhead'} onClick={() => scene.switchView('overhead')}>2.5D</button>
          <button type="button" aria-pressed={scene.view === 'perspective'} onClick={() => scene.switchView('perspective')}>3D</button>
        </div>
      </header>
      {guide && <div className={hud.objective} aria-live="polite" data-complete={Boolean(nearbyVendor)}>
        <div className={hud.questGlyph}><MarketIcon name="target" /></div>
        <div><strong>{tour ? stop.label : 'Explore the market'}</strong><small>{guide}</small></div>
      </div>}
      {scene.status === 'loading' && !reading && <div className={market.loading} role="status">Opening the market…</div>}
      {scene.status === 'unavailable' && !reading && <div className={`${market.loading} ${styles.fallback}`}>
        <span role="status">This view could not start.</span>
        <div>
          <button type="button" onClick={scene.retry}>Retry view</button>
          {tour
            ? !vendor && <button type="button" onClick={() => setReading(true)}>Read the tour</button>
            : <button type="button" onClick={onReturnToBasin}>{marketBasinGate.label}</button>}
        </div>
      </div>}
      <MarketMovement controls={controls} interaction={interaction} ready={ready && !vendor && scene.open === null} />
      {vendor && <section className={`${market.panel} ${styles.dialogue}`} role="dialog" aria-labelledby="story-market-vendor" data-station={vendor.id}>
        <header className={market.counterTitle}>
          <span className={market.counterMark}><MarketIcon name={vendor.id} /></span>
          <h2 id="story-market-vendor" ref={dialogueHeading} tabIndex={-1}>{vendor.label}</h2>
        </header>
        <p className={styles.line}>{line}</p>
        {saveError && <p className={market.error} role="alert">{saveError}</p>}
        <button type="button" className={market.primary} disabled={saving} onClick={tour ? advanceTour : scene.close}>
          {saving ? 'Saving…' : saveError ? 'Retry save' : !tour ? 'Goodbye' : nextVendor ? 'Continue tour' : 'Explore Windscar Basin'}
        </button>
      </section>}
    </section>
  </main>;
}
