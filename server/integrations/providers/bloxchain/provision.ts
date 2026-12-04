import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import {
  encodeAddFunctionToRole, encodeAddTargetToWhitelist, encodeRegisterFunction, guardConfigBatchExecutionParams,
  GuardConfigActionType, GUARD_CONTROLLER_FUNCTION_SELECTORS as guardSelectors, GUARD_CONTROLLER_OPERATION_TYPES as guardOperations,
  RoleConfigActionType, roleConfigBatchExecutionParams, RUNTIME_RBAC_FUNCTION_SELECTORS as roleSelectors,
  RUNTIME_RBAC_OPERATION_TYPES as roleOperations, TxAction,
} from '@bloxchain/sdk';
import { encodeDeployData, encodeFunctionData, keccak256, parseAbi, stringToHex, toFunctionSelector, type Address, type Hex } from 'viem';
import type { OperationResult, Receipt } from '../../../../src/integrations/contracts';
import { ProviderFailure, type ProviderContext } from '../../provider';
import { sepoliaTransaction } from '../../signing/sepolia';
import { basicMint, basicMintGas, configuredAddress, guardDefinitions, metaCalldata, readActors, roleDefinitions,
  vaultAbi, verifyAccount, verifyInner, type Actors, type MetaCall } from './protocol';

const require = createRequire(import.meta.url);
const deploySalt = keccak256(stringToHex('Mukaeb World Integration Lab vault account v1'));
const factoryAbi = parseAbi([
  'function predictClone(address deployer, address initialOwner, uint256 index, bytes32 salt) view returns (address)',
  'function cloneBloxDeterministic(address initialOwner, address broadcaster, address recovery, uint256 timeLockPeriodSec, uint256 index, bytes32 salt) returns (address)',
]);
const guardReadAbi = parseAbi([
  'function getFunctionWhitelistTargets(bytes4 functionSelector) view returns (address[])',
  'function getActiveRolePermissions(bytes32 roleHash) view returns ((bytes4 functionSelector, uint16 grantedActionsBitmap, bytes4[] handlerForSelectors)[])',
]);
export const doorSignature = 'open(bytes32,bytes)';
export const doorSelector = toFunctionSelector(doorSignature);
export const doorOperation = keccak256(stringToHex('MUKAEB_LAB_OPEN_VAULT'));

async function compileVault() {
  const compiler = require('solc') as { compile(input: string): string };
  const content = await readFile(new URL('../../../../contracts/bloxchain/LabVault.sol', import.meta.url), 'utf8');
  const output = JSON.parse(compiler.compile(JSON.stringify({ language: 'Solidity', sources: { 'LabVault.sol': { content } },
    settings: { evmVersion: 'cancun', optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['evm.bytecode.object'] } } },
  }))) as { contracts?: Record<string, { LabVault: { evm: { bytecode: { object: string } } } }> };
  const bytecode = output.contracts?.['LabVault.sol']?.LabVault.evm.bytecode.object;
  if (!bytecode) throw new ProviderFailure('Could not compile the Lab Vault contract.', 'failed');
  return `0x${bytecode}` as Hex;
}

async function deployAccount(actors: Actors, context: ProviderContext) {
  const owner = actors.reviewer.account.address;
  const executor = actors.executor.account.address;
  const recovery = configuredAddress('BLOXCHAIN_RECOVERY_ADDRESS');
  if (!recovery || [owner, executor, actors.requester.account.address].some((address) => address.toLowerCase() === recovery.toLowerCase())) {
    throw new ProviderFailure('Configure a separate test recovery address before provisioning Bloxchain.');
  }
  const read = actors.reviewer.publicClient;
  const account = await read.readContract({ address: basicMint.factory, abi: factoryAbi, functionName: 'predictClone', args: [owner, owner, 0n, deploySalt] });
  const alreadyDeployed = await read.getCode({ address: account });
  if (!alreadyDeployed || context.stepState('mint-account')) {
    const { receipt } = await sepoliaTransaction(context, actors.reviewer, 'mint-account', { to: basicMint.factory, gas: basicMintGas, maximumGas: basicMintGas,
      data: encodeFunctionData({ abi: factoryAbi, functionName: 'cloneBloxDeterministic', args: [owner, executor, recovery, 86_400n, 0n, deploySalt] }),
    });
    return { address: account, blockNumber: receipt.blockNumber };
  }
  return { address: account };
}

async function deployVault(actors: Actors, account: Address, context: ProviderContext) {
  const existing = configuredAddress('BLOXCHAIN_VAULT_ADDRESS');
  if (existing) return { address: existing };
  const bytecode = await compileVault();
  const { receipt } = await sepoliaTransaction(context, actors.reviewer, 'deploy-latch', { maximumGas: 3_000_000n, data: encodeDeployData({
    abi: vaultAbi, bytecode, args: [account, actors.requester.account.address],
  }) });
  if (!receipt.contractAddress) throw new ProviderFailure('The vault deployment returned no contract address.', 'failed');
  return { address: receipt.contractAddress, blockNumber: receipt.blockNumber };
}

async function submitBatch(actors: Actors, account: Address, context: ProviderContext, key: string, call: MetaCall) {
  const data = context.stepState(key) ? '0x' : await metaCalldata(actors, account, call);
  // An estimate can select gas that mines the outer transaction while its inner call runs out.
  const gas = 15_000_000n;
  const { receipt } = await sepoliaTransaction(context, actors.executor, key, { to: account, data, gas, maximumGas: gas });
  verifyInner(receipt, account);
}

async function configureGuard(actors: Actors, account: Address, vault: Address, context: ProviderContext) {
  const reader = actors.reviewer.publicClient;
  if (context.stepState('configure-latch') || !(await reader.readContract({ address: account, abi: guardReadAbi,
    functionName: 'getFunctionWhitelistTargets', args: [doorSelector], account: actors.reviewer.account.address }))
    .some((target) => target.toLowerCase() === vault.toLowerCase())) {
    const schema = encodeRegisterFunction(reader, guardDefinitions, doorSignature, 'MUKAEB_LAB_OPEN_VAULT',
      [TxAction.SIGN_META_REQUEST_AND_APPROVE, TxAction.EXECUTE_META_REQUEST_AND_APPROVE]);
    const whitelist = encodeAddTargetToWhitelist(reader, guardDefinitions, doorSelector, vault);
    const args = guardConfigBatchExecutionParams(reader, guardDefinitions, [
      { actionType: GuardConfigActionType.REGISTER_FUNCTION, data: schema },
      { actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST, data: whitelist },
    ]);
    await submitBatch(actors, account, context, 'configure-latch', {
      method: 'guardConfigBatchRequestAndApprove', handler: guardSelectors.GUARD_CONFIG_BATCH_META_SELECTOR,
      operation: guardOperations.CONTROLLER_CONFIG_BATCH, selector: guardSelectors.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR,
      target: account, gas: 4_000_000n, params: args,
    });
  }

  const roles = [[keccak256(stringToHex('OWNER_ROLE')), TxAction.SIGN_META_REQUEST_AND_APPROVE],
    [keccak256(stringToHex('BROADCASTER_ROLE')), TxAction.EXECUTE_META_REQUEST_AND_APPROVE]] as const;
  const missing = (await Promise.all(roles.map(async ([role, action]) => {
    const permissions = await reader.readContract({ address: account, abi: guardReadAbi,
      functionName: 'getActiveRolePermissions', args: [role], account: actors.reviewer.account.address });
    const granted = 1 << action;
    if (permissions.some(({ functionSelector, grantedActionsBitmap }) => functionSelector === doorSelector && (grantedActionsBitmap & granted) === granted)) return;
    return { actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE, data: encodeAddFunctionToRole(reader, roleDefinitions,
      role, { functionSelector: doorSelector, grantedActionsBitmap: granted }) };
  }))).filter((entry) => entry !== undefined);
  if (context.stepState('configure-roles') || missing.length) {
    const args = roleConfigBatchExecutionParams(reader, roleDefinitions, missing);
    await submitBatch(actors, account, context, 'configure-roles', {
      method: 'roleConfigBatchRequestAndApprove', handler: roleSelectors.ROLE_CONFIG_BATCH_META_SELECTOR,
      operation: roleOperations.ROLE_CONFIG_BATCH, selector: roleSelectors.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR,
      target: account, gas: 6_000_000n, params: args,
    });
  }
}

export async function verifyVault(actors: Actors, account: Address, vault: Address, blockNumber?: bigint) {
  const reader = actors.reviewer.publicClient;
  const [boundAccount, boundRequester] = await Promise.all([
    reader.readContract({ address: vault, abi: vaultAbi, functionName: 'governedAccount', blockNumber }),
    reader.readContract({ address: vault, abi: vaultAbi, functionName: 'requester', blockNumber }),
  ]);
  if (boundAccount.toLowerCase() !== account.toLowerCase() || boundRequester.toLowerCase() !== actors.requester.account.address.toLowerCase()) {
    throw new ProviderFailure('The test vault does not match the governed account and requester.');
  }
}

export async function provisionVault(context: ProviderContext): Promise<OperationResult> {
  const actors = await readActors();
  const configured = configuredAddress('BLOXCHAIN_ACCOUNT_ADDRESS');
  const accountDeployment = configured ? { address: configured } : await deployAccount(actors, context);
  const account = accountDeployment.address;
  await verifyAccount(actors, account, accountDeployment.blockNumber);
  const vaultDeployment = await deployVault(actors, account, context);
  const vault = vaultDeployment.address;
  await verifyVault(actors, account, vault, vaultDeployment.blockNumber);
  await configureGuard(actors, account, vault, context);
  const receipts = ['mint-account', 'deploy-latch', 'configure-latch', 'configure-roles'].map((key) => context.stepState(key)?.receipt)
    .filter((entry): entry is Receipt => entry !== undefined);
  return { status: 'confirmed', message: 'The Sepolia BasicAccount and its guarded Lab Vault are ready.', data: { account, vault }, receipts };
}
