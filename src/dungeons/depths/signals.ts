import * as T from 'three';
import { texture } from '../../character/rig/geometry';
import { band, gem, group, halo, ring, star } from '../../workshop/hands/forms';
import type { BossId } from '../catalog';
import { marks, paintZone } from '../game/sigils';
import { activeSeal, sanctumFloor, sealRadius } from '../game/sanctum';
import { makeImpacts } from '../game/impacts';
import { markedHall, type Trip } from './journey';
import type { Palette } from './light';

function floorAlerts(root: T.Group, low: boolean, p: Palette) {
  const w = low ? 512 : 1024;
  const span = 38;
  const { map, ctx } = texture(() => {}, w);
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const mesh = new T.Mesh(new T.PlaneGeometry(span, span), new T.MeshBasicMaterial({
    map, transparent: true, toneMapped: false, depthWrite: false,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  root.add(mesh);
  let prior = -1;
  return (trip: Trip) => {
    const { state, danger, route, room } = trip;
    mesh.visible = !!danger || !!state.pattern;
    if (!mesh.visible || low && state.time > prior && state.time - prior < .048) return;
    prior = state.time;
    const site = route.sites[room];
    mesh.position.set(site.x, site.y + .15, site.z);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, w);
    const m = w / span;
    ctx.setTransform(m, 0, 0, m, w / 2 - site.x * m, w / 2 - site.z * m);
    ctx.save();
    ctx.beginPath();
    if (state.sanctum) {
      sanctumFloor.forEach(v => ctx.lineTo(v.x, v.z));
      ctx.closePath();
      ctx.clip();
      paintZone(ctx, state, p.glow);
    } else if (danger) {
      for (const slab of route.platforms[room]) ctx.rect(slab.x - slab.w / 2, slab.z - slab.d / 2, slab.w, slab.d);
      ctx.clip();
      const { x, z, d, w: width, at } = danger;
      const left = x - width / 2, front = z - d / 2;
      const age = state.time - at;
      ctx.fillStyle = age >= 0 ? '#fff1a3da' : '#ff354888';
      ctx.fillRect(left, front, width, d);
      ctx.lineWidth = .15;
      ctx.strokeStyle = '#fff4bc';
      ctx.strokeRect(left, front, width, d);
      ctx.fillStyle = '#ff895e88';
      ctx.fillRect(left, front, width, d * T.MathUtils.clamp(1 + age / 2, 0, 1));
    }
    ctx.restore();
    map.needsUpdate = true;
  };
}

function pillar(parent: T.Group, id: BossId, i: number, p: Palette) {
  const root = group(parent);
  const token = group(root);
  const update = marks(id, token, i, p.glow);
  const column = new T.Mesh(new T.CylinderGeometry(.06, .34, 7.5, 7, 1, true),
    new T.MeshBasicMaterial({ color: p.light, transparent: true, opacity: .35, blending: T.AdditiveBlending, depthWrite: false }));
  root.add(column);
  const ringLight = ring(root, [0, .16, 0], 1.79, .07, '#ffefa4');
  ringLight.rotation.x = Math.PI / 2;
  const icon = star(root, [0, 3.8, 0], .57, '#fff8ac', 4);
  const glow = halo(root, [0, 3.8, 0], 1.54, p.light);
  return (trip: Trip) => {
    const { state: s, route } = trip;
    const ritual = s.sanctum;
    const room = markedHall(trip);
    const list = ritual?.seals ?? trip.nodes[room];
    const mark = list[i];
    root.visible = !!mark && (!ritual || ritual.objective === 'active');
    if (!root.visible) return;
    const current = list.findIndex(m => m.value < 1);
    const active = ritual ? activeSeal(s, i) :
      mark.value < 1 && (id !== 'magnet' && id !== 'cannon' || i === current);
    const scale = ritual ? sealRadius : 1.8;
    root.position.set(mark.x, route.sites[room].y, mark.z);
    token.scale.setScalar(scale / .87);
    update(s, current, { x: 0, z: 0, value: mark.value });
    icon.visible = glow.visible = column.visible = active;
    ringLight.material.color.set(mark.value === 1 ? '#79ffe0' : active ? '#ffe978' : '#566388');
    ringLight.scale.setScalar(scale / 1.79);
    column.position.y = 3.76;
    icon.position.y = glow.position.y = 3.94 + .22 * Math.sin(s.time * 3);
    glow.material.opacity = .66;
    icon.rotation.y = Math.sin(s.time) * .64;
    icon.rotation.z = Math.PI * .25 * Math.sin(s.time * 1.7);
  };
}

function spring(parent: T.Group, p: Palette) {
  const base = group(parent);
  const water = '#77ffdc';
  band(base, .18, 1.67, 1.8, .36, p.dark, 8);
  band(base, .39, 1.61, 1.67, .12, p.trim, 8);
  band(base, .49, 1.42, 1.42, .12, water, 8);
  const fountain = group(base);
  const crystal = gem(fountain, [0, 0, 0], [.58, 1.16, .58], water, true);
  const arc = ring(fountain, [0, 0, 0], 1.31, .072, p.light);
  const glint = halo(fountain, [0, 0, 0], 3.4, water);
  const ripple = ring(base, [0, .57, 0], 1, .04, '#d9ffed');
  ripple.rotation.x = Math.PI / 2;
  return (trip: Trip) => {
    const { x, y, z, room } = trip.route.spring;
    base.visible = trip.room <= room + 1 && !trip.state.sanctum;
    if (!base.visible) return;
    const t = trip.state.time;
    base.position.set(x, y, z);
    fountain.visible = !trip.remembered;
    fountain.position.y = 2.5 + .31 * Math.sin(t * 2);
    crystal.rotation.y = t;
    arc.rotation.y = .52 * Math.sin(t);
    glint.material.opacity = .54 + Math.sin(t * 3) * .12;
    ripple.scale.setScalar(.19 + (t * .74) % 1.18);
  };
}

export function signals(root: T.Group, id: BossId, p: Palette, low: boolean) {
  const floor = floorAlerts(root, low, p);
  const water = spring(root, p);
  const pillars = [0, 1, 2].map(i => pillar(root, id, i, p));
  const flashes = group(root);
  const impact = makeImpacts(flashes, id, p.glow, low, true);
  const danger = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial({ color: p.glow }), low ? 19 : 47);
  danger.frustumCulled = false;
  const temp = new T.Object3D();
  root.add(danger);
  return (trip: Trip) => {
    floor(trip);
    water(trip);
    for (const show of pillars) show(trip);
    flashes.position.y = trip.altitude;
    impact(trip.state);
    const hazard = trip.danger;
    danger.visible = !!hazard && trip.state.time >= hazard.at;
    if (danger.visible && hazard) {
      const ratio = (trip.state.time - hazard.at) / hazard.length;
      for (let i = 0; i < danger.count; i++) {
        temp.position.set(hazard.x + hazard.w * ((i * .618) % 1 - .5), trip.altitude + .6 + Math.sin(i) * .51,
          hazard.z + hazard.d * ((i * .723) % 1 - .5));
        temp.scale.set(.14, Math.sin(Math.PI * ratio) * (i % 3 + 1), .14);
        temp.updateMatrix();
        danger.setMatrixAt(i, temp.matrix);
      }
      danger.instanceMatrix.needsUpdate = true;
    }
  };
}
