import { advance as go, chapter as at, type QuestDefinition } from './questTypes';

export const orchardPortal = { x: 49.7, z: 26.35 };

export const orchard: QuestDefinition = {
  id: 'orchard-below', title: 'The Orchard Below', entry: 'brief', requires: ['kilnResolved'],
  summary: 'Trace the salt to the orchard’s blocked intake and bring living stock home to Nahla.',
  nodes: {
    brief: at('Meet Nahla at the green cutting shelter in the lower orchard. The open aisle south of her shelter is clear for landing.', 'roots-nahla',
      'The new kiln seals held. Now salt is creeping up the leaf tips and the old tow drum is knocking under the graft rows. Bashir works the lines and Luma knows the motherstock. Take the lane east to the split stone collar. They’ll meet you below.',
      go('join', 'Take the orchard salvage order', 'expedition', 'Follow the green paving band to the split stone collar east of Nahla.',
        { sets: ['orchardAccepted'] })),
    expedition: at('Open the lower intake and bring Nahla a tray of viable rootstock.', 'roots-nahla',
      'Bashir can hold a winch while you work the other end. Bring Luma a branch with live sap before you go after the drum. We can use any tray that makes it through.',
      go('report', 'Set the recovered tray on Nahla’s bench', 'verdict', 'Clear water runs under the orchard again.', { needs: ['orchardCleared'] })),
    verdict: at('Choose the first recipient of Nahla’s recovered stock.', 'roots-nahla',
      'The growers can plant this lot before the next dry spell. Or we keep it here as motherstock and take a second round of cuttings when the roots settle.',
      go('growers', 'Deliver starter trays to the growers', 'done', 'Starter trays are waiting. Hadi has a freight order at the market.',
        { sets: ['orchardGrowers', 'orchardResolved'], reward: 21 }),
      go('reserve', 'Replant the motherstock reserve', 'done', 'The reserve beds are planted. Hadi has a freight order at the market.',
        { sets: ['orchardReserve', 'orchardResolved'], reward: 18 })),
  },
};
