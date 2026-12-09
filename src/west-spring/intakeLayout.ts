import type { Position } from '../free-roam/sim/types';

const pt = (x: number, z: number, y: number): Position => ({ x, y, z });

export const intakeSites = {
  technician: pt(-42, 2, 2.45),
  register: pt(-40.3, 5.7, 2.45),
  counterweight: pt(-46.7, -4.8, 5.72),
  refuge: pt(-66.6, -15.6, 12.8),
  highGauge: pt(-49.7, -19.7, 12.8),
};

const serviceFork = pt(-50.55, -9.3, 8.74);

export const intakePaths = {
  approach: [pt(-29.5, 17.2, 0), pt(-35.5, 13.1, .2), pt(-37.2, 8.8, 1), pt(-39, 5.75, 2.45), intakeSites.technician],
  switchback: [intakeSites.technician, pt(-44.8, -1.4, 3.55), intakeSites.counterweight,
    serviceFork, pt(-48.9, -15.85, 12.15), intakeSites.highGauge],
  southBank: [serviceFork, pt(-55.9, -10, 10.85), pt(-61.3, -9.1, 11.84), pt(-66.55, -11.15, 12.8), intakeSites.refuge],
  upperWalk: [intakeSites.highGauge, pt(-49.15, -25.95, 12.8), pt(-57.7, -28.15, 12.8), pt(-65.7, -26.6, 12.8),
    pt(-69.15, -21.45, 12.8), pt(-69.15, -17.35, 12.8), intakeSites.refuge],
} as const;

export const intakeConnector = [pt(0, 31, 0), pt(-8.52, 29.78, 0), pt(-14, 29, 0), pt(-29.5, 17.2, 0)] as const;

export const intakeReservoir = { x: -58.35, z: -19.37, w: 11.0, d: 9.14, level: 12.18, rim: 12.95 };
