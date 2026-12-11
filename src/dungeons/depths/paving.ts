import type { BossId } from '../catalog';
import type { Palette } from './light';

type Brush = CanvasRenderingContext2D;
type Marking = (ctx: Brush, palette: Palette) => void;

function line(ctx: Brush, ...coords: number[]) {
  ctx.beginPath();
  for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
  ctx.stroke();
}

function disk(ctx: Brush, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

const art: Record<BossId, Marking> = {
  gloves(ctx, p) {
    ctx.strokeStyle = p.light;
    for (let i = 0; i < 4; i++) {
      for (const offset of [0, 14, 28]) {
        ctx.beginPath();
        ctx.moveTo(0, -192 + offset);
        ctx.bezierCurveTo(111, -220 + offset, 140, -81 + offset, 0, -79 + offset);
        ctx.bezierCurveTo(-76, -79 + offset, -89, -138 + offset, -26, -143 + offset);
        ctx.stroke();
      }
      ctx.rotate(Math.PI / 2);
    }
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = p.trim;
    ctx.fillRect(-22, -22, 44, 44);
    ctx.fillStyle = p.light;
    ctx.fillRect(-10, -10, 20, 20);
  },
  gauntlets(ctx, p) {
    for (let side = 0; side < 4; side++) {
      ctx.fillStyle = p.dark;
      ctx.fillRect(-192, -236, 384, 26);
      ctx.fillStyle = p.glow;
      for (let x = -182; x < 190; x += 31) ctx.fillRect(x, -232, 18, 17);
      for (const x of [-166, 166]) {
        ctx.fillStyle = p.dark;
        disk(ctx, x, -166, 16);
        ctx.fillStyle = p.trim;
        disk(ctx, x, -166, 10);
      }
      ctx.strokeStyle = p.trim;
      ctx.lineWidth = 5;
      line(ctx, -52,-110, -52,-155, 52,-155, 52,-110, 98,-110, 110,-98, 110,-52);
      ctx.rotate(Math.PI / 2);
    }
  },
  cannon(ctx, p) {
    ctx.strokeStyle = p.trim;
    for (const radius of [73, 176, 185]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = p.light;
    for (let i = 0; i < 16; i++) {
      disk(ctx, 0, 181, i % 4 === 0 ? 8 : 2.5);
      ctx.rotate(Math.PI / 8);
    }
    ctx.strokeStyle = p.glow;
    line(ctx, -246, 102, -155, 140, -89, 37, -8, -9, 40, -98, 105, -70, 181, -175);
    for (const [x, y] of [[-155,140], [-89,37], [-8,-9], [40,-98], [105,-70], [181,-175]]) {
      disk(ctx, x, y, 6);
    }
  },
  frost(ctx, p) {
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = i % 2 ? p.light : p.glow;
      ctx.lineWidth = 3;
      line(ctx, 0, 0, 0, 237);
      line(ctx, -32, 185, 0, 138, 32, 185);
      line(ctx, -23, 109, 0, 73, 23, 109);
      ctx.rotate(Math.PI / 3);
    }
  },
  bloom(ctx, p) {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = '#213c37';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-121, -91, -41, -147, 0, -206);
      ctx.bezierCurveTo(41, -147, 121, -91, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#a6c86b';
      line(ctx, -39,-125, 0,-81, 39,-125);
      line(ctx, 0,0, 0,-160);
      ctx.rotate(Math.PI * .4);
    }
    ctx.fillStyle = p.light;
    disk(ctx, 0, 0, 20);
  },
  sun(ctx, p) {
    for (let j = 0; j < 16; j++) {
      const end = j % 2 ? 223 : 152;
      ctx.fillStyle = j % 2 ? p.trim : p.dark;
      ctx.beginPath();
      ctx.moveTo(-14, 78);
      ctx.lineTo(0, end);
      ctx.lineTo(14, 78);
      ctx.fill();
      ctx.rotate(Math.PI / 8);
    }
    ctx.fillStyle = p.dark;
    disk(ctx, 0, 0, 65);
    ctx.fillStyle = p.trim;
    disk(ctx, 0, 0, 47);
  },
  magnet(ctx, p) {
    for (const accent of [p.glow, '#74e4fa']) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = p.dark;
      for (const shift of [-18, 0, 18]) line(ctx, -180+shift,-256, -180+shift,76, -92+shift,164, -92+shift,256);
      ctx.strokeStyle = accent;
      line(ctx, -180,-201, -180,39);
      line(ctx, -92,167, -92,224);
      ctx.fillStyle = p.trim;
      ctx.fillRect(-58, -172, 116, 13);
      ctx.rotate(Math.PI);
    }
  },
};

export function engrave(ctx: Brush, id: BossId, p: Palette) {
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 2.1;
  ctx.globalAlpha = id === 'gauntlets' ? .74 : .51;
  art[id](ctx, p);
  ctx.restore();
}
