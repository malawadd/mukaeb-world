import * as THREE from 'three';
import { cylinder, material } from '../character/rig/geometry';

export function buildPreviewStage(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight('#f9f1d9', '#577c7b', 2.2));
  const key = new THREE.DirectionalLight('#fff0c9', 2.6);
  key.position.set(-3, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .025;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -3, near: .1, far: 14 });
  scene.add(key);

  const rim = new THREE.DirectionalLight('#8fd8d1', 1.4);
  rim.position.set(3, 4, -5);
  scene.add(rim);

  const plinth = new THREE.Group();
  plinth.name = 'preview-plinth';
  scene.add(plinth);
  cylinder(plinth, 1.55, .17, [0, -.065, 0], '#805e46', 48);
  cylinder(plinth, 1.49, .055, [0, .045, 0], '#c19465', 48);
  cylinder(plinth, 1.46, .105, [0, .117, 0], '#ac8466', 48);
  cylinder(plinth, 1.45, .035, [0, .175, 0], '#dbc09d', 48);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.1, 64), material('#34524a'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.148;
  floor.receiveShadow = true;
  plinth.add(floor);
  for (const radius of [1.35, 1.39]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - .005, radius, 64), new THREE.MeshBasicMaterial({ color: '#bc8f65' }));
    ring.position.y = .194;
    ring.rotation.x = -Math.PI / 2;
    plinth.add(ring);
  }

  return key.shadow;
}
