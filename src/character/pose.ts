import type { FaceReaction } from './faceDrawing';

export type CharacterPose = 'neutral' | 'reading' | 'greeting' | 'pointing' | 'thinking' | 'questioning' | 'celebrating' | 'pleased';

export function poseReaction(pose: CharacterPose): FaceReaction {
  return {
    reading: pose === 'reading',
    questioning: pose === 'questioning',
    happy: pose === 'greeting' || pose === 'celebrating' || pose === 'pleased',
  };
}
