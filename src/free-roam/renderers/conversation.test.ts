import { describe, expect, it } from 'vitest';
import { conversationListenClip } from '../../character/animations/conversation';
import { sampleClip } from '../../character/animations/model';
import type { RoamFrame } from '../sceneTypes';
import { FIELD_STORIES } from '../sim/field/stories';
import { handleFieldAction } from '../sim/field/field';
import { groundHeight } from '../sim/terrain';
import { createRoam, EMPTY_INPUT, ROAM_STEP, stepRoam } from '../sim/world';
import type { RoamSnapshot } from '../sim/types';
import { avatarPlayback, avatarPose } from './avatarPose';
import { avatarFacing, roamLineSeconds } from './conversation';
import { collectLivingArt } from './lifeArt';

function frameAt(world: RoamSnapshot, seconds: number, reducedMotion = false): RoamFrame {
  return { elapsed: world.tick * ROAM_STEP + seconds, load: 'baseline', reducedMotion };
}

function part(world: RoamSnapshot, frame: RoamFrame, id: string) {
  return collectLivingArt(world, frame, () => true, () => []).groups.find((npc) => npc.id === id)?.boxes;
}

function talkToNima() {
  const world = createRoam();
  const player = { ...world.player, x: -1.8, z: 13, y: groundHeight(-1.8, 13) };
  return stepRoam({ ...world, player }, { ...EMPTY_INPUT, interact: true });
}

describe('Windscar dialogue presentation', () => {
  it('presents one active speaker while the saved avatar listens and faces them', () => {
    const talking = talkToNima();
    const dialogue = talking.dialogue!;
    expect(dialogue.npcId).toBe('stablehand');
    expect(roamLineSeconds(dialogue, frameAt(talking, 0).elapsed)).toBe(0);
    expect(roamLineSeconds(dialogue, frameAt(talking, .65).elapsed)).toBeCloseTo(.65);

    const earlier = frameAt(talking, .22);
    const later = frameAt(talking, .84);
    const activeSpeaker = dialogue.npcId!;
    expect(part(talking, earlier, activeSpeaker)).not.toEqual(part(talking, later, activeSpeaker));
    expect(part(talking, later, 'cloth-merchant')).toEqual(part({ ...talking, dialogue: null }, later, 'cloth-merchant'));
    const playback = avatarPlayback(talking, later);
    expect(playback.clip).toBe(conversationListenClip);
    expect(playback.at).toBeGreaterThan(0);
    expect(avatarPose(talking, later)).toEqual(sampleClip(playback.clip, playback.at));
    expect(avatarFacing(talking)).toBe(talking.player.yaw);
  });

  it('reduces speaker movement, keeps the listener still, and removes the cues on close', () => {
    const talking = talkToNima();
    const speaker = talking.dialogue!.npcId!;
    const still = frameAt(talking, .2, true);
    const headTravel = (reduced: boolean) => {
      const first = part(talking, frameAt(talking, .2, reduced), speaker)![1];
      const next = part(talking, frameAt(talking, .9, reduced), speaker)![1];
      return Math.hypot(first.x - next.x, first.y - next.y, first.z - next.z);
    };
    expect(headTravel(true)).toBeLessThan(headTravel(false) * .30);
    expect(avatarPlayback(talking, still).at).toBe(0);
    const closed = stepRoam(talking, { ...EMPTY_INPUT, interact: true });
    expect(closed.dialogue).toBeNull();
    expect(avatarPlayback(closed, frameAt(closed, 0)).clip).not.toBe(conversationListenClip);
  });

  it('turns the listening avatar toward a roadside story source without changing the quest pose', () => {
    const story = FIELD_STORIES.find(({ id }) => id === 'half-wheel-home')!;
    const [source] = story.steps;
    const world = createRoam();
    const player = { ...world.player, x: source.x + .58, y: source.y, z: source.z, yaw: 0 };
    const read = handleFieldAction({ ...world, player }, 'story-half-wheel-home-0');
    expect(read.dialogue?.inspectionPoint).toEqual({ x: source.x, y: source.y, z: source.z });
    expect(read.dialogue?.npcId).toBeUndefined();
    expect(read.field.stories[story.id]).toBe(1);
    expect(read.player.yaw).toBe(0);
    expect(avatarFacing(read)).toBeCloseTo(-Math.PI / 2);
    expect(avatarPlayback(read, frameAt(read, 1.02)).clip).toBe(conversationListenClip);
  });
});
