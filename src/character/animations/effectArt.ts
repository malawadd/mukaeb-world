import type { EffectId } from './model';

export type Point = readonly [number, number];
export type EffectStage = {
  ctx: CanvasRenderingContext2D;
  t: number;
  origin: Point;
  aim: Point;
  palms: Point;
  floor: Point;
  chest: Point;
  swordTip: Point;
  reverse: boolean;
};

const tau = Math.PI * 2;
const palette = {
  amber: '#ffb75a', orange: '#d56342', cream: '#fff2ae', ice: '#a7f2fc', teal: '#55ded4',
  navy: '#357d94', orchid: '#cdb3ff', violet: '#9474df', mint: '#bdffae', green: '#54ca9c',
};

function point(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function line(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  points.slice(1).forEach((p) => ctx.lineTo(...p));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function diamond(ctx: CanvasRenderingContext2D, [x, y]: Point, width: number, height: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(x, y - height);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x, y + height);
  ctx.lineTo(x - width, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function orbit(ctx: CanvasRenderingContext2D, [x, y]: Point, radius: number, t: number, colors: readonly string[], count = 6) {
  for (let index = 0; index < count; index++) {
    const a = tau * (index / count + t);
    diamond(ctx, [x + Math.cos(a) * radius, y + Math.sin(a) * radius * .51],
      index % 2 ? 2 : 3.2, index % 2 ? 3 : 4.8, colors[index % colors.length]);
  }
}

function ring(ctx: CanvasRenderingContext2D, [x, y]: Point, rx: number, ry: number, color: string, width: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, tau);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function projectile(kind: 'fire-bolt' | 'frost-shard' | 'lobbed-orb', { ctx, t, origin, aim }: EffectStage) {
  const [x, y] = point(origin, aim, t);
  const [bx, by] = point(origin, aim, Math.max(0, t - .28));
  const lob = kind === 'lobbed-orb', frost = kind === 'frost-shard';
  const lift = lob ? Math.sin(t * Math.PI) * 35 : 0;
  const tail: Point = [bx, by - lift * .55], tip: Point = [x, y - lift];
  const outer = frost ? palette.navy : lob ? palette.violet : palette.orange;
  const bright = frost ? palette.ice : lob ? palette.orchid : palette.amber;
  line(ctx, [tail, tip], outer, lob ? 3 : 7);
  line(ctx, [point(tail, tip, .45), tip], bright, 3);
  if (lob) {
    ring(ctx, tip, 8, 8, bright, 3);
    orbit(ctx, tip, 11, t, [palette.orchid, palette.cream], 3);
  } else {
    ctx.save();
    ctx.translate(...tip);
    ctx.rotate(Math.atan2(y - by, x - bx));
    diamond(ctx, [0, 0], frost ? 11 : 9, frost ? 4 : 6, bright);
    diamond(ctx, [2, 0], 4, 2.5, palette.cream);
    ctx.restore();
  }
}

function bolt(stage: EffectStage, beam: boolean) {
  const { ctx, t, palms, aim } = stage;
  const points: Point[] = [palms];
  const tip = point(palms, aim, beam ? 1 : Math.min(1, .38 + t * 2.6));
  const dx = tip[0] - palms[0], dy = tip[1] - palms[1];
  const length = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < 8; i++) {
    const [x, y] = point(palms, tip, i / 8);
    const sway = (beam ? 2.2 : 8.5) * Math.sin(i * 4.9 + t * tau * 2);
    points.push([x - dy * sway / length, y + dx * sway / length]);
  }
  points.push(tip);
  line(ctx, points, beam ? palette.navy : palette.violet, beam ? 8 : 7);
  line(ctx, points, beam ? palette.teal : palette.orchid, 4.5);
  line(ctx, points, '#f1ffff', 1.35);
  diamond(ctx, palms, 4.5, 5.5, palette.ice);
}

function ground(stage: EffectStage, summon: boolean) {
  const { ctx, t, floor } = stage;
  const radius = 5 + (summon ? 34 : 48) * (1 - (1 - t) ** 2);
  ring(ctx, floor, radius, radius * .57, summon ? palette.orchid : palette.amber, 2.1);
  ring(ctx, floor, radius * .63, radius * .37, summon ? palette.violet : palette.orange, 1.4);
  if (summon) {
    orbit(ctx, floor, radius, .125, [palette.orchid, palette.cream], 8);
    const [x, y] = floor;
    line(ctx, [[x - radius * .58, y], [x, y - radius * .34], [x + radius * .58, y], [x, y + radius * .34], [x - radius * .58, y]],
      palette.cream, 1.3);
  } else {
    for (let i = 0; i < 8; i++) {
      const a = tau * (i / 8);
      diamond(ctx, [floor[0] + radius * Math.cos(a), floor[1] + radius * .56 * Math.sin(a) - Math.sin(t * Math.PI) * (11 + i % 3 * 7)],
        2.5 + i % 3, 4.5 + i % 3, i % 2 ? palette.amber : palette.orange);
    }
  }
}

function ward({ ctx, chest: [x, y], t }: EffectStage) {
  const radius = 26 + 14 * Math.min(1, t * 4) + 2 * Math.sin(t * tau);
  const outer: Point[] = [
    [x, y - radius], [x + radius * .8, y - radius * .44], [x + radius * .71, y + radius * .49],
    [x, y + radius * .93], [x - radius * .71, y + radius * .49], [x - radius * .8, y - radius * .44], [x, y - radius],
  ];
  line(ctx, outer, palette.navy, 5.2);
  line(ctx, outer, palette.teal, 2.2);
  outer.slice(0, -1).forEach((corner) => diamond(ctx, corner, 2.7, 4.1, palette.ice));
  orbit(ctx, [x, y + 5], radius * .98, t + .1, [palette.ice, palette.teal]);
}

function restorative({ ctx, chest: [x, y], floor, t }: EffectStage) {
  ring(ctx, floor, 13 + t * 24, 7 + t * 12, palette.green, 2.1);
  for (let i = 0; i < 9; i++) {
    const phase = (t + i / 9) % 1, angle = phase * tau + i * 2.1;
    const center: Point = [x + (18 + i % 3 * 4) * Math.cos(angle), floor[1] - (floor[1] - y + 22) * phase];
    diamond(ctx, center, 2 + i % 2, 3 + (1 - phase) * 3, i % 2 ? palette.mint : palette.green);
  }
}

function blink({ ctx, chest, floor, reverse, t }: EffectStage) {
  const phase = reverse ? 1 - t : t;
  const radius = 10 + 30 * Math.sin(phase * Math.PI / 2);
  ring(ctx, floor, radius, radius * .54, palette.violet, 2);
  orbit(ctx, chest, radius, phase * .4, [palette.orchid, palette.ice], 10);
  for (let i = -2; i <= 2; i++) {
    const x = chest[0] + i * radius / 4;
    line(ctx, [[x, chest[1] - (29 - Math.abs(i) * 6) * (1 + phase)], [x - i * 2, chest[1] + (24 - Math.abs(i) * 5)]],
      i % 2 ? palette.orchid : palette.ice, i === 0 ? 3 : 1.6);
  }
}

export const effectArt: Record<EffectId, (stage: EffectStage) => void> = {
  'fire-bolt': (stage) => projectile('fire-bolt', stage),
  'frost-shard': (stage) => projectile('frost-shard', stage),
  'lobbed-orb': (stage) => projectile('lobbed-orb', stage),
  'charge-aura': ({ ctx, palms, t }) => {
    ring(ctx, palms, 4 + t * 14, 4 + t * 10, palette.violet, 2);
    orbit(ctx, palms, 9 + t * 14, t, [palette.orchid, palette.ice], 8);
    diamond(ctx, palms, 3.7 + t * 4, 5 + t * 5, palette.cream);
  },
  'lightning-release': (stage) => bolt(stage, false),
  'earth-burst': (stage) => ground(stage, false),
  beam: (stage) => bolt(stage, true),
  ward,
  'healing-pulse': restorative,
  enchantment: ({ ctx, origin, swordTip, t }) => {
    line(ctx, [origin, swordTip], palette.orange, 6);
    line(ctx, [origin, swordTip], palette.amber, 3);
    for (let i = 0; i < 4; i++) diamond(ctx, point(origin, swordTip, (t + i / 4) % 1), 2.6, 4, palette.cream);
  },
  'summon-ring': (stage) => ground(stage, true),
  blink,
  fizzle: ({ ctx, palms, t }) => {
    orbit(ctx, palms, 3 + t * 22, t * .4, [palette.violet, palette.orchid, palette.amber], 9);
  },
};
