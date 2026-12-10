import * as T from 'three';
import { polar, seed, Studio, tau, unlit, type XYZ } from './studio';

function halo(s: Studio, pos: XYZ, size: number, tint: number) {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const d = Math.hypot(i % 64 - 31.5, Math.floor(i / 64) - 31.5) / 32;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - d) ** 2.4], i * 4);
  }
  const map = new T.DataTexture(pixels, 64, 64);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const glow = new T.Sprite(new T.SpriteMaterial({ map, color: tint, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, opacity: .76 }));
  glow.position.set(...pos);
  glow.scale.setScalar(size);
  s.kit.root.add(glow);
  return glow;
}

export function sparks(s: Studio, base: number, height: number, width: number, count = 34) {
  const hot = [0xffb01f, 0xffec7a, 0xff6a16, 0xffce42].map(unlit);
  for (let i = 0; i < (s.kit.low ? count / 2 : count); i++) {
    const coal = s.block([0, 0, 0], [1, 1, 1], hot[i % 4], s.kit.root);
    const a = tau * seed(13 + i), r = width * (.3 + seed(i + 2) * .68);
    const size = .028 + .056 * seed(i + 8);
    s.motion.push(p => {
      const t = (p * (2 + i % 3) + seed(i + 6)) % 1;
      const wave = a + 1.6 * t + Math.sin(t * 8 + i) * .17;
      const [x, y, z] = polar(wave, base + t * height * (.5 + .56 * seed(i + 21)), r * (.7 + .55 * t));
      coal.position.set(x + t * t * .28, y, z);
      coal.rotation.set(i + t * 4, t * 3 + i, t * 6 + a);
      const w = size * Math.sin(t * Math.PI) ** .6;
      coal.scale.set(w, w * (1 + i % 3 * .6), w);
    });
  }
}

// A ring rises and contracts as a travelling pulse passes through each tongue.
function tongue(s: Studio, parent: T.Group, index: number, pos: XYZ, height: number, width: number, hot: boolean) {
  const rings = [0, .1, .24, .39, .54, .69, .81, .91, 1];
  const profile = [.54, .9, 1, .84, .69, .46, .32, .15, 0];
  const palette = hot ? [0xffad04, 0xffe137, 0xfffeae, 0xfff58c, 0xffdf27, 0xffb30e, 0xff9906, 0xff6a08, 0xff4e05]
    : [0xff5900, 0xff9300, 0xffbf0a, 0xffac04, 0xff7905, 0xff5508, 0xff4400, 0xfb3205, 0xf53506];
  const sides = 7, triangles: number[] = [], colors: number[] = [];
  const position = new T.BufferAttribute(new Float32Array(rings.length * sides * 3), 3);
  position.setUsage(T.DynamicDrawUsage);
  for (let j = 0; j < rings.length; j++) for (let i = 0; i < sides; i++) {
    const a = j * sides + i, b = j * sides + (i + 1) % sides;
    if (j) triangles.push(a - sides, b - sides, a, b - sides, b, a);
    const tint = new T.Color(palette[j]);
    tint.g *= .74 + .26 * seed(i + j + index);
    if (hot && j < 4) tint.g = Math.min(1, tint.g + .19);
    colors.push(tint.r, tint.g, tint.b);
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(triangles);
  geo.setAttribute('position', position);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const body = s.mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), pos, parent);
  body.frustumCulled = false;
  const offset = index * 2.41, lean = .14 * Math.cos(offset), speed = 4 + index % 4;
  s.motion.push(p => {
    const phase = p * tau;
    const pulse = phase * speed + offset;
    const lift = 1 + .11 * Math.sin(pulse) + .052 * Math.sin(phase * 11 + offset);
    for (let j = 0; j < rings.length; j++) {
      const t = rings[j], wave = t * 8.5 - pulse;
      const radius = width * profile[j] * (1 + .17 * Math.sin(wave + 1) + .08 * Math.sin(wave * 2 + offset));
      const curl = Math.sin(wave) * .12 + .05 * Math.sin(wave * 2);
      const x = height * t * (lean + curl + .11 * t + .075 * Math.sin(t * 5 - phase * 2));
      const z = height * t * .084 * Math.cos(wave + offset);
      for (let i = 0; i < sides; i++) {
        const a = i / sides * tau + .32 * Math.sin(wave + offset);
        const r = radius * (.91 + .18 * seed(i + j * 4 + index));
        const y = height * t * lift + radius * .23 * Math.cos(i * 2 + wave);
        position.setXYZ(j * sides + i, x + Math.sin(a) * r, y, z + Math.cos(a) * r);
      }
    }
    position.needsUpdate = true;
  });
}

export function blaze(s: Studio, base: number, height: number, width: number) {
  const fire = s.group([0, base, 0], s.kit.root);
  tongue(s, fire, 0, [-.12 * width, 0, -.09], height, .47 * width, false);
  for (let i = 0; i < 7; i++) {
    const a = tau * i / 7 + .24;
    tongue(s, fire, i + 1, polar(a, 0, .46 * width), height * (.47 + .26 * seed(i)), width * .34, false);
    tongue(s, fire, i + 9, polar(a, 0, .64 * width), height * (.29 + .25 * seed(i + 54)), width * .263, true);
  }
  const glow = halo(s, [0, base + height * .4, 0], width * 4.8, 0xff6812);
  const light = new T.PointLight(0xff7b18, 4, 4.6, 1.6);
  light.position.set(0, base + .56, 0);
  s.kit.root.add(light);
  s.motion.push(p => {
    const flicker = Math.cos(tau * 9 * p) * .09 + .08 * Math.sin(tau * 4 * p) + .04 * Math.cos(tau * 15 * p);
    glow.material.opacity = .86 + flicker;
    light.intensity = 5.6 * (1 + flicker);
    fire.scale.x = 1 + flicker * .28;
  });
  sparks(s, base, height * 1.18, width * 1.2);
}
