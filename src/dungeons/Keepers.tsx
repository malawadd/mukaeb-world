import { lazy, useEffect, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { GraphicsQuality } from '../graphics/GraphicsQuality';
import type { KeeperProfile } from '../profiles/browserKeepers';
import { hands } from '../workshop/catalog';
import { bosses, keeperPath, type Boss, type GearId, type keeperRoute } from './catalog';
import { Medallion, tint } from './Gateways';
import { Spotlight } from './Spotlight';
import styles from './keepers.module.css';

const Game = lazy(() => import('./game/Game'));
const gear = (id: GearId) => hands.find(item => item.id === id)!;
type Props = {
  route: NonNullable<ReturnType<typeof keeperRoute>>;
  appearance: MukaebAppearance;
  profile: KeeperProfile;
};

function Loadout({ profile }: { profile: KeeperProfile }) {
  return <label className={styles.loadout}>Equipped hands
    <select value={profile.equipped} onChange={e => profile.equip(e.target.value as GearId)}>
      {['bare' as const, ...profile.defeated].map(id => <option value={id} key={id}>{gear(id).label}</option>)}
    </select>
  </label>;
}

function Journeys({ boss, victory, again }: { boss: Boss; victory: boolean; again: () => void }) {
  const next = bosses[(bosses.indexOf(boss) + 1) % bosses.length];
  return <div className={styles.entries}>
    {victory ? <a href={keeperPath(next)}>{next.dungeon} →</a>
      : <a href={keeperPath(boss, 'dungeon')}>Enter dungeon <span aria-hidden="true">→</span></a>}
    <a href={keeperPath(boss, 'arena')} onClick={() => {
      if (victory && location.hash === keeperPath(boss, 'arena')) again();
    }}>{victory ? 'Fight again' : 'Boss arena'}</a>
  </div>;
}

export default function Keepers({ route, appearance, profile }: Props) {
  const { boss, mode } = route;
  const [won, setWon] = useState(false);
  const [hadDrop, setHadDrop] = useState(() => profile.defeated.includes(boss.id));
  const [reward, setReward] = useState(false);
  const [loadout, setLoadout] = useState(profile.equipped);
  const title = useRef<HTMLHeadingElement>(null);
  const claimed = useRef(false);
  const active = mode !== 'guide' && !won;
  const item = gear(boss.id);
  const preview = mode === 'preview' || mode === 'trial';
  useEffect(() => {
    if (!active) title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [active]);

  if (active) return <Game boss={boss} gear={loadout} arena={mode === 'arena' || mode === 'preview'}
    preview={preview} appearance={appearance}
    onExit={() => { location.hash = keeperPath(boss); }} onWin={() => {
      if (claimed.current) return;
      claimed.current = true;
      if (preview) {
        location.hash = keeperPath(boss);
        return;
      }
      profile.win(boss.id, mode === 'dungeon');
      setReward(true);
      setWon(true);
    }} />;

  const owned = profile.defeated.includes(boss.id);
  return <main className={styles.page} style={tint(boss)}>
    <div className={styles.content}>
      <header className={styles.header}>
        <a href="#/">← Title menu</a>
        <a href="#/training/combos">Training grounds</a>
        <GraphicsQuality basic />
      </header>
      <div className={styles.intro}>
        <div><span className={styles.eyebrow}>Windscar Basin</span>
          <h1 tabIndex={-1} ref={title}>{won ? boss.name + ' defeated' : 'The Seven Keepers'}</h1></div>
        <Loadout profile={profile} />
      </div>
      <nav aria-label="Keeper field guide" className={styles.roster}>
        {bosses.map(entry => <a key={entry.id} href={keeperPath(entry)} aria-current={entry === boss && !won ? 'page' : undefined}
          style={tint(entry)}>
          <Medallion boss={entry} />{entry.name}{profile.defeated.includes(entry.id) && <small aria-label="Defeated">✓</small>}
        </a>)}
      </nav>
      <section className={styles.feature} aria-label={boss.name}>
        <div className={styles.scene}>
          <div className={styles.switch}>
            <button type="button" aria-pressed={!reward} onClick={() => setReward(false)}>Keeper</button>
            <button type="button" aria-pressed={reward} onClick={() => setReward(true)}>Gear special</button>
          </div>
          <Spotlight boss={boss} appearance={appearance} reward={reward} />
          <div className={styles.legend}>
            <span className={styles.eyebrow}>{reward ? item.special : boss.title}</span>
            <h2>{reward ? item.label : boss.name}</h2>
          </div>
        </div>
        <div className={styles.story}>
          <span className={styles.eyebrow}>{won ? hadDrop ? 'Keeper rematch' : 'New gear equipped' : boss.biome}</span>
          <h2>{won ? item.label : boss.dungeon}</h2>
          {won ? <p role="status">{hadDrop ? 'You already own this gear. Your current hands are still equipped.' :
            'You inherited ' + boss.name + '’s power. Try it in another dungeon or take it to Windscar Basin.'}</p>
            : <p>{boss.lore}</p>}
          {!won && <div className={styles.detail}><h3>Through the dungeon</h3><p>{boss.challenge}</p></div>}
          <div className={styles.detail}><h3>{boss.name}’s pattern</h3><p>{boss.pattern}</p></div>
          <div className={styles.reward}>
            <h3>{item.label} <span>{owned ? 'Collected' : 'Victory drop'}</span></h3>
            <p>{boss.reward}</p>
            {owned && profile.equipped !== boss.id && <button type="button" onClick={() => profile.equip(boss.id)}>Equip {item.label}</button>}
          </div>
          <Journeys boss={boss} victory={won} again={() => {
            setLoadout(profile.equipped);
            setHadDrop(true);
            claimed.current = false;
            setWon(false);
          }} />
          {!won && <div className={styles.practice}>
            <a href={keeperPath(boss, 'preview')}>Fight preview</a>
            <a href={keeperPath(boss, 'trial')}>Trial preview</a>
          </div>}
        </div>
      </section>
      <footer><span>{profile.explored.length} / 7 dungeons cleared · {profile.defeated.length} / 7 gear sets</span>
        <span>{profile.warning ?? 'Collection saved in this browser'}</span></footer>
    </div>
  </main>;
}
