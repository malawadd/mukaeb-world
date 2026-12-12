import { Container, Graphics, Text } from 'pixi.js';
import type { PlazaArt, PlazaWorld } from './labRender';

type StagePoint = { x: number; y: number };
type Project = (x: number, y: number, z: number) => StagePoint | null;

export function streetSpeech(stage: Container, neighborhood: PlazaArt['neighborhood']) {
  if (!neighborhood?.overhear) return;
  const root = stage.addChild(new Container({ label: 'Overheard on the street', eventMode: 'none' }));
  const shape = root.addChild(new Graphics());
  const font = { fontFamily: 'Arial', fontWeight: 'bold' as const, align: 'center' as const };
  const name = root.addChild(new Text({ anchor: .5, style: { ...font, fill: 0xf0bd69, fontSize: 11, letterSpacing: .38 } }));
  const words = root.addChild(new Text({ anchor: .5, style: { ...font, fill: 0xffefd5, fontSize: 13, lineHeight: 16,
    wordWrap: true, wordWrapWidth: 199, breakWords: true } }));
  let half = 0, height = 0;
  return (state: PlazaWorld, size: { width: number; height: number }, project: Project, reduced: boolean) => {
    const line = !state.open && !state.nearby && neighborhood.overhear?.();
    root.visible = false;
    if (!line) return;
    const point = project(line.x, 2.73, line.z);
    if (!point || !Number.isFinite(point.x + point.y)) return;
    if (words.text !== line.text || name.text !== line.speaker) {
      words.text = line.text;
      name.text = line.speaker;
      half = Math.ceil(Math.max(words.width, name.width) * .5) + 13;
      height = Math.ceil(words.height) + 32;
      words.y = -9 - words.height * .5;
      name.y = -height + 13;
      shape.clear().roundRect(-half, -height, half * 2, height, 10)
        .fill({ color: 0x172731, alpha: .95 }).stroke({ color: 0xdbb670, width: 1.2 });
      shape.poly([-7, -1, 0, 7, 7, -1]).fill(0x172731)
        .moveTo(-7, 0).lineTo(0, 7).lineTo(7, 0).stroke({ color: 0xdbb670, width: 1.2 });
    }
    const scale = size.width < 640 ? .87 : 1;
    const { x, y } = point;
    const margin = half * scale + 6;
    if (y < height * scale + 74 || y > size.height - 45 || x < margin || x > size.width - margin) return;
    if (x > size.width - 220 && y > size.height - 170) return;
    root.visible = true;
    root.position.set(Math.round(x), Math.round(y));
    root.scale.set(scale);
    root.alpha = reduced ? 1 : Math.min(1, line.age * 8, (2.95 - line.age) * 8);
  };
}
