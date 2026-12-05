import { BoxGeometry, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Shape } from 'three';

type Point = readonly [number, number, number];
type Outline = readonly (readonly [number, number])[];

export function stone(color: number) {
  return new MeshStandardMaterial({ color, roughness: .88 });
}

export function block(parent: Group, material: MeshStandardMaterial, size: Point, at: Point) {
  const mesh = new Mesh(new BoxGeometry(...size), material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

export function slab(parent: Group, material: MeshStandardMaterial, outline: Outline, depth: number, at: Point, bevel = .015) {
  const shape = new Shape();
  shape.moveTo(...outline[0]);
  outline.slice(1).forEach((point) => shape.lineTo(...point));
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

export function crystal(
  parent: Group, palette: readonly MeshStandardMaterial[], size: Point, at: Point, tilt: Point,
) {
  const [w, h, d] = size;
  const points: Point[] = [
    [-w * .46, 0, -d * .4], [w * .41, 0, -d * .46], [w * .47, 0, d * .39], [-w * .44, 0, d * .45],
    [-w * .53, h * .31, -d * .53], [w * .51, h * .41, -d * .41],
    [w * .43, h * .47, d * .43], [-w * .4, h * .53, d * .48],
    [w * .1, h, -d * .25], [w * .16, h * .84, d * .23],
  ];
  const facets = [
    [[1, 0, 4], [1, 4, 5], [4, 8, 5], [3, 2, 1], [3, 1, 0]],
    [[2, 1, 5], [2, 5, 6], [5, 8, 6], [6, 8, 9], [0, 3, 7], [0, 7, 4]],
    [[3, 2, 6], [3, 6, 7], [7, 6, 9], [4, 7, 9], [4, 9, 8]],
  ];
  const geometry = new BufferGeometry();
  const coordinates: number[] = [];
  facets.forEach((faces, material) => {
    const first = coordinates.length / 3;
    faces.flat().forEach((index) => coordinates.push(...points[index]));
    geometry.addGroup(first, coordinates.length / 3 - first, material);
  });
  geometry.setAttribute('position', new Float32BufferAttribute(coordinates, 3));
  geometry.computeVertexNormals();
  const shard = new Mesh(geometry, [...palette]);
  shard.position.set(...at);
  shard.rotation.set(...tilt);
  parent.add(shard);
  return shard;
}
