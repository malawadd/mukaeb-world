import { isAppearance } from '../character/appearance';
import type { DbConnection } from '../module_bindings';
import { isStoryCheckpoint, isStorySlotId, type StoryCertificate, type StoryCertificatePolicy, type StorySlot } from '../story/model';
import { storyTestFixtures } from '../story/runtime';

export function readSpacetimeStorySlots(connection: DbConnection) {
  const storySlots: StorySlot[] = [];
  for (const row of connection.db.myStorySlots.iter()) {
    const { slot, saveId, appearanceJson, stage } = row;
    const appearance: unknown = JSON.parse(appearanceJson);
    if (!isStorySlotId(slot) || !isStoryCheckpoint(stage) || !isAppearance(appearance)) throw new Error('Invalid story slot.');
    const certificate = row.certificate as StoryCertificate | undefined;
    storySlots.push({ slot, saveId, appearance, stage, certificate });
  }
  const certificatePolicy = connection.db.storyCertificatePolicy.iter().next().value as StoryCertificatePolicy | undefined;
  return {
    storySlots,
    certificatePolicy: certificatePolicy && (storyTestFixtures || certificatePolicy.network !== 'fixture') ? certificatePolicy : null,
  };
}
