import { CONTACT_TIME } from '../playground/world';
import { creatureClip } from '../creatures/catalog';
import { gate, pickup, portal, puzzle } from './adventureInteractions';
import { flightWash, land, launch, steps, water } from './adventureMotion';
import { authoredCue, traveler } from './feedback';
import { cue, frameAtTick, study } from './model';

const firstStep = authoredCue('walk', 'left-foot-plant');
const secondStep = authoredCue('walk', 'right-foot-plant');
const skid = authoredCue('brake', 'left-foot-skid');
const settle = authoredCue('brake', 'right-foot-settle');
const brace = authoredCue('jump-takeoff', 'feet-braced');
const takeoff = authoredCue('jump-takeoff', 'takeoff');
const softLand = authoredCue('land-soft', 'left-foot-plant');
const softSettle = authoredCue('land-soft', 'right-foot-plant');
const firmLand = authoredCue('land-hard', 'landing-impact');
const wingBeat = creatureClip('ridge-kite', 'flap').cues.find(({ name }) => name === 'downstroke')!.frame;
const firstStroke = authoredCue('swim', 'left-hand-water-entry');
const secondStroke = authoredCue('swim', 'right-hand-water-entry');
const grasp = authoredCue('pickup', 'two-hand-grip');
const use = authoredCue('use', 'use-activate');
const socketTick = Math.round(CONTACT_TIME * 60);
const socket = frameAtTick(socketTick);
const latch = socket - 3;
const crossThreshold = 17;

export const adventureStudies = [
  study({
    id: 'footfall-dust', label: 'Footfall and brake dust', family: 'adventure', status: 'adventure', frames: 27,
    actor: traveler('walk', true),
    cues: [cue(firstStep, 'Left foot plants', 'impact'), cue(secondStep, 'Right foot plants', 'impact')],
    variants: [
      { id: 'footfall', label: 'Footfall' },
      { id: 'brake', label: 'Brake skid', actor: traveler('brake', true),
        cues: [cue(skid, 'Left foot skids', 'impact'), cue(settle, 'Right foot settles', 'aftermath')] },
    ],
    draw(ctx) {
      const braking = ctx.variant.id === 'brake';
      steps(ctx, braking ? skid : firstStep, braking ? settle : secondStep, braking);
    },
  }),
  study({
    id: 'jump-launch', label: 'Jump launch', family: 'adventure', status: 'adventure', frames: 31,
    actor: { ...traveler('jump-takeoff', true), segments: [{ clip: 'jump-airborne', start: takeoff + 2 }] },
    cues: [cue(brace, 'Feet brace', 'tell'), cue(takeoff, 'Takeoff', 'impact'), cue(takeoff + 4, 'Rising grit', 'travel')],
    draw: (ctx) => launch(ctx, brace, takeoff),
  }),
  study({
    id: 'landing', label: 'Soft and hard landing', family: 'adventure', status: 'adventure', frames: 24,
    actor: traveler('land-soft', true),
    cues: [cue(softLand, 'First foot lands', 'impact'), cue(softSettle, 'Second foot settles', 'aftermath')],
    variants: [
      { id: 'soft', label: 'Soft landing' },
      { id: 'hard', label: 'Hard landing', frames: 31, actor: traveler('land-hard', true),
        cues: [cue(firmLand - 1, 'Feet plant', 'tell'), cue(firmLand, 'Hard landing', 'impact'),
          cue(firmLand + 8, 'Dust rolls outward', 'aftermath')] },
    ],
    draw(ctx) {
      const heavy = ctx.variant.id === 'hard';
      land(ctx, heavy ? firmLand : softLand, softSettle, heavy);
    },
  }),
  study({
    id: 'flight-wash', label: 'Flight wash', family: 'adventure', status: 'adventure', frames: 34,
    actor: { ...traveler('glide', true), position: [0, .72, -1.05] },
    cues: [cue(0, 'Airflow starts', 'travel'), cue(12, 'Wake separates', 'aftermath')],
    variants: [
      { id: 'glide', label: 'Windframe glide' },
      { id: 'downstroke', label: 'Ridge Kite downstroke', frames: 26,
        actor: { species: 'ridge-kite', clip: 'flap', travel: true, position: [0, .79, -.55] },
        cues: [cue(0, 'Wing wake', 'travel'), cue(wingBeat, 'Downstroke', 'travel')] },
    ],
    draw: (ctx) => flightWash(ctx, ctx.variant.id === 'downstroke'),
  }),
  study({
    id: 'water-splash', label: 'Water splash', family: 'adventure', status: 'adventure', frames: 36,
    actor: { ...traveler('walk', true), position: [0, -.11, -.62] },
    props: [{ kind: 'water', position: [0, 0, .52] }],
    cues: [cue(firstStep, 'First step enters water', 'impact'), cue(secondStep, 'Second step enters water', 'impact')],
    variants: [
      { id: 'wade', label: 'Shallow steps' },
      { id: 'swim', label: 'Swim stroke', frames: 42, actor: { ...traveler('swim', true), position: [0, -.36, -.50] },
        cues: [cue(firstStroke, 'Left hand enters water', 'impact'), cue(secondStroke, 'Right hand enters water', 'impact')] },
    ],
    draw(ctx) {
      const swim = ctx.variant.id === 'swim';
      water(ctx, swim ? firstStroke : firstStep, swim ? secondStroke : secondStep, swim);
    },
  }),
  study({
    id: 'pickup-discovery', label: 'Pickup and discovery', family: 'adventure', status: 'adventure', frames: 35,
    actor: traveler('pickup'),
    target: [0, .85, 1.32],
    props: [{ kind: 'ledge', position: [0, 0, 1.35] }, { kind: 'receiver', position: [0, .36, 1.36], visibleUntil: grasp }],
    cues: [cue(grasp, 'Item grasp', 'impact'), cue(grasp + 5, 'Motes lift', 'aftermath')],
    variants: [
      { id: 'pickup', label: 'Item pickup' },
      { id: 'discovery', label: 'Discovery', frames: 45, actor: traveler('use'),
        target: [0, 1.14, 1.52], props: [{ kind: 'receiver', position: [0, 0, 1.5] }],
        cues: [cue(use, 'Discovery confirmed', 'impact'), cue(use + 9, 'Discovery mark rises', 'aftermath')] },
    ],
    draw(ctx) {
      const discovery = ctx.variant.id === 'discovery';
      pickup(ctx, discovery ? use : grasp, discovery);
    },
  }),
  study({
    id: 'puzzle-activation', label: 'Puzzle chime and receiver', family: 'adventure', status: 'adventure', frames: 39,
    actor: traveler('use'), target: [0, 1.34, 1.51],
    props: [{ kind: 'chime', position: [0, 0, 1.51] }],
    cues: [cue(use, 'Chime rings', 'impact'), cue(use + 7, 'Echo travels', 'aftermath')],
    variants: [
      { id: 'chime', label: 'Correct chime' },
      { id: 'wrong-chime', label: 'Incorrect chime',
        cues: [cue(use, 'Chime breaks short', 'impact'), cue(use + 8, 'Echo falls away', 'aftermath')] },
      { id: 'receiver', label: 'Receiver activates', actor: traveler('use'), target: [0, 1.12, 1.47],
        props: [{ kind: 'receiver', position: [0, 0, 1.47] }],
        cues: [cue(use, 'Receiver lights', 'impact'), cue(use + 8, 'Activation ripples outward', 'aftermath')] },
    ],
    draw: (ctx) => puzzle(ctx, use),
  }),
  study({
    id: 'gate-unlock', label: 'Gate unlock', family: 'adventure', status: 'adventure', frames: 39,
    actor: traveler('place'),
    target: [0, 0, 1.84],
    props: [{ kind: 'gate', position: [0, 0, 1.92], visibleUntil: socket + 8 }],
    cues: [cue(latch, 'Socket gathers light', 'cast'), cue(socket, 'Gate unlocks', 'impact', socketTick),
      cue(socket + 8, 'Threshold clears', 'aftermath')],
    draw: (ctx) => gate(ctx, latch, socket),
  }),
  study({
    id: 'portal-transition', label: 'Portal transition', family: 'adventure', status: 'adventure', frames: 42,
    actor: { ...traveler('walk', true), position: [0, 0, -.7] },
    target: [0, 0, 1.19],
    props: [{ kind: 'portal', position: [0, 0, 1.21] }],
    cues: [cue(4, 'Portal opens', 'cast'), cue(crossThreshold, 'Cross threshold', 'travel')],
    variants: [
      { id: 'enter', label: 'Enter portal' },
      { id: 'exit', label: 'Exit portal',
        actor: { ...traveler('walk', true), position: [0, 0, 2.58], direction: 4 },
        cues: [cue(4, 'Arrival opens', 'cast'), cue(crossThreshold, 'Emerge at threshold', 'travel')] },
    ],
    draw: (ctx) => portal(ctx, 4, crossThreshold, ctx.variant.id === 'exit'),
  }),
];
