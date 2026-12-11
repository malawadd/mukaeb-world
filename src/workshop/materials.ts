import { CanvasTexture, NearestFilter, RepeatWrapping, SRGBColorSpace } from 'three';

// Periodic coordinates keep the edges of the painted tiles continuous at every repeat.
const tau = Math.PI * 2;
const wave = (t: number) => Math.sin(t * tau);
const fract = (t: number) => t - Math.floor(t);
const rand = (x: number, y: number) => fract(Math.sin(x * 13.371 + y * 81.23 + 7) * 21687.325);
const ramp = (hex: number[], t: number) => hex[Math.max(0, Math.min(hex.length - 1, Math.floor(t * hex.length)))];
const maps = new Map<string, HTMLCanvasElement>();

// A rippled cell field gives the water caustics, cracked earth and crystals a common scale.
function cells(u: number, v: number, scale: number) {
  const x = u * scale, y = v * scale;
  let near = 5, second = 5, seed = 0;
  for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      const a = (i + scale) % scale, b = (j + scale) % scale;
      const dx = x - i - .12 - .76 * rand(a, b);
      const dy = y - j - .12 - .76 * rand(b, a + 71);
      const distance = dx * dx + dy * dy;
      if (distance < near) {
        second = near;
        near = distance;
        seed = rand(a + 4, b);
      } else second = Math.min(distance, second);
    }
  }
  return { edge: Math.sqrt(second) - Math.sqrt(near), seed, near };
}

function mineral(id: string, u: number, v: number, grain: number) {
  const ripple = .028 * wave(v * 2 + .23 * wave(u * 3)) + .008 * wave(v * 6);
  const { edge, seed, near } = cells(u + ripple, v + .02 * wave(u * 3), id === 'coal' ? 9 : 6);
  if (id === 'water') {
    if (edge < .018) return 0xc6fff4;
    if (edge < .047) return 0x6bebe4;
    return ramp([0x007897, 0x079eb1, 0x11b6c1, 0x2bcecc, 0x4edbd1], .42 + near * .75 + .22 * wave(v + wave(u) * .2));
  }
  if (id === 'lava' || id === 'coal') {
    const hot = id === 'lava' ? edge * 1.5 : edge * 3.8;
    if (hot < .27) return ramp([0xfff5a5, 0xffca36, 0xff7528, 0xe04322, 0x8a2430], hot / .27);
    return ramp([0x291d33, 0x42273c, 0x5d3441, 0x773a3d], seed * .62 + .22 * grain + .16 * wave(4 * v));
  }
  const colors = id === 'ice' ? [0x5285bf, 0x68abdc, 0x80cef0, 0x9fe7ff, 0xc5f5ff, 0xf8ffff]
    : id === 'crystal' ? [0x463790, 0x6151bc, 0x8b74e7, 0xbe96fa, 0xe9caff, 0xfcf4ff]
    : [0x233042, 0x344359, 0x535865, 0x605f69, 0x7c7174, 0x98817b];
  return ramp(colors, edge < .02 ? .93 : .1 + seed * .48 + .19 * wave(3 * u + v) + .19 * wave(u - 4 * v));
}

function pigment(id: string, u: number, v: number, grain: number) {
  const flow = wave(2 * u + .28 * wave(2 * v)) + .6 * wave(5 * u + v) + .31 * wave(9 * u - 3 * v);
  const band = v + .04 * wave(u) + .013 * wave(3 * u + v) + .007 * wave(6 * u);
  switch (id) {
    case 'water': case 'lava': case 'coal': case 'ice': case 'basalt': case 'crystal':
      return mineral(id, u, v, grain);
    case 'fire': {
      const tongues = wave(5 * u + .28 * wave(2 * v + u)) + .48 * wave(9 * u + .2 * wave(3 * v));
      const heat = .42 + .41 * wave(v - .39 + .12 * tongues) + .14 * flow;
      return ramp([0x451c38, 0x972538, 0xd83622, 0xfa5821, 0xff8a24, 0xffc636, 0xffec79, 0xfffac4], heat);
    }
    case 'cascade':
      return ramp([0x1376a3, 0x039bb6, 0x19bbd1, 0x60dfed, 0xb9fafa, 0xf6fffa],
        .47 + .21 * flow + .18 * wave(11 * u + .17 * wave(v)) + .12 * wave(19 * u + v));
    case 'cloud': case 'rain': {
      const mist = .53 + .25 * wave(band * 2) + .16 * wave(u * 3 + v) + .08 * flow;
      if (id === 'rain') return fract(u * 26 + v * 5) < .09 && wave(5 * v - u * 23) > -.15 ? 0xd5f7ff
        : ramp([0x213353, 0x314768, 0x436284, 0x486b8d, 0x7192ab], mist);
      return ramp([0x55a9ca, 0x86c6da, 0xb9dbe3, 0xe2eceb, 0xfff6de, 0xfffcf5], mist);
    }
    case 'palm': case 'moss': {
      const leaf = fract(4 * u);
      const vein = fract(14 * v - 1.9 * Math.abs(leaf - .5));
      const light = id === 'palm' ? (vein < .12 ? .72 : vein * .46) + leaf * .39
        : .49 + .16 * flow + grain * .48 + wave(8 * band) * .13;
      return ramp([0x194e43, 0x23735b, 0x36905b, 0x62ad5b, 0x9dcc56, 0xd5e584], light);
    }
    case 'wood': {
      const strip = fract(4 * v);
      if (strip < .045) return 0x522e2a;
      const ring = wave(28 * v + .12 * wave(u) + .26 * wave(2 * u + v));
      return ramp([0x7b4027, 0x93532d, 0xae6435, 0xc78144, 0xdfa563], .48 + .26 * ring + .15 * wave(8 * band) + grain * .18);
    }
    case 'copper':
      return ramp([0x246d68, 0x579785, 0x97513a, 0xb66c40, 0xd48b54, 0xf4b974, 0xffdea4],
        .53 + .17 * flow + .23 * wave(u - v) + grain * .18);
    case 'mosaic': case 'cloth': {
      const x = Math.abs(fract(u * 2) - .5), y = Math.abs(fract(v * 2) - .5);
      const star = Math.min(Math.max(x, y), (x + y) * .707);
      if (id === 'mosaic') {
        if (star > .32 && star < .35 || star < .11) return 0xffcd77;
        return star > .35 ? 0x12656a : star > .26 ? 0xfff1cc : star > .19 ? 0x074968 : 0x0b99a2;
      }
      if (y < .039 || x + y < .14 || Math.abs(x + y - .29) < .033) return 0xffd58d;
      if (y > .38) return y < .42 ? 0xe39d5e : 0x166868;
      return wave(32 * u) > 0 ? 0xac3648 : 0xc4464b;
    }
    case 'brick': {
      const row = Math.floor(v * 6), x = u * 3 + (row % 2) * .5;
      if (fract(x) < .033 || fract(v * 6) < .065) return 0x854335;
      if (fract(v * 6) < .12) return 0xf6af75;
      return ramp([0xaa5037, 0xbe5d3e, 0xd2754d, 0xd6895c], rand(Math.floor(x) % 3, row) + grain * .11);
    }
    case 'terracotta':
      return ramp([0x9f4931, 0xb65437, 0xc8643e, 0xce6d46, 0xe08055], .52 + wave(16 * v) * .12 + grain * .54 + .17 * wave(v * 3));
    case 'marble':
      return ramp([0x6b989d, 0xadccc4, 0xd2e4dc, 0xe9ecd5, 0xfff2d8], Math.abs(wave(u + v + flow * .105)) * .85 + .1);
    case 'sand':
      return ramp([0xd89252, 0xe2a361, 0xe8ad6e, 0xefba79, 0xf3c485, 0xfcd398], .52 + .24 * wave(6 * band) + grain * .32);
    default:
      return ramp([0xa56144, 0xc07b51, 0xce8a57, 0xd99563, 0xe8a973, 0xf3c083],
        .5 + .16 * wave(7 * band) + .13 * wave(15 * band) + .11 * wave(2 * band) + grain * .21);
  }
}

export function surfaceCanvas(id: string) {
  const cached = maps.get(id);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const offset = (y * size + x) * 4;
    const grain = rand(x, y) - .5;
    const color = pigment(id, x / size, y / size, grain);
    image.data[offset] = (color >> 16) + grain * 13;
    image.data[offset + 1] = (color >> 8 & 255) + grain * 13;
    image.data[offset + 2] = (color & 255) + grain * 13;
    image.data[offset + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  maps.set(id, canvas);
  return canvas;
}

export function surfaceMap(id: string) {
  const map = new CanvasTexture(surfaceCanvas(id));
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = NearestFilter;
  return map;
}
