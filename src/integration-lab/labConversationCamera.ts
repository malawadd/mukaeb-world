import type { GroundPoint } from '../playground/world';
import type { PlazaStation } from './labRender';

const faceWidth = 1.35;
const faceHeight = 1.79;
const eyeHeight = 1.84;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const shopPanelWidth = (viewportWidth: number) => Math.min(820, viewportWidth * .57);
export const shopPanelStacks = (viewportWidth: number) => viewportWidth <= 760;

export function conversationCamera(player: GroundPoint, station: PlazaStation,
  { width, height }: { width: number; height: number }, shopWorkspace = false) {
  const narrow = shopWorkspace ? shopPanelStacks(width) : width <= 620;
  const aspect = width / height;
  const fov = narrow ? 64 : 54;
  const panel = shopWorkspace ? shopPanelWidth(width) : Math.min(412, width * .48);
  const available = width - panel - clamp(width * .022, 11, 32);
  const frameX = narrow ? .5 : available / width / 2;
  const frameY = narrow ? shopWorkspace ? .19 : .28 : .51;
  const heightFraction = narrow ? shopWorkspace ? .17 : .24 : .56;
  const widthFraction = narrow ? .73 : available / width * .8;
  const aperture = Math.tan(fov * Math.PI / 360);
  const halfFace = faceWidth / 2;
  const halfSubject = station.guildCostume ? .86 : halfFace;
  const closest = shopWorkspace ? 3.9 : station.guildCostume ? 3.25 : 2.28;
  const distance = Math.max(closest,
    halfSubject / (aperture * Math.min(heightFraction, widthFraction * aspect)));

  // Guild portraits stay aligned with the public side of each work bay.
  const forward = station.portraitYaw ?? station.yaw ?? 0;
  const approach = Math.hypot(player.x - station.x, player.z - station.z) > .05
    ? Math.atan2(player.x - station.x, player.z - station.z)
    : forward;
  const turn = Math.atan2(Math.sin(approach - forward), Math.cos(approach - forward));
  const range = station.portraitYaw === undefined ? .32 : .09;
  const yaw = forward + clamp(turn, -range, range);
  const frontX = Math.sin(yaw), frontZ = Math.cos(yaw);
  const centerDistance = distance + halfFace;
  const side = (1 - 2 * frameX) * distance * aperture * aspect;
  const rise = (2 * frameY - 1) * distance * aperture;
  return {
    fov, yaw,
    eye: { x: station.x + frontX * centerDistance, y: eyeHeight, z: station.z + frontZ * centerDistance },
    aim: {
      x: station.x + frontX * halfFace + frontZ * side, y: (station.guildCostume ? 1.62 : faceHeight) + rise,
      z: station.z + frontZ * halfFace - frontX * side,
    },
  };
}

export function blocksPortrait(point: GroundPoint, eye: GroundPoint, station: GroundPoint) {
  const dx = station.x - eye.x, dz = station.z - eye.z;
  const along = (point.x - eye.x) * dx + (point.z - eye.z) * dz;
  if (along <= -.45 || along >= dx * dx + dz * dz) return false;
  const across = (point.x - eye.x) * dz - (point.z - eye.z) * dx;
  return Math.abs(across) < Math.hypot(dx, dz) * 1.15;
}
