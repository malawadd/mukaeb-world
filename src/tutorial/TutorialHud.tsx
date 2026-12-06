import type { PointerEvent, ReactNode } from 'react';
import { getSpell, MAX_FOCUS, SPELLS } from '../free-roam/sim/spells/catalog';
import type { TutorialControls, HeldAction } from './controls';
import type { TutorialView } from './render/camera';
import { canSelectTutorialSpell, tutorialObjective, tutorialPrompt, type TutorialState } from './sim';
import styles from './tutorial.module.css';

export function TutorialViews({ view, chooseView }: { view: TutorialView; chooseView: (view: TutorialView) => void }) {
  return <div className={styles.views} role="group" aria-label="Courtyard view">
    <button type="button" aria-pressed={view === 'perspective'} onClick={() => chooseView('perspective')}>3D</button>
    <button type="button" aria-pressed={view === 'overhead'} onClick={() => chooseView('overhead')}>2.5D</button>
  </div>;
}

function Pips({ value, max, name, kind }: { value: number; max: number; name: string; kind: 'health' | 'focus' }) {
  return <div className={styles.meter} aria-label={`${name} ${value} out of ${max}`} role="meter"
    aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
    <span>{name}</span>
    <span className={styles[kind]} aria-hidden="true">
      {Array.from({ length: max }, (_, index) => <i key={index} data-filled={index < value} />)}
    </span>
    <strong aria-hidden="true">{value}/{max}</strong>
  </div>;
}

function HoldButton({ controls, action, children, label, className, active }: {
  controls: TutorialControls; action: HeldAction; children: ReactNode; label: string; className?: string; active?: boolean;
}) {
  const release = (event: PointerEvent<HTMLButtonElement>) => controls.release(event.pointerId);
  return <button type="button" className={className} aria-label={label} data-held={active || undefined}
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      controls.hold(event.pointerId, action);
    }} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{children}</button>;
}

export function TutorialHud({ world, controls, view, centerView, touchRun, toggleRun, onInteract, onReplay }: {
  world: TutorialState; controls: TutorialControls; view: TutorialView; centerView: () => void;
  touchRun: boolean; toggleRun: () => void; onInteract: () => void; onReplay: () => void;
}) {
  const objective = tutorialObjective(world);
  const prompt = tutorialPrompt(world);
  const sword = world.lesson === 'sword';
  const stage = world.stage;
  const practising = stage !== 'approach';
  const showSpell = !sword && practising;
  const canAttack = sword && (stage === 'strike' || stage === 'spar' || stage === 'practice');
  const canGuard = sword && (stage === 'guard' || stage === 'spar' || stage === 'practice');
  const canCast = showSpell && stage !== 'focus';
  const selected = getSpell(world.magic.selected);
  return <>
    <aside className={styles.objective} aria-label="Current lesson objective">
      <div className={styles.objectiveHeading}>
        <span className={styles.diamond} aria-hidden="true" />
        <h2>{objective.title}</h2>
        {objective.total > 1 && <span className={styles.count} aria-label={`${objective.current} of ${objective.total}`}>{objective.current}/{objective.total}</span>}
      </div>
      <p>{objective.detail}</p>
      {objective.hint && <p className={styles.hint}>{objective.hint}</p>}
      {world.feedback && <p className={styles.feedback} role="status">{world.feedback}</p>}
    </aside>
    <div className={styles.resources}>
      {(canGuard && practising) && <Pips kind="health" value={world.player.health} max={4} name="Health" />}
      {showSpell && <Pips kind="focus" value={world.magic.focus} max={MAX_FOCUS} name="Focus" />}
    </div>
    <div className={styles.movePad} role="group" aria-label="Touch movement">
      <button type="button" className={styles.run} aria-pressed={touchRun} onClick={toggleRun}>Run</button>
      <HoldButton controls={controls} action="north" className={styles.north} label="Move up">↑</HoldButton>
      <button type="button" className={styles.center} aria-label="Center view" onClick={centerView}>↺</button>
      <HoldButton controls={controls} action="west" className={styles.west} label="Move left">←</HoldButton>
      <HoldButton controls={controls} action="south" className={styles.south} label="Move down">↓</HoldButton>
      <HoldButton controls={controls} action="east" className={styles.east} label="Move right">→</HoldButton>
    </div>
    <div className={styles.desktopControls} aria-label="Movement and camera controls">
      <span><kbd>WASD</kbd> Move <kbd>Shift</kbd> Run</span>
      <span>{view === 'perspective' && 'Drag to orbit · '}Scroll to zoom</span>
      <button type="button" className={styles.quietButton} onClick={centerView}>Center view</button>
    </div>
    <div className={styles.commands}>
      {showSpell && <div className={styles.castPanel}>
        <label className={styles.spellPick}>
          <span className="sr-only">Selected spell</span>
          <select value={world.magic.selected} onChange={(event) => controls.select(event.target.value as typeof selected.id)}>
            {SPELLS.map((spell, index) => <option key={spell.id} value={spell.id}
              disabled={!canSelectTutorialSpell(stage, spell.id)}>
              {index + 1} · {spell.label} · {spell.cost} Focus
            </option>)}
          </select>
        </label>
        {canCast && <div className={styles.castOptions}>
          {stage !== 'practice' && <button type="button" className={`${styles.command} ${styles.aimButton}`}
            aria-label="Aim at target" onClick={() => controls.press('aim')}>Aim</button>}
          <button type="button" className={styles.command} onClick={() => controls.press('cast')}>Cast <kbd>K</kbd></button>
        </div>}
      </div>}
      {(canAttack || canGuard) && <div className={styles.attackGroup} role="group" aria-label="Sword controls">
        {canGuard && <HoldButton controls={controls} action="guard" className={styles.command} label="Hold Guard" active={world.combat.guardSince !== null}>
          Guard <kbd>L</kbd>
        </HoldButton>}
        {canAttack && <button type="button" className={styles.command} onClick={() => controls.press('attack')}>Attack <kbd>J</kbd></button>}
      </div>}
      {prompt && <button type="button" className={styles.interact} onClick={onInteract}>{prompt} <kbd>E</kbd></button>}
      {stage === 'practice' && <button type="button" className={styles.command} onClick={onReplay}>Finish practice</button>}
    </div>
  </>;
}
