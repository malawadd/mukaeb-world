import { amber, block, branch, eyes, fan, gem, group, ink, puff, ring, seal, shell, sides, star, type Sculpture } from './sculpt';

export function starwell(rig: Sculpture) {
  const deep = '#303879',
    violet = '#8665d7',
    sky = '#72f6ff';
  const body = rig.pivot(rig.root, [0, 1.56, 0]);
  const head = rig.pivot(body, [0, 0, 0.24]);
  puff(head, [0, 0, 0], [2.53, 1.85, 2.48], deep);
  puff(head, [0, -0.35, 0.097], [2.492, 1.165, 2.382], '#6a89de');
  puff(head, [0, -0.537, 0.146], [2.328, 0.791, 2.283], '#b7eff6');
  puff(head, [0, -0.192, 0.55], [2.354, 0.158, 1.601], ink);
  eyes(rig, head, [0.618, 0.091, 1.246], 1.14, sky, false);
  const crest = rig.pivot(head, [0, 0.562, 1.074]);
  seal(crest, [0, 0, 0], 0.294, '#ffe880', 5).rotation.x = -0.55;
  // A moving celestial orrery rises out of the blowhole.
  const orbit = rig.pivot(head, [0, 1.198, 0.038]);
  const sun = rig.pivot(orbit);
  star(sun, [0, 0, 0], 0.402, '#ffdb68');
  star(sun, [0, 0, 0.075], 0.24, '#fff9d3');
  const arch = rig.pivot(orbit);
  ring(arch, [0, 0, 0], 0.706, 0.028, amber);
  for (const s of sides) {
    gem(arch, [0.699 * s, 0, 0], [0.109, 0.156, 0.11], s > 0 ? sky : '#ffc6ff', true);
    for (let j = 0; j < 3; j++) {
      const mark = group(head, [s * (0.423 + j * 0.213), 0.589 - j * 0.096, 1.016 - j * 0.057]);
      mark.rotation.set(-0.51, 0.56 * s, 0);
      star(mark, [0, 0, 0.112], j === 1 ? 0.109 : 0.064, j === 1 ? shell : sky, 4);
    }
    const fin = rig.pivot(body, [s * 0.912, -0.197, 0.153]);
    puff(fin, [0.493 * s, 0, 0], [1.462, 0.378, 0.785], violet, 0.42);
    puff(fin, [0.639 * s, 0.006, 0.105], [1.1, 0.305, 0.589], '#778fee');
    branch(
      fin,
      [
        [s * 0.25, 0, 0.358],
        [s * 0.85, 0, 0.252],
        [s * 1.21, 0, 0.08],
      ],
      [0.086, 0.06, 0.018],
      [amber, shell],
    );
    rig.cues.push(({ t, wind, burst, heat }) => {
      fin.rotation.set(0.35, s * 0.33, s * (-0.263 + 0.44 * Math.sin(t * 2.55) + 0.9 * wind - 0.79 * burst));
      fin.scale.setScalar(1 + heat * 0.08);
    });
  }
  const tail = rig.pivot(body, [0, 0.096, -0.822]);
  puff(tail, [0, 0.058, -0.337], [1.237, 1.064, 1.369], '#394793');
  puff(tail, [0, 0.288, -0.883], [0.693, 0.702, 1.058], '#6750b2');
  const fluke = rig.pivot(tail, [0, 0.475, -1.278]);
  for (const s of sides) {
    fan(fluke, [0, 0, 0], 0.483, 1.212, violet, sky).rotation.set(-0.52, 0, -s * 0.967);
  }
  fan(body, [0, 0.662, -0.838], 0.353, 0.764, violet, sky).rotation.x = -0.65;
  rig.cues.push(({ t, wind, burst, heat }) => {
    body.position.y = 1.56 + 0.186 * Math.sin(t * 2.13) + 0.452 * wind - 0.15 * burst;
    body.rotation.set(
      -0.085 + 0.13 * Math.sin(t * 2.13 + 0.43) + 0.485 * burst - 0.51 * wind,
      0.17 * Math.sin(t * 1.67),
      0.096 * Math.sin(t * 2.13),
    );
    tail.rotation.x = 0.36 + 0.24 * Math.sin(2.13 * t - 0.76) + 0.48 * burst;
    fluke.rotation.x = 0.29 + 0.32 * Math.sin(2.13 * t - 1.42);
    sun.rotation.z = -0.78 * t;
    sun.scale.setScalar(0.84 + 0.14 * Math.cos(t * 4) + wind * 0.83 + heat * 0.32);
    arch.rotation.set(-1.14 + 0.41 * Math.sin(t * 1.4), 0, t * 0.95);
    orbit.position.y = 1.198 + 0.1 * Math.sin(t * 2.13 + 1.3) + wind * 0.41;
  });
}

export function glasswater(rig: Sculpture) {
  const body = rig.pivot(rig.root, [0, 1.3, -0.1]);
  const head = rig.pivot(body, [0, 0.558, 0.602]);
  const dark = '#275291',
    blue = '#59bff2',
    pearl = '#eafcff',
    mint = '#69ffff';
  puff(body, [0, 0, -0.15], [1.578, 1.498, 2.215], dark);
  puff(body, [0, 0.21, -0.15], [1.68, 1.289, 2.27], blue);
  block(head, [0, 0.049, 0], [1.76, 1.338, 1.293], '#74d3f5', 0.212);
  block(head, [0, -0.146, 0.384], [1.51, 0.85, 0.529], pearl, 0.162);
  for (const s of sides) {
    const ear = rig.pivot(head, [s * 0.587, 0.482, -0.089]);
    const blueEar = fan(ear, [0, 0, 0], 0.369, 0.882, dark, '#52e9f7');
    blueEar.rotation.y = s * 0.19;
    gem(ear, [0, 0.856, 0], [0.106, 0.48, 0.082], ink).rotation.z = -0.18 * s;
    gem(ear, [0.14 * s, 0.79, 0], [0.064, 0.371, 0.076], dark).rotation.z = -0.49 * s;
    for (let j = 0; j < 3; j++) {
      const tuft = fan(head, [s * (0.598 - j * 0.071), 0.032 - 0.19 * j, 0.31], 0.214, 0.68 - 0.061 * j, j ? pearl : dark, mint);
      tuft.rotation.z = s * (-1.42 - j * 0.42);
      tuft.rotation.x = 0.109;
    }
    for (let j = 0; j < 2; j++) {
      const foot = rig.pivot(body, [0.527 * s, -0.53, j ? -0.746 : 0.635]);
      block(foot, [0, -0.07, 0], [0.44, 0.879, 0.486], dark, 0.088);
      block(foot, [0, -0.322, 0], [0.504, 0.285, 0.55], '#8ffbf8', 0.051);
      block(foot, [0, -0.578, 0.16], [0.604, 0.419, 0.697], pearl, 0.078);
      for (let i = -1; i <= 1; i++) {
        const claw = gem(foot, [i * 0.157, -0.576, 0.492], [0.095, 0.109, 0.292], blue);
        claw.rotation.x = 0.371;
      }
      rig.cues.push(({ t, wind, burst }) => {
        const step = Math.sin(t * 3.44 + s * 1.59 + j * 3.14);
        foot.position.y = -0.53 + 0.113 * Math.max(0, step) + 0.183 * wind + (j ? 0.23 : 0.53) * burst;
        foot.rotation.x = 0.197 * step + (j ? -0.341 : 0.489) * wind + (j ? 0.93 : -1.155) * burst;
      });
    }
    rig.cues.push(({ t, wind }) => {
      ear.rotation.z = -s * (0.173 + 0.093 * Math.sin(t * 2.1 + s) + 0.471 * wind);
    });
  }
  eyes(rig, head, [0.393, 0.105, 0.676], 1.21, mint);
  puff(head, [0, -0.233, 0.68], [0.665, 0.371, 0.346], '#ffffff');
  gem(head, [0, -0.18, 0.874], [0.159, 0.119, 0.085], '#302c5c');
  seal(head, [0, 0.487, 0.645], 0.19, mint);
  const crystals = rig.pivot(body, [0, 0.442, -0.122]);
  for (let j = -2; j <= 2; j++) {
    const fin = fan(crystals, [0.217 * j, 0.046, -0.62], 0.29, 1.484 - 0.22 * Math.abs(j), '#3d91e3', mint);
    fin.rotation.set(-0.51, 0.12 * j, -0.343 * j);
  }
  const tail = rig.pivot(body, [0, 0.173, -1.03]);
  branch(
    tail,
    [
      [0, 0, 0],
      [0.51, 0.398, -0.32],
      [0.81, 0.901, -0.41],
      [0.727, 1.362, -0.392],
    ],
    [0.241, 0.25, 0.248, 0.128],
    [blue, dark, pearl],
  );
  rig.cues.push(({ t, wind, burst, hurt }) => {
    body.position.y = 1.3 + 0.047 * Math.sin(t * 3.44) - 0.207 * wind + 0.48 * burst;
    body.rotation.x = 0.224 * wind - 0.184 * burst;
    head.rotation.set(-0.199 - 0.294 * wind + 0.171 * burst, 0.145 * Math.sin(t * 1.9), hurt * 0.161);
    tail.rotation.y = -0.761 + Math.sin(t * 2.9) * 0.553;
    crystals.scale.y = 0.79 + 0.088 * Math.sin(t * 4) + 0.61 * wind;
  });
}
