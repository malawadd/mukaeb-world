import { MathUtils } from 'three';
import { joint, type ResolvedPose } from '../../character/animations/model';
import { tau } from './forms';

const { smoothstep } = MathUtils;
function accent(t: number, start: number, top: number, end: number) {
  return smoothstep(t, start, top) * (1 - smoothstep(t, top, end));
}

export function poseAt(id: string, motion: string, t: number) {
  const time = t * tau;
  const action = motion === 'action' ? t : 0;
  const equip = motion === 'equip' ? t : 0;
  const cheer = motion === 'celebrate' ? t : 0;
  const bounce = Math.sin(time);
  const leap = Math.sin(tau * cheer) ** 2;
  const brace = accent(action, 0, .16, .33) + accent(equip, .07, .26, .41);
  const pop = accent(equip, .25, .51, .94);
  const flourish = accent(action, .14, .49, .94);
  const heavy = id === 'gauntlets', boxing = id === 'gloves';
  const hitA = accent(action, .16, .295, .495), hitB = accent(action, .402, .54, .802);
  const twist = boxing ? hitA - hitB : id === 'cannon' ? -flourish : 0;
  const turn = .122 + .046 * bounce + .086 * twist;
  const rocking = leap * .135 * Math.sin(time) + .079 * flourish;
  const lift = .037 * bounce - .15 * brace + .145 * pop + .432 * leap + .133 * flourish;
  const blink = Math.round(8 * accent(t, .795, .821, .852)) / 8;
  const focused = (heavy || boxing || id === 'cannon') && action > .12 && action < .74;
  const pose: ResolvedPose = {
    body: joint(.088 * twist, lift, -.07 * brace, .03 + .102 * brace - .09 * pop, -.18 * twist, rocking - .075 * twist),
    leftCoat: joint(0, 0, 0, 0, 0, -.055 - leap * .22 - .083 * flourish),
    rightCoat: joint(0, 0, 0, 0, 0, .055 + leap * .22 + .083 * flourish),
    leftFoot: joint(-.06 * leap, .462 * leap, .034 + .11 * twist, .32 * leap, -.1, -.075 - .24 * leap),
    rightFoot: joint(.06 * leap, .462 * leap, .034 - .11 * twist, -.44 * leap, .1, .075 + .24 * leap),
    leftHand: joint(), rightHand: joint(),
    face: 'neutral', turn, sword: 'none', shield: 'none', item: 'none', hidden: false,
    faceReaction: {
      blink, happy: !focused, expression: focused ? 'focused' : undefined,
      questioning: equip > .065 && equip < .293, mouth: leap > .44 || pop > .67 || flourish > .81 ? .82 : 0,
    },
  };
  const hands = ([-1, 1] as const).map((side) => {
    const right = side === 1;
    const clock = time + side * .72;
    const reveal = motion === 'equip' ? smoothstep(t, right ? .288 : .231, right ? .478 : .421) : 1;
    const burst = accent(equip, right ? .285 : .228, right ? .48 : .423, .781);
    const wave = Math.sin(3 * time + side * .58);
    const pump = leap * (.86 + .14 * side * bounce);
    const tall = id === 'sun' || id === 'magnet' || id === 'frost';
    const original = id === 'bare';
    const offset = original ? 0 : reveal;
    let x = 1.136 + .234 * offset + .041 * Math.cos(clock) + .17 * pop;
    let y = .987 + .207 * offset + .082 * Math.sin(clock) + .079 * side;
    let z = .427 + .32 * offset + .078 * Math.sin(clock * 2);
    let pitch = -.22 * offset + .056 * Math.cos(clock);
    let yaw = -.138 + side * .16;
    let roll = -.183 + .084 * Math.cos(clock);
    let curl = heavy ? .82 : tall ? .16 : .43;
    let power = flourish;
    let scale = 1;
    if (id === 'cannon' && right) {
      yaw = -.50 + .09 * bounce + .27 * flourish;
      pitch = -.103 - .4 * pop - .61 * pump;
      z += .23;
    }
    if (original) {
      y += (right ? 1.16 + wave * .19 : .2) * flourish;
      x += (right ? .24 * wave + .21 : .2) * flourish;
      roll += wave * flourish;
    } else if (boxing) {
      const jab = right ? hitB : hitA;
      const salute = right ? accent(action, .57, .781, 1) : 0;
      x += (right ? .028 : -.422) * jab + .18 * salute;
      y += .37 * brace + .195 * flourish + .244 * jab + .895 * salute;
      z += .876 * jab + .18 * flourish;
      pitch += .13 * jab + .19 * salute;
      yaw += .25 * jab + 2.981 * salute;
      roll += .44 * jab + .49 * wave * salute;
      curl += .55 * (brace + flourish) - .5 * salute;
      power = jab;
      scale += .263 * jab;
    } else if (heavy) {
      const slam = accent(action, .255, .438, .711);
      const rebound = accent(action, .431, .664, .996);
      x += .35 * brace - .86 * slam + .31 * rebound;
      y += .28 * brace - .017 * slam + .795 * rebound;
      z += .73 * slam + .21 * rebound;
      roll += 1.22 * slam - .32 * rebound;
      yaw -= .13 * slam;
      power = accent(action, .359, .457, .759);
      curl += .2 * slam;
    } else if (id === 'cannon') {
      const shine = accent(action, .275, .527, .841);
      y += right ? .534 * flourish : .22 * brace - .138 * flourish;
      x += right ? .329 * shine : .25 * shine;
      z += right ? .689 * shine - .281 * brace : 0;
      pitch += right ? .12 * shine - .461 * brace : 0;
      roll += .42 * shine;
      power = right ? shine : 0;
      scale += right ? .123 * shine : 0;
    } else if (id === 'frost') {
      const sweep = accent(action, right ? .28 : .16, right ? .578 : .432, .942);
      x += .506 * sweep - .322 * brace;
      y += .632 * sweep + .307 * brace;
      z += .354 * sweep + .332 * brace;
      roll += .571 * brace - .741 * sweep;
      curl += .58 * brace - .18 * sweep;
      power = sweep;
    } else if (id === 'bloom') {
      const reach = accent(action, right ? .23 : .108, right ? .593 : .451, .963);
      x += .288 * reach;
      y += 1.073 * reach - .26 * brace;
      roll += .176 * wave * reach;
      pitch += .33 * reach;
      curl += .46 * brace - .244 * reach;
      power = reach;
    } else if (id === 'sun') {
      const orbit = tau * smoothstep(action, .13, .889);
      x += (.208 + .244 * Math.cos(orbit)) * flourish;
      y += (.72 + .697 * side * Math.sin(orbit)) * flourish - .198 * brace;
      z += .365 * side * Math.cos(orbit) * flourish;
      roll += .23 * Math.cos(orbit) * flourish;
      pitch += .173 * flourish;
      curl += .506 * brace - .157 * flourish;
    } else if (id === 'magnet') {
      x += .352 * brace - .095 * flourish;
      y += .321 * flourish + .283 * side * wave * flourish;
      z += .644 * flourish;
      roll += 1.548 * flourish;
      curl += .623 * flourish;
    }
    y += .465 * pop - .146 * brace + (tall ? 1.13 : 1.39) * pump;
    x += .201 * pump;
    roll += -.271 * pop + pump * (.215 * wave - .123);
    pitch += .165 * pump;
    scale += .172 * burst;
    curl += .136 * Math.sin(clock) - .237 * pop - .224 * pump;
    pose[right ? 'rightHand' : 'leftHand'] = joint(side * (x - 1.15), y - .98, z - .4, pitch, side * yaw, side * roll);
    return { clock, side, scale, reveal, burst, curl: MathUtils.clamp(curl, 0, 1), power: Math.max(power, pop * .45, leap * .58) };
  });
  return { pose, hands, leap };
}
