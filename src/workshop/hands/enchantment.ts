import { MathUtils } from 'three';
import { tau } from './forms';
import type { StagePose } from './stagePose';
import { blendWrist, wrist } from './wrist';

const { lerp } = MathUtils;
const sides = [-1, 1];

function brass({ special, t, load, energy, echo, beat, hold, hand, body, step }: StagePose) {
  const flight = MathUtils.clamp((t - .302) / .313, 0, 1);
  const jump = special ? 2.66 * flight * (1 - flight) : 0;
  const wind = special ? hold(.217, .382, .501, .618) : hold(.028, .201, .28, .412);
  const impact = special ? hold(.54, .632, .677, .848) : hold(.294, .421, .472, .705);
  const crouch = special ? beat(.09, .276, .34) : .48 * load;
  const shift = special ? .115 * wind : -.21 * wind + .205 * impact;
  body([shift, -.225 * crouch - .181 * impact + .084 * wind, .22 * impact],
    [-.145 * wind + .242 * impact, .21 * wind - .24 * impact, -.621 * shift], jump);
  for (const side of sides) {
    const active = special || side > 0;
    const up = active ? wind : .223 * wind;
    const down = active ? impact : 0;
    const x = side * (1.365 + .245 * up - .196 * down + .197 * echo);
    const y = 1.255 + (special ? 1.079 : 1.553) * up - .673 * down + jump + .105 * side * wind;
    const z = .781 + .784 * down + .211 * up;
    const drop = wrist(1.31 - 1.49 * up + 1.75 * down, 1.33 - .87 * up + 1.087 * down, .24 * up - .06 * down);
    hand(side, [x, y, z], drop, .98, active ? energy : .07, 1 + .204 * down);
    step(side, .27, .183 * side, .109 * wind, jump, jump * side * .7);
  }
}

function stars({ special, t, energy, echo, hold, beat, ramp, body, hand, step }: StagePose) {
  const first = special ? 0 : beat(.183, .28, .369);
  const brace = special ? hold(.055, .233, .676, .915) : 0;
  const glow = special ? ramp(.212, .603) * (1 - ramp(.637, .775)) : 0;
  const gather = special ? beat(.222, .537, .634) : 0;
  const shimmer = .024 * glow * Math.sin(15 * tau * t);
  const flash = special ? hold(.588, .631, .652, .771) : energy;
  const pose = first - flash;
  const shift = -.224 * brace - .186 * flash + .119 * first - .105 * echo;
  body([shift - .076 * gather, -.073 * brace - .124 * gather + .224 * flash + .122 * first, -.1 * brace + .183 * pose],
    [.092 * brace + .108 * gather - .283 * flash + .142 * first, .221 * brace + .144 * gather + .271 * pose, .129 * brace - .135 * pose]);
  step(-1, .24, .248, .141 * first);
  step(1, .183, -.294, .307 * flash);
  const x = 1.399 - .339 * brace + .391 * flash - .113 * gather;
  const y = 1.352 + .422 * first + .331 * flash - .119 * echo + shimmer - .14 * gather;
  const z = .986 + .638 * brace + .558 * first + .436 * flash - .057 * gather;
  const pitch = -.147 - .211 * first + .121 * flash - .183 * gather;
  const yaw = -.506 + .168 * brace + .28 * first + .215 * flash;
  const size = 1 + .203 * flash + .116 * first + .055 * glow;
  hand(1, [x, y, z], wrist(pitch, 0, .41 * flash - .27 * first, yaw), 0, .3 * glow + first + flash, size);
  // Derive the supporting glove from the charm so the two stay together through the lift.
  const palmX = lerp(-1.296 - .446 * flash, x - .748 * size, brace);
  const palmY = lerp(1.335 + .639 * first - .157 * flash, y - .307 * size, brace);
  const palmZ = lerp(.934 + .428 * first, z - .446 * size, brace) + .303 * Math.sin(brace * Math.PI);
  const free = wrist(1.19 - .875 * first + .73 * flash, .823 + .813 * flash, .39 * first);
  const cradle = wrist(.52 - .185 * gather, .93, -1.036, -.12 + .162 * flash);
  hand(-1, [palmX, palmY, palmZ], blendWrist(free, cradle, brace), .563 - .291 * brace, .41 * first + .09 * glow);
}

function frost({ special, energy, load, echo, hold, hand, body, step }: StagePose) {
  const gather = special ? hold(.083, .332, .54, .638) : hold(.031, .188, .272, .421);
  const sweep = special ? hold(.531, .631, .68, .923) : hold(.285, .418, .486, .786);
  const twist = special ? .131 * gather : -.347 * gather + .333 * sweep;
  body([.364 * twist, -.173 * gather + .162 * sweep, .181 * sweep], [.126 * load - .175 * sweep, twist, -.361 * twist]);
  for (const side of sides) {
    const x = side * (1.279 - .983 * gather + (special ? .142 : .375) * sweep);
    const y = 1.223 + .133 * side + (special ? 1.409 : .371 + .455 * side) * sweep - .178 * gather;
    const z = .821 + (.858 + .268 * side) * gather + .433 * sweep;
    const arc = special ? .224 : 1.024 + .356 * side;
    const fan = wrist(.586 - .47 * gather - .314 * sweep, .711 - .55 * gather - .43 * sweep, -1.27 * gather + arc * sweep);
    hand(side, [x, y, z], fan, .256 * gather, energy + .181 * load, 1 + .093 * energy);
    step(side, .264, .21 * side, .183 * echo);
  }
}

function bloom({ special, load, energy, echo, ramp, hold, beat, hand, body, step }: StagePose) {
  const spin = tau * ramp(.077, special ? .869 : .703);
  const reach = special ? hold(.475, .628, .683, .898) : hold(.252, .419, .479, .772);
  const sway = special ? .279 * Math.sin(spin) : .207 * load - .234 * reach;
  body([sway, .147 * reach - .136 * load, .196 * reach], [.17 * load - .117 * echo, 1.379 * sway, -.851 * sway]);
  for (const side of sides) {
    const phase = spin + (side === 1 ? 0 : Math.PI);
    const active = side > 0 || special;
    const wave = active ? Math.sin(phase) : 0;
    const x = side * (1.436 + .391 * reach + .263 * wave);
    const y = 1.495 + (active ? .723 * wave + .544 * reach : -.534 * reach) + (special ? .456 : 0);
    const z = .847 + (active ? .569 * (1 - Math.cos(phase)) : .05);
    // The hand crests first. The fingertips lag the crest, fold on the
    // downswing and continue past the vine's longest frame.
    const lag = phase - .47;
    const flick = special ? 0 : hold(.317, .461, .528, .746);
    const swing = wrist(
      1.286 - .99 * Math.sin(lag) + .55 * flick,
      1.32 + .731 * Math.cos(lag) + .961 * flick,
      .55 * Math.sin(lag) + .516 * Math.cos(lag),
      .354 * Math.cos(phase) - .723 * flick,
    );
    const balance = wrist(1.262 + 1.344 * reach, .823 + 1.146 * reach, .282);
    const curl = active ? .29 + .407 * load + .536 * reach - .206 * beat(.47, .596, .756) : .318;
    hand(side, [x, y, z], active ? swing : balance, curl, active ? energy + .3 * load : .071);
    step(side, .156, -.16 * side, Math.max(0, side * sway) * 1.121);
  }
}

function sun({ special, load, energy, echo, ramp, hold, hand, body, step }: StagePose) {
  const orbit = tau * ramp(.055, .787);
  const close = special ? hold(.07, .332, .583, .688) : 0;
  const open = special ? hold(.58, .641, .712, .919) : hold(.239, .42, .525, .857);
  const tilt = special ? .109 * close - .12 * open : -.205 * Math.cos(orbit);
  body([-.81 * tilt, -.137 * load + .157 * open, -.083 * open], [.108 * load - .118 * open, .71 * tilt, tilt]);
  for (const side of sides) {
    const wheel = special ? 0 : side * Math.sin(orbit + 1.44);
    const x = side * (1.403 - .552 * close + (special ? .27 : .053) * open + .048 * wheel);
    const y = 1.401 + .996 * close + .508 * open + .688 * wheel;
    const z = .917 + .479 * close + .324 * wheel;
    const spread = -.907 * close + (special ? .683 : .35) * open - side * .389 * wheel;
    const orbiting = wrist(.182 + .494 * wheel + .472 * close, .462 + .693 * close - .371 * open, spread);
    hand(side, [x, y, z], orbiting, .157 * load, .31 * close + energy, 1 + .076 * open);
    step(side, .163, -.201 * side, .203 * echo);
  }
}

function magnet({ special, t, energy, load, echo, hold, hand, body, step }: StagePose) {
  const flip = special ? hold(.551, .635, .68, .915) : hold(.273, .42, .501, .831);
  const sway = special ? Math.sin(tau * 3 * t) * load : load - flip;
  body([-.183 * sway, -.153 * load + .143 * flip, .17 * flip], [.114 * load, -.288 * sway, .131 * sway]);
  for (const side of sides) {
    const x = side * (1.434 - .304 * load + .228 * flip);
    const y = 1.345 + .483 * side * sway + (special ? .728 : .31) * flip;
    const z = .886 + .739 * load + .494 * flip;
    const poles = wrist(.726 * (1 - load - flip), .567 - .51 * load + .211 * sway, -1.512 * load + (special ? .74 : 1.513) * flip);
    hand(side, [x, y, z], poles, .14 + .72 * load, energy + .209 * load);
    step(side, .228, .171 * side, .144 * echo);
  }
}

function palms({ special, energy, load, echo, beat, hand, body, step }: StagePose) {
  const first = special ? beat(.054, .2, .317) : 0;
  const second = special ? beat(.287, .4, .515) : 0;
  const rise = special ? beat(.488, .63, .79) : 0;
  const jump = .21 * first + .314 * second + .553 * rise;
  const lean = .241 * first - .268 * second + .176 * energy;
  body([lean, -.134 * load - .151 * echo, .263 * energy], [-.162 * rise + .157 * echo, .86 * lean, -.834 * lean], jump);
  for (const side of sides) {
    const accent = side < 0 ? first : second;
    const pop = special ? rise : side > 0 ? energy : .331 * energy;
    const x = side * (1.151 - .471 * load + .264 * accent + .335 * pop);
    const y = 1.191 - .304 * load + .935 * accent + (special ? 1.113 : .461) * pop + jump;
    const z = .509 + .625 * load + 1.172 * pop;
    const palm = wrist(.571 * load - .495 * accent - .233 * pop, .322 - 1.334 * load - .39 * pop, .49 * accent);
    hand(side, [x, y, z], palm, 0, pop + accent, 1 + .778 * accent + 1.181 * pop);
    step(side, .167, .224 * side, .119 * echo, jump, jump * side * .827);
  }
}

const dances: Record<string, (stage: StagePose) => void> = { gauntlets: brass, cannon: stars, frost, bloom, sun, magnet, bare: palms };
export function enchantment(id: string, stage: StagePose) {
  dances[id](stage);
}
