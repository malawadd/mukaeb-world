import styles from './preview.module.css';

export function AnimationTabs({ active }: { active: 'mukaeb' | 'creatures' | 'vfx' | 'combat' }) {
  return (
    <nav className={styles.animationTabs} aria-label="Animation library">
      <a href="#/animations" aria-current={active === 'mukaeb' ? 'page' : undefined}>Mukaeb</a>
      <a href="#/animations/creatures" aria-current={active === 'creatures' ? 'page' : undefined}>Creatures</a>
      <a href="#/animations/vfx" aria-current={active === 'vfx' ? 'page' : undefined}>VFX</a>
      {import.meta.env.DEV && <a href="#/animations/combat" aria-current={active === 'combat' ? 'page' : undefined}>Combat Motion</a>}
    </nav>
  );
}
