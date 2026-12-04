import { decodeFunctionResult, encodeFunctionData, getAddress, isAddressEqual, keccak256, parseAbi, toHex, type Address } from 'viem';
import { ProviderFailure, type ProviderContext } from '../../provider';
import { call, signetTime, submit } from './chain';
import { envAddress, type SignetRoles } from './signing';

const escrowAbi = parseAbi([
  'function token() view returns (address)',
  'function jobs(bytes32) view returns (address payer, address courier, address verifier, uint64 expires, uint256 amount, bytes32 sealProof, uint8 status)',
  'function fund(bytes32 id, address courier, address verifier, uint256 amount, uint64 expires, bytes32 sealProof)',
  'function release(bytes32 id, bytes32 sealProof)',
  'function refund(bytes32 id)',
]);
const tokenAbi = parseAbi([
  'function approve(address spender, uint256 value) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
]);

export const amountTokens = 2;
const amount = 2_000_000n;

export function sealProof(jobId: string) { return keccak256(toHex(`${jobId}:ridge:well`)); }
export function jobKey(jobId: string) { return keccak256(toHex(`mukaeb:survey:${jobId}`)); }

export function configuredEscrow() {
  const token = envAddress('MUKAEB_TACHI_TOKEN');
  const escrow = envAddress('MUKAEB_TACHI_ESCROW');
  return token && escrow ? { token, escrow } : undefined;
}

async function read(roles: SignetRoles, to: Address, data: `0x${string}`) {
  const result = await call(roles.payer.address, { to, data });
  if (result.status !== 1 || typeof result.return_data !== 'string' || !/^0x[\da-f]+$/i.test(result.return_data)) {
    throw new ProviderFailure('The Tachi Signet escrow returned no readable state. Check the configured contracts.');
  }
  return result.return_data as `0x${string}`;
}

export async function verifyConfiguredEscrow(roles: SignetRoles) {
  const contracts = configuredEscrow();
  if (!contracts) throw new ProviderFailure('Provision the Tachi SurveyEscrow and test token, then configure their Signet addresses.');
  const data = await read(roles, contracts.escrow, encodeFunctionData({ abi: escrowAbi, functionName: 'token' }));
  const token = decodeFunctionResult({ abi: escrowAbi, functionName: 'token', data });
  if (!isAddressEqual(getAddress(token), contracts.token)) throw new ProviderFailure('Tachi escrow is configured for a different test token.');
  return contracts;
}

export async function readJob(roles: SignetRoles, escrow: Address, id: string) {
  const data = await read(roles, escrow, encodeFunctionData({ abi: escrowAbi, functionName: 'jobs', args: [jobKey(id)] }));
  const [payer, courier, verifier, expires, quantity, proof, status] = decodeFunctionResult({ abi: escrowAbi, functionName: 'jobs', data });
  return { payer, courier, verifier, expires, quantity, proof, status };
}

export async function fund(roles: SignetRoles, context: ProviderContext, id: string, route: 'sheltered' | 'shortcut') {
  const contracts = await verifyConfiguredEscrow(roles);
  const approvalKey = 'tachi-approve-test-token';
  const fundKey = 'tachi-fund-escrow';
  if (!context.stepState(fundKey)) {
    const allowanceData = encodeFunctionData({ abi: tokenAbi, functionName: 'allowance', args: [roles.payer.address, contracts.escrow] });
    const allowance = decodeFunctionResult({ abi: tokenAbi, functionName: 'allowance', data: await read(roles, contracts.token, allowanceData) });
    if (allowance !== amount || context.stepState(approvalKey)) {
      const data = encodeFunctionData({ abi: tokenAbi, functionName: 'approve', args: [contracts.escrow, amount] });
      await submit(context, approvalKey, roles.payer, { to: contracts.token, data });
    }
  }
  const expiry = Number(process.env.MUKAEB_TACHI_EXPIRY_SECONDS ?? '180');
  if (!Number.isSafeInteger(expiry) || expiry < 15 || expiry > 600) throw new ProviderFailure('Tachi expiry must be 15 to 600 seconds.');
  const expires = BigInt(await signetTime() + expiry);
  const data = encodeFunctionData({ abi: escrowAbi, functionName: 'fund',
    args: [jobKey(id), roles.courier, roles.verifier.address, amount, expires, sealProof(id)] });
  const { receipt } = await submit(context, fundKey, roles.payer, { to: contracts.escrow, data });
  const job = await readJob(roles, contracts.escrow, id);
  if (!job.status || job.quantity !== amount || job.proof !== sealProof(id)) {
    throw new ProviderFailure('Could not verify the Tachi delivery job after funding.', 'failed');
  }
  const approval = context.stepState(approvalKey)?.receipt;
  return {
    receipts: approval?.kind === 'transaction' ? [approval, receipt] : [receipt],
    data: { jobId: id, route, amount: amountTokens, expiresAt: Number(job.expires) * 1000, escrow: contracts.escrow },
  };
}

export async function settle(roles: SignetRoles, context: ProviderContext, id: string, action: 'deliver' | 'refund') {
  const prior = context.previous(id);
  if (prior?.mode !== 'testnet' || prior.station !== 'tachi' || prior.action !== 'fund' || prior.status !== 'confirmed') {
    throw new ProviderFailure('Start with a confirmed Tachi Signet survey job.', 'denied');
  }
  const { escrow } = await verifyConfiguredEscrow(roles);
  if (prior.data?.escrow !== escrow) throw new ProviderFailure('The funded survey belongs to a different Tachi escrow.');
  const key = action === 'deliver' ? 'tachi-release' : 'tachi-refund';
  if (!context.stepState(key)) {
    const job = await readJob(roles, escrow, id);
    if (job.status !== 1 || job.quantity !== amount || job.proof !== sealProof(id)
      || !isAddressEqual(job.payer, roles.payer.address) || !isAddressEqual(job.verifier, roles.verifier.address)
      || !isAddressEqual(job.courier, roles.courier)) throw new ProviderFailure('The survey is closed or its testnet roles changed.', 'denied');
    const now = BigInt(await signetTime());
    if (action === 'refund' && now < job.expires) throw new ProviderFailure('The survey payment stays locked until the Signet deadline.', 'denied');
    if (action === 'deliver' && now >= job.expires) throw new ProviderFailure('This survey expired. Ask the courier to refund it.', 'denied');
  }
  const data = action === 'deliver' ? encodeFunctionData({ abi: escrowAbi, functionName: 'release', args: [jobKey(id), sealProof(id)] })
    : encodeFunctionData({ abi: escrowAbi, functionName: 'refund', args: [jobKey(id)] });
  const { receipt } = await submit(context, key, action === 'deliver' ? roles.verifier : roles.payer, { to: escrow, data });
  const job = await readJob(roles, escrow, id);
  if (job.status !== (action === 'deliver' ? 2 : 3)) throw new ProviderFailure('The Tachi receipt did not settle the requested survey.', 'failed');
  return receipt;
}
