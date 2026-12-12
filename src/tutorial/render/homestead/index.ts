import { Box, Container3D, DirectionalLight, PointLight } from '@pixi/3d';
import { blendColor } from '../../../free-roam/renderers/artPalette';
import type { CubeArt } from '../../../free-roam/renderers/cubeArt';
import { makeMeshBatches } from '../../../free-roam/renderers/meshBatches';
import { craft } from '../../../free-roam/renderers/storybookKit';
import { isInsideTutorialHouse, tutorialLayout } from '../../sim/layout';
import { homesteadFurnishings, homesteadPennantCloth } from './furnishings';
import { homesteadGrounds } from './grounds';
import { homesteadHouse } from './house';

type Point = { x: number; y: number; z: number };
type HomesteadFrame = {
  daylight: number; lanternLit: boolean; lanternPosition?: Point; seconds: number; reducedMotion: boolean;
  player: Point; eye: Point;
};

export function homesteadSky(daylight: number) {
  return {
    background: { skyColor: blendColor(0x37486d, 0x87c7e8, daylight), groundColor: blendColor(0x9b7a86, 0xe6c5a1, daylight) },
    environment: { skyColor: blendColor(0xb1bee6, 0xc1ddff, daylight), groundColor: blendColor(0x9f746a, 0xe2af9d, daylight),
      intensity: .73 },
  };
}

function cloudBank(): CubeArt[] {
  const groups = [[-29, 21, 42], [33, 24, 22], [-28, 21, -39], [14, 24, -42]] as const;
  return groups.flatMap(([x, y, z], index) => [
    craft(x, y, z, 8.8 - index, .69, 2.2, 0xf4e0bf, 'lamp', 'dressed'),
    craft(x + 1.25, y + .61, z + .17, 6.54 - index * .51, .71, 2.27, 0xfff0dc, 'lamp', 'dressed'),
    craft(x + 3.29, y + 1.29, z + .38, 2.7, .42, 1.57, 0xfff3df, 'lamp', 'dressed'),
  ]);
}

export function makeHomesteadSet(root: Container3D, options: { cutaway: boolean; enhanced: boolean; castShadow: boolean; bias: number }) {
  const scene = new Container3D({ label: 'Adult courtyard homestead' });
  root.addChild(scene);
  const art = makeMeshBatches({ shadows: options.castShadow ? 'all' : undefined, enhanced: options.enhanced });
  const house = homesteadHouse(Boolean(options.cutaway));
  const handles: (() => void)[] = [];
  function group(label: string, cubes: CubeArt[]) {
    const layer = new Container3D({ label });
    scene.addChild(layer);
    handles.push(art.staticCubes(layer, cubes));
    return layer;
  }

  const sun = new DirectionalLight({ color: 0xffdfad, intensity: 3.05, castShadow: options.castShadow,
    shadow: { bounds: Box.fromCenterSize({ x: 0, y: 4, z: 5 }, { x: 50, y: 24, z: 50 }), bias: options.bias } });
  sun.position.set(-9, 17, 10);
  sun.lookAt({ x: 1, y: 0, z: 4 });
  const fill = new DirectionalLight({ color: 0xb5ddff, intensity: .62 });
  fill.position.set(9, 9, -7);
  fill.lookAt({ x: -3, y: 0, z: 0 });
  const lantern = new PointLight({ color: 0xffba70, intensity: 1.22, range: 5.55, radius: .44 });
  const interiorLight = new PointLight({ color: 0xffd797, intensity: .96, range: 12, radius: 1.4 });
  interiorLight.position.set(0, 4.30, -3.15);
  scene.addChild(sun, fill, lantern, interiorLight);
  group('Court paved routes, enclosure and surrounding mesa trail', homesteadGrounds());
  group('House floor and furnishings, well, forge, and planters', [...house.foundation, ...homesteadFurnishings()]);
  const pennants = homesteadPennantCloth().map(({ x, z, boxes }) => {
    const cloth = group('Courtyard pennant cloth', boxes);
    cloth.position.set(x, 2.54, z);
    return cloth;
  });
  const exteriorClouds = group('Cloud banks', cloudBank());
  const north = group('North house wall', house.north);
  const south = group('South house wall and entry', house.south);
  const west = group('West house wall', house.west);
  const east = group('East house wall', house.east);
  const roof = group('House roof and porch awning', house.cover);
  let previous = -1;

  return {
    draw({ daylight, lanternLit, lanternPosition, player, eye, seconds, reducedMotion }: HomesteadFrame) {
      if (daylight !== previous) {
        sun.intensity = .36 + daylight * 2.69;
        sun.color = blendColor(0xe49375, 0xffe4b8, daylight);
        fill.intensity = .37 + daylight * .22;
        interiorLight.intensity = 1.63 - daylight * .50;
        previous = daylight;
      }
      const { house: bounds, gate } = tutorialLayout;
      const inside = isInsideTutorialHouse(player);
      roof.visible = !options.cutaway && !inside;
      north.visible = !inside || eye.z >= bounds.minZ;
      south.visible = !inside || eye.z <= bounds.maxZ + .24;
      west.visible = !inside || eye.x >= bounds.minX;
      east.visible = !inside || eye.x <= bounds.maxX;
      const at = lanternPosition ?? { x: gate.minX - .32, y: 2.89, z: gate.z - .16 };
      lantern.position.set(at.x, at.y, at.z);
      lantern.intensity = lanternLit ? 1.17 + (reducedMotion ? 0 : Math.sin(seconds * 8) * .054) : 0;
      exteriorClouds.position.x = reducedMotion ? 0 : (seconds % 300) * .012;
      for (let i = 0; i < pennants.length; i++) {
        pennants[i].rotation.z = reducedMotion ? 0 : .08 * Math.sin(seconds * 1.82 + i * .67) + .031 * Math.sin(seconds * 3.3);
      }
    },
    destroy() {
      for (const dispose of handles) dispose();
      scene.destroy({ children: true });
      art.destroy();
    },
  };
}
