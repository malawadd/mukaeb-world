import * as T from 'three';
import { polar, seed, Studio, tau, unlit, type XYZ } from './studio';

export function surface(s: Studio, y: number, radius = 2, kind: 'water' | 'magma' | 'round' = 'water') {
  const time = { value: 0 };
  const shader = new T.ShaderMaterial({
    uniforms: { time, radius: { value: radius } },
    defines: { MAGMA: Number(kind === 'magma'), ROUND_POOL: Number(kind === 'round') },
    vertexShader: `
      varying vec2 point;
      void main() {
        point = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float radius;
      varying vec2 point;
      vec2 hash(vec2 p) {
        return fract(sin(vec2(dot(p,vec2(93.,83.)),dot(p,vec2(17.,143.))))*4327.);
      }
      void main() {
        vec2 uv = floor(point * 31.) / 31.;
        float shore = (ROUND_POOL == 1 ? length(uv) : max(abs(uv.x), abs(uv.y))) / radius;
        vec2 shift = vec2(sin(time + uv.y * 4.),cos(time + uv.x * 3.));
        vec2 p = uv * 2.65 + .19 * shift;
        vec2 closest = vec2(8.);
        for (int i=-1; i<=1; ++i) for (int j=-1; j<=1; ++j) {
          vec2 cell = floor(p)+vec2(float(i),float(j));
          vec2 delta = cell + .5 + .36 * sin(time + 6.283185 * hash(cell)) - p;
          float d = dot(delta,delta);
          closest = vec2(min(closest.x,d),min(closest.y,max(closest.x,d)));
        }
        float edge = closest.y-closest.x;
        float swell = .5+.24*sin(uv.y*9.+shift.x+time*2.)+.26*cos(uv.x*7.+shift.y-time);
        vec3 c;
        #if MAGMA
          c = mix(vec3(.42,.006,.002),vec3(1.,.065,.001),swell);
          c = mix(c,vec3(1.,.38,.006),1.-smoothstep(.035,.30,edge));
          c = mix(c,vec3(1.,.83,.09),1.-smoothstep(.01,.063,edge));
        #else
          c = mix(vec3(.002,.13,.31),vec3(.005,.68,.68),.15 + .58*swell);
          c = mix(c,vec3(.09,.82,.67),smoothstep(.47,1.,shore)*.78);
          c += vec3(.15,.38,.36) * (1.-smoothstep(.008,.092,edge)) * (.25 + .75*swell);
          c = mix(c,vec3(.82,1.,.99),smoothstep(.93,.98,shore+.052*swell));
        #endif
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const geo = kind === 'round' ? new T.CircleGeometry(radius, 24) : new T.PlaneGeometry(radius * 2, radius * 2);
  s.mesh(geo, shader, [0, y, 0], s.kit.root).rotation.x = -Math.PI / 2;
  s.motion.push(p => { time.value = p * tau; });
}

export function rings(s: Studio, x: number, y: number, z: number, radius: number, offset = 0, count = 3) {
  for (let i = 0; i < count; i++) {
    const mat = new T.MeshBasicMaterial({ color: 0xd8ffff, depthWrite: false, transparent: true });
    const ring = s.mesh(new T.RingGeometry(.955, 1, 24, 1, 0, tau * .84), mat, [x, y, z], s.kit.root);
    ring.rotation.x = -Math.PI / 2;
    s.motion.push(p => {
      const t = (p * 2 + i / count + offset) % 1;
      ring.scale.setScalar((.12 + .88 * t) * radius);
      ring.rotation.z = t + i * 2 + offset;
      mat.opacity = .87 * Math.sin(Math.PI * t);
    });
  }
}

export function splash(s: Studio, pos: XYZ, height: number, spread: number, count: number) {
  const bubbles = [0xf4ffff, 0xbbffff, 0x4adff7].map(unlit);
  for (let i = 0; i < (s.kit.low ? Math.ceil(count * .55) : count); i++) {
    const a = tau * seed(i + pos[0]), r = spread * (.31 + .69 * seed(i + 27));
    const size = .036 + .05 * seed(i + 62);
    const drop = s.block([0, 0, 0], [1, 1, 1], bubbles[i % 3], s.kit.root);
    s.motion.push(p => {
      const t = (p * (4 + i % 3) + seed(i)) % 1;
      const [x, y, z] = polar(a, height * (.48 + .52 * seed(i + 2)) * 4 * t * (1 - t), t * r);
      drop.position.set(pos[0] + x, pos[1] + y, pos[2] + z);
      drop.rotation.set(t * 3 + i, a, t * 5 + i);
      const w = size * Math.sin(t * Math.PI) ** .3;
      drop.scale.set(w, w * 1.5, w);
    });
  }
}

export function glitter(s: Studio, y: number, count: number, radius: number) {
  const bright = unlit(0xe5ffff);
  for (let i = 0; i < count; i++) {
    const [x, , z] = polar(i * 2.4, 0, radius * Math.sqrt(seed(i + 22)));
    const gleam = s.block([x, y, z], [1, 1, 1], bright, s.kit.root);
    s.motion.push(p => {
      const t = p * tau * (1 + i % 3) + i;
      gleam.position.x = x + .077 * Math.sin(t);
      const size = .018 * (1 + Math.cos(t)) ** 2;
      gleam.scale.set(size * 3.6, size * .37, size * .66);
    });
  }
}
