import type { TradeCostume } from '../character/rig/tradeCostume';

export const clerkCell = { width: 76, height: 80, directions: 8, poses: 6 };
const streetLooks: TradeCostume[] = ['scout', 'apron', 'banker', 'jeweler', 'foreman', 'mint', 'lampwright', 'porter',
  'weaver', 'cutter', 'factor', 'tanner'];
export type ClerkLook = { role: TradeCostume; variant?: number };
export const clerkLooks: ClerkLook[] = [
  ...streetLooks.map((role) => ({ role })),
  ...(['apron', 'weaver', 'porter'] as const).flatMap((role) => Array.from({ length: 8 }, (_, variant) => ({ role, variant }))),
];
export const clerkSheetSize = { width: clerkCell.width * clerkCell.directions, height: clerkCell.height * clerkCell.poses };
