import * as T from 'three';
import type { BossId } from '../catalog';
import { surfaceMap } from '../../workshop/materials';
import { polar, seed, Studio, tau, unlit } from '../../workshop/elements/studio';

export const palette = {
  gloves: ['#b1d9bb', '#355a82', '#258a93', '#ffeea9', '#fff7e0', 'marble', '#6d95ca', '#eab2ac'],
  gauntlets: ['#765060', '#332738', '#9b4a28', '#ffad38', '#ffdd9f', 'basalt', '#2b182d', '#fd7032'],
  cannon: ['#514e88', '#211f48', '#7964c3', '#ffcc92', '#b9fcff', 'crystal', '#131338', '#523f8c'],
  frost: ['#75bad8', '#254566', '#448ad9', '#d4fbff', '#fffaf0', 'ice', '#193769', '#71dbfe'],
  bloom: ['#85ad79', '#174951', '#147868', '#f9d880', '#fff0ac', 'moss', '#0c4652', '#22996e'],
  sun: ['#ecad72', '#913e37', '#238386', '#ffde7f', '#fffad4', 'sand', '#d9825b', '#ffdb90'],
  magnet: ['#45445f', '#1b263c', '#583157', '#f35a96', '#5be9ec', 'copper', '#151b3c', '#714b78'],
} as const;

type Pen = CanvasRenderingContext2D;
function line(c: Pen, paint: string, width: number, ...points: number[]) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.strokeStyle = paint;
  c.lineWidth = width;
  c.stroke();
}
function circle(c: Pen, r: number, color: string, w: number) {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function mosaic(id: BossId, low: boolean) {
  const [base, dark, stain, rim, foil, tile] = palette[id];
  const plate = document.createElement('canvas');
  const size = (plate.width = plate.height = low ? 768 : 1536);
  const c = plate.getContext('2d')!;
  c.scale(size / 1024, size / 1024);
  c.translate(512, 512);
  c.fillStyle = base;
  c.fillRect(-512, -512, 1024, 1024);
  const texture = surfaceMap(tile);
  c.globalAlpha = id === 'frost' ? 0.225 : 0.153;
  c.imageSmoothingEnabled = false;
  const grain = c.createPattern(texture.image as HTMLCanvasElement, 'repeat')!;
  grain.setTransform(new DOMMatrix().scale(2.78).rotate(17));
  c.fillStyle = grain;
  c.fillRect(-512, -512, 1024, 1024);
  texture.dispose();
  c.globalAlpha = 1;
  const rose = c.createRadialGradient(0, 0, 91, 0, 0, 528);
  rose.addColorStop(0, foil + '1e');
  rose.addColorStop(0.7, dark + '06');
  rose.addColorStop(1, dark + '91');
  c.fillStyle = rose;
  c.fillRect(-512, -512, 1024, 1024);
  c.save();
  c.globalAlpha = 0.265;
  const spokes = { gloves: 8, gauntlets: 12, cannon: 10, frost: 6, bloom: 9, sun: 24, magnet: 8 }[id];
  if (id === 'magnet' || id === 'gauntlets') {
    for (let n = -4; n <= 4; n++) {
      line(c, dark, 3, -512, n * 112, 512, n * 112);
      line(c, dark, 3, n * 112, -512, n * 112, 512);
    }
  }
  if (id === 'cannon') {
    for (let i = 0; i < 146; i++) {
      const x = 972 * (seed(i) - 0.5),
        y = 971 * (seed(i + 158) - 0.5);
      c.fillStyle = foil;
      c.fillRect(x, y, 2 + (i % 4), 2 + (i % 4));
      if (i % 8 === 0) line(c, foil, 2, x, y, x + 66, y + 29, x + 106, y + 9);
    }
  }
  circle(c, 201, dark, 6);
  circle(c, 191, foil, 3);
  circle(c, 388, dark, 4);
  for (let i = 0; i < spokes; i++) {
    c.rotate(tau / spokes);
    c.beginPath();
    c.moveTo(0, 49);
    if (id === 'gloves' || id === 'bloom') {
      c.bezierCurveTo(-209, 431, 61, 416, 12, 226);
      c.bezierCurveTo(75, 318, -96, 347, 0, 49);
    } else {
      const reach = i % 2 ? 292 : 370;
      const w = 252 / spokes;
      c.lineTo(w, 132);
      c.lineTo(0, reach);
      c.lineTo(-w, 132);
      c.closePath();
    }
    c.fillStyle = i % 2 ? rim : dark;
    c.fill();
    if (id === 'frost') {
      for (const s of [-1, 1]) {
        line(c, foil, 11, 0, 247, s * 112, 318);
        line(c, foil, 5, 0, 298, s * 60, 337);
      }
    } else if (id === 'magnet') {
      line(c, i % 2 ? rim : foil, 5, 0, 415, 0, 312, -60, 252, -60, 208);
    } else if (id === 'gauntlets') {
      line(c, rim, 17, -38, 382, -34, 338, 34, 338, 38, 382);
    }
  }
  c.restore();
  circle(c, 453, dark, 11);
  circle(c, 462, rim, 6);
  circle(c, 487, stain, 43);
  circle(c, 504, rim, 9);
  circle(c, 511, dark, 5);
  for (let i = 0; i < 64; i++) {
    c.rotate(tau / 64);
    c.fillStyle = i % 4 ? rim : foil;
    if (id === 'sun' || id === 'magnet') c.fillRect(-4, i % 4 ? 472 : 412, 8, i % 4 ? 17 : 82);
    else {
      c.beginPath();
      c.moveTo(-11, 483);
      c.lineTo(0, 469);
      c.lineTo(11, 483);
      c.lineTo(0, 497);
      c.fill();
    }
    if (i % 4 === 0) line(c, dark + '5a', 3, 0, 391, 0, 451);
  }
  const map = new T.CanvasTexture(plate);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = low ? 1 : 4;
  return map;
}

export function paving(s: Studio, id: BossId) {
  const [base, dark, stain, rim, foil] = palette[id].map(c => (c.startsWith('#') ? parseInt(c.slice(1), 16) : 0));
  const floor = new T.Mesh(
    new T.CircleGeometry(6.67, 72),
    new T.MeshStandardMaterial({
      map: mosaic(id, s.kit.low),
      roughness: 0.86,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  s.kit.root.add(floor);
  s.drum([0, -0.368, 0], 6.66, 6.5, 0.726, 64, dark);
  s.drum([0, -0.112, 0], 6.68, 6.681, 0.107, 64, unlit(rim));
  s.drum([0, -0.638, 0], 6.533, 6.513, 0.059, 64, unlit(foil));
  s.drum([0, -0.831, 0], 6.512, 5.89, 0.242, 64, stain);
  s.drum([0, -1.489, 0], 5.89, 5.05, 1.095, 32, dark);
  for (let i = 0; i < 32; i++) {
    const a = (tau * (i + 0.5)) / 32;
    const tile = s.group(polar(a, -0.354, 6.592));
    tile.rotation.y = a;
    s.block([0, 0, 0], [1.169, 0.367, 0.073], i % 2 ? base : stain, tile);
    s.block([0, 0, 0.055], [0.201, 0.201, 0.063], unlit(i % 2 ? rim : foil), tile).rotation.z = Math.PI / 4;
  }
}
