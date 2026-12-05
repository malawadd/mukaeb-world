import { isAppearance } from '../character/appearance';
import type { DbConnection } from '../module_bindings';
import type { StoryCertificate } from '../story/model';
import type { SealPreviewProfile } from './types';

type SealPreviewState = Pick<SealPreviewProfile, 'enabled' | 'characters'>;
export const emptySealPreview: SealPreviewState = { enabled: false, characters: [] };

export function readSpacetimeSealPreview(connection: DbConnection): SealPreviewState {
  const characters = Array.from(connection.db.mySealPreviewCharacters.iter(), ({ id, appearanceJson, certificate }) => {
    const appearance: unknown = JSON.parse(appearanceJson);
    if (!isAppearance(appearance)) throw new Error('Invalid seal preview character.');
    return { id, appearance, certificate: certificate as StoryCertificate };
  }).sort((left, right) => right.certificate.signedAt.localeCompare(left.certificate.signedAt) || left.id.localeCompare(right.id));
  const enabled = connection.db.sealPreviewEnabled.iter().next().value?.enabled === true;
  return { enabled, characters };
}
