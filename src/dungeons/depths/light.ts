import * as T from 'three';
import type { BossId } from '../catalog';
import rift from './rift.webp';
import vault from './vault.webp';

export type Palette = {
  stone: string; dark: string; trim: string; light: string; haze: string;
  glow: string; sky: string; abyss: string; lamp: string;
};
function stone(stone: string, dark: string, trim: string, light: string, haze: string, glow: string,
  sky: string, abyss: string, lamp: string): Palette {
  return { stone, dark, trim, light, haze, glow, sky, abyss, lamp };
}

export const themes: Record<BossId, Palette> = {
  gloves: stone('#7197a2', '#23425d', '#d9a061', '#fff0cb', '#accde3', '#91f9ff', rift, '#9fcce9', '#fff5df'),
  gauntlets: stone('#75434a', '#301d35', '#d88445', '#ffdf91', '#982f26', '#ff9039', vault, '#ed481a', '#ffc68a'),
  cannon: stone('#514b88', '#1d1d46', '#c59561', '#ffdd91', '#473f89', '#98e5ff', vault, '#221d55', '#e4ceff'),
  frost: stone('#60869c', '#143255', '#b8d8eb', '#d0f7ff', '#557bab', '#80ffff', vault, '#246593', '#c1e8ff'),
  bloom: stone('#42635b', '#142e36', '#c9964e', '#ffdf94', '#387c6d', '#bdff79', rift, '#1f7364', '#fff1bd'),
  sun: stone('#ad6551', '#522945', '#e9a238', '#ffe7a4', '#d07056', '#ffc347', rift, '#f49041', '#ffe1a6'),
  magnet: stone('#46465a', '#201e32', '#ba7562', '#ffcf9d', '#653451', '#ff6298', vault, '#4e2047', '#ffe1e4'),
};

function horizon(scene: T.Scene, id: BossId, p: Palette) {
  const map = new T.TextureLoader().load(p.sky);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.MirroredRepeatWrapping;
  const uniforms = {
    panorama: { value: map }, offset: { value: new T.Vector2() }, scale: { value: new T.Vector2() },
    fogTone: { value: new T.Color(p.haze) }, skyTone: { value: new T.Color(p.abyss) },
    tint: { value: id === 'gloves' ? .09 : id === 'frost' ? .3 : .82 },
    dim: { value: id === 'gloves' ? 1 : id === 'sun' ? .85 : id === 'frost' ? .63 : .39 },
  };
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec2 coords;
      void main() {
        coords = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      varying vec2 coords;
      uniform sampler2D panorama;
      uniform vec2 offset, scale;
      uniform vec3 fogTone, skyTone;
      uniform float tint, dim;
      void main() {
        vec2 uv = (coords - .5) * scale + offset;
        vec3 raw = texture2D(panorama, uv).rgb;
        float lum = dot(raw, vec3(.27, .61, .12));
        vec3 graded = mix(raw, lum * (fogTone * 2.6 + vec3(.18)), tint);
        vec3 color = mix(skyTone, graded * dim, smoothstep(-.12, .25, uv.y));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -200;
  scene.add(mesh);
  return {
    sample(aspect: number, yaw: number, pitch: number) {
      uniforms.scale.value.set(Math.min(1.18, .44 * aspect), .89);
      uniforms.offset.value.set(.5 - yaw / Math.PI, .51 - pitch * .59);
    },
    dispose() { map.dispose(); },
  };
}

export function atmosphere(scene: T.Scene, id: BossId, low: boolean) {
  const p = themes[id];
  const backdrop = horizon(scene, id, p);
  const fog = new T.Fog(p.haze, 12, id === 'gloves' ? 151 : 128);
  scene.fog = fog;
  const sun = new T.DirectionalLight(p.lamp, 2.18);
  sun.castShadow = !low;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -.0002;
  sun.shadow.normalBias = .026;
  Object.assign(sun.shadow.camera, { near: 1, far: 111, left: -28, right: 28, top: 28, bottom: -28 });
  sun.shadow.camera.updateProjectionMatrix();
  const edge = new T.DirectionalLight(p.glow, 1.35);
  edge.position.set(8, 9, -18);
  const sky = new T.HemisphereLight('#f6f6ff', p.abyss, 1.45);
  scene.add(sun, sun.target, edge, sky);
  const dust = new T.InstancedMesh(new T.OctahedronGeometry(), new T.MeshBasicMaterial({
    color: id === 'frost' ? '#ecffff' : p.light, fog: true,
  }), low ? 160 : 430);
  dust.frustumCulled = false;
  const temp = new T.Object3D();
  scene.add(dust);
  const fall = id === 'frost' || id === 'bloom';
  return {
    dispose: backdrop.dispose,
    sample(time: number, pos: T.Vector3, aspect: number, yaw: number, pitch: number, cave: number) {
      backdrop.sample(aspect, yaw, pitch);
      sun.target.position.copy(pos);
      sun.position.set(pos.x - 25, pos.y + 38, pos.z + 11);
      sun.intensity = 2.18 - cave * 1.47;
      sky.intensity = 1.45 - .42 * cave;
      fog.far = 139 - 58 * cave;
      for (let i = 0; i < dust.count; i++) {
        const life = (i * .618 + time * (.065 + .017 * (i % 4))) % 1;
        const x = i * 2.337 % 50 - 25 + Math.sin(time * .86 + i);
        const z = (i * 11.234 - pos.z + 500) % 50;
        const size = (.013 + i % 5 * .008) * Math.sin(life * Math.PI) * Math.min(1, z / 4, (50 - z) / 5);
        temp.position.set(x, pos.y + (fall ? 1 - life : life) * 19 - 4, z + pos.z - 42);
        temp.rotation.z = time * .4 + i;
        temp.scale.set(size, size * (fall ? 1 : 1.92), size);
        temp.updateMatrix();
        dust.setMatrixAt(i, temp.matrix);
      }
      dust.instanceMatrix.needsUpdate = true;
    },
  };
}
