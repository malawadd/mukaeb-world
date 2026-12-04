import { readFile } from 'node:fs/promises';
import { encodeDeployData, getAddress, type Abi, type Hex } from 'viem';
import { ProviderFailure, type ProviderContext } from '../../provider';
import { submit } from './chain';
import type { SignetRoles } from './signing';

type Compiled = { abi: Abi; evm: { bytecode: { object: string } } };

export async function compileContracts() {
  const filenames = ['SurveyTestToken.sol', 'SurveyEscrow.sol'];
  const sources = Object.fromEntries(await Promise.all(filenames.map(async (name) => {
    const url = new URL(`../../../../contracts/tachi/src/${name}`, import.meta.url);
    return [name, { content: await readFile(url, 'utf8') }] as const;
  })));
  const { default: compiler } = await import('solc');
  const output = JSON.parse(compiler.compile(JSON.stringify({
    language: 'Solidity', sources,
    settings: { evmVersion: 'cancun', optimizer: { enabled: true, runs: 200 }, outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
  }))) as { contracts?: Record<string, Record<string, Compiled>>; errors?: { severity: string }[] };
  const token = output.contracts?.['SurveyTestToken.sol']?.SurveyTestToken;
  const escrow = output.contracts?.['SurveyEscrow.sol']?.SurveyEscrow;
  if (output.errors?.some((error) => error.severity === 'error') || !token || !escrow) {
    throw new ProviderFailure('Could not compile the Tachi Signet escrow or test token.', 'failed');
  }
  return { token, escrow };
}

function bytecode(contract: Compiled) { return `0x${contract.evm.bytecode.object}` as Hex; }

export async function provision(roles: SignetRoles, context: ProviderContext) {
  const programs = await compileContracts();
  const tokenTx = await submit(context, 'tachi-deploy-token', roles.payer, { data: bytecode(programs.token) });
  if (!tokenTx.result.contract_address) throw new ProviderFailure('Tachi test token receipt has no contract address.', 'failed');
  const token = getAddress(tokenTx.result.contract_address);
  const data = encodeDeployData({ abi: programs.escrow.abi, bytecode: bytecode(programs.escrow), args: [token] });
  const escrowTx = await submit(context, 'tachi-deploy-escrow', roles.payer, { data });
  if (!escrowTx.result.contract_address) throw new ProviderFailure('Tachi Signet escrow receipt has no contract address.', 'failed');
  return { token, escrow: getAddress(escrowTx.result.contract_address), receipts: [tokenTx.receipt, escrowTx.receipt] };
}
