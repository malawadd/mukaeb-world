import type { Address } from 'viem';
import type { MarketReadClient } from './bank-chain';
import { MarketError } from './book';
import type { GuildVaultAuthority } from './guild-book';
import { vaultAbi, vaultFunds } from './guild-chain';

function safeAmount(value: bigint) {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount) || amount < 0) throw new MarketError('The vault returned an invalid amount.');
  return amount;
}

export async function guildVaultSnapshot(client: MarketReadClient, vault: Address, tokens: { wind: Address; glass: Address }, minimumBlock?: bigint) {
  const { funds, block } = await vaultFunds(client, vault, tokens, minimumBlock);
  const call = { address: vault, abi: vaultAbi, blockNumber: block } as const;
  async function lane(token: Address) {
    const args = [token] as const;
    const [cash, remaining, [, deadline]] = await Promise.all([
      client.readContract({ ...call, functionName: 'availableBalance', args }),
      client.readContract({ ...call, functionName: 'availableAllowance', args }),
      client.readContract({ ...call, functionName: 'mandates', args }),
    ]);
    return { cash: safeAmount(cash), remaining: safeAmount(remaining), deadline: Number(deadline * 1_000n) };
  }
  const [wind, glass, paused] = await Promise.all([lane(tokens.wind), lane(tokens.glass), client.readContract({ ...call, functionName: 'paused' })]);
  const authority: GuildVaultAuthority = { block: block.toString(), paused, cash: { WIND: wind.cash, GLASS: glass.cash },
    remaining: { WIND: wind.remaining, GLASS: glass.remaining }, deadlines: { WIND: wind.deadline, GLASS: glass.deadline } };
  return { funds, block, authority };
}
