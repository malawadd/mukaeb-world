import { Mesh, type Group } from 'three';
import { describe, expect, it } from 'vitest';
import { disposeTree } from '../../character/rig/geometry';
import { sigils } from '../catalog';
import { makeBoss } from './boss';

function visibleTransforms(root: Group) {
  const matrices: number[] = [];
  root.updateMatrixWorld(true);
  root.traverseVisible(child => {
    if (child instanceof Mesh) matrices.push(...child.matrixWorld.elements);
  });
  return matrices;
}

describe('keeper art', () => {
  it.each(sigils)('keeps the %s silhouette and action timing across tiers and reverse seeks', id => {
    const low = makeBoss(id, true);
    const high = makeBoss(id, false);
    try {
      const initial = visibleTransforms(low.root);
      expect(initial.length).toBeGreaterThan(0);
      expect(initial).toEqual(visibleTransforms(high.root));
      low.sample(1.35, .97);
      high.sample(1.35, .97);
      const anticipation = visibleTransforms(low.root);
      expect(anticipation.length).toBeLessThan(visibleTransforms(high.root).length);
      expect(anticipation.every(Number.isFinite)).toBe(true);
      low.sample(1.35, 0, .9);
      expect(visibleTransforms(low.root)).not.toEqual(anticipation);
      low.sample(3, .3, .6, .21, true, .6);
      expect(visibleTransforms(low.root).every(Number.isFinite)).toBe(true);
      low.sample(3.6, 0, 0, 0, true, 1);
      expect(visibleTransforms(low.root)).toHaveLength(0);
      low.sample(1.35, .97);
      expect(visibleTransforms(low.root)).toEqual(anticipation);
      low.sample(0);
      expect(visibleTransforms(low.root)).toEqual(initial);
    } finally {
      disposeTree(low.root);
      disposeTree(high.root);
    }
  });
});
