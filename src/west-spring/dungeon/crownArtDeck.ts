import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { beam } from './orchardArtKit';
import { arrowStroke, crownGroup, crownPigments as p } from './crownArtKit';
import { crownHeight, crownLanes, crownLayout as layout, type CrownLane } from './crownLayout';
import type { CrownState } from './crownState';

const { halfWidth, north, south } = layout.platform;
export const crownDeckBounds = { left: -halfWidth - 2.1, right: halfWidth + 2.1, far: north - 1.6, near: south + 1.6 };
const across = [-13.2, -12.15, -11.1, -8.32, -5.55, -2.77, 0, 2.77, 5.55, 8.32, 11.1, 12.15, 13.2];
const rows = [-10.6, -9.8, -9, -6, -3, 0, 3, 6, 8, 8.8, 9.6];

export const crownLaneTint: Record<CrownLane, number> = { high: p.frost, middle: p.lime, low: p.gold };

function deckPlate(state: CrownState, i: number, j: number) {
  const a = across[i - 1], b = across[i], v = rows[j - 1], u = rows[j];
  const x = (a + b) * .5, z = (v + u) * .5, y = crownHeight(x, z, state), h = .23;
  const rim = i <= 2 || i >= 11 || j <= 2 || j >= 9;
  const tone = shade(rim ? p.patina : p.slate, .91 + hash(i, j, 33) * .18);
  return { ...craft(x, y - h - .024, z, b - a + .015, h, u - v + .014, tone, rim ? 'tile' : 'stone'),
    riseX: crownHeight(b, z, state) - crownHeight(a, z, state), riseZ: crownHeight(x, u, state) - crownHeight(x, v, state) };
}

function rails(state: CrownState, id: CrownLane) {
  const z = layout.rows[id], tint = crownLaneTint[id], boxes: CubeArt[] = [];
  const on = state.plan?.lane === id || state.threat?.lane === id;
  const color = on ? tint : shade(tint, .76);
  const edges = [-layout.catchX, ...across.filter(x => Math.abs(x) < layout.catchX), layout.catchX];
  for (const side of [-1, 1]) for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1], b = edges[i], zz = z + side * .29;
    boxes.push(beam({ x: a, z: zz, y: crownHeight(a, zz, state) + .049 },
      { x: b, z: zz, y: crownHeight(b, zz, state) + .049 }, .097, .066, color, on ? 'lamp' : 'tile'));
  }
  for (let i = -9; i <= 9; i += 3) {
    const at = { x: i, z, y: crownHeight(i, z, state) };
    boxes.push(craft(at.x, at.y + .008, at.z, .105, .038, .83, shade(tint, .73), 'tile', 'dressed'));
    if (on && state.gate) boxes.push(...arrowStroke(at, state.gate === 'public' ? -Math.PI / 2 : Math.PI / 2, .55, tint, .13));
  }
  return boxes;
}

export function crownDeckMotion(state: CrownState): PropGroup[] {
  const groups: PropGroup[] = [];
  for (let j = 1; j < rows.length; j++) {
    const plates = across.slice(1).map((_, i) => deckPlate(state, i + 1, j));
    groups.push(crownGroup(`tilting-platform-strip-${j}`, { x: across[0], y: -.31, z: rows[j - 1] }, plates));
  }
  for (const id of crownLanes) {
    const z = layout.rows[id];
    groups.push(crownGroup(`gravity-rail-${id}`, { x: 0, y: .04, z }, rails(state, id)));
  }
  return groups;
}
