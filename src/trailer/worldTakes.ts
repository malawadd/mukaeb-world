import { environmentLook } from '../free-roam/environment';
import type { RoamFrame, RoamRenderer, ShotCamera } from '../free-roam/sceneTypes';
import { ATTACK_CONTACT_TICK } from '../free-roam/sim/attackTiming';
import { groundHeight } from '../free-roam/sim/terrain';
import { EMPTY_INPUT, stepRoam } from '../free-roam/sim/world';
import type { Position, RoamInput, RoamSnapshot } from '../free-roam/sim/types';
import { basinRevealInput, bridgeInput, ridgeInput, seedCaravan, stagedPlayer, watchApproach, watchBattle, watchBattleAndDepart,
  watchEnemies } from './worldActions';

type Input = (state: RoamSnapshot, tick: number) => RoamInput;
type Camera = (state: RoamSnapshot, time: number) => ShotCamera;
type Take = {
  id: string; duration: number; seed: () => RoamSnapshot; camera: Camera;
  input?: () => Input; rate?: number; start?: number; companions?: 'scenic' | 'walking';
  lighting?: 'dawn' | 'noon' | 'sunset';
};

const point = (x: number, y: number, z: number): Position => ({ x, y, z });
const lift = ({ x, y, z }: Position, amount: number) => point(x, y + amount, z);
const battleSeed = () => stagedPlayer(-110, -59, -.47);
const defaultInput = () => EMPTY_INPUT;

function tracking(base: Position, yaw: number, side: number, height: number, forward: number, target: Position, fov: number): ShotCamera {
  const x = base.x + Math.cos(yaw) * side + Math.sin(yaw) * forward;
  const z = base.z - Math.sin(yaw) * side + Math.cos(yaw) * forward;
  return { position: point(x, Math.max(groundHeight(x, z) + 1.2, base.y + height), z), target, fov };
}

function battleFocus(world: RoamSnapshot) {
  const player = lift(world.player, 1.03);
  const enemy = watchEnemies(world).find(({ health }) => health > 0);
  if (!enemy) return player;
  return point(player.x * .62 + enemy.x * .38, player.y * .74 + (enemy.y + .62) * .26, player.z * .62 + enemy.z * .38);
}

export const worldTakes: readonly Take[] = [
  {
    id: 'caravan', duration: 10, seed: seedCaravan,
    camera({ vehicles: { shuttle } }, time) {
      return tracking(shuttle, shuttle.yaw, 9.8 + time * .15, 4.2, 4.4 - time * .6, lift(shuttle, 1.2), 44);
    },
  },
  {
    id: 'skybridge', duration: 10.5, seed: () => stagedPlayer(12.35, -35.7, Math.PI / 2, 11.2),
    input: () => bridgeInput, companions: 'scenic', lighting: 'noon',
    camera({ player }, time) {
      const scale = Math.max(0, 1 - time / 7);
      return { position: point(player.x + 5.1 + scale * 7.2, player.y + 3.6 + scale * 4.7, player.z - 9.1 - scale * 7),
        target: point(player.x - 1.35, player.y + .75 - scale, player.z), fov: 44 + scale * 7 };
    },
  },
  {
    id: 'skybridge-moving', duration: 6, seed: () => stagedPlayer(14.65, -35.7, Math.PI / 2, 11.2),
    input: () => () => ({ ...EMPTY_INPUT, x: 1 }), rate: .6, companions: 'walking', lighting: 'noon',
    camera({ player }, time) {
      return { position: point(player.x + 3.8 - time * .36, player.y + 8.8, player.z + 11.6),
        target: point(player.x + .65, player.y + .85, player.z), fov: 43 };
    },
  },
  {
    id: 'windframe', duration: 10, seed: () => stagedPlayer(72, -100, 2.52), input: () => ridgeInput, lighting: 'noon',
    camera({ player }, time) {
      return tracking(player, 2.28, -6.4 - time * .62, 2.8 + time * .37, -5 + time * .82,
        point(player.x + Math.max(0, time * .50), player.y - Math.min(5, time * .47), player.z - time * .61), 48);
    },
  },
  {
    id: 'basin-reveal', duration: 5, seed: () => stagedPlayer(72, -100, 2.52), input: () => basinRevealInput,
    lighting: 'noon', start: 365,
    camera({ player }, time) {
      return { position: point(player.x + 11.5 + time * .44, player.y + 6.3 + time * .65, player.z - 11.8 - time * .64),
        target: point(player.x - 7, player.y + 1.9 + time * .35, player.z + 20), fov: 53 };
    },
  },
  {
    id: 'hound-approach', duration: 7, seed: () => stagedPlayer(-130, -78, .84), input: () => watchApproach, rate: .80, lighting: 'sunset',
    camera({ player }, time) {
      return tracking(player, .84, 10.7, 11.4 - time * .36, -4.3,
        point(player.x + 1.1, player.y + 1.1, player.z + 2.1 + time * .12), 49);
    },
  },
  {
    id: 'hound-omen', duration: 8, seed: () => stagedPlayer(-109, -72, 0), lighting: 'sunset',
    camera(world, time) {
      const [leader, second] = watchEnemies(world);
      return { position: point(leader.x + 7 - time * .34, Math.max(leader.y, second.y) + 2.35, leader.z - 8.8),
        target: point((leader.x + second.x) * .5, (leader.y + second.y) * .5 + .81, (leader.z + second.z) * .5), fov: 42 };
    },
  },
  {
    id: 'hound-battle', duration: 16, seed: battleSeed, input: watchBattle, rate: .51, lighting: 'sunset',
    camera(world, time) {
      return tracking(world.player, -.10, 5.7 + Math.min(time * .21, 2.2), 2.85, -5.2 + Math.min(4.3, time * .39), battleFocus(world), 43);
    },
  },
  {
    id: 'hound-magic', duration: 10, seed: battleSeed, input: watchBattle, rate: .49, start: 62, lighting: 'sunset',
    camera(world, time) {
      return tracking(world.player, .08, -6.1 - Math.min(1.7, time * .26), 2.1 + time * .13, -3.5 + Math.min(3.3, time * .37), battleFocus(world), 45);
    },
  },
  {
    id: 'watch-sunset', duration: 7.5, seed: battleSeed, input: watchBattle, start: 295, rate: .75, lighting: 'sunset',
    camera({ player }, time) {
      return tracking(player, .80, 5.1 + time * 1.16, 2.3 + time * .82, -4.7, lift(player, .72), 53);
    },
  },
];

function display(world: RoamSnapshot, companions: Take['companions'], localTick: number): RoamSnapshot {
  const state = { ...world, prompt: null };
  if (!companions) return state;
  const { player, life } = world;
  const marks = [
    { id: 'road-guide', x: player.x + 1.48, z: player.z - .56 },
    { id: 'porter', x: player.x - 1.65, z: player.z + .64 },
  ];
  const looking = companions === 'scenic' && localTick > 174 && localTick < 281;
  const npcs = life.npcs.map((npc) => {
    const mark = marks.find(({ id }) => id === npc.id);
    return mark ? { ...npc, ...mark, y: player.y, yaw: looking ? .13 : Math.PI / 2, activity: 'walk' as const, speed: player.speed } : npc;
  });
  return { ...state, life: { ...life, npcs } };
}

export function createWorldTake(id: string, fps: number, hud = false) {
  const shot = worldTakes.find((entry) => entry.id === id);
  if (!shot || ![24, 30, 60].includes(fps)) throw new Error(`Unknown world take or frame rate ${id} at ${fps}`);
  const input = hud && id === 'hound-battle' ? watchBattleAndDepart() : shot.input?.() ?? defaultInput;
  const cast: { tick: number; cue: string }[] = [];
  const damage: { tick: number; action: string; enemy: string; from: number; to: number }[] = [];
  let world = shot.seed(), localTick = 0, frame = 0;
  let minHealth = world.player.health;
  const startRide = world.player.ride;
  const startPosition = point(world.player.x, world.player.y, world.player.z);
  const initialTick = world.tick;
  const start = shot.start ?? 0;
  const frameCount = Math.round(shot.duration * fps);

  function advance() {
    const previous = world;
    world = stepRoam(world, input(world, localTick++));
    minHealth = Math.min(minHealth, world.player.health);
    const fresh = world.sound.events.filter(({ id }) => id >= previous.sound.nextId);
    for (const { tick, cue } of fresh) {
      if (cue.startsWith('silt-hound-') || cue.startsWith('frost-shard-') || cue.startsWith('fault-ring-')) cast.push({ tick, cue });
    }
    for (const enemy of watchEnemies(world)) {
      const old = previous.frontier.enemies.find(({ id }) => id === enemy.id);
      if (!old || enemy.health >= old.health) continue;
      const swing = world.player.swingTick !== null && world.tick - world.player.swingTick === ATTACK_CONTACT_TICK;
      const action = swing ? 'sword' : fresh.find(({ cue }) => cue.endsWith('-impact'))?.cue.replace('-impact', '') ?? 'combat';
      damage.push({ tick: world.tick, action, enemy: enemy.id, from: old.health, to: enemy.health });
    }
  }
  while (localTick < start) advance();

  function present(renderer: RoamRenderer, time: number, elapsed: number) {
    const config: RoamFrame = { elapsed, reducedMotion: false, load: 'baseline', experimental: 1,
      environment: { ...environmentLook('sunlit'), time: shot!.lighting ?? 'noon' }, shotCamera: shot!.camera(world, time) };
    renderer.draw(display(world, shot!.companions, localTick), config);
  }

  return {
    warm(renderer: RoamRenderer) { for (let index = 0; index < 50; index++) present(renderer, 0, index / 25); },
    done: () => frame >= frameCount,
    snapshot: () => world,
    draw(renderer: RoamRenderer) {
      const time = frame / fps;
      const target = start + Math.floor(time * (shot.rate ?? 1) * 60);
      while (localTick < target) advance();
      present(renderer, time, 2 + time);
      return frame++;
    },
    evidence() {
      const { x, y, z, ride, health } = world.player;
      return { id, duration: shot.duration, fps, frames: frame, tickRange: [initialTick, world.tick], startRide,
        startPosition, end: { x, y, z, ride, health }, minHealth, companions: shot.companions ? ['Rafi', 'Saif'] : [],
        cast, damage, packs: watchEnemies(world).map(({ id, health }) => ({ id, health })) };
    },
  };
}
