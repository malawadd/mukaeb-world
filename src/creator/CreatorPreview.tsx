import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import type { CharacterPose } from '../character/pose';
import { FallbackCharacter } from './FallbackCharacter';
import type { createPreviewRuntime, PreviewFraming, PreviewState } from './previewRuntime';

const views = [
  { id: 'front', title: 'Front', yaw: 0 },
  { id: 'three-quarter', title: 'Three-quarter', yaw: .53 },
  { id: 'back', title: 'Back', yaw: Math.PI },
] as const;

const reactions: { id: CharacterPose; title: string }[] = [
  { id: 'neutral', title: 'Calm' },
  { id: 'greeting', title: 'Greeting' },
  { id: 'reading', title: 'Reading' },
  { id: 'questioning', title: 'Questioning' },
  { id: 'celebrating', title: 'Celebrating' },
];

type PreviewRuntime = ReturnType<typeof createPreviewRuntime>;
type Status = 'loading' | 'ready' | 'unavailable';
type ViewId = typeof views[number]['id'];
type Drag = { id: number; startX: number; yaw: number };

export function CreatorPreview({ appearance, framing, onFramingChange }: {
  appearance: MukaebAppearance;
  framing: PreviewFraming;
  onFramingChange: (next: PreviewFraming) => void;
}) {
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  const [pose, setPose] = useState<CharacterPose>('neutral');
  const [view, setView] = useState<ViewId | null>('three-quarter');
  const [yaw, setYaw] = useState<number>(views[1].yaw);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<Drag | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<PreviewRuntime | null>(null);
  const latest = useRef<PreviewState>({ appearance, framing, yaw, pose, dragging });

  useEffect(() => {
    const state = { appearance, framing, yaw, pose, dragging };
    latest.current = state;
    runtimeRef.current?.update(state);
  }, [appearance, framing, yaw, pose, dragging]);

  useEffect(() => {
    let active = true;
    let runtime: PreviewRuntime | null = null;
    function failed() {
      if (!active) return;
      runtime?.dispose();
      runtime = null;
      runtimeRef.current = null;
      setStatus('unavailable');
    }

    void import('./previewRuntime').then((module) => {
      if (!active || !host.current) return;
      runtime = module.createPreviewRuntime(host.current, latest.current, failed);
      runtimeRef.current = runtime;
      setStatus('ready');
    }).catch(failed);

    return () => {
      active = false;
      runtime?.dispose();
      if (runtimeRef.current === runtime) runtimeRef.current = null;
    };
  }, [attempt]);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current) return;
    drag.current = { id: event.pointerId, startX: event.clientX, yaw };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    const delta = event.clientX - active.startX;
    if (Math.abs(delta) < 2 && view) return;
    setView(null);
    setYaw(active.yaw + delta * .013);
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  function setAngle(next: typeof views[number]) {
    setView(next.id);
    setYaw(next.yaw);
  }

  function keyRotate(event: KeyboardEvent<HTMLDivElement>) {
    if (!['Home', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') setAngle(views[0]);
    else {
      setView(null);
      setYaw((previous) => previous + (event.key === 'ArrowLeft' ? -.23 : .23));
    }
  }

  return <section className="creator-preview" aria-label="Character preview" data-preview-status={status} data-preview-framing={framing}>
    <div className="creator-preview-stage">
      <div className="creator-view-controls">
        <p>Character preview</p>
        <div className="creator-segments" role="group" aria-label="Preview framing">
          <button type="button" aria-pressed={framing === 'face'} onClick={() => onFramingChange('face')}>Face</button>
          <button type="button" aria-pressed={framing === 'full'} onClick={() => onFramingChange('full')}>Full body</button>
        </div>
      </div>
      <div className="creator-preview-view" ref={host} role="region" tabIndex={0} aria-label="Rotate Mukaeb" aria-describedby="creator-rotate-help"
        data-dragging={dragging} data-preview-angle={yaw.toFixed(2)} data-appearance-key={appearanceKey(appearance)}
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onLostPointerCapture={pointerUp} onKeyDown={keyRotate}>
        {status !== 'ready' && <FallbackCharacter appearance={appearance} pose={pose} yaw={yaw} framing={framing} />}
      </div>
      <div className="creator-angle-controls" role="group" aria-label="Preview angle">
        {views.map((angle) => <button key={angle.id} type="button" aria-pressed={view === angle.id} onClick={() => setAngle(angle)}>{angle.title}</button>)}
      </div>
    </div>
    <div className="creator-preview-footer">
      <div className="creator-preview-help">
        <p id="creator-rotate-help"><span aria-hidden="true">↔</span> Drag or use arrow keys to rotate</p>
        {status === 'unavailable' && <p className="creator-2d-status" role="status">2D preview <button type="button" onClick={() => { setStatus('loading'); setAttempt((previous) => previous + 1); }}>Retry 3D</button></p>}
      </div>
      <label className="creator-reaction">Reaction
        <select value={pose} onChange={(event) => setPose(event.target.value as CharacterPose)}>
          {reactions.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>
    </div>
  </section>;
}
