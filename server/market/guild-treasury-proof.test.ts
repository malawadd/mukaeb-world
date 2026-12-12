import { encodeAbiParameters, encodeEventTopics, encodeFunctionData, encodePacked, erc20Abi, parseAbi, parseAbiParameters, zeroHash,
  type Address, type Hex, type TransactionReceipt } from 'viem';
import { describe, expect, it, vi } from 'vitest';
import { tokenApproval, walletCall, type MarketReadClient } from './bank-chain';
import { newBook } from './book';
import { vaultAbi, vaultFunds } from './guild-chain';
import { markGuildProof } from './guild-operations';
import { guildTreasuryReceiptFrom } from './guild-treasury-proof';

const owner: Address = '0x0000000000000000000000000000000000000010';
const stranger: Address = '0x0000000000000000000000000000000000000011';
const vault: Address = '0x0000000000000000000000000000000000000012';
const token: Address = '0x0000000000000000000000000000000000000013';
const manager: Address = '0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3';
const hash: Hex = `0x${'aa'.repeat(32)}`;
const blockHash: Hex = `0x${'bb'.repeat(32)}`;
const amount = 1_000_000n;
const fund = walletCall(vault, encodeFunctionData({ abi: vaultAbi, functionName: 'fund', args: [token, amount] }), 'Fund 1 WIND');
const withdraw = walletCall(vault, encodeFunctionData({ abi: vaultAbi, functionName: 'withdraw', args: [token, amount] }), 'Withdraw 1 WIND');
const vaultEvents = parseAbi(['event Funded(address indexed token,uint256 amount)', 'event Withdrawn(address indexed token,uint256 amount)']);
const redeemAbi = parseAbi(['function redeemDelegations(bytes[] permissionContexts,bytes32[] modes,bytes[] executionCallDatas)']);
const delegationContext = parseAbiParameters('(address delegate,address delegator,bytes32 authority,(address enforcer,bytes terms,bytes args)[] caveats,uint256 salt,bytes signature)[]');
const packed = (call: typeof fund, value = 0n) => encodePacked(['address', 'uint256', 'bytes'], [call.to, value, call.data]);

function delegated(executions: Hex[] = [packed(fund)], approver = owner, permission?: Hex, mode: Hex = zeroHash) {
  const context = permission ?? encodeAbiParameters(delegationContext, [[{ delegate: owner, delegator: approver,
    authority: zeroHash, caveats: [], salt: 0n, signature: '0xdead' }]]);
  return encodeFunctionData({ abi: redeemAbi, functionName: 'redeemDelegations',
    args: [executions.map(() => context), executions.map(() => mode), executions] });
}

function chainTransaction(fields: Partial<{ from: Address; to: Address; input: Hex; value: bigint; blockHash: Hex | null }> = {}) {
  const mined = fields.blockHash === null ? null : 42n;
  return { hash, blockHash, blockNumber: mined, from: owner, to: vault, input: fund.data, value: 0n, ...fields };
}

function chainReceipt(action: 'fund' | 'withdraw' = 'fund') {
  const at = { blockHash, blockNumber: 42n, transactionHash: hash, status: 'success' as const };
  const data = encodeAbiParameters([{ type: 'uint256' }], [amount]);
  const [from, to] = action === 'fund' ? [owner, vault] : [vault, owner];
  const logs = [
    { address: token, topics: encodeEventTopics({ abi: erc20Abi, eventName: 'Transfer', args: { from, to } }), data },
    { address: vault, topics: encodeEventTopics({ abi: vaultEvents, eventName: action === 'fund' ? 'Funded' : 'Withdrawn', args: { token } }), data },
  ];
  return { ...at, logs } as unknown as TransactionReceipt;
}

function rpc(transaction: ReturnType<typeof chainTransaction>, receipt: TransactionReceipt | null = chainReceipt()) {
  return { getTransaction: vi.fn().mockResolvedValue(transaction), getTransactionReceipt: receipt
    ? vi.fn().mockResolvedValue(receipt) : vi.fn().mockRejectedValue(new Error('Transaction not mined yet')) } as unknown as MarketReadClient;
}

describe('Guild treasury receipts', () => {
  it('matches a direct or delegated salary payment to the exact currency, clerk and wage', async () => {
    const salary = walletCall(token, encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [vault, amount] }), 'Clerk wage');
    const direct = chainTransaction({ to: token, input: salary.data });
    const smart = chainTransaction({ to: manager, input: delegated([packed(salary)]) });
    const receipt = chainReceipt();
    for (const tx of [direct, smart]) {
      await expect(guildTreasuryReceiptFrom(rpc(tx, receipt), hash, owner, salary, 'hire-clerk')).resolves.toMatchObject({ receipt });
    }
    const transfer = receipt.logs[0];
    for (const log of [{ ...transfer, address: stranger }, { ...transfer, data: zeroHash },
      { ...transfer, topics: encodeEventTopics({ abi: erc20Abi, eventName: 'Transfer', args: { from: owner, to: stranger } }) }]) {
      const changed = { ...receipt, logs: [log] } as TransactionReceipt;
      await expect(guildTreasuryReceiptFrom(rpc(direct, changed), hash, owner, salary, 'hire-clerk')).rejects.toThrow(/exact salary/);
    }
  });
  it('still validates a direct vault action and a delegated MetaMask vault action', async () => {
    const direct = rpc(chainTransaction());
    const smart = rpc(chainTransaction({ to: manager, input: delegated() }));
    await expect(guildTreasuryReceiptFrom(direct, hash, owner, fund, 'fund')).resolves.toMatchObject({ receipt: { transactionHash: hash } });
    await expect(guildTreasuryReceiptFrom(smart, hash, owner, fund, 'fund')).resolves.toMatchObject({ receipt: { transactionHash: hash } });
    const taking = rpc(chainTransaction({ to: manager, input: delegated([packed(withdraw)]) }), chainReceipt('withdraw'));
    await expect(guildTreasuryReceiptFrom(taking, hash, owner, withdraw, 'withdraw')).resolves.toMatchObject({ receipt: { transactionHash: hash } });
  });

  it('rejects other wallets, targets, funds, root delegators, and approval hashes', async () => {
    const approval = tokenApproval(token, vault, amount, 'Approve WIND to your vault');
    const larger = walletCall(vault, encodeFunctionData({ abi: vaultAbi, functionName: 'fund', args: [token, amount * 10n] }), 'Fund 10 WIND');
    const invalid = [chainTransaction({ from: stranger }), chainTransaction({ to: stranger }), chainTransaction({ value: 1n }),
      chainTransaction({ to: token, input: approval.data }), chainTransaction({ to: manager, input: delegated([packed(fund)], stranger) }),
      chainTransaction({ to: manager, input: delegated([packed(larger)]) }), chainTransaction({ to: manager, input: delegated([packed(approval)]) }),
      chainTransaction({ to: manager, input: delegated([packed(fund, 1n)]) }),
      chainTransaction({ to: manager, input: delegated([packed(fund), packed(fund)]) }),
      chainTransaction({ to: manager, input: delegated([packed(fund)], owner, undefined, hash) }),
      chainTransaction({ to: manager, input: delegated([packed(approval)], owner, packed(fund)) })];
    for (const transaction of invalid) {
      await expect(guildTreasuryReceiptFrom(rpc(transaction), hash, owner, fund, 'fund')).rejects.toThrow('exact Guild treasury ticket');
    }
  });

  it('requires one vault event and one token transfer in the proper direction', async () => {
    const good = chainReceipt();
    const missingTransfer = { ...good, logs: good.logs.slice(1) };
    const spoofedVault = { ...good, logs: [good.logs[0], { ...good.logs[1], address: stranger }] };
    const doubleTransfer = { ...good, logs: [good.logs[0], ...good.logs] };
    await expect(guildTreasuryReceiptFrom(rpc(chainTransaction(), missingTransfer), hash, owner, fund, 'fund')).rejects.toThrow('currency receipt');
    await expect(guildTreasuryReceiptFrom(rpc(chainTransaction(), spoofedVault), hash, owner, fund, 'fund')).rejects.toThrow('vault receipt');
    await expect(guildTreasuryReceiptFrom(rpc(chainTransaction(), doubleTransfer), hash, owner, fund, 'fund')).rejects.toThrow('currency receipt');
    await expect(guildTreasuryReceiptFrom(rpc(chainTransaction(), chainReceipt('withdraw')), hash, owner, fund, 'fund')).rejects.toThrow('vault receipt');
  });

  it('verifies the exact wallet-controlled scope of a MetaMask wrapped mandate', async () => {
    const item = `0x${'25'.repeat(32)}` as Hex;
    const policy = { token, limit: 21n * amount, deadline: 1300n, items: [item], priceCaps: [2n * amount] };
    const input = encodeFunctionData({ abi: vaultAbi, functionName: 'configureShop', args: [[policy], false] });
    const call = walletCall(vault, input, 'Approve spending');
    const logs = [
      { address: vault, topics: encodeEventTopics({ abi: vaultAbi, eventName: 'MandateChanged', args: { token } }),
        data: encodeAbiParameters([{ type: 'uint128' }, { type: 'uint64' }, { type: 'uint64' }], [policy.limit, policy.deadline, 1n]) },
      { address: vault, topics: encodeEventTopics({ abi: vaultAbi, eventName: 'ItemLimitChanged', args: { token, item } }),
        data: encodeAbiParameters([{ type: 'uint96' }], policy.priceCaps as [bigint]) },
      { address: vault, topics: encodeEventTopics({ abi: vaultAbi, eventName: 'PauseChanged' }),
        data: encodeAbiParameters([{ type: 'bool' }], [false]) },
    ];
    const receipt = { ...chainReceipt(), logs } as unknown as TransactionReceipt;
    const transaction = chainTransaction({ to: manager, input: delegated([packed(call)]) });
    await expect(guildTreasuryReceiptFrom(rpc(transaction, receipt), hash, owner, call, 'mandate')).resolves.toMatchObject({ receipt: { status: 'success' } });
    const noItemRules = { ...receipt, logs: [receipt.logs[0], receipt.logs[2]] };
    await expect(guildTreasuryReceiptFrom(rpc(transaction, noItemRules), hash, owner, call, 'mandate')).rejects.toThrow('spending policy');
    const changedPrice = { ...receipt, logs: [receipt.logs[0], { ...receipt.logs[1], data: encodeAbiParameters([{ type: 'uint96' }], [3n * amount]) }, receipt.logs[2]] };
    await expect(guildTreasuryReceiptFrom(rpc(transaction, changedPrice), hash, owner, call, 'mandate')).rejects.toThrow('item and currency limits');
  });

  it('keeps pending and inconsistent RPC reads resumable and rejects reverted calls', async () => {
    const smart = chainTransaction({ blockHash: null, to: manager, input: delegated() });
    await expect(guildTreasuryReceiptFrom(rpc(smart, null), hash, owner, fund, 'fund')).resolves.toBeNull();
    await expect(guildTreasuryReceiptFrom(rpc(smart), hash, owner, fund, 'fund')).resolves.toBeNull();
    await expect(guildTreasuryReceiptFrom(rpc(chainTransaction(), { ...chainReceipt(), blockHash: hash }), hash, owner, fund, 'fund')).resolves.toBeNull();
    await expect(guildTreasuryReceiptFrom(rpc(chainTransaction(), { ...chainReceipt(), status: 'reverted' }), hash, owner, fund, 'fund')).rejects.toThrow('reverted');
  });

  it('retains receipt idempotency across wallet retries and rejects reuse for a new ticket', () => {
    const book = newBook();
    markGuildProof(book, owner, 'original', hash, 42n);
    expect(() => markGuildProof(book, owner, 'original', hash, 42n)).not.toThrow();
    expect(() => markGuildProof(book, owner, 'another', hash, 42n)).toThrow('already settled');
  });

  it('reads both shop balances from at least the confirmation block', async () => {
    const getBlockNumber = vi.fn().mockResolvedValue(41n);
    const readContract = vi.fn().mockResolvedValueOnce(11_000_000n).mockResolvedValueOnce(0n);
    const client = { getBlockNumber, readContract } as unknown as MarketReadClient;
    await expect(vaultFunds(client, vault, { wind: token, glass: stranger }, 42n)).resolves.toEqual({
      funds: { WIND: 11_000_000n, GLASS: 0n }, block: 42n,
    });
    expect(readContract.mock.calls.map(([call]) => call.blockNumber)).toEqual([42n, 42n]);
  });
});
