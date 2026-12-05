export const originDuration = 60;
export const birthCertificateTime = 53;

export const originShots = [
  { id: 'arrival', title: 'A Light in the Window', start: 0, end: 7,
    beat: 'Blue hour gives way to a lamplit room.' },
  { id: 'first-breath', title: 'First Breath', start: 7, end: 19,
    beat: 'The mother grips the linen. A newborn takes their first breath.' },
  { id: 'cradle', title: 'Held Close', start: 19, end: 31,
    beat: 'The mother brings the swaddled baby to her chest.' },
  { id: 'doorway', title: 'At the Door', start: 31, end: 43,
    beat: 'The father rushes in, catches sight of the baby, and kneels.' },
  { id: 'embrace', title: 'Together', start: 43, end: 55,
    beat: 'Both parents embrace around their baby.' },
  { id: 'childhood', title: 'Years Later', start: 55, end: originDuration,
    beat: 'Daylight fills the doorway as the child steps into the courtyard.' },
] as const;

export type OriginShot = typeof originShots[number];

export function originShotAt(seconds: number): OriginShot {
  return originShots.find(({ end }) => seconds < end) ?? originShots[originShots.length - 1];
}
