import { useEffect, useRef } from 'react';
import { useGraphicsTier } from '../graphics/quality';
import styles from './menu.module.css';

export function TitleScene() {
  const host = useRef<HTMLDivElement>(null);
  const enhanced = useGraphicsTier() === 'high';

  useEffect(() => {
    const element = host.current!;
    let active = true;
    let dispose: (() => void) | undefined;

    async function mount() {
      const [{ Application, Container }, { ART_WIDTH, ART_HEIGHT, paintLandscape, paintDust }] = await Promise.all([
        import('pixi.js'), import('./paintLandscape'),
      ]);
      if (!active) return;
      const app = new Application();
      try {
        await app.init({
          preference: 'webgl',
          resolution: Math.min(window.devicePixelRatio || 1, enhanced ? 2 : 1),
          autoDensity: true,
          autoStart: false,
          antialias: enhanced,
          background: 0x172824,
        });
      } catch {
        if (app.renderer) app.destroy({ removeView: true });
        return;
      }
      if (!active) {
        app.destroy({ removeView: true });
        return;
      }

      const layer = new Container();
      const dust = paintDust();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      let time = 0;
      layer.addChild(paintLandscape(), dust);
      app.stage.addChild(layer);
      element.append(app.canvas);

      function fit() {
        const width = Math.max(1, element.clientWidth);
        const height = Math.max(1, element.clientHeight);
        const scale = Math.max(width / ART_WIDTH, height / ART_HEIGHT);
        const mobile = width / height < .98;
        app.renderer.resize(width, height);
        layer.scale.set(scale);
        layer.position.set((width - ART_WIDTH * scale) * (mobile ? .79 : .5), (height - ART_HEIGHT * scale) * .53);
        app.render();
      }

      const observer = new ResizeObserver(fit);
      observer.observe(element);
      app.ticker.maxFPS = 30;
      app.ticker.add((ticker) => {
        time += ticker.deltaMS / 1000;
        dust.x = Math.sin(time * .28) * 20;
        dust.y = Math.sin(time * .12) * 8;
        dust.alpha = .7 + Math.sin(time * .62) * .18;
      });
      function updateMotion() {
        if (!enhanced || reduced.matches || document.hidden) {
          app.stop();
          if (!document.hidden) app.render();
        } else app.start();
      }
      function contextLost() {
        app.stop();
        app.canvas.hidden = true;
      }
      app.canvas.addEventListener('webglcontextlost', contextLost);
      document.addEventListener('visibilitychange', updateMotion);
      reduced.addEventListener('change', updateMotion);
      dispose = () => {
        observer.disconnect();
        app.canvas.removeEventListener('webglcontextlost', contextLost);
        document.removeEventListener('visibilitychange', updateMotion);
        reduced.removeEventListener('change', updateMotion);
        app.destroy({ removeView: true }, { children: true });
      };
      fit();
      updateMotion();
    }

    void mount().catch(() => dispose?.());
    return () => { active = false; dispose?.(); };
  }, [enhanced]);

  return <div aria-hidden="true" className={styles.art} ref={host} />;
}
