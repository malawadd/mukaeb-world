import * as T from 'three';
import { FPS } from '../../../character/animations/model';
import { motionSeconds } from '../../catalog';
import { animationJointRests } from '../../../character/animations/rig';
import { poseAt } from '../motion';
import { gem, group, halo, star, tau } from '../forms';

export const { smoothstep: rise } = T.MathUtils;
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const unit = (x: number, start: number, end: number) => clamp((x - start) / (end - start));
export const pulse = (x: number, a: number, b: number, c: number) => rise(x, a, b) * (1 - rise(x, b, c));
export const ease = (x: number) => 1 - (1 - x) ** 3;
export type Tick = (t: number) => void;
export type Path = (out: T.Vector3, t: number, u: number) => void;
export type Hand = {
  tip: (out: T.Vector3) => T.Vector3;
  direction: (out: T.Vector3) => T.Vector3;
  path: (out: T.Vector3, t: number) => T.Vector3;
  side: number;
};
export type Fx = {
  root: T.Group;
  low: boolean;
  special: boolean;
  peak: number;
  hands: Hand[];
  add: (sample: Tick) => void;
};

function contactPoint(id: string, index: number) {
  if (id === 'cannon' && index) return new T.Vector3(0, 0, .7);
  if (id === 'bare') return new T.Vector3(0, 0, .096);
  if (id === 'gloves' || id === 'gauntlets') return new T.Vector3(0, .367, -.054);
  if (id === 'bloom') return new T.Vector3(0, .328, -.048);
  if (id === 'magnet') return new T.Vector3(0, .55, 0);
  if (id === 'frost') return new T.Vector3(0, .72, -.055);
  return new T.Vector3(0, .13, .26);
}

// Bake at the clip rate, so a backwards seek and a first visit to a frame have identical tails.
export function hands(actor: T.Group, id: string, motion: 'attack' | 'special'): Hand[] {
  const frames = motionSeconds[motion] * FPS;
  const keys = Array.from({ length: frames + 1 }, (_, i) => poseAt(id, motion, i / frames));
  const rotation = new T.Euler();
  return (['leftHand', 'rightHand'] as const).map((name, index) => {
    const rest = new T.Vector3(...animationJointRests[name]);
    const socket = actor.getObjectByName(index ? 'right-hand' : 'left-hand')!;
    const gear = socket.getObjectByName('hand-gear')!;
    const offset = contactPoint(id, index);
    const positions = keys.map(({ pose, hands }) => {
      const joint = pose[name];
      return offset.clone().multiplyScalar(hands[index].scale).applyEuler(rotation.set(...joint.rotation))
        .add(rest).add(new T.Vector3(...joint.position));
    });
    return {
      side: index ? 1 : -1,
      tip(out) { return out.copy(offset).multiplyScalar(gear.scale.y).applyQuaternion(socket.quaternion).add(socket.position); },
      direction(out) { return out.set(0, 1, 0).applyQuaternion(socket.quaternion); },
      path(out, t) {
        const frame = clamp(t) * frames, a = Math.min(frames - 1, Math.floor(frame));
        return out.copy(positions[a]).lerp(positions[a + 1], frame - a);
      },
    };
  });
}

// The taper and the narrow white edge are painted into the strip. UVs follow its length.
function brush(color: string, accent: string) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const ramp = ctx.createLinearGradient(0, 0, 0, c.height);
  ramp.addColorStop(0, color + '11');
  ramp.addColorStop(.28, color + 'a0');
  ramp.addColorStop(.63, color);
  ramp.addColorStop(.71, accent);
  ramp.addColorStop(.85, accent);
  ramp.addColorStop(1, color);
  ctx.fillStyle = ramp;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = accent + '99';
  for (let i = 0; i < 8; i++) ctx.fillRect((i * 39) % 119, (i * 7) % 19, 10 + i * 3, 1);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

type BrushLayer = Pick<Fx, 'root' | 'low' | 'add'>;

export function ribbon(fx: BrushLayer, color: string, accent: string, width: number, alpha: TickValue, path: Path, ground = false) {
  const n = fx.low ? 22 : 42;
  const geo = new T.PlaneGeometry(1, 1, n, 1);
  const position = geo.getAttribute('position') as T.BufferAttribute;
  position.setUsage(T.DynamicDrawUsage);
  const mat = new T.MeshBasicMaterial({
    map: brush(color, accent), transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  fx.root.add(mesh);
  const line = Array.from({ length: n + 1 }, () => new T.Vector3());
  const facing = ground ? new T.Vector3(0, 1, 0) : new T.Vector3(.14, .16, 1).normalize();
  const edge = new T.Vector3();
  fx.add(t => {
    const k = alpha(t);
    mesh.visible = k > .003;
    if (!mesh.visible) return;
    mat.opacity = Math.min(1, k * 1.5);
    for (let i = 0; i <= n; i++) path(line[i], t, i / n);
    for (let i = 0; i <= n; i++) {
      const p = line[i], u = i / n;
      edge.subVectors(line[Math.min(n, i + 1)], line[Math.max(0, i - 1)]).cross(facing).normalize();
      edge.multiplyScalar(width * k * Math.sin(u * Math.PI) ** .49 * (.33 + .67 * u));
      position.setXYZ(i, p.x + edge.x, p.y + edge.y, p.z + edge.z);
      position.setXYZ(i + n + 1, p.x - edge.x, p.y - edge.y, p.z - edge.z);
    }
    position.needsUpdate = true;
  });
}

type TickValue = (t: number) => number;

export function trail(fx: Fx, hand: Hand, color: string, alpha: TickValue, width: number, lag = .15) {
  ribbon(fx, color, '#fffadc', width, alpha, (out, t, u) => {
    hand.path(out, t - lag * (1 - u));
    out.z -= .21 * (1 - u);
  });
}

export function spray(fx: BrushLayer, center: T.Vector3, peak: number, radius: number, colors: string[], count = 12, stars = false) {
  const g = group(fx.root);
  g.position.copy(center);
  const glow = halo(g, [0, 0, 0], radius * .78, colors[0]);
  const size = fx.low ? Math.ceil(count * .58) : count;
  for (let i = 0; i < size; i++) {
    const a = i * tau / size + .19, r = radius * (.69 + .29 * Math.sin(23.3 * i));
    const color = colors[i % colors.length];
    const sparkle = stars && i % 2 === 0;
    const part = sparkle ? star(g, [0, 0, 0], 1, color, i % 4 ? 4 : 5) : gem(g, [0, 0, 0], [1, 1, 1], color, true);
    const start = peak - .057 + .033 * (i % 3) / 2, end = peak + .14 + .101 * (i % 4) / 3;
    fx.add(t => {
      const f = unit(t, start, end), k = pulse(t, start, peak + .015, end);
      part.visible = k > .005;
      if (!part.visible) return;
      const d = (.28 + .86 * ease(f)) * r;
      part.position.set(d * Math.sin(a), d * Math.cos(a) - .32 * f ** 2, d * .33 * Math.sin(3 * a));
      part.rotation.z = sparkle ? a + 3 * f : -a;
      const w = radius * k * (sparkle ? .124 : .042);
      part.scale.set(w, sparkle ? w : w * (5.4 - 4.1 * f), w);
    });
  }
  fx.add(t => {
    g.visible = t > peak - .06 && t < peak + .25;
    glow.material.opacity = .47 * pulse(t, peak - .054, peak, peak + .134);
  });
}
