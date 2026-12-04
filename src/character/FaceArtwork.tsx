import type { MukaebAppearance } from './appearance';
import { faceDrawing, facePath, type FaceReaction } from './faceDrawing';

export function FaceArtwork({ appearance, reaction = {} }: { appearance: MukaebAppearance; reaction?: FaceReaction }) {
  return <>{faceDrawing(appearance, reaction).map((shape, index) => {
    const ink = { fill: shape.fill ?? 'none', stroke: shape.stroke, strokeWidth: shape.strokeWidth, opacity: shape.opacity };
    if (shape.kind === 'path') return <path key={index} d={facePath(shape.commands)} {...ink} strokeLinecap="round" strokeLinejoin="round" />;
    if (shape.kind === 'rect') return <rect key={index} x={shape.x} y={shape.y} width={shape.width} height={shape.height} {...ink} />;
    return <ellipse key={index} cx={shape.x} cy={shape.y} rx={shape.rx} ry={shape.ry} {...ink} />;
  })}</>;
}
