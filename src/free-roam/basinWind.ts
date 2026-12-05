export function worldWind(elapsed: number) {
  return {
    strength: .59 + .23 * Math.sin(elapsed * 1.11) + .14 * Math.sin(elapsed * .38),
    yaw: .90 + .29 * Math.sin(elapsed * .17),
  };
}
