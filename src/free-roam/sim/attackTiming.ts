export const ATTACK_TICKS = 25;
export const ATTACK_CONTACT_TICK = 11;
export const MAX_HEALTH = 4;

export const CISTERN_SWORD = { reach: 2.12, halfAngle: Math.PI * .36 };
export const BASIN_SWORD = { reach: 2.13, forwardDot: .46 };
export const WARDEN_ATTACK = { contactTick: 21, reach: 1.92, halfAngle: Math.PI * .39 };
export const FRONTIER_ATTACKS = {
  'silt-hound': { contactTick: 28, reach: 2.55, forwardDot: .4 },
  shardback: { contactTick: 39, reach: 2, forwardDot: .4 },
} as const;
