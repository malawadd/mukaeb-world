import { useEffect, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import type { IntegrationMode, Operation } from '../integrations/contracts';
import { useControls } from '../playground/controls';
import { activeCourierJob, SurveyCourier, VaultSteward } from './authorityScenarios';
import { type LabStationId, stationFor, stations, waymarkFor } from './labWorld';
import { LabWorldControls } from './LabWorldControls';
import { DustlineQuartermaster, EchoCartographer, SaltTileBroker } from './marketScenarios';
import { OperationView } from './operationView';
import { Choices } from './scenarioControls';
import { operationActive, useLabOperations } from './useLabOperations';
import { useLabScene } from './useLabScene';
import play from '../playground/playground.module.css';
import styles from './lab.module.css';

function completed(operation: Operation) {
  if (operation.action === 'resolve') return operation.data?.matched === true;
  return operation.status === 'confirmed' && ['settle', 'swap', 'deliver', 'open'].includes(operation.action);
}

export function IntegrationLab({ appearance, onBack }: { appearance: MukaebAppearance; onBack: () => void }) {
  const scene = useLabScene(appearance);
  const operations = useLabOperations();
  const [modes, setModes] = useState<Partial<Record<LabStationId, IntegrationMode>>>({});
  const [developer, setDeveloper] = useState(false);
  const controls = useControls(scene.status === 'ready', Boolean(scene.open));
  const station = stationFor(scene.open);
  const nearStation = stationFor(scene.nearby);
  const nearSeal = waymarkFor(scene.nearby);
  const mode = station ? modes[station.id] ?? 'fixture' : 'fixture';
  const history = operations.operations.filter((item) => item.station === station?.id && item.mode === mode);
  const actorResult = history.at(-1);
  const advice = actorResult?.action === 'narrate' && actorResult.status === 'ready' ? actorResult : undefined;
  const provider = station && operations.configuration?.providers?.[station.id];
  const testnetReady = Boolean(provider?.testnet);
  const available = Boolean(operations.configuration?.enabled && (mode === 'fixture' || testnetReady));
  const busy = history.some(operationActive);
  const passes = new Set(operations.operations.filter(completed).map(({ station: id }) => id));
  const courier = activeCourierJob(operations.operations.filter((item) => item.station === 'tachi' && item.mode === (modes.tachi ?? 'fixture')));
  const jobId = courier?.id;
  const route = courier?.input.route ?? null;

  useEffect(() => { scene.input.current = controls; }, [controls, scene.input]);
  useEffect(() => { scene.setRoute(route); }, [jobId, route, scene.setRoute]);
  useEffect(() => { scene.setDialogue(station?.id, advice?.id, advice?.message); }, [advice?.id, advice?.message, scene.setDialogue, station?.id]);

  const scenario = { mode, history, start: operations.start, busy, available };
  const ready = scene.status === 'ready';
  return <main className={play.playground}>
    <header className={play.bar}>
      <button type="button" onClick={onBack} className={play.ghost}>Title menu</button>
      <h1>Integration Lab</h1>
      <div className={play.switcher} role="group" aria-label="Lab view">
        <button type="button" aria-pressed={scene.view === 'overhead'} onClick={() => scene.switchView('overhead')}>2.5D</button>
        <button type="button" aria-pressed={scene.view === 'perspective'} onClick={() => scene.switchView('perspective')}>3D Beta</button>
      </div>
    </header>
    <section className={`${play.world} ${styles.world}`} aria-label="Integration Lab annex" data-graphics={scene.status}>
      <div className={play.canvas} ref={scene.map} aria-hidden="true" />
      <div className={play.topHud}>
        <div className={play.objective} aria-live="polite"><span className={play.diamond} aria-hidden="true" />
          <span>{scene.route ? `Collect both route seals · ${scene.seals.length}/2` : `Visit the five stations · ${passes.size}/5 completed`}</span>
        </div>
        <button type="button" className={play.ghost} aria-pressed={developer} onClick={() => setDeveloper((shown) => !shown)}>Developer panel</button>
      </div>

      {scene.status === 'loading' && <div className={play.loading} role="status">Loading the Integration Lab…</div>}
      {scene.status === 'unavailable' && <div className={play.loading}>
        <p role="status">This view could not start on this device.</p>
        <button type="button" className={play.ghost} onClick={scene.retry}>Retry view</button>
      </div>}
      {ready && !station && <LabWorldControls controls={controls} station={nearStation} seal={nearSeal} ready={ready} />}

      {developer && <section className={`${styles.panel} ${styles.developer}`} aria-label="Provider status">
        <header><h2>Provider status</h2><button type="button" onClick={() => setDeveloper(false)}>Close</button></header>
        <p className={styles.context}>Fixture operations stay local. Testnet operations use their displayed network.</p>
        <ul className={styles.providers}>
          {stations.map((entry) => {
            const config = operations.configuration?.providers?.[entry.id];
            const latest = operations.operations.filter((operation) => operation.station === entry.id).at(-1);
            return <li key={entry.id}><div><strong>{entry.service}</strong><span>{config?.network ?? 'Fixture'}</span></div>
              <span>{config?.testnet ? 'Testnet ready' : config?.reason ?? 'Testnet unavailable'}</span>
              {config?.testnet && config.reason && <span>{config.reason}</span>}
              {latest && <details><summary>Latest operation</summary><OperationView operation={latest} recover={operations.recover} /></details>}
            </li>;
          })}
        </ul>
        {operations.connectError && <p role="status">The Lab backend is unreachable.</p>}
        <button type="button" onClick={() => void operations.reconnect()}>Refresh provider status</button>
      </section>}

      {station && <section className={styles.panel} aria-labelledby="lab-npc-title" hidden={developer}>
        <header><div><p className={styles.service}>{station.service}</p><h2 id="lab-npc-title">{station.name}</h2></div><button type="button" onClick={scene.close}>Close</button></header>
        <Choices name="Operation mode" value={mode} disabled={busy || Boolean(courier && station.id === 'tachi')} options={[
          { value: 'fixture', label: 'Fixture' }, { value: 'testnet', label: 'Testnet' },
        ]} onChange={(next) => {
          setModes((stored) => ({ ...stored, [station.id]: next }));
        }} />
        {mode === 'testnet' && !testnetReady && <p className={styles.context} role="status">{provider?.reason ?? 'Configure this provider before using testnet mode.'}</p>}
        {mode === 'testnet' && testnetReady && <p className={styles.context}>{provider?.network}{provider?.reason && <> · {provider.reason}</>}</p>}
        {operations.connectError && <p role="status">The Lab backend is unreachable. <button type="button" onClick={() => void operations.reconnect()}>Retry connection</button></p>}
        {station.id === 'ens' && <EchoCartographer {...scenario} key={mode} />}
        {station.id === 'hedera' && <DustlineQuartermaster {...scenario} key={mode} />}
        {station.id === 'uniswap' && <SaltTileBroker {...scenario} key={mode} />}
        {station.id === 'tachi' && <SurveyCourier {...scenario} key={mode} seals={scene.seals} close={scene.close} />}
        {station.id === 'bloxchain' && <VaultSteward {...scenario} key={mode} />}
        <OperationView operation={actorResult} recover={operations.recover} />
        <button className={styles.secondary} type="button" disabled={busy || !operations.configuration?.enabled}
          onClick={() => operations.start(station.id, mode, 'narrate', { beat: history.length ? 'result' : 'greeting' })}>Ask for advice</button>
      </section>}
    </section>
  </main>;
}
