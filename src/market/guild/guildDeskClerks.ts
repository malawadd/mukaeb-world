import type { GuildDesk, GuildStation } from './guildLayout';

export const guildDeskClerks = {
  'guild-registrar': {
    name: 'Ilyan the Registrar', portrait: 'registrar', accent: '#e3bb7e',
    welcome: 'Choose a pitch in the court. I’ll put your shop and clerk on the register.',
  },
  'guild-directory': {
    name: 'Saff the Wayfinder', portrait: 'directory', accent: '#9bd5bd',
    welcome: 'Find a shop by name. Mark its pitch and I’ll set your walking route.',
  },
  'guild-board': {
    name: 'Tavi the Crier', portrait: 'crier', accent: '#e1a287',
    welcome: 'Buying cargo? Check the listings. Carrying goods? See who’s set aside coin for them.',
  },
  'guild-ledger': {
    name: 'Nima the Comptroller', portrait: 'comptroller', accent: '#b8cae3',
    welcome: 'Pick WIND or GLASS. I’ll show you what changed hands over the past day and week.',
  },
} satisfies Record<GuildDesk, { name: string; portrait: string; accent: string; welcome: string }>;

export function isGuildDesk(station: GuildStation): station is GuildDesk {
  return Object.hasOwn(guildDeskClerks, station);
}
