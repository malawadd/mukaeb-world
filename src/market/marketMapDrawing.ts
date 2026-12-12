import type { GroundPoint } from '../playground/world';
import type { MarketWaypoint } from './guild/guildLayout';
import { guildMainApproach, marketBounds, marketLandmarks, marketObstacles, marketPalms, marketWalkZones, meetingTables, townRoads } from './marketLayout';
import type { MarketRoute } from './marketRoute';
import { marketCourts } from './marketDistricts';
import { allMarketPlaces } from './marketWorld';

export type MapPlayer = GroundPoint & { yaw: number };
export const mapSizes = { compass: { width: 176, height: 176, margin: 21 }, chart: { width: 622, height: 438, margin: 26 } };
export type MapVariant = keyof typeof mapSizes;

export function marketMapPoint({ x, z }: GroundPoint, variant: MapVariant) {
  const { width, height, margin } = mapSizes[variant];
  const { minX, maxX, minZ, maxZ } = marketBounds;
  const spanX = maxX - minX, spanZ = maxZ - minZ;
  const scale = Math.min((width - 2 * margin) / spanX, (height - 2 * margin) / spanZ);
  return {
    x: width / 2 + (x - (minX + maxX) / 2) * scale,
    y: height / 2 + (z - (minZ + maxZ) / 2) * scale,
  };
}

type Area = GroundPoint & { w: number; d: number };
const hues = { walk: '#304e49', walls: '#192f31', road: '#55655a', avenue: '#8a714c',
  guild: '#385a78', bank: '#6e5739', water: '#529f93', boundary: '#859988', route: '#f6cf87', pin: '#ffdf9d' };
const { guildEntrance, guildHall, hall, waterCourt } = marketLandmarks;

function fillArea(ctx: CanvasRenderingContext2D, area: Area, variant: MapVariant, tone: string, stroke?: string) {
  const corner = marketMapPoint({ x: area.x - area.w / 2, z: area.z - area.d / 2 }, variant);
  const end = marketMapPoint({ x: area.x + area.w / 2, z: area.z + area.d / 2 }, variant);
  ctx.fillStyle = tone;
  ctx.fillRect(corner.x, corner.y, end.x - corner.x, end.y - corner.y);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.strokeRect(corner.x, corner.y, end.x - corner.x, end.y - corner.y);
  }
}

export function drawMarketMapBase(ctx: CanvasRenderingContext2D, variant: MapVariant) {
  const { width, height } = mapSizes[variant];
  ctx.fillStyle = '#152523';
  ctx.fillRect(0, 0, width, height);
  if (variant === 'chart') {
    for (let i = 11; i < width; i += 24) {
      ctx.fillStyle = '#bbd6af0c';
      ctx.fillRect(i, 0, 1, height);
      ctx.fillRect(0, i, width, 1);
    }
  }
  ctx.lineWidth = variant === 'chart' ? 1.5 : 1.25;
  for (const area of marketWalkZones) fillArea(ctx, area, variant, hues.walk, hues.boundary);
  for (const area of marketWalkZones) fillArea(ctx, area, variant, hues.walk);
  ctx.lineWidth = 1;
  for (const road of townRoads) fillArea(ctx, road, variant, hues.road);
  for (const road of guildMainApproach) fillArea(ctx, road, variant, hues.avenue);
  fillArea(ctx, guildHall, variant, hues.guild, '#d8c692');
  fillArea(ctx, { ...guildHall, w: 5.25, d: guildHall.d - 2 }, variant, '#527890');
  for (const solid of marketObstacles) fillArea(ctx, solid, variant, hues.walls, variant === 'chart' ? '#536256' : undefined);
  fillArea(ctx, hall, variant, hues.bank, '#aaa171');
  fillArea(ctx, waterCourt, variant, hues.water, '#79aaa3');
  if (variant === 'chart') {
    for (const [x, z] of marketPalms) {
      const at = marketMapPoint({ x, z }, variant);
      diamond(ctx, at.x, at.y, 3.4, '#80aa70');
    }
    for (const spot of meetingTables) {
      fillArea(ctx, { ...spot, w: 4.6, d: 2.26 }, variant, '#98523f', '#e1af72');
    }
    for (const area of [guildHall, hall]) {
      const p = marketMapPoint(area, variant);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.strokeStyle = '#ffe1a578';
      for (let i = 0; i < 2; i++) {
        ctx.strokeRect(-12, -12, 24, 24);
        ctx.rotate(Math.PI / 4);
      }
      ctx.restore();
    }
  }
  const door = marketMapPoint(guildEntrance, variant);
  const span = variant === 'chart' ? 12 : 4;
  ctx.fillStyle = '#e3bd80';
  ctx.fillRect(door.x - span / 2, door.y - 1, span, variant === 'chart' ? 3 : 2);
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius, y);
  ctx.lineTo(x, y + radius);
  ctx.lineTo(x - radius, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#172925';
  ctx.stroke();
}

function paintRoute(ctx: CanvasRenderingContext2D, route: MarketRoute, variant: MapVariant) {
  const first = marketMapPoint(route.points[0], variant);
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (const point of route.points.slice(1)) {
    const target = marketMapPoint(point, variant);
    ctx.lineTo(target.x, target.y);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = variant === 'chart' ? 6 : 3.5;
  ctx.strokeStyle = '#2d2719cf';
  ctx.stroke();
  ctx.lineWidth = variant === 'chart' ? 3.1 : 1.9;
  ctx.strokeStyle = hues.route;
  ctx.stroke();
}

function mapLabel(ctx: CanvasRenderingContext2D, name: string, point: GroundPoint, color: string, fontSize = 14) {
  const { x, y } = marketMapPoint(point, 'chart');
  ctx.font = `600 ${fontSize}px "Space Grotesk Variable", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#162a27';
  ctx.lineWidth = 3;
  ctx.strokeText(name, x, y);
  ctx.fillStyle = color;
  ctx.fillText(name, x, y);
}

export function drawMarketMapOverlay(ctx: CanvasRenderingContext2D, variant: MapVariant, player: MapPlayer,
  waypoint: MarketWaypoint | null, route: MarketRoute | null, objective: GroundPoint | null) {
  const expanded = variant === 'chart';
  if (expanded) {
    mapLabel(ctx, 'Town Bank', { ...hall, z: hall.z - 2.15 }, '#f2d39c', 13);
    mapLabel(ctx, 'Traders Guild', { x: guildHall.x, z: guildHall.z - guildHall.d / 2 - 1.81 }, '#ffe1a5', 15);
    mapLabel(ctx, 'Guild Court', marketCourts[0], '#e2c9e5');
    mapLabel(ctx, 'Glassworks', { x: -31.9, z: 2.2 }, '#b9e3d4', 13);
    mapLabel(ctx, 'Copper Weighyard', { x: 31.8, z: 7 }, '#edc291', 13);
    mapLabel(ctx, 'Loom Court', { x: -.5, z: 24.4 }, '#efd2e2', 13);
    mapLabel(ctx, 'Market Square', { x: -.65, z: 3.4 }, '#e3d1ab', 13);
    mapLabel(ctx, 'Caravan Gate', { x: .4, z: 16.35 }, '#e3d1ab', 12);
  }
  if (route && route.points.length > 1) paintRoute(ctx, route, variant);
  for (const place of allMarketPlaces) {
    const { x, y } = marketMapPoint(place, variant);
    diamond(ctx, x, y, place.kind === 'guild' ? (expanded ? 4.2 : 2.4) : (expanded ? 5.6 : 3.5),
      `#${place.color.toString(16).padStart(6, '0')}`);
  }
  const goal = waypoint ?? objective;
  if (goal && (route || !waypoint)) {
    const { x, y } = marketMapPoint(route?.points.at(-1) ?? goal, variant);
    ctx.beginPath();
    ctx.arc(x, y, waypoint ? (expanded ? 9 : 6) : (expanded ? 8 : 6), 0, Math.PI * 2);
    ctx.strokeStyle = hues.pin;
    ctx.lineWidth = waypoint ? 2 : 1.3;
    ctx.stroke();
    if (waypoint) diamond(ctx, x, y, expanded ? 4.3 : 3.1, hues.pin);
  }
  const { x, y } = marketMapPoint(player, variant);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI - player.yaw);
  const arrow = expanded ? 10 : 7;
  ctx.beginPath();
  ctx.moveTo(0, -arrow);
  ctx.lineTo(.65 * arrow, .7 * arrow);
  ctx.lineTo(0, .37 * arrow);
  ctx.lineTo(-.65 * arrow, .7 * arrow);
  ctx.closePath();
  ctx.strokeStyle = '#112520';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fffae8';
  ctx.fill();
  ctx.restore();
}
