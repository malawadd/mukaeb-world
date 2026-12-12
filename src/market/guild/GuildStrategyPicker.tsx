import { guildCatalog, guildStrategies, type GuildClerkGoal, type GuildOwnedShop, type GuildStrategy } from '../guildProtocol';
import { Coin, townCoins } from './guildUi';
import common from './guild.module.css';
import styles from './guildStrategies.module.css';

type Props = {
  shop: GuildOwnedShop;
  selected?: GuildStrategy;
  busy: boolean;
  ask: (message: string) => Promise<void>;
  openTreasury: () => void;
};
const options = Object.keys(guildStrategies) as GuildStrategy[];

export function GuildStrategyPicker({ shop, selected, busy, ask, openTreasury }: Props) {
  const canSpend = shop.authority?.available;
  const cash = townCoins.some((coin) => shop.available[coin] > 0 && shop.authority?.remaining[coin] > 0);
  return <>
    <div role="group" aria-label="Choose a clerk strategy" className={styles.choices}>
      {options.map((id) => <button type="button" key={id} data-strategy={id}
        aria-pressed={selected === id} disabled={busy} onClick={() => void ask(guildStrategies[id].label)}>
        <i aria-hidden="true" />
        <span>{guildStrategies[id].label}</span>
      </button>)}
    </div>
    {(!canSpend || !cash) && <button type="button" className={styles.funding} onClick={openTreasury}>
      {canSpend ? 'Check vault funds and allowance' : 'Set trading limits'} <span aria-hidden="true">→</span>
    </button>}
  </>;
}

export function StrategyBrief({ goal }: { goal: Extract<GuildClerkGoal, { kind: 'strategy' }> }) {
  const draft = goal.status === 'draft';
  return <>
    <p className={styles.summary}>{goal.summary}</p>
    {draft && goal.preview && <div className={styles.preview}><small>Market now</small>{goal.preview}</div>}
    <div className={common.row}>
      <span>Spend up to</span>
      {townCoins.filter((coin) => goal.scope.some((entry) => entry.coin === coin))
        .map((coin) => <Coin key={coin} coin={coin} amount={goal.budget[coin]} />)}
    </div>
    {draft && <span className={styles.limit}>Up to {goal.quantity} orders over 24 hours, while on duty.</span>}
    <details className={styles.rules}>
      <summary>Approved goods and price caps</summary>
      {goal.scope.map(({ item, coin, maxUnitPrice }) => <div key={item + coin}>
        <span>{guildCatalog[item].name}</span><Coin coin={coin} amount={maxUnitPrice} />
      </div>)}
    </details>
  </>;
}
