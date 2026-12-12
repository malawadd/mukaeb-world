import { Container3D, CubeGeometry, CylinderGeometry, FlatMaterial, Mesh3D, PhongMaterial, PlaneGeometry, SphereGeometry } from '@pixi/3d';
import { CanvasSource, Texture } from 'pixi.js';
import { amber, entrance, gate, groundCanvas, horizon, saltbeds, terrain, type Stone } from './landscape';
import { LEVEL } from '../world';
import { sandShader, stoneShader } from './worldMaterials';

export const markerHeights = { guide: 3.12, pickup: 2.79, socket: 1.53, gate: 5.56, overlook: 1.05 } as const;

export function createScenery(root: Container3D, enhanced: boolean, castShadow: boolean) {
  const boxGeometry = new CubeGeometry();
  const plane = new PlaneGeometry({ flipV: true });
  const orb = new SphereGeometry({ radius: 1, widthSegments: 22, heightSegments: 14 });
  const cylinder = new CylinderGeometry({ radiusTop: 1, radiusBottom: 1, height: 1, radialSegments: 28 });
  const matte = new Map<number, PhongMaterial>();
  const luminescent = new Map<number, FlatMaterial>();
  const groundTexture = new Texture({ source: new CanvasSource({ resource: groundCanvas(), scaleMode: 'linear' }) });
  const surface = new PhongMaterial({ baseColorTexture: groundTexture, specularStrength: 0, extraBits: enhanced ? [sandShader] : undefined });
  const contact = new FlatMaterial({ baseColor: 0x614330, alpha: .23, alphaMode: 'blend' });

  function material(color: number, glow: boolean) {
    if (glow) {
      if (!luminescent.has(color)) luminescent.set(color, new FlatMaterial({ baseColor: color, fog: false }));
      return luminescent.get(color)!;
    }
    if (!matte.has(color)) matte.set(color, new PhongMaterial({
      baseColor: color, specularStrength: .035, extraBits: enhanced ? [stoneShader] : undefined,
    }));
    return matte.get(color)!;
  }

  function box(parent: Container3D, piece: Stone) {
    const mesh = new Mesh3D({ geometry: boxGeometry, material: material(piece.color, piece.glow ?? false), castShadow: castShadow && !piece.glow });
    mesh.position.set(piece.x, piece.y + piece.h / 2, piece.z);
    mesh.scale.set(piece.w, piece.h, piece.d);
    parent.addChild(mesh);
    return mesh;
  }

  function flatDiamond(parent: Container3D, x: number, y: number, z: number, radius: number, color: number, glow = false) {
    const mesh = box(parent, { x, y: y - radius / 2, z, w: radius, h: radius, d: .033, color, glow });
    mesh.rotation.z = Math.PI / 4;
    return mesh;
  }

  const floor = new Mesh3D({ geometry: plane, material: surface, castShadow: false });
  floor.scale.set(LEVEL.ground.width, LEVEL.ground.depth, 1);
  floor.rotation.x = -Math.PI / 2;
  floor.y = .015;
  root.addChild(floor);
  box(root, { x: 0, y: -.71, z: 0, w: LEVEL.ground.width, h: .71, d: LEVEL.ground.depth, color: 0xc89470 });
  box(root, { x: 0, y: -1.1, z: -10, w: 140, h: .60, d: 140, color: 0xd9ac84 });
  for (const cut of [...horizon, ...saltbeds, ...terrain, entrance]) cut.stones.forEach((piece) => box(root, piece));
  flatDiamond(root, LEVEL.gate.x, 4.45, LEVEL.gate.z + .85, .36, amber, true);
  flatDiamond(root, LEVEL.gate.x, 4.45, LEVEL.gate.z + .874, .14, 0xffe7b4, true);
  const gatePanel = new Container3D({ position: { x: LEVEL.gate.x, y: 0, z: LEVEL.gate.z } });
  gate.stones.forEach((piece) => box(gatePanel, { ...piece, x: piece.x - LEVEL.gate.x, z: piece.z - LEVEL.gate.z }));
  flatDiamond(gatePanel, 0, 1.91, .296, .41, 0xcaa058);
  flatDiamond(gatePanel, 0, 1.91, .326, .18, 0x5a6c58);
  root.addChild(gatePanel);
  const sun = new Mesh3D({ geometry: orb, material: material(0xffe0a3, true), castShadow: false, position: { x: 21, y: 5, z: -54 }, scale: 3.6 });
  root.addChild(sun);

  const sunCube = new Container3D({ label: 'Sun cube' });
  box(sunCube, { x: 0, y: -.30, z: 0, w: .60, h: .60, d: .60, color: 0xfab449, glow: true });
  box(sunCube, { x: 0, y: .297, z: 0, w: .598, h: .012, d: .598, color: 0xffde86, glow: true });
  for (let side = 0; side < 4; side++) {
    const panel = new Container3D({ rotation: { x: 0, y: side * Math.PI / 2, z: 0 } });
    flatDiamond(panel, 0, 0, .309, .27, 0xffeab0, true);
    flatDiamond(panel, 0, 0, .331, .11, 0xfff3cd, true);
    sunCube.addChild(panel);
  }
  root.addChild(sunCube);

  function shadow(radius: number) {
    const shape = new Mesh3D({ geometry: cylinder, material: contact, castShadow: false, scale: { x: radius, y: .008, z: radius * .75 } });
    root.addChild(shape);
    shape.y = .03;
    return shape;
  }

  const pin = new Container3D();
  flatDiamond(pin, 0, 0, 0, .28, 0x1e4b47, true);
  flatDiamond(pin, 0, 0, .025, .16, amber, true);
  root.addChild(pin);
  const sparks = Array.from({ length: 12 }, (_, i) => flatDiamond(root, 0, 0, 0, i % 2 ? .09 : .13,
    i % 2 ? 0xffedd2 : amber, true));
  return {
    gatePanel, sunCube, pin, sparks, shadow,
    destroy() {
      boxGeometry.destroy();
      plane.destroy();
      orb.destroy();
      cylinder.destroy();
      matte.forEach((entry) => entry.destroy());
      luminescent.forEach((entry) => entry.destroy());
      contact.destroy();
      surface.destroy();
      groundTexture.destroy(true);
    },
  };
}
