import { MathUtils } from 'three';
import { joint, type ResolvedPose } from '../../character/animations/model';
import { tau } from './forms';
import { boxing } from './boxing';
import { enchantment } from './enchantment';
import { stagePose } from './stagePose';
import { blendWrist, restingWrist, wrist, wristRotation } from './wrist';

const { lerp, smoothstep } = MathUtils;
function accent(t: number, start: number, top: number, end: number) {
  return smoothstep(t, start, top) * (1 - smoothstep(t, top, end));
}

export function poseAt(id: string, motion: string, t: number) {
  const combo = id === 'gloves' && motion === 'action';
  const staged = combo || motion === 'attack' || motion === 'special';
  const frame = basePose(id, staged ? 'idle' : motion, t);
  if (staged) {
    const stage = stagePose(frame, motion, t);
    if (id === 'gloves') boxing(stage);
    else enchantment(id, stage);
  }
  for (const hand of frame.hands) {
    const joint = hand.side < 0 ? frame.pose.leftHand : frame.pose.rightHand;
    joint.rotation = wristRotation(hand.side, hand.wrist);
  }
  return frame;
}

function basePose(id: string, motion: string, t: number) {
  const time = t * tau;
  const action = motion === 'action' ? t : 0;
  const equip = motion === 'equip' ? t : 0;
  const cheer = motion === 'celebrate' ? t : 0;
  const bounce = Math.sin(time);
  const leap = Math.sin(tau * cheer) ** 2;
  const brace = accent(action, 0, .16, .33) + accent(equip, .07, .26, .41);
  const pop = accent(equip, .25, .51, .94);
  const flourish = accent(action, .14, .49, .94);
  const acting = smoothstep(action, 0, .193) * (1 - smoothstep(action, .731, 1));
  const showing = smoothstep(equip, .074, .434) * (1 - smoothstep(equip, .58, 1));
  const cheering = smoothstep(cheer, 0, .206) * (1 - smoothstep(cheer, .789, 1));
  const raised = acting + showing + cheering;
  const heavy = id === 'gauntlets';
  const lean = id === 'cannon' ? -flourish : 0;
  const turn = .122 + .046 * bounce + .086 * lean;
  const rocking = leap * .135 * Math.sin(time) + .079 * flourish;
  const lift = .037 * bounce - .15 * brace + .145 * pop + .432 * leap + .133 * flourish;
  const blink = Math.round(8 * accent(t, .795, .821, .852)) / 8;
  const focused = (heavy || id === 'cannon') && action > .12 && action < .74;
  const pose: ResolvedPose = {
    body: joint(.088 * lean, lift, -.07 * brace, .03 + .102 * brace - .09 * pop, -.18 * lean, rocking - .075 * lean),
    leftCoat: joint(0, 0, 0, 0, 0, -.055 - leap * .22 - .083 * flourish),
    rightCoat: joint(0, 0, 0, 0, 0, .055 + leap * .22 + .083 * flourish),
    leftFoot: joint(-.06 * leap, .462 * leap, .034 + .11 * lean, .32 * leap, -.1, -.075 - .24 * leap),
    rightFoot: joint(.06 * leap, .462 * leap, .034 - .11 * lean, -.44 * leap, .1, .075 + .24 * leap),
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
    let pitch = .19 * offset + .056 * Math.cos(clock);
    let twist = .42 + .09 * Math.sin(clock);
    let roll = -.183 + .084 * Math.cos(clock);
    let curl = heavy ? .82 : tall ? .16 : .43;
    let power = flourish;
    let scale = 1;
    if (id === 'cannon' && right) {
      twist = -.5 + .09 * bounce + .27 * flourish;
      pitch = -.103 - .4 * pop - .61 * pump;
      z += .23;
    }
    if (original) {
      twist = .1 + .32 * wave * flourish;
      y += (right ? 1.16 + wave * .19 : .2) * flourish;
      x += (right ? .24 * wave + .21 : .2) * flourish;
      roll += wave * flourish;
    } else if (heavy) {
      const slam = accent(action, .255, .438, .711);
      const rebound = accent(action, .431, .664, .996);
      x += .35 * brace - 1.008 * slam + .31 * rebound;
      y += .28 * brace - .017 * slam + .795 * rebound;
      z += .73 * slam + .21 * rebound;
      roll += 1.75 * slam - .32 * rebound;
      pitch *= 1 - slam;
      twist += .65 * brace - .41 * slam;
      power = accent(action, .359, .457, .759);
      curl += .2 * slam;
    } else if (id === 'cannon') {
      const shine = accent(action, .275, .527, .841);
      y += right ? .534 * flourish : .22 * brace - .138 * flourish;
      x += right ? .329 * shine : .25 * shine;
      z += right ? .689 * shine - .281 * brace : 0;
      pitch += right ? .12 * shine - .461 * brace : 0;
      if (!right) {
        pitch += 1.97 * shine;
        twist += 1.41 * shine;
      }
      roll += .42 * shine;
      power = right ? shine : 0;
      scale += right ? .123 * shine : 0;
    } else if (id === 'frost') {
      const sweep = accent(action, right ? .28 : .16, right ? .578 : .432, .942);
      x += .506 * sweep - .322 * brace;
      y += .632 * sweep + .307 * brace;
      z += .354 * sweep + .332 * brace;
      roll += .571 * brace - .741 * sweep;
      pitch += .44 * brace + .34 * sweep;
      twist += .623 * brace - .26 * sweep;
      curl += .58 * brace - .18 * sweep;
      power = sweep;
    } else if (id === 'bloom') {
      const reach = accent(action, right ? .23 : .108, right ? .593 : .451, .963);
      x += .288 * reach;
      y += 1.073 * reach - .26 * brace;
      roll += .176 * wave * reach;
      pitch += .888 * brace - .256 * reach;
      twist += 1.09 * brace + .398 * wave * reach;
      curl += .46 * brace - .244 * reach;
      power = reach;
    } else if (id === 'sun') {
      const orbit = tau * smoothstep(action, .13, .889);
      x += (.208 + .244 * Math.cos(orbit)) * flourish;
      y += (.72 + .697 * side * Math.sin(orbit)) * flourish - .198 * brace;
      z += .365 * side * Math.cos(orbit) * flourish;
      roll += .23 * Math.cos(orbit) * flourish;
      pitch += .435 * Math.cos(orbit) * flourish;
      twist += .524 * side * Math.sin(orbit) * flourish;
      curl += .506 * brace - .157 * flourish;
    } else if (id === 'magnet') {
      x += .352 * brace - .095 * flourish;
      y += .321 * flourish + .283 * side * wave * flourish;
      z += .644 * flourish;
      roll += 1.743 * flourish;
      pitch *= 1 - flourish;
      twist += .55 * brace - .42 * flourish;
      curl += .623 * flourish;
    }
    y += .465 * pop - .146 * brace + (tall ? 1.13 : 1.39) * pump;
    x += .201 * pump;
    roll += -.271 * pop + pump * (.215 * wave - .123);
    pitch += .255 * (1 - pump) * cheering;
    twist += .327 * wave * pump;
    scale += .172 * burst;
    curl += .136 * Math.sin(clock) - .237 * pop - .224 * pump;
    const restX = 1.115 + (heavy ? .258 : .205) * offset + .028 * Math.cos(clock);
    const restY = .826 + (tall ? .18 : .063) * offset + .044 * Math.sin(clock) + .014 * side;
    const restZ = .252 + .031 * side + .059 * Math.sin(2 * clock);
    const restCurl = (heavy ? .543 : tall ? .142 : .247) + .034 * Math.sin(clock);
    const relaxed = restingWrist(id, side, clock);
    const rest = reveal < 1 ? blendWrist(restingWrist('bare', side, clock), relaxed, reveal) : relaxed;
    pose[right ? 'rightHand' : 'leftHand'] = joint(
      side * (lerp(restX, x, raised) - 1.15), lerp(restY, y, raised) - .98, lerp(restZ, z, raised) - .4,
    );
    return {
      clock, side, scale, reveal, burst, curl: lerp(restCurl, MathUtils.clamp(curl, 0, 1), raised),
      wrist: blendWrist(rest, wrist(pitch, twist, -roll, .175 * wave * pop), raised),
      power: Math.max(power, pop * .45, leap * .58),
    };
  });
  return { pose, hands, leap };
}
