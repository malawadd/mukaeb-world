import { useRef } from 'react';
import type { RoamControls } from './input';
import { SPELLS } from './sim/spells/catalog';
import type { SpellId } from './sim/spells/types';
import type { RoamSnapshot } from './sim/types';
import styles from './spellPalette.module.css';

const iconFiles = import.meta.glob<string>('../../assets/windscar/fieldwork/spells/*.png', {
  eager: true, query: '?url', import: 'default',
});
const spellIcon = (id: SpellId) => iconFiles['../../assets/windscar/fieldwork/spells/' + id + '.png'];
const hint: Record<SpellId, string> = {
  'ember-bolt': 'Straight fire bolt',
  'frost-shard': 'Slows a target',
  'clay-orb': 'Lobs over low cover',
  'ridge-lightning': 'Charged strike',
  'fault-ring': 'Ground-level burst',
  'sunthread-beam': 'Short beam',
};

export function SpellPalette({ snapshot, controls }: { snapshot: RoamSnapshot; controls: RoamControls }) {
  const picker = useRef<HTMLDetailsElement>(null);
  const magic = snapshot.magic;
  const selected = SPELLS.find(({ id }) => id === magic.selected) ?? SPELLS[0];
  const available = magic.focus >= selected.cost && !magic.cast && snapshot.player.swingTick === null;

  return (
    <div className={styles.row} aria-label="Spell controls">
      <details ref={picker} className={styles.picker}>
        <summary aria-label={'Choose spell, ' + selected.label + ' selected'} title={selected.label}>
          <img src={spellIcon(selected.id)} alt="" />
          <span>Focus {magic.focus}/8</span>
        </summary>
        <div className={styles.tray} role="group" aria-label="Choose battle magic">
          {SPELLS.map(({ id, label, cost }, index) => (
            <button type="button" key={id} aria-pressed={id === selected.id}
              onClick={() => {
                controls.selectSpell(id);
                if (picker.current) picker.current.open = false;
                picker.current?.querySelector('summary')?.focus({ preventScroll: true });
              }}>
              <img src={spellIcon(id)} alt="" loading="lazy" />
              <span><strong>{label}</strong><small>{hint[id]} · {cost} Focus</small></span>
              <kbd>{index + 1}</kbd>
            </button>
          ))}
        </div>
      </details>
      <button type="button" className={styles.cast} disabled={!available} aria-label={'Cast ' + selected.label}
        onClick={() => controls.tap('cast')}>Cast <kbd aria-hidden="true">K</kbd></button>
    </div>
  );
}
