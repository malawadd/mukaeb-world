import { useState } from 'react';
import { defaultGuildAppearance, guildDecor, guildOutfits, type GuildAppearance } from '../guildPitches';
import type { GuildWorkspaceProps } from './guildWorkspace';
import { FittingPreview } from './FittingPreview';
import common from './guild.module.css';
import styles from './guildFittings.module.css';

const names = { woven: 'Woven kilim', pottery: 'Glazed pottery', lanterns: 'Brass lanterns',
  apron: 'Factor’s apron', weaver: 'Weaver’s sash', porter: 'Porter’s pack' };

export function GuildFittings({ shop, act, busy, canTrade }: GuildWorkspaceProps) {
  const current = shop.appearance ?? defaultGuildAppearance;
  const [look, setLook] = useState(current);
  const [close, setClose] = useState(false);
  const changed = look.decor !== current.decor || look.outfit !== current.outfit;
  function swatches<K extends keyof GuildAppearance>(slot: K, title: string, options: readonly GuildAppearance[K][]) {
    return <fieldset className={styles.swatches}><legend>{title}</legend>
      {options.map((choice) => <button type="button" key={choice} aria-pressed={look[slot] === choice}
        onClick={() => { setLook({ ...look, [slot]: choice }); setClose(slot === 'outfit'); }}>
        <i aria-hidden="true" data-material={choice} />
        <span>{names[choice]}</span>
      </button>)}
    </fieldset>;
  }
  return <div className={styles.room}>
    <div className={styles.studio}>
      <div className={styles.lens}>
        <button type="button" aria-pressed={!close} onClick={() => setClose(false)}>Full stall</button>
        <button type="button" aria-pressed={close} onClick={() => setClose(true)}>Outfit</button>
      </div>
      <FittingPreview look={look} pitch={shop.pitch ?? 1} close={close} />
    </div>
    <div className={styles.choices}>
      {swatches('decor', 'Stall fittings', guildDecor)}
      {swatches('outfit', 'Clerk wardrobe', guildOutfits)}
      <button className={common.primary} type="button" disabled={!changed || busy || !canTrade}
        onClick={() => void act({ type: 'appearance', id: crypto.randomUUID(), ...look })}>Apply to stall and clerk</button>
    </div>
  </div>;
}
