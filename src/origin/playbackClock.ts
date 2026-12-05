export function createPlaybackClock(duration: number, initial = 0) {
  let seconds = Math.max(0, Math.min(duration, initial));
  let last: number | undefined;

  return {
    get seconds() { return seconds; },
    resetFrame() { last = undefined; },
    seek(time: number) {
      seconds = Math.max(0, Math.min(duration, time));
      last = undefined;
    },
    tick(now: number, playing: boolean, stopAt = duration) {
      if (playing && last !== undefined) seconds = Math.min(stopAt, seconds + Math.max(0, (now - last) / 1000));
      last = playing && seconds < stopAt ? now : undefined;
      return seconds;
    },
  };
}
