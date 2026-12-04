import { costumeColors, costumeKey, type MukaebAppearance } from '../character/appearance';
import { featureKey } from '../character/characterFeatures';
import { FaceArtwork } from '../character/FaceArtwork';
import { poseReaction, type CharacterPose } from '../character/pose';
import type { PreviewFraming } from './previewRuntime';

type Point = [number, number, number];
type Projection = (point: Point) => [number, number];

const half = .825;
const top = 3.01;
const bottom = 1.36;

function plane(project: Projection, [origin, across, down]: [Point, Point, Point]) {
  const [x, y] = project(origin);
  const [rightX, rightY] = project(across);
  const [bottomX, bottomY] = project(down);
  return `matrix(${(rightX - x) / 512} ${(rightY - y) / 512} ${(bottomX - x) / 512} ${(bottomY - y) / 512} ${x} ${y})`;
}

export function FallbackCharacter({ appearance, pose, yaw, framing }: {
  appearance: MukaebAppearance;
  pose: CharacterPose;
  yaw: number;
  framing: PreviewFraming;
}) {
  const colors = costumeColors(appearance);
  const traveler = appearance.outfitId === 'traveler';
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const front = cos >= 0;
  const left = sin >= 0;
  const project: Projection = ([x, y, z]) => [160 + (x * cos + z * sin) * 54, 198 - y * 51 + (z * cos - x * sin) * 15];
  const face = plane(project, [[-half, top, half], [half, top, half], [-half, bottom, half]]);
  const back = plane(project, [[half, top, -half], [-half, top, -half], [half, bottom, -half]]);
  const sideX = left ? -half : half;
  const sideZ = left ? -half : half;
  const side = plane(project, [[sideX, top, sideZ], [sideX, top, -sideZ], [sideX, bottom, sideZ]]);
  const roof = plane(project, [[-half, top, -half], [half, top, -half], [-half, top, half]]);
  const polygon = (points: Point[]) => points.map((point) => project(point).join(',')).join(' ');
  const ellipse = ([x, y]: [number, number], rx: number, ry: number, fill: string, key?: string) => <ellipse key={key} cx={x} cy={y} rx={rx} ry={ry} fill={fill} />;
  const reading = pose === 'reading';
  const hands = [-1, 1].map((sign) => {
    let point: Point = [sign * 1.13, .98, .42];
    if (reading) point = [sign * .8, 1.4, 1.1];
    if (pose === 'greeting' && sign > 0) point = [1.25, 2.1, .58];
    if (pose === 'celebrating') point = [sign * 1.25, 2.1, .55];
    if (pose === 'thinking' || pose === 'questioning') point = [sign * .88, sign < 0 ? 1.7 : 1.23, .8];
    const [x, y] = project(point);
    return <circle key={sign} cx={x} cy={y} r="8" fill={colors.skin} stroke={colors.ink} strokeWidth="2" />;
  });

  return <svg className="creator-fallback-character" viewBox={framing === 'face' ? '74 22 172 145' : '0 0 320 240'}
    aria-hidden="true" focusable="false" data-mukaeb-appearance={costumeKey(appearance)} data-mukaeb-features={featureKey(appearance)}>
    {framing === 'full' && <g>
      <ellipse cx="160" cy="217" rx="124" ry="17" fill="#3e6257" opacity=".5" />
      <path d="M78 199v9a82 19 0 0 0 164 0v-9Z" fill="#8e6952" stroke="#d1a877" strokeWidth="1.5" />
      <ellipse cx="160" cy="198" rx="82" ry="19" fill="#cfaf88" />
      <ellipse cx="160" cy="198" rx="70" ry="15" fill="none" stroke="#a67856" />
      <ellipse cx="160" cy="198" rx="59" ry="11" fill="#605743" opacity=".35" />
    </g>}
    {[-1, 1].map((sign) => ellipse(project([sign * .32, .12, .14]), 11, 5.5, colors.ink, `foot-${sign}`))}
    <polygon points={polygon([[-.36, 1.37, .25], [.36, 1.37, .25], [.34, .54, .25], [-.34, .54, .25]])} fill={front ? colors.red : colors.blue} />
    {[-1, 1].map((sign) => <polygon key={sign} points={polygon([[sign * .79, 1.36, .43], [sign * .46, 1.36, .43], [sign * .41, .56, .47], [sign * .95, .51, .47]])} fill={traveler ? colors.blue : colors.light} stroke={colors.blue} strokeWidth="1.8" />)}
    {traveler && front && <>
      <polygon points={polygon([[-.52, 1.34, .47], [-.45, 1.4, .47], [.47, .58, .47], [.4, .51, .47]])} fill={colors.leather} />
      {ellipse(project([.04, .93, .48]), 4, 4, colors.brass)}
      <polygon points={polygon([[.77, 1.11, .36], [1.08, 1.06, .36], [1.11, .66, .36], [.8, .61, .36]])} fill={colors.leather} stroke={colors.brass} strokeWidth="1.2" />
    </>}
    {!front && hands}
    <g transform={side}>
      <rect width="512" height="512" fill={colors.blue} />
      {!traveler && <rect x="25" y="0" width="46" height="512" fill={colors.light} opacity=".65" />}
      {traveler && <rect x="19" y="19" width="474" height="474" fill="none" stroke={colors.cream} strokeWidth="8" />}
      <rect width="512" height="512" fill="#062e30" opacity=".2" />
    </g>
    <g transform={front ? face : back}>
      {front ? <FaceArtwork appearance={appearance} reaction={poseReaction(pose)} /> : <>
        <rect width="512" height="512" fill={colors.blue} />
        {!traveler && <rect x="207" width="98" height="512" fill={colors.cream} />}
        {traveler && <path d="M20 20H492V492H20Z M20 255H492 M256 20V492" fill="none" stroke={colors.cream} strokeWidth="9" opacity=".67" />}
      </>}
      {traveler && <g fill={colors.leather} stroke={colors.brass} strokeWidth="3">
        <path d="M0 0h72L0 72ZM512 0h-72l72 72ZM0 512h65L0 447ZM512 512h-65l65-65Z" />
        <circle cx="20" cy="20" r="6" /><circle cx="492" cy="20" r="6" />
      </g>}
    </g>
    <g transform={roof}>
      <rect width="512" height="512" fill={colors.light} />
      {!traveler && <rect x="207" width="98" height="512" fill={colors.cream} />}
      {traveler && <path d="M20 20H492V492H20Z M20 255H492 M256 20V492" fill="none" stroke={colors.cream} strokeWidth="9" />}
    </g>
    {front && hands}
  </svg>;
}
