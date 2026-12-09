import { useMemo, useRef, useState } from 'react';
import styles from '../animations-preview/preview.module.css';
import type { MukaebAppearance } from '../character/appearance';
import type { View } from '../creatures/preview/stage';
import { CombatStage } from './CombatStage';
import { TrialCommands, TrialHealth } from './TrialHud';
import { liveTrialStage, trialNotice } from './trialPresentation';
import { TRIAL_HEALTH } from './trialSim';
import { useElasticTrial } from './useElasticTrial';
import trial from './elasticTrial.module.css';

export function ElasticTrial({ appearance, view, reduced }: { appearance: MukaebAppearance; view: View; reduced: boolean }) {
  const target = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [effects, setEffects] = useState(true);
  const [sound, setSound] = useState(true);
  const [impactPause, setImpactPause] = useState(!reduced);
  const { world, controls, audio, started, playing, active, start, togglePause } = useElasticTrial(ready, view, sound, impactPause);
  const frame = useMemo(() => liveTrialStage(world, effects, reduced), [world, effects, reduced]);
  const notice = !started ? { text: 'Start sparring when you’re ready.', tone: '' } : world.outcome === 'active' && !playing
    ? { text: 'Paused', tone: '' } : trialNotice(world);
  const gap = Math.hypot(world.player.x - world.dad.x, world.player.z - world.dad.z);
  const outcome = world.event?.kind === 'evade' ? undefined : world.event?.kind;
  const toggle = () => { togglePause(); target.current?.focus({ preventScroll: true }); };

  return <div className={`${styles.workspace} ${trial.trialRoot}`} tabIndex={-1} ref={target}>
    <div className={styles.monitor} data-elastic-trial data-tick={world.tick} data-player-action={world.player.action?.id}
      data-dad-action={world.dad.action?.id} data-event={world.event?.kind} data-round={world.outcome} data-impact-pause={world.hitstop}>
      <div className={trial.scoreboard}>
        <TrialHealth name="Mukaeb" value={world.player.health} max={TRIAL_HEALTH.player} />
        <TrialHealth name="Dad" value={world.dad.health} max={TRIAL_HEALTH.dad} />
      </div>
      <div className={trial.stageWrap}>
        <CombatStage appearance={appearance} view={view} frame={frame} label="Elastic sparring arena" selection="elastic-trial"
          style="elastic" time={world.tick} outcome={outcome} gap={gap} onReady={setReady} className={trial.stage} />
        {notice.text && <p className={`${trial.notice} ${trial[notice.tone] ?? ''}`} role="status">{notice.text}</p>}
      </div>
      <TrialCommands controls={controls} active={active} />
    </div>
    <aside className={`${styles.details} ${trial.settings}`} aria-label="Elastic sparring settings">
      <h2>Elastic sparring</h2>
      <p>Dad alternates a heavy overhead and a quick sweep. He can step in after a miss. Read his wind-up, then counter from guard or a dodge.</p>
      <div className={trial.transport}>
        <button type="button" className={styles.play} disabled={!ready} onClick={() => {
          start(); target.current?.focus({ preventScroll: true });
        }}>{started ? 'Restart round' : 'Start sparring'}</button>
        {started && world.outcome === 'active' && <button type="button" className={styles.button} disabled={!ready} onClick={toggle}>
          {playing ? 'Pause' : 'Resume'}
        </button>}
      </div>
      <ul>
        <li><strong>WASD or arrows</strong> · move relative to Dad</li>
        <li><strong>J</strong> · strike, then tap again as it lands</li>
        <li><strong>L</strong> · hold to block, raise late to parry</li>
        <li><strong>Space</strong> · dodge sideways or backstep</li>
      </ul>
      <div className={trial.options}>
        <label className={styles.effectToggle}><input type="checkbox" checked={effects} onChange={(event) => setEffects(event.currentTarget.checked)} /> Effects</label>
        <label className={styles.effectToggle}><input type="checkbox" checked={impactPause} onChange={(event) => setImpactPause(event.currentTarget.checked)} /> Impact pause</label>
        <label className={styles.effectToggle}><input type="checkbox" checked={sound} onChange={(event) => {
          const enabled = event.currentTarget.checked;
          setSound(enabled); if (enabled) audio.resume();
        }} /> Sound</label>
      </div>
    </aside>
  </div>;
}
