import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MukaebAppearance } from '../character/appearance';
import { disposeTree } from '../character/rig/geometry';
import type { Item, Motion } from './catalog';
import { makeCraft } from './craft';
import { makeElement } from './elements';
import { makeHands } from './hands';
import { surfaceMap } from './materials';
import { makeNature } from './nature';
import { makeTile } from './tile';
import type { StudioKit, Study } from './types';

function plinth(kit: StudioKit, hands: boolean) {
  function layer(width: number, y: number, height: number, color: number, map?: T.Texture) {
    const block = new T.Mesh(new RoundedBoxGeometry(width, height, width, 1, .046),
      new T.MeshStandardMaterial({ color, map: map ?? null, roughness: .88 }));
    block.position.y = y;
    block.receiveShadow = true;
    kit.root.add(block);
  }
  layer(4.16, -.372, .145, 0x27323b);
  layer(4.24, -.3, .045, 0xffb653);
  layer(4.31, -.207, .158, 0x136065);
  layer(4.38, -.138, .045, 0xf6b863);
  layer(4.4, -.063, .126, hands ? 0xfff5ce : 0xffedd6, kit.texture(hands ? 'marble' : 'sand'));
  const border = new T.InstancedMesh(new T.BoxGeometry(.082, .082, .042), new T.MeshBasicMaterial({ color: 0xffcc77 }), 36);
  const transform = new T.Object3D();
  for (let side = 0; side < 4; side++) {
    const angle = side * Math.PI / 2;
    for (let i = 0; i < 9; i++) {
      transform.position.set((i - 4) * .457, -.214, 2.154).applyAxisAngle(T.Object3D.DEFAULT_UP, angle);
      transform.rotation.set(0, angle, Math.PI / 4, 'YXZ');
      transform.updateMatrix();
      border.setMatrixAt(side * 9 + i, transform.matrix);
    }
  }
  kit.root.add(border);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const shade = ctx.createRadialGradient(64, 64, 16, 64, 64, 64);
  shade.addColorStop(0, '#080e21cb');
  shade.addColorStop(.62, '#050b18a4');
  shade.addColorStop(1, '#050b1800');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(new T.PlaneGeometry(8.5, 8.5),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.49;
  kit.root.add(shadow);
}

function build(item: Item, kit: StudioKit, appearance: MukaebAppearance, motion: Motion): Study {
  if (item.action) return makeHands(item.id, kit, appearance, motion);
  if (item.category === 'Craft') return makeCraft(item.id, kit);
  if (item.category === 'Fire' || (item.category === 'Water' && item.id !== 'ice')) return makeElement(item.id, kit);
  return makeNature(item.id, kit);
}

export function createExhibit(item: Item, appearance: MukaebAppearance, motion: Motion, low: boolean, tile = false, miniature = false) {
  const scene = new T.Scene();
  const root = new T.Group();
  scene.add(root);
  const maps = new Map<string, T.Texture>();
  const kit: StudioKit = { root, low, texture(id) {
    if (!maps.has(id)) maps.set(id, surfaceMap(id));
    return maps.get(id)!;
  } };
  const warm = item.category === 'Fire' || item.id === 'lantern' || item.id === 'kiln';
  const sky = new T.HemisphereLight(0xfff6eb, 0xd4a1ad, warm ? 1.46 : 2);
  const key = new T.DirectionalLight(0xffedce, warm ? 1.75 : 2.22);
  key.position.set(-4, 8, 5);
  const rim = new T.DirectionalLight(0xaccfff, 1.15);
  rim.position.set(4, 5, -6);
  scene.add(sky, key, rim);
  let study: Study | undefined;
  function destroy() {
    study?.destroy?.();
    root.traverse(child => {
      if (child instanceof T.Sprite) {
        child.material.map?.dispose();
        child.material.dispose();
      }
      if (child instanceof T.InstancedMesh) child.dispose();
    });
    disposeTree(root);
    for (const map of maps.values()) map.dispose();
    key.shadow.dispose();
    scene.clear();
  }
  try {
    study = tile ? makeTile(item.material, kit) : build(item, kit, appearance, motion);
    if (!tile && !miniature) {
      if (!low) {
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.normalBias = .018;
        key.shadow.bias = -.00035;
        key.shadow.radius = 2;
        root.traverse(child => {
          if (child instanceof T.Mesh && !child.material.transparent &&
            (child.material instanceof T.MeshStandardMaterial || child.material instanceof T.MeshLambertMaterial)) {
            child.castShadow = child.receiveShadow = true;
          }
        });
      }
      plinth(kit, !!item.action);
    }
    return { scene, sample: study.sample, setTile: study.setTile, destroy };
  } catch (error) {
    destroy();
    throw error;
  }
}
