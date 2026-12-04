import { encodeFunctionData, parseAbi, zeroAddress } from 'viem';
import type { OperationResult } from '../../../../src/integrations/contracts';
import { ProviderFailure, type ProviderContext } from '../../provider';
import { sepoliaContext, sepoliaTransaction } from '../../signing/sepolia';
import { bootstrapSteps, registerParent } from './bootstrap';
import { displayEndpoint, resolverName, sealName, seals, type Seal } from './records';

const resolverAbi = parseAbi([
  'function multicall(bytes[] data) returns (bytes[] results)',
  'function setAddress(bytes name, uint256 coinType, bytes addressBytes)',
  'function setText(bytes name, string key, string value)',
]);

export async function provisionSeals(parent: string, context: ProviderContext): Promise<OperationResult> {
  const signer = await sepoliaContext();
  const resolver = process.env.ENS_LAB_REGISTER_PARENT === '1' ? await registerParent(parent, signer, context)
    : await signer.publicClient.getEnsResolver({ name: parent });
  if (!resolver || resolver === zeroAddress) throw new ProviderFailure('The ENS parent needs a writable ENSv2 Permissioned Resolver.');

  const names = (Object.keys(seals) as Seal[]).map((seal) => ({ seal, name: sealName(parent, seal) }));
  async function installed(blockNumber?: bigint) {
    const results = await Promise.all(names.map(async ({ seal, name }) => {
      const expectedEndpoint = displayEndpoint(process.env[`ENS_${seal.toUpperCase()}_ENDPOINT`] ?? null);
      const [address, record, endpoint] = await Promise.all([
        signer.publicClient.getEnsAddress({ name, blockNumber }),
        signer.publicClient.getEnsText({ name, key: 'agent-context', blockNumber }),
        expectedEndpoint ? signer.publicClient.getEnsText({ name, key: 'agent-endpoint[web]', blockNumber }) : null,
      ]);
      return address?.toLowerCase() === signer.account.address.toLowerCase()
        && record === JSON.stringify({ version: 1, capability: seals[seal].capability }) && endpoint === expectedEndpoint;
    }));
    return results.every(Boolean);
  }

  const result = { status: 'confirmed', message: 'Both contact seals now resolve from the ENSv2 parent.',
    data: { parent, storm: names[0].name, supply: names[1].name } } as const;
  if (!context.stepState('ens-provision') && await installed()) {
    return { ...result, receipts: [{ kind: 'read', reference: parent, url: `https://sepolia.app.ens.domains/${encodeURIComponent(parent)}` }] };
  }
  const calls = names.flatMap(({ seal, name }) => {
    const packet = resolverName(name);
    const profile = JSON.stringify({ version: 1, capability: seals[seal].capability });
    const endpoint = displayEndpoint(process.env[`ENS_${seal.toUpperCase()}_ENDPOINT`] ?? null);
    return [
      encodeFunctionData({ abi: resolverAbi, functionName: 'setAddress', args: [packet, 60n, signer.account.address] }),
      encodeFunctionData({ abi: resolverAbi, functionName: 'setText', args: [packet, 'agent-context', profile] }),
      ...(endpoint ? [encodeFunctionData({ abi: resolverAbi, functionName: 'setText', args: [packet, 'agent-endpoint[web]', endpoint] })] : []),
    ];
  });

  const { receipt, evidence } = await sepoliaTransaction(context, signer, 'ens-provision', {
    to: resolver, data: encodeFunctionData({ abi: resolverAbi, functionName: 'multicall', args: [calls] }),
  });
  if (!await installed(receipt.blockNumber)) {
    throw new ProviderFailure('The transaction confirmed, but the subnames did not resolve through the parent.', 'failed');
  }
  const setup = bootstrapSteps.map((key) => context.stepState(key)?.receipt).filter((entry) => entry !== undefined);
  return { ...result, receipts: [...setup, evidence] };
}
