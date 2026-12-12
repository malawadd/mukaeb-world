import type { MarketStation } from './protocol';
import { marketService, type MarketWorldStation } from './marketWorld';

type GuildIcon = 'guild' | 'register' | 'directory' | 'ledger' | 'movement' | 'gather';
export type HudIcon = 'back' | 'bag' | 'coin' | 'sun' | 'map' | 'target' | 'settings' | 'close' | 'arrow' | GuildIcon | MarketStation;

const strokes: Record<HudIcon, string> = {
  gather: 'M3 9h14v3a7 7 0 0 1-14 0z M17 10h2a3 3 0 0 1 0 6h-3 M2 21h17 M7 6c2-2-2-2 0-4 M12 6c2-2-2-2 0-4',
  movement: 'M3 4v16h18M6 15l4-5 4 2 6-7m-5 0h5v5',
  back: 'M15 5l-7 7 7 7M8 12h13',
  bag: 'M4 10h16l1 9H3l1-9Zm4 0V7a4 4 0 0 1 8 0v3m-6 4h4v3h-4z',
  coin: 'M12 2l9 5v10l-9 5-9-5V7l9-5Zm0 5v10m-4-5h8',
  sun: 'M12 4v2m0 12v2m8-8h-2M6 12H4m14-6-1.4 1.4M7.4 16.6 6 18m12 0-1.4-1.4M7.4 7.4 6 6m6 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z',
  map: 'm3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6Zm6-2v14m6-12v14',
  target: 'm12 2 8 10-8 10-8-10 8-10Zm0 6 3 4-3 4-3-4 3-4Z',
  settings: 'M5 4v16M12 4v16m7-16v16M3 8h4m3 7h4m3-7h4',
  close: 'm6 6 12 12M18 6 6 18',
  arrow: 'm7 14 5-5 5 5',
  glasswind: 'm5 5 7-3 7 3v7c0 4-3 7-7 9-4-2-7-5-7-9V5Zm4 5h6m-6 4h6',
  windscar: 'M5 5h14v14H5V5Zm0 7h14M9 5v7m6 0v7',
  bank: 'm3 8 9-5 9 5H3Zm2 12h14M7 11v6m5-6v6m5-6v6',
  stall: 'm4 5-2 6h20l-2-6H4Zm1 6v8m14-8v8M5 16h14m-9-11-1 6m5-6 1 6',
  rack: 'M3 5h12v10H3V5Zm12 6h4l2 3v3h-3m-9 0h6m-9 3a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  faucet: 'M13 9a5.5 5.5 0 1 0-11 0 5.5 5.5 0 0 0 11 0Zm9 6a5.5 5.5 0 1 0-11 0 5.5 5.5 0 0 0 11 0ZM5 9h5m-2.5-2v4m6.5 4h5m-2.5-2v4',
  guild: 'M3 20h18M5 20V9l4-4 3 3 3-3 4 4v11m-9 0v-4a2 2 0 1 1 4 0v4M5 11h14M2 9l3-3m17 3-3-3',
  register: 'M5 3h12v4m0 6v8H5V3Zm3 4h5m-5 4h3m-3 6 2-.3 1.7-1.7m1-1 6-6 2 2-6 6-3 1 1-3Z',
  directory: 'M4 4h14a2 2 0 0 1 2 2v14H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 0v16m3-11h6m-6 4h6m-6 4h4',
  ledger: 'M4 4h16v16H4V4Zm0 5h16M4 14h16M10 9v11m5-11v11',
};

export function marketStationIcon(station: MarketWorldStation): HudIcon {
  if (station === 'guild-registrar') return 'register';
  if (station === 'guild-directory') return 'directory';
  if (station === 'guild-ledger') return 'ledger';
  if (station === 'guild-board') return 'guild';
  if (station.startsWith('guild-pitch-')) return 'stall';
  return marketService(station) ?? 'stall';
}

export function MarketIcon({ name, className }: { name: HudIcon; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={strokes[name]} />
  </svg>;
}
