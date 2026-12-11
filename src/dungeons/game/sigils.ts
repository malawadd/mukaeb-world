import * as T from 'three';
import { texture } from '../../character/rig/geometry';
import { band, block, gem, group, halo, ring, star, tau } from '../../workshop/hands/forms';
import type { BossId } from '../catalog';
import { radius, type GameState } from './model';
import { shapeAt } from './patterns';
import { ordered, ready } from './trial';

const gold = '#ffda85', mint = '#79ffe0', white = '#fffbdc';
type Pen = CanvasRenderingContext2D;

export function marks(id: BossId, parent: T.Group, i: number, color: string) {
  const root = group(parent), token = group(root, [0, .71, 0]);
  const rim = ring(root, [0, .06, 0], .87, .044, gold);
  rim.rotation.x = Math.PI / 2;
  const glow = halo(token, [0, .05, 0], .94, color);
  const light = gem(token, [0, 0, 0], [.16, .21, .16], white, true);
  if (id === 'gloves') {
    band(token, 0, .214, .352, .46, '#de772c', 8);
    band(token, -.215, .384, .394, .085, gold);
    ring(token, [0, .277, 0], .107, .052, gold);
    light.position.y = -.27;
  } else if (id === 'gauntlets') {
    band(token, 0, .49, .42, .48, '#893a32');
    for (const side of [-1, 1]) band(token, .244 * side, .503, .503, .079, gold);
    band(token, .292, .41, .41, .031, '#ffdf91');
  } else if (id === 'bloom') {
    for (let a = 0; a < 6; a++) {
      const petal = group(token);
      petal.rotation.y = tau * a / 6;
      gem(petal, [0, 0, .237], [.166, .327, .125], a % 2 ? '#fa888a' : '#fc526e').rotation.x = .64;
    }
    light.position.y = .18;
  } else if (id === 'magnet') {
    const tint = i === 1 ? '#fd699a' : '#38f4ed';
    band(token, 0, .43, .43, .49, tint, 6);
    block(token, [0, 0, .412], [.46, .1, .061], white);
    if (i !== 1) block(token, [0, 0, .414], [.1, .46, .061], white);
  } else if (id === 'frost') {
    const frame = ring(token, [0, 0, 0], .47, .067, gold);
    frame.scale.x = .72;
    gem(token, [0, 0, 0], [.296, .47, .125], color, true);
  } else {
    star(token, [0, 0, 0], .5, gold, id === 'sun' ? 9 : 5);
    if (id === 'sun') ring(token, [0, 0, 0], .61, .035, white);
  }
  return (s: GameState, current: number, mark = s.marks[i]) => {
    const lit = !ordered(id) || i === current;
    const complete = mark.value === 1;
    root.position.set(mark.x, 0, mark.z);
    rim.material.color.set(complete ? mint : lit ? gold : '#4b5165');
    token.scale.setScalar(complete ? .43 : lit ? 1 : .53);
    glow.material.opacity = lit ? .52 : .07;
    token.rotation.y = .46 * Math.sin(s.time * 2.3 + i);
    token.position.y = complete ? .19 : .74 + .14 * Math.sin(s.time * 3.2 + i);
    token.rotation.z = id === 'gloves' ? .25 * Math.sin(s.time * 4.1) : 0;
  };
}

function stroke(ctx: Pen, paint: string, weight: number) {
  ctx.strokeStyle = paint;
  ctx.lineWidth = weight;
  ctx.stroke();
}

export function paintZone(ctx: Pen, s: GameState, color: string) {
  const pattern = s.pattern;
  if (!pattern) return;
  for (const z of pattern.zones) {
    const age = pattern.age - z.delay;
    if (age < -1.5 || age > z.duration) continue;
    const active = age >= 0;
    const urgency = Math.max(0, Math.min(1, 1 + age / 1.25));
    const shape = shapeAt(z, pattern.age);
    ctx.save();
    ctx.translate(z.x, z.z);
    ctx.rotate(-z.angle);
    ctx.beginPath();
    if (z.shape === 'lane') ctx.rect(-z.radius, -z.length / 2, z.radius * 2, z.length);
    else {
      ctx.arc(0, 0, shape.radius, 0, tau);
      if (shape.inner > 0) { ctx.moveTo(shape.inner, 0); ctx.arc(0, 0, shape.inner, 0, tau, true); }
    }
    ctx.fillStyle = active ? color + 'd8' : 'rgba(234,44,71,' + (.11 + urgency * .3) + ')';
    ctx.fill('evenodd');
    stroke(ctx, active ? '#fff0cb' : '#9f2146', .13);
    stroke(ctx, active ? '#ffffff' : '#ffab85', .06);
    if (!active) {
      ctx.clip('evenodd');
      ctx.beginPath();
      const extent = s.sanctum ? 48 : 9;
      for (let j = -extent * 2; j < extent * 2; j += s.sanctum ? 1.3 : .64) {
        ctx.moveTo(j - extent, -extent);
        ctx.lineTo(j + extent, extent);
      }
      stroke(ctx, '#fff2cd55', .038);
      if (z.shape !== 'lane' && shape.inner === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, shape.radius * urgency, 0, tau);
        stroke(ctx, '#fff4cda6', .054);
      }
    }
    ctx.restore();
  }
}

export function makeSigils(parent: T.Group, id: BossId, color: string, low: boolean) {
  const w = low ? 384 : 768, span = 13.6;
  const { map, ctx } = texture(() => {}, w);
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const ground = new T.Mesh(new T.PlaneGeometry(span, span), new T.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = .053;
  ground.renderOrder = 1;
  parent.add(ground);
  const trial = group(parent);
  const nodes = [0, 1, 2].map(i => marks(id, trial, i, color));
  const gate = group(trial);
  for (let i = 0; i < 3; i++) {
    ring(gate, [0, .11 + i * .079, 0], 1.14 - .11 * i, .045, i === 1 ? white : mint).rotation.x = Math.PI / 2;
  }
  const portal = star(gate, [0, .95, 0], .54, mint, 4);
  halo(gate, [0, .92, .1], 1.54, mint);
  let previous = -1;
  return (s: GameState) => {
    trial.visible = s.mode === 'trial';
    gate.visible = ready(s);
    portal.rotation.y = .65 * Math.sin(s.time * 4);
    portal.position.y = .94 + .15 * Math.sin(s.time * 4.2);
    const index = s.marks.findIndex(mark => mark.value < 1);
    if (trial.visible) for (const update of nodes) update(s, index);
    if (low && s.time > previous && s.time - previous < .038) return;
    previous = s.time;
    ctx.setTransform(w / span, 0, 0, w / span, w / 2, w / 2);
    ctx.clearRect(-7, -7, 14, 14);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius + .29, 0, tau);
    ctx.clip();
    paintZone(ctx, s, color);
    if (trial.visible) {
      if (ordered(id) && index >= 0) {
        const next = s.marks[index];
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([.16, .21]);
        ctx.lineDashOffset = -s.time * .82;
        ctx.moveTo(s.player.x, s.player.z);
        ctx.lineTo(next.x, next.z);
        stroke(ctx, '#fff8c4c9', .075);
        ctx.restore();
      }
      for (const [i, m] of s.marks.entries()) {
        ctx.beginPath();
        ctx.arc(m.x, m.z, .86, 0, tau);
        ctx.fillStyle = m.value === 1 ? '#1fc59985' : !ordered(id) || i === index ? '#ffe8a787' : '#22354899';
        ctx.fill();
        if (m.value > 0) {
          ctx.beginPath();
          ctx.arc(m.x, m.z, .71, -Math.PI / 2, -.5 * Math.PI + m.value * tau);
          stroke(ctx, mint, .112);
        }
      }
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(s.player.x, s.player.z, .785, 0, tau);
    stroke(ctx, '#403647', .099);
    stroke(ctx, s.invincible > 0 ? mint : white, .054);
    map.needsUpdate = true;
  };
}
