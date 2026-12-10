import * as T from 'three';
import { bronze, gold, ink, teal, trim } from './hearth';
import { glitter, rings, splash, surface } from './liquid';
import { polar, Studio, tau, unlit, type XYZ } from './studio';

function jet(s: Studio, start: XYZ, bend: XYZ, end: XYZ, radius: number, offset: number) {
  const arc = new T.QuadraticBezierCurve3(new T.Vector3(...start), new T.Vector3(...bend), new T.Vector3(...end));
  const flow = { value: 0 };
  const mat = new T.ShaderMaterial({
    uniforms: { flow },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform float flow;
      void main() {
        float stripe = fract(coord.y * 3. + .06 * sin(coord.x * 4. + flow));
        float bead = sin(coord.x * 29. - flow * 6.) * .5 + .5;
        vec3 low = vec3(.009,.43,.76);
        vec3 c = mix(low,vec3(.23,.93,1.),stripe);
        if(stripe>.84 || (bead>.91 && stripe>.45)) c = vec3(.84,1.,1.);
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  s.mesh(new T.TubeGeometry(arc, 20, radius, 8, false), mat, [0, 0, 0], s.kit.root);
  const drops = [0xa6feff, 0xefffff].map(c => s.gem([0, 0, 0], [1, 1, 1], unlit(c), s.kit.root));
  s.motion.push(p => {
    flow.value = (p + offset) * tau;
    drops.forEach((m, i) => {
      const t = (p * 4 + i * .5 + offset) % 1;
      arc.getPoint(t, m.position);
      m.position.y += .031 * Math.sin(Math.PI * t);
      m.scale.setScalar(radius * 1.55 * Math.sin(Math.PI * t) ** .3);
    });
  });
}

export function fountain(s: Studio) {
  const ivory = s.paint(0xfff6ef, 'marble');
  s.shadow([0, .005, 0], 2.18, 2.18, .31);
  const tier = (y: number, h: number, r1: number, r2: number, color: number | T.Material, sides = 12) =>
    s.drum([0, y + h / 2, 0], r1, r2, h, sides, color);
  tier(0, .16, 2.19, 2.07, ivory, 24);
  tier(.16, .055, 2.16, 2.18, gold, 24);
  tier(.215, .18, 2.15, 2.15, teal, 24);
  tier(.395, .04, 2.17, 2.15, trim, 24);
  surface(s, .449, 2.04, 'round');
  glitter(s, .457, 16, 1.88);
  for (let i = 0; i < 24; i++) {
    const a = tau * (i + .5) / 24, panel = s.group([0, 0, 0]);
    panel.rotation.y = a;
    s.block([0, .469, 2.037], [.523, .122, .269], i % 3 === 0 ? 0xf4d59d : ivory, panel, true);
    s.block([0, .305, 2.133], [.102, .102, .035], i % 2 ? gold : 0x90eee1, panel).rotation.z = Math.PI / 4;
    s.block([.218, .305, 2.13], [.042, .177, .05], ink, panel);
  }
  s.shadow([0, .454, 0], .97, .97, .28);
  tier(.45, .122, .783, .88, teal);
  tier(.572, .07, .72, .78, gold);
  tier(.642, .2, .432, .72, ivory);
  tier(.842, .07, .39, .46, bronze);
  tier(.912, .46, .346, .39, teal);
  tier(1.372, .08, .478, .386, gold);
  tier(1.452, .277, .919, .43, ivory);
  tier(1.729, .088, .969, .919, gold);
  tier(1.817, .12, 1, .969, teal);
  tier(1.937, .065, 1.03, 1, trim);
  surface(s, 2.012, .934, 'round');
  tier(2.012, .15, .28, .48, ivory);
  tier(2.162, .13, .186, .28, gold);
  tier(2.292, .19, .106, .186, teal);
  tier(2.482, .09, .163, .113, trim);
  for (let i = 0; i < 12; i++) {
    const a = (i + .5) * tau / 12;
    const panel = s.group([0, 0, 0]);
    panel.rotation.y = a;
    s.block([0, 1.143, .351], [.085, .46, .055], 0x54baae, panel, true);
    s.block([0, 1.882, .959], [.092, .092, .051], gold, panel).rotation.z = Math.PI / 4;
    const petal = s.gem([0, 2.29, .252], [.09, .247, .08], i % 2 ? gold : trim, panel);
    petal.rotation.x = .54;
    if (i % 2) continue;
    s.block([0, 1.989, .985], [.205, .119, .234], bronze, panel, true);
    s.block([0, 2.04, 1.053], [.167, .061, .11], gold, panel);
    const impact = polar(a, .46, 1.64);
    jet(s, polar(a, 2.052, .976), polar(a, 2.37, 1.581), impact, .052, i / 12);
    rings(s, impact[0], .465, impact[2], .283, i / 12, 2);
    splash(s, impact, .224, .26, 5);
    jet(s, polar(a, 2.57, .05), polar(a, 3.62, .53), polar(a, 2.026, .762), .038, i * .36);
  }
  splash(s, [0, 2.568, 0], .925, .44, 14);
  rings(s, 0, 2.024, 0, .93);
}
