import { encodeFunctionData, parseAbi, zeroAddress, type Address, type Hex } from 'viem';
import { normalize } from 'viem/ens';
import { ProviderFailure, type ProviderContext } from '../integrations/provider';
import { resolverName } from '../integrations/providers/ens/records';
import { sepoliaContext, sepoliaTransaction } from '../integrations/signing/sepolia';
import { guildReceipt } from './guild-operations';
import { onchainId } from './guild-chain';

const resolverAbi = parseAbi([
  'function multicall(bytes[] data) returns (bytes[] results)',
  'function setAddress(bytes name, uint256 coinType, bytes addressBytes)',
  'function setText(bytes name, string key, string value)',
]);

export async function publishGuildNames(context: ProviderContext, input: {
  parent: string; id: string; slug: string; vault: Address; signer: Address; paymentKind?: 'shop-vault' | 'merchant-wallet';
}, send = sepoliaTransaction) {
  const author = await sepoliaContext(process.env.MARKET_GUILD_ENS_KEY ? 'MARKET_GUILD_ENS_KEY' : 'WALLET_SECRET');
  const { publicClient } = author;
  const ens = normalize(`${input.slug}.market.${input.parent}`);
  const clerkEns = normalize(`clerk.${ens}`);
  const records = [
    { name: ens, address: input.vault, key: 'com.mukaeb.shop',
      value: JSON.stringify({ version: 1, kind: input.paymentKind ?? 'shop-vault', id: input.id, clerk: clerkEns }) },
    { name: clerkEns, address: input.signer, key: 'com.mukaeb.agent',
      value: JSON.stringify({ version: 1, kind: 'shop-clerk', shop: ens, id: input.id }) },
  ];
  async function verified(blockNumber?: bigint) {
    const results = await Promise.all(records.map(async (record) => {
      const [addr, value] = await Promise.all([
        publicClient.getEnsAddress({ name: record.name, blockNumber }),
        publicClient.getEnsText({ name: record.name, key: record.key, blockNumber }),
      ]);
      return addr?.toLowerCase() === record.address.toLowerCase() && value === record.value;
    }));
    return results.every(Boolean);
  }
  const prior = context.stepState('ens:publish:hash')?.receipt?.reference as Hex | undefined;
  let receipt = prior ? guildReceipt(prior) : undefined;
  if (context.stepState('ens:publish')?.inflight || !await verified()) {
    const resolver = await publicClient.getEnsResolver({ name: input.parent });
    if (!resolver || resolver === zeroAddress) throw new ProviderFailure('The Guild ENS parent needs a writable ENSv2 resolver.');
    const calls = records.flatMap(({ name, key, value, address }) => [
      encodeFunctionData({ abi: resolverAbi, functionName: 'setAddress', args: [resolverName(name), 60n, address] }),
      encodeFunctionData({ abi: resolverAbi, functionName: 'setText', args: [resolverName(name), key, value] }),
    ]);
    const submitted = await send(context, author, 'ens:publish', {
      to: resolver, data: encodeFunctionData({ abi: resolverAbi, functionName: 'multicall', args: [calls] }),
      maximumGas: 6_000_000n,
    });
    if (!await verified(submitted.receipt.blockNumber)) throw new ProviderFailure('Both ENS identities must resolve before the license can close.');
    receipt = guildReceipt(submitted.receipt.transactionHash);
  }
  const proof = onchainId(JSON.stringify(records));
  return { proof, ens, clerkEns, receipt };
}
