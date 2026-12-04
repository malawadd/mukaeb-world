import { defaultAppearance, type MukaebAppearance } from '../appearance';
import { faceDrawing, type FaceReaction } from '../faceDrawing';

export function paintFace(ctx: CanvasRenderingContext2D, appearance: MukaebAppearance = defaultAppearance, reaction: FaceReaction = {}) {
  ctx.clearRect(0, 0, 512, 512);
  for (const shape of faceDrawing(appearance, reaction)) {
    ctx.save(); ctx.globalAlpha = shape.opacity ?? 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    if (shape.kind === 'rect') ctx.rect(shape.x, shape.y, shape.width, shape.height);
    else if (shape.kind === 'ellipse') ctx.ellipse(shape.x, shape.y, shape.rx, shape.ry, 0, 0, Math.PI * 2);
    else for (const command of shape.commands) {
      if (command[0] === 'M') ctx.moveTo(command[1], command[2]);
      else if (command[0] === 'L') ctx.lineTo(command[1], command[2]);
      else if (command[0] === 'Q') ctx.quadraticCurveTo(command[1], command[2], command[3], command[4]);
      else if (command[0] === 'C') ctx.bezierCurveTo(command[1], command[2], command[3], command[4], command[5], command[6]);
      else ctx.closePath();
    }
    if (shape.fill) { ctx.fillStyle = shape.fill; ctx.fill(); }
    if (shape.stroke) { ctx.strokeStyle = shape.stroke; ctx.lineWidth = shape.strokeWidth ?? 1; ctx.stroke(); }
    ctx.restore();
  }
}
