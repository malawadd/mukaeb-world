import { useEffect, useRef, useState } from 'react';
import { DirectionalLight, Group, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import { disposeTree } from '../../character/rig/geometry';
import { buildShopDisplay } from '../../workshop/marketStallStudy';
import { surfaceMap } from '../../workshop/materials';
import type { GuildAppearance } from '../guildPitches';
import styles from './guildFittings.module.css';

function fittingStudio(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(544, 544, false);
  const frame = canvas.getContext('2d')!;
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 24);
  const key = new DirectionalLight(0xffe3bf, 2.16);
  key.position.set(-4, 6, 5);
  const rim = new DirectionalLight(0x9adfff, 1.5);
  rim.position.set(6, 3, -3);
  const root = new Group();
  scene.add(root, new HemisphereLight(0xfff9e6, 0xd4a1ad, 1.92), key, rim);
  return {
    dress(look: GuildAppearance, pitch: number, close: boolean) {
      disposeTree(root);
      root.clear();
      buildShopDisplay({ root, low: false, texture: surfaceMap }, look, pitch, close).sample(.13);
      const height = close ? 1.33 : 1.82;
      camera.position.set(0, height + (close ? 1.1 : 2.6), 9);
      camera.lookAt(0, height, 0);
      camera.zoom = 1 / (close ? 1.62 : 2.49);
      camera.updateProjectionMatrix();
    },
    rotate(angle: number) {
      root.rotation.y = angle;
      renderer.render(scene, camera);
      frame.clearRect(0, 0, canvas.width, canvas.height);
      frame.drawImage(renderer.domElement, 0, 0);
    },
    destroy() {
      disposeTree(root);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function FittingPreview({ look, pitch, close }: { look: GuildAppearance; pitch: number; close: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const display = useRef<ReturnType<typeof fittingStudio> | null>(null);
  const [failed, setFailed] = useState(false);
  const [angle, setAngle] = useState(-.44);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  useEffect(() => {
    try { display.current = fittingStudio(canvas.current!); }
    catch { setFailed(true); }
    return () => {
      display.current?.destroy();
      display.current = null;
    };
  }, []);
  useEffect(() => { display.current?.dress(look, pitch, close); }, [look, pitch, close]);
  useEffect(() => { display.current?.rotate(angle); }, [angle, look, pitch, close]);

  return <div className={styles.stage}>
    <canvas width={544} height={544} aria-label={close ? 'Clerk outfit preview' : 'Stall preview'} ref={canvas} role="img"
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, angle };
      }}
      onPointerMove={event => {
        if (drag.current) setAngle(drag.current.angle + (event.clientX - drag.current.x) * .017);
      }}
      onLostPointerCapture={() => { drag.current = null; }} />
    {failed ? <span role="status">Preview unavailable</span> :
      <div className={styles.turn}>
        <button type="button" aria-label="Rotate left" onClick={() => setAngle(angle - Math.PI / 4)}>↶</button>
        <button type="button" onClick={() => setAngle(-.44)}>Reset view</button>
        <button type="button" aria-label="Rotate right" onClick={() => setAngle(angle + Math.PI / 4)}>↷</button>
      </div>}
  </div>;
}
