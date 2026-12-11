import * as T from 'three';
import { defaultAppearance } from '../src/character/appearance';
import { textures, hands, thumbnailColumns, thumbnailRows } from '../src/workshop/catalog';
import { createExhibit } from '../src/workshop/exhibit';

// Render once, so opening the library on a phone only loads the selected 3D model.
export function renderCatalog() {
  const cell = 240;
  const catalog = [...textures, ...hands];
  const sheet = document.createElement('canvas');
  sheet.width = thumbnailColumns * cell;
  sheet.height = thumbnailRows * cell;
  const context = sheet.getContext('2d')!;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(cell, cell, false);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .05, 65);
  try {
    for (const [index, item] of catalog.entries()) {
      const gear = !!item.action;
      const exhibit = createExhibit(item, defaultAppearance, 'idle', false, false, true);
      try {
        exhibit.sample(item.id === 'storm' ? .23 : .34);
        const half = gear ? 2.42 : item.id === 'campfire' ? 2.23 : 2.53;
        camera.left = camera.bottom = -half;
        camera.right = camera.top = half;
        camera.updateProjectionMatrix();
        camera.position.set(gear ? 2.5 : 4, gear ? 3.15 : 5, 8);
        camera.lookAt(0, gear ? 1.48 : 1.4, 0);
        renderer.render(exhibit.scene, camera);
        context.drawImage(renderer.domElement, index % thumbnailColumns * cell, Math.floor(index / thumbnailColumns) * cell);
      } finally {
        exhibit.destroy();
      }
    }
    return sheet.toDataURL('image/webp', .93);
  } finally {
    renderer.dispose();
  }
}
