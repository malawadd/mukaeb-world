import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { lightMask, type Stamp } from './light';

// A layer owns its masks. Only a visible, full-quality effect allocates a texture.
export function effectLayer() {
  const root = new Container(), light = new Container(), ink = new Graphics(), shine = new Container();
  root.addChild(light, ink, shine);
  function pool(kind: 'glow' | 'flare', parent: Container) {
    let texture: Texture | undefined;
    const sprites: Sprite[] = [];
    let used = 0;
    return {
      take() {
        let sprite = sprites[used++];
        if (!sprite) {
          texture ??= new Texture({ source: new CanvasSource({ resource: lightMask(kind) }) });
          sprite = new Sprite(texture);
          sprite.anchor.set(.5);
          sprite.blendMode = 'add';
          parent.addChild(sprite);
          sprites.push(sprite);
        }
        sprite.visible = true;
        return sprite;
      },
      clear() {
        while (used) sprites[--used].visible = false;
      },
      destroy() { texture?.destroy(true); },
    };
  }
  const masks = { glow: pool('glow', light), flare: pool('flare', shine) };
  const stamp: Stamp = (kind, x, y, width, height, rotation, color, alpha) => {
    const sprite = masks[kind].take();
    sprite.position.set(x, y);
    sprite.scale.set(width / sprite.texture.width, height / sprite.texture.height);
    sprite.rotation = rotation;
    sprite.tint = color;
    sprite.alpha = alpha;
  };
  root.once('destroyed', () => {
    masks.glow.destroy();
    masks.flare.destroy();
  });
  return {
    root, ink, stamp,
    clear() {
      masks.glow.clear();
      masks.flare.clear();
      ink.clear();
    },
  };
}
