import { lanternRailClamp, lanternRailDistance, lanternRailFork, lanternRailLength, lanternRailStations, lanternRailTrack,
  type LanternRailActor } from './lanternRailLayout';
import { lanternRailCart, lanternRailHoldCrossing, type LanternRailGlassback, type LanternRailState } from './lanternRailState';

const second = 1 / 60;
const lowSpeed = .04;

function toward(from: number, to: number, amount: number) {
  return from < to ? Math.min(from + amount, to) : Math.max(from - amount, to);
}

function nextSpeed(state: LanternRailState, driver: LanternRailActor | undefined) {
  const { brake, speed } = state.tram, input = lanternRailClamp(driver?.drive ?? 0, -1, 1);
  const at = lanternRailCart(state), grade = at.slope * 9.8, ballast = state.cargo.ballast;
  if (brake) return toward(speed, 0, 6.0 * second);
  if (input < -.05) return speed > lowSpeed ? Math.max(0, speed - 3.65 * second) : Math.max(-1.85, speed + (1.32 * input - grade) * second);
  if (input > .05) {
    const sprint = driver?.run ? 1.15 : 1;
    const acceleration = (ballast ? 1.82 : 2.46) * input * sprint;
    return Math.min(ballast ? 4.25 : 5.12, speed + (acceleration - grade - speed * .11) * second);
  }
  const coasting = toward(speed, 0, .48 * second);
  return Math.abs(coasting) < lowSpeed ? 0 : coasting - grade * second;
}

function moveAnimal(animal: LanternRailGlassback, targetX: number, targetZ: number, phase: LanternRailGlassback['phase']) {
  const away = phase === 'startled' ? .093 : phase === 'sheltered' ? .077 : .048;
  const dx = targetX - animal.x, dz = targetZ - animal.z;
  const distance = Math.hypot(dx, dz), ratio = Math.min(1, away / Math.max(.001, distance));
  return { ...animal, x: animal.x + dx * ratio, z: animal.z + dz * ratio,
    yaw: distance > .08 ? Math.atan2(dx, dz) : animal.yaw, phase };
}

function updateHerd(state: LanternRailState) {
  if (state.room !== 'gallery') return state;
  const current = lanternRailCart(state), fast = state.tram.speed > 2.55 && state.tram.branch === 'quiet';
  if (state.herdBellArmed && state.tram.branch === 'quiet' && state.tram.speed > .2 &&
    lanternRailDistance(current, lanternRailStations.crossing) < 4.25) state = lanternRailHoldCrossing(state);
  const stamp = state.tick - state.enteredAt, period = state.dry ? 545 : 650;
  const startled = state.tick >= state.herdYieldUntil && fast && state.glassbacks.some(beast => lanternRailDistance(beast, current) < 3.35);
  const herdStartleUntil = startled ? state.tick + 118 : state.herdStartleUntil;
  const glassbacks = state.glassbacks.map((animal, i) => {
    const clock = (stamp + period - i * 39) % period;
    const bank = -13.1 - i * .8, row = -4 - i * 1.12;
    if (state.tick < state.herdYieldUntil) return moveAnimal(animal, bank, row + .85, 'sheltered');
    if (state.tick < herdStartleUntil) return moveAnimal(animal, bank + .37, row - .66, 'startled');
    const across = lanternRailClamp(Math.min((clock - 116) / 148, (period - 65 - clock) / 148), 0, 1);
    return moveAnimal(animal, bank + 8.05 * across, row, across > .02 && across < .99 ? 'crossing' : 'resting');
  });
  return { ...state, glassbacks, herdStartleUntil };
}

export function lanternRailHeldByHerd(state: LanternRailState) {
  if (state.room !== 'gallery' || state.tram.branch !== 'quiet' || state.tram.progress < lanternRailFork) return false;
  const ahead = lanternRailTrack(state.room, state.tram.branch, state.tram.progress + .95);
  return state.glassbacks.some(animal => lanternRailDistance(animal, ahead) < (animal.id === 'adult' ? 1.65 : 1.22));
}

export function lanternRailBend(state: LanternRailState, progress = state.tram.progress) {
  const { tram, room } = state;
  const branch = tram.progress <= lanternRailFork ? state.switch : tram.branch;
  const previous = lanternRailTrack(room, branch, progress - 1.15).yaw;
  const upcoming = lanternRailTrack(room, branch, progress + 1.15).yaw;
  return Math.atan2(Math.sin(upcoming - previous), Math.cos(upcoming - previous));
}

export function lanternRailSafeSpeed(state: LanternRailState, progress = state.tram.progress) {
  const { cargo, tram } = state;
  const branch = tram.progress <= lanternRailFork ? state.switch : tram.branch;
  const angle = lanternRailBend(state, progress);
  const heavySide = cargo.loaded.left === 'seal' ? -1 : cargo.loaded.right === 'seal' ? 1 : 0;
  const outsideWeight = Math.max(0, -heavySide * angle) * (cargo.ballast ? .11 : .48);
  const rated = branch === 'iron' ? state.dry ? 2.8 : 2.4 : 3.7;
  return rated + (cargo.ballast ? .42 : 0) - Math.min(.44, outsideWeight);
}

export function lanternRailFirstBendTray(state: LanternRailState) {
  return lanternRailBend(state, lanternRailFork + .3) > 0 ? 'right' : 'left';
}

function strainRate(state: LanternRailState, speed: number, progress: number) {
  const { cargo, tram } = state;
  if (progress <= lanternRailFork || Math.abs(speed) < .8) return -28;
  const rough = tram.branch === 'iron';
  const over = Math.max(0, Math.abs(speed) - lanternRailSafeSpeed(state, progress));
  const loose = Math.max(0, (70 - cargo.strap) / 70);
  if (over < .16) return -23;
  return over * (rough ? 39 : 22) * (1 + loose * .75);
}

export function advanceLanternRail(state: LanternRailState, actors: readonly LanternRailActor[]): LanternRailState {
  const active = updateHerd(state);
  const { tram, room, cargo } = active;
  const driver = actors.find(actor => actor.id === tram.rider);
  if (tram.rider && !driver) return { ...active, tram: { ...tram, rider: null, brake: true, speed: 0 }, notice: 'The empty cab stopped at the last position.' };
  if (tram.stalled) return active;
  const branch = tram.progress <= lanternRailFork ? active.switch : tram.branch;
  const local = { ...active, tram: { ...tram, branch } };
  const extent = lanternRailLength(room, branch), speed = nextSpeed(local, driver);
  const held = speed > 0 && lanternRailHeldByHerd(local);
  const progress = held ? tram.progress : lanternRailClamp(tram.progress + speed * second, 0, extent);
  const atEnd = progress >= extent;
  const rate = strainRate(local, speed, progress), strain = lanternRailClamp(tram.strain + rate * second, 0, 100);
  const strap = lanternRailClamp(cargo.strap - Math.max(0, rate) * .11 * second, 0, 100);
  if (strain >= 100) {
    const stalled = branch === 'iron' && !active.dry && !cargo.ballast ? 'slip' : 'shifted';
    return { ...local, tram: { ...local.tram, progress, speed: 0, brake: true, strain, stalled },
      cargo: { ...cargo, strap, integrity: Math.max(1, cargo.integrity - 1) }, notice: stalled === 'slip'
        ? 'The drive slipped. Set the handbrake and clear the shoe beside the tram.'
        : 'The load shifted. Stop here and retie it beside the tram.' };
  }
  const notice = held ? 'Glassbacks have the crossing. Let them pass or ring for the handler.'
    : atEnd && tram.progress < extent ? 'Tram stopped at the unloading dock.'
    : strain > 53 && rate > 0 ? 'The tray is sliding around the bend. Ease off with S or set the handbrake.' : active.notice;
  return { ...local, tram: { ...local.tram, progress, speed: held || atEnd || (progress === 0 && speed < 0) ? 0 : speed,
    brake: tram.brake || atEnd, strain }, cargo: { ...cargo, strap }, notice };
}
