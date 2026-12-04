import type { OperationResult } from '../../../../src/integrations/contracts';
import { ProviderFailure, type Provider } from '../../provider';
import { sepoliaReadContext } from '../../signing/sepolia';
import { displayEndpoint, parentName, resolveCapability, sealName, seals, type Seal } from './records';
import { provisionSeals } from './provision';

async function resolve(parent: string, seal: Seal): Promise<OperationResult> {
  const name = sealName(parent, seal);
  const { publicClient } = await sepoliaReadContext();
  const [address, agentContext, endpoint] = await Promise.all([
    publicClient.getEnsAddress({ name }),
    publicClient.getEnsText({ name, key: 'agent-context' }),
    publicClient.getEnsText({ name, key: 'agent-endpoint[web]' }),
  ]);
  const capability = resolveCapability(agentContext);
  const match = Boolean(address && capability === seals.storm.capability);
  const message = match ? 'The storm mapper is listed. The cartographer shares the route note.' : capability
    ? 'This contact serves a different purpose. Try the other seal.'
    : 'This seal has no compatible agent record. Check the lab names or try the other seal.';
  return { status: 'ready', message,
    data: { name, address, capability, endpoint: displayEndpoint(endpoint), matched: match },
    receipts: [{ kind: 'read', reference: name, url: `https://sepolia.app.ens.domains/${encodeURIComponent(name)}` }] };
}

export const ensProvider: Provider = {
  status() {
    if (!parentName()) return { network: 'Ethereum Sepolia', testnet: false, reason: 'Configure ENS_LAB_PARENT with an ENSv2 Sepolia parent name.' };
    return { network: 'Ethereum Sepolia', testnet: true };
  },
  async run(request, context) {
    if (request.station !== 'ens') throw new ProviderFailure('This station does not belong to ENS.', 'failed');
    const parent = parentName();
    if (!parent) throw new ProviderFailure('An ENSv2 Sepolia parent is required.');
    if (request.action === 'provision') return provisionSeals(parent, context);
    if (request.action === 'resolve') return resolve(parent, request.input.seal);
    throw new ProviderFailure('This ENS action is unsupported.', 'failed');
  },
};
