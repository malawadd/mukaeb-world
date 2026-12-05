import { box, palette, placeBoxes, shade, type CubeArt } from './cubeArt';
import { DRIVER_SEAT } from '../sim/lifeLayout';
import { groundHeight } from '../sim/terrain';

type VehicleArtPose = { x: number; y: number; z: number; yaw: number; speed: number };
const { timber, rust, ivory, salt, ink, teal, jade, amber } = palette;

function horseParts(color: number, stride: number, simplified: boolean) {
  const bob = Math.abs(stride) * .062;
  const coat = shade(color, .79);
  const parts = [
    box(0, .52 + bob, 0, .85, .80, 1.75, color),
    box(0, .79 + bob, .53, .62, .94, .58, color),
    box(0, 1.48 + bob, .85, .59, .54, .87, color),
    box(0, 1.41 + bob, 1.29, .49, .33, .30, coat),
    box(0, .74 + bob, -1.01, .19, .34, .51, coat),
    box(0, 1.22 + bob, -.07, .88, .15, .68, rust),
    box(0, 1.33 + bob, -.09, .59, .10, .50, timber),
  ];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const swing = stride * side * end;
      parts.push(box(side * .31, Math.max(0, swing * .28), end * .59 + swing * .18, .24, .65, .25, coat));
      if (!simplified) parts.push(box(side * .31, Math.max(0, swing * .28), end * .59 + swing * .18 + .028, .25, .13, .28, ink));
    }
    if (!simplified) {
      parts.push(box(side * .19, 1.95 + bob, .60, .12, .30, .15, coat));
      parts.push(box(side * .298, 1.78 + bob, .99, .027, .10, .11, ink));
      parts.push(box(side * .34, 1.49 + bob, .98, .033, .075, .50, amber));
      parts.push(box(side * .39, .70 + bob, .09, .045, .58, .14, ivory));
    }
  }
  if (!simplified) parts.push(box(0, 1.87 + bob, .47, .16, .16, .58, coat));
  return parts;
}

function wagonParts(color: number, wheelPhase: number, passenger: boolean, simplified: boolean) {
  const parts = [
    box(0, .58, -.77, 1.68, .26, 2.32, timber),
    box(0, .84, -.80, 1.41, .22, 2.17, timber),
    box(0, .98, -.39, 1.48, .28, .38, ivory),
    box(0, .60, .93, .14, .16, 1.79, timber),
    box(0, .84, -1.85, 1.66, .59, .14, color),
  ];
  for (const side of [-1, 1]) {
    parts.push(box(side * .78, .83, -.93, .18, .56, 1.88, color));
    parts.push(box(side * .81, 1.36, -.91, .21, .097, 1.95, salt));
    parts.push(box(side * .95, .075, -.78, .22, .99, .99, ink));
    parts.push(box(side * 1.078, .228, -.78, .06, .67, .67, timber));
    parts.push(box(side * 1.117, .437, -.78, .062, .25, .25, ivory, wheelPhase));
    if (passenger) parts.push(box(side * .71, 1.45, -1.70, .12, .95, .13, timber));
  }
  if (passenger) {
    parts.push(box(0, 2.38, -1.19, 1.69, .14, 1.41, teal));
    parts.push(box(0, 2.52, -1.19, 1.44, .13, 1.31, jade));
    parts.push(box(0, 2.65, -1.19, 1.21, .08, 1.20, color));
    const { x, y, z } = DRIVER_SEAT;
    parts.push(box(x, y - .23, z, .48, .25, .28, timber));
    parts.push(box(x, y - .08, z, .98, .12, .44, ivory));
    parts.push(box(x, y - .28, z + .37, .75, .09, .24, timber));
  } else if (!simplified) {
    parts.push(box(-.40, 1.04, -1.32, .56, .44, .66, 0xb39059));
    parts.push(box(.28, 1.05, -1.35, .46, .56, .46, 0x947454));
    parts.push(box(.28, 1.23, -1.35, .48, .075, .47, ivory));
  }
  return parts;
}

export function paintVehicle(target: CubeArt[], pose: VehicleArtPose, variant: 'horse' | 'cart' | 'shuttle', time: number, reduced: boolean,
  tone = 0xb7754b, simplified = false) {
  const stride = reduced ? 0 : Math.sin(time * (pose.speed > 9 ? 12 : 8)) * Math.min(1, Math.abs(pose.speed) * .23);
  if (variant === 'horse') {
    placeBoxes(target, pose, horseParts(tone, stride, simplified));
    return;
  }
  const wheelPhase = reduced ? 0 : time * Math.min(9, Math.abs(pose.speed));
  placeBoxes(target, pose, wagonParts(variant === 'shuttle' ? jade : tone, wheelPhase, variant === 'shuttle', simplified));
  const offset = 2.05;
  const horseX = pose.x + Math.sin(pose.yaw) * offset, horseZ = pose.z + Math.cos(pose.yaw) * offset;
  const horse = { ...pose, x: horseX, y: groundHeight(horseX, horseZ), z: horseZ };
  const coat = variant === 'shuttle' ? 0x9b8364 : 0xb78157;
  placeBoxes(target, horse, horseParts(coat, stride, simplified));
}

export function paintWindframe(target: CubeArt[], pose: VehicleArtPose, time: number, reduced: boolean) {
  const flex = reduced ? 0 : Math.sin(time * 8) * .075;
  const parts = [box(0, .49, -.53, .44, .84, .28, ink), box(0, 1.31, -.58, 5.3, .13, .17, amber)];
  for (const side of [-1, 1]) {
    parts.push(box(side * 1.30, 1.43 + flex, -.57, 2.2, .14, 1.19, teal, side * .22));
    parts.push(box(side * 2.05, 1.54 + flex * 2, -.72, 1.08, .11, .82, jade, side * .42));
    parts.push(box(side * 2.60, 1.59 + flex * 3, -.75, .33, .13, .40, ivory, side * .54));
    parts.push(box(side * .33, .91, -.69, .14, .65, .28, timber));
  }
  placeBoxes(target, pose, parts);
}
