import type { ButtonHTMLAttributes, PointerEvent, Ref } from 'react';
import type { HoldAction, RoamControls } from './input';
import type { RoamView } from './sceneTypes';
import { BASIN_LANDMARKS } from './sim/layout';
import { districtNames } from './districts/model';
import { hasMarketGate, marketGate } from './sim/marketGate';
import { spineAtlas } from './sim/spineAtlas';
import { supportBelow } from './sim/spineSurfaces';
import type { RoamSnapshot } from './sim/types';
import { SpellPalette } from './SpellPalette';
import styles from './roam.module.css';

const directions = [
  { action: 'up', label: 'Move up', symbol: '▲' },
  { action: 'left', label: 'Move left', symbol: '◀' },
  { action: 'down', label: 'Move down', symbol: '▼' },
  { action: 'right', label: 'Move right', symbol: '▶' },
] as const;

export function RoamHeader({ view, chooseView, disabled, onBack, heading, story }: {
  view: RoamView; chooseView: (view: RoamView) => void; disabled: boolean; onBack: () => void; heading?: Ref<HTMLHeadingElement>; story?: boolean;
}) {
  return <header className={styles.header}>
    <button type="button" className={styles.button} onClick={onBack}>{story ? 'Return to save slots' : 'Title menu'}</button>
    <h1 tabIndex={-1} ref={heading}>Windscar Basin</h1>
    <div className={styles.views} role="group" aria-label="Free Roam view">
      <button type="button" aria-pressed={view === 'overhead'} disabled={disabled} onClick={() => chooseView('overhead')}>2.5D</button>
      <button type="button" aria-pressed={view === 'perspective'} disabled={disabled} onClick={() => chooseView('perspective')}>3D <small>Beta</small></button>
    </div>
  </header>;
}

function holdHandlers(controls: RoamControls, action: HoldAction): ButtonHTMLAttributes<HTMLButtonElement> {
  const release = (event: PointerEvent<HTMLButtonElement>) => controls.release(event.pointerId);
  return {
    onPointerDown(event) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      controls.hold(event.pointerId, action);
    },
    onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release,
    onKeyDown(event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      controls.hold(`button-${action}`, action);
    },
    onKeyUp(event) {
      if (event.key === 'Enter' || event.key === ' ') controls.release(`button-${action}`);
    },
    onBlur: () => controls.release(`button-${action}`),
  };
}

const travelNames = { foot: 'On foot', horse: 'Horseback', driver: 'Driving cart', passenger: 'Cart passenger', flight: 'In flight' };
const neighborhoodNames = [...BASIN_LANDMARKS, ...spineAtlas.filter(({ id }) => id === 'northwatch' || id === 'spring'),
  { id: 'ridge-high-roost', name: 'Ridge High Perch', x: 140, z: -148 }];
const storyNeighborhoods = [...neighborhoodNames, marketGate];

function landmarkLabel(world: RoamSnapshot) {
  const { player, zone } = world;
  if (zone === 'cistern') return 'Amber Cistern';
  const district = world.district?.scenario.id;
  if (district && district !== 'joined') return districtNames[district];
  let bestDistance = 30;
  let location = 'Open basin';
  for (const landmark of hasMarketGate(world) ? storyNeighborhoods : neighborhoodNames) {
    const distance = Math.hypot(landmark.x - player.x, landmark.z - player.z);
    if (distance >= bestDistance) continue;
    bestDistance = distance;
    location = landmark.name;
  }
  return location;
}

export function RoamLocation({ snapshot }: { snapshot: RoamSnapshot }) {
  const { player, zone } = snapshot;
  const { phase } = snapshot.life.day;
  const supported = player.ride === 'foot' && supportBelow(zone, player.x, player.z, player.y + .06).id;
  return (
    <div className={styles.location}>
      <span className={styles.pin} aria-hidden="true" />
      <div>
        <strong>{landmarkLabel(snapshot)}</strong>
        <small>
          {travelNames[player.ride]}
          {(player.ride === 'flight' || supported) && <> · Elevation {Math.round(player.y)}</>}
          {(zone === 'cistern' || snapshot.frontier.engaged || player.health < 4) && <> · Health {player.health}</>}
        </small>
        <small className={styles.phase}>{phase}</small>
      </div>
    </div>
  );
}

export function RoamControlsHud({ snapshot, controls, reset }: {
  snapshot: RoamSnapshot; controls: RoamControls; reset: () => void;
}) {
  const { player, zone, dialogue, notice, prompt } = snapshot;
  const flying = player.ride === 'flight';
  const onFoot = player.ride === 'foot';
  const action = dialogue ? 'Close conversation' : prompt?.label ?? 'Interact';
  return (
    <>
      {!!dialogue && (
        <div className={styles.dialogue} aria-live="polite">
          <strong>{dialogue.speaker}</strong>
          <p>{dialogue.text}</p>
        </div>
      )}
      {notice && !dialogue && <p className={styles.notice} role="status">{notice}</p>}
      <div className={styles.bottom}>
        <div className={styles.travelControls}>
          <div className={styles.dpad} role="group" aria-label="Movement controls">
            {directions.map(({ action: direction, label, symbol }) => (
              <button type="button" key={direction} aria-label={label} className={styles[direction]}
                disabled={!!dialogue} {...holdHandlers(controls, direction)}>{symbol}</button>
            ))}
          </div>
          <details className={styles.guide}>
            <summary>Controls &amp; landmarks</summary>
            <div className={styles.guideContent}>
              <p>The horses and carts are by the settlement. Head northeast through Canyon Crossing for Amber Cistern. The switchbacks beyond the entrance lead up Windscar Ridge.</p>
              {snapshot.marketGate && <p>Follow the teal gate just south of Caravan Court to visit Caravan Exchange on foot.</p>}
              <dl>
                <div><dt>Move</dt><dd>WASD / arrow keys</dd></div>
                <div><dt>Run or gallop</dt><dd>Shift</dd></div>
                <div><dt>Interact</dt><dd>E</dd></div>
                <div><dt>Launch</dt><dd>F</dd></div>
                <div><dt>Ascend / descend</dt><dd>Space / C</dd></div>
                <div><dt>Swing sword</dt><dd>J</dd></div>
                <div><dt>Choose / cast a spell</dt><dd>1–6 / K</dd></div>
                <div><dt>Orbit / pitch</dt><dd>Drag or Q / R, PgUp / PgDn</dd></div>
                <div><dt>Zoom / center</dt><dd>Wheel or pinch / Home</dd></div>
              </dl>
              <button type="button" className={styles.button} onClick={reset}>Reset basin</button>
            </div>
          </details>
        </div>
        <div className={styles.actions} aria-label="Actions">
          {snapshot.life.delivery.helpOwner === 'player' && <p className={styles.carryNotice}>Take the crate to the shuttle rack.</p>}
          {!dialogue && flying && (
            <div className={styles.actionRow}>
              <button type="button" className={styles.button} {...holdHandlers(controls, 'ascend')}>Ascend <kbd aria-hidden="true">Space</kbd></button>
              <button type="button" className={styles.button} {...holdHandlers(controls, 'descend')}>Descend <kbd aria-hidden="true">C</kbd></button>
            </div>
          )}
          {!dialogue && !flying && player.ride !== 'passenger' && (
            <div className={styles.actionRow}>
              {player.ride !== 'driver' && <button type="button" className={`${styles.button} ${styles.mobileRun}`} {...holdHandlers(controls, 'run')}>
                {onFoot ? 'Run' : 'Gallop'}
              </button>}
              {onFoot && zone === 'basin' && <button type="button" className={styles.button} onClick={() => controls.tap('launch')}>Fly <kbd aria-hidden="true">F</kbd></button>}
              {onFoot && (zone === 'cistern' || snapshot.frontier.engaged) && <button type="button" className={styles.button} onClick={() => controls.tap('attack')}>Swing sword <kbd aria-hidden="true">J</kbd></button>}
              {onFoot && (zone === 'cistern' || snapshot.frontier.engaged) && <button type="button" className={styles.button}
                onClick={() => controls.tap('hand')}>Hand gear <kbd aria-hidden="true">L</kbd></button>}
            </div>
          )}
          {!dialogue && onFoot && snapshot.life.delivery.helpOwner !== 'player' && <SpellPalette snapshot={snapshot} controls={controls} />}
          <button type="button" className={styles.primary} disabled={!dialogue && !prompt} onClick={() => controls.tap('interact')}>
            {action} <kbd aria-hidden="true">E</kbd>
          </button>
        </div>
      </div>
    </>
  );
}
