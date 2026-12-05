import { CubeGeometry, FlatMaterial, Mesh3D } from '@pixi/3d';
import { babyReveal, childMark, childhoodCut, fatherBlocking, fatherReveal, motherMark, swaddleBlocking } from './character/blocking';

export function makeOriginAnimatic() {
  const geometry = new CubeGeometry();
  const colors = [0xc87869, 0x6a9fb2, 0xffd895, 0xc1b37d];
  const materials = colors.map((baseColor) => new FlatMaterial({ baseColor }));
  const objects = materials.map((material) => new Mesh3D({ geometry, material }));
  const [mom, dad, baby, child] = objects;
  mom.scale.set(.75, .84, .72);
  mom.position.set(motherMark.point[0], .97, motherMark.point[2]);
  dad.scale.set(.75, 1.18, .72);
  baby.scale.set(.38, .38, .42);
  child.scale.set(.58, 1.05, .54);
  child.position.set(childMark.point[0], .53, childMark.point[2]);

  return {
    objects,
    draw(seconds: number) {
      mom.visible = seconds < childhoodCut;
      baby.visible = seconds >= babyReveal && seconds < childhoodCut;
      dad.visible = seconds >= fatherReveal && seconds < childhoodCut;
      child.visible = seconds >= childhoodCut;
      const swaddle = swaddleBlocking(seconds, true);
      baby.position.set(...swaddle.point);
      baby.rotation.set(0, swaddle.yaw, swaddle.roll);
      const father = fatherBlocking(seconds);
      const kneel = Math.max(0, Math.min(1, (seconds - 38) / 2.4));
      dad.position.set(father.point[0], 1.05 - kneel * .36, father.point[2]);
      dad.rotation.y = father.yaw;
    },
    destroy() {
      for (const object of objects) object.destroy();
      for (const material of materials) material.destroy();
      geometry.destroy();
    },
  };
}
