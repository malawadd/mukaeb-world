import { useState } from 'react';
import { library, textures, thumbnailColumns, thumbnailRows, type Item, type Mode } from './catalog';
import styles from './workshop.module.css';

const categories = [...new Set(textures.map(({ category }) => category))];

export function Collection({ mode, item, onSelect }: { mode: Mode; item: Item; onSelect: (item: Item) => void }) {
  const [category, setCategory] = useState('All');
  const hands = mode === 'hands';
  const full = library[mode];
  const filtered = category === 'All' ? full : full.filter(entry => entry.category === category);
  const label = hands ? 'Hand gear' : 'Elements';
  function filter(value: string) {
    setCategory(value);
    if (value !== 'All' && item.category !== value) onSelect(full.find(entry => entry.category === value)!);
  }
  return (
    <aside className={styles.collection} aria-label={label}>
      <header>
        <h2>{label} <span>{filtered.length}</span></h2>
        {!hands && <select aria-label="Filter elements" value={category} onChange={e => filter(e.target.value)}>
          <option value="All">All types</option>
          {categories.map(name => <option key={name}>{name}</option>)}
        </select>}
      </header>
      <div className={styles.gallery} data-hands={hands}>
        {filtered.map(entry => {
          const index = full.indexOf(entry) + (hands ? textures.length : 0);
          const x = index % thumbnailColumns / (thumbnailColumns - 1);
          const y = Math.floor(index / thumbnailColumns) / Math.max(1, thumbnailRows - 1);
          return <button type="button" aria-pressed={entry === item} key={entry.id} onClick={() => onSelect(entry)}>
            <span className={styles.thumbnail} aria-hidden="true"
              style={{ backgroundSize: `${thumbnailColumns * 100}% ${thumbnailRows * 100}%`, backgroundPosition: `${x * 100}% ${y * 100}%` }} />
            <span>{entry.label}</span>
          </button>;
        })}
      </div>
    </aside>
  );
}
