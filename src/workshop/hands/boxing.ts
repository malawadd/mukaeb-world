import { tau } from './forms';
import type { StagePose } from './stagePose';

export function boxing(stage: StagePose) {
  const { t, motion, special, beat, hold, hand, body, step } = stage;
  const hook = motion === 'attack';
  const combo = motion === 'action';
  const opening = beat(.027, .159, .273);
  const slip = hook ? beat(.082, .257, .396) : beat(.06, .187, .312);
  const left = hook ? 0 : special ? beat(.217, .29, .36) + beat(.43, .49, .584) : beat(.194, .295, .442);
  const right = hook ? beat(.301, .42, .639) : special ? beat(.325, .39, .462) + beat(.548, .63, .826) : beat(.437, .54, .712);
  const follow = hook ? beat(.42, .535, .735) : special ? beat(.63, .72, .862) : beat(.54, .648, .803);
  const load = special ? beat(.488, .551, .622) : combo ? beat(.307, .413, .516) : slip;
  const settle = beat(special ? .72 : .596, special ? .825 : .736, .958);
  const finale = special ? beat(.54, .63, .835) : 0;
  const rhythm = Math.sin(tau * (special ? 5 : 3) * t);
  const swing = left - right;
  const lean = .218 * slip + .112 * load + .196 * swing - .106 * follow;
  const height = -.049 + .05 * rhythm - .114 * slip - (hook ? 0 : .077 * load) + .084 * (left + right) + .111 * finale;
  const turn = .182 + .307 * swing + .128 * slip - .205 * follow;
  const lunge = .158 * left + .232 * right - .123 * load;
  body([lean, height, lunge], [.086 + .125 * slip + .089 * right - .136 * settle, turn, -.65 * lean - .078 * follow]);
  step(-1, hook ? .249 : .209, .283, .175 * left + .176 * slip);
  step(1, .185, -.207, .376 * right + .126 * follow + .115 * settle);

  for (const side of [-1, 1]) {
    const front = side < 0;
    const reach = front ? left : right;
    const guard = front ? right : left;
    const wind = front ? opening * .27 : load;
    const drift = .085 * Math.sin(tau * t * 3 + side * .79);
    const guardX = side * (1.131 + .171 * guard + .061 * settle) + lean * .61;
    const guardY = 1.624 + height + drift - .113 * opening + .139 * guard;
    let x = guardX + side * (.319 * wind - .181 * reach);
    let y = guardY + .18 * reach - .261 * wind;
    let z = 1.158 + .975 * reach - .525 * wind + .083 * guard;
    let roll = side * (.184 + .198 * guard + .536 * reach);
    let yaw = .208 - side * (.109 + .275 * reach);
    let scale = 1 + .259 * reach;
    if (!front && hook) {
      const arc = hold(.197, .34, .345, .43);
      x += .704 * arc - .806 * follow;
      y += .313 * arc - .375 * follow;
      z += .59 * follow;
      roll += .79 * reach + .458 * follow;
      yaw -= .56 * follow;
    } else if (!front && special) {
      x += .345 * finale;
      y += .531 * finale;
      roll -= .767 * finale;
      scale += .193 * finale;
    }
    const salute = !front && combo ? beat(.63, .796, .979) : 0;
    x += .434 * salute;
    y += .739 * salute;
    roll -= .605 * salute;
    hand(side, [x, y, z], [-.235 + .236 * reach, yaw, roll], .96 - .897 * salute, reach, scale);
  }
}
