import type { BossId } from '../../catalog';
import { T, type Masonry } from './masonry';

// A single surface keeps rivers and cloud streaks continuous between culled rooms.
const strata: Record<BossId, [number, number, number, number]> = {
  gloves: [0x6396bf, 0x9bc7e1, 0xdef5fa, 0xfff8e8],
  gauntlets: [0x5a1a29, 0x981e22, 0xff591a, 0xffca55],
  cannon: [0x100e34, 0x282053, 0x603999, 0xd3ccff],
  frost: [0x0a274c, 0x164a77, 0x3996ac, 0xabffff],
  bloom: [0x092836, 0x0a594c, 0x289779, 0xa4dfaa],
  sun: [0x783137, 0xb75436, 0xe28c48, 0xffcb76],
  magnet: [0x1c102d, 0x341936, 0x682345, 0xc34573],
};

export function abyss(s: Masonry, id: BossId) {
  const [shadow, body, light, edge] = strata[id].map(value => ({ value: new T.Color(value) }));
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), shadow, body, light, edge, clock },
    defines: { [id.toUpperCase()]: 1, DETAIL: Number(!s.low) },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 coord;
      void main() {
        coord = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 coord;
      uniform vec3 shadow, body, light, edge;
      uniform float clock;

      float hash(vec2 p) {
        vec3 q = fract(p.xyx * vec3(.1083,.1177,.1227));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float pigment(vec2 p) {
        vec2 f = fract(p), cell = floor(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),
                   mix(hash(cell+vec2(0.,1.)),hash(cell+vec2(1.)),f.x),f.y);
      }
      void main() {
        vec2 p = coord*.062;
        float t = clock;
        #if defined(GLOVES)
          p = p*vec2(.67,1.35) + vec2(t*.041,0.);
        #elif defined(GAUNTLETS)
          p.y += .08*t;
        #elif defined(SUN)
          p = vec2(.42*p.x,1.72*p.y+.43*p.x);
        #elif defined(BLOOM) || defined(FROST)
          p *= vec2(1.,1.47);
        #endif
        float a = pigment(p);
        #if DETAIL
          a = a*.68 + pigment(p*2.21+vec2(11.,7.))*.24 + pigment(p*5.13)*.08;
        #endif
        float tone = smoothstep(.16,.83,a);
        float ridge = .0;
        #if defined(GAUNTLETS)
          float river = abs(a - .5);
          tone = 1.-smoothstep(.04,.314,river);
          ridge = (1.-smoothstep(.002,.044,river))*(.57+.23*sin(t*1.28+p.x*3.58));
        #elif defined(CANNON)
          vec2 field = coord*.68;
          vec2 tile = floor(field);
          vec2 star = fract(field)-.5;
          float r = hash(tile);
          tone *= .81;
          ridge = step(.823,r)*(1.-smoothstep(.033,.149,length(star)))*(.73+.23*cos(t+r*52.));
        #elif defined(SUN)
          tone = mix(tone,step(.48,a),.28);
          ridge = .34*(1.-smoothstep(0.,.023,abs(a-.48-.004*cos(p.x*5.+t))));
        #elif defined(MAGNET)
          tone *= .76;
          ridge = .62*(1.-smoothstep(.0,.019,abs(a-.619)))*(.55+.35*sin(p.x*4.+t*.62));
        #elif defined(GLOVES)
          tone = .17+.83*tone;
          ridge = .29*smoothstep(.649,.69,a);
        #else
          float swell = sin(p.y*14.+p.x*3.+a*26.-t*1.396);
          ridge = smoothstep(.92,1.,swell)*smoothstep(.48,.72,a)*.45;
        #endif
        vec3 color = mix(shadow,body,smoothstep(.04,.53,tone));
        color = mix(color,light,smoothstep(.49,1.,tone));
        gl_FragColor = vec4(mix(color,edge,ridge),1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.a *= 1.-smoothstep(85.,196.,vFogDepth);
        #endif
      }`,
  });
  const field = s.mesh(new T.PlaneGeometry(780, 780), material, [0, -36.73, 79], s.kit.root);
  field.renderOrder = -100;
  field.rotation.x = -Math.PI / 2;
  s.animate.push(t => {
    clock.value = t;
  });
}
