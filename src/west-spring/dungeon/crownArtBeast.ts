import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { beam } from './orchardArtKit';
import { arrowStroke, crownGroup, crownPigments as p, positioned } from './crownArtKit';
import { crownHeight, crownLayout as layout, crownOther, crownSign } from './crownLayout';
import type { CrownState, CrownThreat } from './crownState';

const shell = { leather: 0x8a6654, sienna: 0xb7855f, under: 0x605751, crest: 0xdeccb0,
  salt: 0xf1dbb3, talon: 0xb9a18b, dark: 0x41454b, glow: 0xefaa58 };

function ridgePlates(height: number, press: number) {
  const plates: CubeArt[] = [];
  for (let i = 0; i < 6; i++) {
    const z = 1.19 - i * .61, x = (hash(i, 5, 19) - .5) * .25;
    const w = .72 + hash(i, 53, 14) * .49, crest = i < 3 ? 1.48 - .19 * i + press * .18 : .71 - (i - 3) * .08;
    const y = height - Math.abs(i - 1.9) * .14;
    plates.push(craft(x, y - .13, z, w + .20, .31, .59, shell.under, 'stone', 'outcrop', -.16),
      { ...craft(x, y + .12, z, w, crest, .44 - i * .024, i % 2 ? shell.crest : shell.salt,
        'salt', 'outcrop', .14 + i % 3 * .10), riseX: -(i % 3 + 1) * .164, riseZ: -.23 + i * .035 },
      { ...craft(x + .11, y + .15 + crest * .235, z + .218, w * .77, .168, .068, p.patina, 'stone', 'outcrop'), riseX: -.17 });
  }
  return plates;
}

function tail(flex: number, braced: boolean, kick: number) {
  const sections: CubeArt[] = [];
  let prior = { x: 0, y: 1.50, z: -1.67 };
  for (let i = 0; i < 7; i++) {
    const t = (i + 1) / 7;
    const b = { x: flex * t * t * 2.36 + kick * t * .68, y: 1.40 - t * 1.12 + (braced ? t * .31 : 0), z: -1.77 - i * .67 };
    const width = 1.48 - t * 1.13, yaw = Math.atan2(b.x - prior.x, b.z - prior.z);
    sections.push({ ...beam(prior, b, width, width * .54, shade(shell.leather, .88 + i % 2 * .16), 'stone'), shape: 'outcrop' },
      { ...craft((prior.x + b.x) * .5, (prior.y + b.y) * .5 + width * .24, (prior.z + b.z) * .5, width * 1.02,
        .19 + width * .09, .53, shade(shell.crest, .88 + i % 3 * .09), 'stone', 'outcrop', yaw), riseZ: -.18 });
    prior = b;
  }
  return sections;
}

function leg(sign: number, front: boolean, flex: number, brace: boolean) {
  const z = front ? 1.20 : -1.23, spread = brace ? .31 : .06;
  const joint = { x: sign * (1.54 + spread), y: 1.41 + (front ? .08 : -.16), z: z + flex * .22 };
  const wrist = { x: sign * (2.00 + spread), y: .78, z: z + (front ? .42 : -.09) + flex * .37 };
  const palm = { x: sign * (2.18 + spread), y: .19 + Math.max(0, flex) * .18, z: z + (front ? .76 : .45) + flex * .28 };
  const boxes: CubeArt[] = [{ ...beam(joint, wrist, .94 + Number(front) * .19, .83, shell.sienna, 'stone'), shape: 'outcrop' },
    { ...beam(wrist, palm, .82, .61, shell.leather, 'stone'), shape: 'dressed' },
    craft(palm.x, palm.y - .10, palm.z, .99, .41, .93, shell.under, 'stone', 'outcrop', sign * .16),
    { ...craft(joint.x, joint.y + .04, joint.z + .11, .94, .28, 1.02, shell.crest, 'stone', 'outcrop', sign * .17), riseX: sign * -.45 }];
  for (let i = 0; i < 3; i++) {
    const x = palm.x + (i - 1) * .27;
    boxes.push({ ...craft(x, palm.y - .121, palm.z + .53 - Math.abs(i - 1) * .095, .20, .24, .40,
      shell.talon, 'salt', 'outcrop'), riseZ: -.136 });
  }
  return boxes;
}

export function siltbackArt(state: CrownState, reduced: boolean) {
  const { boss, tick } = state, braced = boss.mode === 'brace', push = boss.mode === 'push', reset = boss.mode === 'reset';
  const anticipation = braced ? 1 - Math.min(1, Math.max(0, (state.until - tick) / 116)) : 0;
  const breathe = reduced ? 0 : Math.sin(tick * (push ? .138 : .095));
  const h = 1.02 + (braced ? -.24 : push ? -.31 : reset ? -.18 : 0) + breathe * .067;
  const jaw = 1.20 + (braced ? anticipation * .42 : push ? -.22 : 0), color = braced || push ? shell.glow : p.amber;
  const boxes: CubeArt[] = [craft(0, h - .64, -.31, 3.46, 1.72, 3.83, shell.under, 'stone', 'outcrop'),
    craft(0, h + .06, -.21, 4.37, 1.63, 3.78, shell.leather, 'stone', 'outcrop'),
    craft(0, h + .36, .89, 3.51, 1.45, 1.97, shell.sienna, 'stone', 'outcrop'),
    craft(0, h + .91, -.60, 3.70, 1.28, 2.72, shell.leather, 'stone', 'outcrop'),
    craft(0, jaw + .04, 2.23, 2.86, 1.18, 1.54, shell.dark, 'stone', 'outcrop'),
    craft(0, jaw -.135, 2.62, 2.59, .635, 1.17, shell.leather, 'stone', 'dressed'),
    craft(0, jaw + .25, 3.18, 2.24, .171, .10, 0x333540, 'tile', 'dressed')];
  boxes.push(...ridgePlates(h + 2.10, anticipation), ...tail(braced ? -.89 + anticipation * .2 : push ? breathe * .45 : breathe * .29,
    braced, push ? .77 : 0));
  for (const sign of [-1, 1]) {
    boxes.push(...leg(sign, true, braced ? 0 : breathe * sign * (push ? .77 : .59), braced),
      ...leg(sign, false, braced ? 0 : -breathe * sign * .66, braced),
      { ...craft(sign * .89, jaw + .77, 2.75, .94, .49, .93, shell.crest, 'salt', 'outcrop', sign * .23), riseX: sign * -.52 },
      { ...craft(sign * 1.29, jaw + .59, 2.78, .39, .269, .742, shell.sienna, 'stone', 'outcrop', sign * .19), riseX: sign * -.13 },
      craft(sign * .70, jaw + .67, 2.984, .285, .18, .135, color, 'lamp', 'dressed'),
      craft(sign * .70, jaw + .69, 3.062, .105, .117, .069, p.ink, 'tile', 'dressed'));
    for (let i = 0; i < 4; i++) {
      boxes.push({ ...craft(sign * (1.14 + (i > 1 ? .15 : 0)), h + 1.63 - i * .14, 1.03 - i * .59,
        .83, .27 + i * .052, .67, i % 2 ? shell.talon : shell.crest, 'stone', 'outcrop', sign * .19), riseX: sign * -.37 });
    }
  }
  return crownGroup('siltback-animal', { ...boss, y: boss.y + 1.19 }, positioned(boss, boxes, boss.yaw));
}

function strip(state: CrownState, threat: CrownThreat, index: number, reduced: boolean, forecast: boolean) {
  const { from, to, width } = threat, pushing = state.phase === 'sweep' && !forecast;
  const tint = forecast ? p.violet : pushing ? p.peril : p.amber;
  const widthHalf = width * .5, signed = to.x - from.x, yaw = signed > 0 ? Math.PI / 2 : -Math.PI / 2;
  const parts: CubeArt[] = [];
  const f = reduced ? .65 : .64 + Math.sin(state.tick * .14 + index * .73) * .14;
  for (let k = 0; k < 11; k++) {
    const x = from.x + signed * k / 11, nx = from.x + signed * (k + 1) / 11;
    const z = from.z, y = crownHeight(x, z, state), ny = crownHeight(nx, z, state);
    if (!forecast) parts.push({ ...beam({ x, y: y + .094, z }, { x: nx, y: ny + .094, z }, width, .042, tint, 'lamp'),
      alpha: pushing ? .24 : .115 });
    for (const side of [-1, 1]) {
      if (forecast && k % 2) continue;
      parts.push({ ...beam({ x, y: y + .125, z: z + widthHalf * side }, { x: nx, y: ny + .125, z: z + widthHalf * side },
        pushing ? .175 : .104, .070, tint, 'lamp'), alpha: f });
    }
    if (k % 2 === 1) parts.push(...arrowStroke({ x: (x + nx) * .5, y: (y + ny) * .5 + .10, z }, yaw, .95, tint, .132));
  }
  return crownGroup(`sweep-strip-${threat.lane}-${forecast ? 'next' : index}`, { x: 0, y: .26, z: from.z }, parts);
}

export function crownThreatArt(state: CrownState, reduced: boolean) {
  const strips = state.threats.map((threat, index) => strip(state, threat, index, reduced, false));
  if (state.phase === 'tell' && state.cycle === 1 && state.plan) {
    const lane = state.plan.second, z = layout.rows[lane], outlet = crownOther(state.plan.route), sign = crownSign(outlet);
    const a = -sign * 11.55, b = sign * 11.55;
    strips.push(strip(state, { from: { x: a, z, y: crownHeight(a, z, state) }, to: { x: b, z, y: crownHeight(b, z, state) },
      width: 2.9, lane, outlet, echo: true }, 2, reduced, true));
  }
  return strips;
}
