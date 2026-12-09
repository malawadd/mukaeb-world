import type { Position } from '../../free-roam/sim/types';
import { lanternRailSide, lanternRailSoft, lanternRailTrack, type LanternRailBranch, type LanternRailCargo, type LanternRailPackage,
  type LanternRailResult, type LanternRailRoom, type LanternRailSlot, type LanternRailStage } from './lanternRailLayout';

export type LanternRailStall = 'shifted' | 'slip';
export const lanternRailIntegrityMax = 3;
export type LanternRailTram = {
  progress: number; speed: number; rider: string | null; branch: LanternRailBranch; brake: boolean;
  strain: number; stalled: LanternRailStall | null;
};
export type LanternRailLoad = {
  loaded: Partial<Record<LanternRailSlot, LanternRailPackage>>;
  carry: Partial<Record<string, LanternRailPackage>>;
  ballast: boolean; strap: number; integrity: number;
};
export type LanternRailGlassback = Position & {
  id: 'adult' | 'young'; yaw: number; phase: 'resting' | 'crossing' | 'startled' | 'sheltered';
};
export type LanternRailOrder = { job: 'switch'; due: number; branch: LanternRailBranch }
  | { job: 'strap' | 'bell' | 'recover'; due: number };
export type LanternRailState = {
  room: LanternRailRoom; tick: number; enteredAt: number; dry: boolean; tram: LanternRailTram; cargo: LanternRailLoad;
  switch: LanternRailBranch; glassbacks: readonly LanternRailGlassback[]; herdYieldUntil: number; herdStartleUntil: number; herdBellArmed: boolean;
  helper: LanternRailOrder | null; prior?: LanternRailCargo; result?: LanternRailResult; notice: string;
};

export function newLanternTram(room: LanternRailStage): LanternRailTram {
  return { progress: 0, speed: 0, rider: null, branch: lanternRailSoft(room), brake: false, strain: 0, stalled: null };
}

export function lanternStartingHerd(): readonly LanternRailGlassback[] {
  return [{ id: 'adult', x: -13.1, y: 0, z: -4, yaw: Math.PI / 2, phase: 'resting' },
    { id: 'young', x: -13.9, y: 0, z: -5.12, yaw: Math.PI / 2, phase: 'resting' }];
}

export const lanternPackedTrays = (sealSlot: LanternRailSlot): LanternRailLoad['loaded'] => sealSlot === 'left'
  ? { left: 'seal', right: 'rootstock' } : { left: 'rootstock', right: 'seal' };

export function createLanternRail(dry = false, prior?: LanternRailCargo): LanternRailState {
  const room = prior ? 'gallery' : 'yard';
  return { room, tick: 0, enteredAt: 0, dry, tram: newLanternTram(room),
    cargo: { loaded: prior ? lanternPackedTrays(prior.sealSlot ?? 'left') : {}, carry: {}, ballast: prior?.shipment === 'ballast',
      strap: prior ? prior.strap ?? 66 : 35, integrity: prior?.integrity ?? lanternRailIntegrityMax }, switch: lanternRailSoft(room),
    glassbacks: prior ? lanternStartingHerd() : [], herdYieldUntil: 0, herdStartleUntil: 0, herdBellArmed: false, helper: null, prior,
    notice: prior ? 'The wagon is still loaded. Quiet rails cross the Glassbacks’ trail. The iron trace is rough.'
      : 'Load the kiln seals and rootstock. Secure the tray before the wagon leaves.' };
}

export function lanternRailHoldCrossing(state: LanternRailState) {
  return { ...state, herdBellArmed: false, herdYieldUntil: state.tick + 420,
    notice: 'The handler is holding the Glassbacks back. Cross while the seven-second signal is lit.' };
}

export function lanternRailCart(state: LanternRailState) {
  return lanternRailTrack(state.room, state.tram.branch, state.tram.progress);
}

export function lanternRailSeat(state: LanternRailState): Position & { yaw: number } {
  const at = lanternRailCart(state);
  return { x: at.x + Math.sin(at.yaw) * .52, y: at.y + .64, z: at.z + Math.cos(at.yaw) * .52, yaw: at.yaw };
}

export function lanternRailDismount(state: LanternRailState, side: -1 | 1 = 1): Position & { yaw: number } {
  const at = lanternRailCart(state);
  return { ...lanternRailSide(at, side, 1.72), y: 0, yaw: at.yaw };
}
