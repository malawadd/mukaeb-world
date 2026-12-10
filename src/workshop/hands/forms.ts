import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { texture } from '../../character/rig/geometry';

type Point = [number, number, number];
export const tau = Math.PI * 2;
export const ink = '#152536', brass = '#d68533', gold = '#ffcc67', ivory = '#fff2d6';
export const cyan = '#6cfff4', petrol = '#085865';

export function group(parent: THREE.Object3D, at: Point = [0, 0, 0]) {
  const child = new THREE.Group();
  child.position.set(...at);
  parent.add(child);
  return child;
}

function form(parent: THREE.Object3D, geo: THREE.BufferGeometry, at: Point, paint: string, glow = false) {
  const metal = paint === gold || paint === brass;
  const surface = glow ? new THREE.MeshBasicMaterial({ color: paint }) :
    new THREE.MeshStandardMaterial({ color: paint, roughness: metal ? .38 : .7, metalness: metal ? .22 : .02 });
  const mesh = new THREE.Mesh(geo, surface);
  mesh.position.set(...at);
  parent.add(mesh);
  return mesh;
}

export function block(parent: THREE.Object3D, at: Point, size: Point, paint: string, bevel = .04) {
  return form(parent, new RoundedBoxGeometry(...size, 1, bevel), at, paint);
}

export function band(parent: THREE.Object3D, y: number, top: number, bottom: number, height: number, paint: string, sides = 10) {
  return form(parent, new THREE.CylinderGeometry(top, bottom, height, sides), [0, y, 0], paint);
}

export function disc(parent: THREE.Object3D, at: Point, radius: number, depth: number, paint: string, sides = 10, glow = false) {
  const shape = form(parent, new THREE.CylinderGeometry(radius, radius, depth, sides), at, paint, glow);
  shape.rotation.x = Math.PI / 2;
  return shape;
}

export function ring(parent: THREE.Object3D, at: Point, radius: number, width: number, paint: string, arc = tau) {
  return form(parent, new THREE.TorusGeometry(radius, width, 6, 32, arc), at, paint, true);
}

export function gem(parent: THREE.Object3D, at: Point, size: Point, paint: string, glow = false) {
  const stone = form(parent, new THREE.OctahedronGeometry(), at, paint, glow);
  stone.scale.set(...size);
  return stone;
}

export function star(parent: THREE.Object3D, at: Point, radius: number, paint: string, points = 5) {
  const outline = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const angle = i * Math.PI / points;
    const r = i % 2 === 0 ? radius : radius * (points === 4 ? .32 : .51);
    const x = Math.sin(angle) * r, y = Math.cos(angle) * r;
    if (i === 0) outline.moveTo(x, y);
    else outline.lineTo(x, y);
  }
  outline.closePath();
  return form(parent, new THREE.ExtrudeGeometry(outline, { depth: .15 * radius, bevelEnabled: false }), at, paint, true);
}

function softMap() {
  return texture((ctx, size) => {
    const r = size * .5;
    const gradient = ctx.createRadialGradient(r, r, 0, r, r, r);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(.5, '#ffffff66');
    gradient.addColorStop(1, '#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }, 64).map;
}

export function halo(parent: THREE.Object3D, at: Point, radius: number, color: string) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    color, map: softMap(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sprite.position.set(...at);
  sprite.scale.setScalar(radius * 2);
  parent.add(sprite);
  return sprite;
}

export function shadows(parent: THREE.Group) {
  const map = softMap();
  return (x: number, z: number, width: number, depth: number, opacity: number) => {
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({
      color: '#553421', map, transparent: true, opacity, depthWrite: false,
    }));
    shadow.position.set(x, .012, z);
    shadow.rotation.x = -Math.PI / 2;
    parent.add(shadow);
    return shadow;
  };
}
