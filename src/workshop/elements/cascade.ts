import * as T from 'three';
import { seed, Studio } from './studio';

// Each strip has its own lip and falling speed. Adjacent faces join at the edges.
export function cascade(s: Studio, path: [number, number, number, number][], hot = false) {
  const verts: number[] = [], indices: number[] = [], uvs: number[] = [];
  const steps = hot ? 9 : 15;
  let distance = 0;
  for (const [row, [x, y, z, span]] of path.entries()) {
    if (row) distance += Math.hypot(path[row - 1][1] - y, path[row - 1][2] - z);
    for (let i = -1; i <= steps + 1; i++) {
      const margin = i === -1 || i === steps + 1;
      const u = Math.max(0, Math.min(i / steps, 1));
      const offset = margin ? -.19 : seed(i + 23) * .054;
      verts.push(x + span * (u - .5), y + (row < 3 ? offset : 0), z + offset);
      uvs.push(u, distance);
      if (row && i >= 0) {
        const a = verts.length / 3 - 1, b = a - steps - 3;
        indices.push(a - 1, a, b, b, b - 1, a - 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  const time = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { time, total: { value: distance } }, side: T.DoubleSide,
    defines: { HOT: Number(hot) },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float total;
      varying vec2 coord;
      void main() {
        float x = coord.x;
        float y = floor(coord.y*20.)*.05;
        float col = floor(x*21.);
        float band = fract(sin(col*13.524)*1317.);
        float v = fract(y * (.7 + .24*band) - time * (HOT==1 ? 2. : 7.+floor(3.*band)) + band*23.);
        float glint = smoothstep(.72,.85,v);
        float border = smoothstep(.39,.499,abs(x-.5));
        #if HOT
          vec3 c = mix(vec3(.82,.025,.002),vec3(1.,.39,.002),band);
          c = mix(c,vec3(1.,.79,.025),glint*.83);
          c = mix(c,vec3(.35,.012,.002),border*.88);
        #else
          vec3 c = mix(vec3(.005,.26,.62),vec3(.014,.78,.9),band);
          float foam = max(smoothstep(total-.46,total-.05,y+.14*band),1.-smoothstep(.04,.2,abs(y-1.19)));
          c = mix(c,vec3(.74,1.,1.),max(max(glint*.76,border*.72),foam));
        #endif
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  s.mesh(geometry, material, [0, 0, 0], s.kit.root);
  s.motion.push(p => { time.value = p; });
}
