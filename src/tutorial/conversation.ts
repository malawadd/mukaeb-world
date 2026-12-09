import type { TutorialLesson, TutorialStage } from './sim/types';

type Line = {
  id: string;
  text: string;
  style: 'steady' | 'warm';
  intent: 'greet' | 'explain' | 'praise';
};

export type MentorLines = Record<TutorialLesson, readonly Line[]>;

function buildMentorLines(address: string): MentorLines {
  return {
    sword: [
      { id: 'dad-welcome', style: 'steady', intent: 'greet',
        text: `Come over here${address}. Now that you can reach the rack, you can start earning the sword on it.` },
      { id: 'dad-demonstration', style: 'steady', intent: 'explain',
        text: 'Watch my feet and where the blade finishes. Face the dummy, step into reach, then make the cut.' },
    ],
    magic: [
      { id: 'mom-welcome', style: 'warm', intent: 'greet',
        text: `Your father taught you where to stand${address}. A spell asks you to think about where it will land.` },
      { id: 'mom-ember', style: 'warm', intent: 'explain',
        text: 'Start with Ember. Face the receiver and watch where the spark goes. Leave yourself a little Focus for the lantern.' },
    ],
  };
}

export const mentorLines = buildMentorLines('');

export function mentorLinesFor(displayName?: string) {
  const name = displayName?.trim();
  return name ? buildMentorLines(`, ${name}`) : mentorLines;
}

export const debriefLines: Record<TutorialLesson, Line> = {
  sword: { id: 'dad-debrief', style: 'steady', intent: 'praise',
    text: 'You read the windup and found the opening. Hang up the practice blade when you’re ready. Your mother is waiting by the lantern bench.' },
  magic: { id: 'mom-debrief', style: 'warm', intent: 'praise',
    text: 'You gave the moving target room and kept enough Focus to bring the lantern back. Its light can guide you home.' },
};

export type TutorialPresentation = { seconds: number; dialogue?: { line: Line; seconds: number } };

export function createTutorialPresentation() {
  let seconds = 0;
  let lineStarted = 0;
  let previous: Line | undefined;
  return {
    get seconds() { return seconds; },
    resetLine() { previous = undefined; },
    advance(delta: number, lesson: TutorialLesson, stage: TutorialStage, index: number, lines: MentorLines): TutorialPresentation {
      seconds += delta;
      const line = stage === 'dialogue' ? lines[lesson][index] : stage === 'debrief' ? debriefLines[lesson] : undefined;
      if (line !== previous) {
        previous = line;
        lineStarted = seconds;
      }
      return { seconds, dialogue: line ? { line, seconds: seconds - lineStarted } : undefined };
    },
  };
}
