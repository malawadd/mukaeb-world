import { encodeFunctionData, erc20Abi, getAddress, type TransactionReceipt } from 'viem';
import { clerkShiftWage, type GuildPayAction } from '../../src/market/guildProtocol';
import { walletCall } from './bank-chain';
import { MarketError } from './book';
import { verifiedVault } from './guild-bid-chain';
import { guildJournal, ownedShop, requestOnce } from './guild-book';
import { guildChain, townUnits, vaultAbi } from './guild-chain';
import { guildReceipt, markGuildProof, saveWalletTicket, writeGuildSettlement } from './guild-operations';
import { checkNextShift, recordShift } from './guild-payroll';
import type { MarketStore } from './store';

type PayTicket = { shopId: string; fromBlock: string };
const key = (store: MarketStore, id: string) => `${store.marketId}:guild:payroll:${id}`;

export async function prepareSalary(store: MarketStore, owner: string, action: GuildPayAction, connect = guildChain) {
  const shop = store.read('testnet', (book) => ownedShop(guildJournal(book, 'testnet'), owner));
  const chain = await connect();
  const vault = await verifiedVault(chain, shop);
  const [agent, block] = await Promise.all([
    chain.publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'agent' }),
    chain.publicClient.getBlockNumber({ cacheTime: 0 }),
  ]);
  if (!shop.signer || agent !== getAddress(shop.signer) || agent === getAddress(owner)) throw new MarketError('Verify the registered clerk before paying salary.');
  const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [agent, townUnits(clerkShiftWage)] });
  return saveWalletTicket(store, owner, action, [walletCall(chain.market.tokens.wind, data, 'Pay the clerk 1 WIND for 24 hours')], undefined, (book) => {
    const guild = guildJournal(book, 'testnet');
    const current = ownedShop(guild, owner);
    if (current.packed) throw new MarketError('Reopen your packed stall before hiring the clerk.');
    if (current.id !== shop.id || current.signer !== shop.signer) throw new MarketError('Refresh this clerk’s salary terms.');
    checkNextShift(current, action, Date.now());
    requestOnce(guild, owner, action.id, action);
    (current.payroll ??= { totalPaid: 0, paused: false }).pending = action.id;
    store.savePayload(key(store, action.id), { shopId: current.id, fromBlock: block.toString() } satisfies PayTicket);
  });
}

export function completeSalary(store: MarketStore, owner: string, action: GuildPayAction, receipt: TransactionReceipt) {
  const proof = guildReceipt(receipt.transactionHash);
  const paid = receipt.status === 'success';
  return writeGuildSettlement(store, owner, action.id, { status: paid ? 'confirmed' : 'failed', hash: receipt.transactionHash,
    receipts: [proof], message: paid ? 'Salary confirmed for a 24-hour shift.' : 'The salary transfer reverted. You can reopen payroll to try again.' }, (book) => {
    const ticket = store.payload<PayTicket>(key(store, action.id));
    const shop = ownedShop(guildJournal(book, 'testnet'), owner);
    if (!ticket || ticket.shopId !== shop.id || shop.payroll?.pending !== action.id || receipt.blockNumber <= BigInt(ticket.fromBlock)) {
      throw new MarketError('Confirm a salary transfer made after opening the current shift ticket.');
    }
    markGuildProof(book, owner, action.id, receipt.transactionHash.toLowerCase() as typeof receipt.transactionHash, receipt.blockNumber);
    if (paid) recordShift(shop, action, Date.now(), proof);
    else delete shop.payroll.pending;
  });
}
