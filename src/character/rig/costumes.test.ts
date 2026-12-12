import { faceCheck } from '../../../tests/helpers/coplanarFaces';
import { Mesh, type Object3D, Vector3 } from 'three';
import { afterAll, beforeAll, expect, expectTypeOf, it, vi } from 'vitest';
import { defaultAppearance } from '../appearance';
import { createMukaeb } from './character';
import { addParentClothing, parentAppearance } from './familyCostume';
import { box, disposeTree } from './geometry';
import { dressGuildCharacter, type GuildCostume } from './guildCostume';
import { dressTradeCharacter, tradeAppearance, type TradeCostume } from './tradeCostume';

function label(mesh: Mesh) {
  return mesh.name || (mesh.parent?.name || mesh.geometry.type) + '@' + mesh.position.toArray().map(n => +n.toFixed(4)).join(',');
}

function coincidentFaces(root: Object3D) {
  // Leave a depth margin in rig units for the far end of the plaza.
  const check = faceCheck(label, .004);
  root.updateMatrixWorld(true);
  root.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const { index, attributes } = mesh.geometry;
    const position = attributes.position;
    const point = (i: number) => new Vector3().fromBufferAttribute(position, index?.getX(i) ?? i).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      check.add(mesh, [point(i), point(i + 1), point(i + 2)]);
    }
  });
  return check.results();
}

beforeAll(() => {
  const context = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
});
afterAll(() => { vi.unstubAllGlobals(); });

const trades = ['foreman', 'scout', 'tanner', 'apron', 'weaver', 'porter', 'lampwright', 'banker',
  'jeweler', 'mint', 'cutter', 'factor'] as const;
const guild = ['registrar', 'directory', 'crier', 'comptroller'] as const;
expectTypeOf<typeof trades[number]>().toEqualTypeOf<TradeCostume>();
expectTypeOf<typeof guild[number]>().toEqualTypeOf<GuildCostume>();

it('detects the original coplanar mint brim even though the head and brim have different widths', () => {
  const rig = createMukaeb();
  const core = rig.root.getObjectByName('rigid-cube')!.parent!;
  box(core, [1.83, .12, 1.69], [0, 1.59, 0], '#e9ad65').name = 'brim';
  expect(coincidentFaces(rig.root)).toContain('rigid-cube ↔ brim normal 0,10000,0');
  disposeTree(rig.root);
});

it.each(trades)('%s accessories clear the head and each other, including clerk ribbons', (role) => {
  for (const variant of [undefined, 0, 1, 2, 3, 4, 5, 6, 7]) {
    const rig = createMukaeb(tradeAppearance(role, variant));
    dressTradeCharacter(rig, role, variant);
    expect.soft(coincidentFaces(rig.root), 'variant ' + variant).toEqual([]);
    disposeTree(rig.root);
  }
});

it.each(guild)('%s costume and work tools have separate surfaces', role => {
  const rig = createMukaeb();
  dressGuildCharacter(rig, role);
  expect(coincidentFaces(rig.root)).toEqual([]);
  disposeTree(rig.root);
});

it.each(['mother', 'father', 'original', 'traveler'] as const)('%s outfit has separate surfaces', id => {
  const rig = createMukaeb(id === 'mother' || id === 'father'
    ? parentAppearance(id, defaultAppearance) : { ...defaultAppearance, outfitId: id });
  if (id === 'mother' || id === 'father') addParentClothing(rig.root.getObjectByName('rigid-cube')!.parent!, id);
  expect(coincidentFaces(rig.root)).toEqual([]);
  disposeTree(rig.root);
});
