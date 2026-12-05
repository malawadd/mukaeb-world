import { getClip } from '../../character/animations/catalog';
import { FPS, joint, jointChannels, sampleClip, sampleTravel, type Joint, type ResolvedPose, type Vec3 } from '../../character/animations/model';
import { animationJointRests } from '../../character/animations/rig';
import { babyReveal, ease, fatherBlocking, localToWorld, mix, motherMark, swaddleGrip, swaddlePoint, vecMix, worldToLocal, type Placement, type swaddleBlocking } from './blocking';

const idle = getClip('idle')!;
const walk = getClip('walk')!;
const run = getClip('run')!;
const brake = getClip('brake')!;
const runTravel = sampleTravel(run, run.frames)[2];
const walkTravel = sampleTravel(walk, walk.frames)[2];
const neutral = sampleClip(idle, 0);

type Hand = 'leftHand' | 'rightHand';
type Baby = ReturnType<typeof swaddleBlocking>;

function blendJoint(a: Joint, b: Joint, weight: number): Joint {
  return { position: vecMix(a.position, b.position, weight), rotation: vecMix(a.rotation, b.rotation, weight) };
}

function blendPose(a: ResolvedPose, b: ResolvedPose, weight: number): ResolvedPose {
  if (weight <= 0) return a;
  if (weight >= 1) return b;
  const pose = { ...(weight < .5 ? a : b), turn: mix(a.turn, b.turn, weight) };
  for (const channel of jointChannels) pose[channel] = blendJoint(a[channel], b[channel], weight);
  return pose;
}

function palmAt(placement: Placement, hand: Hand, target: Vec3, pitch: number, roll: number): Joint {
  const [x, y, z] = worldToLocal(placement, target);
  const rest = animationJointRests[hand];
  return joint(x - rest[0], y - rest[1], z - rest[2], pitch, 0, roll);
}

export function motherPose(seconds: number, baby: Baby, reduced: boolean): ResolvedPose {
  const breath = reduced ? 0 : Math.sin(seconds * 2.55) * .032;
  const sits = ease(seconds, 13.7, 20.4);
  const closeness = ease(seconds, 43.7, 47.2);
  const strain = ease(seconds, 8, 16.2) * (1 - ease(seconds, 16.6, 19));
  const settle = ease(seconds, babyReveal - .82, babyReveal);
  const hold = (hand: Hand, side: -1 | 1) => palmAt(motherMark, hand, swaddleGrip(baby, side), -.27, side * .42);
  const left = joint(.34 - strain * .10, -.17 + breath, .32, .06, .03, -.23);
  const right = joint(-.37 + strain * .07, -.22 + breath, .29, .05, -.08, .23);
  return {
    ...neutral,
    body: joint(.03 - .25 * sits - .12 * closeness, -.39 + .28 * sits + .082 * closeness + breath + strain * .038, -.14 + .10 * sits,
      -.61 + .49 * sits - strain * .10, .02 + .14 * closeness, -.035 + .10 * sits + closeness * .06),
    leftHand: blendJoint(left, hold('leftHand', -1), settle),
    rightHand: blendJoint(right, hold('rightHand', 1), settle),
    leftFoot: joint(-.10, .32 - sits * .30, .54, -.58 + sits * .32, .06),
    rightFoot: joint(.07, .32 - sits * .27, .47, -.51 + sits * .30, -.06),
    leftCoat: joint(0, 0, 0, -.40 + sits * .26, 0, -.08),
    rightCoat: joint(0, 0, 0, -.40 + sits * .26, 0, .08),
    face: strain > .35 ? 'effort' : seconds < 17.45 ? 'hurt' : !reduced && seconds % 4.7 > 4.57 ? 'blink' : 'happy',
  };
}

export function fatherPose(seconds: number, dad: ReturnType<typeof fatherBlocking>, baby: Baby, reduced: boolean): ResolvedPose {
  const breath = reduced ? 0 : Math.sin(seconds * 2.15) * .024;
  const door = ease(seconds, 30.8, 31.4) * (1 - ease(seconds, 31.9, 32.35));
  const walking = (1 - ease(seconds, 32.25, 33.05)) * ease(seconds, 31.05, 31.35);
  const running = ease(seconds, 35.35, 35.7) * (1 - ease(seconds, 37.35, 38.2));
  const braking = ease(seconds, 37.35, 37.85) * (1 - ease(seconds, 38.12, 38.65));
  const kneel = ease(seconds, 39.85, 42.8);
  const hug = ease(seconds, 44.15, 46.8);
  const alongside: ResolvedPose = {
    ...neutral,
    body: joint(-.06 - hug * .11, -.05 - .40 * kneel + breath, .045 + kneel * .07,
      .08 + .035 * kneel, -.045 + hug * .12, .11 + hug * .08),
    leftFoot: joint(-.09, -.07 * kneel, .23 * kneel, -.12 * kneel),
    rightFoot: joint(.14, .04 * kneel, -.39 * kneel, .53 * kneel),
    leftHand: joint(.48, .06, .27, .06, .04, -.29),
    rightHand: joint(-.49, .04, .22, .12, -.04, .25),
    leftCoat: joint(0, -.01, 0, -.20 * kneel, .05),
    rightCoat: joint(0, -.01, 0, -.25 * kneel, -.05),
    face: seconds >= 38.2 ? 'happy' : 'focused',
  };
  const stroll = sampleClip(walk, dad.distance / (walkTravel * dad.scale) * walk.frames);
  const rush = sampleClip(run, dad.distance / (runTravel * dad.scale) * run.frames);
  const stop = sampleClip(brake, (seconds - 37.35) * FPS);
  const gait = blendPose(blendPose(blendPose(alongside, stroll, walking), rush, running), stop, braking);
  if (door > 0) {
    const { body, leftHand, rightHand } = gait;
    gait.body = blendJoint(body, joint(0, -.57, .04, .21), door);
    gait.leftHand = blendJoint(leftHand, joint(.49, .13, -.12, .10), door);
    gait.rightHand = blendJoint(rightHand, joint(-.51, .12, -.10, -.10), door);
  }
  const shoulder = localToWorld(motherMark, [.64, 1.79, .09]);
  const blanket = swaddlePoint(baby, [.31, -.21, .18]);
  return {
    ...gait,
    leftHand: blendJoint(gait.leftHand, palmAt(dad, 'leftHand', shoulder, -.12, -.56), hug),
    rightHand: blendJoint(gait.rightHand, palmAt(dad, 'rightHand', blanket, -.22, .40), hug),
  };
}

export const lanternAnchor: Vec3 = [0, 1.09, .98];

export function childPose(placement: Placement, moving: boolean, holding: boolean, elapsed: number): ResolvedPose {
  const secondsPerStride = runTravel * placement.scale / 2.25;
  const pose = moving ? sampleClip(run, elapsed / secondsPerStride * run.frames) : sampleClip(idle, elapsed * FPS);
  const tilt = pose.body.rotation;
  return {
    ...pose,
    body: { ...pose.body, rotation: [tilt[0] * .61, tilt[1], tilt[2] * .66] },
    leftHand: holding ? palmAt(placement, 'leftHand', localToWorld(placement, [-.27, 1.11, .97]), -.21, -.30) : pose.leftHand,
    rightHand: holding ? palmAt(placement, 'rightHand', localToWorld(placement, [.27, 1.11, .97]), -.21, .30) : pose.rightHand,
  };
}

export function parentIdle(seconds: number, mother: boolean, reduced: boolean): ResolvedPose {
  const pose = sampleClip(idle, reduced ? 0 : seconds * (mother ? 21 : 24));
  return {
    ...pose,
    leftHand: joint(mother ? .58 : .34, .02, .22),
    rightHand: joint(mother ? -.58 : -.34, -.02, .14),
    face: pose.face === 'blink' ? 'blink' : 'happy',
  };
}
