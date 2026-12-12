import { clerkShiftWage } from '../guildProtocol';
import { useExpiry } from '../marketControls';
import { MarketIcon } from '../marketHudIcons';
import { Coin, Receipt } from './guildUi';
import type { GuildWorkspaceProps } from './guildWorkspace';
import common from './guild.module.css';
import styles from './guildWorkspace.module.css';

const shiftTime = (at: number) => new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function GuildPayroll({ shop, busy, canTrade, act, mode }: GuildWorkspaceProps) {
  const { payroll } = shop;
  const slip = payroll?.last;
  const paid = useExpiry(slip?.endsAt) > 0;
  const period = slip?.period ?? 0;
  return <section className={styles.workspaceCard} aria-label="Clerk payroll">
    <header><MarketIcon name="coin" /><h3>Clerk payroll</h3></header>
    <div className={common.row}><Coin amount={clerkShiftWage} coin="WIND" /><span>per 24-hour shift</span></div>
    {!paid && <p className={common.note}>Paid from your {mode === 'fixture' ? 'Practice purse' : 'Sepolia wallet'}. No automatic renewal.</p>}
    {slip && <div>
      <strong>{paid ? payroll?.paused ? 'Shift paused' : 'On duty' : 'Shift ended'}</strong>
      <p className={common.note}>{paid ? 'Until' : 'Ended'} {shiftTime(slip.endsAt)} · {payroll?.totalPaid} WIND earned</p>
      {slip.receipt && <Receipt receipt={slip.receipt}>Salary receipt</Receipt>}
    </div>}
    {paid ? <>
      <button type="button" className={common.small} disabled={busy || !canTrade} onClick={() => void act({
        type: payroll?.paused ? 'resume-shift' : 'pause-shift', period, id: crypto.randomUUID(),
      })}>{payroll?.paused ? 'Resume shift' : 'Pause shift'}</button>
      <small className={common.note}>Pausing stops new clerk work. Paid time continues.</small>
    </> : <button type="button" className={common.primary} disabled={busy || !canTrade}
      onClick={() => void act({ type: 'hire-clerk', id: payroll?.pending ?? crypto.randomUUID(), period: period + 1 })}>
      {payroll?.pending ? 'Reopen salary payment' : 'Hire clerk · 1 WIND'}
    </button>}
  </section>;
}
