import * as T from 'three';
import { texture } from '../../character/rig/geometry';
import { band, block, gem, group, halo, tau } from '../../workshop/hands/forms';

function mosaic() {
  return texture((ctx, size) => {
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / 1024, size / 1024);
    function disc(radius: number, paint: string) {
      ctx.fillStyle = paint;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      ctx.fill();
    }
    disc(512, '#ffc46d');
    disc(501, '#633949');
    disc(494, '#195057');
    disc(451, '#f3ab54');
    disc(443, '#794739');
    disc(437, '#f9d094');
    for (let i = 0; i < 48; i++) {
      ctx.rotate(tau / 48);
      ctx.fillStyle = i % 2 ? '#70d3be' : '#ffd687';
      ctx.beginPath();
      ctx.moveTo(-25, 473);
      ctx.lineTo(0, 458);
      ctx.lineTo(25, 473);
      ctx.lineTo(0, 487);
      ctx.fill();
      ctx.fillStyle = '#b46445';
      ctx.fillRect(-1.4, 364, 2.8, 73);
    }
    disc(369, '#ae6441');
    disc(365, '#e3a96e');
    disc(356, '#ffda9d');
    for (let i = -5; i <= 5; i++) {
      const x = i * 64;
      const y = Math.sqrt(356 ** 2 - x * x);
      ctx.fillStyle = '#99503f24';
      ctx.fillRect(x, -y, 2, y * 2);
      ctx.fillRect(-y, x, y * 2, 2);
    }
    disc(205, '#d08c51');
    disc(199, '#ffdb9f');
    disc(193, '#c37e47');
    disc(190, '#ffd395');
    for (let i = 0; i < 8; i++) {
      ctx.rotate(tau / 8);
      ctx.beginPath();
      ctx.moveTo(-31, 80);
      ctx.lineTo(0, i % 2 ? 139 : 180);
      ctx.lineTo(31, 80);
      ctx.lineTo(0, 26);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#edaa60' : '#ce814c';
      ctx.fill();
    }
    disc(47, '#ba6f47');
    disc(39, '#fdebba');
    disc(30, '#408d83');
  }, 1024).map;
}

function lantern(parent: T.Group, side: number) {
  const post = group(parent, [side * 3.34, .01, -1.9]);
  post.scale.setScalar(.82);
  block(post, [0, .135, 0], [.69, .27, .69], '#523c40', .055);
  block(post, [0, .324, 0], [.56, .145, .56], '#da8643');
  block(post, [0, .557, 0], [.46, .39, .46], '#285658');
  block(post, [0, .777, 0], [.61, .094, .61], '#ffb05a');
  const glass = block(post, [0, 1.08, 0], [.35, .61, .35], '#ffe57f').material;
  if (glass instanceof T.MeshStandardMaterial) glass.emissive.set('#ffb445');
  for (const x of [-.19, .19]) for (const z of [-.19, .19]) {
    block(post, [x, 1.08, z], [.053, .625, .053], '#713a36', .008);
  }
  block(post, [0, 1.39, 0], [.58, .1, .58], '#914739');
  band(post, 1.497, .094, .381, .16, '#2a5056', 4).rotation.y = Math.PI / 4;
  gem(post, [0, 1.63, 0], [.1, .23, .1], '#ffd888', true);
  halo(post, [0, 1.08, .28], .91, '#ff9f37').material.opacity = .77;
  return post;
}

export function lightCourt(scene: T.Scene, low: boolean) {
  const key = new T.DirectionalLight(0xffe3bc, 2.16);
  key.position.set(-4, 8, 5);
  const rim = new T.DirectionalLight(0xffb788, 1.32);
  rim.position.set(4, 4, -6);
  scene.add(key, rim, new T.HemisphereLight(0xfff3e9, 0xcda6af, 1.87));
  key.castShadow = !low;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = .015;
  key.shadow.bias = -.00035;
  return key;
}

export function makeCourt(scene: T.Scene) {
  const base = group(scene);
  band(base, -.322, 4.33, 4.18, .28, '#162f3c', 32);
  band(base, -.227, 4.35, 4.35, .065, '#ffa44d', 32);
  band(base, -.123, 4.36, 4.36, .16, '#126166', 32);
  band(base, -.045, 4.38, 4.38, .08, '#ffb74d', 32);
  const surface = new T.Mesh(new T.CircleGeometry(4.38, 32), new T.MeshStandardMaterial({ map: mosaic() }));
  surface.rotation.x = -Math.PI / 2;
  surface.receiveShadow = true;
  base.add(surface);
  const lamps = [-1, 1].map(side => lantern(base, side));
  return (camera: T.Camera) => {
    for (const lamp of lamps) lamp.visible = lamp.position.dot(camera.position) < 0;
  };
}
