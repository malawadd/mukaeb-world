export const childhoodDialogue = {
  mom: 'That little lantern has been with us since you were born. Will you help Dad light it at the gate?',
  dad: 'There it is. Come home when you see that light.',
};

export type ChildhoodSpeaker = keyof typeof childhoodDialogue;
export type ChildhoodConversation = { speaker: ChildhoodSpeaker; seconds: number };
