import type { SoundCue } from '../../free-roam/sim/sound';
import type { MagicState, SpellId } from '../../free-roam/sim/spells/types';
import type { Position } from '../../free-roam/sim/types';

export type TutorialLesson = 'sword' | 'magic';
export type TutorialStage = 'approach' | 'dialogue' | 'strike' | 'guard' | 'spar'
  | 'ember' | 'frost' | 'focus' | 'lantern' | 'debrief' | 'complete' | 'practice';
export type TutorialActorId = 'player' | 'father' | 'mother';
export type TutorialTargetId = 'dummy' | 'receiver' | 'runner' | 'rest' | 'lantern' | 'lob';
export type TutorialCue = SoundCue | 'sword-swing' | 'sword-hit' | 'shield-block' | 'player-hit'
  | 'father-tell' | 'practice-success' | 'restore-focus';
export type TutorialEvent = { id: number; tick: number; cue: TutorialCue; at: Position };
export type TutorialActor = Position & {
  yaw: number; moving: boolean; running?: boolean; health: number; hitTick: number | null; hitYaw?: number;
};
export type TutorialTarget = Position & { active: boolean; lit: boolean; slowUntil: number; hitTick: number | null };
export type TutorialSwing = { startedTick: number; contactTick: number; endTick: number; yaw: number };

export type TutorialState = {
  lesson: TutorialLesson;
  stage: TutorialStage;
  tick: number;
  enteredTick: number;
  player: TutorialActor;
  father: TutorialActor;
  mother: TutorialActor;
  targets: Record<TutorialTargetId, TutorialTarget>;
  magic: MagicState;
  combat: {
    playerSwing: TutorialSwing | null;
    fatherSwing: TutorialSwing | null;
    nextFatherAttack: number;
    guardSince: number | null;
    blockedTick: number | null;
  };
  defeated: boolean;
  progress: number;
  blocks: number;
  feedback: string;
  events: TutorialEvent[];
  nextEventId: number;
};

export type TutorialInput = {
  x: number;
  z: number;
  run?: boolean;
  attack?: boolean;
  guard?: boolean;
  cast?: boolean;
  aim?: boolean;
  spell?: SpellId;
  interact?: boolean;
};
