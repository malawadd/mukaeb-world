import { amber, block, branch, disc, fan, gem, group, ink, puff, ring, seal, shell, sides, type Sculpture } from './sculpt';

export function lodestone(rig: Sculpture) {
  const metal = '#363858',
    slate = '#555479',
    pink = '#ff427b',
    blue = '#15e2ed';
  const body = rig.pivot(rig.root, [0, 1.081, 0]);
  const head = rig.pivot(body, [0, 0.136, 0.291]);
  puff(body, [0, 0.075, -0.354], [2.347, 1.489, 2.486], metal);
  puff(body, [0, 0.265, -0.364], [2.418, 1.288, 2.558], slate);
  puff(body, [0, 0.412, -0.414], [2.294, 1.155, 2.412], '#31364c');
  puff(head, [0, 0.118, 0.352], [1.903, 0.902, 1.081], metal);
  puff(head, [0, -0.17, 0.336], [1.611, 0.575, 1.154], '#252737');
  for (let i = -2; i <= 2; i++) block(head, [i * 0.139, -0.164, 0.909], [0.065, 0.163, 0.046], i % 2 ? shell : '#8697b1');
  const tail = rig.pivot(body, [0, 0.199, -0.986]);
  branch(
    tail,
    [
      [0, 0, 0],
      [0, 0.418, -0.724],
      [0, 1.163, -0.881],
      [0, 1.646, -0.412],
    ],
    [0.298, 0.217, 0.148, 0.076],
    [metal, slate, amber],
  );
  const lodestar = rig.pivot(tail, [0, 1.74, -0.348]);
  ring(lodestar, [0, 0, 0], 0.417, 0.046, blue, Math.PI);
  ring(lodestar, [0, 0, 0], 0.417, 0.046, pink, Math.PI).rotation.z = Math.PI;
  gem(lodestar, [0, 0, 0], [0.163, 0.362, 0.166], shell, true);
  for (const s of sides) {
    const paint = s < 0 ? pink : blue;
    const shade = s < 0 ? '#ab2556' : '#14759a';
    for (let i = 0; i < 3; i++) {
      const ridge = fan(body, [s * (0.248 + i * 0.26), 0.793 - i * 0.154, -0.438], 0.222, 0.839 - i * 0.118, shade, paint);
      ridge.rotation.set(-0.442, 0, -0.423 * s);
      const leg = rig.pivot(body, [0.73 * s, -0.115, 0.038 - i * 0.336]);
      branch(
        leg,
        [
          [0, 0, 0],
          [s * 0.722, 0.136, 0],
          [s * 1.091, -0.297, 0.073],
          [s * 1.026, -0.916, 0.185],
        ],
        [0.127, 0.144, 0.123, 0.023],
        [slate, shade, metal],
      );
      gem(leg, [s * 0.724, 0.136, 0], [0.164, 0.164, 0.157], paint, true);
      rig.cues.push(({ t }) => {
        leg.rotation.y = s * ((i - 1) * 0.436 + 0.062 * Math.sin(t * 3.9 + i));
        leg.rotation.z = s * 0.093 * Math.max(0, Math.sin(t * 3.9 + i * 2.094 + s * 1.57));
      });
    }
    const eye = rig.pivot(head, [0.492 * s, 0.303, 0.563]);
    block(eye, [0, 0.061, 0], [0.248, 0.56, 0.247], slate);
    disc(eye, [0, 0.296, 0], 0.319, 0.307, shade, 10);
    disc(eye, [0, 0.296, 0.145], 0.235, 0.105, ink, 10);
    disc(eye, [0, 0.296, 0.219], 0.138, 0.066, paint, 10, true);
    disc(eye, [-0.029, 0.344, 0.247], 0.065, 0.086, '#ffffff', 7, true);
    const arm = rig.pivot(body, [0.934 * s, 0.058, 0.33]);
    branch(
      arm,
      [
        [0, 0, 0],
        [s * 0.516, 0.134, 0.404],
        [s * 0.388, 0.199, 0.855],
      ],
      [0.174, 0.241, 0.156],
      [slate, metal],
    );
    const claw = group(arm, [s * 0.388, 0.311, 1.059]);
    claw.rotation.z = -0.276 * s;
    block(claw, [0, -0.217, 0], [0.958, 0.45, 0.68], shade, 0.147);
    for (const side of sides) {
      block(claw, [0.317 * side, 0.154, 0], [0.331, 0.751, 0.668], paint, 0.08);
      block(claw, [0.317 * side, 0.478, 0], [0.34, 0.211, 0.689], '#cee5ee', 0.038);
      block(claw, [0.317 * side, 0.608, 0], [0.335, 0.073, 0.68], shell);
    }
    seal(claw, [0, -0.216, 0.366], 0.194, paint);
    rig.cues.push(({ t, wind, burst, heat, hurt }) => {
      const beat = Math.cos(3.9 * t + s);
      arm.rotation.set(0.124 * beat - 0.69 * wind + 0.381 * burst, s * (0.467 * wind - 0.656 * burst), s * (0.221 * beat + 0.36 * wind));
      arm.scale.setScalar(1 + 0.183 * heat);
      eye.rotation.z = s * (0.105 + 0.058 * beat - 0.38 * hurt);
    });
  }
  rig.cues.push(({ t, wind, burst }) => {
    body.position.y = 1.081 + 0.053 * Math.sin(t * 3.9) + 0.138 * wind - 0.113 * burst;
    head.rotation.x = -0.217 + 0.161 * Math.sin(t * 2.12);
    tail.rotation.set(-0.25 * wind + 0.344 * burst, 0.274 * Math.sin(t * 2.039), 0);
    lodestar.rotation.z = t * 2.162 + 2.1 * wind;
    lodestar.scale.setScalar(0.962 + 0.521 * wind + 0.14 * Math.sin(t * 3.9));
  });
}
