import type { BossId } from '../catalog';
import type { Palette } from './light';
import type { Blocks } from './masonry';

// Set the motif into the stone below the combat projection and the actors' shadows.
export function mosaic(b: Blocks, id: BossId, p: Palette) {
  const tile = (x: number, z: number, width: number, depth: number, yaw: number, color = p.trim, level = 0) =>
    b.add(x, .021 + level * .018, z, width, .034, depth, color, false, yaw);
  const spoke = (angle: number, radius: number, width: number, length: number, color = p.trim, level = 0) =>
    tile(Math.sin(angle) * radius, Math.cos(angle) * radius, width, length, angle, color, level);
  function polygon(count: number, radius: number, color: string) {
    for (let i = 0; i < count; i++) {
      spoke(i * 2 * Math.PI / count, radius, radius * 2 * Math.tan(Math.PI / count), .17, color, 1);
    }
  }
  const quarter = Math.PI / 2;
  if (id === 'sun' || id === 'frost') {
    const ice = id === 'frost';
    const n = ice ? 6 : 24;
    polygon(ice ? 6 : 24, 4.6, p.dark);
    polygon(ice ? 6 : 24, 5.03, p.trim);
    polygon(ice ? 12 : 24, 15.8, p.trim);
    for (let i = 0; i < n; i++) {
      const a = i * 2 * Math.PI / n;
      const length = ice ? 15 : i % 2 === 0 ? 9 : 5;
      const start = ice ? 0 : 5.4;
      spoke(a, start + length / 2, ice ? .62 : 1, length, p.dark);
      spoke(a, start + length / 2, .16, length, p.trim, 2);
      if (ice) for (const side of [-1, 1]) for (const r of [8.4, 11.6]) {
        const x = r * Math.sin(a) + side * 1.24 * Math.cos(a);
        const z = r * Math.cos(a) - side * 1.24 * Math.sin(a);
        tile(x, z, .32, 3.7, a + side * .73, p.trim, 1);
      }
    }
    return;
  }
  if (id === 'cannon') {
    for (const r of [5, 10.6, 11.1, 16.3]) polygon(32, r, r === 10.6 ? p.dark : p.trim);
    for (let i = 0; i < 8; i++) {
      const a = i * quarter / 2;
      spoke(a, 7.8, .15, 15.6, p.dark);
      const x = Math.sin(a) * 11, z = Math.cos(a) * 11;
      tile(x, z, 2.56, 2.56, a + .785, p.dark, 2);
      for (const angle of [0, quarter]) tile(x, z, .41, 2.81, a + angle, p.trim, 3);
      tile(x, z, .84, .84, a + .785, p.light, 4);
    }
    return;
  }
  if (id === 'bloom') {
    for (let i = 0; i < 8; i++) {
      const a = i * quarter / 2;
      const x = Math.sin(a), z = Math.cos(a);
      for (const k of [-1, 1]) {
        tile(x * 9 + k * z * 1.55, z * 9 - k * x * 1.55, 1.92, 7.8, a + k * .45, p.dark);
        tile(x * 12.4 + k * z * 1.7, z * 12.4 - k * x * 1.7, .23, 7.69, a - k * .45, p.trim, 2);
      }
      spoke(a, 9.6, .21, 11.2, p.trim, 1);
      tile(x * 5, z * 5, 1.1, 1.1, a + .785, p.trim, 2);
    }
    polygon(8, 4.2, p.trim);
    return;
  }
  for (const side of [-1, 1]) {
    if (id === 'gloves') {
      // Braided hems on each side of the processional.
      for (const x of [5, 5.6, 13.5]) tile(x * side, 0, .18, 33, 0);
      for (let i = -3; i <= 3; i++) {
        for (const k of [-1, 1]) {
          tile(9.45 * side + 1.66 * k, i * 4.22, .69, 4.31, k * .93, p.dark);
          tile(9.45 * side + 1.66 * k, i * 4.22 + .63, .23, 4.31, k * .93, p.trim, 1);
        }
      }
    } else if (id === 'magnet') {
      for (const x of [7, 11]) {
        tile(side * x, 0, .8, 35.2, 0, p.dark, 1);
        tile(side * x, 0, .16, 35.2, 0, side > 0 ? '#ba759d' : '#73acae', 2);
      }
      for (let j = -8; j <= 8; j++) tile(side * 9, j * 2, 6.4, .69, 0, p.dark);
    } else {
      for (const x of [5.2, 5.55, 14.8, 15.2]) {
        const len = x < 10 ? 35.8 : 26;
        tile(side * x, 0, .15, len, 0);
        tile(0, side * x, len, .15, 0, p.trim, 1);
      }
      for (let j = -3; j <= 3; j++) {
        const z = j * 4.22;
        tile(side * 9.87, z, 2.62, 2.62, .785, p.dark, 2);
        tile(side * 9.87, z, 1.63, 1.63, .785, p.trim, 3);
        tile(side * 9.87, z, 1.1, 1.1, .785, p.dark, 4);
        tile(side * 9.87, z, .34, .34, .785, p.glow, 5);
      }
    }
  }
}

// Keep the foreground low so the view from either rear corner stays open.
export function buttress(b: Blocks, id: BossId, p: Palette, side: number, z: number, i: number) {
  const x = 20.6 * side;
  const h = [16, 12, 8, 5][i];
  const post = (offset: number, y: number, dx: number, dy: number, dz: number, c: string, light = false, lean = 0) =>
    b.add(x + offset * side, y, z, dx, dy, dz, c, light, 0, side * lean);
  post(0, -8, 4, 18, 4.4, p.dark);
  post(0, 1, 4.25, .43, 4.6, p.trim);
  if (id === 'bloom') {
    post(.84, h / 2, 3.52, h, 4.21, '#493734', false, -.18);
    post(.1, .75 * h, 1.35, .48 * h, 2, '#764b30', false, .45);
    post(.47, h, 7.3, 2.52, 7.9, '#2c6249');
    post(1.1, h + 1.6, 6.3, 1.49, 5.1, '#669343');
    for (let j = 0; j < 3; j++) {
      const drop = 1.6 + (i + j * 2) % 4;
      b.add(x - side * 2, h - drop / 2, z + j * 1.5 - 1, .2, drop, .23, '#3a7436');
      b.add(x - side * 2, h - drop, z + j * 1.5 - 1, .49, .98, .53, '#ff9e8a', true, .78);
    }
  } else if (id === 'frost') {
    for (let j = -1; j <= 1; j++) {
      const high = j === 0 ? h : h * .62;
      const sx = x + 1.33 * side * j;
      const lean = -.16 * side * (j + 1);
      b.add(sx, high / 2, z, 1.46, high, 1.9, j ? p.stone : '#9acde7', false, .74, lean);
      b.add(sx, high / 2, z + 1.1, .15, high, .2, p.glow, true, .74, lean);
    }
  } else if (id === 'sun') {
    for (let j = 0; j < 5; j++) post(0, h * (j + .5) / 5, 4 - j * .51, h / 5, 4 - j * .51, p.dark);
    post(0, h, 1.44, 1.44, 1.44, p.light, true, .78);
    post(-1.75, h * .45, .22, h * .58, .35, p.glow, true, -.14);
  } else if (id === 'cannon') {
    post(0, h * .31, 2.7, h * .62, 2.7, p.dark);
    post(0, h * .62, 3.9, .7, 3.8, p.trim);
    post(0, h * .62 + 2.61, 1.43, 1.43, 1.43, p.glow, true, .785);
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6;
      post(2.24 * Math.sin(a), h * .62 + 2.61 + 2.24 * Math.cos(a), 1.26, .34, .4, p.trim, false, -a);
    }
  } else {
    post(0, h / 2, 2.7, h, 3.1, p.dark);
    post(-1.34, h / 2, .56, h * .91, 1.81, p.stone);
    post(-1.7, h * .54, .14, h * .65, .33, p.glow, true);
    for (const y of [1.7, h - 1, h]) post(0, y, 3.78, .53, 4.11, p.trim);
    if (id === 'gloves') {
      for (let j = 0; j < 4; j++) post(0, h + j + .75, 3 - .7 * j, 1.2, 3 - .7 * j, p.stone);
      post(0, h + 4.81, .45, 1.41, .45, p.light, true);
    } else if (id === 'gauntlets') {
      for (let j = 0; j < 5; j++) post(-1.7, h * .25 + j * h * .1, .31, .34, 1.62, p.glow, true);
      post(0, h + .24, 3.06, .3, 3.15, p.glow, true);
    } else {
      post(0, h + .41, 2.62, .66, 2.9, side > 0 ? p.glow : '#63dccc', true);
      post(.92, h * .59, .59, h, 3, p.trim, false, -.32);
    }
  }
}
