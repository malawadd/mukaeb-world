import { encodeFunctionData, erc20Abi, getAddress } from 'viem';
import type { GuildCommand } from '../../src/market/guildProtocol';
import { ProviderFailure } from '../integrations/provider';
import { tokenApproval, walletCall } from './bank-chain';
import { MarketError } from './book';
import { approveGuildMandate } from './guild-agent';
import { day, guildCoins, guildJournal, ownedShop } from './guild-book';
import { guildChain, tokenFor, townUnits, vaultAbi, vaultFunds, vaultPolicy } from './guild-chain';
import { guildReceipt, markGuildProof, saveWalletTicket, writeGuildSettlement } from './guild-operations';
import { syncGuildVault } from './guild-runtime';
import type { MarketStore } from './store';

type TreasuryAction = Extract<GuildCommand, { type: 'fund' | 'withdraw' | 'mandate' }>;
type Chain = Awaited<ReturnType<typeof guildChain>>;
type Receipt = Awaited<ReturnType<Chain['publicClient']['getTransactionReceipt']>>;

export class GuildTreasury {
  constructor(readonly store: MarketStore) {}

  async sync(owner: string, chain?: Chain) {
    const shop = this.store.change('testnet', (book) =>
      Object.values(guildJournal(book, 'testnet').shops).find((entry) => entry.owner === owner && entry.status === 'active'));
    if (!shop?.vault) return;
    const { publicClient, market } = chain ?? await guildChain();
    const { funds, block } = await vaultFunds(publicClient, shop.vault, market.tokens);
    this.store.change('testnet', (book) => syncGuildVault(book, owner, funds, block));
  }

  async prepare(owner: string, action: TreasuryAction) {
    const chain = await guildChain();
    const { market, publicClient } = chain;
    const address = getAddress(owner);
    const shop = this.store.change('testnet', (book) => ownedShop(guildJournal(book, 'testnet'), owner));
    const vault = shop.vault;
    if (!vault) throw new MarketError('This stall is awaiting a verified shop vault.');
    const [vaultOwner, active, agent] = await Promise.all([
      publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'owner' }),
      publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'active' }),
      publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'agent' }),
    ]);
    if (vaultOwner !== address || !active) throw new ProviderFailure('The wallet does not own an active Guild vault.', 'denied');
    if (action.type === 'mandate') {
      if (agent !== shop.signer) throw new MarketError('This vault no longer uses the registered clerk.');
      const deadline = BigInt(Math.floor((Date.now() + 7 * day) / 1_000));
      const policies = await Promise.all(guildCoins.map(async (coin) => {
        const token = tokenFor(market.tokens, coin);
        const spent = await publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'spent', args: [token] });
        return vaultPolicy(token, coin, spent + townUnits(action.mandate.budget[coin]), deadline, action.mandate.rules);
      }));
      const data = encodeFunctionData({ abi: vaultAbi, functionName: 'configureShop', args: [policies, action.mandate.paused] });
      return saveWalletTicket(this.store, owner, action, [walletCall(vault, data,
        action.mandate.paused ? 'Pause your shop clerk' : 'Approve the shop clerk’s mandate')]);
    }
    const token = tokenFor(market.tokens, action.coin);
    const amount = townUnits(action.amount);
    if (action.type === 'withdraw') {
      const available = await publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'availableBalance', args: [token] });
      if (available < amount) throw new MarketError('That amount is committed to bids or unavailable.');
    }
    const calls = [];
    if (action.type === 'fund') {
      const allowance = await publicClient.readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [address, vault] });
      if (allowance < amount) calls.push(tokenApproval(token, vault, amount, `Approve ${action.amount} ${action.coin}`));
    }
    calls.push(walletCall(vault, encodeFunctionData({ abi: vaultAbi, functionName: action.type, args: [token, amount] }),
      action.type === 'fund' ? `Fund with ${action.amount} ${action.coin}` : `Withdraw ${action.amount} ${action.coin}`));
    return saveWalletTicket(this.store, owner, action, calls);
  }

  async complete(owner: string, action: TreasuryAction, receipt: Receipt) {
    await this.sync(owner).catch(() => undefined);
    const proof = guildReceipt(receipt.transactionHash);
    return writeGuildSettlement(this.store, owner, action.id, {
      status: 'confirmed', hash: receipt.transactionHash, receipts: [proof],
      message: action.type === 'mandate' ? 'The wallet-approved mandate is active.' : 'The shop treasury transfer confirmed.',
    }, (book) => {
      markGuildProof(book, owner, action.id, receipt.transactionHash, receipt.blockNumber);
      if (action.type === 'mandate') approveGuildMandate(book, 'testnet', owner, action);
    });
  }
}
