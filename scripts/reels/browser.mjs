import { compose, W, H, FPS } from './design.mjs';
import { studio } from './workshop.mjs';

async function movie(reel, output) {
  if (reel.kind === 'gear' || reel.kind === 'textures') return studio(reel, output);
  if (reel.kind === 'boss') return (await import('./keepers.mjs')).montage(reel, output);
  if (reel.kind === 'launch') return (await import('./launch.mjs')).montage(reel, output);
  return (await import('./motion.mjs')).montage(reel, output);
}

async function serialize(bytes) {
  const reader = new FileReader();
  const data = new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
  });
  reader.readAsDataURL(new Blob(bytes));
  return data;
}

export async function render(reel, preview, frameTimes) {
  const output = await compose(reel);
  const movieStage = await movie(reel, output);
  const samples = [];
  function draw(t) {
    output.begin(t);
    const details = movieStage.frame(t);
    output.finish(t, details);
  }
  const video = [], frames = FPS * reel.duration;
  let encoder, error;
  try {
    if (preview) {
      for (const t of frameTimes) {
        draw(t);
        samples.push(output.canvas.toDataURL('image/jpeg', .93).split(',')[1]);
      }
      return { samples };
    }
    encoder = new VideoEncoder({
      output: packet => {
        const data = new Uint8Array(packet.byteLength);
        packet.copyTo(data);
        video.push(data);
      },
      error: err => { error = err; },
    });
    const config = { codec: 'avc1.640028', width: W, height: H, framerate: FPS,
      bitrate: 12000000, latencyMode: 'realtime', avc: { format: 'annexb' } };
    encoder.configure(config);
    for (let i = 0; i < frames; i++) {
      if (error) throw error;
      if (encoder.encodeQueueSize > 4) await new Promise(resolve => {
        encoder.addEventListener('dequeue', resolve, { once: true });
      });
      draw(i / FPS);
      const frame = new VideoFrame(output.canvas, {
        timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS),
      });
      encoder.encode(frame, { keyFrame: i % (2 * FPS) === 0 });
      frame.close();
      if (frameTimes.includes(i / FPS)) samples.push(output.canvas.toDataURL('image/jpeg', .91).split(',')[1]);
    }
    await encoder.flush();
    if (error) throw error;
    if (frames !== video.length) throw new Error('Expected ' + frames + ' frames, got ' + video.length);
    return { bytes: await serialize(video), samples };
  } finally {
    if (encoder?.state === 'configured') encoder.close();
    movieStage.destroy();
  }
}
