import type { ReactNode } from 'react';
import type { TrialControls, TrialHold, TrialPress } from './trialControls';
import trial from './elasticTrial.module.css';

function HoldButton({ controls, action, label, children, disabled }: {
  controls: TrialControls; action: TrialHold; label: string; children: ReactNode; disabled: boolean;
}) {
  return <button type="button" className={trial.command} aria-label={label} disabled={disabled}
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      controls.hold(event.pointerId, action);
    }}
    onPointerUp={(event) => controls.release(event.pointerId)}
    onPointerCancel={(event) => controls.release(event.pointerId)}
    onLostPointerCapture={(event) => controls.release(event.pointerId)}
    onKeyDown={(event) => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      controls.hold(`button:${action}`, action);
    }}
    onKeyUp={(event) => {
      if (event.code === 'Space' || event.code === 'Enter') controls.release(`button:${action}`);
    }}
    onBlur={() => controls.release(`button:${action}`)}>{children}</button>;
}

function PressButton({ controls, action, children, disabled }: {
  controls: TrialControls; action: TrialPress; children: ReactNode; disabled: boolean;
}) {
  return <button type="button" className={trial.command} disabled={disabled}
    onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      controls.press(action);
    }}
    onClick={(event) => { if (event.detail === 0) controls.press(action); }}>{children}</button>;
}

export function TrialCommands({ controls, active }: { controls: TrialControls; active: boolean }) {
  return <div className={trial.commands}>
    <div className={trial.dpad} role="group" aria-label="Sparring movement">
      <HoldButton controls={controls} action="forward" label="Move toward Dad" disabled={!active}>↑</HoldButton>
      <HoldButton controls={controls} action="left" label="Step left" disabled={!active}>←</HoldButton>
      <HoldButton controls={controls} action="back" label="Step back" disabled={!active}>↓</HoldButton>
      <HoldButton controls={controls} action="right" label="Step right" disabled={!active}>→</HoldButton>
    </div>
    <div className={trial.actions} role="group" aria-label="Sparring actions">
      <HoldButton controls={controls} action="guard" label="Guard" disabled={!active}>Guard <kbd>L</kbd></HoldButton>
      <PressButton controls={controls} action="dodge" disabled={!active}>Dodge <kbd>Space</kbd></PressButton>
      <PressButton controls={controls} action="attack" disabled={!active}>Attack <kbd>J</kbd></PressButton>
    </div>
  </div>;
}

export function TrialHealth({ name, value, max }: { name: string; value: number; max: number }) {
  return <div className={trial.health}>
    <span>{name}</span>
    <meter min={0} max={max} value={value} aria-label={`${name} health`}>{value} / {max}</meter>
    <span>{value} / {max}</span>
  </div>;
}
