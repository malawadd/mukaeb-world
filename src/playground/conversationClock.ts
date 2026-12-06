export function createConversationClock<Speaker extends string>() {
  let speaker: Speaker | null = null;
  let seconds = 0;
  return {
    update(next: Speaker | null, delta: number) {
      seconds = next && next === speaker ? seconds + delta : 0;
      speaker = next;
      return speaker ? seconds : null;
    },
    reset() { speaker = null; seconds = 0; },
  };
}
