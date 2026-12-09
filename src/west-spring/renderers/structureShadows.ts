import { BatchedMesh3D, CubeGeometry, FlatMaterial, Matrix4, RenderPassBit, type Container3D } from '@pixi/3d';
import { buildArtGeometry } from '../../free-roam/renderers/artGeometry';
import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import type { PropGroup } from '../../free-roam/renderers/storybookKit';

function relevant(box: CubeArt) {
  if (box.alpha !== undefined && box.alpha < .8) return false;
  if (box.finish === 'water' || box.finish === 'lamp') return false;
  const area = box.w * box.d;
  return box.h >= .17 && area >= .43 || box.h >= .043 && area >= 1.8;
}

export function mountStructureShadows(parent: Container3D, groups: readonly PropGroup[],
  meshIds: ReadonlySet<string>) {
  const candidates = groups.filter(({ id }) => !meshIds.has(id)
    && !/(paving|forecourt-mosaic|shore-|orchard-ramp|lake-edge|waterfall|spillway-pool)/.test(id));
  const boxes = candidates.flatMap(({ boxes }) => boxes.filter(relevant));
  if (!boxes.length) return () => {};
  const square = new CubeGeometry();
  const dressed = buildArtGeometry('dressed');
  const outcrop = buildArtGeometry('outcrop');
  const material = new FlatMaterial({ baseColor: 0xffffff });
  const batch = new BatchedMesh3D({ size: boxes.length, label: 'West Spring masonry shadows' });
  const transform = new Matrix4();
  for (const [index, item] of boxes.entries()) {
    const { x, y, z, h, w, d, riseX = 0, riseZ = 0, yaw = 0 } = item;
    const sine = Math.sin(yaw), cosine = Math.cos(yaw);
    transform.set(cosine * w, 0, sine * d, x, riseX, h, riseZ, y + h * .5,
      -sine * w, 0, cosine * d, z, 0, 0, 0, 1);
    batch.setGeometryAt(index, item.shape === 'dressed' ? dressed : item.shape === 'outcrop' ? outcrop : square);
    batch.setMaterialAt(index, material);
    batch.setMatrixAt(index, transform);
    batch.setPassesAt(index, RenderPassBit.SHADOW);
  }
  parent.addChild(batch);
  return () => { batch.destroy(); material.destroy(); square.destroy(); dressed.destroy(); outcrop.destroy(); };
}
