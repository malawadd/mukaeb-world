import { createGame, stepGame } from '../../src/dungeons/game/world.ts';

// Drive the live arena at its native simulation rate. Only player input is recorded.
const sequence = [
  [111, 'dash'], [151, 'gear'], [176, 'sword'], [197, 'sword'], [227, 'special'],
  [308, 'sword'], [328, 'gear'], [359, 'sword'], [388, 'sword'],
  [407, 'gear'], [426, 'sword'], [452, 'sword'], [481, 'gear'], [510, 'sword'],
  [530, 'gear'], [551, 'sword'], [571, 'gear'], [596, 'sword'], [624, 'sword'],
];
const dodgeX = { gloves: 1, gauntlets: .14, cannon: .21, frost: .083, bloom: .05, sun: .26, magnet: -1 };

export function take(id) {
  let game, tick, focus, zoom;
  function reset() {
    game = createGame(id, id, true);
    tick = 0;
    zoom = 1.54;
    focus = { x: (game.boss.x + game.player.x) / 2, z: (game.boss.z + game.player.z) / 2 };
  }
  reset();
  return seconds => {
    const frame = Math.round(seconds * 60);
    if (frame < tick) reset();
    while (tick < frame) {
      const action = sequence.find(([at]) => at === tick)?.[1];
      const dodge = tick === 111;
      const sprint = id === 'magnet' && tick >= 70 && tick < 72;
      const slip = id === 'gloves' && tick >= 365 && tick < 393;
      const x = dodge ? dodgeX[id] : slip ? -1 : 0;
      const z = dodge ? id === 'gloves' ? -.23 : id === 'magnet' ? -.42 : -1 : slip ? -.68 : sprint ? -1 : 0;
      stepGame(game, { x, z, action }, 1 / 60);
      const { boss, player } = game;
      focus.x += ((player.x + boss.x) / 2 - focus.x) * .115;
      focus.z += ((player.z + boss.z) / 2 - focus.z) * .115;
      const fit = Math.min(2.13, 14.61 / (Math.abs(player.x - boss.x) + 4.58));
      const wide = tick >= 42 && tick < 172;
      zoom += ((wide ? Math.min(1.47, fit) : fit) - zoom) * .051;
      tick++;
    }
    return { game, focus, zoom };
  };
}
