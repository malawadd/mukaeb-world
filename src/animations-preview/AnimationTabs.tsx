import styles from './preview.module.css';

export function AnimationTabs({ active }: { active: 'mukaeb' | 'creatures' | 'vfx' | 'combat' | 'combos' | 'textures' | 'hands' }) {
  return (
    <nav className={styles.animationTabs} aria-label="Animation library">
      <a href="#/animations" aria-current={active === 'mukaeb' ? 'page' : undefined}>Mukaeb</a>
      <a href="#/animations/creatures" aria-current={active === 'creatures' ? 'page' : undefined}>Creatures</a>
      <a href="#/animations/vfx" aria-current={active === 'vfx' ? 'page' : undefined}>VFX</a>
      {import.meta.env.DEV && <a href="#/animations/textures" aria-current={active === 'textures' ? 'page' : undefined}>Textures</a>}
      {import.meta.env.DEV && <a href="#/animations/hands" aria-current={active === 'hands' ? 'page' : undefined}>Hand Gear</a>}
      {import.meta.env.DEV && <a href="#/animations/combat" aria-current={active === 'combat' ? 'page' : undefined}>Combat Motion</a>}
      {import.meta.env.DEV && <a href="#/animations/combos" aria-current={active === 'combos' ? 'page' : undefined}>Combos</a>}
    </nav>
  );
}
