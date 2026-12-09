export function springRegion(x: number, z: number) {
  if (z > 88) return 'South Freight Road';
  if (x < -36 && z > 34) return 'Reedmere';
  if (x < -36 && z < 19) return 'Cliff Intake';
  if (x > 67 && z < -23) return 'Wind Platform';
  if (x >= 94 && x <= 104 && z >= -16 && z < -7.7) return 'Indigo Seed Garden';
  if (x >= 84 && x <= 92 && z >= -17 && z < -4.6) return 'Charter Weir yard';
  if (x >= 89 && z >= -6 && z < 3) return 'Reed Reserve Landing';
  if (x >= 91 && z >= 3 && z < 13.4) return 'Spillhouse Landing';
  if (x > 59 && z < 11) return 'Orchard Waterworks';
  if (x > 59) return 'Kiln Court';
  if (z > 57) return 'Caravan Terrace';
  if (x < -14 && z > 33) return 'Guest Court';
  if (x > 9 && z > 30) return 'Freight Market';
  return 'Spring Gate';
}
