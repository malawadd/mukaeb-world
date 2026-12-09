import { advance as go, chapter as at, type QuestDefinition, type QuestSite } from './questTypes';

export const ashglassPortal = { x: 89.5, z: 22.1 };
export const ashglassSites: readonly QuestSite[] = [
  { id: 'ashglass-faris', x: 86.25, z: 28, label: 'Kiln orders', person: 'Faris · Kiln foreman', tone: 0xb66843, outfit: 'artisan' },
];

export const ashglass: QuestDefinition = {
  id: 'ashglass', title: 'What the Fire Keeps', entry: 'brief', requires: ['vaultResolved'],
  summary: 'Fire replacement seals in the old kiln and guide its resident cinderwing to open air.',
  nodes: {
    brief: at('Find Faris near the north arcade of Kiln Court.', 'ashglass-faris',
      'Hafsa sent word about the intake. Its seals are cracked through. My sister Narin can tend the old bellows, and Sami knows how to clear an exit for the cinderwing. We need you at the firing shelves.',
      go('join', 'Join the kiln crew', 'kiln', 'Enter Ashglass Kiln through the copper arch.', { sets: ['kilnAccepted'] })),
    kiln: at('Fire the seals at Ashglass Kiln and bring the lot to Faris.', 'ashglass-faris',
      'Watch the glaze as it bonds. You can trade a fast firing for steadier heat. Sami won’t open the freight door until the cinderwing is safely out.',
      go('report', 'Unpack the fired seals', 'verdict', 'Choose where to send the first lot.', { needs: ['kilnCleared'] })),
    verdict: at('Give Faris the first production order.', 'ashglass-faris',
      'A basin lot leaves Nahla a spare glazed runner to redirect sap at the graft forks. Refacing the market stoves leaves her a hot collar that can hold a fork during its surge. I can send one kit with the next orchard crew.',
      go('basin', 'Line the brineback nursery basins', 'done', 'Nursery tiles are set aside. Nahla has work at the lower orchard.',
        { sets: ['kilnNursery', 'kilnResolved'], reward: 16 }),
      go('stoves', 'Reface the market stoves', 'done', 'The stove tiles are packed. Nahla has work at the lower orchard.',
        { sets: ['kilnMarket', 'kilnResolved'], reward: 19 })),
  },
};
