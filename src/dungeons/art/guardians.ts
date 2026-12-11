import {
  amber,
  band,
  block,
  branch,
  disc,
  eyes,
  gem,
  group,
  ink,
  puff,
  seal,
  shell,
  sides,
  star,
  type Point,
  type Sculpture,
} from './sculpt';

export function bellcloud(rig: Sculpture) {
  const body = rig.pivot(rig.root, [0, 1.73, 0]);
  const head = rig.pivot(body, [0, 0.22, 0.31]);
  puff(body, [0, -0.04, -0.17], [1.98, 1.65, 1.65], '#89bde7');
  for (let i = 0; i < 9; i++) {
    const a = i * 0.69813;
    puff(
      body,
      [0.86 * Math.cos(a), -0.1 + 0.16 * Math.sin(a * 3), 0.64 * Math.sin(a) - 0.18],
      [0.82, 1.08, 0.99],
      i % 2 ? '#cdebff' : '#fff9e9',
    );
  }
  block(head, [0, 0.04, 0.32], [1.37, 1.27, 1.1], '#413969', 0.24);
  puff(head, [0, -0.24, 0.87], [0.69, 0.42, 0.33], '#9d8ab6');
  block(head, [0, -0.187, 1.039], [0.18, 0.094, 0.06], ink).rotation.z = 0.03;
  eyes(rig, head, [0.34, 0.056, 0.88], 0.99, '#63fff3');
  block(body, [0, -0.57, 0.32], [1.19, 0.31, 1.02], '#ca3553', 0.08);
  const bell = rig.pivot(body, [0, -0.63, 0.96]);
  band(bell, -0.13, 0.133, 0.233, 0.27, amber);
  band(bell, -0.282, 0.24, 0.25, 0.06, '#fff5ad');
  gem(bell, [0, -0.336, 0], [0.081, 0.12, 0.08], '#a25228');
  for (const side of sides) {
    puff(head, [0.71 * side, 0.02, 0.04], [0.48, 0.86, 0.4], '#ffc4bc').rotation.z = -0.91 * side;
    const horn = group(head, [0.79 * side, 0.24, 0.18]);
    const path: Point[] = [],
      widths: number[] = [];
    for (let i = 0; i <= 17; i++) {
      const a = i * 0.441 - 0.46,
        radius = 0.69 - 0.033 * i;
      path.push([side * (0.27 + radius * Math.sin(a)), radius * Math.cos(a), 0.025 * i]);
      widths.push(0.226 - i * 0.01);
    }
    branch(horn, path, widths, ['#d77e38', '#ffc966', '#fff1b0', '#f0a746']);
    star(horn, [0.27 * side, 0.043, 0.5], 0.136, '#fff4ad', 4);
    puff(head, [0.41 * side, 0.6, 0.52], [0.67, 0.57, 0.73], '#e8f8ff');
    puff(body, [0.55 * side, -0.82, -0.29], [0.47, 0.55, 0.51], '#aac9e2');
    block(body, [0.55 * side, -1.052, -0.22], [0.42, 0.23, 0.46], '#4a466f', 0.07);
    const hand = rig.pivot(body);
    const cuff = group(hand, [0, 0.18, -0.07]);
    band(cuff, 0, 0.31, 0.35, 0.28, '#cd3f57');
    band(cuff, 0.12, 0.33, 0.32, 0.077, amber);
    band(cuff, -0.09, 0.36, 0.35, 0.06, amber);
    block(hand, [0, -0.15, 0.048], [0.76, 0.61, 0.75], shell, 0.155);
    for (let j = -1; j <= 1; j++) puff(hand, [j * 0.221, -0.245, 0.306], [0.238, 0.428, 0.31], '#fff6dd');
    puff(hand, [-side * 0.335, -0.096, 0.216], [0.285, 0.38, 0.33], '#ffdaaa');
    rig.cues.push(({ t, wind, burst, heat }) => {
      const beat = Math.sin(t * 4.6 + side * 1.57);
      hand.position.set(side * (1.155 + 0.43 * wind - 0.35 * burst), -0.48 + 0.102 * beat + wind * 0.36 + 0.56 * burst, 0.62 + 1.03 * burst);
      hand.rotation.set(-0.39 - 1.13 * burst + 0.23 * wind, -0.3 * side * burst, side * (0.43 - 0.8 * wind));
      hand.scale.setScalar(1 + 0.18 * heat + 0.16 * burst);
    });
  }
  puff(head, [0, 0.7, 0.58], [0.82, 0.69, 0.8], '#fffef0');
  seal(head, [0, 0.599, 1.002], 0.189, '#7dfff6');
  rig.cues.push(({ t, wind, burst, hurt, fall }) => {
    body.position.y = 1.73 + 0.128 * Math.sin(t * 2.63) + 0.29 * wind - 0.33 * burst;
    head.rotation.set(-0.11 + 0.46 * burst - 0.33 * wind + 0.6 * fall, 0.12 * Math.sin(t * 1.4), 0.19 * hurt);
    bell.rotation.x = Math.sin(t * 5) * 0.3 + wind * 0.39;
  });
}

export function foundry(rig: Sculpture) {
  const rock = '#453450',
    ore = '#a94c30',
    hot = '#ff8628';
  const body = rig.pivot(rig.root, [0, 1.55, 0]);
  const head = rig.pivot(body, [0, 0.78, 0.052]);
  block(body, [0, -0.05, 0], [1.46, 1.33, 1.05], rock, 0.13);
  for (let i = 0; i < 3; i++) {
    block(body, [0, 0.37 - i * 0.295, 0.058], [1.815 - 0.23 * i, 0.249, 1.233], i ? ore : '#eba148', 0.061);
  }
  block(head, [0, 0.04, 0], [1.178, 0.974, 1.007], rock, 0.115);
  block(head, [0, 0.434, 0], [1.321, 0.345, 1.142], '#d58132', 0.085);
  block(head, [0, 0.307, 0.004], [1.363, 0.09, 1.18], amber, 0.034);
  block(head, [0, -0.018, 0.475], [1.02, 0.351, 0.113], ink, 0.043);
  disc(head, [0, 0, 0.54], 0.213, 0.126, '#b2452b', 8);
  disc(head, [0, 0, 0.621], 0.159, 0.064, '#ffd548', 8, true);
  star(head, [0, 0.004, 0.664], 0.118, '#fffad7', 4);
  for (let i = -1; i <= 1; i++) block(head, [0.115 * i, -0.27, 0.516], [0.045, 0.136, 0.044], hot);
  const heart = rig.pivot(body, [0, -0.02, 0.724]);
  seal(heart, [0, 0, 0], 0.467, hot, 6);
  for (const s of sides) {
    const leg = rig.pivot(rig.root, [s * 0.486, 0.486, -0.017]);
    block(leg, [0, 0.05, 0], [0.552, 0.663, 0.61], ore);
    block(leg, [0, -0.21, 0.14], [0.766, 0.482, 0.982], rock, 0.089);
    block(leg, [0, -0.075, 0.142], [0.788, 0.112, 0.99], '#dc8537');
    const arm = rig.pivot(body, [s * 1.173, 0.239, 0]);
    block(arm, [0, 0.23, 0], [0.83, 0.865, 0.974], '#a8502d', 0.156);
    block(arm, [0, 0.47, 0.03], [0.9, 0.245, 1.02], amber, 0.053);
    block(arm, [0, -0.218, 0], [0.52, 0.551, 0.591], rock);
    const fist = group(arm, [0, -0.754, 0.318]);
    block(fist, [0, 0, 0], [0.983, 0.91, 0.993], '#b86730', 0.133);
    for (const y of [-0.095, 0.269]) block(fist, [0, y, 0], [1.075, 0.131, 1.096], amber, 0.04);
    for (let i = -1; i <= 1; i++) {
      block(fist, [i * 0.282, -0.22, 0.467], [0.252, 0.443, 0.293], rock, 0.042);
      block(fist, [i * 0.282, -0.106, 0.615], [0.135, 0.09, 0.028], hot);
    }
    seal(fist, [0, 0.175, 0.586], 0.205, '#ffb532');
    const stack = group(body, [0.823 * s, 0.82, -0.528]);
    stack.rotation.z = -0.3 * s;
    for (let i = 0; i < 4; i++) band(stack, i * 0.181, 0.208, 0.236, 0.181, i % 2 ? '#813727' : '#de7835', 7);
    band(stack, 0.65, 0.223, 0.223, 0.08, amber, 7);
    const spark = rig.pivot(body, [0.99 * s, 1.55, -0.54]);
    gem(spark, [0, 0, 0], [0.145, 0.44, 0.15], hot, true);
    rig.cues.push(({ t, wind, burst, heat }) => {
      const sway = Math.sin(2.3 * t + s * 1.57);
      arm.rotation.set(-0.33 + 0.068 * sway - 2.13 * wind + 0.11 * burst, s * 0.23 * wind, s * (0.11 + 0.24 * wind));
      arm.position.y = 0.239 + 0.34 * wind - 0.32 * burst + 0.086 * sway;
      arm.position.z = 0.12 + 0.34 * burst;
      leg.position.z = 0.068 * sway - s * 0.163;
      spark.scale.setScalar(0.55 + 0.19 * Math.sin(t * 14) + 0.49 * heat + 0.55 * wind);
    });
  }
  rig.cues.push(({ t, wind, burst, hurt }) => {
    body.position.y = 1.55 + 0.048 * Math.cos(t * 2.8) + 0.205 * wind - 0.343 * burst;
    head.rotation.set(-0.15 + 0.24 * burst, 0.2 * Math.sin(t * 1.6), 0.19 * hurt);
    heart.rotation.z = t * 0.57 + wind;
    heart.scale.setScalar(1 + 0.13 * wind + 0.043 * Math.sin(t * 4.7));
  });
}
