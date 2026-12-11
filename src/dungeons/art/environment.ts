import * as T from 'three';
import { surface } from '../../workshop/elements/liquid';
import { polar, seed, Studio, tau } from '../../workshop/elements/studio';
import { surfaceMap } from '../../workshop/materials';
import type { BossId } from '../catalog';
import { palette, paving } from './paving';
import { crypt, freight, orchard, smelter } from './basins';
import { orrery, steps, terraces } from './relics';

const places = { gloves: steps, gauntlets: smelter, cannon: orrery, frost: crypt, bloom: orchard, sun: terraces, magnet: freight };

function sky(root: T.Group, id: BossId, low: boolean) {
  const p = palette[id];
  const time = { value: 0 };
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { time, top: { value: new T.Color(p[7]) }, bottom: { value: new T.Color(p[6]) } },
      depthWrite: false,
      vertexShader: `
      varying vec2 point;
      void main() {
        point = uv;
        gl_Position = vec4(position.xy, .9999, 1.);
      }`,
      fragmentShader: `
      uniform vec3 top, bottom;
      uniform float time;
      varying vec2 point;
      void main() {
        vec2 uv = floor(point * vec2(520., 320.)) / vec2(520., 320.);
        float sweep = .038 * sin(uv.y * 27. + sin(uv.x * 10. + time * .27)) + .018 * sin(uv.x * 9.);
        float t = clamp(uv.y * .92 + sweep + .02, 0., 1.);
        vec3 color = mix(bottom, top, floor(t * 17.) / 17.);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;
  root.add(backdrop);

  const count = id === 'cannon' ? 143 : 57;
  const dust = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial({ color: p[4] }), low ? count >> 1 : count);
  const temp = new T.Object3D();
  dust.frustumCulled = false;
  root.add(dust);
  return (t: number) => {
    time.value = t;
    for (let i = 0; i < dust.count; i++) {
      const f = (seed(i) + t * (0.063 + 0.042 * seed(i + 42))) % 1;
      const a = i * 2.399 + 0.13 * f;
      const r = 6.95 + 8.4 * seed(i + 85);
      const size = (0.023 + 0.042 * seed(i + 2)) * Math.sin(f * Math.PI);
      temp.position.set(...polar(a, -1.874 + 6.651 * f, r));
      temp.scale.set(size * 0.73, size * 1.48, size * 0.67);
      temp.rotation.x = t * 0.22 + i;
      temp.updateMatrix();
      dust.setMatrixAt(i, temp.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
  };
}

export function makeEnvironment(id: BossId, low: boolean) {
  const root = new T.Group();
  root.name = 'court-' + id;
  const maps = new Map<string, T.Texture>();
  const s = new Studio({
    root,
    low,
    texture(name) {
      if (!maps.has(name)) maps.set(name, surfaceMap(name));
      return maps.get(name)!;
    },
  });
  const atmosphere = sky(root, id, low);
  const sun = new T.DirectionalLight(id === 'frost' ? 0xe3f5ff : 0xffebcd, 1.91);
  sun.position.set(-4, 8, 5);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 28 });
  sun.shadow.camera.updateProjectionMatrix();
  const rim = new T.DirectionalLight(palette[id][4], 1.235);
  rim.position.set(4, 4, -6);
  root.add(sun, rim, new T.HemisphereLight(0xfff4ec, palette[id][2], 1.763));
  paving(s, id);
  if (id === 'frost' || id === 'bloom' || id === 'gauntlets') {
    const basin = s.group([0, 0, 0], root);
    basin.scale.set(2.1, 1, 2.1);
    const liquid = new Studio({ ...s.kit, root: basin });
    surface(liquid, -0.814, 14, id === 'gauntlets' ? 'magma' : 'water');
    s.motion.push(...liquid.motion);
    const shade = new T.Mesh(
      new T.PlaneGeometry(56, 56),
      new T.MeshBasicMaterial({
        color: palette[id][6],
        transparent: true,
        opacity: id === 'gauntlets' ? 0.37 : 0.467,
        depthWrite: false,
      }),
    );
    shade.position.y = -0.806;
    shade.rotation.x = -Math.PI / 2;
    root.add(shade);
  }
  places[id](s);
  const layer = s.finish();
  function sample(t: number) {
    atmosphere(t);
    layer.sample((t / 6) % 1);
  }
  sample(0);
  return { root, sample };
}
