import { ALL_ERROR_ABI, explainError, GUARD_CONTROLLER_FUNCTION_SELECTORS, isRevertNamed } from '@bloxchain/sdk';
import { encodeAbiParameters, keccak256, parseEventLogs, stringToHex, type Address } from 'viem';
import type { Operation, OperationResult } from '../../../../src/integrations/contracts';
import { ProviderFailure, type Provider, type ProviderContext } from '../../provider';
import { sepoliaTransaction } from '../../signing/sepolia';
import { configuredAddress, hasRoleKeys, metaCalldata, readActors, vaultAbi, verifyAccount, verifyInner, type Actors } from './protocol';
import { doorOperation, doorSelector, provisionVault, verifyVault } from './provision';

function addresses() {
  const account = configuredAddress('BLOXCHAIN_ACCOUNT_ADDRESS');
  const vault = configuredAddress('BLOXCHAIN_VAULT_ADDRESS');
  return account && vault ? { account, vault } : undefined;
}

async function prepareOpen(actors: Actors, account: Address, vault: Address, id: string) {
  const operation = keccak256(stringToHex(id));
  const digest = await actors.requester.publicClient.readContract({ address: vault, abi: vaultAbi, functionName: 'requestDigest', args: [operation] });
  const signature = await actors.requester.account.signMessage({ message: { raw: digest } });
  const params = encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes' }], [operation, signature]);
  return metaCalldata(actors, account, { method: 'requestAndApproveExecution',
    handler: GUARD_CONTROLLER_FUNCTION_SELECTORS.REQUEST_AND_APPROVE_EXECUTION_SELECTOR, operation: doorOperation,
    selector: doorSelector, target: vault, gas: 400_000n, params, proposer: actors.requester.account.address });
}

async function proveReject(actors: Actors, account: Address, vault: Address, id: string): Promise<OperationResult> {
  const data = await prepareOpen(actors, account, vault, id);
  const publicClient = actors.requester.publicClient;
  const blockNumber = await publicClient.getBlockNumber();
  try {
    await publicClient.call({ to: account, data, account: actors.requester.account.address, blockNumber, gas: 3_000_000n });
  } catch (error) {
    const explanation = explainError(error, { abi: ALL_ERROR_ABI });
    if (isRevertNamed(explanation, 'NoPermission') || isRevertNamed(explanation, 'NoPermissionForFunction')) {
      return { status: 'denied', message: 'The deployed BasicAccount refused the requester as executor.',
        data: { account, vault, block: blockNumber.toString(), rule: 'Requester cannot execute' },
        receipts: [{ kind: 'simulation', reference: `block ${blockNumber}: requester rejected`, url: `https://sepolia.etherscan.io/address/${account}` }] };
    }
    throw new ProviderFailure('The rejection could not be verified as a Bloxchain role denial.', 'failed');
  }
  throw new ProviderFailure('The deployed account did not reject the wrong executor. Verify its role grants.', 'failed');
}

function validProof(proof: Operation | undefined, account: Address, vault: Address) {
  return proof?.station === 'bloxchain' && proof.mode === 'testnet' && proof.action === 'reject' && proof.status === 'denied'
    && proof.data?.account === account && proof.data.vault === vault && proof.receipts.some(({ kind }) => kind === 'simulation');
}

export const bloxchainProvider: Provider = {
  status() {
    const testnet = Boolean(addresses()) && hasRoleKeys();
    return { network: 'Ethereum Sepolia', testnet,
      reason: testnet ? undefined : 'Provision a Sepolia BasicAccount and Lab Vault with distinct reviewer and executor keys.' };
  },
  async run(request, context) {
    if (request.station !== 'bloxchain') throw new ProviderFailure('This station does not belong to Bloxchain.', 'failed');
    if (request.action === 'provision') return provisionVault(context);
    const destination = addresses();
    if (!destination) throw new ProviderFailure('Configure the Sepolia BasicAccount and Lab Vault addresses after provisioning.');
    const { account, vault } = destination;
    const actors = await readActors();
    await verifyAccount(actors, account);
    await verifyVault(actors, account, vault);
    if (request.action === 'reject') return proveReject(actors, account, vault, request.id);
    if (request.action !== 'open') throw new ProviderFailure('This governed account action is unsupported.', 'failed');

    const denialId = request.input.denialId;
    if (!validProof(context.previous(denialId), account, vault)) {
      throw new ProviderFailure('Verify the wrong role before executing the approved opening.', 'denied');
    }
    const data = context.stepState('open-vault') ? '0x' : await prepareOpen(actors, account, vault, denialId);
    const gas = 8_000_000n;
    const { receipt, evidence } = await sepoliaTransaction(context, actors.executor, 'open-vault', { to: account, data, gas, maximumGas: gas });
    verifyInner(receipt, account);
    const operation = keccak256(stringToHex(denialId));
    const opened = parseEventLogs({ abi: vaultAbi, eventName: 'VaultOpened', logs: receipt.logs })
      .some((log) => log.address.toLowerCase() === vault.toLowerCase() && log.args.operation === operation);
    if (!opened) throw new ProviderFailure('The authorized transaction did not emit the expected VaultOpened event.', 'failed');
    return { status: 'confirmed', message: 'The distinct reviewer and executor opened the Sepolia Lab Vault.',
      data: { account, vault, opened, block: receipt.blockNumber.toString() }, receipts: [evidence] };
  },
};
