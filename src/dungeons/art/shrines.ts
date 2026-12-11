import { amber, band, block, branch, disc, eyes, fan, gem, group, ink, puff, ring, seal, shell, sides, tau, type Sculpture } from './sculpt';

export function archive(rig: Sculpture) {
  const jade = '#12765e',
    apple = '#94da50',
    pink = '#ff5372';
  const neck = rig.pivot(rig.root, [0, 2.073, 0.243]);
  const head = rig.pivot(neck, [0, 0.065, 0.34]);
  // Each segment follows the same winding path as the previous one with a small delay.
  for (let i = 0; i < 19; i++) {
    const coil = rig.pivot(rig.root);
    const width = i < 6 ? 0.55 - 0.033 * i : 0.462 - 0.023 * (i - 6);
    puff(coil, [0, 0, 0], [2 * width, width * 1.93, width * 2.26], i % 3 ? jade : '#24a66e');
    if (i < 6) puff(coil, [0, 0, width * 0.72], [width * 1.31, width * 1.071, 0.328], '#e4d958');
    if (i >= 6 && i % 2 === 0) fan(coil, [0, width * 0.54, 0], 0.159, 0.518, apple, '#efff8f').rotation.z = -0.841;
    rig.cues.push(({ t, wind, burst }) => {
      const a = 0.39 * (i - 6) + 0.23 * Math.sin(t * 1.9);
      const wave = Math.sin(t * 2.89 - i * 0.35);
      const f = 1 - Math.min(1, i / 6);
      const r = 0.34 + (i - 6) * 0.082;
      const x = i < 6 ? 0.326 * wave : r * Math.sin(a);
      const z = i < 6 ? -0.169 + 0.334 * Math.cos(t * 1.42 - i * 0.26) : -r * Math.cos(a);
      coil.position.set(x, 0.434 + f * (1.539 + wind * 0.39 - burst * 0.728 + 0.073 * wave), z + f * (1.19 * burst - 0.46 * wind));
      coil.rotation.z = wave * 0.27;
    });
  }
  const crown = rig.pivot(neck, [0, 0.004, -0.18]);
  for (let i = 0; i < 13; i++) {
    const petal = group(crown);
    petal.rotation.z = (i * tau) / 13;
    fan(petal, [0, 0.283, 0], 0.405, 1.155 - 0.12 * (i % 2), i % 2 ? '#d03268' : pink, i % 2 ? pink : '#ffae64').rotation.x = -0.208;
    gem(petal, [0, 0.866, 0.173], [0.075, 0.16, 0.064], '#fff5af', true);
  }
  puff(head, [0, 0.112, 0.052], [1.653, 1.219, 1.562], jade);
  puff(head, [0, -0.222, 0.38], [1.445, 0.654, 1.217], '#fff1af');
  puff(head, [0, -0.105, 0.596], [1.513, 0.421, 0.986], '#80c95b');
  for (const s of sides) {
    disc(head, [s * 0.166, -0.063, 1.082], 0.056, 0.032, ink, 8);
    const ear = fan(head, [s * 0.49, 0.307, -0.03], 0.262, 0.817, apple, '#fbffac');
    ear.rotation.z = -s * 0.86;
    const vine = rig.pivot(neck, [s * 0.579, -0.329, -0.11]);
    branch(
      vine,
      [
        [0, 0, 0],
        [0.536 * s, -0.458, 0],
        [1.04 * s, -0.316, 0.355],
        [1.25 * s, 0.18, 0.697],
      ],
      [0.125, 0.106, 0.087, 0.054],
      [jade, apple],
    );
    const bloom = group(vine, [1.25 * s, 0.18, 0.697]);
    for (let n = 0; n < 6; n++) fan(bloom, [0, 0, 0], 0.128, 0.405, pink, '#ffbc73').rotation.z = (n * tau) / 6;
    disc(bloom, [0, 0, 0.088], 0.122, 0.109, amber, 8, true);
    rig.cues.push(({ t, wind, burst }) => {
      vine.rotation.z = s * (0.194 * Math.sin(2.68 * t + s) + 0.62 * wind - 0.33 * burst);
      vine.rotation.y = -s * (0.13 + 0.975 * burst);
    });
  }
  eyes(rig, head, [0.402, 0.26, 0.837], 1.071, '#fcee72');
  seal(head, [0, 0.568, 0.75], 0.201, pink, 6).rotation.x = -0.39;
  rig.cues.push(({ t, wind, burst, heat }) => {
    neck.position.set(
      0.326 * Math.sin(t * 2.89),
      2.073 + wind * 0.39 - burst * 0.728 + 0.073 * Math.sin(t * 2.89),
      0.21 + 0.334 * Math.cos(t * 1.42) + 1.19 * burst - 0.46 * wind,
    );
    crown.rotation.set(-0.34, 0.04, -0.29 * t);
    crown.scale.setScalar(0.92 + 0.067 * Math.sin(t * 3.41) + 0.245 * wind + heat * 0.12);
    head.rotation.set(-0.139 + 0.21 * burst, 0.167 * Math.cos(t * 2.9), -0.086 * Math.sin(t * 2.89));
  });
}

export function sundial(rig: Sculpture) {
  const body = rig.pivot(rig.root, [0, 1.514, -0.025]);
  const head = rig.pivot(body, [0, 0.105, 0.616]);
  const dark = '#321c42',
    bronze = '#d97429',
    green = '#1da497';
  puff(body, [0, -0.161, -0.138], [1.696, 1.987, 1.599], dark);
  for (let i = 0; i < 3; i++) {
    const belt = band(body, -0.331 - i * 0.214, 0.749 - i * 0.067, 0.743 - i * 0.111, 0.088, i === 1 ? bronze : amber, 12);
    belt.scale.z = 1.049;
  }
  const eclipse = rig.pivot(body, [0, 0.937, -0.712]);
  disc(eclipse, [0, 0, 0], 1.043, 0.098, '#ff731e', 32, true);
  disc(eclipse, [0, 0, 0.065], 0.969, 0.065, '#ffeb74', 32, true);
  disc(eclipse, [0.124, 0.037, 0.134], 0.864, 0.087, '#361d47', 28);
  ring(eclipse, [0, 0, 0.127], 1.071, 0.048, amber);
  for (let i = 0; i < 18; i++) {
    const ray = group(eclipse);
    ray.rotation.z = (i * tau) / 18;
    gem(ray, [0, 1.226, 0], [i % 2 ? 0.06 : 0.119, i % 2 ? 0.175 : 0.289, 0.082], i % 2 ? amber : '#fff078', true);
  }
  block(head, [0, 0, 0.109], [1.461, 0.998, 0.865], '#1d4458', 0.179);
  block(head, [0, 0.291, 0.234], [1.544, 0.328, 0.731], bronze, 0.113);
  block(head, [0, 0.254, 0.341], [1.583, 0.097, 0.594], amber);
  eyes(rig, head, [0.343, -0.046, 0.555], 1.095, '#ffe783');
  seal(head, [0, 0.297, 0.646], 0.238, '#55ffdc', 6);
  for (const s of sides) {
    branch(
      head,
      [
        [s * 0.462, 0.388, 0],
        [s * 0.741, 0.737, 0.028],
        [s * 0.472, 1.052, 0.106],
        [s * 0.421, 1.158, 0.147],
      ],
      [0.151, 0.124, 0.067, 0.003],
      [bronze, amber, shell],
    );
    const wing = rig.pivot(body, [s * 0.534, 0.176, -0.217]);
    const shellHalf = puff(wing, [0.309 * s, -0.227, 0], [0.908, 1.962, 1.039], green);
    shellHalf.rotation.z = s * 0.214;
    for (let i = 0; i < 4; i++) {
      const feather = fan(wing, [0.26 * s, 0.355, -0.156], 0.28, 1.44 - i * 0.089, i % 2 ? bronze : '#e4b542', shell);
      feather.rotation.z = s * (-1.521 - i * 0.372);
    }
    seal(wing, [s * 0.539, -0.052, 0.494], 0.298, '#fff18d', 6);
    for (let i = 0; i < 3; i++) {
      const leg = group(body, [0.548 * s, -0.18 - 0.226 * i, 0.15]);
      leg.rotation.z = -s * (0.23 * i);
      branch(
        leg,
        [
          [0, 0, 0],
          [s * 0.618, -0.221, 0.173],
          [s * 0.621, -0.602, 0.284],
        ],
        [0.107, 0.081, 0.026],
        [dark, bronze],
      );
    }
    rig.cues.push(({ t, wind, burst, heat }) => {
      wing.rotation.z = s * (0.15 + 0.273 * Math.sin(t * 6.44) + 0.914 * wind + 0.292 * heat);
      wing.rotation.y = s * (0.411 * Math.sin(t * 6.44 + 0.446) - 0.612 * burst);
    });
  }
  rig.cues.push(({ t, wind, burst, heat }) => {
    body.position.y = 1.514 + 0.175 * Math.sin(t * 3.22) + 0.33 * wind - 0.117 * burst;
    head.rotation.x = -0.17 + 0.178 * burst;
    eclipse.rotation.set(-0.315, 0, t * 0.4 + burst * 0.48);
    eclipse.scale.setScalar(0.927 + wind * 0.273 + heat * 0.133);
  });
}
