import { mkdir, writeFile } from 'node:fs/promises';
import { BASIN_HALF, FLIGHT_CEILING, groundHeight, OUTER_ROAD } from '../src/free-roam/sim/terrain.ts';
import { ROADS } from '../src/free-roam/sim/layout.ts';
import { fieldSitesById } from '../src/free-roam/sim/field/sites.ts';
import { spineAtlas } from '../src/free-roam/sim/spineAtlas.ts';
import { SPINE_SURFACES } from '../src/free-roam/sim/spineSurfaces.ts';

const destination = new URL('../assets/windscar/vertical-basin/', import.meta.url);
const size = 384, tone = ['#f2d9ad', '#e8c39c', '#dca982', '#ca9271', '#b87e62', '#a66c59', '#925848', '#764c45'];
const teal = '#176462', amber = '#cc812d', dark = '#352e29';
const grid = 5;
const move = (point) => `${(point.x + BASIN_HALF).toFixed(2)},${(point.z + BASIN_HALF).toFixed(2)}`;
const points = (list) => list.map(move).join(' ');
const crossRoute = [
  { x: -40, z: 3, name: 'Roof courtyard', height: 5.4, labelOffset: 0 },
  { x: -24, z: 3, name: 'Woven roofs', height: 5.4, labelOffset: 10 },
  { x: 23, z: -35.7, name: 'Aqueduct', height: 10.8, labelOffset: 0 },
  { x: 43, z: -50, name: 'Cistern', height: 2, labelOffset: 8 },
  { x: 111, z: -130, name: 'Weather deck', height: 43, labelOffset: 0 },
  { x: 99, z: -146, name: 'Mid roost', height: 50, labelOffset: 7 },
  { x: 140, z: -148, name: 'High roost', height: 58, labelOffset: 0 },
];

function svg(title, description, width, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title details">
  <title id="title">${title}</title><desc id="details">${description}</desc>
  <style>text{font-family:system-ui,sans-serif;fill:${dark}}.mapLabel{font-size:6px;font-weight:700;paint-order:stroke;stroke:#fff0ce;stroke-width:2px;stroke-linejoin:round}.plotLabel{font-size:14px;font-weight:650}</style>
  <rect width="100%" height="100%" fill="#fff4dd"/>${body}</svg>`;
}

function buildMap() {
  const beds = tone.map(() => []);
  for (let z = 0; z < size; z += grid) for (let x = 0; x < size; x += grid) {
    const y = groundHeight(x + grid / 2 - BASIN_HALF, z + grid / 2 - BASIN_HALF);
    const level = Math.min(tone.length - 1, Math.max(0, Math.floor(y / 6)));
    beds[level].push(`M${x} ${z}h${Math.min(grid, size - x)}v${Math.min(grid, size - z)}h-${Math.min(grid, size - x)}z`);
  }
  const terrain = beds.map((bed, index) => `<path d="${bed.join('')}" fill="${tone[index]}"/>`).join('');
  const roads = ROADS.map((road) => `<polyline points="${points(road.points)}" fill="none" stroke="#fff0cf" stroke-width="${road.kind === 'wagon' ? 2 : 1.15}" stroke-linejoin="round" stroke-dasharray="${road.kind === 'wagon' ? 'none' : '3 2'}"/>`).join('');
  const wagon = `<polyline points="${points(OUTER_ROAD)}" fill="none" stroke="#754f39" stroke-width="1.2" stroke-linejoin="round"/>`;
  const flight = `<polyline points="${points(crossRoute)}" fill="none" stroke="${teal}" stroke-width="1.4" stroke-dasharray="3 3" opacity=".86"/>`;
  const decks = SPINE_SURFACES.map(({ x, z, w, d, axis }) => `<rect x="${x + BASIN_HALF - w / 2}" y="${z + BASIN_HALF - d / 2}" width="${w}" height="${d}" fill="${axis ? amber : teal}" stroke="#fff4dd" stroke-width=".52"/>`).join('');
  const hubNames = ['Caravan Court', 'Canyon / Amber Cistern', 'Windscar Ridge', 'Northwatch', 'East Waystation', 'Glasswind Flats', 'West Spring'];
  const labels = spineAtlas.map(({ activity, existing, cues }, index) => {
    const hub = fieldSitesById.get(activity);
    if (!hub) throw new Error(`Missing site ${activity}`);
    const dots = existing.map((id) => fieldSitesById.get(id)).concat(cues.map(([, , x, z]) => ({ x, z })))
      .map((point) => `<circle cx="${point.x + BASIN_HALF}" cy="${point.z + BASIN_HALF}" r="1.45" fill="${amber}" stroke="#fff0ce" stroke-width=".4"/>`).join('');
    return `${dots}<circle cx="${hub.x + BASIN_HALF}" cy="${hub.z + BASIN_HALF}" r="2.5" fill="${teal}" stroke="#fff0ce" stroke-width=".6"/><text class="mapLabel" x="${hub.x + BASIN_HALF + 4}" y="${hub.z + BASIN_HALF - 4}">${hubNames[index]}</text>`;
  }).join('');
  return svg('Wind and Water Spine build map', 'North-up placement map from the terrain, activities and support surfaces used by the game.', 1032, 1136,
    `<text x="36" y="39" font-size="26" font-weight="750">Windscar Basin · Build Map</text>
     <text x="36" y="62" font-size="14">North is negative Z · 384 × 384 units · 42 authored clusters</text>
     <g transform="translate(36 86) scale(2.5)">${terrain}${roads}${wagon}${flight}${decks}${labels}
     <path d="M365 26v-12l-3 6m3-6 3 6" stroke="${dark}" fill="none"/><text x="362" y="11" font-size="6" font-weight="700">N</text></g>
     <text x="36" y="1080" font-size="16">Brown line · wagon loop  /  Teal dashes · elevation transect  /  Teal rectangles · decks  /  Orange · ramps and cues</text>
     <path d="M36 1110h125" stroke="${dark}" stroke-width="3"/><text x="174" y="1115" font-size="15">50 units</text>`);
}

function section() {
  const samples = [];
  let distance = 0;
  const ticks = [0];
  for (let index = 1; index < crossRoute.length; index++) {
    const a = crossRoute[index - 1], b = crossRoute[index];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const takes = Math.ceil(length * 2);
    for (let i = 0; i < takes; i++) {
      const progress = i / takes;
      samples.push([distance + progress * length, groundHeight(a.x + (b.x - a.x) * progress, a.z + (b.z - a.z) * progress)]);
    }
    distance += length;
    ticks.push(distance);
  }
  const x = (value) => 57 + value * 1047 / distance;
  const y = (height) => 366 - height * 4;
  samples.push([distance, groundHeight(crossRoute.at(-1).x, crossRoute.at(-1).z)]);
  const earth = samples.map(([dist, elevation]) => `${x(dist).toFixed(2)},${y(elevation).toFixed(2)}`).join(' ');
  const layers = [0, 12, 34, 60, FLIGHT_CEILING].map((height) => `<path d="M51 ${y(height)}H1112" stroke="#b99979" stroke-dasharray="4 5"/><text x="18" y="${y(height) + 5}" font-size="13">${height}</text>`).join('');
  const landing = crossRoute.map(({ name, height, labelOffset }, index) => {
    const px = x(ticks[index]), py = y(height);
    return `<path d="M${px} ${py}v-${27 + labelOffset}h${index === crossRoute.length - 1 ? -50 : 10}" fill="none" stroke="${teal}" stroke-width="1.5"/>
    <rect x="${px - 8}" y="${py - 2}" width="16" height="4" fill="${teal}"/><text class="plotLabel" x="${px + (index === crossRoute.length - 1 ? -154 : -14)}" y="${py - 33 - labelOffset}">${name} · ${height}</text>`;
  }).join('');
  return svg('Windscar terrain section', 'Ground sampled along the marked transect with playable support heights and the flight ceiling.', 1160, 435,
    `<text x="28" y="39" font-size="26" font-weight="750">Court to Ridge · Terrain Section</text>${layers}
     <polygon points="57,378 ${earth} 1104,378" fill="#cc9975"/><polyline points="${earth}" stroke="#7b5846" stroke-width="2" fill="none"/>${landing}
     <text x="57" y="405" font-size="15">Elevation in world units · ${distance.toFixed(0)}-unit transect · Green bars mark playable elevations (Cistern marker shows approach)</text>`);
}

await mkdir(destination, { recursive: true });
await Promise.all([
  writeFile(new URL('build-map.svg', destination), buildMap()),
  writeFile(new URL('terrain-section.svg', destination), section()),
]);
