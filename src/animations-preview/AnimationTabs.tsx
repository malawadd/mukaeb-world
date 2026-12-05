import styles from './preview.module.css';

export function AnimationTabs({ active }: { active: 'mukaeb' | 'creatures' }) {
  return (
    <nav className={styles.animationTabs} aria-label="Animation library">
      <a href="#/animations" aria-current={active === 'mukaeb' ? 'page' : undefined}>Mukaeb</a>
      <a href="#/animations/creatures" aria-current={active === 'creatures' ? 'page' : undefined}>Creatures</a>
    </nav>
  );
}
