import { FlatMaterial, Mesh3D, SphereGeometry, type ShaderBit, type View3D } from '@pixi/3d';

// The ground-facing cameras see a narrow strip above the horizon. Keep most
// of the color change there, and anchor the cloud bands to the viewing ray.
const daylight: ShaderBit = {
  name: 'mukaebDaylight',
  interStage: { vSkyRay: 'vec3<f32>' },
  gl: {
    vertex: { end: 'vSkyRay = position.xyz;' },
    fragment: { material: `
      vec3 ray = normalize(vSkyRay);
      float altitude = ray.y;
      vec3 sky = mix(vec3(1.0, 0.84, 0.69), vec3(0.38, 0.79, 0.95), smoothstep(-0.11, 0.12, altitude));
      sky = mix(sky, vec3(0.11, 0.46, 0.85), smoothstep(0.04, 0.52, altitude));

      // Broad stepped wisps echo the silhouettes of the canyon terraces.
      vec2 band = floor(ray.xz * 104.0) / 104.0;
      float bank = sin(band.x * 16.0 + band.y * 8.0) + 0.46 * sin(band.y * 37.0 - band.x * 42.0);
      float base = 0.075 + 0.025 * sin(6.0 * band.x - 9.0 * band.y);
      float thickness = 0.009 * floor(max(0.0, bank - 0.34) * 6.0);
      float cloud = smoothstep(base - 0.004, base, altitude)
                  * (1.0 - smoothstep(base + thickness, base + thickness + 0.005, altitude));
      sky = mix(sky, vec3(1.0, 0.96, 0.86), cloud * 0.68 * step(0.005, thickness));
      albedo = decodeColor(sky);
    ` },
  },
};

export function desertSky(view: View3D) {
  const geometry = new SphereGeometry({ radius: 1, widthSegments: 24, heightSegments: 12 });
  const material = new FlatMaterial({ doubleSided: true, fog: false, extraBits: [daylight] });
  const dome = new Mesh3D({ geometry, material, castShadow: false, scale: view.camera.far * .98 });
  view.root.addChild(dome);
  return {
    follow() {
      const { x, y, z } = view.camera.position;
      dome.position.set(x, y, z);
    },
    destroy() {
      dome.destroy();
      geometry.destroy();
      material.destroy();
    },
  };
}
