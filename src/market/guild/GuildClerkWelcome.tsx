import type { CSSProperties } from 'react';
import { MarketIcon, marketStationIcon } from '../marketHudIcons';
import { guildDeskClerks } from './guildDeskClerks';
import type { GuildDesk } from './guildLayout';
import styles from './guildClerk.module.css';

const portraits = import.meta.glob<string>('../../../assets/market/guild/*.webp', {
  eager: true, import: 'default', query: '?url',
});

export function GuildClerkWelcome({ station }: { station: GuildDesk }) {
  const clerk = guildDeskClerks[station];
  const portrait = portraits[`../../../assets/market/guild/${clerk.portrait}.webp`];
  return <div className={styles.welcome} style={{ '--clerk-accent': clerk.accent } as CSSProperties}>
    <div className={styles.portrait} aria-hidden="true">
      {portrait ? <img data-guild-portrait={station} src={portrait} alt="" width={88} height={88} />
        : <MarketIcon name={marketStationIcon(station)} />}
    </div>
    <div>
      <strong className={styles.name}>{clerk.name}</strong>
      <p className={styles.line}>{clerk.welcome}</p>
    </div>
  </div>;
}
