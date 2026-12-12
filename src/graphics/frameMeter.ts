import styles from './quality.module.css';

// Count completed world renders. A warmed camera draws off-screen before its first cut.
export function createFrameMeter(canvas: HTMLCanvasElement) {
  const meter = document.createElement('span');
  meter.className = styles.meter;
  let start = 0;
  let frames = 0;
  return {
    sample() {
      if (!canvas.isConnected || !canvas.parentElement) return;
      const now = performance.now();
      if (!meter.isConnected || now - start > 2500) {
        canvas.parentElement.append(meter);
        meter.textContent = '— FPS';
        start = now;
        frames = 0;
        return;
      }
      frames++;
      if (now - start < 750) return;
      meter.textContent = `${Math.round(frames * 1000 / (now - start))} FPS · ${canvas.width} × ${canvas.height}`;
      frames = 0;
      start = now;
    },
    destroy() { meter.remove(); },
  };
}
