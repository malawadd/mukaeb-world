export const W = 1080, H = 1920, FPS = 30;
export const tau = Math.PI * 2;
export const clamp = t => Math.min(1, Math.max(0, t));
export const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
export const between = (a, b, t) => a + (b - a) * t;
export const serif = size => '565 ' + size + 'px "Fraunces Variable"';
export const body = size => '630 ' + size + 'px "Space Grotesk Variable"';

function gem(ctx, x, y, radius, thin = .38) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? radius * thin : radius;
    ctx.lineTo(x + r * Math.cos(tau * i / 8), y + r * Math.sin(tau * i / 8));
  }
  ctx.closePath();
  ctx.fill();
}

function text(ctx, content, y, size, shade, tracking = 0, max = 860, display = false) {
  ctx.save();
  ctx.font = display ? serif(size) : body(size);
  ctx.letterSpacing = tracking + 'px';
  ctx.fillStyle = shade;
  ctx.shadowColor = '#071322b8';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.textAlign = 'center';
  ctx.fillText(content, W / 2, y, max);
  ctx.restore();
}

function vertical(c, stops) {
  const g = c.createLinearGradient(0, 0, 0, H);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

export async function compose(reel) {
  const { duration, color } = reel;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  const bg = new Image();
  bg.src = '/src/workshop/west-spring-dusk.png';
  await Promise.all([bg.decode(), document.fonts.load(serif(110)), document.fonts.load(body(35))]);
  const shade = vertical(ctx, [[0,'#03121af9'], [.225,'#061d2c99'], [.34,'#07152300'], [.63,'#10102000'],
    [.74,'#041b28e6'], [1,'#020e17']]);
  const sky = vertical(ctx, [[0,'#03131e'], [.27,'#08334a'], [.67,'#1f4059'], [1,'#06161c']]);
  const tint = ctx.createRadialGradient(550, 805, 50, 550, 805, 870);
  tint.addColorStop(0, color + '40');
  tint.addColorStop(1, color + '00');
  function begin(t) {
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Keep the harbor horizon near the character's waist as the camera drifts.
    ctx.drawImage(bg, -395 + 53 * Math.sin(t * tau / duration), 190, 1890, 1360);
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, W, H);
    for (let i = 1; i < 76; i++) {
      const alpha = .44 + .35 * Math.sin(i * 3 + t * 2);
      ctx.globalAlpha = alpha;
      const x = ((i * 191.1) % W) + 17 * Math.sin(t / 2 + i);
      const y = ((i * 283.3 + 2048 - t * 28) % 1700);
      ctx.fillStyle = i % 3 ? color : '#fff3cf';
      gem(ctx, x, y, i % 4 ? 3 : 8);
    }
    ctx.globalAlpha = 1;
  }

  function finish(t, { title, overline, label, detail, progress, age, flash = 0, parts = 0, part = 0 }) {
    ctx.save();
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = color;
    gem(ctx, 301, 196, 13);
    gem(ctx, 779, 196, 13);
    text(ctx, 'MUKAEB WORLD', 207, 31, color, 7);
    text(ctx, title, 330 + 15 * (1 - ease(t * 5)), 104, '#fff3dc', -5, 920, true);
    text(ctx, overline, 393, 36, '#ffecd2', .35);
    const enter = ease(age / .18);
    ctx.translate(0, (1 - enter) * 26);
    ctx.globalAlpha = .54 + .46 * enter;
    text(ctx, detail.toUpperCase(), 1430, 31, color, 5.2);
    text(ctx, label, 1518, 74, '#ffeed1', -2, 840, true);
    ctx.restore();
    const n = parts || 1, w = Math.min(622, n * 132 + 180), gap = 12;
    const width = (w - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const x = (W - w) / 2 + i * (width + gap);
      const y = 1585;
      ctx.fillStyle = '#e7e9e14d';
      ctx.fillRect(x, y, width, 4);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width * (i < part ? 1 : i === part ? clamp(progress) : 0), 4);
      if (i === part) gem(ctx, x + width * clamp(progress), y + 2, 11);
    }
    if (flash > 0) {
      ctx.globalAlpha = flash * .13;
      ctx.fillStyle = '#fff2db';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }
  return { canvas, ctx, begin, finish };
}

export function host(width = W, height = 1360) {
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed;top:0;left:0;width:' + width + 'px;height:' + height + 'px';
  document.body.append(stage);
  return stage;
}

export function shot(ctx, surface, zoom = 1, y = 930, x = W / 2) {
  const w = W * zoom, h = w * surface.height / surface.width;
  ctx.drawImage(surface, x - w / 2, y - h / 2, w, h);
}
