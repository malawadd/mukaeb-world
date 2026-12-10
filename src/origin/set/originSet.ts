import { Container3D, CubeGeometry, DirectionalLight, FlatMaterial, Mesh3D, PointLight } from '@pixi/3d';
import { blendColor } from '../../free-roam/renderers/artPalette';
import { hash } from '../../free-roam/renderers/cubeArt';
import { makeMeshBatches } from '../../free-roam/renderers/meshBatches';
import { craft } from '../../free-roam/renderers/storybookKit';
import { homeArt } from './homeArt';
import { originLayout, yardLayout } from './layout';
import { yardArt } from './yardArt';

type Position = { x: number; y: number; z: number };
export type OriginSetFrame = {
  seconds: number;
  daylight: number;
  lanternLit: boolean;
  lanternPosition?: Position;
  reducedMotion?: boolean;
};

export function originSkyAt(daylight: number) {
  return {
    background: { skyColor: blendColor(0x34405c, 0x91cbe2, daylight), groundColor: blendColor(0x947982, 0xefcca4, daylight) },
    environment: {
      skyColor: blendColor(0xbbc9ec, 0xf9e8cc, daylight), groundColor: blendColor(0xa67867, 0xb78f74, daylight),
      intensity: .61 + daylight * .18,
    },
  };
}

function lanternShell() {
  const metal = 0x50443a;
  const trim = 0xb7895c;
  return [
    craft(0, 0, 0, .255, .053, .24, trim, 'tile', 'dressed'),
    craft(0, .247, 0, .255, .058, .24, trim, 'tile', 'dressed'),
    craft(0, .307, 0, .124, .054, .091, metal, 'tile', 'dressed'),
    ...[-.093, .093].flatMap((x) => [-.091, .091].map((z) => craft(x, .046, z, .043, .212, .041, metal, 'tile'))),
  ];
}

export function makeOriginSet(root: Container3D, enhanced: boolean) {
  const art = new Container3D();
  root.addChild(art);
  const resources = makeMeshBatches({ enhanced });
  const staticBatches = resources.staticCubes(art, [...yardArt(), ...homeArt()]);
  const bedroomLantern = new Container3D();
  const yardLantern = new Container3D();
  art.addChild(bedroomLantern, yardLantern);
  const shell = lanternShell();
  const nightLamp = resources.staticCubes(bedroomLantern, shell);
  const dayLamp = resources.staticCubes(yardLantern, shell);
  const bedside = originLayout.bedsideLamp;
  bedroomLantern.position.set(bedside.x, bedside.y, bedside.z);

  const cube = new CubeGeometry();
  const glow = new FlatMaterial({ baseColor: 0xffcb76 });
  const candleGlows = [bedroomLantern, yardLantern].map((parent) => {
    const mesh = new Mesh3D({ geometry: cube, material: glow });
    mesh.position.set(0, .157, 0);
    mesh.scale.set(.139, .184, .135);
    parent.addChild(mesh);
    return mesh;
  });

  const windowAir = new FlatMaterial({ baseColor: 0x6e8cb6 });
  const window = new Mesh3D({ geometry: cube, material: windowAir });
  art.addChild(window);
  const aperture = originLayout.window;
  window.position.set(aperture.x, aperture.y, aperture.z - .179);
  window.scale.set(aperture.width + .023, aperture.height + .021, .024);

  const lamplight = new PointLight({ color: 0xffb471, intensity: 2.8, range: 5.1, radius: .66 });
  const yardLight = new PointLight({ color: 0xffc578, intensity: 0, range: 2.7, radius: .39 });
  const key = new DirectionalLight({ color: 0xffd4a7, intensity: .77 });
  const rim = new DirectionalLight({ color: 0xafc7ff, intensity: .57 });
  art.addChild(lamplight, yardLight, key, rim);
  lamplight.position.set(bedside.x, bedside.y + .31, bedside.z + .17);
  key.position.set(3.7, 6.1, 5.7);
  key.lookAt({ x: -.35, y: 0, z: -1.3 });
  rim.position.set(-3.2, 3.3, -4.4);
  rim.lookAt({ x: -.5, y: .9, z: -1.25 });

  const moteColor = new FlatMaterial({ baseColor: 0xffdfad, alphaMode: 'blend', alpha: .45 });
  const motes = Array.from({ length: 8 }, (_, i) => {
    const mesh = new Mesh3D({ geometry: cube, material: moteColor });
    const scale = .011 + hash(i, 1, 190) * .015;
    mesh.scale.set(scale);
    art.addChild(mesh);
    return mesh;
  });
  let lastDaylight = -1;

  return {
    draw({ daylight, lanternLit, lanternPosition = yardLayout.benchLantern, seconds, reducedMotion }: OriginSetFrame) {
      const light = Math.min(1, Math.max(0, daylight));
      if (light !== lastDaylight) {
        key.color = blendColor(0xffd4a7, 0xffe7cb, light);
        key.intensity = .77 + 1.07 * light;
        rim.color = blendColor(0xafc7ff, 0xc8e7ff, light);
        rim.intensity = .57 - .28 * light;
        windowAir.baseColor = blendColor(0x4f688e, 0xa6d9ec, light);
        lastDaylight = light;
      }
      const flicker = reducedMotion ? 1 : 1 + .044 * Math.sin(seconds * 7.4) + .025 * Math.sin(seconds * 11.1);
      lamplight.intensity = 2.8 * (1 - light) * flicker;
      candleGlows[0].visible = light < .89;
      yardLantern.position.set(lanternPosition.x, lanternPosition.y, lanternPosition.z);
      yardLight.position.set(lanternPosition.x, lanternPosition.y + .31, lanternPosition.z + .035);
      yardLight.intensity = lanternLit ? 1.35 * flicker : 0;
      candleGlows[1].visible = lanternLit;
      const travel = reducedMotion ? 0 : seconds * .08;
      for (let i = 0; i < motes.length; i++) {
        const mote = motes[i];
        mote.visible = light < .93;
        const progress = (hash(i, 3, 91) + travel) % 1;
        mote.position.set(-2.12 + progress * 1.95, 1.61 + hash(i, 5, 92) * .73 - progress * .82,
          -3.11 + progress * 2.1 + hash(i, 7, 93) * .61);
      }
    },
    destroy() {
      dayLamp();
      nightLamp();
      staticBatches();
      art.destroy({ children: true });
      resources.destroy();
      cube.destroy();
      glow.destroy();
      windowAir.destroy();
      moteColor.destroy();
    },
  };
}
