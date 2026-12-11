import type { CSSProperties } from 'react';
import type { KeeperProfile } from '../profiles/browserKeepers';
import { bosses, keeperPath, type Boss } from './catalog';
import styles from './gateways.module.css';
import portraits from './keepers.webp';

export const tint = (boss: Boss) => ({ '--glow': boss.color } as CSSProperties);

export function Medallion({ boss }: { boss: Boss }) {
  return <span className={styles.medallion} aria-hidden="true"
    style={{ ...tint(boss), backgroundImage: 'url(' + portraits + ')', backgroundPosition: bosses.indexOf(boss) * 100 / 6 + '% 50%' }} />;
}

export function Gateways({ book }: { book: KeeperProfile }) {
  return <aside className={styles.board} aria-label="The Seven Keepers">
    <a className={styles.banner} href="#/dungeons">
      <span>The Seven Keepers</span>
      <strong>Field guide &amp; gear <span aria-hidden="true">↗</span></strong>
    </a>
    <div className={styles.head}><h2>Dungeons</h2><h2>Boss arenas</h2></div>
    <nav aria-label="Dungeons and boss arenas">
      {bosses.map(boss => <div className={styles.row} key={boss.id} style={tint(boss)}>
        <a href={keeperPath(boss, 'dungeon')} aria-label={'Enter ' + boss.dungeon}>
          <Medallion boss={boss} />{boss.dungeon.replace(/^The /, '')}
          {book.explored.includes(boss.id) && <span aria-label="Cleared">✓</span>}
        </a>
        <a href={keeperPath(boss, 'arena')} aria-label={boss.name + ' boss arena'}>
          {boss.name}<span aria-hidden="true">{book.defeated.includes(boss.id) ? '✓' : '→'}</span>
        </a>
      </div>)}
    </nav>
    <footer><span>{book.defeated.length} / {bosses.length} gear sets</span>
      <a href="#/training/combos">Training grounds <span aria-hidden="true">→</span></a></footer>
  </aside>;
}
