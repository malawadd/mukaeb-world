import { CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, Mesh, Shape, SphereGeometry, TorusGeometry,
  TubeGeometry, Vector3, type MeshStandardMaterial, type Object3D } from 'three';
import { defaultAppearance, type MukaebAppearance } from '../appearance';
import type { createMukaeb } from './character';
import { cloth } from './characterTextures';
import { box, cylinder, disposeTree, material } from './geometry';
import { attachGuildWorkTool } from './guildWorkTools';

export type GuildCostume = 'registrar' | 'directory' | 'crier' | 'comptroller';
type Rig = ReturnType<typeof createMukaeb>;
type Point = readonly [number, number];
type Wardrobe = { blue: string; light: string; cream: string; ink: string; jacket: string;
  paletteId: MukaebAppearance['paletteId'];
  face: Pick<MukaebAppearance, 'skinToneId' | 'faceStyleId' | 'eyeStyleId' | 'markingId'> };

const wardrobe: Record<GuildCostume, Wardrobe> = {
  registrar: { blue: '#904e30', light: '#cd8c48', cream: '#f6d291', ink: '#5b3635', jacket: '#ad6937', paletteId: 'ochre',
    face: { skinToneId: 'copper', faceStyleId: 'serious', eyeStyleId: 'almond', markingId: 'none' } },
  directory: { blue: '#367a77', light: '#72b6a7', cream: '#e5d6a8', ink: '#28524c', jacket: '#c7b578', paletteId: 'sage',
    face: { skinToneId: 'warm-light', faceStyleId: 'cute', eyeStyleId: 'oval', markingId: 'freckles' } },
  crier: { blue: '#8a426e', light: '#b372a1', cream: '#f1ba60', ink: '#562c4d', jacket: '#d4944a', paletteId: 'original',
    face: { skinToneId: 'brown', faceStyleId: 'cute', eyeStyleId: 'sparkle', markingId: 'none' } },
  comptroller: { blue: '#3f507e', light: '#798bb6', cream: '#eac291', ink: '#263c56', jacket: '#566785', paletteId: 'indigo',
    face: { skinToneId: 'sand', faceStyleId: 'original', eyeStyleId: 'round', markingId: 'none' } },
};

function polygon(parent: Object3D, points: readonly Point[], z: number, color: string, depth = .04) {
  const shape = new Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  const mesh = new Mesh(new ExtrudeGeometry(shape, { depth, bevelEnabled: false }), material(color));
  mesh.position.z = z;
  parent.add(mesh);
  return mesh;
}

function line(parent: Object3D, start: Point, end: Point, z: number, width: number, color: string) {
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const strip = box(parent, [Math.hypot(dx, dy), width, .035], [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, z], color);
  strip.rotation.z = Math.atan2(dy, dx);
  return strip;
}

function ring(parent: Object3D, x: number, y: number, z: number, radius: number, weight: number, color: string) {
  const mesh = new Mesh(new TorusGeometry(radius, weight, 6, 16), material(color));
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

function stampCap(root: Group, p: Wardrobe) {
  const gold = '#e9a94e', wax = '#752f41';
  box(root, [1.78, .20, 1.73], [0, 1.63, .015], '#4d3128');
  box(root, [1.55, .16, 1.54], [0, 1.79, -.035], gold);
  box(root, [1.34, .19, 1.31], [0, 1.94, -.08], p.blue);
  box(root, [1.12, .105, 1.09], [0, 2.09, -.14], p.light);
  box(root, [.48, .068, .42], [0, 2.17, -.18], wax);
  polygon(root, [[-.31, 1.96], [.30, 1.96], [.37, 1.69], [0, 1.59], [-.37, 1.69]], .805, p.ink);
  const seal = box(root, [.23, .23, .062], [0, 1.79, .881], gold);
  seal.rotation.z = Math.PI / 4;
  line(root, [-.55, -.16], [.35, -.71], .555, .23, '#a84f49');
  line(root, [-.57, -.12], [.33, -.67], .582, .035, p.cream);
  box(root, [1.27, .09, .075], [0, -.63, .53], '#523830');
  ring(root, .53, -.45, .617, .119, .025, gold);
  for (const [index, x] of [.52, .66].entries()) {
    line(root, [x, -.54], [x - .035, -.82 - index * .04], .626, .051, gold);
    box(root, [.093, .054, .047], [x + .014, -.80 - index * .04, .643], gold);
  }
}

function mapVisor(root: Group, p: Wardrobe) {
  box(root, [1.75, .20, 1.69], [0, 1.56, -.02], p.ink);
  const brim = box(root, [1.94, .09, .66], [0, 1.50, .825], '#4d9995');
  brim.rotation.x = .16;
  box(root, [1.75, .038, .046], [0, 1.46, 1.16], p.cream);
  polygon(root, [[-.64, 1.67], [.62, 1.67], [.48, 1.89], [-.46, 1.89]], -.68, p.light, 1.21);
  ring(root, -.49, 1.69, .593, .118, .023, '#e3bd7c');
  line(root, [-.56, 1.69], [-.42, 1.69], .614, .03, '#e3bd7c');
  polygon(root, [[-.82, -.09], [-.29, .055], [.59, -.11], [.72, -.24], [.19, -.35], [-.24, -.26]], .594, '#e3cea1');
  polygon(root, [[.16, -.20], [.56, -.18], [.73, -.72], [.39, -.63]], .619, '#a9c1ac');
  line(root, [-.23, -.13], [.18, -.24], .644, .043, '#8a9b77');
  ring(root, .49, -.28, .682, .093, .022, '#ba8a55');
  const map = new Group();
  map.position.set(-.72, -.57, .585);
  map.rotation.z = -.13;
  root.add(map);
  polygon(map, [[-.42, -.21], [-.42, .24], [-.15, .18], [.15, .25], [.41, .16], [.41, -.27], [.15, -.19], [-.15, -.27]], 0, '#f4dfae');
  polygon(map, [[-.15, .18], [.15, .25], [.15, -.18], [-.15, -.27]], .015, '#dabc85');
  line(map, [-.33, -.08], [-.11, .08], .065, .041, '#568c81');
  line(map, [-.11, .08], [.17, -.04], .065, .041, '#568c81');
  line(map, [.16, -.04], [.32, .08], .065, .041, '#568c81');
  ring(map, .32, .08, .074, .055, .019, '#a45e49');
}

function messenger(root: Group, p: Wardrobe) {
  const saffron = '#f1bb57', wine = '#5f3252';
  box(root, [1.75, .18, 1.7], [0, 1.59, -.06], wine);
  const tallBand = box(root, [1.46, .20, 1.46], [-.08, 1.75, -.09], p.blue);
  tallBand.rotation.z = -.103;
  polygon(root, [[.39, 1.60], [.71, 1.61], [1.10, 2.27], [1.36, 1.99], [1.18, 1.98], [1.29, 1.76], [.80, 1.87]], .415, '#c08b45', .11);
  const pole = line(root, [.58, 1.55], [1.11, 2.32], .437, .048, saffron);
  pole.name = 'market-pennant-staff';
  line(root, [.81, 1.85], [1.26, 1.79], .548, .045, p.light);
  line(root, [.78, .04], [-.39, -.69], .575, .17, '#d49037');
  polygon(root, [[-.15, -.32], [.28, -.29], [.51, -.16], [.61, -.52], [.14, -.73], [-.26, -.64]], .611, '#a75577');
  line(root, [-.18, -.44], [.48, -.33], .656, .045, saffron);

  const horn = new Group();
  horn.name = 'guild-stowed-tool';
  root.add(horn);
  const points = [[.49, -.67, .58], [.79, -.75, .65], [1.03, -.64, .76], [1.12, -.38, .89]];
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  horn.add(new Mesh(new TubeGeometry(curve, 13, .079, 8, false), material('#c48242')));
  const flare = new Mesh(new CylinderGeometry(.192, .078, .25, 12, 1, true), material('#d89e54'));
  const direction = new Vector3(.17, .80, .47).normalize();
  flare.position.set(1.13, -.34, .915);
  flare.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction);
  horn.add(flare);
  const rim = new Mesh(new TorusGeometry(.190, .021, 7, 16), material(saffron));
  rim.position.copy(flare.position).addScaledVector(direction, .124);
  rim.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), direction);
  horn.add(rim);
}

function tallyHat(root: Group, p: Wardrobe) {
  const copper = '#d29a6b', brass = '#eec38b', oak = '#412d42';
  box(root, [1.84, .09, 1.71], [0, 1.67, .04], '#26324e');
  const crown = new Mesh(new CylinderGeometry(.61, .84, .212, 8), material(p.blue));
  crown.position.set(0, 1.80, -.079);
  crown.rotation.y = Math.PI / 8;
  crown.scale.z = .94;
  root.add(crown);
  box(root, [1.38, .058, .047], [0, 1.74, .721], copper);
  box(root, [.28, .137, .05], [0, 1.77, .753], '#947296');
  ring(root, -.345, .627, .863, .228, .035, copper);
  ring(root, .365, .627, .863, .228, .035, copper);
  line(root, [-.12, .66], [.14, .66], .875, .058, brass);
  line(root, [-.57, .66], [-.79, .71], .867, .043, copper);
  line(root, [.59, .66], [.79, .71], .867, .043, copper);

  const abacus = new Group();
  abacus.position.set(-.64, -.54, .59);
  abacus.rotation.z = .15;
  root.add(abacus);
  for (const x of [-.35, .35]) box(abacus, [.067, .46, .095], [x, 0, 0], oak);
  for (const y of [-.2, .2]) box(abacus, [.78, .063, .097], [0, y, 0], oak);
  for (const [i, y] of [-.102, 0, .102].entries()) {
    box(abacus, [.675, .022, .026], [0, y, .02], copper);
    for (const [j, x] of [-.24, -.095, .19].entries()) {
      const bead = new Mesh(new SphereGeometry(.073, 8, 6), material(j === 2 ? p.light : brass));
      bead.position.set(x + i * .022, y, .046);
      bead.scale.set(1, .54, .55);
      abacus.add(bead);
    }
  }
}

const accessories = { registrar: stampCap, directory: mapVisor, crier: messenger, comptroller: tallyHat };

function repaint(mesh: Mesh, palette: Wardrobe, color: string, side: string, index?: number) {
  const finish = (index === undefined ? mesh.material : (mesh.material as MeshStandardMaterial[])[index]) as MeshStandardMaterial;
  finish.map?.dispose();
  finish.map = cloth(color, side, palette, true);
  finish.needsUpdate = true;
}

export function dressGuildCharacter(rig: Rig, role: GuildCostume) {
  const cube = rig.root.getObjectByName('rigid-cube') as Mesh;
  const core = cube.parent!;
  const current = core.children.find((child) => child.name.startsWith('guild-costume-'));
  if (current?.name === `guild-costume-${role}`) return;
  const p = wardrobe[role];
  rig.applyAppearance({ ...defaultAppearance, outfitId: 'traveler', paletteId: p.paletteId, ...p.face });
  for (const prior of [current, core.getObjectByName('traveler-details')]) {
    prior?.removeFromParent();
    if (prior) disposeTree(prior);
  }
  for (const index of [0, 1, 2, 5]) repaint(cube, p, index === 2 ? p.light : p.blue, index === 2 ? 'top' : 'side', index);
  for (const side of ['left', 'right']) {
    const coat = core.getObjectByName(`${side}-coat`)!.children[0] as Mesh;
    repaint(coat, p, p.blue, 'coat');
  }
  const torso = core.getObjectByName('tiny-torso') as Mesh;
  (torso.material as MeshStandardMaterial).color.set(p.jacket);
  const root = new Group();
  root.name = `guild-costume-${role}`;
  core.add(root);
  accessories[role](root, p);
  attachGuildWorkTool(rig.root, role);
}
