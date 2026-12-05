import { getClip } from '../character/animations/catalog';
import { ATTACK_CONTACT_TICK, ATTACK_TICKS } from '../free-roam/sim/combat';
import { FROST_SLOW_TICKS } from '../free-roam/sim/spells/catalog';
import * as art from './feedbackArt';
import { materialImpact } from './feedbackMaterialArt';
import { cue, frameAtTick, study, type Study, type Vec3 } from './model';

export const traveler = (clip: string, travel = false): NonNullable<Study['actor']> => ({ species: 'traveler', clip, travel });

export function authoredCue(clipId: string, label: string) {
  const frame = getClip(clipId)?.cues.find(({ name }) => name === label)?.frame;
  if (frame === undefined) throw new Error(`Missing animation cue ${clipId}/${label}`);
  return frame;
}

const guardReady = authoredCue('guard-raise', 'guard-ready');
const shieldContact = authoredCue('guard-block-recoil', 'shield-contact');
const parryContact = authoredCue('guard-parry', 'blade-deflect');
const brokenGuard = authoredCue('guard-break', 'guard-break');
const evade = authoredCue('dodge-right', 'evade-start');
const evadePlant = authoredCue('dodge-right', 'right-foot-plant');
const roll = authoredCue('dodge-forward-roll', 'evade-start');
const rollPlant = authoredCue('dodge-forward-roll', 'feet-plant');
const flinch = authoredCue('flinch', 'hit-recoil');
const knock = authoredCue('knockdown', 'knockdown-launch');
const fall = authoredCue('knockdown', 'body-ground-impact');
const defeat = authoredCue('defeat', 'body-ground-impact');
const getUp = authoredCue('get-up', 'left-foot-plant');
const frostDuration = frameAtTick(FROST_SLOW_TICKS);

export const feedbackStudies = [
  study({
    id: 'guard', label: 'Guard', family: 'feedback', status: 'library', frames: 36,
    actor: traveler('guard-raise'), directional: true,
    cues: [cue(guardReady, 'Shield ready', 'tell')],
    draw: (ctx) => art.guard(ctx, guardReady, 36),
  }),
  study({
    id: 'block', label: 'Shield block', family: 'feedback', status: 'library', frames: 23,
    actor: traveler('guard-block-recoil'), directional: true,
    cues: [cue(shieldContact, 'Shield contact', 'impact')],
    draw: (ctx) => art.block(ctx, shieldContact),
  }),
  study({
    id: 'parry', label: 'Parry', family: 'feedback', status: 'library', frames: 24,
    actor: traveler('guard-parry'), directional: true,
    cues: [cue(parryContact, 'Blade deflects', 'impact'), cue(11, 'Riposte ready', 'aftermath')],
    draw: (ctx) => art.parry(ctx, parryContact),
  }),
  study({
    id: 'guard-break', label: 'Guard break', family: 'feedback', status: 'library', frames: 28,
    actor: traveler('guard-break'), directional: true,
    cues: [cue(brokenGuard, 'Guard breaks', 'impact'), cue(12, 'Foot braces', 'aftermath')],
    draw: (ctx) => art.guardBreak(ctx, brokenGuard),
  }),
  study({
    id: 'dodge-roll', label: 'Dodge and roll', family: 'feedback', status: 'library', frames: 30,
    actor: traveler('dodge-right', true), directional: true,
    cues: [cue(evade, 'Evade starts', 'travel'), cue(evadePlant, 'Foot plants', 'aftermath')],
    variants: [
      { id: 'dodge', label: 'Side dodge' },
      { id: 'roll', label: 'Forward roll', frames: 43, actor: traveler('dodge-forward-roll', true),
        cues: [cue(roll, 'Roll starts', 'travel'), cue(16, 'Roll midpoint', 'travel'), cue(rollPlant, 'Feet plant', 'aftermath')] },
    ],
    draw(ctx) {
      const rolling = ctx.variant.id === 'roll';
      art.dodge(ctx, rolling ? roll : evade, rolling ? rollPlant : evadePlant, rolling);
    },
  }),
  study({
    id: 'light-hit', label: 'Light hit', family: 'feedback', status: 'playable', frames: 16,
    actor: traveler('flinch'), directional: true,
    cues: [cue(flinch, 'Hit recoil', 'impact')],
    draw: (ctx) => art.hit(ctx, flinch, false),
  }),
  study({
    id: 'heavy-knockdown', label: 'Heavy knockdown', family: 'feedback', status: 'library', frames: 37,
    actor: traveler('knockdown'), directional: true,
    cues: [cue(knock, 'Heavy hit', 'impact'), cue(fall, 'Ground contact', 'impact'), cue(23, 'Downed', 'aftermath')],
    draw: (ctx) => art.knockdown(ctx, knock, fall),
  }),
  study({
    id: 'frost-slow', label: 'Frost slow', family: 'feedback', status: 'playable', frames: frostDuration + 5,
    actor: traveler('idle'), directional: true,
    cues: [cue(0, 'Slow applied', 'aftermath', 0), cue(frostDuration, 'Slow expires', 'aftermath', FROST_SLOW_TICKS)],
    draw: (ctx) => art.frostSlow(ctx, 0, frostDuration),
  }),
  study({
    id: 'defeat', label: 'Defeat', family: 'feedback', status: 'playable', frames: defeat + 29,
    actor: traveler('defeat'), directional: true,
    cues: [cue(defeat, 'Ground contact', 'impact'), cue(36, 'Fragments settle', 'aftermath')],
    draw: (ctx) => art.defeat(ctx, defeat),
  }),
  study({
    id: 'recovery', label: 'Recovery', family: 'feedback', status: 'library', frames: getUp + 27,
    actor: traveler('get-up'), directional: true,
    cues: [cue(getUp, 'Foot plants', 'aftermath'), cue(21, 'Back on both feet', 'aftermath')],
    draw: (ctx) => art.recovery(ctx, getUp),
  }),
];

const swingContact = frameAtTick(ATTACK_CONTACT_TICK);
const swingEnd = frameAtTick(ATTACK_TICKS);
const swordClip = 'sword-slash-out';
const bladeContact = authoredCue(swordClip, 'blade-contact');

function material(kind: 'pot' | 'crate' | 'barrier', id: string, label: string, y: number, z: number) {
  const target: Vec3 = [0, y, z];
  const prop = { kind, position: [0, 0, z + .15] as Vec3 };
  return study({
    id, label, family: 'materials', status: 'playable', frames: 29,
    directional: true, target,
    actor: { ...traveler(swordClip), keys: [[0, 0], [swingContact, bladeContact], [swingEnd, 22]] },
    props: [prop],
    cues: [cue(swingContact, 'Material contact', 'impact', ATTACK_CONTACT_TICK)],
    variants: [{ id: 'hit', label: 'Hit' }, { id: 'break', label: 'Break', props: [{ ...prop, visibleUntil: swingContact }] }],
    draw: (ctx) => materialImpact(ctx, kind, swingContact),
  });
}

export const materialStudies = [
  material('pot', 'clay-pot', 'Clay pot', .49, 1.34),
  material('crate', 'wood-crate', 'Wooden crate', .61, 1.43),
  material('barrier', 'stone-barrier', 'Stone barrier', 1.16, 1.47),
];
