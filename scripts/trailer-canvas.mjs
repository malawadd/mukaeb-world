import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { rename } from 'node:fs/promises';

export const fps = 30;

async function encodeFrames(path, frames) {
  const codec = process.env.MUKAEB_TRAILER_NVENC === '1'
    ? ['-c:v', 'h264_nvenc', '-preset', 'p3', '-rc', 'constqp', '-qp', '18', '-bf', '0', '-threads', '2']
    : ['-c:v', 'libx264', '-preset', 'veryfast', '-threads', '2', '-crf', '17'];
  const encoder = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-filter_threads', '2', '-threads', '2',
    '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0', '-an', ...codec,
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path], { stdio: ['pipe', 'ignore', 'inherit'] });
  const done = once(encoder, 'exit');
  encoder.stdin.on('error', (error) => { if (!['EPIPE', 'EOF'].includes(error.code)) console.error(error); });
  try {
    for await (const image of frames) {
      if (image.length < 10_000) throw new Error(`Canvas readback failed (${image.length} bytes).`);
      if (!encoder.stdin.write(image)) {
        await Promise.race([once(encoder.stdin, 'drain'), done.then(([exit]) => { throw new Error(`FFmpeg stopped with ${exit}.`); })]);
      }
    }
    encoder.stdin.end();
    const [exit] = await done;
    if (exit !== 0) throw new Error(`FFmpeg exited with status ${exit}.`);
  } catch (error) {
    encoder.kill();
    throw error;
  }
}

export async function recordTrailerTake(page, path, { start, seconds, api, flag }) {
  async function* frames() {
    for (let index = 0; index < Math.round(seconds * fps); index++) {
      const image = await page.evaluate(({ time, method, enabled }) => window[method](time, enabled),
        { time: start + index / fps, method: api, enabled: flag });
      yield Buffer.from(image, 'base64');
    }
  }
  const temporary = path.replace(/\.mp4$/, '.partial.mp4');
  await encodeFrames(temporary, frames());
  await rename(temporary, path);
  console.log(path);
}
