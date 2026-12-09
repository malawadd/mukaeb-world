import { describe, expect, it } from 'vitest';
import { createTutorialPresentation, mentorLinesFor } from './conversation';

describe('courtyard dialogue names', () => {
  it.each(['sword', 'magic'] as const)('uses the saved name in the %s greeting and its performance', (lesson) => {
    const lines = mentorLinesFor('Zokad');
    const presentation = createTutorialPresentation();
    expect(lines[lesson][0].text).toContain(', Zokad.');
    expect(presentation.advance(.25, lesson, 'dialogue', 0, lines).dialogue?.line).toBe(lines[lesson][0]);
    expect(presentation.advance(.25, lesson, 'dialogue', 0, lines).dialogue?.seconds).toBe(.25);
  });

  it('uses natural greetings for unnamed characters', () => {
    const lines = mentorLinesFor(' ');
    expect(lines.sword[0].text).toMatch(/^Come over here\./);
    expect(lines.magic[0].text).toMatch(/^Your father taught you where to stand\./);
  });
});
