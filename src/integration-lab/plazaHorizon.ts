import { FlatMaterial, Geometry3D, Mesh3D, type View3D } from '@pixi/3d';
import { Assets, type Texture } from 'pixi.js';

// Mirror the panorama at the diagonal corners. Turning towards a counter
// then reveals the same skyline as walking along its connecting street.
export async function plazaHorizon(view: View3D, image: string) {
  const texture = await Assets.load<Texture>(image).catch(() => undefined);
  if (!texture) return;
  const vertices: number[] = [], uv: number[] = [];
  const panels = 18, radius = 67;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < panels; i++) {
      for (const [column, top] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const span = (i + column) / panels;
        const yaw = (side + span - .5) * Math.PI / 2;
        vertices.push(Math.sin(yaw) * radius, top ? 26 : -11, -Math.cos(yaw) * radius);
        uv.push(side % 2 ? 1 - span : span, 1 - top);
      }
    }
  }
  const geometry = new Geometry3D({ positions: new Float32Array(vertices), uvs: new Float32Array(uv) });
  const material = new FlatMaterial({ baseColorTexture: texture, doubleSided: true, fog: false });
  const city = new Mesh3D({ geometry, material, castShadow: false, receiveShadow: false });
  view.root.addChild(city);
  return {
    follow() {
      const { x, y, z } = view.camera.position;
      city.position.set(x, y, z);
    },
    destroy() {
      city.destroy();
      material.destroy();
      geometry.destroy();
    },
  };
}
