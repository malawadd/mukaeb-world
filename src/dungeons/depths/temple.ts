import * as T from 'three';
import { group, halo } from '../../workshop/hands/forms';
import { sanctumFloor } from '../game/sanctum';
import type { BossId } from '../catalog';
import type { Trip } from './journey';
import type { Palette } from './light';
import { arch, Blocks, enamel, pave } from './masonry';
import { buttress, mosaic } from './sanctuaryArt';
import { bridge, bridgePoint, type Route, type Site } from './routes';

function decks(parent: T.Group, blocks: Blocks, route: Route, p: Palette, material: T.Material, id: BossId) {
  for (const slabs of route.platforms.slice(0, 4)) for (const { x, y, z, w, d } of slabs) {
    const rim = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) =>
      new T.Vector3(x + a * w / 2, y, z + b * d / 2));
    pave(parent, material, rim);
    blocks.add(x, y - 1.1, z, w, 2.16, d, p.dark);
    blocks.add(x, y - .37, z, w + .15, .27, d + .15, p.trim);
    blocks.add(x, y - 2.06, z, w + .51, .61, d + .51, p.stone);
    blocks.add(x, y - 10.3, z, w - 1.1, 16, d - 1.1, p.dark);
    for (const side of [-1, 1]) {
      blocks.add(x + side * (w / 2 - .23), y + .02, z, .23, .044, d, p.trim);
      blocks.add(x + side * (w / 2 - .5), y + .02, z, .05, .046, d, p.light, true);
      blocks.add(x, y + .015, z + side * (d / 2 - .28), w, .04, .15, p.trim);
    }
  }
  pave(parent, material, sanctumFloor.map(({ x, z }) => new T.Vector3(x, 0, z)));
  const outline = new T.Shape(sanctumFloor.map(({ x, z }) => new T.Vector2(x, -z)));
  const base = new T.Mesh(new T.ExtrudeGeometry(outline, { bevelEnabled: false, depth: 33 }),
    new T.MeshStandardMaterial({ color: p.dark }));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -33.04;
  parent.add(base);
  const crest = new Blocks();
  mosaic(crest, id, p);
  crest.finish(parent, true);
}

function causeway(root: T.Group, route: Route, i: number, p: Palette, material: T.Material, low: boolean) {
  const { start, end, width, length, dy, dx } = bridge(route, i);
  const blocks = new Blocks();
  const from = bridgePoint(route, i, start), to = bridgePoint(route, i, end);
  const edge = width / 2;
  const v = (a: typeof from, side: number) => new T.Vector3(a.x + side * edge, a.y, a.z);
  pave(root, material, [v(to, -1), v(to, 1), v(from, 1), v(from, -1)]);
  const pieces = Math.ceil(length * 1.5);
  for (let n = 0; n < pieces; n++) {
    const { x, y, z } = bridgePoint(route, i, start - (n + .5) / pieces * length);
    const h = length / pieces;
    blocks.add(x, y - .87 - Math.abs(dy) / pieces / 2, z, width, 1.72, h + .04, p.dark);
    for (const side of [-1, 1]) {
      const curb = x + side * (edge - .23);
      blocks.add(curb, y - .09, z, .56, .52, h, p.trim);
      blocks.add(curb, y + .185, z, .14, .04, h + .01, p.light, true);
      if (n % 6) continue;
      blocks.add(curb, y + .5, z, .86, 1.43, .84, p.dark);
      blocks.add(curb, y + 1.12, z, .92, .17, .95, p.trim);
      blocks.add(curb, y + 1.41, z, .48, .48, .48, p.glow, true, .77);
      if (!low) halo(root, [curb, y + 1.44, z], 1.39, p.glow).material.opacity = .63;
    }
    if (n % 5 === 2) {
      const angle = Math.atan2(-dx, length);
      blocks.add(x, y + .024, z, .62, .04, .62, p.light, true, angle + .785);
    }
  }
  blocks.finish(root, low);
}

function colonnade(parent: T.Group, roof: T.Group, site: Site, p: Palette, low: boolean) {
  const { x, y, z, w, d, shape } = site;
  const walls = new Blocks();
  const gap = w / 2 + .85;
  const steps = shape === 'aisle' ? 3 : 2;
  for (const side of [-1, 1]) {
    for (let j = 0; j < steps; j++) {
      const dz = (j / (steps - 1) - .5) * (d - 3);
      const h = shape === 'aisle' ? 16 : 2 + 3.4 * ((j + 1) % 2);
      const ax = x + side * gap;
      const az = z + dz;
      walls.add(ax, y + h / 2 - 10, az, 2.9, h + 20, 3, p.dark);
      walls.add(ax - side * 1.19, y + h * .47, az, .92, h, 1.96, p.stone);
      walls.add(ax - side * 1.69, y + h * .49, az, .09, h * .7, .19, p.glow, true);
      for (const dy of [0, 1.32, h - 1.4, h]) {
        walls.add(ax, y + dy, az, 3.72, .65, 3.8, p.stone);
        walls.add(ax, y + dy + .39, az, 3.85, .14, 3.95, p.trim);
      }
      const lantern = ax - side * 2;
      walls.add(lantern, y + 3.31, az, .84, 1.38, .88, p.light, true);
      walls.add(lantern, y + 2.54, az, 1.17, .38, 1.28, p.trim);
      halo(parent, [lantern - side * .6, y + 3.28, az], 2.7, p.light).material.opacity = .47;
    }
    if (shape === 'aisle') {
      walls.add(x + side * (gap + 2.3), y + 8, z, 1.5, 30, d, p.dark);
      for (const height of [6, 12, 15]) {
        walls.add(x + side * gap, y + height, z, 3, .63, d + 3, p.trim);
      }
    }
  }
  if (shape === 'aisle') {
    const lintels = new Blocks();
    for (let i = -1; i <= 1; i++) arch(lintels, p, x, y, z + i * 9.5, w, 14);
    lintels.add(x, y + 16, z, w + 3, 1.3, d, p.dark);
    lintels.finish(roof, low);
  }
  walls.finish(parent, low);
}

export function temple(root: T.Group, route: Route, id: BossId, p: Palette, low: boolean) {
  const material = enamel(id, p, low);
  const fixed = new Blocks();
  decks(root, fixed, route, p, material, id);
  const links = route.sites.map((site, i) => {
    const room = group(root);
    const roof = group(room);
    if (site.shape === 'sanctum') {
      const walls = new Blocks();
      for (const side of [-1, 1]) {
        for (let j = 0; j < 4; j++) buttress(walls, id, p, side, j * 11 - 16.5, j);
      }
      walls.finish(room, low);
      return { room, roof };
    }
    if (i > 0 && site.shape !== 'split') colonnade(room, roof, site, p, low);
    const crossing = group(root);
    causeway(crossing, route, i, p, material, low);
    if (i === 3) {
      const entry = new Blocks();
      arch(entry, p, site.x, site.y, site.z - site.d / 2, 14, 15);
      entry.finish(roof, low);
    }
    return { room, roof, crossing };
  });
  fixed.finish(root, low);
  return (trip: Trip, overhead: boolean) => {
    links.forEach(({ room, roof, crossing }, i) => {
      const site = route.sites[i];
      const behind = trip.state.player.z < site.z - site.d / 2 - 1;
      room.visible = !behind || i === 4;
      roof.visible = !overhead;
      if (!crossing) return;
      const t = i === trip.unlocked ? trip.opening / 1.1 : 0;
      crossing.position.y = -19 * t * t;
      crossing.visible = i <= trip.unlocked && !trip.state.sanctum;
    });
  };
}
