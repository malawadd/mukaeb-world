import { costumeColors, costumeKey, defaultAppearance, type MukaebAppearance } from './appearance';
import { featureKey } from './characterFeatures';
import { FaceArtwork } from './FaceArtwork';
import { poseReaction, type CharacterPose } from './pose';

export function MukaebPortrait({ expression = 'greeting', size = 56, appearance: look = defaultAppearance, className, label }: {
  expression?: CharacterPose;
  size?: number;
  appearance?: MukaebAppearance;
  className?: string;
  label?: string;
}) {
  const p = costumeColors(look), traveler = look.outfitId === 'traveler';
  const reading = expression === 'reading', thinking = expression === 'thinking' || expression === 'questioning';
  const leftY = reading ? 145 : thinking ? 119 : expression === 'celebrating' ? 105 : 145;
  const rightY = reading ? 145 : expression === 'neutral' ? 145 : 117;
  return <svg viewBox="0 0 170 190" width={size} height={size} className={className} aria-hidden={label ? undefined : true} aria-label={label} role={label ? 'img' : undefined} focusable="false" data-mukaeb-appearance={costumeKey(look)} data-mukaeb-features={featureKey(look)} style={{ flexShrink: 0, overflow: 'visible' }}>
    <ellipse cx="88" cy="181" rx="49" ry="5" fill="#31584c" opacity=".12" />
    <path d="M44 112 32 169 62 173 73 117M108 112 130 167 108 173 94 117" fill={traveler ? p.blue : p.light} stroke={p.blue} strokeWidth="2" />
    <path d="M62 111H108V169H62Z" fill={p.red} />
    {traveler && <><path d="m61 115 45 48" stroke={p.leather} strokeWidth="7" /><rect x="83" y="139" width="10" height="9" fill={p.brass} /><rect x="113" y="129" width="18" height="28" rx="3" fill={p.leather} /></>}
    <ellipse cx="70" cy="177" rx="12" ry="6" fill={p.ink} /><ellipse cx="104" cy="177" rx="12" ry="6" fill={p.ink} />
    <path d="M125 28 147 16V112L125 125Z" fill={p.blue} />
    <path d="M30 28 52 16H147L125 28Z" fill={p.light} />
    {!traveler && <path d="m66 28 22-12h20L86 28Z" fill={p.cream} />}
    <path d="M30 28H125V125H30Z" fill={traveler ? p.blue : p.ink} stroke={p.blue} strokeWidth="2" />
    <g transform="translate(30 28) scale(0.185546875)"><FaceArtwork appearance={look} reaction={poseReaction(expression)} /></g>
    {traveler && <path d="M35 33H120V119H35Z M130 31l11-7v80l-11 9Z" fill="none" stroke={p.cream} strokeWidth="2" />}
    {traveler && <g fill={p.leather} stroke={p.brass} strokeWidth=".8"><path d="M31 29h18L31 47ZM124 29h-18l18 18ZM31 119h15l-15-15Z" /><circle cx="35" cy="33" r="1.3" /><circle cx="120" cy="33" r="1.3" /></g>}
    <g fill={p.skin} stroke={p.ink} strokeWidth="3"><circle cx={reading ? 56 : thinking ? 58 : 24} cy={leftY} r="7" /><circle cx={reading ? 112 : 137} cy={rightY} r="7" /></g>
    {reading && <><path d="m57 135 27 7 28-7v25l-28 8-27-8Z" fill={p.leather} stroke={p.brass} strokeWidth="1.5" /><path d="m60 134 24 5 25-5v21l-25 7-24-7Z" fill={p.cream} /><path d="M84 139v23" stroke="#b49e73" strokeWidth="1" /></>}
  </svg>;
}
