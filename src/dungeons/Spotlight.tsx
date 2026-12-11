import { useEffect, useRef, useState } from 'react';
import { InstancedMesh, MathUtils, OrthographicCamera, Scene, Sprite, WebGLRenderer } from 'three';
import type { MukaebAppearance } from '../character/appearance';
import { disposeTree } from '../character/rig/geometry';
import { lightCourt } from '../combat-motion/combos/court';
import { useGraphicsTier } from '../graphics/quality';
import { hands } from '../workshop/catalog';
import { createStudio } from '../workshop/studio';
import { makeBoss } from './art/boss';
import type { Boss } from './catalog';
import { Medallion } from './Gateways';
import styles from './keepers.module.css';

function displayKeeper(host: HTMLElement, boss: Boss, low: boolean, failed: () => void) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: !low, powerPreference: 'low-power' });
  const scene = new Scene();
  const actor = makeBoss(boss.id, low);
  const key = lightCourt(scene, true);
  scene.add(actor.root);
  const camera = new OrthographicCamera(-3, 3, 3, -3, .1, 50);
  camera.position.set(0, 3.65, 10);
  camera.lookAt(0, 1.61, 0);
  renderer.setPixelRatio(Math.min(low ? 1 : 1.8, devicePixelRatio));
  const canvas = renderer.domElement;
  canvas.addEventListener('webglcontextlost', failed);
  host.append(canvas);
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    camera.top = Math.max(2.39, 2.73 * h / w);
    camera.bottom = -camera.top;
    camera.right = camera.top * w / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  const rise = MathUtils.smoothstep;
  return {
    draw(time: number) {
      const t = time % 5.5;
      const windup = rise(t, 1.67, 2.54) * (1 - rise(t, 2.54, 2.83));
      const release = rise(t, 2.55, 2.86) * (1 - rise(t, 2.86, 3.62));
      actor.sample(time, windup, release, 0, t > 2.38 && t < 4.1);
      actor.root.rotation.y = -.34 + Math.sin(time * .67) * .35;
      renderer.render(scene, camera);
    },
    destroy() {
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', failed);
      actor.root.traverse(node => {
        if (node instanceof InstancedMesh) node.dispose();
        if (node instanceof Sprite) { node.material.map?.dispose(); node.material.dispose(); }
      });
      key.shadow.dispose();
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

function displayReward(host: HTMLElement, boss: Boss, appearance: MukaebAppearance, low: boolean, failed: () => void) {
  const studio = createStudio(host, low, failed);
  const gear = hands.find(h => h.id === boss.id)!;
  studio.show(gear, appearance, 'special', 'Scene');
  return { draw: (t: number) => studio.sample(t % 3 / 3, 2), destroy: studio.destroy };
}

export function Spotlight({ boss, appearance, reward }: { boss: Boss; appearance: MukaebAppearance; reward: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const tier = useGraphicsTier();
  const [unavailable, setUnavailable] = useState(false);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const stage = useRef<ReturnType<typeof displayKeeper> | null>(null);
  const clock = useRef(0);
  useEffect(() => {
    const failed = () => setUnavailable(true);
    setUnavailable(false);
    clock.current = reward ? 1.85 : .5;
    try {
      const view = stage.current = reward
        ? displayReward(host.current!, boss, appearance, tier === 'low', failed)
        : displayKeeper(host.current!, boss, tier === 'low', failed);
      view.draw(clock.current);
      return () => { view.destroy(); stage.current = null; };
    } catch { failed(); }
  }, [appearance, boss, tier, reward]);
  useEffect(() => {
    if (paused || unavailable) return;
    let last = performance.now();
    let request = requestAnimationFrame(tick);
    function tick(now: number) {
      if (now - last >= (tier === 'low' ? 40 : 15)) {
        clock.current += Math.min(.08, (now - last) / 1000);
        last = now;
        stage.current?.draw(clock.current);
      }
      request = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(request);
  }, [paused, unavailable, tier]);
  return <div className={styles.model}>
    <div ref={host} className={styles.host} aria-hidden="true" />
    {unavailable ? <Medallion boss={boss} /> : <button type="button" onClick={() => setPaused(value => !value)}
      aria-label={paused ? 'Play animation' : 'Pause animation'}>{paused ? '▶' : 'Ⅱ'}</button>}
  </div>;
}
