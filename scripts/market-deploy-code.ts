import { readFile } from 'node:fs/promises';
import { encodeAbiParameters, encodeDeployData, getCreate2Address, keccak256, parseAbiParameters, toHex, type Abi, type Address, type Hex } from 'viem';

const names = ['BankPool', 'MarketCheckout', 'ReserveHookFactory', 'TownBankTreasury', 'TownCurrency', 'TownReserveHook'] as const;
export type MarketContract = Exclude<typeof names[number], 'BankPool'>;
type Artifact = { abi: Abi; evm: { bytecode: { object: string } } };
export type Artifacts = Record<MarketContract, Artifact>;

export async function compileMarket() {
  const { default: solc } = await import('solc');
  const sources = Object.fromEntries(await Promise.all(names.map(async (name) => [
    `${name}.sol`, { content: await readFile(new URL(`../contracts/market/src/${name}.sol`, import.meta.url), 'utf8') },
  ])));
  const output = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity', sources,
    settings: { evmVersion: 'cancun', optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } },
  }))) as { contracts?: Record<string, Record<string, Artifact>>; errors?: { severity: string; formattedMessage: string }[] };
  const errors = output.errors?.filter((error) => error.severity === 'error');
  if (errors?.length || !output.contracts) throw new Error(errors?.map((error) => error.formattedMessage).join('\n') || 'Compilation failed.');
  const contracts = output.contracts;
  return Object.fromEntries(names.filter((name) => name !== 'BankPool')
    .map((name) => [name, contracts[`${name}.sol`][name]])) as Artifacts;
}

export function creation(contracts: Artifacts, name: MarketContract, args: readonly unknown[]) {
  const { abi, evm } = contracts[name];
  return encodeDeployData({ abi, bytecode: `0x${evm.bytecode.object}`, args });
}

export function mineReserveHook(factory: Address, owner: Address, init: Hex) {
  const bytecodeHash = keccak256(init);
  const params = parseAbiParameters('address owner, bytes32 salt');
  for (let attempt = 0; attempt < 1_000_000; attempt++) {
    const salt = toHex(attempt, { size: 32 });
    const actualSalt = keccak256(encodeAbiParameters(params, [owner, salt]));
    const address = getCreate2Address({ from: factory, salt: actualSalt, bytecodeHash });
    if ((BigInt(address) & 0x3fffn) === 0x2ac0n) return { address, salt };
  }
  throw new Error('Could not locate a valid reserve hook deployment salt.');
}
