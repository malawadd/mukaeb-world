import styles from './preview.module.css';

export function AnimationTabs({ active }: { active: 'mukaeb' | 'creatures' | 'vfx' | 'combat' | 'combos' | 'textures' | 'hands' }) {
  const base = location.hash.startsWith('#/training') ? '#/training' : '#/animations';
  const tabs = { mukaeb: 'Mukaeb', creatures: 'Creatures', vfx: 'VFX', textures: 'Textures', hands: 'Hand Gear', combat: 'Combat Motion', combos: 'Combos' };
  return (
    <nav className={styles.animationTabs} aria-label="Animation library">
      {Object.entries(tabs).map(([id, label]) => <a key={id} href={id === 'mukaeb' ? base : base + '/' + id}
        aria-current={active === id ? 'page' : undefined}>{label}</a>)}
      {base === '#/training' && <a href="#/dungeons">Keepers</a>}
    </nav>
  );
}
