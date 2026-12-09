import { supportBelow } from '../sim/spineSurfaces';
import type { Position } from '../sim/types';
import type { DistrictCrew, DistrictDesign } from './model';
import { districtStation, stationPosition } from './simulation';

export function crewPose(design: DistrictDesign, crew: DistrictCrew, tick: number, phase: number) {
  const at = districtStation(design, crew.station);
  const alternate = districtStation(design, crew.alternate);
  const base = stationPosition(at), next = stationPosition(alternate);
  const shift = (phase < .34 || phase >= .81) && (at.zone ?? 'basin') === (alternate.zone ?? 'basin')
    && Math.hypot(next.x - base.x, next.z - base.z) <= 5 && Math.abs(next.y - base.y) < .40;
  const post = shift ? next : base;
  const character = [...crew.id].reduce((value, letter) => value + letter.charCodeAt(0), 0);
  const work = (tick + character * 17) % 900 / 900;
  const walking = work >= .57 && work < .77;
  const amount = walking ? 1.04 - Math.abs(work - .67) * 6.6 : .39;
  const side = character % 2 === 0 ? 1 : -1;
  const point: Position = { ...post, x: post.x + side * amount, z: post.z - .94 };
  const zone = at.zone ?? 'basin';
  const floor = supportBelow(zone, point.x, point.z, point.y + .24).y;
  if (Math.abs(floor - point.y) <= .32) point.y = floor;
  else { point.x = post.x; point.z = post.z; }
  return { ...point, yaw: Math.atan2(post.x - point.x, post.z - point.z), zone, walking, working: work < .57 };
}
