import { marshClamp, marshDistance, marshLayout, marshMove, type MarshActor } from './marshLayout';
import { marshNewHelpers, marshNewRaft, type MarshRaft, type MarshState } from './marshState';

const reefClearance = .83;

export function marshTiedAtSlip(raft: MarshRaft) {
  return raft.brake && raft.checks === 0 && marshDistance(raft, marshLayout.raftDock) < .22;
}

export function marshBoard(state: MarshState, actor: MarshActor): MarshState {
  if (state.raft.status !== 'moored') return state;
  return { ...state, raft: { ...state.raft, rider: actor.id, status: 'afloat', brake: true, vx: 0, vz: 0 },
    notice: 'The raft is tied to the slip. Find the left gap, then cast off with J when you are ready.' };
}

export function marshRaftTool(state: MarshState): MarshState {
  const raft = state.raft;
  if (raft.status === 'stalled') return { ...state, raft: { ...marshNewRaft(state.options), rider: raft.rider, status: 'afloat', brake: true },
    notice: 'The crew repaired and tied the raft at the south slip. Cast off when you are ready.' };
  if (raft.status !== 'afloat') return state;
  return { ...state, raft: { ...raft, brake: !raft.brake, vx: 0, vz: 0 },
    notice: marshTiedAtSlip(raft) ? 'Cast off. Steer left before the reef finger.'
      : raft.brake ? 'Anchor raised. The current has the raft again.' : 'Anchor set. The raft is holding here.' };
}

export function marshCurrent(x: number, z: number, tick = 0) {
  const lane = z > 5.4 ? 1.22 : z > -2.2 ? -.94 : z > -8.2 ? .88 : -.52;
  return { x: lane + Math.sin(z * .82 + tick * .026) * .39, z: -1.58 - Math.cos(x * .29 + z * .42) * .61 };
}

function raftBlocked(x: number, z: number) {
  return Math.abs(x) > marshLayout.basin.x - reefClearance || z > marshLayout.raftDock.z + .55 ||
    marshLayout.reefs.some(reef => x >= reef.minX - reefClearance && x <= reef.maxX + reefClearance &&
      z >= reef.minZ - reefClearance && z <= reef.maxZ + reefClearance);
}

function steerRaft(raft: MarshRaft, actor: MarshActor | undefined, tick: number): MarshRaft {
  const { x, z, vx, vz } = raft;
  const steer = marshClamp(actor?.steer ?? 0, -1, 1), paddle = marshClamp(actor?.paddle ?? 0, -1, 1);
  if (raft.brake && !steer && !paddle) return vx || vz ? { ...raft, vx: 0, vz: 0 } : raft;
  const current = raft.brake ? { x: 0, z: 0 } : marshCurrent(x, z, tick), assist = raft.assistUntil > tick;
  const strokeScale = raft.brake ? .32 : 1;
  const lateral = current.x * (assist ? .25 : 1) + steer * (assist ? 5.7 : 4.6) * strokeScale;
  const stroke = current.z - paddle * 4.25 * strokeScale;
  const nextVx = vx + (lateral - vx) * .048;
  const nextVz = vz + (stroke - vz) * .056;
  const yaw = Math.PI + marshClamp(-nextVx * .115, -.58, .58);
  return { ...raft, yaw, vx: nextVx, vz: nextVz, x: x + nextVx / 60, z: z + nextVz / 60 };
}

function crossed(raft: MarshRaft, next: MarshRaft) {
  const mark = marshLayout.reefs[raft.checks];
  return mark && raft.z >= mark.markZ && next.z < mark.markZ ? raft.checks + 1 : raft.checks;
}

function raftCollision(state: MarshState, moving: MarshRaft): MarshState {
  const { raft, tick } = state;
  const canSlideX = !raftBlocked(moving.x, raft.z), canSlideZ = !raftBlocked(raft.x, moving.z);
  const scrape = !raft.brake && Math.hypot(moving.vx, moving.vz) > 1.10 && tick >= raft.impactUntil;
  const integrity = scrape ? raft.integrity - 1 : raft.integrity;
  const sliding = { ...moving, x: canSlideX ? moving.x : raft.x, z: canSlideZ ? moving.z : raft.z,
    vx: canSlideX ? moving.vx : -moving.vx * .22, vz: canSlideZ ? moving.vz : -moving.vz * .22,
    status: (integrity ? 'afloat' : 'stalled') as MarshRaft['status'], integrity,
    impactUntil: scrape ? tick + 97 : raft.impactUntil };
  return { ...state, raft: { ...sliding, checks: crossed(raft, sliding) },
    notice: !integrity ? 'The raft has lodged against the reef. Ask the crew to haul it to the slip.'
      : scrape ? 'The reef scraped the hull. Paddle away from the reef finger toward the clear gap.' : state.notice };
}

export function marshAdvanceRaft(state: MarshState, actors: readonly MarshActor[]): MarshState {
  const { raft, tick } = state;
  const resting = marshMove(state.heron, marshLayout.heronRest, .063);
  state = { ...state, heron: { ...resting, mode: marshDistance(resting, marshLayout.heronRest) < .14 ? 'resting' : 'recovering' } };
  if (raft.status !== 'afloat' && raft.status !== 'stalled') return state;
  const pilot = actors.find(actor => actor.id === raft.rider);
  if (!pilot) return { ...state, raft: marshNewRaft(state.options), notice: 'The crew moored the unattended raft.' };
  if (raft.status === 'stalled' || marshTiedAtSlip(raft)) return state;
  const moving = steerRaft(raft, pilot, tick);
  if (raftBlocked(moving.x, moving.z)) return raftCollision(state, moving);
  const checks = crossed(raft, moving);
  if (moving.z <= marshLayout.raftEnd.z && checks === 3 && Math.abs(moving.x) <= 1.87) {
    return { ...state, solved: 2, phase: 'release', raft: { ...moving, ...marshLayout.raftEnd,
      status: 'docked', rider: null, brake: true, checks, vx: 0, vz: 0 }, helpers: marshNewHelpers(true),
      notice: 'The seed raft is secured at the north landing. Choose the nursery or produce-beds gate.' };
  }
  const atBank = moving.z <= marshLayout.raftEnd.z;
  return { ...state, raft: atBank ? { ...moving, z: marshLayout.raftEnd.z, vz: 0, checks } : { ...moving, checks } };
}
