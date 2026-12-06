import { describe, expect, it } from 'vitest';
import { faceDrawing } from '../faceDrawing';
import { conversationListenClip, conversationSpeakClip, conversationSpeechDuration, sampleConversation } from './conversation';
import { sampleClip } from './model';

describe('conversation performance', () => {
  it('breathes and fidgets between lines without animating a closed mouth', () => {
    const start = sampleConversation({ seconds: 0, role: 'idle' });
    const later = sampleConversation({ seconds: .55, role: 'idle' });
    expect(later.body).not.toEqual(start.body);
    expect(later.rightHand).not.toEqual(start.rightHand);
    expect(later.faceReaction?.mouth).toBe(0);
    expect(later.leftFoot).toEqual(start.leftFoot);
    const closedEyes = Array.from({ length: 140 }, (_, frame) => sampleConversation({ seconds: frame / 30, role: 'idle' }))
      .some((pose) => (pose.faceReaction?.blink ?? 0) >= .75);
    expect(closedEyes).toBe(true);
  });

  it('shows a mouth opening on a line, a punctuation pause and a settled idle afterward', () => {
    const text = 'Hello. Mukaeb!';
    const sample = (lineSeconds: number) => sampleConversation({ seconds: lineSeconds, lineSeconds, text, role: 'speak' });
    const talking = sample(.23);
    expect(talking.faceReaction?.mouth).toBeGreaterThan(0);
    expect(sample(.64).faceReaction?.mouth).toBe(0);
    const end = conversationSpeechDuration(text);
    expect(sample(end + .6).faceReaction?.mouth).toBe(0);
    expect(sample(end + .95).body).not.toEqual(sample(end + .6).body);
    expect(faceDrawing(undefined, talking.faceReaction)).not.toEqual(faceDrawing(undefined, sample(.64).faceReaction));
  });

  it('distinguishes delivery styles and keeps listener reactions gentle', () => {
    const cue = { seconds: .52, lineSeconds: .52, text: 'Watch this movement.', role: 'speak' as const };
    const father = sampleConversation({ ...cue, style: 'steady', intent: 'explain' });
    const mother = sampleConversation({ ...cue, style: 'warm', intent: 'greet' });
    expect(father.rightHand).not.toEqual(mother.rightHand);
    expect(father.leftHand).not.toEqual(mother.leftHand);
    expect(father.faceReaction?.happy).toBe(false);
    expect(mother.faceReaction?.happy).toBe(true);
    const listener = sampleConversation({ ...cue, seconds: .89, lineSeconds: .89, role: 'listen' });
    expect(listener.faceReaction?.mouth).toBe(0);
    expect(listener.body.rotation[0]).toBeGreaterThan(0);
  });

  it('lowers gesture travel with reduced motion while retaining the line and facial expression', () => {
    const cue = { seconds: .55, text: 'Watch the practice dummy.', role: 'speak' as const, intent: 'warn' as const };
    const regular = sampleConversation(cue);
    const reduced = sampleConversation({ ...cue, reducedMotion: true });
    expect(Math.hypot(...reduced.rightHand.position)).toBeLessThan(Math.hypot(...regular.rightHand.position) * .4);
    expect(reduced.faceReaction).toEqual(regular.faceReaction);
    expect(reduced.faceReaction?.brow).toBe(-.5);
  });

  it('gives the finite sprite loops the same first and last pose, including the face', () => {
    for (const clip of [conversationListenClip, conversationSpeakClip]) {
      expect(sampleClip(clip, clip.frames)).toEqual(sampleClip(clip, 0));
    }
    const samples = conversationSpeakClip.keys.map(([frame]) => sampleClip(conversationSpeakClip, frame));
    expect(samples.some(({ faceReaction }) => (faceReaction?.mouth ?? 0) > 0)).toBe(true);
    expect(samples.some(({ faceReaction }) => faceReaction?.mouth === 0)).toBe(true);
  });
});
